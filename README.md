# ARMANA AI — Native Windows Tsundere Desktop Companion

**ARMANA** is a native Windows x64 desktop AI companion powered by **Electron**, **React**, **TypeScript**, **Node.js**, **Google Gemini**, and **electron-builder (NSIS)**. Inspired by classic anime tsundere personality dynamics and faithful visual expression states, Armana lives directly on your Windows desktop with transparent frameless rendering, real-time voice conversation, contextual facial animations, and secure local PC automation.

---

## Key Features

- **Lives Directly on the Windows Desktop**: Full-screen transparent, taskbar-free (`skipTaskbar`) Electron desktop overlay where empty transparent space lets you click Windows desktop icons and apps underneath, while Armana and her draggable speech bubble remain interactive with system tray controls.
- **6 Expressive Natsuki Sprites Across 22 States**: Driven dynamically by conversational context across **Normal**, **Shy**, **HMPH**, **Annoyed Glare**, **Pointing**, and **Sad** visual states with smooth breathing, crossfades, and speaking bounce.
- **Configurable Tsundere Personality Engine**: 4 intensity levels (`Subtle`, `Normal`, `Strong`, `Maximum`), adjustable catchphrase cadence, flustered compliment reactions, and customizable Windows startup greetings.
- **Anime Voice Pipeline (Fish Audio Natsuki + Gemini TTS + Gemini 4 Live)**:
  - Primary speech synthesis powered by **Fish Audio** (`s3-pro` / `s1`) using Natsuki voice reference `66266e76119b49fa9b377913bd63d40c`, with automatic **Gemini TTS** (`gemini-3.8-flash-lite-tts` / `gemini-3.8-flash-tts`) fallback across 8 emotional vocal styles (`normal`, `happy`, `annoyed`, `embarrassed`, `angry`, `sleepy`, `excited`, `whispering`).
  - Bidirectional real-time voice conversation via `gemini-4-live` with interruption support and live speech-to-text via `gemini-3.5-transcribe-live`.
- **Gemini AI Brain & Semantic Memory**:
  - Streaming responses via `gemini-4-hydrogen` (with Google Search grounding), ultra-low-latency reactions via `gemini-3.5-flash-lite`, and optional reasoning models.
  - Persistent local memory indexed with `gemini-embedding-2` cosine-similarity recall.
- **Secure Windows PC Automation**:
  - Scoped file, folder, and project scaffolding (`Python`, `Node.js`) strictly confined to user-authorized directories.
  - Approved Windows application launcher (`Chrome`, `File Explorer`, `Windows Terminal`, `VS Code`, `Notepad`).
  - PowerShell command execution gated by explicit user approval and an instant **Emergency Stop** kill switch.
- **7-Page Customization Studio**: Dedicated control window covering Home, Character, Personality, Voice, AI & Memory, Desktop & Installer, and Automation.

---

## Project Architecture

```text
armana-desktop-companion/
├── electron/
│   ├── main/index.ts              # Electron lifecycle, tray, shortcuts, embedded backend
│   ├── preload/index.ts           # Context-isolated IPC bridge (window.armanaElectron)
│   ├── ipc/handlers.ts            # Secure display, window, startup, and app launch IPC
│   ├── windows/companionWindow.ts # Transparent frameless always-on-top desktop stage
│   ├── windows/studioWindow.ts    # Separate Customization Studio window
│   └── startup/windowsStartup.ts  # Windows LoginItem startup integration
├── backend/
│   ├── gemini/client.ts           # Server-side @google/genai clients (text, TTS, Live)
│   ├── gemini/tools.ts            # Gemini FunctionDeclarations for PC automation
│   ├── personality/armanaPrompt.ts# Tsundere system prompt & expression parser
│   ├── memory/memoryStore.ts      # Local JSON persistence + gemini-embedding-2 search
│   ├── filesystem/automationAgent.ts # Confined filesystem, app, and PowerShell agent
│   ├── voice/fishAudio.ts         # Fish Audio TTS client (Natsuki voice reference)
│   └── packaging/zipBuilder.ts    # Downloadable Windows Setup Kit archive builder
├── src/
│   ├── character/                 # ArmanaSpriteEngine, transparent alpha processor, 22 expressions
│   ├── voice/                     # Fish Audio & Gemini TTS lip-sync + Live audio pipeline
│   ├── desktop/                   # Draggable Desktop Companion stage & context menu
│   ├── settings/                  # 7-page Customization Studio
│   └── website/                   # Product download site & GitHub README viewer
├── scripts/
│   ├── build-windows.ps1          # One-command Windows x64 NSIS .exe build script
│   └── generate-win-assets.mjs    # Generates build/icon.ico & NSIS build/sidebar.bmp
├── electron-builder.yml           # NSIS Windows x64 installer configuration (ARMANA-Setup.exe)
└── server.ts                      # Express + WebSocket + Vite backend server
```

---

## Prerequisites

- **Windows 10 / Windows 11 (x64)** for building and installing `ARMANA-Setup.exe`
- **Node.js 20+** and **npm 10+**
- **Google Gemini API Key** (`GEMINI_API_KEY`)
- **Fish Audio API Key** (`FISH_AUDIO_API_KEY`, optional — enables Natsuki Fish Audio voice with Gemini TTS fallback)

---

## Quick Start (Development)

1. **Clone or extract the repository**:
   ```bash
   git clone https://github.com/your-username/armana-desktop-companion.git
   cd armana-desktop-companion
   ```

2. **Configure environment variables**:
   ```bash
   cp .env.example .env
   ```
   Set your `GEMINI_API_KEY` and `FISH_AUDIO_API_KEY` inside `.env` (never commit `.env` to GitHub).

3. **Install dependencies and launch**:
   ```bash
   npm install
   npm run dev
   ```
   To run inside the native Electron desktop windows during development:
   ```bash
   npm install --save-dev electron electron-builder
   npm run electron:build
   npm run electron:dev
   ```

---

## Building the Windows Installer (`ARMANA-Setup.exe`)

Run the single-file `ARMANA-Web-Installer.cmd` downloader (installs Node.js if needed, downloads the workspace, compiles `ARMANA-Setup.exe`, and launches it automatically), or run the PowerShell build pipeline on Windows x64:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/build-windows.ps1
```

Or run the npm scripts directly:

```bash
npm run setup:win
```

`electron-builder` outputs the signed-ready NSIS installer to:

```text
release/ARMANA-Setup.exe
```

### Installer Capabilities (`electron-builder.yml`)
- Installs cleanly on Windows x64 (`asInvoker`, custom install directory supported)
- Always creates the custom **Natsuki Desktop Icon** (`build/icon.ico`) and **Start Menu Shortcut**
- Auto-registers **Start Automatically with Windows** (`--startup`) on first launch so Armana appears right on your desktop every time Windows boots
- Includes full Windows **Uninstaller**

---

## Keyboard Shortcuts & Tray Controls

| Shortcut / Action | Behavior |
| :--- | :--- |
| `Ctrl + Shift + A` | Show or hide Armana on the desktop |
| `Ctrl + Shift + M` | Mute or unmute microphone / voice output |
| **Right-Click Character** | Open native desktop context menu (Studio, HMPH, Click-Through, Sleep, Exit) |
| **Drag Character / Bubble** | Reposition avatar and speech bubble independently across monitors |

---

## Security & Privacy Model

- **Server-Side API Isolation**: `GEMINI_API_KEY` and `FISH_AUDIO_API_KEY` are read exclusively by the local Node.js backend and never exposed to renderer UI bundles.
- **Directory Confinement**: All file creation, edits, moves, and project scaffolding verify canonical path containment inside user-authorized directories.
- **Approval-Gated Commands**: PowerShell commands execute via `execFile` without shell interpolation and require explicit user approval when enabled, with an immediate **Emergency Stop** termination control.
- **Transparent Mic Indicators**: Audio capture only runs when explicitly triggered by Push-to-Talk or Continuous Live Voice, with a live indicator visible on screen.

---

## License

Apache-2.0
