import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  Download,
  FileCode2,
  FolderGit2,
  Mic,
  Monitor,
  ShieldCheck,
  SlidersHorizontal,
  Terminal,
} from 'lucide-react';
import { ArmanaSpriteEngine } from '../character/ArmanaSpriteEngine';
import { REFERENCE_SPRITES } from '../character/expressionCatalog';
import type { ExpressionId } from '../shared/types';
import { downloadServerFile } from '../utils/downloadFile';
import { GitHubReadmePage } from './GitHubReadmePage';

export type WebsiteTab = 'landing' | 'readme';

interface ArmanaWebsiteProps {
  initialTab?: WebsiteTab;
  onLaunchCompanion: () => void;
  onLaunchStudio: () => void;
}

export const ArmanaWebsite: React.FC<ArmanaWebsiteProps> = ({
  initialTab = 'landing',
  onLaunchCompanion,
  onLaunchStudio,
}) => {
  const [tab, setTab] = useState<WebsiteTab>(initialTab);
  const [heroExpr, setHeroExpr] = useState<ExpressionId>('neutral');
  const [downloadingFile, setDownloadingFile] = useState<string | null>(null);
  const [downloadFeedback, setDownloadFeedback] = useState<{
    filename: string;
    sizeKb?: string;
    objectUrl?: string;
    error?: string;
  } | null>(null);
  const [copiedCmd, setCopiedCmd] = useState(false);

  const handleDownload = async (url: string, filename: string) => {
    setDownloadingFile(filename);
    setDownloadFeedback(null);
    const result = await downloadServerFile(url, filename);
    setDownloadingFile(null);
    if (result.ok) {
      setDownloadFeedback({
        filename: result.filename,
        sizeKb: result.sizeBytes ? `${(result.sizeBytes / 1024).toFixed(1)} KB` : undefined,
        objectUrl: result.objectUrl,
      });
    } else {
      setDownloadFeedback({
        filename: result.filename,
        error: result.error || 'Download failed.',
      });
    }
  };

  const handleCopyCommand = async () => {
    const cmd = `curl -L "${window.location.origin}/api/download/windows-installer" -o ARMANA-Web-Installer.cmd && ARMANA-Web-Installer.cmd`;
    await navigator.clipboard.writeText(cmd);
    setCopiedCmd(true);
    window.setTimeout(() => setCopiedCmd(false), 2200);
  };

  return (
    <div className="min-h-full w-full bg-[#090B10] text-slate-100 flex flex-col">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#090B10]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            onClick={() => setTab('landing')}
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            ARMANA
          </button>

          {/* Zone 2: Clean single-line navigation links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400">
            <button
              onClick={() => setTab('landing')}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'landing' ? 'text-white underline underline-offset-8 decoration-rose-400' : ''
              }`}
            >
              Overview
            </button>
            <button
              onClick={() => setTab('readme')}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'readme' ? 'text-white underline underline-offset-8 decoration-rose-400' : ''
              }`}
            >
              GitHub README
            </button>
            <button
              onClick={onLaunchCompanion}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Desktop Stage
            </button>
            <button
              onClick={onLaunchStudio}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Customization Studio
            </button>
          </nav>

          {/* Zone 3: Single primary CTA */}
          <div className="flex items-center shrink-0">
            <button
              onClick={() =>
                handleDownload('/api/download/windows-installer', 'ARMANA-Web-Installer.cmd')
              }
              disabled={downloadingFile !== null}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 disabled:opacity-60 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                {downloadingFile === 'ARMANA-Web-Installer.cmd'
                  ? 'Preparing...'
                  : 'Download Windows Installer'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main View Switch */}
      <div className="flex-1">
        {tab === 'readme' ? (
          <GitHubReadmePage
            onDownloadKit={() =>
              handleDownload('/api/download/windows-installer', 'ARMANA-Web-Installer.cmd')
            }
          />
        ) : (
          <div className="space-y-24 pb-20">
            {/* Hero Section */}
            <section className="max-w-7xl mx-auto px-6 pt-14 md:pt-20">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
                <div className="lg:col-span-7 space-y-7">
                  <div className="text-xs text-slate-400 flex flex-wrap items-center gap-2">
                    <span>Windows x64 Desktop Software</span>
                    <span aria-hidden="true">·</span>
                    <span>Electron + NSIS Installer</span>
                    <span aria-hidden="true">·</span>
                    <span>Google Gemini AI</span>
                  </div>

                  <h1 className="font-display font-bold text-white tracking-tight leading-[1.08] [text-wrap:balance] text-[clamp(2.25rem,4vw,3.75rem)]">
                    A tsundere desktop companion that lives on Windows.
                  </h1>

                  <p className="text-base text-slate-300 leading-relaxed max-w-2xl">
                    ARMANA runs as a transparent, always-on-top Windows x64 application with transparent Natsuki sprites, 22 contextual facial expressions, Fish Audio Natsuki voice cloning + Gemini Live voice, and directory-confined PC automation. Download the single-file Windows installer launcher to automatically build and run <span className="font-mono text-white">ARMANA-Setup.exe</span> without extracting any ZIP archives.
                  </p>

                  {downloadFeedback && (
                    <div
                      className={`p-3.5 rounded-lg border text-xs max-w-xl space-y-2 ${
                        downloadFeedback.error
                          ? 'bg-rose-950/60 border-rose-500/40 text-rose-200'
                          : 'bg-emerald-950/50 border-emerald-500/35 text-emerald-200'
                      }`}
                    >
                      {downloadFeedback.error ? (
                        <div>{downloadFeedback.error}</div>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span>
                            Ready: <strong className="text-white">{downloadFeedback.filename}</strong>{' '}
                            {downloadFeedback.sizeKb ? `(${downloadFeedback.sizeKb})` : ''}
                          </span>
                          {downloadFeedback.objectUrl && (
                            <a
                              href={downloadFeedback.objectUrl}
                              download={downloadFeedback.filename}
                              className="underline text-white font-medium hover:text-rose-200"
                            >
                              Save file manually
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Primary Action + Secondary Links */}
                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <button
                      onClick={() =>
                        handleDownload('/api/download/windows-installer', 'ARMANA-Web-Installer.cmd')
                      }
                      disabled={downloadingFile !== null}
                      className="inline-flex items-center gap-2.5 px-6 py-3 rounded-lg bg-rose-500 hover:bg-rose-400 disabled:opacity-60 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>
                        {downloadingFile === 'ARMANA-Web-Installer.cmd'
                          ? 'Preparing Installer...'
                          : 'Download Windows Installer (.cmd)'}
                      </span>
                    </button>

                    <button
                      onClick={() => setTab('readme')}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#141722] border border-white/12 hover:border-white/25 text-slate-200 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <BookOpen className="w-4 h-4 text-rose-400" />
                      <span>View GitHub README</span>
                    </button>

                    <button
                      onClick={onLaunchCompanion}
                      className="inline-flex items-center gap-1.5 px-3 py-3 text-sm font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <span>Try Live Companion</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Quick Quantitative Specs Row */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 pt-6 border-t border-white/10">
                    <div>
                      <div className="font-mono text-xl font-semibold text-white tabular-nums">22</div>
                      <div className="text-xs text-slate-400 mt-0.5">Facial Expressions</div>
                    </div>
                    <div>
                      <div className="font-mono text-xl font-semibold text-white tabular-nums">8</div>
                      <div className="text-xs text-slate-400 mt-0.5">Voice Emotions</div>
                    </div>
                    <div>
                      <div className="font-mono text-xl font-semibold text-white tabular-nums">x64</div>
                      <div className="text-xs text-slate-400 mt-0.5">NSIS .exe Target</div>
                    </div>
                    <div>
                      <div className="font-mono text-xl font-semibold text-white tabular-nums">7</div>
                      <div className="text-xs text-slate-400 mt-0.5">Studio Control Pages</div>
                    </div>
                  </div>
                </div>

                {/* Right Column: Interactive Character Reference Stage */}
                <div className="lg:col-span-5">
                  <div className="rounded-2xl bg-[#10131C] border border-white/10 p-6 space-y-5">
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span className="font-medium text-white">Interactive Character Reference</span>
                      <span className="font-mono">
                        {heroExpr === 'hmph'
                          ? 'Tsundere / HMPH'
                          : heroExpr === 'happy'
                          ? 'Happy Smile'
                          : 'Normal Pose'}
                      </span>
                    </div>

                    <div className="h-[395px] rounded-xl bg-[#080A0F] border border-white/5 flex items-end justify-center overflow-hidden">
                      <ArmanaSpriteEngine
                        expression={heroExpr}
                        scale={0.95}
                        animationIntensity="medium"
                        autoBlink={true}
                        onPoke={() => setHeroExpr((prev) => (prev === 'hmph' ? 'embarrassed' : 'hmph'))}
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <button
                        onClick={() => setHeroExpr('neutral')}
                        className={`px-3 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                          heroExpr === 'neutral'
                            ? 'bg-rose-500 border-rose-400 text-white'
                            : 'bg-[#0B0D13] border-white/10 text-slate-300 hover:text-white'
                        }`}
                      >
                        Normal Ref
                      </button>
                      <button
                        onClick={() => setHeroExpr('hmph')}
                        className={`px-3 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                          heroExpr === 'hmph'
                            ? 'bg-rose-500 border-rose-400 text-white'
                            : 'bg-[#0B0D13] border-white/10 text-slate-300 hover:text-white'
                        }`}
                      >
                        HMPH Ref
                      </button>
                      <button
                        onClick={() => setHeroExpr('happy')}
                        className={`px-3 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                          heroExpr === 'happy'
                            ? 'bg-rose-500 border-rose-400 text-white'
                            : 'bg-[#0B0D13] border-white/10 text-slate-300 hover:text-white'
                        }`}
                      >
                        Happy Ref
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Download & Setup Files Section */}
            <section className="max-w-7xl mx-auto px-6 space-y-8">
              <div className="max-w-2xl space-y-2">
                <h2 className="font-display text-2xl md:text-3xl font-bold text-white tracking-tight">
                  Setup Downloads &amp; Windows Build Package
                </h2>
                <p className="text-sm text-slate-300">
                  Everything needed to compile <span className="font-mono text-white">ARMANA-Setup.exe</span> on Windows 10/11 x64 or publish the source repository to GitHub.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Primary Download Artifact (col-span-7) */}
                <div className="lg:col-span-7 p-7 rounded-2xl bg-[#10131C] border border-white/10 flex flex-col justify-between space-y-6">
                  <div className="space-y-3">
                    <div className="text-xs text-rose-300 font-medium">Recommended Single-File Windows Downloader</div>
                    <h3 className="font-display text-xl font-bold text-white">
                      ARMANA-Web-Installer.cmd
                    </h3>
                    <p className="text-sm text-slate-300 leading-relaxed">
                      Double-click this single file on Windows 10/11 x64 — no manual ZIP extraction required. Because NSIS compiles native Windows binaries locally, the downloader installs Node.js LTS via <span className="font-mono text-slate-100">winget</span> if missing, fetches the Electron + Gemini + Fish Audio bundle, compiles <span className="font-mono text-slate-100">ARMANA-Setup.exe</span>, and launches the installer automatically.
                    </p>

                    <div className="pt-2 flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-[#080A0F] border border-white/10 text-xs font-mono text-slate-300">
                      <span className="truncate">
                        curl -L &quot;{typeof window !== 'undefined' ? window.location.origin : ''}/api/download/windows-installer&quot; -o ARMANA-Web-Installer.cmd &amp;&amp; ARMANA-Web-Installer.cmd
                      </span>
                      <button
                        onClick={handleCopyCommand}
                        className="inline-flex items-center gap-1 text-slate-300 hover:text-white shrink-0 cursor-pointer"
                      >
                        {copiedCmd ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedCmd ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-white/10">
                    <span className="text-xs font-mono text-slate-400">
                      Target: Windows 10/11 x64 · Builds &amp; Launches ARMANA-Setup.exe
                    </span>
                    <button
                      onClick={() =>
                        handleDownload('/api/download/windows-installer', 'ARMANA-Web-Installer.cmd')
                      }
                      disabled={downloadingFile !== null}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-rose-500 hover:bg-rose-400 disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>
                        {downloadingFile === 'ARMANA-Web-Installer.cmd'
                          ? 'Preparing...'
                          : 'Download ARMANA-Web-Installer.cmd'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Secondary Individual Downloads (col-span-5) */}
                <div className="lg:col-span-5 space-y-4">
                  <div className="p-5 rounded-xl bg-[#10131C] border border-white/10 flex items-center justify-between gap-4">
                    <div className="min-w-0 space-y-1">
                      <div className="font-display text-sm font-semibold text-white flex items-center gap-2">
                        <Terminal className="w-4 h-4 text-rose-400 shrink-0" />
                        <span>ARMANA-Windows-Setup-Kit.zip</span>
                      </div>
                      <p className="text-xs text-slate-400">
                        Offline source &amp; NSIS packaging archive for manual builds or GitHub upload.
                      </p>
                    </div>
                    <button
                      onClick={() =>
                        handleDownload('/api/download/windows-setup-kit', 'ARMANA-Windows-Setup-Kit.zip')
                      }
                      className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white shrink-0 cursor-pointer"
                    >
                      Download
                    </button>
                  </div>

                  <div className="p-5 rounded-xl bg-[#10131C] border border-white/10 flex items-center justify-between gap-4">
                    <div className="min-w-0 space-y-1">
                      <div className="font-display text-sm font-semibold text-white flex items-center gap-2">
                        <FolderGit2 className="w-4 h-4 text-rose-400 shrink-0" />
                        <span>GitHub README.md</span>
                      </div>
                      <p className="text-xs text-slate-400">
                        Full repository documentation ready for your GitHub project root.
                      </p>
                    </div>
                    <button
                      onClick={() => handleDownload('/api/download/readme', 'README.md')}
                      className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white shrink-0 cursor-pointer"
                    >
                      Download
                    </button>
                  </div>

                  <div className="p-5 rounded-xl bg-[#10131C] border border-white/10 flex items-center justify-between gap-4">
                    <div className="min-w-0 space-y-1">
                      <div className="font-display text-sm font-semibold text-white flex items-center gap-2">
                        <SlidersHorizontal className="w-4 h-4 text-rose-400 shrink-0" />
                        <span>Interactive Web Preview</span>
                      </div>
                      <p className="text-xs text-slate-400">
                        Test Armana’s desktop companion stage and customization studio now.
                      </p>
                    </div>
                    <button
                      onClick={onLaunchStudio}
                      className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white shrink-0 cursor-pointer"
                    >
                      Open Studio
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Editorial Capabilities Section */}
            <section className="max-w-7xl mx-auto px-6 space-y-8">
              <div className="max-w-2xl space-y-2">
                <h2 className="font-display text-2xl md:text-3xl font-bold text-white tracking-tight">
                  Engineered for native Windows presence
                </h2>
                <p className="text-sm text-slate-300">
                  Built cleanly across Electron main, preload, and local backend modules with strict path and command safeguards.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="p-6 rounded-xl bg-[#10131C] border border-white/10 space-y-3">
                  <div className="flex items-center gap-2.5 text-white font-display font-semibold">
                    <Monitor className="w-4 h-4 text-rose-400" />
                    <span>01. Transparent Always-on-Top Desktop Stage</span>
                  </div>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Frameless Electron window remembers multi-monitor coordinates, supports click-through mode, integrates with Windows login startup, and preserves your exact Normal and HMPH character references.
                  </p>
                </div>

                <div className="p-6 rounded-xl bg-[#10131C] border border-white/10 space-y-3">
                  <div className="flex items-center gap-2.5 text-white font-display font-semibold">
                    <Mic className="w-4 h-4 text-rose-400" />
                    <span>02. Fish Audio Natsuki Voice &amp; Gemini Live</span>
                  </div>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Uses Fish Audio (<span className="font-mono text-slate-100">66266e76119b49fa9b377913bd63d40c</span>) for authentic Natsuki anime voice output with Gemini 3.8 TTS fallback, plus Gemini 4 Live bidirectional voice and audio lip-sync.
                  </p>
                </div>

                <div className="p-6 rounded-xl bg-[#10131C] border border-white/10 space-y-3">
                  <div className="flex items-center gap-2.5 text-white font-display font-semibold">
                    <FileCode2 className="w-4 h-4 text-rose-400" />
                    <span>03. Project Scaffolding &amp; App Launching</span>
                  </div>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Generates Python and Node.js starter projects, manages files, launches Chrome, File Explorer, Windows Terminal, or VS Code, and inspects live CPU, RAM, and disk metrics.
                  </p>
                </div>

                <div className="p-6 rounded-xl bg-[#10131C] border border-white/10 space-y-3">
                  <div className="flex items-center gap-2.5 text-white font-display font-semibold">
                    <ShieldCheck className="w-4 h-4 text-rose-400" />
                    <span>04. Directory Confinement &amp; Approval Gate</span>
                  </div>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Every filesystem tool validates canonical containment inside authorized directories, PowerShell commands require explicit confirmation, and Emergency Stop halts active tasks immediately.
                  </p>
                </div>
              </div>
            </section>

            {/* Reference Sprites Strip (Transparent RGBA sprites on dark surface) */}
            <section className="max-w-7xl mx-auto px-6">
              <div className="p-7 rounded-2xl bg-[#10131C] border border-white/10 grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
                {Object.entries(REFERENCE_SPRITES).map(([key, refItem]) => (
                  <div key={key} className="flex items-center gap-4">
                    <img
                      src={refItem.src}
                      alt={refItem.label}
                      referrerPolicy="no-referrer"
                      className="w-16 h-20 object-contain shrink-0 drop-shadow-[0_6px_12px_rgba(0,0,0,0.45)]"
                    />
                    <div className="space-y-1">
                      <div className="font-display text-sm font-semibold text-white">{refItem.label}</div>
                      <p className="text-xs text-slate-400 leading-snug">{refItem.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </div>

      {/* Quiet Footer */}
      <footer className="border-t border-white/10 py-6 px-6 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <span>ARMANA AI — Native Windows Desktop Companion</span>
          <div className="flex items-center gap-5">
            <button onClick={() => setTab('landing')} className="hover:text-slate-300 cursor-pointer">
              Overview
            </button>
            <button onClick={() => setTab('readme')} className="hover:text-slate-300 cursor-pointer">
              GitHub README
            </button>
            <button
              onClick={() =>
                handleDownload('/api/download/windows-installer', 'ARMANA-Web-Installer.cmd')
              }
              className="hover:text-slate-300 cursor-pointer"
            >
              Windows Installer (.cmd)
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
