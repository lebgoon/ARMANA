import fs from 'fs';
import os from 'os';
import path from 'path';
import type {
  ActivityLogEntry,
  ArmanaSettings,
  ChatMessage,
  MemoryItem,
} from '../../src/shared/types.js';
import { ai, isGeminiConfigured } from '../gemini/client.js';

function resolveDataDir(): string {
  if (process.env.ARMANA_USER_DATA) {
    return path.join(process.env.ARMANA_USER_DATA, 'armana_data');
  }
  return path.resolve(process.cwd(), 'armana_data');
}

function resolveDefaultWorkspace(): string {
  const configured = process.env.ARMANA_WORKSPACE_DIR;
  if (configured) return path.resolve(configured);
  if (process.env.ARMANA_PACKAGED === '1') {
    return path.join(os.homedir(), 'Documents', 'ARMANA_Workspace');
  }
  return path.resolve(process.cwd(), 'armana_workspace');
}

export function getDefaultSettings(): ArmanaSettings {
  const defaultWorkspace = resolveDefaultWorkspace();
  return {
    character: {
      defaultExpression: 'neutral',
      scale: 1,
      characterX: 60,
      characterY: 40,
      bubbleX: 460,
      bubbleY: 70,
      bubbleSide: 'right',
      animationIntensity: 'medium',
      autoBlink: true,
    },
    personality: {
      tsundereIntensity: 'normal',
      responseStyle: 'balanced',
      catchphraseFrequency: 45,
      allowFlusteredReactions: true,
      allowTeasing: true,
      startupGreetingEnabled: true,
      customStartupGreeting:
        "Ugh... finally awake? Good morning, baka! Hmph. What are we doing today?",
    },
    voice: {
      provider: 'fish_audio',
      fishReferenceId: '66266e76119b49fa9b377913bd63d40c',
      fishModel: 's3-pro',
      ttsModel: 'gemini-3.8-flash-lite-tts',
      voiceName: 'Kore',
      speed: 1.05,
      pitchOffset: 1,
      volume: 0.9,
      microphoneId: 'default',
      captureMode: 'push_to_talk',
      wakeWord: 'Armana',
      autoSpeakResponses: true,
      muted: false,
    },
    ai: {
      model: 'gemini-3.5-flash-lite',
      lowLatencyMode: false,
      thinkingLevel: 'LOW',
      searchGroundingEnabled: true,
      semanticMemoryEnabled: true,
    },
    desktop: {
      alwaysOnTop: true,
      startWithWindows: true,
      transparentBackground: true,
      clickThrough: false,
      activeDisplayId: null,
      companionVisible: true,
      sleepMode: false,
      desktopTheme: 'obsidian',
    },
    automation: {
      authorizedDirectories: [defaultWorkspace],
      allowOpenApps: true,
      allowOpenWebsites: true,
      allowFileCreation: true,
      allowCodeExecution: true,
      allowPowerShell: true,
      requireApprovalForWrites: false,
      requireApprovalForCommands: true,
    },
  };
}

function readJson<T>(filename: string, fallback: T): T {
  const dir = resolveDataDir();
  const filePath = path.join(dir, filename);
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf-8')) as T;
    }
  } catch {
    // ignore corrupt JSON and return fallback
  }
  return fallback;
}

function writeJson<T>(filename: string, data: T): void {
  const dir = resolveDataDir();
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, filename), JSON.stringify(data, null, 2), 'utf-8');
}

export function loadSettings(): ArmanaSettings {
  const defaults = getDefaultSettings();
  const saved = readJson<Partial<ArmanaSettings>>('settings.json', {});
  return {
    character: { ...defaults.character, ...saved.character },
    personality: { ...defaults.personality, ...saved.personality },
    voice: { ...defaults.voice, ...saved.voice },
    ai: { ...defaults.ai, ...saved.ai },
    desktop: { ...defaults.desktop, ...saved.desktop },
    automation: {
      ...defaults.automation,
      ...saved.automation,
      authorizedDirectories:
        saved.automation?.authorizedDirectories && saved.automation.authorizedDirectories.length > 0
          ? saved.automation.authorizedDirectories
          : defaults.automation.authorizedDirectories,
    },
  };
}

export function saveSettings(next: ArmanaSettings): ArmanaSettings {
  writeJson('settings.json', next);
  return next;
}

export function loadHistory(): ChatMessage[] {
  return readJson<ChatMessage[]>('history.json', []);
}

export function appendHistory(msg: ChatMessage): ChatMessage[] {
  const history = loadHistory();
  const next = [...history, msg].slice(-120);
  writeJson('history.json', next);
  return next;
}

export function clearHistory(): void {
  writeJson('history.json', []);
}

export function loadActivityLogs(): ActivityLogEntry[] {
  return readJson<ActivityLogEntry[]>('activity-logs.json', []);
}

export function appendActivityLog(entry: ActivityLogEntry): ActivityLogEntry[] {
  const logs = loadActivityLogs();
  const next = [entry, ...logs].slice(0, 200);
  writeJson('activity-logs.json', next);
  return next;
}

export function loadMemories(): MemoryItem[] {
  const existing = readJson<MemoryItem[]>('memories.json', []);
  if (existing.length === 0) {
    const seed: MemoryItem[] = [
      {
        id: 'mem-seed-1',
        content: 'User prefers clean, modular TypeScript and Python projects built inside the authorized Armana workspace.',
        category: 'preference',
        createdAt: Date.now() - 86400000,
      },
      {
        id: 'mem-seed-2',
        content: 'Armana acts as a daily Windows desktop companion with tsundere charm and sharp engineering skills.',
        category: 'interaction',
        createdAt: Date.now() - 43200000,
      },
    ];
    writeJson('memories.json', seed);
    return seed;
  }
  return existing;
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || b.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

async function computeEmbedding(text: string): Promise<number[] | undefined> {
  if (!isGeminiConfigured()) return undefined;
  try {
    const res = await ai.models.embedContent({
      model: 'gemini-embedding-2',
      contents: [text],
    });
    return res.embeddings?.[0]?.values;
  } catch {
    return undefined;
  }
}

export async function addMemory(
  content: string,
  category: MemoryItem['category'] = 'personal'
): Promise<MemoryItem> {
  const memories = loadMemories();
  const embedding = await computeEmbedding(content);
  const item: MemoryItem = {
    id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    content: content.trim(),
    category,
    createdAt: Date.now(),
    embedding,
  };
  memories.unshift(item);
  writeJson('memories.json', memories.slice(0, 250));
  return { ...item, embedding: undefined };
}

export function deleteMemory(id: string): MemoryItem[] {
  const next = loadMemories().filter((m) => m.id !== id);
  writeJson('memories.json', next);
  return next.map((m) => ({ ...m, embedding: undefined }));
}

export async function searchMemoriesSemantic(
  query: string,
  topK = 4,
  imageBase64?: string,
  imageMimeType?: string
): Promise<MemoryItem[]> {
  const memories = loadMemories();
  if (memories.length === 0) return [];

  if (!isGeminiConfigured()) {
    const q = query.toLowerCase();
    return memories
      .filter((m) => m.content.toLowerCase().includes(q))
      .slice(0, topK)
      .map((m) => ({ ...m, embedding: undefined, similarity: 0.75 }));
  }

  try {
    const contents: Array<string | { inlineData: { data: string; mimeType: string } }> = [];
    if (query.trim()) contents.push(query.trim());
    if (imageBase64 && imageMimeType) {
      contents.push({ inlineData: { data: imageBase64, mimeType: imageMimeType } });
    }
    if (contents.length === 0) return memories.slice(0, topK).map((m) => ({ ...m, embedding: undefined }));

    const queryResult = await ai.models.embedContent({
      model: 'gemini-embedding-2',
      contents,
    });
    const queryVec = queryResult.embeddings?.[0]?.values;
    if (!queryVec) return [];

    let updated = false;
    for (const mem of memories) {
      if (!mem.embedding || mem.embedding.length === 0) {
        const emb = await computeEmbedding(mem.content);
        if (emb) {
          mem.embedding = emb;
          updated = true;
        }
      }
    }
    if (updated) {
      writeJson('memories.json', memories);
    }

    const scored = memories
      .map((m) => ({
        ...m,
        similarity: m.embedding ? cosineSimilarity(queryVec, m.embedding) : 0,
        embedding: undefined,
      }))
      .sort((a, b) => (b.similarity ?? 0) - (a.similarity ?? 0));

    return scored.slice(0, topK);
  } catch {
    return memories.slice(0, topK).map((m) => ({ ...m, embedding: undefined }));
  }
}
