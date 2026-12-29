# Changelog

All notable changes to **InfaHub-AHK** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/).

---

## [4.2.0] - 2026-12-29

### What's New
- **Notifications & Sounds Center:** Manage all app notifications and sounds in one place (**Settings → Notifications & Sounds**) with individual event toggles, built-in sound presets, custom audio uploads (`.mp3`, `.wav`, `.ogg`, `.m4a`), and volume boost up to **200%**.
- **Background Sound Alerts:** Notification and Focus sounds now play reliably even when the Hub window is closed.
- **Custom Notification Position & Duration:** Choose where notifications and toasts appear—separately for your **Windows Desktop** and **inside the Hub**—with a visual 6-point screen selector, margin sliders, live previews, and custom display duration in seconds.
- **GitHub Updates & Safe Auto-Updater:** Automatically checks for new releases, previews release notes, and updates in one click while keeping your personal settings, private scripts, and custom modules safe (with optional pre-update backup).
- **Desktop Media Players & Feishin Support:** Connect **Feishin** or any other Windows desktop music/video app directly in the **Media** tab via auto-detection or file picker, and launch your desktop player straight from the Hub.
- **Live Hub & Hotkeys Status Control:** A new status indicator in the navbar lets you see at a glance whether InfaHub and its hotkeys are active, paused, or stopped—and suspend, resume, or relaunch them in one click.
- **Command Enable/Disable Switches:** Turn individual shortcuts on or off anytime with a clean toggle switch in the **Commands** tab, complete with an **All / Active / Off** filter.
- **FileBrowser Service Template:** Added **FileBrowser** to the built-in self-hosted service presets in the **Devices** tab.

### Fixes & Improvements
- **Startup Tab Fix:** Opening InfaHub with `Ctrl + Win + Alt + A` now opens immediately on **Commands** without flashing **Tasks**.
- **Crisp Popups on All Displays:** Fixed clipped, unstyled, and blank desktop toasts/notifications across high-DPI screens and during manual backups.
- **Smarter Media Window Reuse:** Opening streaming platforms or web playlists reuses your already-open tab or app window instead of spawning duplicate windows.
- **Tray Icon & Menu Polish:** The custom InfaHub tray icon stays intact when hotkeys are suspended, and tray menu labels display cleanly.

---

## [4.1.0] - 2026-12-15

### What's New
- **Version tag in backup names:** You can now choose whether to include the Hub version in your backup `.zip` filename directly from **Settings → Backup** (with a live preview before saving).
- **Improved clickable notifications:** Notifications now match your Dark/Light theme and language (IT/EN).

### Fixes & Improvements
- **No more duplicate browser tabs:** Clicking a notification now brings your already-open **InfaHub-AHK** window straight to the right section instead of opening a new browser tab.
- **Complete Italian & English translations:** Fixed all remaining untranslated labels, buttons, tooltips, popups, and menus across both the WebUI and AutoHotkey.
- **General stability:** Fixed a display bug in the Kanban board and cleaned up minor preset issues.

---

## [4.0.0] - 2026-12-10 — Public Open-Source Edition

### Added
- **Full Rebranding to `InfaHub-AHK`:** Unified branding across root directory, Tray menu, WebUI navbar, PWA manifest, backup archives (with backward compatibility for legacy `AHK-Suite_backup_*.zip`), and command descriptions.
- **Complete Bilingual Engine (`🇮🇹 IT` / `🇬🇧 EN`):**
  - New `webui/i18n.js` engine translating all 9 WebUI views, modals, dynamic renders, buttons, options, and placeholders in real time.
  - Native AHK bilingual layer (`L(it, en)`) synced live with `config/settings.json` (`auto`, `it`, `en`), dynamically updating the Tray menu, context menus, popups, and dialogs without reloading.
- **Dual Dark / Light Native UI Kit (Dark Default + Light Toggle) (`core/Helpers.ahk`):**
  - Enabled Windows 10/11 Dark Mode for native context menus (`uxtheme.dll`), Dark Titlebars & Rounded Corners (`DwmSetWindowAttribute`), Dark Explorer controls (`InfaGui_Create`, `InfaGui_ThemeAll`), custom Dark `InfaGui_InputBox`, Dark `InfaGui_TextModal` with Copy button, and non-intrusive floating Dark Obsidian `Toast()`.
- **Settings, Backup & About View (`Alt + Shift + C`):**
  - Language switcher, Obsidian Vault auto-detection & folder configuration, Personal Media Server visibility toggle, live system dependencies checklist (`Node.js`, `ADB`, `scrcpy`, `rclone`, `VS Code`, `Windows Terminal`, `Tailscale`, `Personal.ahk`, `Obsidian`), and Author/Credits card (`infamousmick`, GitHub, Telegram `InfaChannel`, MIT License).
- **Generic Multi-Device & Services Monitor (`Alt + Shift + D`):**
  - Replaced single-device hardcoded setup with support for unlimited devices (**Android**, **Linux/Raspberry Pi/NAS**, **Windows PC**, **Router/OpenWrt**, **Custom**).
  - 10 built-in vector device SVG icons + custom image URL / local PNG upload.
  - Device-aware quick actions & Power modal (`scrcpy`, `ADB Shell`, `Recovery/Download/Bootloader` for Android; `SSH`, `Docker PS`, `Sys Stats`, `RDP`, `Admin Web UI`, `Ping`, `SSH Reboot/Shutdown`, and UDP `Wake-on-LAN`).
  - 20 1-click self-hosted & local dev service templates.
  - Automatic transparent migration for existing `config/services.json` users.
  - `modules/DeviceTools.ahk` (`Win + Alt + D`) dynamically loads all configured Android devices.
- **PC Live Process Manager & Disk Maintenance (`Alt + Shift + H` & `Ctrl + Win + M`):**
  - New **Live Process Manager** panel in the PC tab with search, RAM/CPU/Name sorting, protected system process guards, safe process termination, and native Task Manager shortcut (`Ctrl + Win + P`).
  - New **PC Cleanup, Disk Optimization & Partitions** panel + global hotkeys: 1-click `%TEMP%` cleaner, Empty Recycle Bin, Disk Cleanup (`cleanmgr`, `Ctrl + Win + X`), Optimize Drives / SSD TRIM (`dfrgui`, `Ctrl + Win + U`), Disk Management & Partitions (`diskmgmt.msc`, `Ctrl + Win + D`), Storage Sense, and elevated `DISM + SFC` repair.
- **Media & Streaming Hub Upgrades (`Alt + Shift + M`):**
  - Customizable Audio & Video Quick-Launch Streaming Dock (Spotify, YouTube Music, Apple Music, SoundCloud, Deezer, YouTube, Twitch, Netflix, Prime Video, Disney+, Crunchyroll, Plex + custom platforms).
  - Audio/Video filter pills, dynamic platform filter dropdown, and optional Media Server card.
- **Universal Cloud Backup Guide (`rclone`):**
  - Cloud sync disabled by default on fresh installs, remote auto-detection (`rclone listremotes`), **Test Remote** button, **Open `rclone config`** launcher, and built-in IT/EN setup guide.
- **Shell Manager Upgrades (`Alt + Shift + S`):**
  - Explanatory banner documenting optional `## Section` grouping in PowerShell `$PROFILE`.
  - 16 universal bilingual PowerShell command presets (`reload-profile`, `kill-port`, `dev-ports`, `gpush`, `gclean`, `myip`, `flush-dns`, `server-ping`, `docker-remote`, `scp-send`, `ssh-copy-key`, `mkcd`, `touch`, `extract`, `http-serve`, `sysinfo`).
- **Full Dark & Light Theme Toggle:** Instant Dark Obsidian (default) / Light Modern toggle (`🌙 / ☀️`) synced across WebUI, Windows 10/11 context menus, Tray menu, and all native AHK popups.
- **Modern Vector Icon:** Replaced legacy icon with a new high-resolution multi-size `InfaHub-AHK.ico`, `webui/icon-hub.png`, and `webui/favicon.ico`.
- **Windows Energy Report (`Ctrl + Win + E`):** Full 60s `powercfg /energy /output "%USERPROFILE%\Desktop\energy-report.html"` trigger in the PC tab, Maintenance Menu, and global hotkey.
- **All 122 Commands Translated to English:** Standardized every hotkey/hotstring description and group label across all modules.
- **Fixed Stuck Startup Toast:** Bound toast destruction to its window instance and moved global declaration to `Main.ahk` so startup toasts always auto-dismiss cleanly.
- **Unified Productivity Workspace (`Tasks` + `Watchlist` + `Focus` + `Obsidian`):** Grouped productivity tools under a single clean top-level tab with internal sub-tabs, keeping all 7 navbar tabs visible without overflow.
- **New Obsidian Hub & Advanced Setup:** Added WebUI Quick Capture (`Inbox.md`), Daily Work/Study Logger, Study Note creator, live `Snippets.md` viewer, and configurable Pomodoro/Focus export destination, heading, and auto-export toggle.
- **Backup Moved to Settings + Custom Filename & Date Format:** Relocated Backup & Cloud Sync (`rclone`) into **Settings**, added custom `.zip` filename prefix, selectable date format (`YYYY-MM-DD_HH-mm-ss`, `YYYY-MM-DD`, `DD-MM-YYYY_HH-mm`, `YYYYMMDD_HHmmss`), and live filename preview.
- **Guaranteed Live Theme Sync on Native Popups & Context Menus:** `Helpers.ahk` now syncs `theme` & `language` directly from `config/settings.json` before rendering any popup or `InfaMenu_Show()` context menu.
- **Quick Launch on Commands (`Ctrl + Win + A`):** Added `Ctrl + Win + A` alongside `Ctrl + Win + Alt + A`, set Commands as the default boot tab, and excluded `*.example.ahk` from conflict scanning.
- **Renamed `core/OneGui.ahk` → `core/InfaHub.ahk`:** Added **`Ctrl + Win + I`** (dynamic `.ahk` script importer with folder picker & auto `#Include`) and **`Ctrl + Win + Alt + Q`** (clean full shutdown of AHK + WebUI + Node.js server), both accessible from the Commands topbar.
- **Complete Obsidian Path & Pomodoro Export Flexibility:** Both `modules/Obsidian.ahk` and WebUI now support independent relative or absolute paths for Study Notes and Snippets, plus customizable Pomodoro Markdown export formats (Bullet List, Markdown Table, Checklist), custom log file, heading, and note inclusion.
- **Zero Italian Leftovers in EN Mode:** Translated all remaining native prompts/toasts in `modules/Obsidian.ahk` and WebUI.
- **Create New `.ahk` Scripts Directly in Commands Sidebar:** Added inline **`＋`** button on every non-`Core` folder and **`＋ New .ahk`** modal (supports new custom folders, auto `#Include`, live reload, and VS Code jump); OneGUI scanner now dynamically discovers custom folders too.
- **Disabled Chrome Auto-Translate Conflicts:** Added `translate="no"`, `<meta name="google" content="notranslate">`, and `--disable-features=Translate` on Chromium app launch so Chrome's Google Translate never overrides the built-in IT/EN engine or mangles folder names, `Obsidian`, and credits.
- **Fixed Import `.ahk` Dialogs & Self-Copy Edge Case:** Made overwrite/error dialogs `AlwaysOnTop` + owned by the import window and prevented copy failures when selecting a script already inside the target folder.
- **Polished Obsidian Setup Alignment:** Aligned all 2-column form inputs cleanly on a unified baseline.
- **Centralized All InfaHub-AHK Commands in `core/InfaHub.ahk`:** Moved every Hub navigation, settings, backup, reload, exit, and script-import shortcut (`Ctrl+Win+A`, `Alt+Shift+P/M/D/S/H/C/B`, `Win+Alt+Y`, `Ctrl+Shift+T`, `Ctrl+Alt+R`, `Ctrl+Win+I`, `Ctrl+Win+Alt+Q`) into `core/InfaHub.ahk` under `InfaHub-AHK Core` & `InfaHub-AHK Workspaces`.
- **Fixed New Script Creation (`ensureDir`) & Daily Focus Cycle Counter:** Defined `ensureDir()` globally in `server.cjs` (fixing both `.ahk` script creation and Obsidian file creation), added per-day `cycleDate` tracking so Pomodoro cycles reset cleanly each day instead of overflowing `4 % 4 = 0`, and wired automatic Pomodoro-to-Obsidian export.
- **Wildcard Example Templates in `.gitignore`:** Updated `.gitignore` to allow committing any `*.example.ahk` / `*.example.*` template inside `private/` and `config/` while keeping personal files strictly ignored.
- **Automated Telegram Release Workflow (`.github/workflows/telegram-release.yml`):** Publishes formatted release announcements with changelog highlights and direct download/repo buttons to Telegram automatically on every GitHub Release.
- **Open-Source Repository Readiness:**
  - Added `LICENSE` (MIT), hardened `.gitignore`, `private/Personal.example.ahk`, `config/settings.example.json`, `README.md`, `CHANGELOG.md`, and `docs/screenshots/.gitkeep`.
  - Complete responsive CSS overhaul for full-screen, half-screen (`<= 960px`), and compact (`<= 820px`) window layouts.

### Fixed
- **Critical Fix — Command Palette Usage Stats showing `0`:** `readSimpleIni()` and `parseSimpleIni()` in `server.cjs` now automatically decode **UTF-16LE (BOM `FF FE`)** written by Windows/AHK `IniWrite`, with case-insensitive key lookup and encoding-preserving writes—restoring all historical usage counters immediately.
- Fixed duplicate function declaration in `Main.ahk` (`WebUi_StartAhkBridge`).

---

## [3.9.0] - 2026-12-09

### Added
- **The One GUI Web Edition (`Ctrl + Win + Alt + A`):** Migrated the hotkey command palette into the unified WebUI with visual `<kbd>` keycaps, sidebar folder/file tree, physical key capture bridge (`Ctrl + K`), live conflict manager, rebind tool, inline description editing, and fallback to classic native AHK GUI.

## [3.8.0] - 2026-12-08

### Added
- **PC & Battery Health Module (`Alt + Shift + H`):** Live battery level, health/wear metrics, cycle count, capacity history trend from `powercfg /batteryreport`, 1-click Battery/SleepStudy/Energy report generators, calibration reminder & log, hardware telemetry (CPU, RAM, Disks, Uptime, Network), and Windows Power Plan switcher.

## [3.7.0] - 2026-12-07

### Added
- **Focus Timer & Tracker v2 (`Ctrl + Shift + T`):** Server-persisted wall-clock timer, automatic short/long break transitions, cycle progress indicator, Web Audio API sound effects with volume & test buttons, desktop notifications, live session history, and Obsidian exports.

## [3.6.0] - 2026-12-06

### Added
- **PowerShell `$PROFILE` & SSH Manager (`Alt + Shift + S`):** Visual card and raw editor for PowerShell 7 / Windows PowerShell profiles, automatic `.bak` backups, double `Invoke-Expression` auto-fixer, `~/.ssh/config` host manager, and 1-click terminal launcher.

## [3.5.0] - 2026-12-05

### Added
- Drag-and-drop & manual service sorting, dual LAN/VPN health probing, and ADB power action controls in the Dev Monitor.

## [3.2.0 - 3.4.0] - 2026-12-01

### Added
- Unified single-window **WebUI Hub** merging Tasks (List/Kanban/Calendar), Watchlist, Focus Timer, Media & Playlist Hub (Windows SMTC + Core Audio + Jellyfin sync), Local Dev Port Killer, and Scheduled `.zip` + `rclone` Backup.

## [1.0.0 - 2.0.0] - 2026-04 to 2026-11

### Added
- Modular AutoHotkey v2 architecture (`Main.ahk`, `core/`, `modules/`): Workspace Manager v2, Window Pin/Opacity/Snapping, Explorer enhancements, VS Code Git/React helpers, DevTools (OCR, JWT, Color Picker, JSON Formatter, Scratchpad), Obsidian capture/logger, Android ADB & `scrcpy` DeviceTools, and Dev Hotstrings.
