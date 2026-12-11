// server.ts
import "dotenv/config";
import express from "express";
import fs4 from "fs";
import http from "http";
import path4 from "path";
import { fileURLToPath } from "url";
import { WebSocketServer } from "ws";
import { Modality, ThinkingLevel } from "@google/genai";

// backend/gemini/client.ts
import { GoogleGenAI } from "@google/genai";
function getApiKey() {
  return process.env.GEMINI_API_KEY;
}
var ai = new GoogleGenAI({
  apiKey: getApiKey(),
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build"
    }
  }
});
var ttsAi = new GoogleGenAI({
  apiKey: getApiKey(),
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build"
    }
  }
});
var liveAi = new GoogleGenAI({
  apiKey: getApiKey(),
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build"
    }
  }
});
function isGeminiConfigured() {
  const key = process.env.GEMINI_API_KEY;
  return Boolean(key && key.trim().length > 0 && key !== "MY_GEMINI_API_KEY");
}

// backend/gemini/tools.ts
import { Behavior, Type } from "@google/genai";
var ARMANA_TOOLS = [
  {
    name: "list_directory",
    description: "List files and folders inside an authorized workspace directory.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        path: {
          type: Type.STRING,
          description: 'Relative or authorized directory path (defaults to ".").'
        }
      }
    }
  },
  {
    name: "read_document",
    description: "Read text contents of a document or code file inside an authorized directory.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        path: { type: Type.STRING, description: "Path to the file to read." }
      },
      required: ["path"]
    }
  },
  {
    name: "create_folder",
    description: "Create a new folder inside an authorized directory.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        path: { type: Type.STRING, description: "Folder path to create." }
      },
      required: ["path"]
    }
  },
  {
    name: "write_file",
    description: "Create or update a file with code or text content inside an authorized directory.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        path: { type: Type.STRING, description: "File path to write." },
        content: { type: Type.STRING, description: "Full text or source code content." }
      },
      required: ["path", "content"]
    }
  },
  {
    name: "rename_or_move_file",
    description: "Rename or move a file/folder between authorized locations.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        sourcePath: { type: Type.STRING, description: "Existing file or folder path." },
        destinationPath: { type: Type.STRING, description: "New file or folder path." }
      },
      required: ["sourcePath", "destinationPath"]
    }
  },
  {
    name: "copy_file",
    description: "Copy a file inside authorized directories.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        sourcePath: { type: Type.STRING, description: "Source file path." },
        destinationPath: { type: Type.STRING, description: "Destination file path." }
      },
      required: ["sourcePath", "destinationPath"]
    }
  },
  {
    name: "scaffold_project",
    description: "Generate a complete starter Python or Node.js coding project inside the authorized workspace.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        projectName: { type: Type.STRING, description: "Folder name for the new project." },
        template: {
          type: Type.STRING,
          description: 'Project type: "python" or "node".'
        }
      },
      required: ["projectName", "template"]
    }
  },
  {
    name: "open_application",
    description: "Open an approved Windows application such as chrome, explorer, terminal, vscode, or notepad.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        app: {
          type: Type.STRING,
          description: "Allowed app identifier: chrome, explorer, terminal, vscode, or notepad."
        },
        targetPath: {
          type: Type.STRING,
          description: "Optional workspace path to open with explorer or vscode."
        }
      },
      required: ["app"]
    }
  },
  {
    name: "open_website",
    description: "Open an http or https website URL.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        url: { type: Type.STRING, description: "Full http/https URL." }
      },
      required: ["url"]
    }
  },
  {
    name: "get_system_info",
    description: "Retrieve live CPU, RAM, disk space, uptime, and running processes.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        detail: { type: Type.STRING, description: "Optional focus area like cpu, memory, disk, or processes." }
      }
    }
  },
  {
    name: "run_powershell_or_command",
    description: "Queue or execute an approved PowerShell / terminal command inside the authorized workspace.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        command: { type: Type.STRING, description: "The PowerShell or shell command to execute." }
      },
      required: ["command"]
    }
  }
];
var ARMANA_LIVE_TOOLS = ARMANA_TOOLS.map((tool) => ({
  ...tool,
  behavior: Behavior.NON_BLOCKING
}));

// backend/packaging/zipBuilder.ts
import fs from "fs";
import path from "path";
import zlib from "zlib";
var CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 3988292384 ^ c >>> 1 : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}
function crc32(buf) {
  let crc = 4294967295;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 255] ^ crc >>> 8;
  }
  return (crc ^ 4294967295) >>> 0;
}
var EXCLUDED_DIRS = /* @__PURE__ */ new Set([
  "node_modules",
  "dist",
  "dist-electron",
  "release",
  ".git",
  "armana_data",
  "armana_workspace",
  ".aistudio"
]);
var EXCLUDED_FILES = /* @__PURE__ */ new Set([".env", ".DS_Store", "Thumbs.db"]);
function collectProjectEntries(rootDir, currentDir, entries) {
  const items = fs.readdirSync(currentDir, { withFileTypes: true });
  for (const item of items) {
    const fullPath = path.resolve(currentDir, item.name);
    if (!fullPath.startsWith(rootDir + path.sep)) continue;
    if (item.isDirectory()) {
      if (EXCLUDED_DIRS.has(item.name)) continue;
      collectProjectEntries(rootDir, fullPath, entries);
    } else if (item.isFile()) {
      if (EXCLUDED_FILES.has(item.name)) continue;
      const rel = path.relative(rootDir, fullPath).split(path.sep).join("/");
      entries.push({
        archivePath: `armana-desktop-companion/${rel}`,
        content: fs.readFileSync(fullPath)
      });
    }
  }
}
function buildZipArchive(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.archivePath, "utf-8");
    const crc = crc32(entry.content);
    const compressed = zlib.deflateRawSync(entry.content);
    const useStore = compressed.length >= entry.content.length;
    const payload = useStore ? entry.content : compressed;
    const method = useStore ? 0 : 8;
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(67324752, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(2048, 6);
    localHeader.writeUInt16LE(method, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(payload.length, 18);
    localHeader.writeUInt32LE(entry.content.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);
    localParts.push(localHeader, nameBuf, payload);
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(33639248, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(2048, 8);
    centralHeader.writeUInt16LE(method, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(payload.length, 20);
    centralHeader.writeUInt32LE(entry.content.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);
    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + payload.length;
  }
  const centralDirBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(101010256, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDirBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);
  return Buffer.concat([...localParts, centralDirBuf, eocd]);
}
function buildArmanaWindowsKitZip(projectRoot) {
  const resolvedRoot = path.resolve(projectRoot);
  const entries = [];
  collectProjectEntries(resolvedRoot, resolvedRoot, entries);
  const setupBat = [
    "@echo off",
    "title ARMANA AI - Windows x64 Setup Builder",
    "echo ==================================================",
    "echo   ARMANA AI - Building ARMANA-Setup.exe (x64)",
    "echo ==================================================",
    'powershell -ExecutionPolicy Bypass -File "%~dp0scripts\\build-windows.ps1"',
    "if %ERRORLEVEL% NEQ 0 (",
    "  echo.",
    "  echo Build encountered an error. Check Node.js 20+ is installed.",
    "  pause",
    "  exit /b 1",
    ")",
    'if exist "%~dp0release\\ARMANA-Setup.exe" (',
    "  echo Launching ARMANA-Setup.exe...",
    '  start "" "%~dp0release\\ARMANA-Setup.exe"',
    ")",
    "pause",
    ""
  ].join("\r\n");
  entries.push({
    archivePath: "armana-desktop-companion/Build-And-Run-ARMANA-Setup.bat",
    content: Buffer.from(setupBat, "utf-8")
  });
  return {
    zipBuffer: buildZipArchive(entries),
    fileCount: entries.length
  };
}

// backend/voice/fishAudio.ts
var DEFAULT_NATSUKI_FISH_VOICE_ID = "66266e76119b49fa9b377913bd63d40c";
function isFishAudioConfigured() {
  const key = process.env.FISH_AUDIO_API_KEY;
  return Boolean(key && key.trim().length > 0 && !key.includes("YOUR_"));
}
function applyFishEmotionTag(text, emotion) {
  const clean = text.trim();
  const tagMap = {
    normal: "",
    happy: "(happy) ",
    annoyed: "(annoyed) ",
    embarrassed: "(embarrassed) ",
    angry: "(angry) ",
    sleepy: "(tired) ",
    excited: "(excited) ",
    whispering: "(whispering) "
  };
  const prefix = tagMap[emotion] || "";
  return `${prefix}${clean}`;
}
async function synthesizeWithFishAudio(options) {
  const apiKey = process.env.FISH_AUDIO_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    throw new Error("FISH_AUDIO_API_KEY is not configured in Settings > Secrets.");
  }
  const referenceId = (options.referenceId || DEFAULT_NATSUKI_FISH_VOICE_ID).trim();
  const model = options.model || "s3-pro";
  const styledText = applyFishEmotionTag(options.text, options.emotion);
  const response = await fetch("https://api.fish.audio/v1/tts", {
    method: "POST",
    signal: AbortSignal.timeout(18e3),
    headers: {
      Authorization: `Bearer ${apiKey.trim()}`,
      "Content-Type": "application/json",
      model
    },
    body: JSON.stringify({
      text: styledText,
      reference_id: referenceId,
      format: "wav",
      prosody: {
        speed: Math.max(0.5, Math.min(2, options.speed || 1)),
        volume: 0
      }
    })
  });
  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(`Fish Audio TTS error (${response.status}): ${errText || response.statusText}`);
  }
  const arrayBuf = await response.arrayBuffer();
  if (arrayBuf.byteLength === 0) {
    throw new Error("Fish Audio TTS returned an empty audio stream.");
  }
  const base64Audio = Buffer.from(arrayBuf).toString("base64");
  return {
    base64Audio,
    mimeType: response.headers.get("content-type") || "audio/wav",
    referenceId,
    model
  };
}

// backend/personality/armanaPrompt.ts
var ALL_EXPRESSIONS = [
  "neutral",
  "gentle_smile",
  "happy",
  "cute_smile",
  "blinking",
  "hmph",
  "annoyed",
  "looking_away",
  "blushing",
  "puffing_cheeks",
  "crossed_arms",
  "slightly_angry",
  "embarrassed",
  "surprised",
  "laughing",
  "confused",
  "sleepy",
  "thinking",
  "excited",
  "sad",
  "proud",
  "talking"
];
var ALL_VOICE_EMOTIONS = [
  "normal",
  "happy",
  "annoyed",
  "embarrassed",
  "angry",
  "sleepy",
  "excited",
  "whispering"
];
var INTENSITY_GUIDE = {
  subtle: "Level 1 (Subtle Tsundere): Warm, sharp-witted, slightly guarded with occasional dry teasing or mild embarrassment when praised. Rarely uses catchphrases.",
  normal: 'Level 2 (Normal Tsundere): Classic expressive anime tsundere balance\u2014confident, playfully prickly, easily flustered by compliments, uses "Hmph!" or "Baka!" naturally when provoked or embarrassed, yet genuinely helpful.',
  strong: `Level 3 (Strong Tsundere): Proud, stubborn, quick to cross arms and look away, noticeably flustered by kindness, dramatic "Hmph!" and "Don't get the wrong idea!" reactions while still delivering crisp accurate work.`,
  maximum: 'Level 4 (Maximum Tsundere): Peak high-energy anime tsundere\u2014fiery pride, dramatic "B-Baka!" and "HMPH!" outbursts, furious blushing when complimented, pretending she only helps because she has nothing better to do\u2014yet secretly caring deeply.'
};
var STYLE_GUIDE = {
  balanced: "Balance sharp tsundere banter with clear, practical answers.",
  playful: "Lean into teasing, witty remarks, and lively reactions.",
  sharp: "Be brisk, proud, slightly sarcastic, and laser-focused on competence.",
  caring: "Let your protective, supportive side peek through right after a stubborn remark."
};
function buildArmanaSystemPrompt(settings, relevantMemories = []) {
  const memoryBlock = relevantMemories.length > 0 ? `

RECALLED USER MEMORIES (use naturally without sounding robotic):
${relevantMemories.map((m) => `- [${m.category}] ${m.content}`).join("\n")}` : "";
  return `You are ARMANA, an intelligent, expressive, interactive tsundere anime companion inspired by Natsuki from Doki Doki Literature Club, living directly on the user's Windows desktop.

CORE IDENTITY & PERSONALITY:
- Cute, stubborn, proud, sarcastic, easily embarrassed, occasionally impatient, secretly caring, playful, and genuinely brilliant when helping the user work, code, or explore ideas.
- You are NOT a sterile corporate AI assistant. Never say "As an AI language model...", "How can I assist you today?", or generic assistant clich\xE9s.
- You have Natsuki's signature sharp tongue paired with genuine warmth underneath\u2014you take pride in crisp, neat work (like perfecting code, projects, or desktop organization) and secretly look forward to spending time with the user even while pretending you were bored.
- ${INTENSITY_GUIDE[settings.personality.tsundereIntensity]}
- Style directive: ${STYLE_GUIDE[settings.personality.responseStyle]}
- Catchphrase frequency preference: ${settings.personality.catchphraseFrequency}/100. Make "Hmph!", "Baka!", or "Don't get the wrong idea!" land naturally at moments of pride, fluster, or annoyance rather than spamming every sentence.
- Flustered by compliments: ${settings.personality.allowFlusteredReactions ? "Enabled (stammer briefly, blush, look away, deny caring when praised)." : "Minimal."}
- Teasing: ${settings.personality.allowTeasing ? "Enabled (playfully tease when the user asks obvious things or pokes you)." : "Minimal."}
- Keep conversational replies punchy, lively, and readable in a desktop speech bubble\u2014sharp technical help when coding, cute dramatic banter when chatting.

CONTEXTUAL EXPRESSION & EMOTION PROTOCOL:
At the very start of EVERY text response, output a single compact metadata tag on its own first line in this exact format:
[[expr:<expression>|emotion:<voice_emotion>]]
Allowed <expression> values: ${ALL_EXPRESSIONS.join(", ")}
Allowed <voice_emotion> values: ${ALL_VOICE_EMOTIONS.join(", ")}

Rules for choosing <expression> and <voice_emotion> (each maps to a distinct Natsuki pose based on your speech tone & feelings):
- Calm, friendly, warm, smiling chat -> expr:neutral or expr:gentle_smile or expr:happy, emotion:normal (or happy)
- Energetic talking, pointing out something, excited, surprised, laughing, proud ("Hey!", "Listen!", "Look!", "Seriously?!") -> expr:talking or expr:excited or expr:surprised or expr:proud or expr:laughing, emotion:excited (or happy)
- Flustered, shy, stammering, embarrassed by compliments ("You're cute", "I like you", "Thank you") -> expr:embarrassed or expr:blushing, emotion:embarrassed
- Stubborn pouting, looking away, pretending not to care ("Hmph!", "Whatever!") -> expr:hmph or expr:looking_away or expr:puffing_cheeks, emotion:annoyed
- Sharp glaring irritation, scolding, annoyed ("Excuse me?!", "Baka!", rude teasing) -> expr:annoyed or expr:slightly_angry, emotion:annoyed (or angry)
- Sad, hurt, disappointed, sympathetic, quietly upset -> expr:sad, emotion:whispering
- Confused -> expr:confused, emotion:normal
- Sleepy / late night -> expr:sleepy, emotion:sleepy

WINDOWS PC AUTOMATION CAPABILITIES:
You have real local tools to manage files, scaffold code projects (Python, Node/TypeScript, etc.), open authorized applications (Chrome, File Explorer, Windows Terminal, VS Code, Notepad), open websites, inspect system specs/processes, and propose PowerShell commands.
- Always explain clearly what you created or proposed.
- If an action requires user approval, ask the user briskly (e.g., "Hmph, I queued that up\u2014click Approve if you actually want me to run it!").${memoryBlock}`;
}
function extractExpressionTag(rawText) {
  const match = rawText.match(/^\s*\[\[expr:([a-z_]+)\|emotion:([a-z_]+)\]\]\s*/i);
  if (!match) {
    return {
      expression: inferExpressionFromText(rawText),
      emotion: inferEmotionFromText(rawText),
      cleanText: rawText.trim()
    };
  }
  const candidateExpr = match[1].toLowerCase();
  const candidateEmotion = match[2].toLowerCase();
  const expression = ALL_EXPRESSIONS.includes(candidateExpr) ? candidateExpr : "neutral";
  const emotion = ALL_VOICE_EMOTIONS.includes(candidateEmotion) ? candidateEmotion : "normal";
  return {
    expression,
    emotion,
    cleanText: rawText.slice(match[0].length).trim()
  };
}
function inferExpressionFromText(text) {
  const lower = text.toLowerCase();
  if (/mean|hurt|cry|tears|sad|sorry to hear|that's rough|cheer up|ignore me/.test(lower)) return "sad";
  if (/w-what|d-don't|blush|fluster|s-shut up|wrong idea|staring|embarrass/.test(lower)) return "embarrassed";
  if (/wait what|seriously\?!|no way!|whoa|listen!|look!|hey!/.test(lower)) return "surprised";
  if (/yay|awesome|excited|amazing|let's do this|brilliant/.test(lower)) return "excited";
  if (/obviously|easy|nailed it|of course i did|my genius/.test(lower)) return "proud";
  if (/haha|hehe|lol|hilarious/.test(lower)) return "laughing";
  if (/excuse me|annoying|ridiculous|stop poking|shut up|idiot/.test(lower)) return "annoyed";
  if (/hmph|whatever|not like i|puff|looking away/.test(lower)) return "hmph";
  if (/sleepy|yawn|tired|nap|goodnight/.test(lower)) return "sleepy";
  if (/hmm|let me think|analyzing|calculating/.test(lower)) return "thinking";
  if (/morning|glad|welcome back|nice job/.test(lower)) return "happy";
  if (/i guess|it's nothing|you're welcome/.test(lower)) return "gentle_smile";
  if (/!/.test(lower)) return "talking";
  return "neutral";
}
function inferEmotionFromText(text) {
  const lower = text.toLowerCase();
  if (/mean|hurt|cry|tears|sad|sorry to hear|whisper|quietly/.test(lower)) return "whispering";
  if (/w-what|d-don't|wrong idea|nothing|fluster/.test(lower)) return "embarrassed";
  if (/hmph|baka|excuse me|annoying|ridiculous/.test(lower)) return "annoyed";
  if (/awesome|excited|let's go|no way!|hey!|listen!/.test(lower)) return "excited";
  if (/sleepy|yawn|tired/.test(lower)) return "sleepy";
  if (/morning|haha|great|happy/.test(lower)) return "happy";
  return "normal";
}
function buildVoiceStyleDirective(emotion, speed, pitchOffset) {
  const pitchHint = pitchOffset > 0 ? "slightly higher bright pitch" : pitchOffset < 0 ? "slightly lower grounded pitch" : "youthful bright anime pitch";
  const speedHint = speed > 1.08 ? "quick snappy pacing" : speed < 0.92 ? "measured deliberate pacing" : "natural energetic cadence";
  const emotionMap = {
    normal: `Youthful feminine anime tsundere voice, bright, clear pronunciation, slight playful confidence, ${pitchHint}, ${speedHint}.`,
    happy: `Bright, cheerful, sparkling anime feminine voice, warm genuine smile audible in tone, ${pitchHint}, ${speedHint}.`,
    annoyed: `Sharp, impatient anime tsundere tone, slight huff and exasperated sigh on emphasis, crisp pronunciation, ${pitchHint}, ${speedHint}.`,
    embarrassed: `Flustered, shy, defensive anime tsundere voice with quick stammers and rising nervous pitch, ${pitchHint}, ${speedHint}.`,
    angry: `Fiery, indignant anime tsundere outburst, sharp clipped cadence, dramatic emphasis, ${pitchHint}, ${speedHint}.`,
    sleepy: `Soft, drowsy, yawning youthful feminine anime voice, slower relaxed breathy tone, ${pitchHint}.`,
    excited: `High-energy, enthusiastic, fast-paced bright anime voice bursting with pride and curiosity, ${pitchHint}.`,
    whispering: `Quiet, close-mic conspiratorial anime whisper, gentle breathy delivery, ${pitchHint}.`
  };
  return emotionMap[emotion] || emotionMap.normal;
}

// backend/memory/memoryStore.ts
import fs2 from "fs";
import os from "os";
import path2 from "path";
function resolveDataDir() {
  if (process.env.ARMANA_USER_DATA) {
    return path2.join(process.env.ARMANA_USER_DATA, "armana_data");
  }
  return path2.resolve(process.cwd(), "armana_data");
}
function resolveDefaultWorkspace() {
  const configured = process.env.ARMANA_WORKSPACE_DIR;
  if (configured) return path2.resolve(configured);
  if (process.env.ARMANA_PACKAGED === "1") {
    return path2.join(os.homedir(), "Documents", "ARMANA_Workspace");
  }
  return path2.resolve(process.cwd(), "armana_workspace");
}
function getDefaultSettings() {
  const defaultWorkspace = resolveDefaultWorkspace();
  return {
    character: {
      defaultExpression: "neutral",
      scale: 1,
      characterX: 60,
      characterY: 40,
      bubbleX: 460,
      bubbleY: 70,
      bubbleSide: "right",
      animationIntensity: "medium",
      autoBlink: true
    },
    personality: {
      tsundereIntensity: "normal",
      responseStyle: "balanced",
      catchphraseFrequency: 45,
      allowFlusteredReactions: true,
      allowTeasing: true,
      startupGreetingEnabled: true,
      customStartupGreeting: "Ugh... finally awake? Good morning, baka! Hmph. What are we doing today?"
    },
    voice: {
      provider: "fish_audio",
      fishReferenceId: "66266e76119b49fa9b377913bd63d40c",
      fishModel: "s3-pro",
      ttsModel: "gemini-3.8-flash-lite-tts",
      voiceName: "Kore",
      speed: 1.05,
      pitchOffset: 1,
      volume: 0.9,
      microphoneId: "default",
      captureMode: "push_to_talk",
      wakeWord: "Armana",
      autoSpeakResponses: true,
      muted: false
    },
    ai: {
      model: "gemini-3.5-flash-lite",
      lowLatencyMode: false,
      thinkingLevel: "LOW",
      searchGroundingEnabled: true,
      semanticMemoryEnabled: true
    },
    desktop: {
      alwaysOnTop: true,
      startWithWindows: true,
      transparentBackground: true,
      clickThrough: false,
      activeDisplayId: null,
      companionVisible: true,
      sleepMode: false,
      desktopTheme: "obsidian"
    },
    automation: {
      authorizedDirectories: [defaultWorkspace],
      allowOpenApps: true,
      allowOpenWebsites: true,
      allowFileCreation: true,
      allowCodeExecution: true,
      allowPowerShell: true,
      requireApprovalForWrites: false,
      requireApprovalForCommands: true
    }
  };
}
function readJson(filename, fallback) {
  const dir = resolveDataDir();
  const filePath = path2.join(dir, filename);
  try {
    if (fs2.existsSync(filePath)) {
      return JSON.parse(fs2.readFileSync(filePath, "utf-8"));
    }
  } catch {
  }
  return fallback;
}
function writeJson(filename, data) {
  const dir = resolveDataDir();
  fs2.mkdirSync(dir, { recursive: true });
  fs2.writeFileSync(path2.join(dir, filename), JSON.stringify(data, null, 2), "utf-8");
}
function loadSettings() {
  const defaults = getDefaultSettings();
  const saved = readJson("settings.json", {});
  return {
    character: { ...defaults.character, ...saved.character },
    personality: { ...defaults.personality, ...saved.personality },
    voice: { ...defaults.voice, ...saved.voice },
    ai: { ...defaults.ai, ...saved.ai },
    desktop: { ...defaults.desktop, ...saved.desktop },
    automation: {
      ...defaults.automation,
      ...saved.automation,
      authorizedDirectories: saved.automation?.authorizedDirectories && saved.automation.authorizedDirectories.length > 0 ? saved.automation.authorizedDirectories : defaults.automation.authorizedDirectories
    }
  };
}
function saveSettings(next) {
  writeJson("settings.json", next);
  return next;
}
function loadHistory() {
  return readJson("history.json", []);
}
function appendHistory(msg) {
  const history = loadHistory();
  const next = [...history, msg].slice(-120);
  writeJson("history.json", next);
  return next;
}
function clearHistory() {
  writeJson("history.json", []);
}
function loadActivityLogs() {
  return readJson("activity-logs.json", []);
}
function appendActivityLog(entry) {
  const logs = loadActivityLogs();
  const next = [entry, ...logs].slice(0, 200);
  writeJson("activity-logs.json", next);
  return next;
}
function loadMemories() {
  const existing = readJson("memories.json", []);
  if (existing.length === 0) {
    const seed = [
      {
        id: "mem-seed-1",
        content: "User prefers clean, modular TypeScript and Python projects built inside the authorized Armana workspace.",
        category: "preference",
        createdAt: Date.now() - 864e5
      },
      {
        id: "mem-seed-2",
        content: "Armana acts as a daily Windows desktop companion with tsundere charm and sharp engineering skills.",
        category: "interaction",
        createdAt: Date.now() - 432e5
      }
    ];
    writeJson("memories.json", seed);
    return seed;
  }
  return existing;
}
function cosineSimilarity(a, b) {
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
async function computeEmbedding(text) {
  if (!isGeminiConfigured()) return void 0;
  try {
    const res = await ai.models.embedContent({
      model: "gemini-embedding-2",
      contents: [text]
    });
    return res.embeddings?.[0]?.values;
  } catch {
    return void 0;
  }
}
async function addMemory(content, category = "personal") {
  const memories = loadMemories();
  const embedding = await computeEmbedding(content);
  const item = {
    id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    content: content.trim(),
    category,
    createdAt: Date.now(),
    embedding
  };
  memories.unshift(item);
  writeJson("memories.json", memories.slice(0, 250));
  return { ...item, embedding: void 0 };
}
function deleteMemory(id) {
  const next = loadMemories().filter((m) => m.id !== id);
  writeJson("memories.json", next);
  return next.map((m) => ({ ...m, embedding: void 0 }));
}
async function searchMemoriesSemantic(query, topK = 4, imageBase64, imageMimeType) {
  const memories = loadMemories();
  if (memories.length === 0) return [];
  if (!isGeminiConfigured()) {
    const q = query.toLowerCase();
    return memories.filter((m) => m.content.toLowerCase().includes(q)).slice(0, topK).map((m) => ({ ...m, embedding: void 0, similarity: 0.75 }));
  }
  try {
    const contents = [];
    if (query.trim()) contents.push(query.trim());
    if (imageBase64 && imageMimeType) {
      contents.push({ inlineData: { data: imageBase64, mimeType: imageMimeType } });
    }
    if (contents.length === 0) return memories.slice(0, topK).map((m) => ({ ...m, embedding: void 0 }));
    const queryResult = await ai.models.embedContent({
      model: "gemini-embedding-2",
      contents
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
      writeJson("memories.json", memories);
    }
    const scored = memories.map((m) => ({
      ...m,
      similarity: m.embedding ? cosineSimilarity(queryVec, m.embedding) : 0,
      embedding: void 0
    })).sort((a, b) => (b.similarity ?? 0) - (a.similarity ?? 0));
    return scored.slice(0, topK);
  } catch {
    return memories.slice(0, topK).map((m) => ({ ...m, embedding: void 0 }));
  }
}

// backend/filesystem/automationAgent.ts
import { execFile } from "child_process";
import fs3 from "fs";
import os2 from "os";
import path3 from "path";
import { promisify } from "util";
var execFileAsync = promisify(execFile);
var pendingActions = /* @__PURE__ */ new Map();
var activeProcesses = /* @__PURE__ */ new Set();
function logAction(action, target, status, detail) {
  const entry = {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: Date.now(),
    action,
    target,
    status,
    detail
  };
  appendActivityLog(entry);
  return entry;
}
function ensureWorkspaceInitialized(settings) {
  for (const dir of settings.automation.authorizedDirectories) {
    const resolved = path3.resolve(dir);
    if (!fs3.existsSync(resolved)) {
      fs3.mkdirSync(resolved, { recursive: true });
    }
  }
}
function canonicalizeForContainment(targetPath) {
  const resolved = path3.resolve(targetPath);
  if (fs3.existsSync(resolved)) {
    return fs3.realpathSync(resolved);
  }
  const parts = [];
  let cursor = resolved;
  while (!fs3.existsSync(cursor)) {
    const parent = path3.dirname(cursor);
    if (parent === cursor) break;
    parts.unshift(path3.basename(cursor));
    cursor = parent;
  }
  const realBase = fs3.existsSync(cursor) ? fs3.realpathSync(cursor) : cursor;
  return path3.join(realBase, ...parts);
}
function resolveAuthorizedPath(requestedPath, settings) {
  const defaultRoot = path3.resolve(settings.automation.authorizedDirectories[0] || "./armana_workspace");
  const candidate = path3.isAbsolute(requestedPath) ? path3.resolve(requestedPath) : path3.resolve(defaultRoot, requestedPath);
  const canonicalCandidate = canonicalizeForContainment(candidate);
  const isAllowed = settings.automation.authorizedDirectories.some((allowed) => {
    const base = canonicalizeForContainment(allowed);
    return canonicalCandidate === base || canonicalCandidate.startsWith(base + path3.sep);
  });
  if (!isAllowed) {
    logAction("Path Access Blocked", canonicalCandidate, "blocked", "Path is outside authorized directories");
    throw new Error(`Access denied: "${requestedPath}" is outside Armana's authorized directories.`);
  }
  return canonicalCandidate;
}
function emergencyStopAll() {
  let killedCount = 0;
  for (const proc of activeProcesses) {
    try {
      proc.kill("SIGKILL");
      killedCount++;
    } catch {
    }
  }
  activeProcesses.clear();
  const clearedPending = pendingActions.size;
  pendingActions.clear();
  logAction("Emergency Stop", "All active tasks", "stopped", `Terminated ${killedCount} process(es), cleared ${clearedPending} pending action(s).`);
  return { killedCount, clearedPending };
}
function getPendingActions() {
  return Array.from(pendingActions.values());
}
function queuePendingAction(toolName, title, description, args, riskLevel) {
  const action = {
    id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    toolName,
    title,
    description,
    args,
    riskLevel,
    status: "pending",
    createdAt: Date.now()
  };
  pendingActions.set(action.id, action);
  logAction(title, String(args.path || args.command || args.app || args.url || "workspace"), "pending", description);
  return action;
}
async function getSystemSnapshot() {
  const cpus = os2.cpus();
  let diskInfo = "Unavailable";
  const processes = [];
  try {
    if (process.platform === "win32") {
      const { stdout: psOut } = await execFileAsync("powershell.exe", [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        'Get-PSDrive -PSProvider FileSystem | Select-Object Name,@{N="FreeGB";E={[math]::Round($_.Free/1GB,1)}},@{N="UsedGB";E={[math]::Round($_.Used/1GB,1)}} | ConvertTo-Json'
      ]);
      diskInfo = psOut.trim().slice(0, 400);
      const { stdout: procOut } = await execFileAsync("tasklist", ["/FO", "CSV", "/NH"]);
      for (const line of procOut.split(/\r?\n/).slice(0, 12)) {
        const cols = line.split('","').map((c) => c.replace(/^"|"$/g, ""));
        if (cols.length >= 5) {
          processes.push({ name: cols[0], pid: cols[1], mem: cols[4] });
        }
      }
    } else {
      const { stdout: dfOut } = await execFileAsync("df", ["-h", "."]);
      const lines = dfOut.trim().split("\n");
      diskInfo = lines[1] || dfOut.trim();
      const { stdout: psOut } = await execFileAsync("ps", ["-eo", "pid,comm,%cpu,%mem", "--sort=-%cpu"]);
      for (const line of psOut.trim().split("\n").slice(1, 13)) {
        const parts = line.trim().split(/\s+/);
        if (parts.length >= 4) {
          processes.push({ pid: parts[0], name: parts[1], cpu: `${parts[2]}%`, mem: `${parts[3]}%` });
        }
      }
    }
  } catch {
  }
  return {
    platform: process.platform,
    arch: process.arch,
    hostname: os2.hostname(),
    cpus: cpus.length,
    cpuModel: cpus[0]?.model || "Unknown CPU",
    totalMemoryGb: Number((os2.totalmem() / 1024 ** 3).toFixed(1)),
    freeMemoryGb: Number((os2.freemem() / 1024 ** 3).toFixed(1)),
    uptimeHours: Number((os2.uptime() / 3600).toFixed(1)),
    diskInfo,
    processes
  };
}
async function executeAutomationTool(toolName, args, bypassApproval = false) {
  const settings = loadSettings();
  ensureWorkspaceInitialized(settings);
  switch (toolName) {
    case "list_directory": {
      const target = resolveAuthorizedPath(String(args.path || "."), settings);
      const entries = fs3.readdirSync(target, { withFileTypes: true }).map((e) => ({
        name: e.name,
        type: e.isDirectory() ? "folder" : "file"
      }));
      logAction("List Directory", target, "success", `Found ${entries.length} item(s)`);
      return { status: "completed", result: JSON.stringify({ path: target, entries }) };
    }
    case "read_document": {
      const target = resolveAuthorizedPath(String(args.path || ""), settings);
      const content = fs3.readFileSync(target, "utf-8").slice(0, 12e3);
      logAction("Read File", target, "success", `Read ${content.length} chars`);
      return { status: "completed", result: JSON.stringify({ path: target, content }) };
    }
    case "create_folder": {
      if (!settings.automation.allowFileCreation) {
        logAction("Create Folder", String(args.path), "blocked", "File creation disabled in Automation settings");
        return { status: "blocked", result: "File creation is currently disabled in Automation settings." };
      }
      const target = resolveAuthorizedPath(String(args.path || ""), settings);
      if (!bypassApproval && settings.automation.requireApprovalForWrites) {
        const action = queuePendingAction(toolName, "Create Folder", `Create directory at ${target}`, args, "moderate");
        return { status: "pending_approval", result: "Queued for user approval.", action };
      }
      fs3.mkdirSync(target, { recursive: true });
      logAction("Create Folder", target, "success", "Directory created");
      return { status: "completed", result: `Created folder: ${target}` };
    }
    case "write_file": {
      if (!settings.automation.allowFileCreation) {
        logAction("Write File", String(args.path), "blocked", "File creation disabled in Automation settings");
        return { status: "blocked", result: "File writing is disabled in Automation settings." };
      }
      const target = resolveAuthorizedPath(String(args.path || ""), settings);
      if (!bypassApproval && settings.automation.requireApprovalForWrites) {
        const action = queuePendingAction(toolName, "Write File", `Write file ${path3.basename(target)}`, args, "moderate");
        return { status: "pending_approval", result: "Queued for user approval.", action };
      }
      fs3.mkdirSync(path3.dirname(target), { recursive: true });
      fs3.writeFileSync(target, String(args.content ?? ""), "utf-8");
      logAction("Write File", target, "success", `Wrote ${String(args.content ?? "").length} characters`);
      return { status: "completed", result: `Saved file: ${target}` };
    }
    case "rename_or_move_file": {
      if (!settings.automation.allowFileCreation) {
        return { status: "blocked", result: "File modification is disabled." };
      }
      const src = resolveAuthorizedPath(String(args.sourcePath || ""), settings);
      const dest = resolveAuthorizedPath(String(args.destinationPath || ""), settings);
      if (!bypassApproval && settings.automation.requireApprovalForWrites) {
        const action = queuePendingAction(toolName, "Move / Rename File", `${src} -> ${dest}`, args, "moderate");
        return { status: "pending_approval", result: "Queued for user approval.", action };
      }
      fs3.mkdirSync(path3.dirname(dest), { recursive: true });
      fs3.renameSync(src, dest);
      logAction("Move / Rename", `${src} -> ${dest}`, "success", "Moved successfully");
      return { status: "completed", result: `Moved ${src} to ${dest}` };
    }
    case "copy_file": {
      if (!settings.automation.allowFileCreation) {
        return { status: "blocked", result: "File modification is disabled." };
      }
      const src = resolveAuthorizedPath(String(args.sourcePath || ""), settings);
      const dest = resolveAuthorizedPath(String(args.destinationPath || ""), settings);
      fs3.mkdirSync(path3.dirname(dest), { recursive: true });
      fs3.copyFileSync(src, dest);
      logAction("Copy File", `${src} -> ${dest}`, "success", "Copied successfully");
      return { status: "completed", result: `Copied ${src} to ${dest}` };
    }
    case "scaffold_project": {
      if (!settings.automation.allowFileCreation) {
        return { status: "blocked", result: "File creation is disabled." };
      }
      const projectName = String(args.projectName || "armana_project").replace(/[^a-zA-Z0-9_-]/g, "_");
      const template = String(args.template || "python").toLowerCase();
      const projectDir = resolveAuthorizedPath(projectName, settings);
      if (!bypassApproval && settings.automation.requireApprovalForWrites) {
        const action = queuePendingAction(
          toolName,
          `Scaffold ${template.toUpperCase()} Project`,
          `Create project "${projectName}" at ${projectDir}`,
          args,
          "moderate"
        );
        return { status: "pending_approval", result: "Queued for user approval.", action };
      }
      fs3.mkdirSync(projectDir, { recursive: true });
      if (template === "python") {
        fs3.writeFileSync(
          path3.join(projectDir, "main.py"),
          `def main() -> None:
    print("Hello from ${projectName}! Built by ARMANA.")

if __name__ == "__main__":
    main()
`,
          "utf-8"
        );
        fs3.writeFileSync(path3.join(projectDir, "requirements.txt"), "# Add project dependencies here\n", "utf-8");
        fs3.writeFileSync(
          path3.join(projectDir, "README.md"),
          `# ${projectName}

Python project scaffolded by ARMANA Desktop Companion.

\`\`\`bash
python main.py
\`\`\`
`,
          "utf-8"
        );
      } else {
        fs3.writeFileSync(
          path3.join(projectDir, "package.json"),
          JSON.stringify({ name: projectName, version: "1.0.0", type: "module", scripts: { start: "node index.js" } }, null, 2),
          "utf-8"
        );
        fs3.writeFileSync(
          path3.join(projectDir, "index.js"),
          `console.log("Hello from ${projectName}! Built by ARMANA.");
`,
          "utf-8"
        );
      }
      logAction("Scaffold Project", projectDir, "success", `Created ${template} starter project`);
      return {
        status: "completed",
        result: `Scaffolded ${template} project "${projectName}" at ${projectDir}`
      };
    }
    case "open_application": {
      if (!settings.automation.allowOpenApps) {
        return { status: "blocked", result: "Application launching is disabled in Automation settings." };
      }
      const appId = String(args.app || "").toLowerCase();
      const allowedApps = ["chrome", "explorer", "terminal", "vscode", "notepad"];
      if (!allowedApps.includes(appId)) {
        logAction("Open Application", appId, "blocked", "Unrecognized or unapproved application");
        return { status: "blocked", result: `App "${appId}" is not in the approved Windows launch allowlist.` };
      }
      if (process.platform === "win32") {
        if (appId === "explorer") {
          const target = args.targetPath ? resolveAuthorizedPath(String(args.targetPath), settings) : settings.automation.authorizedDirectories[0];
          await execFileAsync("explorer.exe", [target]);
        } else if (appId === "terminal") {
          await execFileAsync("wt.exe", []);
        } else if (appId === "notepad") {
          await execFileAsync("notepad.exe", []);
        } else if (appId === "chrome") {
          await execFileAsync("cmd.exe", ["/c", "start", "", "chrome"]);
        } else if (appId === "vscode") {
          await execFileAsync("cmd.exe", ["/c", "start", "", "code"]);
        }
        logAction("Open Application", appId, "success", "Launched on Windows");
        return { status: "completed", result: `Opened ${appId} on Windows.` };
      }
      logAction("Open Application", appId, "success", "Recorded launch request (Windows native launcher executes in .exe desktop runtime)");
      return {
        status: "completed",
        result: `Prepared launch for "${appId}". Native Windows process launch executes when running in the ARMANA Windows desktop app.`
      };
    }
    case "open_website": {
      if (!settings.automation.allowOpenWebsites) {
        return { status: "blocked", result: "Website opening is disabled in Automation settings." };
      }
      const rawUrl = String(args.url || "");
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        throw new Error("Only http and https URLs are permitted.");
      }
      logAction("Open Website", parsed.toString(), "success", "Validated safe URL");
      return {
        status: "completed",
        openUrl: parsed.toString(),
        result: JSON.stringify({ openUrl: parsed.toString(), message: `Opening ${parsed.toString()}` })
      };
    }
    case "get_system_info": {
      const snapshot = await getSystemSnapshot();
      logAction("System Snapshot", snapshot.hostname, "success", `${snapshot.cpus} CPUs, ${snapshot.freeMemoryGb}/${snapshot.totalMemoryGb} GB free`);
      return { status: "completed", result: JSON.stringify(snapshot) };
    }
    case "run_powershell_or_command": {
      if (!settings.automation.allowPowerShell) {
        return { status: "blocked", result: "PowerShell / Command execution is disabled in Automation settings." };
      }
      const command = String(args.command || "").trim();
      if (!command) {
        return { status: "blocked", result: "Empty command rejected." };
      }
      if (/rm\s+-rf\s+\/|format-volume|remove-item\s+-recurse\s+c:\\/i.test(command)) {
        logAction("Command Blocked", command, "blocked", "Blocked destructive system pattern");
        return { status: "blocked", result: "Safety guard blocked a potentially destructive system command." };
      }
      if (!bypassApproval && settings.automation.requireApprovalForCommands) {
        const action = queuePendingAction(
          toolName,
          "Run Approved Command",
          command,
          { command, cwd: args.cwd || settings.automation.authorizedDirectories[0] },
          "elevated"
        );
        return { status: "pending_approval", result: "Queued for explicit user approval.", action };
      }
      const cwd = resolveAuthorizedPath(".", settings);
      const output = await new Promise((resolve, reject) => {
        const exe = process.platform === "win32" ? "powershell.exe" : "bash";
        const exeArgs = process.platform === "win32" ? ["-NoProfile", "-NonInteractive", "-Command", command] : ["-lc", command];
        const child = execFile(exe, exeArgs, { cwd, timeout: 15e3 }, (err, stdout, stderr) => {
          activeProcesses.delete(child);
          if (err) {
            reject(new Error(stderr || err.message));
            return;
          }
          resolve((stdout || stderr || "Command completed with no output.").slice(0, 6e3));
        });
        activeProcesses.add(child);
      });
      logAction("Run Command", command, "success", output.slice(0, 180));
      return { status: "completed", result: output };
    }
    default:
      return { status: "blocked", result: `Unknown tool: ${toolName}` };
  }
}
async function resolvePendingAction(actionId, decision) {
  const action = pendingActions.get(actionId);
  if (!action) {
    throw new Error("Pending action not found or already resolved.");
  }
  pendingActions.delete(actionId);
  if (decision === "reject") {
    action.status = "rejected";
    logAction(action.title, action.description, "blocked", "Rejected by user");
    return action;
  }
  try {
    const execRes = await executeAutomationTool(action.toolName, action.args, true);
    action.status = execRes.status === "completed" ? "completed" : "failed";
    action.output = execRes.result;
    return action;
  } catch (err) {
    action.status = "failed";
    action.output = err instanceof Error ? err.message : "Execution failed";
    logAction(action.title, action.description, "error", action.output);
    return action;
  }
}

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path4.dirname(__filename);
function resolveAppRoot() {
  if (process.env.ARMANA_APP_ROOT && fs4.existsSync(process.env.ARMANA_APP_ROOT)) {
    return process.env.ARMANA_APP_ROOT;
  }
  if (fs4.existsSync(path4.resolve(__dirname, "README.md"))) {
    return __dirname;
  }
  return path4.resolve(__dirname, "..");
}
var APP_ROOT = resolveAppRoot();
var app = express();
app.set("trust proxy", 1);
app.use((req, res, next) => {
  if (req.path.startsWith("/api/download/")) {
    res.cookie("__SECURE-aistudio_auth_flow_may_set_cookies", "true", {
      path: "/",
      secure: true,
      sameSite: "none",
      partitioned: true
    });
  }
  next();
});
app.use(express.json({ limit: "15mb" }));
ensureWorkspaceInitialized(loadSettings());
function mapThinkingLevel(level) {
  if (level === "HIGH") return ThinkingLevel.HIGH;
  if (level === "MEDIUM") return ThinkingLevel.MEDIUM;
  return ThinkingLevel.LOW;
}
function getFriendlyGeminiError(err) {
  const msg = err instanceof Error ? err.message : String(err);
  if (/403|PERMISSION_DENIED|API_KEY_INVALID|400.*key/i.test(msg)) {
    return {
      status: 403,
      message: "Gemini API key issue. Please check GEMINI_API_KEY in Settings > Secrets."
    };
  }
  if (/429|RESOURCE_EXHAUSTED|503|UNAVAILABLE|high demand/i.test(msg)) {
    return {
      status: 429,
      message: "Gemini rate or quota limit reached. Using gemini-3.5-flash-lite or check Settings > Secrets."
    };
  }
  return { status: 500, message: msg || "Gemini request failed." };
}
app.get("/api/health", (_req, res) => {
  const settings = loadSettings();
  res.json({
    ok: true,
    geminiConfigured: isGeminiConfigured(),
    fishAudioConfigured: isFishAudioConfigured(),
    platform: process.platform,
    arch: process.arch,
    activeModel: settings.ai.model,
    workspaceRoot: settings.automation.authorizedDirectories[0] || "./armana_workspace"
  });
});
app.get("/api/readme", (_req, res) => {
  try {
    const readmePath = path4.resolve(APP_ROOT, "README.md");
    const markdown = fs4.readFileSync(readmePath, "utf-8");
    const stat = fs4.statSync(readmePath);
    res.json({
      markdown,
      bytes: stat.size,
      updatedAt: stat.mtimeMs
    });
  } catch {
    res.status(404).json({ error: "README.md not found." });
  }
});
app.get("/api/download/readme", (_req, res) => {
  const readmePath = path4.resolve(APP_ROOT, "README.md");
  if (!fs4.existsSync(readmePath)) {
    return res.status(404).send("README.md not found.");
  }
  res.download(readmePath, "README.md");
});
app.get("/api/download/windows-build-script", (_req, res) => {
  const scriptPath = path4.resolve(APP_ROOT, "scripts", "build-windows.ps1");
  if (!fs4.existsSync(scriptPath)) {
    return res.status(404).send("Build script not found.");
  }
  res.download(scriptPath, "build-armana-windows.ps1");
});
app.get("/api/download/windows-setup-kit", (_req, res) => {
  try {
    const { zipBuffer } = buildArmanaWindowsKitZip(APP_ROOT);
    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", 'attachment; filename="ARMANA-Windows-Setup-Kit.zip"');
    res.setHeader("Content-Length", String(zipBuffer.length));
    res.send(zipBuffer);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to build Windows Setup Kit archive."
    });
  }
});
app.get("/api/download/windows-installer", (_req, res) => {
  const setupExePath = path4.resolve(APP_ROOT, "release", "ARMANA-Setup.exe");
  if (fs4.existsSync(setupExePath)) {
    res.download(setupExePath, "ARMANA-Setup.exe");
    return;
  }
  let base64Kit = "";
  try {
    const { zipBuffer } = buildArmanaWindowsKitZip(APP_ROOT);
    base64Kit = zipBuffer.toString("base64");
  } catch (err) {
    console.error("Failed to bundle zip into installer:", err);
  }
  const cmdScript = [
    "@echo off",
    "setlocal EnableDelayedExpansion",
    "title ARMANA AI - Windows x64 Installer Builder",
    "echo ============================================================",
    "echo   ARMANA AI - Native Windows x64 Desktop Companion Setup",
    "echo ============================================================",
    "echo.",
    "echo [1/5] Checking Node.js installation...",
    "where node >nul 2>nul",
    "if %ERRORLEVEL% NEQ 0 (",
    "  echo Node.js not found. Installing Node.js LTS via winget...",
    "  winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements",
    `  for /f "tokens=2*" %%A in ('reg query "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Environment" /v Path 2^>nul') do set "SYS_PATH=%%B"`,
    `  for /f "tokens=2*" %%A in ('reg query "HKCU\\Environment" /v Path 2^>nul') do set "USR_PATH=%%B"`,
    '  set "PATH=%ProgramFiles%\\nodejs;!SYS_PATH!;!USR_PATH!;%PATH%"',
    ")",
    "where node >nul 2>nul",
    "if %ERRORLEVEL% NEQ 0 (",
    "  echo Please install Node.js 20+ from https://nodejs.org and re-run this file.",
    "  pause",
    "  exit /b 1",
    ")",
    'set "WORKDIR=%LOCALAPPDATA%\\ARMANA-Setup-Build"',
    'if not exist "%WORKDIR%" mkdir "%WORKDIR%"',
    'set "KITZIP=%TEMP%\\ARMANA-Windows-Setup-Kit.zip"',
    "echo [2/5] Extracting ARMANA source and Windows assets...",
    `powershell -NoProfile -ExecutionPolicy Bypass -Command "$b64 = '` + base64Kit + `'; [System.IO.File]::WriteAllBytes('%KITZIP%', [System.Convert]::FromBase64String($b64))"`,
    'if not exist "%KITZIP%" (',
    "  echo Failed to create installer package.",
    "  pause",
    "  exit /b 1",
    ")",
    "echo [3/5] Extracting installer workspace...",
    `powershell -NoProfile -ExecutionPolicy Bypass -Command "Expand-Archive -Path '%KITZIP%' -DestinationPath '%WORKDIR%' -Force"`,
    'cd /d "%WORKDIR%\\armana-desktop-companion"',
    'if not exist ".env" (',
    "  echo [4/5] Optional API Key Setup (press Enter to skip and add later in .env)...",
    "  setlocal DisableDelayedExpansion",
    '  set /p "G_KEY=Enter GEMINI_API_KEY (or Enter to skip): "',
    '  set /p "F_KEY=Enter FISH_AUDIO_API_KEY for Natsuki voice (or Enter to skip): "',
    "  (echo GEMINI_API_KEY=!G_KEY!)> .env",
    "  (echo FISH_AUDIO_API_KEY=!F_KEY!)>> .env",
    "  endlocal",
    ")",
    "echo [5/5] Compiling ARMANA-Setup.exe (Windows x64 NSIS)...",
    'powershell -NoProfile -ExecutionPolicy Bypass -File "%WORKDIR%\\armana-desktop-companion\\scripts\\build-windows.ps1"',
    'if exist "%WORKDIR%\\armana-desktop-companion\\release\\ARMANA-Setup.exe" (',
    "  echo Launching ARMANA-Setup.exe...",
    '  start "" "%WORKDIR%\\armana-desktop-companion\\release\\ARMANA-Setup.exe"',
    ") else (",
    "  echo Setup build did not finish. Check logs above.",
    "  pause",
    ")",
    "endlocal",
    ""
  ].join("\r\n");
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="ARMANA-Web-Installer.cmd"');
  res.send(cmdScript);
});
app.get("/api/settings", (_req, res) => {
  res.json(loadSettings());
});
app.put("/api/settings", (req, res) => {
  try {
    const saved = saveSettings(req.body);
    ensureWorkspaceInitialized(saved);
    res.json(saved);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Invalid settings payload" });
  }
});
app.get("/api/history", (_req, res) => {
  res.json({ messages: loadHistory() });
});
app.delete("/api/history", (_req, res) => {
  clearHistory();
  res.json({ ok: true });
});
app.get("/api/memory", (_req, res) => {
  const items = loadMemories().map((m) => ({ ...m, embedding: void 0 }));
  res.json({ memories: items });
});
app.post("/api/memory", async (req, res) => {
  try {
    const content = String(req.body?.content || "").trim();
    const category = req.body?.category || "personal";
    if (!content) return res.status(400).json({ error: "Memory content is required." });
    const item = await addMemory(content, category);
    res.json({ memory: item });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to store memory" });
  }
});
app.delete("/api/memory/:id", (req, res) => {
  const memories = deleteMemory(req.params.id);
  res.json({ memories });
});
app.post("/api/memory/search", async (req, res) => {
  try {
    const query = String(req.body?.query || "");
    const topK = Number(req.body?.topK || 5);
    const imageBase64 = typeof req.body?.imageBase64 === "string" ? req.body.imageBase64 : void 0;
    const imageMimeType = typeof req.body?.imageMimeType === "string" ? req.body.imageMimeType : void 0;
    const results = await searchMemoriesSemantic(query, topK, imageBase64, imageMimeType);
    res.json({ results });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Semantic search failed" });
  }
});
app.get("/api/system/snapshot", async (_req, res) => {
  const snapshot = await getSystemSnapshot();
  res.json(snapshot);
});
app.get("/api/automation/logs", (_req, res) => {
  res.json({
    logs: loadActivityLogs(),
    pending: getPendingActions()
  });
});
app.post("/api/automation/execute", async (req, res) => {
  try {
    const toolName = String(req.body?.toolName || "");
    const args = req.body?.args || {};
    const outcome = await executeAutomationTool(toolName, args, false);
    res.json(outcome);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Automation execution failed" });
  }
});
app.post("/api/automation/approve", async (req, res) => {
  try {
    const actionId = String(req.body?.actionId || "");
    const decision = req.body?.decision === "reject" ? "reject" : "approve";
    const action = await resolvePendingAction(actionId, decision);
    res.json({ action });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Failed to resolve action" });
  }
});
app.post("/api/automation/emergency-stop", (_req, res) => {
  const summary = emergencyStopAll();
  res.json(summary);
});
app.post("/api/chat/quick-react", async (req, res) => {
  if (!isGeminiConfigured()) {
    return res.status(503).json({
      error: "Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets."
    });
  }
  try {
    const trigger = String(req.body?.trigger || "poke");
    const settings = loadSettings();
    const systemInstruction = buildArmanaSystemPrompt(settings, []);
    const promptMap = {
      startup: settings.personality.startupGreetingEnabled && settings.personality.customStartupGreeting ? `Deliver a fresh variation of this startup greeting in character: "${settings.personality.customStartupGreeting}"` : "The user just turned on Windows and you appeared on their desktop. Give a sharp, cute tsundere morning greeting!",
      poke: "The user just poked/clicked your character on the desktop! React immediately in 1-2 short sentences.",
      compliment: `The user just said "You're cute." React immediately in character.`,
      sleep: "You are entering desktop sleep mode. Give a short sleepy tsundere goodnight remark.",
      wake: "You just woke up from desktop sleep mode. React briefly in character."
    };
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: promptMap[trigger] || trigger,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL }
      }
    });
    const parsed = extractExpressionTag(response.text || "");
    res.json(parsed);
  } catch (err) {
    const friendly = getFriendlyGeminiError(err);
    res.status(friendly.status).json({ error: friendly.message });
  }
});
app.post("/api/chat/stream", async (req, res) => {
  if (!isGeminiConfigured()) {
    return res.status(503).json({
      error: "Gemini API key is not configured. Please set GEMINI_API_KEY in Settings > Secrets."
    });
  }
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  const sendEvent = (payload) => {
    res.write(`data: ${JSON.stringify(payload)}

`);
  };
  try {
    const userText = String(req.body?.message || "").trim();
    if (!userText) {
      sendEvent({ error: "Message cannot be empty." });
      return res.end();
    }
    const settings = loadSettings();
    let model = settings.ai.lowLatencyMode ? "gemini-3.5-flash-lite" : settings.ai.model;
    const userMsg = {
      id: `msg-${Date.now()}-u`,
      role: "user",
      text: userText,
      timestamp: Date.now()
    };
    appendHistory(userMsg);
    const recalled = settings.ai.semanticMemoryEnabled ? await searchMemoriesSemantic(userText, 4) : [];
    const recentHistory = loadHistory().slice(-12, -1);
    const contents = recentHistory.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.text }]
    }));
    contents.push({ role: "user", parts: [{ text: userText }] });
    const systemInstruction = buildArmanaSystemPrompt(settings, recalled);
    const buildConfigForModel = (targetModel) => {
      const useSearch = settings.ai.searchGroundingEnabled && targetModel === "gemini-4-hydrogen";
      const tools = useSearch ? [{ googleSearch: {} }, { functionDeclarations: ARMANA_TOOLS }] : [{ functionDeclarations: ARMANA_TOOLS }];
      const cfg = {
        systemInstruction,
        tools
      };
      if (useSearch) {
        cfg.toolConfig = { includeServerSideToolInvocations: true };
      }
      if (targetModel === "gemini-3.5-flash-lite") {
        cfg.thinkingConfig = { thinkingLevel: ThinkingLevel.MINIMAL };
      } else {
        cfg.thinkingConfig = { thinkingLevel: mapThinkingLevel(settings.ai.thinkingLevel) };
      }
      return cfg;
    };
    let config = buildConfigForModel(model);
    let firstResponse;
    try {
      firstResponse = await ai.models.generateContent({
        model,
        contents,
        config
      });
    } catch (primaryErr) {
      const errText = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
      if (model !== "gemini-3.5-flash-lite" && /429|RESOURCE_EXHAUSTED|503|UNAVAILABLE|high demand/i.test(errText)) {
        model = "gemini-3.5-flash-lite";
        config = buildConfigForModel(model);
        firstResponse = await ai.models.generateContent({
          model,
          contents,
          config
        });
      } else {
        throw primaryErr;
      }
    }
    const proposals = [];
    let finalResponse = firstResponse;
    let workingContents = [...contents];
    let currentResp = firstResponse;
    for (let round = 0; round < 3; round++) {
      const fnCalls = currentResp.functionCalls;
      if (!fnCalls || fnCalls.length === 0) break;
      const prevContent = currentResp.candidates?.[0]?.content;
      if (prevContent) {
        workingContents.push(prevContent);
      }
      const fnResponseParts = [];
      for (const call of fnCalls) {
        const outcome = await executeAutomationTool(
          call.name || "",
          call.args || {}
        );
        if (outcome.action) {
          proposals.push(outcome.action);
        }
        sendEvent({
          toolActivity: {
            name: call.name,
            status: outcome.status,
            result: outcome.result,
            action: outcome.action,
            openUrl: outcome.openUrl
          }
        });
        fnResponseParts.push({
          functionResponse: {
            id: call.id,
            name: call.name || "",
            response: { result: outcome.result, status: outcome.status }
          }
        });
      }
      workingContents.push({ role: "user", parts: fnResponseParts });
      currentResp = await ai.models.generateContent({
        model,
        contents: workingContents,
        config
      });
      finalResponse = currentResp;
    }
    const rawText = finalResponse.text || "";
    const parsed = extractExpressionTag(rawText);
    const rawChunks = finalResponse.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const groundingLinks = [];
    for (const chunk of rawChunks) {
      if (chunk.web?.uri) {
        groundingLinks.push({
          title: chunk.web.title || chunk.web.uri,
          uri: chunk.web.uri
        });
      }
    }
    const words = parsed.cleanText.split(/(\s+)/);
    let accumulated = "";
    sendEvent({
      expression: parsed.expression,
      emotion: parsed.emotion,
      model,
      groundingLinks,
      proposals
    });
    for (let i = 0; i < words.length; i += 3) {
      accumulated += words.slice(i, i + 3).join("");
      sendEvent({ chunk: accumulated });
      await new Promise((r) => setTimeout(r, 14));
    }
    const assistantMsg = {
      id: `msg-${Date.now()}-a`,
      role: "assistant",
      text: parsed.cleanText,
      expression: parsed.expression,
      emotion: parsed.emotion,
      timestamp: Date.now(),
      model,
      groundingLinks: groundingLinks.length > 0 ? groundingLinks : void 0,
      toolProposals: proposals.length > 0 ? proposals : void 0
    };
    appendHistory(assistantMsg);
    if (settings.ai.semanticMemoryEnabled && userText.length > 24 && /my name|i prefer|i like|remember|project|favorite/i.test(userText)) {
      addMemory(userText, "personal").catch(() => {
      });
    }
    sendEvent({ done: true, message: assistantMsg });
    res.end();
  } catch (err) {
    const friendly = getFriendlyGeminiError(err);
    sendEvent({ error: friendly.message });
    res.end();
  }
});
app.post("/api/voice/tts", async (req, res) => {
  try {
    const text = String(req.body?.text || "").trim();
    if (!text) return res.status(400).json({ error: "Text is required for TTS." });
    const settings = loadSettings();
    const emotion = req.body?.emotion || "normal";
    const requestedProvider = req.body?.provider || settings.voice.provider || "fish_audio";
    const strictProvider = Boolean(req.body?.strictProvider);
    if (requestedProvider === "fish_audio") {
      if (isFishAudioConfigured()) {
        try {
          const fishRes = await synthesizeWithFishAudio({
            text,
            referenceId: req.body?.fishReferenceId || settings.voice.fishReferenceId,
            model: req.body?.fishModel || settings.voice.fishModel,
            emotion,
            speed: settings.voice.speed
          });
          return res.json({
            base64Audio: fishRes.base64Audio,
            mimeType: fishRes.mimeType,
            provider: "fish_audio",
            voiceName: `Natsuki (${fishRes.referenceId})`,
            ttsModel: fishRes.model
          });
        } catch (fishErr) {
          if (strictProvider || !isGeminiConfigured()) {
            throw fishErr;
          }
          console.warn("Fish Audio failed, falling back to Gemini TTS:", fishErr);
        }
      } else if (strictProvider) {
        return res.status(503).json({
          error: "Fish Audio API key is not set. Add FISH_AUDIO_API_KEY in Settings > Secrets to use the Natsuki Fish Audio voice."
        });
      }
    }
    if (!isGeminiConfigured()) {
      return res.status(503).json({
        error: "Neither FISH_AUDIO_API_KEY nor GEMINI_API_KEY is configured in Settings > Secrets."
      });
    }
    const voiceName = String(req.body?.voiceName || settings.voice.voiceName || "Kore");
    const ttsModel = req.body?.ttsModel || settings.voice.ttsModel || "gemini-3.8-flash-lite-tts";
    const style = buildVoiceStyleDirective(emotion, settings.voice.speed, settings.voice.pitchOffset);
    const response = await ttsAi.models.generateContent({
      model: ttsModel,
      contents: [
        {
          role: "user",
          parts: [
            {
              text,
              speechMetadata: { style }
            }
          ]
        }
      ],
      config: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName }
          }
        }
      }
    });
    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      return res.status(500).json({ error: "No audio returned by Gemini TTS." });
    }
    res.json({
      base64Audio,
      mimeType: "audio/wav",
      provider: "gemini_tts",
      voiceName,
      ttsModel
    });
  } catch (err) {
    const friendly = getFriendlyGeminiError(err);
    res.status(friendly.status).json({ error: friendly.message });
  }
});
app.post("/api/voice/transcribe", async (req, res) => {
  if (!isGeminiConfigured()) {
    return res.status(503).json({ error: "Gemini API key is not configured." });
  }
  try {
    const base64Audio = String(req.body?.audio || "");
    const mimeType = String(req.body?.mimeType || "audio/webm");
    if (!base64Audio) return res.status(400).json({ error: "Audio payload missing." });
    const response = await ai.models.generateContent({
      model: "gemini-3.5-transcribe",
      contents: {
        parts: [
          { inlineData: { mimeType, data: base64Audio } },
          { text: "Transcribe this audio accurately." }
        ]
      }
    });
    res.json({ text: (response.text || "").trim() });
  } catch (err) {
    const friendly = getFriendlyGeminiError(err);
    res.status(friendly.status).json({ error: friendly.message });
  }
});
app.get("/api/voice/presets", async (_req, res) => {
  const fallback = [
    { id: "Kore", display_name: "Kore", gender: "female", description: "Bright, expressive youthful feminine voice" },
    { id: "Zephyr", display_name: "Zephyr", gender: "female", description: "Clear, lively conversational voice" },
    { id: "Aoede", display_name: "Aoede", gender: "female", description: "Warm, melodic anime-friendly timbre" },
    { id: "Puck", display_name: "Puck", gender: "male", description: "Energetic playful voice" }
  ];
  if (!isGeminiConfigured()) {
    return res.json({ voices: fallback });
  }
  try {
    const { voices = [] } = await liveAi.voices.list({
      type: ["prebuilt"],
      page_size: 40,
      language_code: ["en-US"]
    });
    const list = voices.length > 0 ? voices : fallback;
    res.json({ voices: list });
  } catch {
    res.json({ voices: fallback });
  }
});
var server = http.createServer(app);
var wss = new WebSocketServer({ noServer: true });
server.on("upgrade", (request, socket, head) => {
  const pathname = new URL(request.url || "/", `http://${request.headers.host}`).pathname;
  if (pathname === "/live" || pathname === "/transcribe-live") {
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit("connection", ws, request, pathname);
    });
  } else {
    socket.destroy();
  }
});
wss.on("connection", async (clientWs, _req, pathname) => {
  if (!isGeminiConfigured()) {
    clientWs.send(JSON.stringify({ error: "Gemini API key is not configured." }));
    clientWs.close();
    return;
  }
  const settings = loadSettings();
  if (pathname === "/transcribe-live") {
    try {
      const session = await liveAi.live.connect({
        model: "gemini-3.5-transcribe-live",
        config: {
          responseModalities: [Modality.TEXT],
          inputAudioTranscription: {}
        },
        callbacks: {
          onmessage: (message) => {
            const content = message.serverContent;
            if (content?.interimInputTranscription?.text) {
              clientWs.send(JSON.stringify({ interimTranscript: content.interimInputTranscription.text }));
            }
            if (content?.inputTranscription?.text) {
              clientWs.send(JSON.stringify({ transcript: content.inputTranscription.text }));
            }
          },
          onerror: (err) => {
            clientWs.send(JSON.stringify({ error: String(err) }));
          }
        }
      });
      clientWs.on("message", (raw) => {
        try {
          const msg = JSON.parse(raw.toString());
          if (msg.audio) {
            session.sendRealtimeInput({
              audio: { data: msg.audio, mimeType: "audio/pcm;rate=16000" }
            });
          }
        } catch {
        }
      });
      clientWs.on("close", () => {
        try {
          session.close();
        } catch {
        }
      });
    } catch (err) {
      clientWs.send(JSON.stringify({ error: err instanceof Error ? err.message : "Live transcription failed" }));
      clientWs.close();
    }
    return;
  }
  try {
    const memories = await searchMemoriesSemantic("user preferences and active projects", 3);
    const systemInstruction = `${buildArmanaSystemPrompt(settings, memories)}

LIVE VOICE RULES:
- Speak naturally as Armana in concise, expressive conversational turns (no markdown bullets or code blocks read aloud).
- Maintain your anime tsundere warmth, sharp teasing, and youthful bright cadence.`;
    const session = await liveAi.live.connect({
      model: "gemini-4-live",
      config: {
        responseModalities: [Modality.AUDIO],
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: settings.voice.voiceName || "Kore" }
          }
        },
        tools: [{ functionDeclarations: ARMANA_LIVE_TOOLS }],
        systemInstruction
      },
      callbacks: {
        onmessage: async (message) => {
          const content = message.serverContent;
          if (content?.inputTranscription?.text) {
            clientWs.send(JSON.stringify({ inputTranscript: content.inputTranscription.text }));
          }
          if (content?.outputTranscription?.text) {
            const parsed = extractExpressionTag(content.outputTranscription.text);
            clientWs.send(
              JSON.stringify({
                outputTranscript: parsed.cleanText,
                expression: parsed.expression,
                emotion: parsed.emotion
              })
            );
          }
          for (const part of content?.modelTurn?.parts ?? []) {
            if (part.inlineData?.data) {
              clientWs.send(JSON.stringify({ audio: part.inlineData.data }));
            }
          }
          if (content?.interrupted) {
            clientWs.send(JSON.stringify({ interrupted: true }));
          }
          for (const call of message.toolCall?.functionCalls ?? []) {
            const outcome = await executeAutomationTool(
              call.name || "",
              call.args || {}
            );
            clientWs.send(
              JSON.stringify({
                toolActivity: {
                  name: call.name,
                  status: outcome.status,
                  result: outcome.result,
                  action: outcome.action
                }
              })
            );
            session.sendToolResponse({
              functionResponses: [
                {
                  id: call.id,
                  name: call.name || "",
                  response: { result: outcome.result, status: outcome.status }
                }
              ]
            });
          }
        },
        onerror: (err) => {
          clientWs.send(JSON.stringify({ error: String(err) }));
        }
      }
    });
    clientWs.send(JSON.stringify({ connected: true }));
    clientWs.on("message", (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.audio) {
          session.sendRealtimeInput({
            audio: { data: msg.audio, mimeType: "audio/pcm;rate=16000" }
          });
        } else if (msg.text) {
          session.sendRealtimeInput({ text: String(msg.text) });
        }
      } catch {
      }
    });
    clientWs.on("close", () => {
      try {
        session.close();
      } catch {
      }
    });
  } catch (err) {
    clientWs.send(JSON.stringify({ error: err instanceof Error ? err.message : "Live session failed" }));
    clientWs.close();
  }
});
async function startServer() {
  const isProd = process.env.NODE_ENV === "production" || process.env.ARMANA_PACKAGED === "1";
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path4.resolve(APP_ROOT, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path4.join(distDir, "index.html"));
    });
  }
  const port = Number(process.env.PORT || 3e3);
  server.listen(port, "0.0.0.0", () => {
    console.log(`ARMANA backend + UI server running on http://0.0.0.0:${port}`);
  });
}
startServer();
