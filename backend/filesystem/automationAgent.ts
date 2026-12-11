import { execFile, ChildProcess } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { promisify } from 'util';
import type {
  ActivityLogEntry,
  ArmanaSettings,
  PendingAutomationAction,
  SystemSnapshot,
} from '../../src/shared/types.js';
import { appendActivityLog, loadSettings } from '../memory/memoryStore.js';

const execFileAsync = promisify(execFile);

const pendingActions = new Map<string, PendingAutomationAction>();
const activeProcesses = new Set<ChildProcess>();

function logAction(
  action: string,
  target: string,
  status: ActivityLogEntry['status'],
  detail: string
): ActivityLogEntry {
  const entry: ActivityLogEntry = {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: Date.now(),
    action,
    target,
    status,
    detail,
  };
  appendActivityLog(entry);
  return entry;
}

export function ensureWorkspaceInitialized(settings: ArmanaSettings): void {
  for (const dir of settings.automation.authorizedDirectories) {
    const resolved = path.resolve(dir);
    if (!fs.existsSync(resolved)) {
      fs.mkdirSync(resolved, { recursive: true });
    }
  }
}

function canonicalizeForContainment(targetPath: string): string {
  const resolved = path.resolve(targetPath);
  if (fs.existsSync(resolved)) {
    return fs.realpathSync(resolved);
  }
  const parts: string[] = [];
  let cursor = resolved;
  while (!fs.existsSync(cursor)) {
    const parent = path.dirname(cursor);
    if (parent === cursor) break;
    parts.unshift(path.basename(cursor));
    cursor = parent;
  }
  const realBase = fs.existsSync(cursor) ? fs.realpathSync(cursor) : cursor;
  return path.join(realBase, ...parts);
}

export function resolveAuthorizedPath(requestedPath: string, settings: ArmanaSettings): string {
  const defaultRoot = path.resolve(settings.automation.authorizedDirectories[0] || './armana_workspace');
  const candidate = path.isAbsolute(requestedPath)
    ? path.resolve(requestedPath)
    : path.resolve(defaultRoot, requestedPath);

  const canonicalCandidate = canonicalizeForContainment(candidate);
  const isAllowed = settings.automation.authorizedDirectories.some((allowed) => {
    const base = canonicalizeForContainment(allowed);
    return canonicalCandidate === base || canonicalCandidate.startsWith(base + path.sep);
  });

  if (!isAllowed) {
    logAction('Path Access Blocked', canonicalCandidate, 'blocked', 'Path is outside authorized directories');
    throw new Error(`Access denied: "${requestedPath}" is outside Armana's authorized directories.`);
  }
  return canonicalCandidate;
}

export function emergencyStopAll(): { killedCount: number; clearedPending: number } {
  let killedCount = 0;
  for (const proc of activeProcesses) {
    try {
      proc.kill('SIGKILL');
      killedCount++;
    } catch {
      // process may already have exited
    }
  }
  activeProcesses.clear();
  const clearedPending = pendingActions.size;
  pendingActions.clear();
  logAction('Emergency Stop', 'All active tasks', 'stopped', `Terminated ${killedCount} process(es), cleared ${clearedPending} pending action(s).`);
  return { killedCount, clearedPending };
}

export function getPendingActions(): PendingAutomationAction[] {
  return Array.from(pendingActions.values());
}

export function queuePendingAction(
  toolName: string,
  title: string,
  description: string,
  args: Record<string, unknown>,
  riskLevel: PendingAutomationAction['riskLevel']
): PendingAutomationAction {
  const action: PendingAutomationAction = {
    id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    toolName,
    title,
    description,
    args,
    riskLevel,
    status: 'pending',
    createdAt: Date.now(),
  };
  pendingActions.set(action.id, action);
  logAction(title, String(args.path || args.command || args.app || args.url || 'workspace'), 'pending', description);
  return action;
}

export async function getSystemSnapshot(): Promise<SystemSnapshot> {
  const cpus = os.cpus();
  let diskInfo = 'Unavailable';
  const processes: Array<{ pid: string; name: string; cpu?: string; mem?: string }> = [];

  try {
    if (process.platform === 'win32') {
      const { stdout: psOut } = await execFileAsync('powershell.exe', [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        'Get-PSDrive -PSProvider FileSystem | Select-Object Name,@{N="FreeGB";E={[math]::Round($_.Free/1GB,1)}},@{N="UsedGB";E={[math]::Round($_.Used/1GB,1)}} | ConvertTo-Json',
      ]);
      diskInfo = psOut.trim().slice(0, 400);

      const { stdout: procOut } = await execFileAsync('tasklist', ['/FO', 'CSV', '/NH']);
      for (const line of procOut.split(/\r?\n/).slice(0, 12)) {
        const cols = line.split('","').map((c) => c.replace(/^"|"$/g, ''));
        if (cols.length >= 5) {
          processes.push({ name: cols[0], pid: cols[1], mem: cols[4] });
        }
      }
    } else {
      const { stdout: dfOut } = await execFileAsync('df', ['-h', '.']);
      const lines = dfOut.trim().split('\n');
      diskInfo = lines[1] || dfOut.trim();

      const { stdout: psOut } = await execFileAsync('ps', ['-eo', 'pid,comm,%cpu,%mem', '--sort=-%cpu']);
      for (const line of psOut.trim().split('\n').slice(1, 13)) {
        const parts = line.trim().split(/\s+/);
        if (parts.length >= 4) {
          processes.push({ pid: parts[0], name: parts[1], cpu: `${parts[2]}%`, mem: `${parts[3]}%` });
        }
      }
    }
  } catch {
    // Graceful fallback if OS command restricted
  }

  return {
    platform: process.platform,
    arch: process.arch,
    hostname: os.hostname(),
    cpus: cpus.length,
    cpuModel: cpus[0]?.model || 'Unknown CPU',
    totalMemoryGb: Number((os.totalmem() / 1024 ** 3).toFixed(1)),
    freeMemoryGb: Number((os.freemem() / 1024 ** 3).toFixed(1)),
    uptimeHours: Number((os.uptime() / 3600).toFixed(1)),
    diskInfo,
    processes,
  };
}

export async function executeAutomationTool(
  toolName: string,
  args: Record<string, unknown>,
  bypassApproval = false
): Promise<{
  status: 'completed' | 'pending_approval' | 'blocked';
  result: string;
  action?: PendingAutomationAction;
  openUrl?: string;
}> {
  const settings = loadSettings();
  ensureWorkspaceInitialized(settings);

  switch (toolName) {
    case 'list_directory': {
      const target = resolveAuthorizedPath(String(args.path || '.'), settings);
      const entries = fs.readdirSync(target, { withFileTypes: true }).map((e) => ({
        name: e.name,
        type: e.isDirectory() ? 'folder' : 'file',
      }));
      logAction('List Directory', target, 'success', `Found ${entries.length} item(s)`);
      return { status: 'completed', result: JSON.stringify({ path: target, entries }) };
    }

    case 'read_document': {
      const target = resolveAuthorizedPath(String(args.path || ''), settings);
      const content = fs.readFileSync(target, 'utf-8').slice(0, 12000);
      logAction('Read File', target, 'success', `Read ${content.length} chars`);
      return { status: 'completed', result: JSON.stringify({ path: target, content }) };
    }

    case 'create_folder': {
      if (!settings.automation.allowFileCreation) {
        logAction('Create Folder', String(args.path), 'blocked', 'File creation disabled in Automation settings');
        return { status: 'blocked', result: 'File creation is currently disabled in Automation settings.' };
      }
      const target = resolveAuthorizedPath(String(args.path || ''), settings);
      if (!bypassApproval && settings.automation.requireApprovalForWrites) {
        const action = queuePendingAction(toolName, 'Create Folder', `Create directory at ${target}`, args, 'moderate');
        return { status: 'pending_approval', result: 'Queued for user approval.', action };
      }
      fs.mkdirSync(target, { recursive: true });
      logAction('Create Folder', target, 'success', 'Directory created');
      return { status: 'completed', result: `Created folder: ${target}` };
    }

    case 'write_file': {
      if (!settings.automation.allowFileCreation) {
        logAction('Write File', String(args.path), 'blocked', 'File creation disabled in Automation settings');
        return { status: 'blocked', result: 'File writing is disabled in Automation settings.' };
      }
      const target = resolveAuthorizedPath(String(args.path || ''), settings);
      if (!bypassApproval && settings.automation.requireApprovalForWrites) {
        const action = queuePendingAction(toolName, 'Write File', `Write file ${path.basename(target)}`, args, 'moderate');
        return { status: 'pending_approval', result: 'Queued for user approval.', action };
      }
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, String(args.content ?? ''), 'utf-8');
      logAction('Write File', target, 'success', `Wrote ${String(args.content ?? '').length} characters`);
      return { status: 'completed', result: `Saved file: ${target}` };
    }

    case 'rename_or_move_file': {
      if (!settings.automation.allowFileCreation) {
        return { status: 'blocked', result: 'File modification is disabled.' };
      }
      const src = resolveAuthorizedPath(String(args.sourcePath || ''), settings);
      const dest = resolveAuthorizedPath(String(args.destinationPath || ''), settings);
      if (!bypassApproval && settings.automation.requireApprovalForWrites) {
        const action = queuePendingAction(toolName, 'Move / Rename File', `${src} -> ${dest}`, args, 'moderate');
        return { status: 'pending_approval', result: 'Queued for user approval.', action };
      }
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.renameSync(src, dest);
      logAction('Move / Rename', `${src} -> ${dest}`, 'success', 'Moved successfully');
      return { status: 'completed', result: `Moved ${src} to ${dest}` };
    }

    case 'copy_file': {
      if (!settings.automation.allowFileCreation) {
        return { status: 'blocked', result: 'File modification is disabled.' };
      }
      const src = resolveAuthorizedPath(String(args.sourcePath || ''), settings);
      const dest = resolveAuthorizedPath(String(args.destinationPath || ''), settings);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(src, dest);
      logAction('Copy File', `${src} -> ${dest}`, 'success', 'Copied successfully');
      return { status: 'completed', result: `Copied ${src} to ${dest}` };
    }

    case 'scaffold_project': {
      if (!settings.automation.allowFileCreation) {
        return { status: 'blocked', result: 'File creation is disabled.' };
      }
      const projectName = String(args.projectName || 'armana_project').replace(/[^a-zA-Z0-9_-]/g, '_');
      const template = String(args.template || 'python').toLowerCase();
      const projectDir = resolveAuthorizedPath(projectName, settings);

      if (!bypassApproval && settings.automation.requireApprovalForWrites) {
        const action = queuePendingAction(
          toolName,
          `Scaffold ${template.toUpperCase()} Project`,
          `Create project "${projectName}" at ${projectDir}`,
          args,
          'moderate'
        );
        return { status: 'pending_approval', result: 'Queued for user approval.', action };
      }

      fs.mkdirSync(projectDir, { recursive: true });
      if (template === 'python') {
        fs.writeFileSync(
          path.join(projectDir, 'main.py'),
          `def main() -> None:\n    print("Hello from ${projectName}! Built by ARMANA.")\n\nif __name__ == "__main__":\n    main()\n`,
          'utf-8'
        );
        fs.writeFileSync(path.join(projectDir, 'requirements.txt'), '# Add project dependencies here\n', 'utf-8');
        fs.writeFileSync(
          path.join(projectDir, 'README.md'),
          `# ${projectName}\n\nPython project scaffolded by ARMANA Desktop Companion.\n\n\`\`\`bash\npython main.py\n\`\`\`\n`,
          'utf-8'
        );
      } else {
        fs.writeFileSync(
          path.join(projectDir, 'package.json'),
          JSON.stringify({ name: projectName, version: '1.0.0', type: 'module', scripts: { start: 'node index.js' } }, null, 2),
          'utf-8'
        );
        fs.writeFileSync(
          path.join(projectDir, 'index.js'),
          `console.log("Hello from ${projectName}! Built by ARMANA.");\n`,
          'utf-8'
        );
      }
      logAction('Scaffold Project', projectDir, 'success', `Created ${template} starter project`);
      return {
        status: 'completed',
        result: `Scaffolded ${template} project "${projectName}" at ${projectDir}`,
      };
    }

    case 'open_application': {
      if (!settings.automation.allowOpenApps) {
        return { status: 'blocked', result: 'Application launching is disabled in Automation settings.' };
      }
      const appId = String(args.app || '').toLowerCase();
      const allowedApps = ['chrome', 'explorer', 'terminal', 'vscode', 'notepad'];
      if (!allowedApps.includes(appId)) {
        logAction('Open Application', appId, 'blocked', 'Unrecognized or unapproved application');
        return { status: 'blocked', result: `App "${appId}" is not in the approved Windows launch allowlist.` };
      }
      if (process.platform === 'win32') {
        if (appId === 'explorer') {
          const target = args.targetPath ? resolveAuthorizedPath(String(args.targetPath), settings) : settings.automation.authorizedDirectories[0];
          await execFileAsync('explorer.exe', [target]);
        } else if (appId === 'terminal') {
          await execFileAsync('wt.exe', []);
        } else if (appId === 'notepad') {
          await execFileAsync('notepad.exe', []);
        } else if (appId === 'chrome') {
          await execFileAsync('cmd.exe', ['/c', 'start', '', 'chrome']);
        } else if (appId === 'vscode') {
          await execFileAsync('cmd.exe', ['/c', 'start', '', 'code']);
        }
        logAction('Open Application', appId, 'success', 'Launched on Windows');
        return { status: 'completed', result: `Opened ${appId} on Windows.` };
      }
      logAction('Open Application', appId, 'success', 'Recorded launch request (Windows native launcher executes in .exe desktop runtime)');
      return {
        status: 'completed',
        result: `Prepared launch for "${appId}". Native Windows process launch executes when running in the ARMANA Windows desktop app.`,
      };
    }

    case 'open_website': {
      if (!settings.automation.allowOpenWebsites) {
        return { status: 'blocked', result: 'Website opening is disabled in Automation settings.' };
      }
      const rawUrl = String(args.url || '');
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        throw new Error('Only http and https URLs are permitted.');
      }
      logAction('Open Website', parsed.toString(), 'success', 'Validated safe URL');
      return {
        status: 'completed',
        openUrl: parsed.toString(),
        result: JSON.stringify({ openUrl: parsed.toString(), message: `Opening ${parsed.toString()}` }),
      };
    }

    case 'get_system_info': {
      const snapshot = await getSystemSnapshot();
      logAction('System Snapshot', snapshot.hostname, 'success', `${snapshot.cpus} CPUs, ${snapshot.freeMemoryGb}/${snapshot.totalMemoryGb} GB free`);
      return { status: 'completed', result: JSON.stringify(snapshot) };
    }

    case 'run_powershell_or_command': {
      if (!settings.automation.allowPowerShell) {
        return { status: 'blocked', result: 'PowerShell / Command execution is disabled in Automation settings.' };
      }
      const command = String(args.command || '').trim();
      if (!command) {
        return { status: 'blocked', result: 'Empty command rejected.' };
      }
      // Block clearly destructive patterns
      if (/rm\s+-rf\s+\/|format-volume|remove-item\s+-recurse\s+c:\\/i.test(command)) {
        logAction('Command Blocked', command, 'blocked', 'Blocked destructive system pattern');
        return { status: 'blocked', result: 'Safety guard blocked a potentially destructive system command.' };
      }
      if (!bypassApproval && settings.automation.requireApprovalForCommands) {
        const action = queuePendingAction(
          toolName,
          'Run Approved Command',
          command,
          { command, cwd: args.cwd || settings.automation.authorizedDirectories[0] },
          'elevated'
        );
        return { status: 'pending_approval', result: 'Queued for explicit user approval.', action };
      }

      const cwd = resolveAuthorizedPath('.', settings);
      const output = await new Promise<string>((resolve, reject) => {
        const exe = process.platform === 'win32' ? 'powershell.exe' : 'bash';
        const exeArgs =
          process.platform === 'win32'
            ? ['-NoProfile', '-NonInteractive', '-Command', command]
            : ['-lc', command];
        const child = execFile(exe, exeArgs, { cwd, timeout: 15000 }, (err, stdout, stderr) => {
          activeProcesses.delete(child);
          if (err) {
            reject(new Error(stderr || err.message));
            return;
          }
          resolve((stdout || stderr || 'Command completed with no output.').slice(0, 6000));
        });
        activeProcesses.add(child);
      });
      logAction('Run Command', command, 'success', output.slice(0, 180));
      return { status: 'completed', result: output };
    }

    default:
      return { status: 'blocked', result: `Unknown tool: ${toolName}` };
  }
}

export async function resolvePendingAction(
  actionId: string,
  decision: 'approve' | 'reject'
): Promise<PendingAutomationAction> {
  const action = pendingActions.get(actionId);
  if (!action) {
    throw new Error('Pending action not found or already resolved.');
  }
  pendingActions.delete(actionId);

  if (decision === 'reject') {
    action.status = 'rejected';
    logAction(action.title, action.description, 'blocked', 'Rejected by user');
    return action;
  }

  try {
    const execRes = await executeAutomationTool(action.toolName, action.args, true);
    action.status = execRes.status === 'completed' ? 'completed' : 'failed';
    action.output = execRes.result;
    return action;
  } catch (err) {
    action.status = 'failed';
    action.output = err instanceof Error ? err.message : 'Execution failed';
    logAction(action.title, action.description, 'error', action.output);
    return action;
  }
}
