; ==============================================================================
; AHK v2 MODULAR SUITE - Entry Point
; Avvia solo questo file (anche in Avvio Automatico di Windows).
; Premi Ctrl+Win+Alt+A per aprire "The One GUI to rule them all !".
; ==============================================================================

#Requires AutoHotkey v2.0
#SingleInstance Force
SendMode("Input")
SetWorkingDir(A_ScriptDir)
FileEncoding("UTF-8")

; --- Percorsi Globali ---
global g_ConfigDir       := A_ScriptDir "\config"
global g_ConfigFile      := g_ConfigDir "\Config.ini"
global g_StatsFile       := g_ConfigDir "\HotkeyStats.ini"
global g_WsIniFile       := g_ConfigDir "\Workspaces.ini"
global g_QuickFoldersIni := g_ConfigDir "\QuickFolders.ini"
global g_ScratchpadFile  := g_ConfigDir "\scratchpad.txt"
global g_MediaIniFile    := g_ConfigDir "\MediaPlaylists.ini"
global g_ProdIniFile     := g_ConfigDir "\Productivity.ini"
global g_SettingsFile    := g_ConfigDir "\settings.json"
global g_ObsidianVault   := ""
global g_ObsidianRoot    := ""

Suite_LoadUserSettings() {
    global g_SettingsFile, g_ConfigFile, g_ObsidianVault, g_ObsidianRoot
    if FileExist(g_SettingsFile) {
        try {
            raw := FileRead(g_SettingsFile, "UTF-8")
            if RegExMatch(raw, '"obsidianVault"\s*:\s*"((?:\\.|[^"\\])*)"', &m1)
                g_ObsidianVault := StrReplace(m1[1], "\\", "\")
            if RegExMatch(raw, '"obsidianRoot"\s*:\s*"((?:\\.|[^"\\])*)"', &m2)
                g_ObsidianRoot := StrReplace(m2[1], "\\", "\")
        }
    }
    if (g_ObsidianVault = "")
        g_ObsidianVault := IniRead(g_ConfigFile, "Obsidian", "Vault", "")
    if (g_ObsidianRoot = "")
        g_ObsidianRoot := IniRead(g_ConfigFile, "Obsidian", "Root", "")
    if (g_ObsidianRoot = "" && DirExist(A_MyDocuments "\Obsidian")) {
        Loop Files, A_MyDocuments "\Obsidian\*", "D" {
            if DirExist(A_LoopFileFullPath "\.obsidian") {
                g_ObsidianRoot := A_LoopFileFullPath
                if (g_ObsidianVault = "")
                    g_ObsidianVault := A_LoopFileName
                break
            }
        }
    }
}
Suite_LoadUserSettings()

if !DirExist(g_ConfigDir)
    DirCreate(g_ConfigDir)

; --- Icona nella System Tray ---
for iconCandidate in [
    A_ScriptDir "\The One GUI to rule them all !.ico",
    A_ScriptDir "\assets\The One GUI to rule them all !.ico"
] {
    if FileExist(iconCandidate) {
        TraySetIcon(iconCandidate)
        break
    }
}

; --- Menu Personalizzato System Tray ---
A_IconTip := "AHK v2 Suite (Ctrl+Win+Alt+A)"
A_TrayMenu.Delete()
A_TrayMenu.Add("Apri The One GUI (Ctrl+Win+Alt+A)", (*) => OneGui_ShowWeb())
A_TrayMenu.Add("One GUI Classica (Fallback)", (*) => OneGui_ShowClassic())
A_TrayMenu.Add("Media & Playlist Hub (Alt+Shift+M)", (*) => Media_ShowHub())
A_TrayMenu.Add("Tasks & Checklist (Alt+Shift+P)", (*) => Prod_ShowHub("tasks"))

A_TrayMenu.Add("Focus Timer & Tracker (Ctrl+Shift+T)", (*) => Focus_ShowHub())
A_TrayMenu.Add("Watchlist Video & Ricerche (Win+Alt+Y)", (*) => Prod_ShowHub("watchlist"))
A_TrayMenu.Add("Dev & Server Monitor (Alt+Shift+D)", (*) => Dev_ShowMonitorHub())
A_TrayMenu.Add("Shell & SSH Manager (Alt+Shift+S)", (*) => Dev_ShowShellHub())
A_TrayMenu.Add("PC & Battery Health (Alt+Shift+H)", (*) => System_ShowPcHub())
A_TrayMenu.Add("Settings & Config (Alt+Shift+C)", (*) => WebUi_OpenHub("settings", "", '{"app":"settings"}'))
A_TrayMenu.Add("Backup Dati Ora (Alt+Shift+B)", (*) => Dev_RunManualBackup())
A_TrayMenu.Add("Workspace Manager (Ctrl+Win+W)", (*) => WorkspaceManager_Show())
A_TrayMenu.Add("Quick Scratchpad (Alt+Shift+N)", (*) => DevTools_ToggleScratchpad())
A_TrayMenu.Add()
A_TrayMenu.Add("Ricarica Suite (Ctrl+Alt+R)", (*) => Reload())
A_TrayMenu.Add("Apri Cartella Suite", (*) => Run(A_ScriptDir))
A_TrayMenu.Add("Apri in VS Code", (*) => OpenInVSCode(A_ScriptDir))
A_TrayMenu.Add()
A_TrayMenu.AddStandard()
A_TrayMenu.Default := "Apri The One GUI (Ctrl+Win+Alt+A)"

; --- Auto-Reload automatico al salvataggio dei file .ahk ---
global g_SuppressAutoReload := false
global g_WatchedFiles := Map()
global g_AutoReloadEnabled := IniRead(g_ConfigFile, "General", "AutoReload", "1") = "1"

; --- Traccia ultima finestra esterna (non-AHK) per lanci affidabili da OneGui ---
global g_LastExternalHwnd := 0
SetTimer(TrackLastExternalWindow, 250)

TrackLastExternalWindow() {
    global g_LastExternalHwnd
    hwnd := WinExist("A")
    if !hwnd
        return
    try {
        proc := StrLower(WinGetProcessName("ahk_id " hwnd))
        cls := WinGetClass("ahk_id " hwnd)
        title := WinGetTitle("ahk_id " hwnd)
        isHub := InStr(title, "AHK Command Hub") || InStr(title, "Productivity Hub") || InStr(title, "Media & Playlist Hub")
        if (!isHub && !InStr(proc, "autohotkey") && cls != "Shell_TrayWnd" && cls != "Shell_SecondaryTrayWnd" && cls != "Progman" && cls != "WorkerW")
            g_LastExternalHwnd := hwnd
    }
}

; --- Chiusura pulita OnExit (spegne server WebUI Node e ripristina risparmio energetico) ---
Suite_OnExit(ExitReason, ExitCode) {
    ; Su Reload lasciamo il server vivo (WebUi_EnsureServer lo riavvia solo se cambia versione)
    if (ExitReason != "Reload") {
        try WebUi_Http("POST", "/api/shutdown", "", 400)
    }
    try DllCall("kernel32\SetThreadExecutionState", "UInt", 0x80000000)
}
OnExit(Suite_OnExit)

; --- Controllo silenzioso Backup Automatico (8s dopo avvio, impatto 0 sul boot) ---
Suite_CheckAutoBackup() {
    global g_ConfigDir
    cfgPath := g_ConfigDir "\backup.json"
    if !FileExist(cfgPath)
        return
    try {
        raw := FileRead(cfgPath, "UTF-8")
        if !RegExMatch(raw, '"enabled"\s*:\s*true')
            return
        if !WebUi_EnsureServer()
            return
        res := WebUi_Http("POST", "/api/backup/check-auto", "{}", 25000)
        if (res.Ok && InStr(res.Text, '"created":true'))
            Toast(InStr(res.Text, '"driveSynced":true') ? "💾☁️ Backup automatico + sync Google Drive completati!" : "💾 Backup automatico completato!", 2600)
    }
}
SetTimer(Suite_CheckAutoBackup, -8000)

InitAutoReloadWatcher() {
    global g_WatchedFiles, g_AutoReloadEnabled
    if !g_AutoReloadEnabled
        return

    g_WatchedFiles := Map()
    for filePath in GetSuiteScriptPaths() {
        if FileExist(filePath)
            g_WatchedFiles[filePath] := FileGetTime(filePath, "M")
    }
    SetTimer(CheckSuiteFileChanges, 2500)
}

RefreshWatchedFileTime(filePath) {
    global g_WatchedFiles
    if FileExist(filePath)
        g_WatchedFiles[filePath] := FileGetTime(filePath, "M")
}

CheckSuiteFileChanges() {
    global g_WatchedFiles, g_SuppressAutoReload
    if g_SuppressAutoReload
        return

    for filePath, oldTime in g_WatchedFiles {
        if !FileExist(filePath)
            continue
        newTime := FileGetTime(filePath, "M")
        if (newTime != oldTime) {
            g_WatchedFiles[filePath] := newTime
            Toast("🔄 Modifica rilevata, ricarico la suite...", 800)
            Sleep(450)
            Reload()
            return
        }
    }
}

; --- Tracker automatico utilizzi hotkey (da tastiera + GUI) ---
global g_SkipStatsUntil := 0

InitHotkeyUsageTracker() {
    SetTimer(TrackHotkeyUsage, 150)
}

RecordHotkeyUsage(hkRaw) {
    global g_StatsFile
    if (hkRaw = "")
        return
    if RegExMatch(hkRaw, "^:[^:]*:(.+)$", &m)
        hkRaw := "hs:" m[1]
    try {
        curr := Integer(IniRead(g_StatsFile, "Stats", hkRaw, 0))
        IniWrite(curr + 1, g_StatsFile, "Stats", hkRaw)
    }
}

TrackHotkeyUsage() {
    global g_SkipStatsUntil
    static lastHK := ""
    static lastPressTick := 0

    hk := A_ThisHotkey
    if (hk = "")
        return

    elapsed := A_TimeSinceThisHotkey
    if (elapsed = "")
        return

    pressTick := A_TickCount - elapsed
    if (hk != lastHK || Abs(pressTick - lastPressTick) > 100) {
        lastHK := hk
        lastPressTick := pressTick

        if (A_TickCount < g_SkipStatsUntil)
            return

        if RegExMatch(hk, "^(Down|Enter|\^f|\^k|F5)$")
            return
        if (hk = "^e" && OneGui_IsActive())
            return

        RecordHotkeyUsage(hk)
    }
}

InitAutoReloadWatcher()
InitHotkeyUsageTracker()
WebUi_StartAhkBridge()
Toast("✅ AHK v2 Suite attiva!", 1500)

; ==============================================================================
; MODULI INCLUSI (Ordinati per cartella e nome A-Z)
; ==============================================================================
#Include "core\Helpers.ahk"

#Include "core\WebUiBridge.ahk"
#Include "core\OneGui.ahk"
#Include "modules\DeviceTools.ahk"
#Include "modules\DevTools.ahk"
#Include "modules\HotstringsDev.ahk"
#Include "modules\Media.ahk"
#Include "modules\Obsidian.ahk"
#Include "modules\Productivity.ahk"
#Include "modules\System.ahk"
#Include "modules\VSCode.ahk"
#Include "modules\Windows.ahk"
#Include *i "private\Personal.ahk"
