import React, { useEffect, useState } from 'react';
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
  Square,
  Terminal,
  Volume2,
} from 'lucide-react';
import { ArmanaSpriteEngine } from '../character/ArmanaSpriteEngine';
import { REFERENCE_SPRITES } from '../character/expressionCatalog';
import type { ExpressionId, VoiceEmotion } from '../shared/types';
import { downloadServerFile } from '../utils/downloadFile';
import { voiceController } from '../voice/voiceEngine';
import { GitHubReadmePage } from './GitHubReadmePage';

export type WebsiteTab = 'landing' | 'readme';

interface ArmanaWebsiteProps {
  initialTab?: WebsiteTab;
  onLaunchCompanion: () => void;
  onLaunchStudio: () => void;
}

const HERO_PRESETS: Array<{
  expr: ExpressionId;
  emotion: VoiceEmotion;
  label: string;
  line: string;
}> = [
  {
    expr: 'neutral',
    emotion: 'normal',
    label: 'Normal',
    line: 'Hmph. Ready to actually get some work done on your desktop today?',
  },
  {
    expr: 'embarrassed',
    emotion: 'embarrassed',
    label: 'Shy',
    line: "W-WHAT?! Don't just say embarrassing things out of nowhere!",
  },
  {
    expr: 'hmph',
    emotion: 'annoyed',
    label: 'HMPH',
    line: "Excuse me?! Don't look at me like that, baka!",
  },
  {
    expr: 'annoyed',
    emotion: 'annoyed',
    label: 'Glare',
    line: 'Seriously? You need MY help with something that simple?',
  },
  {
    expr: 'excited',
    emotion: 'excited',
    label: 'Pointing',
    line: 'Hey, listen to me! That idea is actually amazing—let me build it!',
  },
  {
    expr: 'sad',
    emotion: 'whispering',
    label: 'Sad',
    line: "...That's actually kind of mean. Don't just ignore me like that...",
  },
];

export const ArmanaWebsite: React.FC<ArmanaWebsiteProps> = ({
  initialTab = 'landing',
  onLaunchCompanion,
  onLaunchStudio,
}) => {
  const [tab, setTab] = useState<WebsiteTab>(initialTab);
  const [heroExpr, setHeroExpr] = useState<ExpressionId>('neutral');
  const [heroLine, setHeroLine] = useState<string>(HERO_PRESETS[0].line);
  const [heroEmotion, setHeroEmotion] = useState<VoiceEmotion>('normal');
  const [isPreviewSpeaking, setIsPreviewSpeaking] = useState(false);
  const [previewMouth, setPreviewMouth] = useState(0);
  const [voiceFeedback, setVoiceFeedback] = useState<string | null>(null);

  const [downloadingFile, setDownloadingFile] = useState<string | null>(null);
  const [downloadFeedback, setDownloadFeedback] = useState<{
    filename: string;
    sizeKb?: string;
    objectUrl?: string;
    error?: string;
  } | null>(null);
  const [copiedCmd, setCopiedCmd] = useState(false);

  useEffect(() => {
    return () => {
      voiceController.stopSpeaking();
    };
  }, []);

  const handleSelectHeroPreset = (preset: (typeof HERO_PRESETS)[number]) => {
    setHeroExpr(preset.expr);
    setHeroEmotion(preset.emotion);
    setHeroLine(preset.line);
  };

  const handlePlayHeroVoice = async () => {
    if (isPreviewSpeaking) {
      voiceController.stopSpeaking();
      setIsPreviewSpeaking(false);
      setPreviewMouth(0);
      return;
    }
    setVoiceFeedback(null);
    try {
      await voiceController.speak({
        text: heroLine,
        emotion: heroEmotion,
        provider: 'fish_audio',
        fishReferenceId: '66266e76119b49fa9b377913bd63d40c',
        fishModel: 's3-pro',
        voiceName: 'Kore',
        ttsModel: 'gemini-3.8-flash-lite-tts',
        speed: 1.05,
        volume: 0.9,
        onStart: (meta) => {
          setIsPreviewSpeaking(true);
          if (meta?.provider === 'fish_audio') {
            setVoiceFeedback('Playing Fish Audio (Natsuki voice)');
          } else {
            setVoiceFeedback('Playing Gemini TTS fallback');
          }
        },
        onMouthAmplitude: (amp) => setPreviewMouth(amp),
        onEnd: () => {
          setIsPreviewSpeaking(false);
          setPreviewMouth(0);
        },
      });
    } catch (err) {
      setIsPreviewSpeaking(false);
      setPreviewMouth(0);
      setVoiceFeedback(err instanceof Error ? err.message : 'Voice playback unavailable.');
    }
  };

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
      <header className="sticky top-0 z-30 bg-[#090B10]/92 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <button
            onClick={() => setTab('landing')}
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            ARMANA
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-400">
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

          <div className="flex items-center shrink-0">
            <button
              onClick={() =>
                handleDownload('/api/download/windows-installer', 'ARMANA-Setup.exe')
              }
              disabled={downloadingFile !== null}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 disabled:opacity-60 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                {downloadingFile === 'ARMANA-Setup.exe'
                  ? 'Downloading...'
                  : 'Download Setup.exe'}
              </span>
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1">
        {tab === 'readme' ? (
          <GitHubReadmePage
            onDownloadKit={() =>
              handleDownload('/api/download/windows-installer', 'ARMANA-Web-Installer.cmd')
            }
          />
        ) : (
          <div className="space-y-24 pb-20">
            {/* Hero Section + Aligned Quantitative Spec Strip */}
            <section className="max-w-7xl mx-auto px-6 pt-14 md:pt-20 space-y-12">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
                <div className="lg:col-span-7 flex flex-col justify-between space-y-8">
                  <div className="space-y-6">
                    <div className="text-xs text-slate-400 flex flex-wrap items-center gap-2">
                      <span>Windows x64 Desktop Companion</span>
                      <span aria-hidden="true">·</span>
                      <span>Electron + NSIS Installer</span>
                      <span aria-hidden="true">·</span>
                      <span>Fish Audio Natsuki &amp; Gemini AI</span>
                    </div>

                    <h1 className="font-display font-bold text-white tracking-tight leading-[1.08] [text-wrap:balance] text-[clamp(2.25rem,4vw,3.75rem)]">
                      A tsundere desktop companion built natively for Windows.
                    </h1>

                    <p className="text-base text-slate-300 leading-relaxed max-w-2xl">
                      ARMANA lives directly over your Windows desktop as a transparent, frameless Electron character with 22 contextual Natsuki expressions, smooth lip-sync, Fish Audio voice cloning, real-time Gemini 4 Live audio, and directory-confined PC automation.
                    </p>
                  </div>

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

                  <div className="flex flex-wrap items-center gap-4">
                    <button
                      onClick={() =>
                        handleDownload('/api/download/windows-installer', 'ARMANA-Web-Installer.cmd')
                      }
                      disabled={downloadingFile !== null}
                      className="inline-flex items-center gap-2.5 px-6 py-3 rounded-lg bg-rose-500 hover:bg-rose-400 disabled:opacity-60 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#141722] border border-white/12 hover:border-white/25 text-slate-200 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <BookOpen className="w-4 h-4 text-rose-400" />
                      <span>View GitHub README</span>
                    </button>

                    <button
                      onClick={onLaunchCompanion}
                      className="inline-flex items-center gap-1.5 px-3 py-3 text-sm font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>Launch Live Stage</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Right Column: Interactive Natsuki Voice + Expression Preview Stage */}
                <div className="lg:col-span-5 flex flex-col">
                  <div className="flex-1 rounded-2xl bg-[#10131C] border border-white/10 p-6 flex flex-col justify-between space-y-4">
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span className="font-medium text-white">Interactive Natsuki Stage</span>
                      <span className="font-mono text-rose-300">{heroExpr.replace(/_/g, ' ')}</span>
                    </div>

                    <div className="relative h-[370px] rounded-xl bg-[radial-gradient(ellipse_at_bottom,rgba(244,63,94,0.12),transparent_65%)] bg-[#080A0F] border border-white/5 flex items-end justify-center overflow-hidden">
                      <ArmanaSpriteEngine
                        expression={heroExpr}
                        scale={0.94}
                        animationIntensity="medium"
                        autoBlink={true}
                        isSpeaking={isPreviewSpeaking}
                        mouthOpen={previewMouth}
                        onPoke={() => {
                          const next = HERO_PRESETS[heroExpr === 'hmph' ? 3 : 1];
                          handleSelectHeroPreset(next);
                        }}
                      />
                    </div>

                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-[#090B10] border border-white/10">
                        <p className="text-xs text-slate-200 leading-snug line-clamp-2">“{heroLine}”</p>
                        <button
                          onClick={handlePlayHeroVoice}
                          title={isPreviewSpeaking ? 'Stop preview' : 'Play Natsuki voice preview'}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-rose-500 hover:bg-rose-400 text-white text-xs font-medium shrink-0 whitespace-nowrap cursor-pointer"
                        >
                          {isPreviewSpeaking ? <Square className="w-3 h-3" /> : <Volume2 className="w-3.5 h-3.5" />}
                          <span>{isPreviewSpeaking ? 'Stop' : 'Speak'}</span>
                        </button>
                      </div>

                      {voiceFeedback && (
                        <div className="text-[11px] text-slate-400">{voiceFeedback}</div>
                      )}

                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                        {HERO_PRESETS.map((preset) => (
                          <button
                            key={preset.expr}
                            onClick={() => handleSelectHeroPreset(preset)}
                            className={`px-2 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                              heroExpr === preset.expr
                                ? 'bg-rose-500 border-rose-400 text-white'
                                : 'bg-[#0B0D13] border-white/10 text-slate-300 hover:text-white'
                            }`}
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Full-Width 4-Column Quantitative Strip */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-6 pt-8 border-t border-white/10">
                <div>
                  <div className="font-mono text-2xl font-semibold text-white tabular-nums">22</div>
                  <div className="text-xs text-slate-400 mt-1">Contextual Facial Expressions</div>
                </div>
                <div>
                  <div className="font-mono text-2xl font-semibold text-white tabular-nums">8</div>
                  <div className="text-xs text-slate-400 mt-1">Directed Anime Voice Emotions</div>
                </div>
                <div>
                  <div className="font-mono text-2xl font-semibold text-white tabular-nums">Win x64</div>
                  <div className="text-xs text-slate-400 mt-1">Bundled NSIS Setup Target</div>
                </div>
                <div>
                  <div className="font-mono text-2xl font-semibold text-white tabular-nums">4 Tiers</div>
                  <div className="text-xs text-slate-400 mt-1">Configurable Tsundere Intensity</div>
                </div>
              </div>
            </section>

            {/* Download & Setup Files Section */}
            <section className="max-w-7xl mx-auto px-6 space-y-8">
              <div className="max-w-2xl space-y-2">
                <h2 className="font-display text-2xl md:text-3xl font-bold text-white tracking-tight">
                  Windows Installer &amp; Build Artifacts
                </h2>
                <p className="text-sm text-slate-300">
                  Run the single-file launcher directly on Windows 10/11 x64 to build and start <span className="font-mono text-white">ARMANA-Setup.exe</span>, or grab the source archive for GitHub Actions CI.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 p-7 rounded-2xl bg-[#10131C] border border-white/10 flex flex-col justify-between space-y-6">
                  <div className="space-y-3">
                    <div className="text-xs text-rose-300 font-medium">Single-File Windows Downloader &amp; Setup Builder</div>
                    <h3 className="font-display text-xl font-bold text-white">
                      ARMANA-Web-Installer.cmd
                    </h3>
                    <p className="text-sm text-slate-300 leading-relaxed">
                      Double-click on Windows with zero manual ZIP extraction. It verifies Node.js 22 LTS (auto-installing via <span className="font-mono text-slate-100">winget</span> if missing), fetches the Electron + Fish Audio + Gemini bundle, optionally prompts for your <span className="font-mono text-slate-100">.env</span> keys, compiles <span className="font-mono text-slate-100">ARMANA-Setup.exe</span> via NSIS, and launches the setup wizard.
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
                      Target: Windows 10/11 x64 · Auto-compiles &amp; launches ARMANA-Setup.exe
                    </span>
                    <button
                      onClick={() =>
                        handleDownload('/api/download/windows-installer', 'ARMANA-Web-Installer.cmd')
                      }
                      disabled={downloadingFile !== null}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-rose-500 hover:bg-rose-400 disabled:opacity-60 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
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

                <div className="lg:col-span-5 space-y-4">
                  <div className="p-5 rounded-xl bg-[#10131C] border border-white/10 flex items-center justify-between gap-4">
                    <div className="min-w-0 space-y-1">
                      <div className="font-display text-sm font-semibold text-white flex items-center gap-2">
                        <Terminal className="w-4 h-4 text-rose-400 shrink-0" />
                        <span>ARMANA-Windows-Setup-Kit.zip</span>
                      </div>
                      <p className="text-xs text-slate-400">
                        Complete source + <span className="font-mono">.github/workflows/build-windows.yml</span> for GitHub CI.
                      </p>
                    </div>
                    <button
                      onClick={() =>
                        handleDownload('/api/download/windows-setup-kit', 'ARMANA-Windows-Setup-Kit.zip')
                      }
                      className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white shrink-0 whitespace-nowrap cursor-pointer"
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
                      className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white shrink-0 whitespace-nowrap cursor-pointer"
                    >
                      Download
                    </button>
                  </div>

                  <div className="p-5 rounded-xl bg-[#10131C] border border-white/10 flex items-center justify-between gap-4">
                    <div className="min-w-0 space-y-1">
                      <div className="font-display text-sm font-semibold text-white flex items-center gap-2">
                        <SlidersHorizontal className="w-4 h-4 text-rose-400 shrink-0" />
                        <span>Customization Studio</span>
                      </div>
                      <p className="text-xs text-slate-400">
                        Configure expressions, Natsuki voice models, memory, and PC rules.
                      </p>
                    </div>
                    <button
                      onClick={onLaunchStudio}
                      className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white shrink-0 whitespace-nowrap cursor-pointer"
                    >
                      Open Studio
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Architectural Capabilities Section */}
            <section className="max-w-7xl mx-auto px-6 space-y-8">
              <div className="max-w-2xl space-y-2">
                <h2 className="font-display text-2xl md:text-3xl font-bold text-white tracking-tight">
                  Engineered for native Windows presence
                </h2>
                <p className="text-sm text-slate-300">
                  Zero-flicker transparent sprite rendering paired with bundled Express/WebSocket IPC inside a standalone Windows installer.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="p-6 rounded-xl bg-[#10131C] border border-white/10 space-y-3">
                  <div className="flex items-center gap-2.5 text-white font-display font-semibold">
                    <Monitor className="w-4 h-4 text-rose-400" />
                    <span>01. True In-Desktop Companion &amp; Startup</span>
                  </div>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Runs directly on your Windows desktop with no taskbar clutter, lets empty background clicks pass straight to desktop icons underneath, installs a custom Natsuki desktop icon, and starts automatically every time Windows boots.
                  </p>
                </div>

                <div className="p-6 rounded-xl bg-[#10131C] border border-white/10 space-y-3">
                  <div className="flex items-center gap-2.5 text-white font-display font-semibold">
                    <Mic className="w-4 h-4 text-rose-400" />
                    <span>02. Fish Audio Natsuki Voice &amp; Gemini Live</span>
                  </div>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Speaks with the Fish Audio Natsuki voice model (<span className="font-mono text-slate-100">66266e76119b49fa9b377913bd63d40c</span>) and smooth Gemini 3.8 TTS fallback, plus Gemini 4 Live audio streaming and 60fps lip-sync.
                  </p>
                </div>

                <div className="p-6 rounded-xl bg-[#10131C] border border-white/10 space-y-3">
                  <div className="flex items-center gap-2.5 text-white font-display font-semibold">
                    <FileCode2 className="w-4 h-4 text-rose-400" />
                    <span>03. Coding Projects &amp; Windows Launcher</span>
                  </div>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Generates Python and Node.js projects, reads/writes code, launches Chrome, Explorer, Windows Terminal, or VS Code, opens URLs, and inspects live CPU, RAM, and disk space.
                  </p>
                </div>

                <div className="p-6 rounded-xl bg-[#10131C] border border-white/10 space-y-3">
                  <div className="flex items-center gap-2.5 text-white font-display font-semibold">
                    <ShieldCheck className="w-4 h-4 text-rose-400" />
                    <span>04. Canonical Path Containment &amp; Emergency Stop</span>
                  </div>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Every filesystem tool verifies symlink-safe canonical containment inside authorized folders, queues elevated PowerShell commands for explicit approval, and supports instant task termination.
                  </p>
                </div>
              </div>
            </section>

            {/* Reference Sprites Strip */}
            <section className="max-w-7xl mx-auto px-6">
              <div className="p-7 rounded-2xl bg-[#10131C] border border-white/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 items-center">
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
