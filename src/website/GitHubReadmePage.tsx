import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, FileText, Terminal } from 'lucide-react';
import { downloadServerFile } from '../utils/downloadFile';

interface GitHubReadmePageProps {
  onDownloadKit: () => void;
}

export const GitHubReadmePage: React.FC<GitHubReadmePageProps> = ({ onDownloadKit }) => {
  const [markdown, setMarkdown] = useState<string>('');
  const [bytes, setBytes] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [viewMode, setViewMode] = useState<'rendered' | 'raw'>('rendered');
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    fetch('/api/readme')
      .then((r) => r.json())
      .then((data) => {
        setMarkdown(data.markdown || '');
        setBytes(data.bytes || 0);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleCopy = async () => {
    if (!markdown) return;
    await navigator.clipboard.writeText(markdown);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  };

  return (
    <div className="max-w-5xl mx-auto px-6 py-10 space-y-8">
      {/* Document Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-white/10 pb-6">
        <div className="space-y-2">
          <div className="text-xs text-slate-400 flex items-center gap-2">
            <span>github.com / armana-desktop-companion</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{(bytes / 1024).toFixed(1)} KB</span>
            <span aria-hidden="true">·</span>
            <span>Apache-2.0</span>
          </div>
          <h1 className="font-display text-3xl font-bold text-white tracking-tight">
            README.md
          </h1>
          <p className="text-sm text-slate-300 max-w-2xl">
            Repository documentation, Windows x64 NSIS build instructions, Electron architecture, and security specification ready to push directly to GitHub.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="flex items-center p-1 rounded-lg bg-[#141722] border border-white/10">
            <button
              onClick={() => setViewMode('rendered')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'rendered' ? 'bg-white text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              Preview
            </button>
            <button
              onClick={() => setViewMode('raw')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'raw' ? 'bg-white text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              Raw Markdown
            </button>
          </div>

          <button
            onClick={handleCopy}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#141722] border border-white/12 hover:border-white/25 text-xs font-medium text-white transition-colors whitespace-nowrap cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy Markdown'}</span>
          </button>

          <button
            onClick={() => downloadServerFile('/api/download/readme', 'README.md')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 text-xs font-semibold text-white transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download README.md</span>
          </button>
        </div>
      </div>

      {/* GitHub Repository Document Frame */}
      {loading ? (
        <div className="p-8 rounded-xl bg-[#10131C] border border-white/10 text-sm text-slate-400">
          Loading repository README.md...
        </div>
      ) : viewMode === 'raw' ? (
        <div className="rounded-xl bg-[#0D1017] border border-white/10 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/10 text-xs text-slate-400 font-mono">
            <span className="flex items-center gap-2">
              <FileText className="w-3.5 h-3.5" />
              README.md
            </span>
            <span className="tabular-nums">{markdown.split('\n').length} lines</span>
          </div>
          <pre className="p-6 text-xs font-mono text-slate-200 leading-relaxed overflow-x-auto whitespace-pre">
            {markdown}
          </pre>
        </div>
      ) : (
        <article className="rounded-xl bg-[#0D1017] border border-white/10 p-8 md:p-10 space-y-8 text-slate-200">
          <header className="space-y-4 border-b border-white/10 pb-8">
            <h2 className="font-display text-3xl font-bold text-white tracking-tight">
              ARMANA AI — Native Windows Tsundere Desktop Companion
            </h2>
            <p className="text-[15px] leading-relaxed text-slate-300 max-w-3xl">
              ARMANA is a native Windows x64 desktop AI companion powered by Electron, React, TypeScript, Node.js, Google Gemini, and electron-builder (NSIS). Inspired by classic anime tsundere personality dynamics and faithful expression references, Armana lives directly on your Windows desktop with transparent frameless rendering, real-time voice conversation, contextual facial animations, and secure local PC automation.
            </p>
            <div className="pt-2">
              <button
                onClick={onDownloadKit}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white text-slate-950 hover:bg-slate-200 text-xs font-semibold transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Windows Installer Launcher (.cmd)</span>
              </button>
            </div>
          </header>

          <section className="space-y-4">
            <h3 className="font-display text-xl font-semibold text-white">01. Core Capabilities</h3>
            <ul className="space-y-2.5 text-sm text-slate-300 leading-relaxed list-disc pl-5">
              <li>
                <strong className="text-white">Transparent Always-on-Top Desktop Character:</strong> Frameless, draggable, resizable Electron window with multi-monitor memory, click-through mode, hide/show controls, tray menu, and independent speech bubble positioning.
              </li>
              <li>
                <strong className="text-white">22 Contextual Facial Expressions:</strong> Dynamically matches conversation mood across Normal, Tsundere (Signature HMPH), and Expressive states with auto-blink and real-time audio lip-sync.
              </li>
              <li>
                <strong className="text-white">Anime Voice Pipeline (Fish Audio + Gemini):</strong> Primary Natsuki voice synthesis via Fish Audio (<code className="font-mono text-rose-300">66266e76119b49fa9b377913bd63d40c</code>) with <code className="font-mono text-rose-300">gemini-3.8-flash-lite-tts</code> fallback, bidirectional real-time voice via <code className="font-mono text-rose-300">gemini-4-live</code>, and streaming STT via <code className="font-mono text-rose-300">gemini-3.5-transcribe-live</code>.
              </li>
              <li>
                <strong className="text-white">Gemini Intelligence &amp; Semantic Memory:</strong> Streaming responses via <code className="font-mono text-rose-300">gemini-4-hydrogen</code> with Google Search grounding, low-latency reactions via <code className="font-mono text-rose-300">gemini-3.5-flash-lite</code>, and vector recall via <code className="font-mono text-rose-300">gemini-embedding-2</code>.
              </li>
              <li>
                <strong className="text-white">Secure Windows PC Automation:</strong> Directory-confined file/project scaffolding (Python &amp; Node.js), approved Windows app launching (Chrome, Explorer, Windows Terminal, VS Code, Notepad), and approval-gated PowerShell execution with Emergency Stop.
              </li>
            </ul>
          </section>

          <section className="space-y-4">
            <h3 className="font-display text-xl font-semibold text-white">02. Repository Structure</h3>
            <pre className="p-5 rounded-lg bg-[#080A0F] border border-white/10 font-mono text-xs text-slate-300 leading-relaxed overflow-x-auto">
{`armana-desktop-companion/
├── electron/
│   ├── main/index.ts              # Electron lifecycle, tray, global shortcuts, embedded server
│   ├── preload/index.ts           # Context-isolated IPC bridge (window.armanaElectron)
│   ├── ipc/handlers.ts            # Display, window, Windows startup & app launcher handlers
│   ├── windows/companionWindow.ts # Transparent frameless always-on-top desktop stage
│   ├── windows/studioWindow.ts    # Separate Customization Studio window
│   └── startup/windowsStartup.ts  # Windows LoginItem startup registration
├── backend/
│   ├── gemini/                    # Server-side @google/genai clients & FunctionDeclarations
│   ├── personality/               # Tsundere system prompt & expression parser
│   ├── memory/                    # Local JSON storage & gemini-embedding-2 semantic recall
│   ├── filesystem/                # Directory-confined PC automation & approval queue
│   ├── voice/fishAudio.ts         # Fish Audio TTS integration for Natsuki voice ID
│   └── packaging/                 # Downloadable Windows Setup Kit & Web Installer
├── src/
│   ├── character/                 # ArmanaSpriteEngine, alpha processor & 22 expressions
│   ├── voice/                     # Fish Audio / Gemini TTS lip-sync & Live WebSocket engine
│   ├── desktop/                   # Interactive desktop companion stage & context menu
│   ├── settings/                  # 7-page Customization Studio
│   └── website/                   # Product download portal & GitHub README page
├── scripts/build-windows.ps1      # One-command Windows x64 NSIS .exe build pipeline
├── electron-builder.yml           # NSIS Windows x64 installer config (ARMANA-Setup.exe)
└── server.ts                      # Express + WebSocket + Vite backend server`}
            </pre>
          </section>

          <section className="space-y-4">
            <h3 className="font-display text-xl font-semibold text-white">03. Building ARMANA-Setup.exe on Windows x64</h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              Prerequisites: Windows 10 or 11 (x64), Node.js 20+, and <code className="font-mono text-rose-300">GEMINI_API_KEY</code> + <code className="font-mono text-rose-300">FISH_AUDIO_API_KEY</code> configured in <code className="font-mono text-rose-300">.env</code>.
            </p>
            <div className="rounded-lg bg-[#080A0F] border border-white/10 overflow-hidden">
              <div className="px-4 py-2 border-b border-white/10 text-xs text-slate-400 font-mono flex items-center gap-2">
                <Terminal className="w-3.5 h-3.5" />
                <span>PowerShell / Windows Downloader (x64)</span>
              </div>
              <pre className="p-4 font-mono text-xs text-rose-200 overflow-x-auto">
{`# Option A: Double-click the single-file downloader:
ARMANA-Web-Installer.cmd

# Option B: Run directly from PowerShell in the repo:
npm install
powershell -ExecutionPolicy Bypass -File scripts/build-windows.ps1

# Output installer:
release\\ARMANA-Setup.exe`}
              </pre>
            </div>
          </section>

          <section className="space-y-4">
            <h3 className="font-display text-xl font-semibold text-white">04. Keyboard Shortcuts &amp; Safeguards</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400">
                    <th className="py-2.5 pr-4 font-medium">Control</th>
                    <th className="py-2.5 font-medium">Function</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-slate-300">
                  <tr>
                    <td className="py-2.5 pr-4 font-mono text-white whitespace-nowrap">Ctrl + Shift + A</td>
                    <td className="py-2.5">Toggle Armana desktop window visibility</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-mono text-white whitespace-nowrap">Ctrl + Shift + M</td>
                    <td className="py-2.5">Mute or unmute voice output and microphone</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-mono text-white whitespace-nowrap">Path Confinement</td>
                    <td className="py-2.5">All filesystem writes verify canonical path containment inside authorized directories</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-mono text-white whitespace-nowrap">Command Approval</td>
                    <td className="py-2.5">PowerShell commands require explicit user confirmation and support Emergency Stop</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </article>
      )}
    </div>
  );
};
