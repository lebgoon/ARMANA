import { useCallback, useEffect, useRef, useState } from 'react';
import { DesktopCompanionView } from './desktop/DesktopCompanionView';
import { getElectronBridge, isElectronRuntime } from './electron/bridge';
import { CustomizationStudio } from './settings/CustomizationStudio';
import type { ActivityLogEntry, ArmanaSettings, ChatMessage } from './shared/types';
import { ArmanaWebsite, WebsiteTab } from './website/ArmanaWebsite';

type ViewMode = 'website' | 'companion' | 'studio';

function getInitialViewState(): { viewMode: ViewMode; websiteTab: WebsiteTab } {
  if (typeof window === 'undefined') {
    return { viewMode: 'website', websiteTab: 'landing' };
  }
  const params = new URLSearchParams(window.location.search);
  const mode = params.get('mode');
  if (mode === 'studio') return { viewMode: 'studio', websiteTab: 'landing' };
  if (mode === 'companion') return { viewMode: 'companion', websiteTab: 'landing' };
  if (mode === 'readme') return { viewMode: 'website', websiteTab: 'readme' };
  if (isElectronRuntime()) return { viewMode: 'companion', websiteTab: 'landing' };
  return { viewMode: 'website', websiteTab: 'landing' };
}

export default function App() {
  const initial = getInitialViewState();
  const [viewMode, setViewMode] = useState<ViewMode>(initial.viewMode);
  const [websiteTab, setWebsiteTab] = useState<WebsiteTab>(initial.websiteTab);
  const [settings, setSettings] = useState<ArmanaSettings | null>(null);
  const [history, setHistory] = useState<ChatMessage[]>([]);
  const [logs, setLogs] = useState<ActivityLogEntry[]>([]);
  const [geminiConfigured, setGeminiConfigured] = useState<boolean>(false);
  const [fishAudioConfigured, setFishAudioConfigured] = useState<boolean>(false);

  const saveTimerRef = useRef<number | null>(null);
  const bridge = getElectronBridge();
  const isElectron = isElectronRuntime();

  const fetchAll = useCallback(async () => {
    try {
      const [healthRes, settingsRes, historyRes, logsRes] = await Promise.all([
        fetch('/api/health'),
        fetch('/api/settings'),
        fetch('/api/history'),
        fetch('/api/automation/logs'),
      ]);
      if (healthRes.ok) {
        const h = await healthRes.json();
        setGeminiConfigured(Boolean(h.geminiConfigured));
        setFishAudioConfigured(Boolean(h.fishAudioConfigured));
      }
      if (settingsRes.ok) {
        setSettings(await settingsRes.json());
      }
      if (historyRes.ok) {
        const hist = await historyRes.json();
        setHistory(hist.messages || []);
      }
      if (logsRes.ok) {
        const l = await logsRes.json();
        setLogs(l.logs || []);
      }
    } catch {
      // Backend still starting
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleUpdateSettings = useCallback((next: ArmanaSettings) => {
    setSettings(next);
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      }).catch(() => {});
    }, 180);
  }, []);

  const refreshHistory = useCallback(() => {
    fetch('/api/history')
      .then((r) => r.json())
      .then((d) => setHistory(d.messages || []))
      .catch(() => {});
  }, []);

  const refreshLogs = useCallback(() => {
    fetch('/api/automation/logs')
      .then((r) => r.json())
      .then((d) => setLogs(d.logs || []))
      .catch(() => {});
  }, []);

  const handleClearHistory = useCallback(async () => {
    await fetch('/api/history', { method: 'DELETE' });
    setHistory([]);
  }, []);

  const handleOpenStudio = useCallback(() => {
    if (isElectron && bridge) {
      bridge.openStudio();
      return;
    }
    setViewMode('studio');
  }, [bridge, isElectron]);

  if (viewMode === 'website' && !isElectron) {
    return (
      <ArmanaWebsite
        initialTab={websiteTab}
        onLaunchCompanion={() => setViewMode('companion')}
        onLaunchStudio={() => setViewMode('studio')}
      />
    );
  }

  if (!settings) {
    return (
      <div
        className={`w-full h-full flex items-center justify-center ${
          isElectron && viewMode === 'companion' ? 'bg-transparent' : 'bg-[#0B0D13] text-slate-300'
        }`}
      >
        <div className="text-sm font-medium tracking-wide">Loading ARMANA...</div>
      </div>
    );
  }

  if (viewMode === 'studio') {
    return (
      <CustomizationStudio
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        onBackToDesktop={() => setViewMode('companion')}
        onOpenWebsite={() => {
          setWebsiteTab('landing');
          setViewMode('website');
        }}
        history={history}
        onClearHistory={handleClearHistory}
        logs={logs}
        onRefreshLogs={refreshLogs}
        geminiConfigured={geminiConfigured}
        fishAudioConfigured={fishAudioConfigured}
      />
    );
  }

  return (
    <DesktopCompanionView
      settings={settings}
      onUpdateSettings={handleUpdateSettings}
      onOpenStudio={handleOpenStudio}
      onOpenWebsite={() => {
        setWebsiteTab('landing');
        setViewMode('website');
      }}
      history={history}
      onRefreshHistory={refreshHistory}
      onRefreshLogs={refreshLogs}
      geminiConfigured={geminiConfigured}
      fishAudioConfigured={fishAudioConfigured}
    />
  );
}
