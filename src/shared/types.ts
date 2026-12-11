export type ExpressionId =
  | 'neutral'
  | 'gentle_smile'
  | 'happy'
  | 'cute_smile'
  | 'blinking'
  | 'hmph'
  | 'annoyed'
  | 'looking_away'
  | 'blushing'
  | 'puffing_cheeks'
  | 'crossed_arms'
  | 'slightly_angry'
  | 'embarrassed'
  | 'surprised'
  | 'laughing'
  | 'confused'
  | 'sleepy'
  | 'thinking'
  | 'excited'
  | 'sad'
  | 'proud'
  | 'talking';

export type VoiceEmotion =
  | 'normal'
  | 'happy'
  | 'annoyed'
  | 'embarrassed'
  | 'angry'
  | 'sleepy'
  | 'excited'
  | 'whispering';

export type TsundereIntensity = 'subtle' | 'normal' | 'strong' | 'maximum';
export type ResponseStyle = 'balanced' | 'playful' | 'sharp' | 'caring';
export type VoiceCaptureMode = 'push_to_talk' | 'continuous_live' | 'wake_word';
export type GeminiModelId =
  | 'gemini-4-hydrogen'
  | 'gemini-3.5-flash-lite'
  | 'gemini-4-neon'
  | 'gemini-4-carbon';

export type GeminiThinkingLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export interface ArmanaSettings {
  character: {
    defaultExpression: ExpressionId;
    scale: number;
    characterX: number;
    characterY: number;
    bubbleX: number;
    bubbleY: number;
    bubbleSide: 'left' | 'right';
    animationIntensity: 'low' | 'medium' | 'high';
    autoBlink: boolean;
  };
  personality: {
    tsundereIntensity: TsundereIntensity;
    responseStyle: ResponseStyle;
    catchphraseFrequency: number; // 0 to 100
    allowFlusteredReactions: boolean;
    allowTeasing: boolean;
    startupGreetingEnabled: boolean;
    customStartupGreeting: string;
  };
  voice: {
    provider: 'fish_audio' | 'gemini_tts';
    fishReferenceId: string;
    fishModel: 's3-pro' | 's1';
    ttsModel: 'gemini-3.8-flash-lite-tts' | 'gemini-3.8-flash-tts';
    voiceName: string;
    speed: number; // 0.75 to 1.4
    pitchOffset: number; // -4 to +4
    volume: number; // 0 to 1
    microphoneId: string;
    captureMode: VoiceCaptureMode;
    wakeWord: string;
    autoSpeakResponses: boolean;
    muted: boolean;
  };
  ai: {
    model: GeminiModelId;
    lowLatencyMode: boolean;
    thinkingLevel: GeminiThinkingLevel;
    searchGroundingEnabled: boolean;
    semanticMemoryEnabled: boolean;
  };
  desktop: {
    alwaysOnTop: boolean;
    startWithWindows: boolean;
    transparentBackground: boolean;
    clickThrough: boolean;
    activeDisplayId: number | null;
    companionVisible: boolean;
    sleepMode: boolean;
    desktopTheme: 'obsidian' | 'slate' | 'transparent';
  };
  automation: {
    authorizedDirectories: string[];
    allowOpenApps: boolean;
    allowOpenWebsites: boolean;
    allowFileCreation: boolean;
    allowCodeExecution: boolean;
    allowPowerShell: boolean;
    requireApprovalForWrites: boolean;
    requireApprovalForCommands: boolean;
  };
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  text: string;
  expression?: ExpressionId;
  emotion?: VoiceEmotion;
  timestamp: number;
  model?: string;
  groundingLinks?: Array<{ title: string; uri: string }>;
  toolProposals?: PendingAutomationAction[];
}

export interface MemoryItem {
  id: string;
  content: string;
  category: 'preference' | 'project' | 'personal' | 'task' | 'interaction';
  createdAt: number;
  embedding?: number[];
  similarity?: number;
}

export interface PendingAutomationAction {
  id: string;
  toolName: string;
  title: string;
  description: string;
  args: Record<string, unknown>;
  riskLevel: 'safe' | 'moderate' | 'elevated';
  status: 'pending' | 'approved' | 'rejected' | 'completed' | 'failed';
  output?: string;
  createdAt: number;
}

export interface ActivityLogEntry {
  id: string;
  timestamp: number;
  action: string;
  target: string;
  status: 'success' | 'blocked' | 'pending' | 'error' | 'stopped';
  detail: string;
}

export interface SystemSnapshot {
  platform: string;
  arch: string;
  hostname: string;
  cpus: number;
  cpuModel: string;
  totalMemoryGb: number;
  freeMemoryGb: number;
  uptimeHours: number;
  diskInfo: string;
  processes: Array<{ pid: string; name: string; cpu?: string; mem?: string }>;
}

export interface MonitorInfo {
  id: number;
  label: string;
  width: number;
  height: number;
  x: number;
  y: number;
  isPrimary: boolean;
}
