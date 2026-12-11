import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { Content, GenerateContentResponse, LiveServerMessage, Modality, ThinkingLevel } from '@google/genai';
import { ai, isGeminiConfigured, liveAi, ttsAi } from './backend/gemini/client.js';
import { ARMANA_LIVE_TOOLS, ARMANA_TOOLS } from './backend/gemini/tools.js';
import { buildArmanaWindowsKitZip } from './backend/packaging/zipBuilder.js';
import { isFishAudioConfigured, synthesizeWithFishAudio } from './backend/voice/fishAudio.js';
import {
  buildArmanaSystemPrompt,
  buildVoiceStyleDirective,
  extractExpressionTag,
} from './backend/personality/armanaPrompt.js';
import {
  addMemory,
  appendHistory,
  clearHistory,
  deleteMemory,
  loadActivityLogs,
  loadHistory,
  loadMemories,
  loadSettings,
  saveSettings,
  searchMemoriesSemantic,
} from './backend/memory/memoryStore.js';
import {
  emergencyStopAll,
  ensureWorkspaceInitialized,
  executeAutomationTool,
  getPendingActions,
  getSystemSnapshot,
  resolvePendingAction,
} from './backend/filesystem/automationAgent.js';
import type { ChatMessage, PendingAutomationAction, VoiceEmotion } from './src/shared/types.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveAppRoot(): string {
  if (process.env.ARMANA_APP_ROOT && fs.existsSync(process.env.ARMANA_APP_ROOT)) {
    return process.env.ARMANA_APP_ROOT;
  }
  if (fs.existsSync(path.resolve(__dirname, 'README.md'))) {
    return __dirname;
  }
  return path.resolve(__dirname, '..');
}

const APP_ROOT = resolveAppRoot();

const app = express();
app.set('trust proxy', 1);

app.use((req, res, next) => {
  if (req.path.startsWith('/api/download/')) {
    res.cookie('__SECURE-aistudio_auth_flow_may_set_cookies', 'true', {
      path: '/',
      secure: true,
      sameSite: 'none',
      partitioned: true,
    });
  }
  next();
});

app.use(express.json({ limit: '15mb' }));

// Ensure workspace directory exists on boot
ensureWorkspaceInitialized(loadSettings());

function mapThinkingLevel(level: string | undefined): ThinkingLevel {
  if (level === 'HIGH') return ThinkingLevel.HIGH;
  if (level === 'MEDIUM') return ThinkingLevel.MEDIUM;
  return ThinkingLevel.LOW;
}

function getFriendlyGeminiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (/403|PERMISSION_DENIED|API_KEY_INVALID|400.*key/i.test(msg)) {
    return {
      status: 403,
      message: 'Gemini API key issue. Please check GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (/429|RESOURCE_EXHAUSTED|503|UNAVAILABLE|high demand/i.test(msg)) {
    return {
      status: 429,
      message: 'Gemini rate or quota limit reached. Using gemini-3.5-flash-lite or check Settings > Secrets.',
    };
  }
  return { status: 500, message: msg || 'Gemini request failed.' };
}

// Health & readiness
app.get('/api/health', (_req, res) => {
  const settings = loadSettings();
  res.json({
    ok: true,
    geminiConfigured: isGeminiConfigured(),
    fishAudioConfigured: isFishAudioConfigured(),
    platform: process.platform,
    arch: process.arch,
    activeModel: settings.ai.model,
    workspaceRoot: settings.automation.authorizedDirectories[0] || './armana_workspace',
  });
});

// GitHub README & Download Center
app.get('/api/readme', (_req, res) => {
  try {
    const readmePath = path.resolve(APP_ROOT, 'README.md');
    const markdown = fs.readFileSync(readmePath, 'utf-8');
    const stat = fs.statSync(readmePath);
    res.json({
      markdown,
      bytes: stat.size,
      updatedAt: stat.mtimeMs,
    });
  } catch {
    res.status(404).json({ error: 'README.md not found.' });
  }
});

app.get('/api/download/readme', (_req, res) => {
  const readmePath = path.resolve(APP_ROOT, 'README.md');
  if (!fs.existsSync(readmePath)) {
    return res.status(404).send('README.md not found.');
  }
  res.download(readmePath, 'README.md');
});

app.get('/api/download/windows-build-script', (_req, res) => {
  const scriptPath = path.resolve(APP_ROOT, 'scripts', 'build-windows.ps1');
  if (!fs.existsSync(scriptPath)) {
    return res.status(404).send('Build script not found.');
  }
  res.download(scriptPath, 'build-armana-windows.ps1');
});

app.get('/api/download/windows-setup-kit', (_req, res) => {
  try {
    const { zipBuffer } = buildArmanaWindowsKitZip(APP_ROOT);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="ARMANA-Windows-Setup-Kit.zip"');
    res.setHeader('Content-Length', String(zipBuffer.length));
    res.send(zipBuffer);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to build Windows Setup Kit archive.',
    });
  }
});

// Windows Installer Downloader endpoint
app.get('/api/download/windows-installer', (_req, res) => {
  const setupExePath = path.resolve(APP_ROOT, 'release', 'ARMANA-Setup.exe');
  if (fs.existsSync(setupExePath)) {
    res.download(setupExePath, 'ARMANA-Setup.exe');
    return;
  }

  let base64Kit = '';
  try {
    const { zipBuffer } = buildArmanaWindowsKitZip(APP_ROOT);
    base64Kit = zipBuffer.toString('base64');
  } catch (err) {
    console.error('Failed to bundle zip into installer:', err);
  }

  const cmdScript = [
    '@echo off',
    'setlocal EnableDelayedExpansion',
    'title ARMANA AI - Windows x64 Installer Builder',
    'echo ============================================================',
    'echo   ARMANA AI - Native Windows x64 Desktop Companion Setup',
    'echo ============================================================',
    'echo.',
    'echo [1/5] Checking Node.js installation...',
    'where node >nul 2>nul',
    'if %ERRORLEVEL% NEQ 0 (',
    '  echo Node.js not found. Installing Node.js LTS via winget...',
    '  winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements',
    '  for /f "tokens=2*" %%A in (\'reg query "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Environment" /v Path 2^>nul\') do set "SYS_PATH=%%B"',
    '  for /f "tokens=2*" %%A in (\'reg query "HKCU\\Environment" /v Path 2^>nul\') do set "USR_PATH=%%B"',
    '  set "PATH=%ProgramFiles%\\nodejs;!SYS_PATH!;!USR_PATH!;%PATH%"',
    ')',
    'where node >nul 2>nul',
    'if %ERRORLEVEL% NEQ 0 (',
    '  echo Please install Node.js 20+ from https://nodejs.org and re-run this file.',
    '  pause',
    '  exit /b 1',
    ')',
    'set "WORKDIR=%LOCALAPPDATA%\\ARMANA-Setup-Build"',
    'if not exist "%WORKDIR%" mkdir "%WORKDIR%"',
    'set "KITZIP=%TEMP%\\ARMANA-Windows-Setup-Kit.zip"',
    'echo [2/5] Extracting ARMANA source and Windows assets...',
    'powershell -NoProfile -ExecutionPolicy Bypass -Command "$b64 = \'' + base64Kit + '\'; [System.IO.File]::WriteAllBytes(\'%KITZIP%\', [System.Convert]::FromBase64String($b64))"',
    'if not exist "%KITZIP%" (',
    '  echo Failed to create installer package.',
    '  pause',
    '  exit /b 1',
    ')',
    'echo [3/5] Extracting installer workspace...',
    'powershell -NoProfile -ExecutionPolicy Bypass -Command "Expand-Archive -Path \'%KITZIP%\' -DestinationPath \'%WORKDIR%\' -Force"',
    'cd /d "%WORKDIR%\\armana-desktop-companion"',
    'if not exist ".env" (',
    '  echo [4/5] Optional API Key Setup (press Enter to skip and add later in .env)...',
    '  setlocal DisableDelayedExpansion',
    '  set /p "G_KEY=Enter GEMINI_API_KEY (or Enter to skip): "',
    '  set /p "F_KEY=Enter FISH_AUDIO_API_KEY for Natsuki voice (or Enter to skip): "',
    '  (echo GEMINI_API_KEY=!G_KEY!)> .env',
    '  (echo FISH_AUDIO_API_KEY=!F_KEY!)>> .env',
    '  endlocal',
    ')',
    'echo [5/5] Compiling ARMANA-Setup.exe (Windows x64 NSIS)...',
    'powershell -NoProfile -ExecutionPolicy Bypass -File "%WORKDIR%\\armana-desktop-companion\\scripts\\build-windows.ps1"',
    'if exist "%WORKDIR%\\armana-desktop-companion\\release\\ARMANA-Setup.exe" (',
    '  echo Launching ARMANA-Setup.exe...',
    '  start "" "%WORKDIR%\\armana-desktop-companion\\release\\ARMANA-Setup.exe"',
    ') else (',
    '  echo Setup build did not finish. Check logs above.',
    '  pause',
    ')',
    'endlocal',
    '',
  ].join('\r\n');

  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="ARMANA-Web-Installer.cmd"');
  res.send(cmdScript);
});

// Settings
app.get('/api/settings', (_req, res) => {
  res.json(loadSettings());
});

app.put('/api/settings', (req, res) => {
  try {
    const saved = saveSettings(req.body);
    ensureWorkspaceInitialized(saved);
    res.json(saved);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid settings payload' });
  }
});

// History
app.get('/api/history', (_req, res) => {
  res.json({ messages: loadHistory() });
});

app.delete('/api/history', (_req, res) => {
  clearHistory();
  res.json({ ok: true });
});

// Semantic Memory Bank (gemini-embedding-2)
app.get('/api/memory', (_req, res) => {
  const items = loadMemories().map((m) => ({ ...m, embedding: undefined }));
  res.json({ memories: items });
});

app.post('/api/memory', async (req, res) => {
  try {
    const content = String(req.body?.content || '').trim();
    const category = req.body?.category || 'personal';
    if (!content) return res.status(400).json({ error: 'Memory content is required.' });
    const item = await addMemory(content, category);
    res.json({ memory: item });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to store memory' });
  }
});

app.delete('/api/memory/:id', (req, res) => {
  const memories = deleteMemory(req.params.id);
  res.json({ memories });
});

app.post('/api/memory/search', async (req, res) => {
  try {
    const query = String(req.body?.query || '');
    const topK = Number(req.body?.topK || 5);
    const imageBase64 = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64 : undefined;
    const imageMimeType = typeof req.body?.imageMimeType === 'string' ? req.body.imageMimeType : undefined;
    const results = await searchMemoriesSemantic(query, topK, imageBase64, imageMimeType);
    res.json({ results });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Semantic search failed' });
  }
});

// System & Automation endpoints
app.get('/api/system/snapshot', async (_req, res) => {
  const snapshot = await getSystemSnapshot();
  res.json(snapshot);
});

app.get('/api/automation/logs', (_req, res) => {
  res.json({
    logs: loadActivityLogs(),
    pending: getPendingActions(),
  });
});

app.post('/api/automation/execute', async (req, res) => {
  try {
    const toolName = String(req.body?.toolName || '');
    const args = (req.body?.args || {}) as Record<string, unknown>;
    const outcome = await executeAutomationTool(toolName, args, false);
    res.json(outcome);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Automation execution failed' });
  }
});

app.post('/api/automation/approve', async (req, res) => {
  try {
    const actionId = String(req.body?.actionId || '');
    const decision = req.body?.decision === 'reject' ? 'reject' : 'approve';
    const action = await resolvePendingAction(actionId, decision);
    res.json({ action });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to resolve action' });
  }
});

app.post('/api/automation/emergency-stop', (_req, res) => {
  const summary = emergencyStopAll();
  res.json(summary);
});

// Low-latency quick reaction (gemini-3.5-flash-lite)
app.post('/api/chat/quick-react', async (req, res) => {
  if (!isGeminiConfigured()) {
    return res.status(503).json({
      error: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
    });
  }
  try {
    const trigger = String(req.body?.trigger || 'poke');
    const settings = loadSettings();
    const systemInstruction = buildArmanaSystemPrompt(settings, []);
    const promptMap: Record<string, string> = {
      startup:
        settings.personality.startupGreetingEnabled && settings.personality.customStartupGreeting
          ? `Deliver a fresh variation of this startup greeting in character: "${settings.personality.customStartupGreeting}"`
          : 'The user just turned on Windows and you appeared on their desktop. Give a sharp, cute tsundere morning greeting!',
      poke: 'The user just poked/clicked your character on the desktop! React immediately in 1-2 short sentences.',
      compliment: 'The user just said "You\'re cute." React immediately in character.',
      sleep: 'You are entering desktop sleep mode. Give a short sleepy tsundere goodnight remark.',
      wake: 'You just woke up from desktop sleep mode. React briefly in character.',
    };
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: promptMap[trigger] || trigger,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
      },
    });
    const parsed = extractExpressionTag(response.text || '');
    res.json(parsed);
  } catch (err) {
    const friendly = getFriendlyGeminiError(err);
    res.status(friendly.status).json({ error: friendly.message });
  }
});

// Streaming Gemini Conversation + Tool Calling + Search Grounding (SSE)
app.post('/api/chat/stream', async (req, res) => {
  if (!isGeminiConfigured()) {
    return res.status(503).json({
      error: 'Gemini API key is not configured. Please set GEMINI_API_KEY in Settings > Secrets.',
    });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  const sendEvent = (payload: Record<string, unknown>) => {
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  try {
    const userText = String(req.body?.message || '').trim();
    if (!userText) {
      sendEvent({ error: 'Message cannot be empty.' });
      return res.end();
    }

    const settings = loadSettings();
    let model = settings.ai.lowLatencyMode ? 'gemini-3.5-flash-lite' : settings.ai.model;

    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}-u`,
      role: 'user',
      text: userText,
      timestamp: Date.now(),
    };
    appendHistory(userMsg);

    const recalled = settings.ai.semanticMemoryEnabled
      ? await searchMemoriesSemantic(userText, 4)
      : [];

    const recentHistory = loadHistory().slice(-12, -1);
    const contents: Content[] = recentHistory.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.text }],
    }));
    contents.push({ role: 'user', parts: [{ text: userText }] });

    const systemInstruction = buildArmanaSystemPrompt(settings, recalled);

    const buildConfigForModel = (targetModel: string): Record<string, unknown> => {
      const useSearch = settings.ai.searchGroundingEnabled && targetModel === 'gemini-4-hydrogen';
      const tools = useSearch
        ? [{ googleSearch: {} }, { functionDeclarations: ARMANA_TOOLS }]
        : [{ functionDeclarations: ARMANA_TOOLS }];

      const cfg: Record<string, unknown> = {
        systemInstruction,
        tools,
      };
      if (useSearch) {
        cfg.toolConfig = { includeServerSideToolInvocations: true };
      }
      if (targetModel === 'gemini-3.5-flash-lite') {
        cfg.thinkingConfig = { thinkingLevel: ThinkingLevel.MINIMAL };
      } else {
        cfg.thinkingConfig = { thinkingLevel: mapThinkingLevel(settings.ai.thinkingLevel) };
      }
      return cfg;
    };

    let config = buildConfigForModel(model);
    let firstResponse: GenerateContentResponse;
    try {
      firstResponse = await ai.models.generateContent({
        model,
        contents,
        config,
      });
    } catch (primaryErr) {
      const errText = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
      if (model !== 'gemini-3.5-flash-lite' && /429|RESOURCE_EXHAUSTED|503|UNAVAILABLE|high demand/i.test(errText)) {
        model = 'gemini-3.5-flash-lite';
        config = buildConfigForModel(model);
        firstResponse = await ai.models.generateContent({
          model,
          contents,
          config,
        });
      } else {
        throw primaryErr;
      }
    }

    const proposals: PendingAutomationAction[] = [];
    let finalResponse: GenerateContentResponse = firstResponse;

    // Handle function calls iteratively (up to 3 rounds)
    let workingContents = [...contents];
    let currentResp = firstResponse;
    for (let round = 0; round < 3; round++) {
      const fnCalls = currentResp.functionCalls;
      if (!fnCalls || fnCalls.length === 0) break;

      const prevContent = currentResp.candidates?.[0]?.content;
      if (prevContent) {
        workingContents.push(prevContent);
      }

      const fnResponseParts = [];
      for (const call of fnCalls) {
        const outcome = await executeAutomationTool(
          call.name || '',
          (call.args as Record<string, unknown>) || {}
        );
        if (outcome.action) {
          proposals.push(outcome.action);
        }
        sendEvent({
          toolActivity: {
            name: call.name,
            status: outcome.status,
            result: outcome.result,
            action: outcome.action,
            openUrl: outcome.openUrl,
          },
        });
        fnResponseParts.push({
          functionResponse: {
            id: call.id,
            name: call.name || '',
            response: { result: outcome.result, status: outcome.status },
          },
        });
      }

      workingContents.push({ role: 'user', parts: fnResponseParts });
      currentResp = await ai.models.generateContent({
        model,
        contents: workingContents,
        config,
      });
      finalResponse = currentResp;
    }

    const rawText = finalResponse.text || '';
    const parsed = extractExpressionTag(rawText);

    // Extract Google Search grounding links if present
    const rawChunks = finalResponse.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const groundingLinks: Array<{ title: string; uri: string }> = [];
    for (const chunk of rawChunks) {
      if (chunk.web?.uri) {
        groundingLinks.push({
          title: chunk.web.title || chunk.web.uri,
          uri: chunk.web.uri,
        });
      }
    }

    // Stream text incrementally to client UI for crisp responsive feel
    const words = parsed.cleanText.split(/(\s+)/);
    let accumulated = '';
    sendEvent({
      expression: parsed.expression,
      emotion: parsed.emotion,
      model,
      groundingLinks,
      proposals,
    });

    for (let i = 0; i < words.length; i += 3) {
      accumulated += words.slice(i, i + 3).join('');
      sendEvent({ chunk: accumulated });
      await new Promise((r) => setTimeout(r, 14));
    }

    const assistantMsg: ChatMessage = {
      id: `msg-${Date.now()}-a`,
      role: 'assistant',
      text: parsed.cleanText,
      expression: parsed.expression,
      emotion: parsed.emotion,
      timestamp: Date.now(),
      model,
      groundingLinks: groundingLinks.length > 0 ? groundingLinks : undefined,
      toolProposals: proposals.length > 0 ? proposals : undefined,
    };
    appendHistory(assistantMsg);

    // Auto-extract memorable user facts in background if helpful
    if (settings.ai.semanticMemoryEnabled && userText.length > 24 && /my name|i prefer|i like|remember|project|favorite/i.test(userText)) {
      addMemory(userText, 'personal').catch(() => {});
    }

    sendEvent({ done: true, message: assistantMsg });
    res.end();
  } catch (err) {
    const friendly = getFriendlyGeminiError(err);
    sendEvent({ error: friendly.message });
    res.end();
  }
});

// Text-to-Speech: Fish Audio Natsuki voice (66266e76119b49fa9b377913bd63d40c) + Gemini TTS fallback
app.post('/api/voice/tts', async (req, res) => {
  try {
    const text = String(req.body?.text || '').trim();
    if (!text) return res.status(400).json({ error: 'Text is required for TTS.' });

    const settings = loadSettings();
    const emotion = (req.body?.emotion || 'normal') as VoiceEmotion;
    const requestedProvider = req.body?.provider || settings.voice.provider || 'fish_audio';
    const strictProvider = Boolean(req.body?.strictProvider);

    if (requestedProvider === 'fish_audio') {
      if (isFishAudioConfigured()) {
        try {
          const fishRes = await synthesizeWithFishAudio({
            text,
            referenceId: req.body?.fishReferenceId || settings.voice.fishReferenceId,
            model: req.body?.fishModel || settings.voice.fishModel,
            emotion,
            speed: settings.voice.speed,
          });
          return res.json({
            base64Audio: fishRes.base64Audio,
            mimeType: fishRes.mimeType,
            provider: 'fish_audio',
            voiceName: `Natsuki (${fishRes.referenceId})`,
            ttsModel: fishRes.model,
          });
        } catch (fishErr) {
          if (strictProvider || !isGeminiConfigured()) {
            throw fishErr;
          }
          console.warn('Fish Audio failed, falling back to Gemini TTS:', fishErr);
        }
      } else if (strictProvider) {
        return res.status(503).json({
          error: 'Fish Audio API key is not set. Add FISH_AUDIO_API_KEY in Settings > Secrets to use the Natsuki Fish Audio voice.',
        });
      }
    }

    if (!isGeminiConfigured()) {
      return res.status(503).json({
        error: 'Neither FISH_AUDIO_API_KEY nor GEMINI_API_KEY is configured in Settings > Secrets.',
      });
    }

    const voiceName = String(req.body?.voiceName || settings.voice.voiceName || 'Kore');
    const ttsModel = req.body?.ttsModel || settings.voice.ttsModel || 'gemini-3.8-flash-lite-tts';
    const style = buildVoiceStyleDirective(emotion, settings.voice.speed, settings.voice.pitchOffset);

    const response = await ttsAi.models.generateContent({
      model: ttsModel,
      contents: [
        {
          role: 'user',
          parts: [
            {
              text,
              speechMetadata: { style },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      return res.status(500).json({ error: 'No audio returned by Gemini TTS.' });
    }

    res.json({
      base64Audio,
      mimeType: 'audio/wav',
      provider: 'gemini_tts',
      voiceName,
      ttsModel,
    });
  } catch (err) {
    const friendly = getFriendlyGeminiError(err);
    res.status(friendly.status).json({ error: friendly.message });
  }
});

// Pre-recorded Audio Transcription (gemini-3.5-transcribe)
app.post('/api/voice/transcribe', async (req, res) => {
  if (!isGeminiConfigured()) {
    return res.status(503).json({ error: 'Gemini API key is not configured.' });
  }
  try {
    const base64Audio = String(req.body?.audio || '');
    const mimeType = String(req.body?.mimeType || 'audio/webm');
    if (!base64Audio) return res.status(400).json({ error: 'Audio payload missing.' });

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-transcribe',
      contents: {
        parts: [
          { inlineData: { mimeType, data: base64Audio } },
          { text: 'Transcribe this audio accurately.' },
        ],
      },
    });
    res.json({ text: (response.text || '').trim() });
  } catch (err) {
    const friendly = getFriendlyGeminiError(err);
    res.status(friendly.status).json({ error: friendly.message });
  }
});

// Dynamic Gemini Voice List
app.get('/api/voice/presets', async (_req, res) => {
  const fallback = [
    { id: 'Kore', display_name: 'Kore', gender: 'female', description: 'Bright, expressive youthful feminine voice' },
    { id: 'Zephyr', display_name: 'Zephyr', gender: 'female', description: 'Clear, lively conversational voice' },
    { id: 'Aoede', display_name: 'Aoede', gender: 'female', description: 'Warm, melodic anime-friendly timbre' },
    { id: 'Puck', display_name: 'Puck', gender: 'male', description: 'Energetic playful voice' },
  ];
  if (!isGeminiConfigured()) {
    return res.json({ voices: fallback });
  }
  try {
    const { voices = [] } = await liveAi.voices.list({
      type: ['prebuilt'],
      page_size: 40,
      language_code: ['en-US'],
    });
    const list = voices.length > 0 ? voices : fallback;
    res.json({ voices: list });
  } catch {
    res.json({ voices: fallback });
  }
});

const server = http.createServer(app);

// WebSocket bridges for Gemini 4 Live (/live) and Gemini 3.5 Transcribe Live (/transcribe-live)
const wss = new WebSocketServer({ noServer: true });

server.on('upgrade', (request, socket, head) => {
  const pathname = new URL(request.url || '/', `http://${request.headers.host}`).pathname;
  if (pathname === '/live' || pathname === '/transcribe-live') {
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request, pathname);
    });
  } else {
    socket.destroy();
  }
});

wss.on('connection', async (clientWs: WebSocket, _req: http.IncomingMessage, pathname: string) => {
  if (!isGeminiConfigured()) {
    clientWs.send(JSON.stringify({ error: 'Gemini API key is not configured.' }));
    clientWs.close();
    return;
  }

  const settings = loadSettings();

  if (pathname === '/transcribe-live') {
    try {
      const session = await liveAi.live.connect({
        model: 'gemini-3.5-transcribe-live',
        config: {
          responseModalities: [Modality.TEXT],
          inputAudioTranscription: {},
        },
        callbacks: {
          onmessage: (message: LiveServerMessage) => {
            const content = message.serverContent;
            if (content?.interimInputTranscription?.text) {
              clientWs.send(JSON.stringify({ interimTranscript: content.interimInputTranscription.text }));
            }
            if (content?.inputTranscription?.text) {
              clientWs.send(JSON.stringify({ transcript: content.inputTranscription.text }));
            }
          },
          onerror: (err: unknown) => {
            clientWs.send(JSON.stringify({ error: String(err) }));
          },
        },
      });

      clientWs.on('message', (raw) => {
        try {
          const msg = JSON.parse(raw.toString());
          if (msg.audio) {
            session.sendRealtimeInput({
              audio: { data: msg.audio, mimeType: 'audio/pcm;rate=16000' },
            });
          }
        } catch {
          // ignore malformed client frame
        }
      });

      clientWs.on('close', () => {
        try {
          session.close();
        } catch {
          // ignore
        }
      });
    } catch (err) {
      clientWs.send(JSON.stringify({ error: err instanceof Error ? err.message : 'Live transcription failed' }));
      clientWs.close();
    }
    return;
  }

  // /live — Real-Time Gemini 4 Live Voice Conversation
  try {
    const memories = await searchMemoriesSemantic('user preferences and active projects', 3);
    const systemInstruction = `${buildArmanaSystemPrompt(settings, memories)}

LIVE VOICE RULES:
- Speak naturally as Armana in concise, expressive conversational turns (no markdown bullets or code blocks read aloud).
- Maintain your anime tsundere warmth, sharp teasing, and youthful bright cadence.`;

    const session = await liveAi.live.connect({
      model: 'gemini-4-live',
      config: {
        responseModalities: [Modality.AUDIO],
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: settings.voice.voiceName || 'Kore' },
          },
        },
        tools: [{ functionDeclarations: ARMANA_LIVE_TOOLS }],
        systemInstruction,
      },
      callbacks: {
        onmessage: async (message: LiveServerMessage) => {
          const content = message.serverContent;
          if (content?.inputTranscription?.text) {
            clientWs.send(JSON.stringify({ inputTranscript: content.inputTranscription.text }));
          }
          if (content?.outputTranscription?.text) {
            const parsed = extractExpressionTag(content.outputTranscription.text);
            clientWs.send(
              JSON.stringify({
                outputTranscript: parsed.cleanText,
                expression: parsed.expression,
                emotion: parsed.emotion,
              })
            );
          }
          for (const part of content?.modelTurn?.parts ?? []) {
            if (part.inlineData?.data) {
              clientWs.send(JSON.stringify({ audio: part.inlineData.data }));
            }
          }
          if (content?.interrupted) {
            clientWs.send(JSON.stringify({ interrupted: true }));
          }
          for (const call of message.toolCall?.functionCalls ?? []) {
            const outcome = await executeAutomationTool(
              call.name || '',
              (call.args as Record<string, unknown>) || {}
            );
            clientWs.send(
              JSON.stringify({
                toolActivity: {
                  name: call.name,
                  status: outcome.status,
                  result: outcome.result,
                  action: outcome.action,
                },
              })
            );
            session.sendToolResponse({
              functionResponses: [
                {
                  id: call.id,
                  name: call.name || '',
                  response: { result: outcome.result, status: outcome.status },
                },
              ],
            });
          }
        },
        onerror: (err: unknown) => {
          clientWs.send(JSON.stringify({ error: String(err) }));
        },
      },
    });

    clientWs.send(JSON.stringify({ connected: true }));

    clientWs.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.audio) {
          session.sendRealtimeInput({
            audio: { data: msg.audio, mimeType: 'audio/pcm;rate=16000' },
          });
        } else if (msg.text) {
          session.sendRealtimeInput({ text: String(msg.text) });
        }
      } catch {
        // ignore
      }
    });

    clientWs.on('close', () => {
      try {
        session.close();
      } catch {
        // ignore
      }
    });
  } catch (err) {
    clientWs.send(JSON.stringify({ error: err instanceof Error ? err.message : 'Live session failed' }));
    clientWs.close();
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production' || process.env.ARMANA_PACKAGED === '1';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(APP_ROOT, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  server.listen(port, '0.0.0.0', () => {
    console.log(`ARMANA backend + UI server running on http://0.0.0.0:${port}`);
  });
}

startServer();
