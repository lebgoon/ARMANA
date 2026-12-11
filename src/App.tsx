import { useCallback, useEffect, useRef, useState } from 'react';
import { DesktopCompanionView } from './desktop/DesktopCompanionView';
import { getElectronBridge, isElectronRuntime } from './electron/bridge';
import { CustomizationStudio } from './settings/CustomizationStudio';
import type { ActivityLogEntry, ArmanaSettings, ChatMessage } from './shared/types';

function getInitialViewMode(): 'companion' | 'studio' {
  if (typeof window === 'undefined') return 'companion';
  const params = new URLSearchParams(window.location.search);
  return params.get('mode') === 'studio' ? 'studio' : 'companion';
}

export default function App() {
  const [viewMode, setViewMode] = useState<'companion' | 'studio'>(getInitialViewMode);
  const [settings, setSettings] = useState<ArmanaSettings | null>(null);
  const [history, setHistory] = useState<ChatMessage[]>([]);
  const [logs, setLogs] = useState<ActivityLogEntry[]>([]);
  const [geminiConfigured, setGeminiConfigured] = useState<boolean>(false);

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
        history={history}
        onClearHistory={handleClearHistory}
        logs={logs}
        onRefreshLogs={refreshLogs}
        geminiConfigured={geminiConfigured}
      />
    );
  }

  return (
    <DesktopCompanionView
      settings={settings}
      onUpdateSettings={handleUpdateSettings}
      onOpenStudio={handleOpenStudio}
      history={history}
      onRefreshHistory={refreshHistory}
      onRefreshLogs={refreshLogs}
      geminiConfigured={geminiConfigured}
    />
  );
}
