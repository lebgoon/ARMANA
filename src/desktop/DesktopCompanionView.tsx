import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AudioLines,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  EyeOff,
  FolderPlus,
  Mic,
  MicOff,
  Minimize2,
  Moon,
  MousePointerClick,
  PhoneCall,
  PhoneOff,
  Send,
  SlidersHorizontal,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ArmanaSpriteEngine } from '../character/ArmanaSpriteEngine';
import { EXPRESSION_CATALOG } from '../character/expressionCatalog';
import { getElectronBridge, isElectronRuntime } from '../electron/bridge';
import type {
  ArmanaSettings,
  ChatMessage,
  ExpressionId,
  PendingAutomationAction,
  VoiceEmotion,
} from '../shared/types';
import {
  GeminiLiveVoiceSession,
  LiveTranscribeSession,
  voiceController,
} from '../voice/voiceEngine';

interface DesktopCompanionViewProps {
  settings: ArmanaSettings;
  onUpdateSettings: (next: ArmanaSettings) => void;
  onOpenStudio: () => void;
  onOpenWebsite?: () => void;
  history: ChatMessage[];
  onRefreshHistory: () => void;
  onRefreshLogs: () => void;
  geminiConfigured: boolean;
  fishAudioConfigured: boolean;
}

export const DesktopCompanionView: React.FC<DesktopCompanionViewProps> = ({
  settings,
  onUpdateSettings,
  onOpenStudio,
  onOpenWebsite,
  history,
  onRefreshHistory,
  onRefreshLogs,
  geminiConfigured,
  fishAudioConfigured,
}) => {
  const isElectron = isElectronRuntime();
  const bridge = getElectronBridge();

  const [expression, setExpression] = useState<ExpressionId>(settings.character.defaultExpression);
  const [emotion, setEmotion] = useState<VoiceEmotion>('normal');
  const [bubbleText, setBubbleText] = useState<string>(
    settings.personality.startupGreetingEnabled
      ? settings.personality.customStartupGreeting
      : "Hmph. I'm right here on your desktop if you actually need something."
  );
  const [inputText, setInputText] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [mouthOpen, setMouthOpen] = useState(0);
  const [isLiveVoiceActive, setIsLiveVoiceActive] = useState(false);
  const [isDictating, setIsDictating] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [groundingLinks, setGroundingLinks] = useState<Array<{ title: string; uri: string }>>([]);
  const [openedUrls, setOpenedUrls] = useState<string[]>([]);
  const [activeVoiceLabel, setActiveVoiceLabel] = useState<string | null>(null);
  const [pendingActions, setPendingActions] = useState<PendingAutomationAction[]>([]);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);

  const liveSessionRef = useRef<GeminiLiveVoiceSession | null>(null);
  const transcribeSessionRef = useRef<LiveTranscribeSession | null>(null);
  const charWrapRef = useRef<HTMLDivElement | null>(null);
  const bubbleWrapRef = useRef<HTMLDivElement | null>(null);
  const contextMenuRef = useRef<HTMLDivElement | null>(null);
  const summonRef = useRef<HTMLDivElement | null>(null);
  const clickBannerRef = useRef<HTMLDivElement | null>(null);
  const lastPassthroughRef = useRef<boolean | null>(null);
  const charDragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });
  const bubbleDragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const speakResponse = useCallback(async (text: string, targetEmotion: VoiceEmotion) => {
    const s = settingsRef.current;
    if (!s.voice.autoSpeakResponses || s.voice.muted || s.desktop.sleepMode) return;
    try {
      await voiceController.speak({
        text,
        emotion: targetEmotion,
        provider: s.voice.provider,
        fishReferenceId: s.voice.fishReferenceId,
        fishModel: s.voice.fishModel,
        voiceName: s.voice.voiceName,
        ttsModel: s.voice.ttsModel,
        speed: s.voice.speed,
        volume: s.voice.volume,
        onStart: (meta) => {
          setIsSpeaking(true);
          if (meta?.provider === 'fish_audio') {
            setActiveVoiceLabel('Fish Audio · Natsuki');
          } else if (meta?.voiceName) {
            setActiveVoiceLabel(`Gemini TTS · ${meta.voiceName}`);
          }
        },
        onMouthAmplitude: (amp) => setMouthOpen(amp),
        onEnd: () => {
          setIsSpeaking(false);
          setMouthOpen(0);
          setActiveVoiceLabel(null);
        },
      });
    } catch {
      setIsSpeaking(false);
      setMouthOpen(0);
      setActiveVoiceLabel(null);
    }
  }, []);

  const triggerQuickReaction = useCallback(
    async (trigger: 'startup' | 'poke' | 'sleep' | 'wake') => {
      if (!geminiConfigured) {
        if (trigger === 'poke') {
          setExpression('hmph');
          setBubbleText("H-Hey! Stop poking me like that, baka!");
        }
        return;
      }
      try {
        const resp = await fetch('/api/chat/quick-react', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ trigger }),
        });
        if (!resp.ok) return;
        const data = await resp.json();
        if (data.expression) setExpression(data.expression);
        if (data.emotion) setEmotion(data.emotion);
        if (data.cleanText) {
          setBubbleText(data.cleanText);
          speakResponse(data.cleanText, data.emotion || 'normal');
        }
      } catch {
        // silent fallback on quick react
      }
    },
    [geminiConfigured, speakResponse]
  );

  // Listen to Electron tray / global shortcut commands
  useEffect(() => {
    if (!bridge) return;
    return bridge.onCommand((cmd) => {
      if (cmd === 'startup-greeting') {
        triggerQuickReaction('startup');
      } else if (cmd === 'toggle-mute') {
        const s = settingsRef.current;
        onUpdateSettings({ ...s, voice: { ...s.voice, muted: !s.voice.muted } });
      } else if (cmd === 'toggle-sleep') {
        const s = settingsRef.current;
        const nextSleep = !s.desktop.sleepMode;
        onUpdateSettings({ ...s, desktop: { ...s.desktop, sleepMode: nextSleep } });
        triggerQuickReaction(nextSleep ? 'sleep' : 'wake');
      }
    });
  }, [bridge, onUpdateSettings, triggerQuickReaction]);

  // Cleanup active audio sessions on unmount
  useEffect(() => {
    return () => {
      voiceController.stopSpeaking();
      liveSessionRef.current?.stop();
      transcribeSessionRef.current?.stop();
    };
  }, []);

  // Desktop-native transparent passthrough: empty background passes clicks directly to Windows desktop icons & apps
  useEffect(() => {
    if (!isElectron || !bridge) return;

    const hitElement = (el: HTMLElement | null, clientX: number, clientY: number, pad = 10) => {
      if (!el) return false;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return false;
      return (
        clientX >= rect.left - pad &&
        clientX <= rect.right + pad &&
        clientY >= rect.top - pad &&
        clientY <= rect.bottom + pad
      );
    };

    const updatePassthrough = (ignore: boolean) => {
      if (lastPassthroughRef.current === ignore) return;
      lastPassthroughRef.current = ignore;
      bridge.setHoverPassthrough(ignore);
    };

    const handleCursorMove = (e: MouseEvent) => {
      const s = settingsRef.current;
      const isDragging = charDragRef.current.active || bubbleDragRef.current.active;

      if (s.desktop.clickThrough) {
        const overUnlockBanner = hitElement(clickBannerRef.current, e.clientX, e.clientY, 6);
        updatePassthrough(!overUnlockBanner);
        return;
      }

      if (isDragging || contextMenu) {
        updatePassthrough(false);
        return;
      }

      const overInteractive =
        hitElement(charWrapRef.current, e.clientX, e.clientY, 12) ||
        hitElement(bubbleWrapRef.current, e.clientX, e.clientY, 10) ||
        hitElement(contextMenuRef.current, e.clientX, e.clientY, 8) ||
        hitElement(summonRef.current, e.clientX, e.clientY, 8);

      updatePassthrough(!overInteractive);
    };

    window.addEventListener('mousemove', handleCursorMove, { passive: true });
    window.addEventListener('pointermove', handleCursorMove, { passive: true });
    return () => {
      window.removeEventListener('mousemove', handleCursorMove);
      window.removeEventListener('pointermove', handleCursorMove);
    };
  }, [bridge, contextMenu, isElectron]);

  const handleSendMessage = async (overrideText?: string) => {
    const text = (overrideText ?? inputText).trim();
    if (!text || isStreaming) return;

    if (!overrideText) setInputText('');
    setErrorBanner(null);
    setGroundingLinks([]);
    setOpenedUrls([]);
    setIsStreaming(true);
    setExpression('thinking');
    voiceController.stopSpeaking();

    // Wake Armana up if sleeping
    if (settings.desktop.sleepMode) {
      onUpdateSettings({ ...settings, desktop: { ...settings.desktop, sleepMode: false } });
    }

    if (isLiveVoiceActive && liveSessionRef.current) {
      liveSessionRef.current.sendText(text);
      setIsStreaming(false);
      return;
    }

    try {
      const response = await fetch('/api/chat/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text }),
      });

      if (!response.ok || !response.body) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson.error || 'Failed to connect to Armana AI backend.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let finalExpr: ExpressionId = 'neutral';
      let finalEmotion: VoiceEmotion = 'normal';
      let finalMessageText = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split('\n\n');
        buffer = lines.pop() || '';

        for (const block of lines) {
          if (!block.startsWith('data: ')) continue;
          const payload = JSON.parse(block.slice(6));

          if (payload.error) {
            setErrorBanner(payload.error);
            setExpression('annoyed');
          }
          if (payload.expression) {
            finalExpr = payload.expression;
            setExpression(payload.expression);
          }
          if (payload.emotion) {
            finalEmotion = payload.emotion;
            setEmotion(payload.emotion);
          }
          if (payload.groundingLinks) {
            setGroundingLinks(payload.groundingLinks);
          }
          if (payload.proposals && payload.proposals.length > 0) {
            setPendingActions((prev) => [...payload.proposals, ...prev]);
          }
          if (payload.toolActivity?.action) {
            const act = payload.toolActivity.action as PendingAutomationAction;
            setPendingActions((prev) =>
              prev.some((p) => p.id === act.id) ? prev : [act, ...prev]
            );
          }
          if (payload.toolActivity?.openUrl) {
            const url = String(payload.toolActivity.openUrl);
            if (bridge) {
              bridge.openExternalUrl(url).catch(() => {});
            } else {
              setOpenedUrls((prev) => (prev.includes(url) ? prev : [url, ...prev]));
            }
          }
          if (payload.chunk) {
            finalMessageText = payload.chunk;
            setBubbleText(payload.chunk);
          }
          if (payload.done && payload.message) {
            finalMessageText = payload.message.text;
            setBubbleText(finalMessageText);
            onRefreshHistory();
            onRefreshLogs();
          }
        }
      }

      const emotionFallbackExpr: Partial<Record<VoiceEmotion, ExpressionId>> = {
        embarrassed: 'embarrassed',
        annoyed: 'annoyed',
        angry: 'slightly_angry',
        excited: 'excited',
        sleepy: 'sleepy',
        whispering: 'sad',
      };
      const resolvedExpr =
        finalExpr === 'neutral' && emotionFallbackExpr[finalEmotion]
          ? emotionFallbackExpr[finalEmotion]!
          : finalExpr;

      if (finalMessageText) {
        speakResponse(finalMessageText, finalEmotion);
      }
      setExpression(resolvedExpr);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Something went wrong.');
      setExpression('confused');
    } finally {
      setIsStreaming(false);
    }
  };

  const toggleLiveVoice = async () => {
    if (isLiveVoiceActive) {
      liveSessionRef.current?.stop();
      liveSessionRef.current = null;
      setIsLiveVoiceActive(false);
      setIsSpeaking(false);
      setMouthOpen(0);
      return;
    }

    setErrorBanner(null);
    voiceController.stopSpeaking();
    const session = new GeminiLiveVoiceSession();
    liveSessionRef.current = session;

    try {
      await session.start(settings.voice.microphoneId, settings.voice.volume, {
        onConnected: () => {
          setIsLiveVoiceActive(true);
          setExpression('happy');
          setBubbleText("Hmph, fine! I'm listening live. Don't waste my time, okay?");
        },
        onDisconnected: () => {
          setIsLiveVoiceActive(false);
          setIsSpeaking(false);
          setMouthOpen(0);
        },
        onInputTranscript: (txt) => {
          setInterimTranscript(txt);
        },
        onOutputTranscript: (txt, expr, emo) => {
          setBubbleText(txt);
          if (expr) setExpression(expr);
          if (emo) setEmotion(emo);
          setInterimTranscript('');
        },
        onToolActivity: (act) => {
          if (act.action) {
            setPendingActions((prev) => [act.action!, ...prev]);
          }
          onRefreshLogs();
        },
        onMouthAmplitude: (amp) => setMouthOpen(amp),
        onSpeakingChange: (speaking) => setIsSpeaking(speaking),
        onError: (msg) => {
          setErrorBanner(msg);
          setIsLiveVoiceActive(false);
        },
      });
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Microphone permission is required for live voice.'
      );
      setIsLiveVoiceActive(false);
    }
  };

  const toggleLiveDictation = async () => {
    if (isDictating) {
      transcribeSessionRef.current?.stop();
      transcribeSessionRef.current = null;
      setIsDictating(false);
      if (interimTranscript.trim()) {
        const finalText = interimTranscript.trim();
        setInterimTranscript('');
        handleSendMessage(finalText);
      }
      return;
    }

    setErrorBanner(null);
    const session = new LiveTranscribeSession();
    transcribeSessionRef.current = session;
    try {
      await session.start(
        settings.voice.microphoneId,
        (interim) => setInterimTranscript(interim),
        (finalTxt) => {
          setInterimTranscript('');
          if (finalTxt.trim()) {
            transcribeSessionRef.current?.stop();
            setIsDictating(false);
            handleSendMessage(finalTxt.trim());
          }
        },
        (err) => {
          setErrorBanner(err);
          setIsDictating(false);
        }
      );
      setIsDictating(true);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Microphone unavailable.');
      setIsDictating(false);
    }
  };

  const handleResolveAction = async (actionId: string, decision: 'approve' | 'reject') => {
    try {
      const resp = await fetch('/api/automation/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actionId, decision }),
      });
      const data = await resp.json();
      if (data.action) {
        setPendingActions((prev) => prev.map((a) => (a.id === actionId ? data.action : a)));
        setBubbleText(
          decision === 'approve'
            ? `Done! ${data.action.output || 'Task executed.'}`
            : "Fine, I cancelled it. Make up your mind next time!"
        );
        setExpression(decision === 'approve' ? 'proud' : 'hmph');
        onRefreshLogs();
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to process approval');
    }
  };

  const toggleClickThrough = () => {
    const next = !settings.desktop.clickThrough;
    lastPassthroughRef.current = next;
    bridge?.setClickThrough(next);
    onUpdateSettings({ ...settings, desktop: { ...settings.desktop, clickThrough: next } });
  };

  const toggleAlwaysOnTop = () => {
    const next = !settings.desktop.alwaysOnTop;
    bridge?.setAlwaysOnTop(next);
    onUpdateSettings({ ...settings, desktop: { ...settings.desktop, alwaysOnTop: next } });
  };

  const toggleMute = () => {
    const next = !settings.voice.muted;
    if (next) voiceController.stopSpeaking();
    onUpdateSettings({ ...settings, voice: { ...settings.voice, muted: next } });
  };

  const toggleSleep = () => {
    const next = !settings.desktop.sleepMode;
    if (next) voiceController.stopSpeaking();
    onUpdateSettings({ ...settings, desktop: { ...settings.desktop, sleepMode: next } });
    triggerQuickReaction(next ? 'sleep' : 'wake');
  };

  const adjustScale = (delta: number) => {
    const nextScale = Number(Math.max(0.65, Math.min(1.45, settings.character.scale + delta)).toFixed(2));
    onUpdateSettings({
      ...settings,
      character: { ...settings.character, scale: nextScale },
    });
  };

  // Drag handlers for Character & Bubble independently (with pointer capture for smooth tracking)
  const onCharacterPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (settings.desktop.clickThrough || e.button !== 0) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    charDragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: settings.character.characterX,
      origY: settings.character.characterY,
    };
  };

  const onBubblePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (settings.desktop.clickThrough || e.button !== 0) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    bubbleDragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: settings.character.bubbleX,
      origY: settings.character.bubbleY,
    };
  };

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (charDragRef.current.active) {
        const dx = e.clientX - charDragRef.current.startX;
        const dy = e.clientY - charDragRef.current.startY;
        const maxX = Math.max(80, window.innerWidth - 220);
        const maxY = Math.max(80, window.innerHeight - 240);
        onUpdateSettings({
          ...settingsRef.current,
          character: {
            ...settingsRef.current.character,
            characterX: Math.min(maxX, Math.max(0, charDragRef.current.origX + dx)),
            characterY: Math.min(maxY, Math.max(0, charDragRef.current.origY + dy)),
          },
        });
      }
      if (bubbleDragRef.current.active) {
        const dx = e.clientX - bubbleDragRef.current.startX;
        const dy = e.clientY - bubbleDragRef.current.startY;
        const maxX = Math.max(80, window.innerWidth - 360);
        const maxY = Math.max(80, window.innerHeight - 180);
        onUpdateSettings({
          ...settingsRef.current,
          character: {
            ...settingsRef.current.character,
            bubbleX: Math.min(maxX, Math.max(0, bubbleDragRef.current.origX + dx)),
            bubbleY: Math.min(maxY, Math.max(0, bubbleDragRef.current.origY + dy)),
          },
        });
      }
    };
    const onUp = () => {
      charDragRef.current.active = false;
      bubbleDragRef.current.active = false;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [onUpdateSettings]);

  const bgClass = isElectron
    ? 'bg-transparent'
    : settings.desktop.desktopTheme === 'transparent'
    ? 'bg-[radial-gradient(#272b38_1px,transparent_1px)] [background-size:20px_20px] bg-[#0B0D13]'
    : settings.desktop.desktopTheme === 'slate'
    ? 'bg-gradient-to-br from-[#0F172A] via-[#131C31] to-[#0B1120]'
    : 'bg-gradient-to-br from-[#0A0B10] via-[#11131D] to-[#08090D]';

  const exprSpec = EXPRESSION_CATALOG[settings.desktop.sleepMode ? 'sleepy' : expression] || EXPRESSION_CATALOG.neutral;
  const activeListening = isLiveVoiceActive || isDictating;

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none ${bgClass}`}
      onClick={() => setContextMenu(null)}
    >
      {/* 3-Zone Top Bar in Browser Preview */}
      {!isElectron && (
        <header className="relative z-20 flex items-center justify-between gap-8 px-6 py-3.5 border-b border-white/10 bg-[#0B0D13]/90 backdrop-blur-md">
          <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            ARMANA
          </span>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
            <button
              onClick={() => triggerQuickReaction('startup')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Morning Greeting
            </button>
            <button
              onClick={() => handleSendMessage("You're cute.")}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Tease Armana
            </button>
            <button
              onClick={() => handleSendMessage('Armana, make me a new Python project called sakura_cli.')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Python Project
            </button>
            {onOpenWebsite && (
              <button
                onClick={onOpenWebsite}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Downloads &amp; README
              </button>
            )}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              onClick={onOpenStudio}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Customization Studio</span>
            </button>
          </div>
        </header>
      )}

      {/* Hidden / Minimized Dock Pill when user hides Armana */}
      {!settings.desktop.companionVisible && (
        <div ref={summonRef} className="absolute bottom-6 right-6 z-40">
          <button
            onClick={() =>
              onUpdateSettings({
                ...settings,
                desktop: { ...settings.desktop, companionVisible: true },
              })
            }
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#161923] border border-white/15 text-sm font-medium text-white shadow-xl hover:bg-[#1E2230] transition-colors cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-rose-400" />
            <span>Summon Armana</span>
          </button>
        </div>
      )}

      {/* Click-through unlock indicator */}
      {settings.desktop.clickThrough && (
        <div
          ref={clickBannerRef}
          className="absolute top-16 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-2 rounded-lg bg-slate-900/95 border border-rose-400/40 text-xs text-slate-200 shadow-lg"
        >
          <span>Click-through mode is active</span>
          <button
            onClick={toggleClickThrough}
            className="px-2.5 py-1 rounded bg-rose-500 text-white font-medium hover:bg-rose-400 cursor-pointer"
          >
            Disable
          </button>
        </div>
      )}

      {/* Main Desktop Stage Area */}
      {settings.desktop.companionVisible && (
        <div className={isElectron ? 'relative w-full h-full' : 'relative w-full h-[calc(100%-60px)]'}>
          {/* Draggable Character Layer */}
          <div
            ref={charWrapRef}
            onPointerDown={onCharacterPointerDown}
            style={{
              left: `${settings.character.characterX}px`,
              top: `${settings.character.characterY}px`,
            }}
            className={`absolute z-10 ${settings.desktop.clickThrough ? 'pointer-events-none' : ''}`}
          >
            <ArmanaSpriteEngine
              expression={expression}
              scale={settings.character.scale}
              animationIntensity={settings.character.animationIntensity}
              autoBlink={settings.character.autoBlink}
              isSpeaking={isSpeaking}
              mouthOpen={mouthOpen}
              sleepMode={settings.desktop.sleepMode}
              isListening={activeListening}
              onPoke={() => triggerQuickReaction('poke')}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setContextMenu({ x: e.clientX, y: e.clientY });
              }}
            />
          </div>

          {/* Independently Draggable Speech Bubble + Conversation Panel */}
          <div
            ref={bubbleWrapRef}
            style={{
              left: `${settings.character.bubbleX}px`,
              top: `${settings.character.bubbleY}px`,
            }}
            className={`absolute z-20 w-[430px] max-w-[calc(100vw-32px)] rounded-2xl bg-[#131620]/95 backdrop-blur-xl border border-white/12 shadow-[0_24px_60px_rgba(0,0,0,0.55)] text-slate-100 ${
              settings.desktop.clickThrough ? 'pointer-events-none opacity-65' : ''
            }`}
          >
            {/* Draggable Header Bar with Floating Controls */}
            <div
              onPointerDown={onBubblePointerDown}
              className="flex items-center justify-between px-4 py-2.5 border-b border-white/10 cursor-move"
            >
              <div className="flex items-center gap-2 text-xs text-slate-300 min-w-0">
                <span className="font-display font-semibold text-white shrink-0">Armana</span>
                <span aria-hidden="true">·</span>
                <span className="text-rose-300 truncate">{exprSpec.label}</span>
                {activeVoiceLabel && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-400 truncate">{activeVoiceLabel}</span>
                  </>
                )}
                {activeListening && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="flex items-center gap-1.5 text-emerald-400 font-medium shrink-0">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      Listening
                    </span>
                  </>
                )}
              </div>

              <div
                onPointerDown={(e) => e.stopPropagation()}
                className="flex items-center gap-1"
              >
                <button
                  onClick={toggleMute}
                  title={settings.voice.muted ? 'Unmute Voice' : 'Mute Voice'}
                  className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  {settings.voice.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                </button>
                <button
                  onClick={toggleClickThrough}
                  title="Toggle Click-Through Mode"
                  className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <MousePointerClick className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={toggleSleep}
                  title={settings.desktop.sleepMode ? 'Wake Armana' : 'Sleep Mode'}
                  className={`p-1.5 rounded-md hover:bg-white/10 transition-colors cursor-pointer ${
                    settings.desktop.sleepMode ? 'text-indigo-300' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={onOpenStudio}
                  title="Open Customization Studio"
                  className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => bridge?.minimizeCompanion()}
                  title="Minimize"
                  className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <Minimize2 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() =>
                    onUpdateSettings({
                      ...settings,
                      desktop: { ...settings.desktop, companionVisible: false },
                    })
                  }
                  title="Hide Companion"
                  className="p-1.5 rounded-md text-slate-400 hover:text-rose-300 hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <EyeOff className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Speech Bubble Main Content */}
            <div className="p-4 space-y-3">
              {errorBanner && (
                <div className="flex items-start justify-between gap-2 p-2.5 rounded-lg bg-rose-950/70 border border-rose-500/40 text-xs text-rose-200">
                  <span>{errorBanner}</span>
                  <button onClick={() => setErrorBanner(null)} className="text-rose-300 hover:text-white cursor-pointer">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <div className="text-[14px] leading-relaxed text-slate-100 whitespace-pre-wrap max-h-48 overflow-y-auto pr-1">
                {bubbleText}
                {isStreaming && <span className="inline-block w-1.5 h-4 ml-1 bg-rose-400 align-middle animate-pulse" />}
              </div>

              {interimTranscript && (
                <div className="text-xs text-emerald-300/90 italic bg-emerald-950/30 border border-emerald-500/20 rounded-lg px-3 py-1.5">
                  Hearing: “{interimTranscript}”
                </div>
              )}

              {/* Prepared External Website Links (browser preview safe) */}
              {openedUrls.length > 0 && (
                <div className="pt-1 border-t border-white/10 flex flex-wrap gap-2 text-xs">
                  {openedUrls.map((url) => (
                    <a
                      key={url}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-400/30 text-rose-200 hover:text-white transition-colors"
                    >
                      <span className="truncate max-w-[260px]">Open {url}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  ))}
                </div>
              )}

              {/* Google Search Grounding Sources */}
              {groundingLinks.length > 0 && (
                <div className="pt-1 border-t border-white/10 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-400">
                  <span>Sources:</span>
                  {groundingLinks.slice(0, 3).map((link, idx) => (
                    <a
                      key={idx}
                      href={link.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-rose-300 hover:text-rose-200 underline underline-offset-2"
                    >
                      <span className="truncate max-w-[140px]">{link.title}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  ))}
                </div>
              )}

              {/* Pending PC Automation Approvals */}
              {pendingActions.filter((a) => a.status === 'pending').length > 0 && (
                <div className="space-y-2 pt-1">
                  {pendingActions
                    .filter((a) => a.status === 'pending')
                    .map((act) => (
                      <div
                        key={act.id}
                        className="p-2.5 rounded-lg bg-amber-950/35 border border-amber-500/35 text-xs space-y-2"
                      >
                        <div className="font-medium text-amber-200">{act.title}</div>
                        <div className="font-mono text-[11px] text-slate-300 break-all">{act.description}</div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleResolveAction(act.id, 'approve')}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-medium cursor-pointer"
                          >
                            <Check className="w-3 h-3" /> Approve
                          </button>
                          <button
                            onClick={() => handleResolveAction(act.id, 'reject')}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded bg-slate-700 hover:bg-slate-600 text-slate-200 font-medium cursor-pointer"
                          >
                            <X className="w-3 h-3" /> Reject
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}

              {/* Expandable Conversation Panel */}
              <div>
                <button
                  onClick={() => setHistoryOpen((v) => !v)}
                  className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
                >
                  {historyOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  <span>Conversation Log ({history.length})</span>
                </button>

                {historyOpen && (
                  <div className="mt-2 max-h-44 overflow-y-auto space-y-2 pr-1 border-t border-white/10 pt-2">
                    {history.length === 0 ? (
                      <p className="text-xs text-slate-500">No messages recorded yet.</p>
                    ) : (
                      history.slice(-10).map((msg) => (
                        <div key={msg.id} className="text-xs leading-snug">
                          <span className={msg.role === 'user' ? 'text-sky-300 font-medium' : 'text-rose-300 font-medium'}>
                            {msg.role === 'user' ? 'You' : 'Armana'}:
                          </span>{' '}
                          <span className="text-slate-300">{msg.text}</span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* Input & Voice Controls */}
              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={toggleLiveDictation}
                  title={isDictating ? 'Stop Dictation' : 'Push-to-Talk Voice Input (Gemini 3.5 Transcribe Live)'}
                  className={`p-2 rounded-lg border transition-colors shrink-0 cursor-pointer ${
                    isDictating
                      ? 'bg-emerald-600 border-emerald-400 text-white'
                      : 'bg-white/5 border-white/10 text-slate-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {isDictating ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>

                <button
                  onClick={toggleLiveVoice}
                  title={isLiveVoiceActive ? 'End Continuous Gemini Live Voice' : 'Start Continuous Voice Conversation (Gemini 4 Live)'}
                  className={`p-2 rounded-lg border transition-colors shrink-0 cursor-pointer ${
                    isLiveVoiceActive
                      ? 'bg-rose-600 border-rose-400 text-white'
                      : 'bg-white/5 border-white/10 text-slate-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {isLiveVoiceActive ? <PhoneOff className="w-4 h-4" /> : <PhoneCall className="w-4 h-4" />}
                </button>

                {isSpeaking && (
                  <button
                    onClick={() => {
                      voiceController.stopSpeaking();
                      setIsSpeaking(false);
                      setMouthOpen(0);
                    }}
                    title="Interrupt Voice"
                    className="p-2 rounded-lg bg-amber-600/80 hover:bg-amber-500 text-white shrink-0 cursor-pointer"
                  >
                    <Square className="w-3.5 h-3.5" />
                  </button>
                )}

                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSendMessage();
                    }
                  }}
                  placeholder={isLiveVoiceActive ? 'Live voice active (or type)...' : 'Talk to Armana or give a PC task...'}
                  className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#0B0D13] border border-white/12 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-rose-400"
                />

                <button
                  onClick={() => handleSendMessage()}
                  disabled={isStreaming || !inputText.trim()}
                  className="p-2 rounded-lg bg-rose-500 hover:bg-rose-400 disabled:opacity-40 text-white transition-colors shrink-0 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Right-Click Desktop Context Menu */}
          {contextMenu && (
            <div
              ref={contextMenuRef}
              onClick={(e) => e.stopPropagation()}
              style={{ left: contextMenu.x, top: contextMenu.y }}
              className="fixed z-50 w-56 rounded-xl bg-[#161923] border border-white/15 shadow-2xl py-1.5 text-xs text-slate-200"
            >
              <button
                onClick={() => {
                  setContextMenu(null);
                  onOpenStudio();
                }}
                className="w-full text-left px-3.5 py-2 hover:bg-white/10 flex items-center gap-2 cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-rose-400" />
                <span>Open Customization Studio</span>
              </button>
              <button
                onClick={() => {
                  setContextMenu(null);
                  setExpression('neutral');
                }}
                className="w-full text-left px-3.5 py-2 hover:bg-white/10 cursor-pointer"
              >
                Expression: Normal / Calm
              </button>
              <button
                onClick={() => {
                  setContextMenu(null);
                  setExpression('embarrassed');
                  setBubbleText("W-WHAT?! Stop staring at me like that!");
                }}
                className="w-full text-left px-3.5 py-2 hover:bg-white/10 cursor-pointer"
              >
                Expression: Shy / Flustered
              </button>
              <button
                onClick={() => {
                  setContextMenu(null);
                  setExpression('hmph');
                  setBubbleText("HMPH! Don't look at me like that!");
                }}
                className="w-full text-left px-3.5 py-2 hover:bg-white/10 cursor-pointer"
              >
                Expression: HMPH!
              </button>
              <button
                onClick={() => {
                  setContextMenu(null);
                  setExpression('annoyed');
                  setBubbleText("Excuse me?! What do you think you're doing?");
                }}
                className="w-full text-left px-3.5 py-2 hover:bg-white/10 cursor-pointer"
              >
                Expression: Annoyed Glare
              </button>
              <button
                onClick={() => {
                  setContextMenu(null);
                  setExpression('excited');
                  setBubbleText("Hey! Listen to me, I actually have a great idea!");
                }}
                className="w-full text-left px-3.5 py-2 hover:bg-white/10 cursor-pointer"
              >
                Expression: Pointing / Passionate
              </button>
              <button
                onClick={() => {
                  setContextMenu(null);
                  setExpression('sad');
                  setBubbleText("...That's kinda mean, you know...");
                }}
                className="w-full text-left px-3.5 py-2 hover:bg-white/10 cursor-pointer"
              >
                Expression: Sad / Hurt
              </button>
              <button
                onClick={() => {
                  setContextMenu(null);
                  toggleAlwaysOnTop();
                }}
                className="w-full text-left px-3.5 py-2 hover:bg-white/10 cursor-pointer"
              >
                {settings.desktop.alwaysOnTop ? 'Layer: Always on Top' : 'Layer: Desktop Level'}
              </button>
              <button
                onClick={() => {
                  setContextMenu(null);
                  toggleClickThrough();
                }}
                className="w-full text-left px-3.5 py-2 hover:bg-white/10 cursor-pointer"
              >
                {settings.desktop.clickThrough ? 'Disable Click-Through' : 'Enable Click-Through'}
              </button>
              <button
                onClick={() => {
                  setContextMenu(null);
                  toggleMute();
                }}
                className="w-full text-left px-3.5 py-2 hover:bg-white/10 cursor-pointer"
              >
                {settings.voice.muted ? 'Unmute Voice' : 'Mute Voice'}
              </button>
              <button
                onClick={() => {
                  setContextMenu(null);
                  toggleSleep();
                }}
                className="w-full text-left px-3.5 py-2 hover:bg-white/10 cursor-pointer"
              >
                {settings.desktop.sleepMode ? 'Wake Up' : 'Put Armana to Sleep'}
              </button>
              <div className="px-3.5 py-2 flex items-center justify-between text-slate-300 border-t border-white/10 mt-1">
                <span>Size ({settings.character.scale.toFixed(2)}x)</span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => adjustScale(-0.1)}
                    className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                  >
                    -
                  </button>
                  <button
                    onClick={() => adjustScale(0.1)}
                    className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
              <div className="my-1 border-t border-white/10" />
              <button
                onClick={() => {
                  setContextMenu(null);
                  if (bridge) {
                    bridge.quitApp();
                  } else {
                    onUpdateSettings({
                      ...settings,
                      desktop: { ...settings.desktop, companionVisible: false },
                    });
                  }
                }}
                className="w-full text-left px-3.5 py-2 hover:bg-rose-500/20 text-rose-300 cursor-pointer"
              >
                {isElectron ? 'Exit ARMANA' : 'Hide Armana'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Subtle Windows Desktop Preview Dock (non-Electron browser preview) */}
      {!isElectron && (
        <div className="absolute bottom-0 inset-x-0 z-10 flex items-center justify-between px-6 py-2 bg-[#0B0D13]/90 border-t border-white/10 text-xs text-slate-400">
          <div className="flex items-center gap-5">
            <button
              onClick={() => handleSendMessage('List the contents of my workspace directory.')}
              className="inline-flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5 text-rose-400" />
              <span>Workspace Files</span>
            </button>
            <button
              onClick={toggleLiveVoice}
              className="inline-flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer"
            >
              <AudioLines className="w-3.5 h-3.5 text-emerald-400" />
              <span>{isLiveVoiceActive ? 'End Live Voice' : 'Gemini 4 Live Voice'}</span>
            </button>
            <span className="hidden sm:inline text-slate-500">
              Voice: {settings.voice.provider === 'fish_audio' && fishAudioConfigured ? 'Fish Audio (Natsuki)' : 'Gemini TTS'}
            </span>
          </div>
          <div className="tabular-nums text-slate-500">
            Drag character or bubble independently · Right-click character to resize
          </div>
        </div>
      )}
    </div>
  );
};
