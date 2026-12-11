import { spawn } from 'child_process';
import path from 'path';

// Launches the local Express/Gemini backend and opens Electron against http://localhost:3000
const port = process.env.PORT || '3000';
const server = spawn('npx', ['tsx', 'server.ts'], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: { ...process.env, PORT: port },
});

setTimeout(() => {
  const electronProc = spawn('npx', ['electron', path.resolve(process.cwd(), 'dist-electron/main/index.js')], {
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: {
      ...process.env,
      ARMANA_DEV_URL: `http://localhost:${port}`,
    },
  });

  electronProc.on('exit', () => {
    server.kill();
    process.exit(0);
  });
}, 2000);
