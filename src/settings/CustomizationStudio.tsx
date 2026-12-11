import React, { useEffect, useState } from 'react';
import {
  Activity,
  Bot,
  Cpu,
  FolderOpen,
  Home,
  Mic,
  Monitor,
  OctagonAlert,
  Plus,
  Search,
  ShieldCheck,
  Smile,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { ArmanaSpriteEngine } from '../character/ArmanaSpriteEngine';
import { EXPRESSION_LIST, REFERENCE_SPRITES } from '../character/expressionCatalog';
import { getElectronBridge, isElectronRuntime } from '../electron/bridge';
import type {
  ActivityLogEntry,
  ArmanaSettings,
  ChatMessage,
  ExpressionId,
  MemoryItem,
  MonitorInfo,
  SystemSnapshot,
  VoiceEmotion,
} from '../shared/types';
import { voiceController } from '../voice/voiceEngine';

type StudioPage = 'home' | 'character' | 'personality' | 'voice' | 'ai' | 'desktop' | 'automation';

interface CustomizationStudioProps {
  settings: ArmanaSettings;
  onUpdateSettings: (next: ArmanaSettings) => void;
  onBackToDesktop: () => void;
  onOpenWebsite?: () => void;
  history: ChatMessage[];
  onClearHistory: () => void;
  logs: ActivityLogEntry[];
  onRefreshLogs: () => void;
  geminiConfigured: boolean;
  fishAudioConfigured: boolean;
}

const VOICE_EMOTIONS: Array<{ id: VoiceEmotion; label: string; sample: string }> = [
  { id: 'normal', label: 'Normal', sample: 'Hmph. What do you want me to look at next?' },
  { id: 'happy', label: 'Happy', sample: 'Good morning! Ready to build something cool today?' },
  { id: 'annoyed', label: 'Annoyed', sample: 'Excuse me?! Why are you making me do everything twice? Hmph!' },
  { id: 'embarrassed', label: 'Embarrassed', sample: "W-WHAT?! Don't just say things like that out of nowhere, baka!" },
  { id: 'angry', label: 'Angry', sample: 'Stop poking me or I am locking your workspace!' },
  { id: 'sleepy', label: 'Sleepy', sample: 'Ugh... five more minutes... why are you awake so early...' },
  { id: 'excited', label: 'Excited', sample: 'Ooh! That Python architecture idea is actually brilliant! Let me code it!' },
  { id: 'whispering', label: 'Whispering', sample: "Hey... don't tell anyone, okay? I actually checked your logs for you." },
];

export const CustomizationStudio: React.FC<CustomizationStudioProps> = ({
  settings,
  onUpdateSettings,
  onBackToDesktop,
  onOpenWebsite,
  history,
  onClearHistory,
  logs,
  onRefreshLogs,
  geminiConfigured,
  fishAudioConfigured,
}) => {
  const isElectron = isElectronRuntime();
  const bridge = getElectronBridge();

  const [page, setPage] = useState<StudioPage>('home');
  const [previewExpr, setPreviewExpr] = useState<ExpressionId>(settings.character.defaultExpression);
  const [isTestSpeaking, setIsTestSpeaking] = useState(false);
  const [testMouth, setTestMouth] = useState(0);

  const [systemSnapshot, setSystemSnapshot] = useState<SystemSnapshot | null>(null);
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [memoryQuery, setMemoryQuery] = useState('');
  const [newMemoryText, setNewMemoryText] = useState('');
  const [newMemoryCategory, setNewMemoryCategory] = useState<MemoryItem['category']>('preference');

  const [voices, setVoices] = useState<Array<{ id: string; display_name?: string; description?: string }>>([]);
  const [mics, setMics] = useState<Array<{ deviceId: string; label: string }>>([]);
  const [displays, setDisplays] = useState<MonitorInfo[]>([]);
  const [newDirInput, setNewDirInput] = useState('');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [exprGroupFilter, setExprGroupFilter] = useState<'All' | 'Normal' | 'Tsundere' | 'Expressive'>('All');
  const [exprSearch, setExprSearch] = useState('');
  const [logStatusFilter, setLogStatusFilter] = useState<'all' | 'success' | 'pending' | 'blocked'>('all');

  useEffect(() => {
    fetch('/api/system/snapshot')
      .then((r) => r.json())
      .then(setSystemSnapshot)
      .catch(() => {});

    fetch('/api/memory')
      .then((r) => r.json())
      .then((d) => setMemories(d.memories || []))
      .catch(() => {});

    fetch('/api/voice/presets')
      .then((r) => r.json())
      .then((d) => setVoices(d.voices || []))
      .catch(() => {});

    if (navigator.mediaDevices?.enumerateDevices) {
      navigator.mediaDevices
        .enumerateDevices()
        .then((list) => {
          const audioIns = list
            .filter((d) => d.kind === 'audioinput')
            .map((d, idx) => ({
              deviceId: d.deviceId || `mic-${idx}`,
              label: d.label || `Microphone ${idx + 1}`,
            }));
          setMics(audioIns);
        })
        .catch(() => {});
    }

    if (bridge) {
      bridge.getDisplays().then(setDisplays).catch(() => {});
    } else {
      setDisplays([
        {
          id: 1,
          label: 'Primary Windows Display',
          width: window.screen.width,
          height: window.screen.height,
          x: 0,
          y: 0,
          isPrimary: true,
        },
      ]);
    }
  }, [bridge]);

  const notify = (msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => setStatusNotice(null), 3500);
  };

  const handleTestVoiceEmotion = async (emo: VoiceEmotion, text: string) => {
    try {
      await voiceController.speak({
        text,
        emotion: emo,
        provider: settings.voice.provider,
        fishReferenceId: settings.voice.fishReferenceId,
        fishModel: settings.voice.fishModel,
        strictProvider: settings.voice.provider === 'fish_audio',
        voiceName: settings.voice.voiceName,
        ttsModel: settings.voice.ttsModel,
        speed: settings.voice.speed,
        volume: settings.voice.volume,
        onStart: (meta) => {
          setIsTestSpeaking(true);
          if (meta?.provider === 'fish_audio') {
            notify('Playing Fish Audio (Natsuki voice)');
          } else if (meta?.voiceName) {
            notify(`Playing Gemini TTS (${meta.voiceName})`);
          }
        },
        onMouthAmplitude: (amp) => setTestMouth(amp),
        onEnd: () => {
          setIsTestSpeaking(false);
          setTestMouth(0);
        },
      });
    } catch (err) {
      setIsTestSpeaking(false);
      setTestMouth(0);
      notify(err instanceof Error ? err.message : 'TTS preview failed');
    }
  };

  const handleAddMemory = async () => {
    if (!newMemoryText.trim()) return;
    const resp = await fetch('/api/memory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: newMemoryText.trim(), category: newMemoryCategory }),
    });
    const data = await resp.json();
    if (data.memory) {
      setMemories((prev) => [data.memory, ...prev]);
      setNewMemoryText('');
      notify('Memory embedded and saved with Gemini Embedding 2');
    }
  };

  const handleSemanticSearch = async () => {
    if (!memoryQuery.trim()) {
      const resp = await fetch('/api/memory');
      const data = await resp.json();
      setMemories(data.memories || []);
      return;
    }
    const resp = await fetch('/api/memory/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: memoryQuery, topK: 8 }),
    });
    const data = await resp.json();
    if (data.results) {
      setMemories(data.results);
    }
  };

  const handleDeleteMemory = async (id: string) => {
    const resp = await fetch(`/api/memory/${id}`, { method: 'DELETE' });
    const data = await resp.json();
    if (data.memories) setMemories(data.memories);
  };

  const handleEmergencyStop = async () => {
    const resp = await fetch('/api/automation/emergency-stop', { method: 'POST' });
    const data = await resp.json();
    onRefreshLogs();
    notify(`Emergency Stop executed: ${data.killedCount} active process(es) terminated, ${data.clearedPending} pending cleared.`);
  };

  const handleAddDirectory = async () => {
    if (bridge) {
      const picked = await bridge.pickDirectory();
      if (picked && !settings.automation.authorizedDirectories.includes(picked)) {
        onUpdateSettings({
          ...settings,
          automation: {
            ...settings.automation,
            authorizedDirectories: [...settings.automation.authorizedDirectories, picked],
          },
        });
        notify(`Authorized ${picked}`);
      }
      return;
    }
    if (!newDirInput.trim()) return;
    const dir = newDirInput.trim();
    if (!settings.automation.authorizedDirectories.includes(dir)) {
      onUpdateSettings({
        ...settings,
        automation: {
          ...settings.automation,
          authorizedDirectories: [...settings.automation.authorizedDirectories, dir],
        },
      });
      setNewDirInput('');
      notify(`Authorized directory added: ${dir}`);
    }
  };

  const navItems: Array<{ id: StudioPage; label: string; icon: React.ReactNode }> = [
    { id: 'home', label: 'Home', icon: <Home className="w-4 h-4" /> },
    { id: 'character', label: 'Character', icon: <Smile className="w-4 h-4" /> },
    { id: 'personality', label: 'Personality', icon: <Sparkles className="w-4 h-4" /> },
    { id: 'voice', label: 'Voice', icon: <Volume2 className="w-4 h-4" /> },
    { id: 'ai', label: 'AI & Memory', icon: <Bot className="w-4 h-4" /> },
    { id: 'desktop', label: 'Desktop & Installer', icon: <Monitor className="w-4 h-4" /> },
    { id: 'automation', label: 'Automation', icon: <ShieldCheck className="w-4 h-4" /> },
  ];

  return (
    <div className="flex h-full w-full bg-[#0B0D13] text-slate-100 overflow-hidden">
      {/* Left Sidebar Navigation */}
      <aside className="w-64 shrink-0 border-r border-white/10 bg-[#0E1119] flex flex-col">
        <div className="px-6 py-5 border-b border-white/10">
          <div className="font-display text-lg font-bold tracking-tight text-white">ARMANA Studio</div>
          <p className="text-xs text-slate-400 mt-0.5">Windows Companion Controls</p>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const active = page === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setPage(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-rose-500/15 text-rose-200 border border-rose-500/30'
                    : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
                }`}
              >
                <span className={active ? 'text-rose-400' : 'text-slate-500'}>{item.icon}</span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-2">
          <button
            onClick={onBackToDesktop}
            className="w-full py-2.5 px-4 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            Return to Desktop Stage
          </button>
          {onOpenWebsite && !isElectron && (
            <button
              onClick={onOpenWebsite}
              className="w-full py-2 px-4 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
            >
              Downloads &amp; README
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Bar Contract */}
        <header className="flex items-center justify-between gap-8 px-8 py-4 border-b border-white/10 bg-[#0B0D13]">
          <div className="text-sm text-slate-400 whitespace-nowrap shrink-0">
            <span>ARMANA</span>
            <span className="mx-2">/</span>
            <span className="text-white font-medium capitalize">{page}</span>
          </div>

          <div className="flex items-center gap-3">
            {statusNotice && (
              <span className="text-xs text-emerald-300 bg-emerald-950/50 border border-emerald-500/30 px-3 py-1.5 rounded-lg">
                {statusNotice}
              </span>
            )}
            <button
              onClick={handleEmergencyStop}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600/90 hover:bg-rose-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <OctagonAlert className="w-3.5 h-3.5" />
              <span>Emergency Stop</span>
            </button>
          </div>
        </header>

        {/* Scrollable Page Body */}
        <div className="flex-1 overflow-y-auto p-8 space-y-8">
          {/* PAGE 1: HOME */}
          {page === 'home' && (
            <div className="max-w-5xl space-y-8">
              <div>
                <h1 className="font-display text-2xl font-bold text-white">Companion Overview</h1>
                <p className="text-sm text-slate-400 mt-1">
                  Live runtime readiness for Armana’s desktop avatar, Gemini brain, voice engine, and Windows automation agent.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="p-5 rounded-xl bg-[#121520] border border-white/10 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Assistant Status</span>
                    <Activity className="w-4 h-4 text-emerald-400" />
                  </div>
                  <div className="font-display text-xl font-bold text-white">
                    {settings.desktop.sleepMode ? 'Sleeping' : settings.desktop.companionVisible ? 'Active on Desktop' : 'Hidden'}
                  </div>
                  <div className="text-xs text-slate-400">
                    Tsundere intensity: <span className="text-rose-300 capitalize">{settings.personality.tsundereIntensity}</span>
                  </div>
                </div>

                <div className="p-5 rounded-xl bg-[#121520] border border-white/10 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>AI Connection</span>
                    <Bot className="w-4 h-4 text-sky-400" />
                  </div>
                  <div className="font-display text-xl font-bold text-white">
                    {geminiConfigured ? 'Gemini Connected' : 'Awaiting Key'}
                  </div>
                  <div className="text-xs text-slate-400 font-mono">
                    {settings.ai.lowLatencyMode ? 'gemini-3.5-flash-lite' : settings.ai.model}
                  </div>
                </div>

                <div className="p-5 rounded-xl bg-[#121520] border border-white/10 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Voice Engine</span>
                    <Mic className="w-4 h-4 text-rose-400" />
                  </div>
                  <div className="font-display text-xl font-bold text-white">
                    {settings.voice.muted
                      ? 'Muted'
                      : settings.voice.provider === 'fish_audio'
                      ? fishAudioConfigured
                        ? 'Fish Audio Active'
                        : 'Gemini Fallback'
                      : `${settings.voice.voiceName} Ready`}
                  </div>
                  <div className="text-xs text-slate-400 font-mono truncate">
                    {settings.voice.provider === 'fish_audio'
                      ? fishAudioConfigured
                        ? `Natsuki · ${settings.voice.fishModel}`
                        : 'Add FISH_AUDIO_API_KEY in Secrets'
                      : settings.voice.ttsModel}
                  </div>
                </div>
              </div>

              {systemSnapshot && (
                <div className="p-6 rounded-xl bg-[#121520] border border-white/10 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-base font-semibold text-white flex items-center gap-2">
                      <Cpu className="w-4 h-4 text-rose-400" />
                      Host System Snapshot
                    </h2>
                    <span className="text-xs font-mono text-slate-400 tabular-nums">
                      {systemSnapshot.platform} · {systemSnapshot.arch} · {systemSnapshot.hostname}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                    <div>
                      <div className="text-xs text-slate-400">Logical CPUs</div>
                      <div className="font-mono font-semibold text-white tabular-nums mt-0.5">{systemSnapshot.cpus}</div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-400">Available RAM</div>
                      <div className="font-mono font-semibold text-white tabular-nums mt-0.5">
                        {systemSnapshot.freeMemoryGb} / {systemSnapshot.totalMemoryGb} GB
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-400">Host Uptime</div>
                      <div className="font-mono font-semibold text-white tabular-nums mt-0.5">{systemSnapshot.uptimeHours} hrs</div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-400">Authorized Roots</div>
                      <div className="font-mono font-semibold text-white tabular-nums mt-0.5">
                        {settings.automation.authorizedDirectories.length}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="p-6 rounded-xl bg-[#121520] border border-white/10 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-semibold text-white">Recent Tasks & Activity</h2>
                  <button
                    onClick={() => setPage('automation')}
                    className="text-xs text-rose-300 hover:text-rose-200 cursor-pointer"
                  >
                    Open Automation Logs
                  </button>
                </div>
                {logs.length === 0 ? (
                  <p className="text-sm text-slate-400">
                    No automation actions recorded yet. Ask Armana to scaffold a Python project or inspect system diagnostics.
                  </p>
                ) : (
                  <div className="divide-y divide-white/10">
                    {logs.slice(0, 6).map((log) => (
                      <div key={log.id} className="py-2.5 flex items-center justify-between gap-4 text-xs">
                        <div className="min-w-0">
                          <span className="font-medium text-white">{log.action}</span>
                          <span className="text-slate-500 mx-2">·</span>
                          <span className="font-mono text-slate-400 truncate">{log.target}</span>
                        </div>
                        <span className="tabular-nums text-slate-400 shrink-0">
                          {log.status} · {new Date(log.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* PAGE 2: CHARACTER */}
          {page === 'character' && (
            <div className="max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-5 space-y-6">
                <div className="p-6 rounded-xl bg-[#121520] border border-white/10 flex flex-col items-center">
                  <div className="w-full flex items-center justify-between mb-2">
                    <h2 className="font-display text-base font-semibold text-white">Live Character Preview</h2>
                    <span className="text-xs text-rose-300">{previewExpr.replace(/_/g, ' ')}</span>
                  </div>
                  <div className="h-[410px] w-full flex items-end justify-center overflow-hidden rounded-lg bg-[#090B10] border border-white/5">
                    <ArmanaSpriteEngine
                      expression={previewExpr}
                      scale={settings.character.scale}
                      animationIntensity={settings.character.animationIntensity}
                      autoBlink={settings.character.autoBlink}
                      isSpeaking={isTestSpeaking}
                      mouthOpen={testMouth}
                    />
                  </div>
                  <div className="w-full flex items-center justify-between gap-3 pt-3">
                    <span className="text-xs text-slate-400">Test expression &amp; lip-sync voice</span>
                    <button
                      onClick={() => {
                        const matched = EXPRESSION_LIST.find((e) => e.id === previewExpr);
                        handleTestVoiceEmotion(
                          matched?.defaultEmotion || 'normal',
                          previewExpr === 'hmph'
                            ? "Hmph! Don't stare at me like that, baka!"
                            : previewExpr === 'embarrassed' || previewExpr === 'blushing'
                            ? "W-What?! Stop looking at me!"
                            : "Good to see you! Ready whenever you are."
                        );
                      }}
                      className="px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-medium cursor-pointer"
                    >
                      Speak Preview
                    </button>
                  </div>
                </div>

                {/* Critical Reference Images Showcase */}
                <div className="p-5 rounded-xl bg-[#121520] border border-white/10 space-y-3">
                  <h3 className="font-display text-sm font-semibold text-white">Character Visual References (6)</h3>
                  <div className="grid grid-cols-3 gap-2.5">
                    {Object.entries(REFERENCE_SPRITES).map(([key, refItem]) => (
                      <button
                        key={key}
                        onClick={() =>
                          setPreviewExpr(
                            key === 'hmph'
                              ? 'hmph'
                              : key === 'shy'
                              ? 'embarrassed'
                              : key === 'annoyed'
                              ? 'annoyed'
                              : key === 'pointing'
                              ? 'excited'
                              : key === 'sad'
                              ? 'sad'
                              : 'neutral'
                          )
                        }
                        className="p-2 rounded-lg bg-[#0B0D13] border border-white/10 hover:border-rose-400/50 text-left transition-colors cursor-pointer"
                      >
                        <img
                          src={refItem.src}
                          alt={refItem.label}
                          referrerPolicy="no-referrer"
                          className="w-full h-24 object-contain rounded"
                        />
                        <div className="text-[11px] font-medium text-white mt-2 truncate">{refItem.label}</div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 space-y-6">
                <div className="p-6 rounded-xl bg-[#121520] border border-white/10 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-display text-base font-semibold text-white">Facial Expression States (22)</h2>
                    <input
                      type="text"
                      value={exprSearch}
                      onChange={(e) => setExprSearch(e.target.value)}
                      placeholder="Filter expressions..."
                      className="px-3 py-1.5 rounded-lg bg-[#0B0D13] border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-rose-400"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#0B0D13] border border-white/10 w-fit">
                    {(['All', 'Normal', 'Tsundere', 'Expressive'] as const).map((g) => (
                      <button
                        key={g}
                        onClick={() => setExprGroupFilter(g)}
                        className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                          exprGroupFilter === g ? 'bg-rose-500 text-white' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                  {(['Normal', 'Tsundere', 'Expressive'] as const)
                    .filter((g) => exprGroupFilter === 'All' || exprGroupFilter === g)
                    .map((group) => {
                      const items = EXPRESSION_LIST.filter(
                        (e) =>
                          e.group === group &&
                          (!exprSearch.trim() ||
                            e.label.toLowerCase().includes(exprSearch.trim().toLowerCase()))
                      );
                      if (items.length === 0) return null;
                      return (
                        <div key={group} className="space-y-2">
                          <div className="text-xs font-medium text-slate-400">{group}</div>
                          <div className="flex flex-wrap gap-2">
                            {items.map((expr) => (
                              <button
                                key={expr.id}
                                onClick={() => {
                                  setPreviewExpr(expr.id);
                                  onUpdateSettings({
                                    ...settings,
                                    character: { ...settings.character, defaultExpression: expr.id },
                                  });
                                }}
                                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                                  previewExpr === expr.id
                                    ? 'bg-rose-500 text-white border-rose-400'
                                    : 'bg-[#0B0D13] text-slate-300 border-white/10 hover:border-white/25'
                                }`}
                              >
                                {expr.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                </div>

                <div className="p-6 rounded-xl bg-[#121520] border border-white/10 space-y-5">
                  <h2 className="font-display text-base font-semibold text-white">Position, Size & Motion</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="space-y-1.5 text-xs">
                      <span className="text-slate-300 flex justify-between">
                        <span>Character Scale</span>
                        <span className="font-mono tabular-nums">{settings.character.scale.toFixed(2)}x</span>
                      </span>
                      <input
                        type="range"
                        min={0.65}
                        max={1.45}
                        step={0.05}
                        value={settings.character.scale}
                        onChange={(e) =>
                          onUpdateSettings({
                            ...settings,
                            character: { ...settings.character, scale: Number(e.target.value) },
                          })
                        }
                        className="w-full accent-rose-500"
                      />
                    </label>

                    <label className="space-y-1.5 text-xs">
                      <span className="text-slate-300">Animation Intensity</span>
                      <select
                        value={settings.character.animationIntensity}
                        onChange={(e) =>
                          onUpdateSettings({
                            ...settings,
                            character: {
                              ...settings.character,
                              animationIntensity: e.target.value as 'low' | 'medium' | 'high',
                            },
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-[#0B0D13] border border-white/10 text-white"
                      >
                        <option value="low">Low (Subtle Idle)</option>
                        <option value="medium">Medium (Balanced)</option>
                        <option value="high">High (Energetic)</option>
                      </select>
                    </label>

                    <label className="space-y-1.5 text-xs">
                      <span className="text-slate-300">Character X / Y (px)</span>
                      <div className="flex gap-2">
                        <input
                          type="number"
                          value={Math.round(settings.character.characterX)}
                          onChange={(e) =>
                            onUpdateSettings({
                              ...settings,
                              character: { ...settings.character, characterX: Number(e.target.value) },
                            })
                          }
                          className="w-full px-3 py-2 rounded-lg bg-[#0B0D13] border border-white/10 font-mono tabular-nums text-white"
                        />
                        <input
                          type="number"
                          value={Math.round(settings.character.characterY)}
                          onChange={(e) =>
                            onUpdateSettings({
                              ...settings,
                              character: { ...settings.character, characterY: Number(e.target.value) },
                            })
                          }
                          className="w-full px-3 py-2 rounded-lg bg-[#0B0D13] border border-white/10 font-mono tabular-nums text-white"
                        />
                      </div>
                    </label>

                    <label className="space-y-1.5 text-xs">
                      <span className="text-slate-300">Speech Bubble X / Y (px)</span>
                      <div className="flex gap-2">
                        <input
                          type="number"
                          value={Math.round(settings.character.bubbleX)}
                          onChange={(e) =>
                            onUpdateSettings({
                              ...settings,
                              character: { ...settings.character, bubbleX: Number(e.target.value) },
                            })
                          }
                          className="w-full px-3 py-2 rounded-lg bg-[#0B0D13] border border-white/10 font-mono tabular-nums text-white"
                        />
                        <input
                          type="number"
                          value={Math.round(settings.character.bubbleY)}
                          onChange={(e) =>
                            onUpdateSettings({
                              ...settings,
                              character: { ...settings.character, bubbleY: Number(e.target.value) },
                            })
                          }
                          className="w-full px-3 py-2 rounded-lg bg-[#0B0D13] border border-white/10 font-mono tabular-nums text-white"
                        />
                      </div>
                    </label>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* PAGE 3: PERSONALITY */}
          {page === 'personality' && (
            <div className="max-w-4xl space-y-6">
              <div className="p-6 rounded-xl bg-[#121520] border border-white/10 space-y-5">
                <h2 className="font-display text-base font-semibold text-white">Tsundere Intensity</h2>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {(['subtle', 'normal', 'strong', 'maximum'] as const).map((level, idx) => (
                    <button
                      key={level}
                      onClick={() =>
                        onUpdateSettings({
                          ...settings,
                          personality: { ...settings.personality, tsundereIntensity: level },
                        })
                      }
                      className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        settings.personality.tsundereIntensity === level
                          ? 'bg-rose-500/20 border-rose-400 text-white'
                          : 'bg-[#0B0D13] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <div className="text-xs text-slate-400 tabular-nums">Level {idx + 1}</div>
                      <div className="font-display font-semibold capitalize mt-0.5">{level}</div>
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                  <label className="space-y-1.5 text-xs">
                    <span className="text-slate-300">Response Style</span>
                    <select
                      value={settings.personality.responseStyle}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          personality: {
                            ...settings.personality,
                            responseStyle: e.target.value as ArmanaSettings['personality']['responseStyle'],
                          },
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#0B0D13] border border-white/10 text-white"
                    >
                      <option value="balanced">Balanced (Banter + Accuracy)</option>
                      <option value="playful">Playful & Teasing</option>
                      <option value="sharp">Sharp & Direct</option>
                      <option value="caring">Secretly Caring</option>
                    </select>
                  </label>

                  <label className="space-y-1.5 text-xs">
                    <span className="text-slate-300 flex justify-between">
                      <span>Catchphrase Frequency ("Hmph!", "Baka!")</span>
                      <span className="font-mono tabular-nums">{settings.personality.catchphraseFrequency}%</span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={settings.personality.catchphraseFrequency}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          personality: {
                            ...settings.personality,
                            catchphraseFrequency: Number(e.target.value),
                          },
                        })
                      }
                      className="w-full accent-rose-500"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap gap-6 pt-2 text-sm">
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.personality.allowFlusteredReactions}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          personality: { ...settings.personality, allowFlusteredReactions: e.target.checked },
                        })
                      }
                      className="accent-rose-500 w-4 h-4"
                    />
                    <span className="text-slate-200">Flustered reactions to compliments</span>
                  </label>

                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.personality.allowTeasing}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          personality: { ...settings.personality, allowTeasing: e.target.checked },
                        })
                      }
                      className="accent-rose-500 w-4 h-4"
                    />
                    <span className="text-slate-200">Playful teasing & competitive banter</span>
                  </label>
                </div>
              </div>

              <div className="p-6 rounded-xl bg-[#121520] border border-white/10 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-semibold text-white">Windows Startup Greeting</h2>
                  <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.personality.startupGreetingEnabled}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          personality: { ...settings.personality, startupGreetingEnabled: e.target.checked },
                        })
                      }
                      className="accent-rose-500"
                    />
                    <span>Enabled at boot</span>
                  </label>
                </div>

                <textarea
                  rows={2}
                  value={settings.personality.customStartupGreeting}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      personality: { ...settings.personality, customStartupGreeting: e.target.value },
                    })
                  }
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0D13] border border-white/10 text-sm text-white focus:outline-none focus:border-rose-400"
                />

                <button
                  onClick={() => handleTestVoiceEmotion('annoyed', settings.personality.customStartupGreeting)}
                  className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white cursor-pointer"
                >
                  Test Startup Greeting Voice
                </button>
              </div>
            </div>
          )}

          {/* PAGE 4: VOICE */}
          {page === 'voice' && (
            <div className="max-w-5xl space-y-6">
              <div className="p-6 rounded-xl bg-[#121520] border border-white/10 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-base font-semibold text-white">Anime Voice Profile &amp; Pipeline</h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Uses Fish Audio Natsuki voice cloning when <span className="font-mono text-slate-200">FISH_AUDIO_API_KEY</span> is configured in Settings &gt; Secrets, with automatic Gemini TTS fallback.
                    </p>
                  </div>
                  <span className={`text-xs font-medium ${fishAudioConfigured ? 'text-emerald-400' : 'text-amber-300'}`}>
                    {fishAudioConfigured ? 'Fish Audio Active' : 'Gemini Fallback (Add FISH_AUDIO_API_KEY in Secrets)'}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <label className="space-y-1.5">
                    <span className="text-slate-300">Primary Voice Provider</span>
                    <select
                      value={settings.voice.provider}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          voice: {
                            ...settings.voice,
                            provider: e.target.value as ArmanaSettings['voice']['provider'],
                          },
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#0B0D13] border border-white/10 text-white"
                    >
                      <option value="fish_audio">Fish Audio — Natsuki Voice</option>
                      <option value="gemini_tts">Gemini TTS (Built-in Fallback)</option>
                    </select>
                  </label>

                  <label className="space-y-1.5">
                    <span className="text-slate-300">Fish Audio Model</span>
                    <select
                      value={settings.voice.fishModel}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          voice: {
                            ...settings.voice,
                            fishModel: e.target.value as ArmanaSettings['voice']['fishModel'],
                          },
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#0B0D13] border border-white/10 text-white"
                    >
                      <option value="s3-pro">Fish Audio s3-pro (Expressive Anime)</option>
                      <option value="s1">Fish Audio s1 (Classic)</option>
                    </select>
                  </label>

                  <label className="space-y-1.5">
                    <span className="text-slate-300 flex items-center justify-between">
                      <span>Natsuki Voice Reference ID</span>
                      <a
                        href="https://fish.audio/de/m/66266e76119b49fa9b377913bd63d40c"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-rose-300 hover:text-rose-200 underline"
                      >
                        fish.audio
                      </a>
                    </span>
                    <input
                      type="text"
                      value={settings.voice.fishReferenceId}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          voice: { ...settings.voice, fishReferenceId: e.target.value.trim() },
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#0B0D13] border border-white/10 font-mono text-white"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <label className="space-y-1.5">
                    <span className="text-slate-300">Gemini TTS Fallback Engine</span>
                    <select
                      value={settings.voice.ttsModel}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          voice: {
                            ...settings.voice,
                            ttsModel: e.target.value as ArmanaSettings['voice']['ttsModel'],
                          },
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#0B0D13] border border-white/10 text-white"
                    >
                      <option value="gemini-3.8-flash-lite-tts">Gemini 3.8 Flash Lite TTS (Low Latency)</option>
                      <option value="gemini-3.8-flash-tts">Gemini 3.8 Flash TTS (Voice Design Expressive)</option>
                    </select>
                  </label>

                  <label className="space-y-1.5">
                    <span className="text-slate-300">Voice Preset</span>
                    <select
                      value={settings.voice.voiceName}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          voice: { ...settings.voice, voiceName: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#0B0D13] border border-white/10 text-white"
                    >
                      {(voices.length > 0
                        ? voices
                        : [
                            { id: 'Kore', display_name: 'Kore (Bright Youthful)' },
                            { id: 'Zephyr', display_name: 'Zephyr (Energetic)' },
                            { id: 'Aoede', display_name: 'Aoede (Melodic)' },
                          ]
                      ).map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.display_name || v.id}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1.5">
                    <span className="text-slate-300">Microphone Input</span>
                    <select
                      value={settings.voice.microphoneId}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          voice: { ...settings.voice, microphoneId: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#0B0D13] border border-white/10 text-white"
                    >
                      <option value="default">System Default Microphone</option>
                      {mics.map((m) => (
                        <option key={m.deviceId} value={m.deviceId}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2 text-xs">
                  <label className="space-y-1.5">
                    <span className="text-slate-300 flex justify-between">
                      <span>Speech Speed</span>
                      <span className="font-mono tabular-nums">{settings.voice.speed.toFixed(2)}x</span>
                    </span>
                    <input
                      type="range"
                      min={0.75}
                      max={1.4}
                      step={0.05}
                      value={settings.voice.speed}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          voice: { ...settings.voice, speed: Number(e.target.value) },
                        })
                      }
                      className="w-full accent-rose-500"
                    />
                  </label>

                  <label className="space-y-1.5">
                    <span className="text-slate-300 flex justify-between">
                      <span>Anime Pitch Offset</span>
                      <span className="font-mono tabular-nums">
                        {settings.voice.pitchOffset > 0 ? `+${settings.voice.pitchOffset}` : settings.voice.pitchOffset}
                      </span>
                    </span>
                    <input
                      type="range"
                      min={-3}
                      max={4}
                      step={1}
                      value={settings.voice.pitchOffset}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          voice: { ...settings.voice, pitchOffset: Number(e.target.value) },
                        })
                      }
                      className="w-full accent-rose-500"
                    />
                  </label>

                  <label className="space-y-1.5">
                    <span className="text-slate-300 flex justify-between">
                      <span>Output Volume</span>
                      <span className="font-mono tabular-nums">{Math.round(settings.voice.volume * 100)}%</span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={settings.voice.volume}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          voice: { ...settings.voice, volume: Number(e.target.value) },
                        })
                      }
                      className="w-full accent-rose-500"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-6 pt-2 text-sm">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.voice.autoSpeakResponses}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          voice: { ...settings.voice, autoSpeakResponses: e.target.checked },
                        })
                      }
                      className="accent-rose-500 w-4 h-4"
                    />
                    <span>Speak chat replies automatically</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer text-xs">
                    <span className="text-slate-400">Capture Mode:</span>
                    <select
                      value={settings.voice.captureMode}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          voice: {
                            ...settings.voice,
                            captureMode: e.target.value as ArmanaSettings['voice']['captureMode'],
                          },
                        })
                      }
                      className="px-3 py-1.5 rounded-lg bg-[#0B0D13] border border-white/10 text-white"
                    >
                      <option value="push_to_talk">Push-to-Talk</option>
                      <option value="continuous_live">Continuous Gemini Live</option>
                      <option value="wake_word">Wake Word ("Armana")</option>
                    </select>
                  </label>
                </div>
              </div>

              <div className="p-6 rounded-xl bg-[#121520] border border-white/10 space-y-4">
                <h2 className="font-display text-base font-semibold text-white">Voice Emotion Test Bench</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {VOICE_EMOTIONS.map((emo) => (
                    <div
                      key={emo.id}
                      className="flex items-center justify-between gap-3 p-3.5 rounded-lg bg-[#0B0D13] border border-white/10"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-rose-300">{emo.label}</div>
                        <div className="text-xs text-slate-400 truncate">{emo.sample}</div>
                      </div>
                      <button
                        onClick={() => handleTestVoiceEmotion(emo.id, emo.sample)}
                        className="px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-medium shrink-0 cursor-pointer"
                      >
                        Test
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* PAGE 5: AI & MEMORY */}
          {page === 'ai' && (
            <div className="max-w-5xl space-y-6">
              <div className="p-6 rounded-xl bg-[#121520] border border-white/10 space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-base font-semibold text-white">Gemini Intelligence Engine</h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Server-side Gemini credentials are managed securely via runtime environment secrets.
                    </p>
                  </div>
                  <span className={`text-xs font-medium ${geminiConfigured ? 'text-emerald-400' : 'text-amber-300'}`}>
                    {geminiConfigured ? 'API Ready' : 'Not Configured'}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <label className="space-y-1.5">
                    <span className="text-slate-300">Primary Model</span>
                    <select
                      value={settings.ai.model}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          ai: { ...settings.ai, model: e.target.value as ArmanaSettings['ai']['model'] },
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#0B0D13] border border-white/10 text-white"
                    >
                      <option value="gemini-3.5-flash-lite">Gemini 3.5 Flash Lite (Recommended Free Tier)</option>
                      <option value="gemini-4-hydrogen">Gemini 4 Hydrogen (Balanced + Search Grounding)</option>
                      <option value="gemini-4-neon">Gemini 4 Neon (Complex Interactive Coding)</option>
                      <option value="gemini-4-carbon">Gemini 4 Carbon (Deep Reasoning)</option>
                    </select>
                  </label>

                  <label className="space-y-1.5">
                    <span className="text-slate-300">Thinking Level</span>
                    <select
                      value={settings.ai.thinkingLevel}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          ai: {
                            ...settings.ai,
                            thinkingLevel: e.target.value as ArmanaSettings['ai']['thinkingLevel'],
                          },
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#0B0D13] border border-white/10 text-white"
                    >
                      <option value="LOW">LOW (Fast Conversational)</option>
                      <option value="MEDIUM">MEDIUM (Balanced Coding)</option>
                      <option value="HIGH">HIGH (Deep Reasoning)</option>
                    </select>
                  </label>

                  <div className="flex flex-col justify-end gap-2 pb-1">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.ai.lowLatencyMode}
                        onChange={(e) =>
                          onUpdateSettings({
                            ...settings,
                            ai: { ...settings.ai, lowLatencyMode: e.target.checked },
                          })
                        }
                        className="accent-rose-500"
                      />
                      <span className="text-slate-200">Force Low-Latency Mode</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.ai.searchGroundingEnabled}
                        onChange={(e) =>
                          onUpdateSettings({
                            ...settings,
                            ai: { ...settings.ai, searchGroundingEnabled: e.target.checked },
                          })
                        }
                        className="accent-rose-500"
                      />
                      <span className="text-slate-200">Google Search Grounding</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Semantic Memory Bank powered by gemini-embedding-2 */}
              <div className="p-6 rounded-xl bg-[#121520] border border-white/10 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-base font-semibold text-white">Semantic Memory Bank</h2>
                    <p className="text-xs text-slate-400">
                      Indexed with Gemini Embedding 2 for contextual recall across Windows sessions.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={memoryQuery}
                      onChange={(e) => setMemoryQuery(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleSemanticSearch()}
                      placeholder="Semantic search memories..."
                      className="px-3 py-1.5 rounded-lg bg-[#0B0D13] border border-white/10 text-xs text-white"
                    />
                    <button
                      onClick={handleSemanticSearch}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white cursor-pointer"
                    >
                      <Search className="w-3.5 h-3.5" /> Search
                    </button>
                  </div>
                </div>

                <div className="flex gap-2">
                  <select
                    value={newMemoryCategory}
                    onChange={(e) => setNewMemoryCategory(e.target.value as MemoryItem['category'])}
                    className="px-3 py-2 rounded-lg bg-[#0B0D13] border border-white/10 text-xs text-white"
                  >
                    <option value="preference">Preference</option>
                    <option value="project">Project</option>
                    <option value="personal">Personal</option>
                    <option value="task">Task</option>
                  </select>
                  <input
                    type="text"
                    value={newMemoryText}
                    onChange={(e) => setNewMemoryText(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAddMemory()}
                    placeholder="Teach Armana something to remember..."
                    className="flex-1 px-3 py-2 rounded-lg bg-[#0B0D13] border border-white/10 text-xs text-white"
                  />
                  <button
                    onClick={handleAddMemory}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 text-xs font-semibold text-white cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Memory
                  </button>
                </div>

                <div className="divide-y divide-white/10 max-h-64 overflow-y-auto">
                  {memories.map((mem) => (
                    <div key={mem.id} className="py-2.5 flex items-center justify-between gap-4 text-xs">
                      <div className="min-w-0">
                        <span className="text-rose-300 font-medium capitalize">{mem.category}</span>
                        <span className="text-slate-500 mx-2">·</span>
                        <span className="text-slate-200">{mem.content}</span>
                        {typeof mem.similarity === 'number' && (
                          <span className="ml-2 font-mono text-emerald-400 tabular-nums">
                            ({(mem.similarity * 100).toFixed(0)}% match)
                          </span>
                        )}
                      </div>
                      <button
                        onClick={() => handleDeleteMemory(mem.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-6 rounded-xl bg-[#121520] border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-semibold text-white">Conversation History ({history.length})</h2>
                  <button
                    onClick={onClearHistory}
                    className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-rose-500/20 text-xs text-rose-300 cursor-pointer"
                  >
                    Clear History
                  </button>
                </div>
                <div className="max-h-56 overflow-y-auto space-y-2 text-xs">
                  {history.length === 0 ? (
                    <p className="text-slate-400">No messages saved yet.</p>
                  ) : (
                    history.slice(-20).map((m) => (
                      <div key={m.id} className="py-1 border-b border-white/5">
                        <span className={m.role === 'user' ? 'text-sky-300 font-medium' : 'text-rose-300 font-medium'}>
                          {m.role === 'user' ? 'User' : 'Armana'}:
                        </span>{' '}
                        <span className="text-slate-300">{m.text}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* PAGE 6: DESKTOP & INSTALLER */}
          {page === 'desktop' && (
            <div className="max-w-5xl space-y-6">
              <div className="p-6 rounded-xl bg-[#121520] border border-white/10 space-y-4">
                <h2 className="font-display text-base font-semibold text-white">Windows Desktop Behavior</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <label className="flex items-center gap-3 p-3 rounded-lg bg-[#0B0D13] border border-white/10 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.desktop.alwaysOnTop}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        bridge?.setAlwaysOnTop(checked);
                        onUpdateSettings({ ...settings, desktop: { ...settings.desktop, alwaysOnTop: checked } });
                      }}
                      className="accent-rose-500 w-4 h-4"
                    />
                    <div>
                      <div className="font-medium text-white">Always on Top</div>
                      <div className="text-xs text-slate-400">Keep Armana visible above open Windows apps</div>
                    </div>
                  </label>

                  <label className="flex items-center gap-3 p-3 rounded-lg bg-[#0B0D13] border border-white/10 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.desktop.startWithWindows}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        bridge?.setStartupEnabled(checked);
                        onUpdateSettings({ ...settings, desktop: { ...settings.desktop, startWithWindows: checked } });
                      }}
                      className="accent-rose-500 w-4 h-4"
                    />
                    <div>
                      <div className="font-medium text-white">Start Automatically with Windows</div>
                      <div className="text-xs text-slate-400">Launch at Windows login & greet you</div>
                    </div>
                  </label>

                  <label className="flex items-center gap-3 p-3 rounded-lg bg-[#0B0D13] border border-white/10 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.desktop.transparentBackground}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          desktop: { ...settings.desktop, transparentBackground: e.target.checked },
                        })
                      }
                      className="accent-rose-500 w-4 h-4"
                    />
                    <div>
                      <div className="font-medium text-white">Transparent Frameless Window</div>
                      <div className="text-xs text-slate-400">Render character directly on Windows wallpaper</div>
                    </div>
                  </label>

                  <label className="flex items-center gap-3 p-3 rounded-lg bg-[#0B0D13] border border-white/10 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.desktop.clickThrough}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        bridge?.setClickThrough(checked);
                        onUpdateSettings({ ...settings, desktop: { ...settings.desktop, clickThrough: checked } });
                      }}
                      className="accent-rose-500 w-4 h-4"
                    />
                    <div>
                      <div className="font-medium text-white">Click-Through Mode</div>
                      <div className="text-xs text-slate-400">Pass mouse clicks through to apps behind Armana</div>
                    </div>
                  </label>
                </div>

                <div className="pt-2 space-y-2">
                  <div className="text-xs font-medium text-slate-300">Multi-Monitor Display Placement</div>
                  <div className="flex flex-wrap gap-3">
                    {displays.map((d) => (
                      <button
                        key={d.id}
                        onClick={() => {
                          bridge?.moveToDisplay(d.id);
                          onUpdateSettings({
                            ...settings,
                            desktop: { ...settings.desktop, activeDisplayId: d.id },
                          });
                          notify(`Positioned Armana on ${d.label}`);
                        }}
                        className={`px-4 py-2.5 rounded-lg border text-xs text-left cursor-pointer ${
                          settings.desktop.activeDisplayId === d.id || (settings.desktop.activeDisplayId === null && d.isPrimary)
                            ? 'bg-rose-500/15 border-rose-400 text-white'
                            : 'bg-[#0B0D13] border-white/10 text-slate-300'
                        }`}
                      >
                        <div className="font-medium">{d.label}</div>
                        <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                          {d.width}×{d.height} {d.isPrimary ? '· Primary' : ''}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Windows NSIS Installer Reference */}
              <div className="p-6 rounded-xl bg-[#121520] border border-white/10 space-y-3">
                <h2 className="font-display text-base font-semibold text-white">
                  Windows x64 NSIS Installer (`ARMANA-Setup.exe`)
                </h2>
                <p className="text-xs text-slate-300 leading-relaxed">
                  The Electron main process, context-isolated preload bridge, Windows LoginItem startup hook, system tray, and electron-builder NSIS configuration (`electron-builder.yml`) are built into this project. Run the PowerShell script on Windows x64 to package the standalone installer with Desktop & Start Menu shortcuts:
                </p>
                <pre className="p-3.5 rounded-lg bg-[#08090D] border border-white/10 font-mono text-xs text-rose-200 overflow-x-auto">
                  {`# On Windows 10/11 x64:\npowershell -ExecutionPolicy Bypass -File scripts/build-windows.ps1\n# Output: release/ARMANA-Setup.exe`}
                </pre>
                <div className="text-xs text-slate-400">
                  Mode detected: <span className="font-mono text-white">{isElectron ? 'Native Electron Desktop Window' : 'Browser Preview Host'}</span>
                </div>
              </div>
            </div>
          )}

          {/* PAGE 7: AUTOMATION */}
          {page === 'automation' && (
            <div className="max-w-5xl space-y-6">
              <div className="p-6 rounded-xl bg-[#121520] border border-white/10 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-base font-semibold text-white">Authorized Directories</h2>
                    <p className="text-xs text-slate-400">
                      Armana’s file, folder, and coding tools are strictly confined inside these paths.
                    </p>
                  </div>
                  {bridge && (
                    <button
                      onClick={handleAddDirectory}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-xs font-medium text-white cursor-pointer"
                    >
                      <FolderOpen className="w-3.5 h-3.5" /> Browse Windows Folder
                    </button>
                  )}
                </div>

                {!bridge && (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newDirInput}
                      onChange={(e) => setNewDirInput(e.target.value)}
                      placeholder="Add directory path (e.g. ./armana_workspace/projects)"
                      className="flex-1 px-3 py-2 rounded-lg bg-[#0B0D13] border border-white/10 text-xs font-mono text-white"
                    />
                    <button
                      onClick={handleAddDirectory}
                      className="px-4 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 text-xs font-semibold text-white cursor-pointer"
                    >
                      Authorize
                    </button>
                  </div>
                )}

                <div className="space-y-2">
                  {settings.automation.authorizedDirectories.map((dir) => (
                    <div
                      key={dir}
                      className="flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-[#0B0D13] border border-white/10 text-xs font-mono text-slate-200"
                    >
                      <span className="truncate">{dir}</span>
                      {settings.automation.authorizedDirectories.length > 1 && (
                        <button
                          onClick={() =>
                            onUpdateSettings({
                              ...settings,
                              automation: {
                                ...settings.automation,
                                authorizedDirectories: settings.automation.authorizedDirectories.filter((d) => d !== dir),
                              },
                            })
                          }
                          className="text-slate-400 hover:text-rose-400 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-6 rounded-xl bg-[#121520] border border-white/10 space-y-4">
                <h2 className="font-display text-base font-semibold text-white">Application & Command Permissions</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
                  {(
                    [
                      ['allowFileCreation', 'Create & Edit Files / Projects'],
                      ['allowOpenApps', 'Launch Windows Apps (Chrome, Terminal, Explorer)'],
                      ['allowOpenWebsites', 'Open Websites'],
                      ['allowPowerShell', 'PowerShell / Shell Commands'],
                      ['requireApprovalForWrites', 'Require Approval for File Writes'],
                      ['requireApprovalForCommands', 'Require Approval for Terminal Commands'],
                    ] as const
                  ).map(([key, label]) => (
                    <label
                      key={key}
                      className="flex items-center gap-2.5 p-3 rounded-lg bg-[#0B0D13] border border-white/10 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={settings.automation[key]}
                        onChange={(e) =>
                          onUpdateSettings({
                            ...settings,
                            automation: { ...settings.automation, [key]: e.target.checked },
                          })
                        }
                        className="accent-rose-500"
                      />
                      <span className="text-slate-200">{label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="p-6 rounded-xl bg-[#121520] border border-white/10 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-display text-base font-semibold text-white">Automation Activity Logs</h2>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0B0D13] border border-white/10">
                      {(['all', 'success', 'pending', 'blocked'] as const).map((st) => (
                        <button
                          key={st}
                          onClick={() => setLogStatusFilter(st)}
                          className={`px-2.5 py-1 rounded text-xs capitalize transition-colors cursor-pointer ${
                            logStatusFilter === st ? 'bg-rose-500 text-white' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                    <button
                      onClick={onRefreshLogs}
                      className="text-xs text-slate-300 hover:text-white cursor-pointer"
                    >
                      Refresh
                    </button>
                  </div>
                </div>
                {logs.filter((l) => logStatusFilter === 'all' || l.status === logStatusFilter).length === 0 ? (
                  <p className="text-xs text-slate-400">No matching automation actions recorded.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="text-slate-400 border-b border-white/10">
                        <tr>
                          <th className="py-2 pr-4 font-medium">Time</th>
                          <th className="py-2 pr-4 font-medium">Action</th>
                          <th className="py-2 pr-4 font-medium">Target</th>
                          <th className="py-2 pr-4 font-medium">Status</th>
                          <th className="py-2 font-medium">Detail</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {logs
                          .filter((l) => logStatusFilter === 'all' || l.status === logStatusFilter)
                          .slice(0, 25)
                          .map((log) => (
                          <tr key={log.id}>
                            <td className="py-2 pr-4 font-mono tabular-nums text-slate-400 whitespace-nowrap">
                              {new Date(log.timestamp).toLocaleTimeString()}
                            </td>
                            <td className="py-2 pr-4 text-white whitespace-nowrap">{log.action}</td>
                            <td className="py-2 pr-4 font-mono text-slate-300 max-w-[200px] truncate">{log.target}</td>
                            <td
                              className={`py-2 pr-4 font-medium whitespace-nowrap ${
                                log.status === 'success'
                                  ? 'text-emerald-400'
                                  : log.status === 'pending'
                                  ? 'text-amber-300'
                                  : 'text-rose-400'
                              }`}
                            >
                              {log.status}
                            </td>
                            <td className="py-2 text-slate-400 max-w-[260px] truncate">{log.detail}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
