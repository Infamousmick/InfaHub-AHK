<div align="center">

<img src="webui/icon-hub.png" alt="InfaHub-AHK Logo" width="96" height="96" />

# ⚡ InfaHub-AHK

**Modular AutoHotkey v2 Productivity Suite & Unified Modern WebUI Command Center for Windows 10/11**

<p align="center"><a href="https://www.autohotkey.com/"><img src="https://img.shields.io/badge/AutoHotkey_v2-334455?style=flat&logo=autohotkey&logoColor=white" alt="AutoHotkey v2" /></a> <a href="https://nodejs.org/"><img src="https://img.shields.io/badge/Node.js-339933?style=flat&logo=nodedotjs&logoColor=white" alt="Node.js" /></a> <a href="https://www.microsoft.com/windows"><img src="https://img.shields.io/badge/Windows_10%2F11-0078D4?style=flat" alt="Windows 10/11" /></a> <a href="https://github.com/Infamousmick/InfaHub-AHK/releases/latest"><img src="https://img.shields.io/github/v/release/Infamousmick/InfaHub-AHK?label=release&color=9b59b6&style=flat" alt="Latest Release" /></a> <a href="https://github.com/Infamousmick/InfaHub-AHK/releases"><img src="https://img.shields.io/github/downloads/Infamousmick/InfaHub-AHK/total?label=downloads&color=4c1&style=flat" alt="Downloads" /></a> <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-007ec6?style=flat" alt="MIT License" /></a> <a href="#configuration-guide"><img src="https://img.shields.io/badge/Lang-IT%20%7C%20EN-c084fc?style=flat" alt="Languages IT | EN" /></a> <a href="https://t.me/InfaScript"><img src="https://img.shields.io/badge/Telegram-26A5E4?style=flat&logo=telegram&logoColor=white" alt="Telegram" /></a></p>

[Features](#-hub-modules-overview) • [Screenshots](#-screenshots) • [Quick Start](#-quick-start) • [Commands & Hotkeys](#-commands--hotkeys) • [Custom Modules](#-creating-your-own-commands--sections) • [Configuration](#-configuration-guide) • [Changelog](CHANGELOG.md)

</div>

---

## 🎯 What is InfaHub-AHK?

**InfaHub-AHK** turns AutoHotkey v2 into a complete, modular desktop command center for Windows. Instead of juggling dozens of standalone scripts, it combines **122+ ready-to-use hotkeys and text-expansion hotstrings**, a **Dark Obsidian / Light Modern native popup UI**, and a **single-window local Node.js WebUI** with 7 clean top-level workspaces (with unified Productivity hub)—all fully bilingual (**Italian / English**) and 100% local-first.

Every personal configuration (IPs, vaults, API keys, hotstrings, cloud remotes) lives exclusively in `.gitignore`-protected files so you can customize or fork safely without ever exposing sensitive data.

---

## 📸 Screenshots

<div align="center">

### ⚡ Commands Palette (`Ctrl + Win + A`)

<img src="docs/screenshots/01-commands-palette.png" alt="Commands Palette" width="900" />

</div>

<table width="100%">
  <tr>
    <td width="50%" align="center" valign="top">
      <b>✅ Productivity — Tasks &amp; Watchlist</b><br /><br />
      <img src="docs/screenshots/02-productivity-tasks.png" alt="Productivity Tasks" width="480" />
    </td>
    <td width="50%" align="center" valign="top">
      <b>⏱️ Productivity — Focus Timer &amp; Analytics</b><br /><br />
      <img src="docs/screenshots/03-productivity-focus.png" alt="Productivity Focus" width="480" />
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <b>📓 Productivity — Obsidian Notes, Snippets &amp; Setup</b><br /><br />
      <img src="docs/screenshots/04-productivity-obsidian.png" alt="Productivity Obsidian" width="480" />
    </td>
    <td width="50%" align="center" valign="top">
      <b>🎧 Media &amp; Streaming Hub</b><br /><br />
      <img src="docs/screenshots/05-media-hub.png" alt="Media Hub" width="480" />
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <b>🖥️ Devices, Services &amp; Local Dev Ports</b><br /><br />
      <img src="docs/screenshots/06-devices-services.png" alt="Devices and Services" width="480" />
    </td>
    <td width="50%" align="center" valign="top">
      <b>💻 PowerShell <code>$PROFILE</code> &amp; SSH Manager</b><br /><br />
      <img src="docs/screenshots/07-shell-ssh.png" alt="Shell and SSH Manager" width="480" />
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <b>🔋 PC Health, Live Processes &amp; Disk Cleanup</b><br /><br />
      <img src="docs/screenshots/08-pc-health-processes.png" alt="PC Health and Processes" width="480" />
    </td>
    <td width="50%" align="center" valign="top">
      <b>⚙️ Settings, Backup (<code>rclone</code>) &amp; About</b><br /><br />
      <img src="docs/screenshots/09-settings-backup.png" alt="Settings and Backup" width="480" />
    </td>
  </tr>
</table>

---

## 🧩 Hub Modules Overview

InfaHub-AHK opens in a single clean app window (`--app` mode) with instant zero-reload tab switching and live keyboard shortcuts:

| Module | Shortcut | Highlights |
| :--- | :---: | :--- |
| **⚡ Commands** | `Ctrl + Win + A` / `Ctrl + Win + Alt + A` | Visual command palette for every `.ahk` hotkey & hotstring, physical key capture (`Ctrl + K`), live usage stats, conflict detector, 1-click rebinding, inline `+ New .ahk` module creator, dynamic `.ahk` importer (`Ctrl + Win + I`), and full hub shutdown (`Ctrl + Win + Alt + Q`). |
| **✅ Productivity → Tasks & Watchlist** | `Alt + Shift + P` / `Win + Alt + Y` | Multi-list task manager (**List**, **Kanban** drag & drop, **Calendar**), natural syntax (`#tag`, `!high`, `@today`), subtasks, recurring tasks, plus a Watchlist backlog with browser smart-capture (`Win + Alt + E`). |
| **⏱️ Productivity → Focus Timer** | `Ctrl + Shift + T` | Server-backed wall-clock Pomodoro & Stopwatch with daily cycle tracking, automatic short/long breaks, customizable Web Audio chimes, live navbar badge, 7-day bar chart, streaks, and automatic Obsidian export. |
| **📓 Productivity → Obsidian** | `Win + Alt + I` / `Ctrl + Alt + J` / `N` | WebUI + native shortcut hub for Obsidian: Quick Capture (`Inbox.md`), Daily Work/Study Logger, Study Note creator, live `Snippets.md` library (`##`–`####`), independent relative/full paths, and customizable Pomodoro Markdown export (Bullet / Table / Checklist). |
| **🎧 Media & Streaming Hub** | `Alt + Shift + M` | Global Windows media controller (Now Playing + live volume), customizable **Audio & Video Streaming Quick-Launch Dock** (Spotify, YouTube Music, Apple Music, SoundCloud, Deezer, YouTube, Twitch, Netflix, Prime Video, Disney+, Crunchyroll, Plex + custom platforms), optional dual LAN/VPN Media Server card, and browser smart-capture (`Win + Alt + Z`). |
| **🖥️ Devices & Services** | `Alt + Shift + D` | Monitor unlimited devices (**Android**, **Linux/Raspberry Pi/NAS**, **Windows PC**, **Router/OpenWrt**) with SVG/custom icons, LAN/VPN auto-routing, device-specific actions (`scrcpy`, `ADB`, `SSH`, `Docker PS`, `RDP`, `Wake-on-LAN`, Power controls), 20 1-click service templates, and a live local Dev Port Killer. |
| **💻 Shell & SSH Manager** | `Alt + Shift + S` | Visual card & raw editor for PowerShell `$PROFILE` (PS 7 & Windows PowerShell) with automatic `.bak` backups, `~/.ssh/config` host manager with 1-click terminal launch, and 16 universal PowerShell command presets. |
| **🔋 PC, Processes & Disks** | `Alt + Shift + H` | Live Battery Health & wear analytics, `powercfg` Battery Report / Sleep Study / Energy Report (`Ctrl + Win + E`) generator, battery calibration tracker, CPU/RAM/Disk telemetry, **Live Process Manager**, Power Plan switcher, and **1-click PC Cleanup, Disk Optimization & Partitions** panel. |
| **⚙️ Settings & Backup** | `Alt + Shift + C` | Instant **Dark / Light** theme toggle and **IT / EN** bilingual switch (synced live across WebUI, Tray, and all native AHK popups), live dependencies checklist, project credits, and **Scheduled `.zip` + `rclone` Cloud Backup** with custom filename prefix and date format. |

---

## 🚀 Quick Start

### Prerequisites
- **Windows 10 or Windows 11**
- **[AutoHotkey v2.0+](https://www.autohotkey.com/)** *(required)*
- **[Node.js 18+](https://nodejs.org/)** *(required for the unified WebUI)*
- **Optional tools** (auto-checked in `Settings`): `ADB` & `scrcpy` (Android tools), `rclone` (Cloud backup), `Windows Terminal`, `VS Code`, `Tailscale`, `Obsidian`.

### Installation

#### Option A — Download Release ZIP *(Recommended — No Git Required)*
1. Download the latest **`InfaHub-AHK-vX.Y.Z.zip`** from the **[GitHub Releases page](https://github.com/Infamousmick/InfaHub-AHK/releases/latest)**.
2. Extract the archive into a permanent folder (e.g. `C:\Tools\InfaHub-AHK` or `Documents\InfaHub-AHK`).
3. Double-click **`Main.ahk`** to start.

> **Updating later:** download the new release `.zip` and extract it over your existing folder — your local `config\` settings and `private\Personal.ahk` will remain intact.

#### Option B — Clone with Git *(Recommended for Developers)*
```bash
git clone https://github.com/Infamousmick/InfaHub-AHK.git
cd InfaHub-AHK
```
> **Updating later:** simply run `git pull` — `.gitignore` guarantees your `private\Personal.ahk` and `config\*.json` are never overwritten or committed.

### First-Time Setup
1. **Personal hotstrings (optional):** copy `private\Personal.example.ahk` to `private\Personal.ahk` and add your own email, phone, and signatures.
2. **Launch the suite:** double-click **`Main.ahk`**.
3. **Open the Hub:** press **`Ctrl + Win + A`** (or `Ctrl + Win + Alt + A`) for **Commands**, or **`Alt + Shift + C`** for **Settings** to pick your language (`IT` / `EN`) and theme (`Dark` / `Light`).
4. **Auto-start with Windows (optional):** press `Win + R` → type `shell:startup` → create a shortcut to `Main.ahk`.

---

## ⌨️ Commands & Hotkeys

> Press **`Ctrl + Win + Alt + A`** at any time to browse, search, launch, or rebind every command interactively from **InfaHub-AHK**.

### Core & Hub Navigation
| Shortcut | Action |
| :--- | :--- |
| `Ctrl + Win + Alt + A` | Open **InfaHub-AHK → Commands** (Command Palette) |
| `Alt + Shift + P` | Open **Tasks & Productivity** |
| `Win + Alt + N` / `Win + Alt + E` | Quick Add Task / Smart-Capture Browser Tab to Watchlist |
| `Win + Alt + Y` | Open **Watchlist** |
| `Ctrl + Shift + T` | Open **Focus Timer & Tracker** |
| `Alt + Shift + M` / `Win + Alt + Z` | Open **Media & Streaming Hub** / Smart-Capture Playlist |
| `Alt + Shift + D` / `Alt + Shift + B` | Open **Devices & Services Monitor** / Run 1-Click Backup |
| `Alt + Shift + S` | Open **PowerShell `$PROFILE` & SSH Manager** |
| `Alt + Shift + H` | Open **PC, Processes, Disks & Battery Health** |
| `Alt + Shift + C` | Open **Settings & Configuration** |
| `Ctrl + Win + I` | **Import External `.ahk` Script** dynamically (pick file, existing or new folder, auto `#Include` & reload) |
| `Ctrl + Win + Alt + Q` | **Full Shutdown** (AHK + WebUI window + local Node.js server) |
| `Ctrl + Alt + R` / `Ctrl + Win + Alt + Esc` | Reload InfaHub-AHK / Exit AHK |

### PC Maintenance, Processes & System
| Shortcut | Action |
| :--- | :--- |
| `Ctrl + Win + M` | **PC Maintenance Menu** (Task Manager, Temp Cleanup, Disk Cleanup, TRIM, Partitions, DNS Flush) |
| `Ctrl + Win + P` | Open **Task Manager** (`taskmgr.exe`) |
| `Ctrl + Win + X` | Open **Windows Disk Cleanup** (`cleanmgr.exe`) |
| `Ctrl + Win + U` | Open **Optimize Drives / Defrag & SSD TRIM** (`dfrgui.exe`) |
| `Ctrl + Win + D` | Open **Disk Management & System Partitions** (`diskmgmt.msc`) |
| `Ctrl + Win + E` | Generate **Windows Energy Report** (`powercfg /energy`, 60s, UAC) |
| `Ctrl + Win + K` | Toggle **Caffeine** (keep screen & PC awake) |
| `Ctrl + Alt + M` / `Ctrl + Alt + A` | Global Microphone Mute / Windows Audio Output Switcher |
| `Ctrl + Alt + D` / `Win + Alt + X` | Toggle Do Not Disturb / Clean PC Shutdown (with confirmation) |
| `Ctrl + Win + T` / `Win + Alt + L` | Toggle Tailscale VPN / App Launch & Kill Menu |

### Windows, Workspaces & File Explorer
| Shortcut | Context | Action |
| :--- | :--- | :--- |
| `Ctrl + Win + W` | Global | **Workspace Manager v2** (save/restore multi-app window layouts) |
| `Ctrl + Space` | Global | Toggle **Always On Top** (Pin Window) |
| `Win + WheelUp/Down` / `Win + LClick` | Global | Adjust Window Opacity / Reset to 100% |
| `Win + Alt + C` / `M` / `Left` / `Right` | Global | Center 80% / Move to Next Monitor / Snap 65% Left / 35% Right |
| `WheelUp/Down` / `MButton` | Taskbar | Scroll Volume Up/Down / Mute on Taskbar |
| `Ctrl + E` / `Alt + T` / `Ctrl + H` | Explorer | Open VS Code here / Open Windows Terminal here / Toggle Hidden Files |
| `Ctrl + Shift + C` / `Ctrl + Shift + G` | Explorer | Copy clean `/` path / Quick Jump to Favorite Folders |

### Developer, VS Code & Obsidian Tools
| Shortcut | Context | Action |
| :--- | :--- | :--- |
| `Win + Space` | Global | **Global Search Bar** (`npm `, `yt `, `git `, `mdn `, `so `, or Google) |
| `Ctrl + Win + L` / `Ctrl + Alt + K` | Global | Smart Localhost Detector / Selective Port Killer |
| `Ctrl + Alt + F` / `U` / `C` / `Z` | Global | JSON Format/Minify / URL Encode-Decode / CSS `clamp()` / Smart Zip |
| `Win + Alt + J` / `R` / `G` / `O` / `V` | Global | JWT Decoder / `px ↔ rem` / Dev Generators / Screen OCR / Paste Plain Text |
| `Ctrl + Win + C` / `Alt + Shift + N` | Global | HEX Color Picker / Floating Quick Scratchpad |
| `Ctrl + Alt + G` / `S` / `O` / `P` / `L` / `X` | VS Code | Visual Git Committer / Git Status Peek / Open Repo on GitHub / Smart `console.log` / Comment Logs / Split Dev Runner |
| `Ctrl + Shift + R` | VS Code | React Component Generator (`.jsx` / `.tsx`) |
| `Win + S` / `Win + Alt + I` / `W` / `Ctrl + Alt + J` / `N` | Global | Obsidian Snippet Library / Inbox Quick Capture / Web Clipper / Daily Logger / New Study Note |

### Android & Device Tools (ADB + scrcpy)
| Shortcut | Action |
| :--- | :--- |
| `Win + Alt + D` | Full **Device Tools Menu** (scrcpy presets, Power/Recovery/Bootloader, Saved Devices Wi-Fi, App Control, Diagnostics) |
| `Win + Alt + P` / `Win + Alt + A` | Launch `scrcpy` / Open Dark **ADB Wireless Connect & Pair** GUI |
| `Win + Alt + S` / `B` / `K` / `F` / `T` / `U` / `Q` | Start Shizuku / Screenshot to Clipboard / Install APK / Quick Push / Type on Phone / Open URL / Copy Package & Activity |

### Media Controls
| Shortcut | Action |
| :--- | :--- |
| `Ctrl + Alt + Space` / `Left` / `Right` / `BackSpace` | Global Play-Pause / Previous / Next / Stop |
| `Ctrl + Alt + 9` / `8` / `0` | Volume +5% / -5% / Mute |
| `Alt + Shift + J` / `L` / `W` | Smart Seek -10s / +10s / Video Remote Menu |

### Typing Commands (Hotstrings — Automatic Text Expansion)
Just type the trigger followed by Space/Enter anywhere in Windows:

| Trigger | Expands Into |
| :--- | :--- |
| `clg` | `console.log()` *(cursor positioned inside parentheses)* |
| `edef` | `export default ` |
| `]date` / `]now` | Current ISO date (`YYYY-MM-DD`) / Date & time (`YYYY-MM-DD HH:mm`) |
| `!react` / `!reactts` | React functional component boilerplate (JS / TypeScript) |
| `!try` / `!fetch` / `!useeff` | `try/catch`, async `fetch` block, React `useEffect` with `AbortController` |
| `!exproute` / `!sout` / `!pymain` | Express route handler / Java `System.out.println()` / Python `if __name__ == "__main__":` |
| `!mdcode` / `!mdtab` / `!boot` | Markdown fenced code block / Markdown table / Bootstrap container |
| `]mail` `]phone` `]name` `]sign` `]addr` | **Personal hotstrings** — copy `private\Personal.example.ahk` → `private\Personal.ahk` |

---

## 🛠️ Creating Your Own Commands & Sections

InfaHub-AHK automatically scans every script included in `Main.ahk` and displays it inside **InfaHub-AHK** grouped by folder, file, and `; GROUP:` comment.

### 1. Import an external `.ahk` script in 1 click (Recommended)
Press **`Ctrl + Win + I`** (or click **`📥 Import .ahk`** in the **Commands** topbar):
1. Select any `.ahk` script from your PC.
2. Pick an existing folder inside `InfaHub-AHK` (`modules`, `private`, etc.) or type a new folder name to create it automatically.
3. Leave **"Automatically add `#Include` to `Main.ahk` and reload"** checked and click **Import** — your new script and its commands immediately appear in **InfaHub-AHK**!

### 2. Create a new `.ahk` script directly from the sidebar (1 click)
Click the **`＋`** button next to any folder (`Modules`, `Private`, or custom folders — `Core` is protected) or click **`＋ New .ahk`** in the topbar:
1. Choose an existing folder or type a new folder name.
2. Enter the script filename and initial `; GROUP:` name.
3. InfaHub-AHK creates the starter `.ahk` file, adds `#Include` to `Main.ahk`, reloads the suite, and opens it in VS Code!

### 3. Manually create a custom module (section)
1. Create a new file, e.g. `modules\MyCustom.ahk`.
2. Organize your shortcuts with `; GROUP: Section Name` and add an inline description comment `; ...` on the hotkey line:

```ahk
; ==============================================================================
; MY CUSTOM COMMANDS
; ==============================================================================

; GROUP: My Shortcuts
^!1::Run("https://github.com") ; Open GitHub quickly

; GROUP: My Snippets (Hotstrings)
::]sig::Sent from InfaHub-AHK ; Quick text signature

; Context-aware shortcut (active only inside Notepad)
#HotIf WinActive("ahk_exe notepad.exe")
; GROUP: Notepad Helpers
^!t::SendText(FormatTime(, "HH:mm")) ; Insert current time in Notepad
#HotIf
```

3. Include it at the bottom of `Main.ahk`:
```ahk
#Include "modules\MyCustom.ahk"
```
4. Press `Ctrl + Alt + R` — your new section and commands appear immediately in **InfaHub-AHK**!

### 4. Personal Hotstrings (Private & Git-Safe)
Copy `private\Personal.example.ahk` to `private\Personal.ahk`. `Main.ahk` loads it automatically via `#Include *i "private\Personal.ahk"`, and `.gitignore` guarantees it is never committed to Git.

---

## ⚙️ Configuration Guide

1. **Dark / Light Theme & Language (`IT` / `EN`):** Click the `🌙 / ☀️` theme toggle or `🇮🇹 IT / 🇬🇧 EN` pill in the top-right navbar (or open **Settings `Alt + Shift + C`**). Both preferences are saved in `config\settings.json` and sync live across the WebUI, Tray menu, context menus, and all native AHK popups.
2. **Multi-Device Monitor (`Alt + Shift + D`):** Click **＋ Add Device**, pick the type (**Android**, **Linux/Raspberry Pi/NAS**, **Windows**, **Router**, or **Custom**), choose an SVG icon or upload a PNG, enter LAN/VPN IPs, SSH alias, or MAC address (for Wake-on-LAN), and seed services in 1 click from 20 built-in templates.
3. **Media & Streaming (`Alt + Shift + M`):** Click **🎛️ Platforms** to enable/disable built-in audio/video platforms or add custom ones. If you self-host Jellyfin/Plex/Emby, configure its LAN/VPN addresses in **⚙️ Config** (or hide the Media Server card from **Settings**).
4. **Cloud Backup with `rclone` (`Alt + Shift + C` → Settings):**
   - Install `rclone`: `winget install Rclone.Rclone`
   - Click **⚙️ rclone config** inside the Backup panel to connect your own Google Drive, OneDrive, Dropbox, or S3 account locally.
   - Enter your remote path (e.g. `gdrive:Backup/InfaHub-AHK`), click **🧪 Test Remote**, enable **Auto-Sync Cloud**, and save.
   - *Zero credentials are ever stored inside the repository.*
5. **Obsidian Integration (Optional):** Open **Productivity → Obsidian** (or **Settings `Alt + Shift + C`**) and click **🔍 Auto-Detect Vault** (or enter your Vault path manually).
6. **PowerShell `$PROFILE` Sections (`Alt + Shift + S`):** Functions are automatically grouped by `## Section Name` comments (optional — profiles without `##` headers simply group under `General`).

---

## 🤝 Credits & Contacts

- **Author:** **infamousmick**
- **GitHub:** [https://github.com/Infamousmick/](https://github.com/Infamousmick/)
- **Telegram Channel:** [**InfaChannel (`@InfaScript`)**](https://t.me/InfaScript)
- **Original Inspiration:** Initially inspired by [AHKV2 - The One GUI to rule them all](https://github.com/EpicKeyboardGuy/AHKV2-The-One-GUI-to-rule-them-all) by **EpicKeyboardGuy**, evolved into a complete modular AHK v2 & WebUI productivity suite.

---

## 📄 License

Distributed under the **[MIT License](LICENSE)**. Free to use, customize, and share with attribution.
