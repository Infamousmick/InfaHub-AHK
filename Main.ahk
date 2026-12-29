; ==============================================================================
; AHK v2 MODULAR SUITE - Entry Point
; Avvia solo questo file (anche in Avvio Automatico di Windows).
; Press Ctrl+Win+Alt+A to open InfaHub-AHK Command Center.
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
global g_ObsidianInbox   := "00 - Inbox"
global g_ObsidianJournal := "05 - Journal\Day Notes"
global g_ObsidianStudy   := "02 - Study"
global g_ObsidianSnips   := "Snippets.md"
global g_Lang            := InStr("0410,0810", A_Language) ? "it" : "en"
global g_Theme           := "dark"
global g_InfaToastGui        := ""
global g_NotifyEnabled       := true
global g_ToastEnabled        := true
global g_NotifyFocusComplete := true
global g_NotifyBreakComplete := true
global g_NotifyBackup        := true
global g_NotifyUpdates       := true
global g_AhkBridgeBusy       := false
global g_InfaNotifyGui       := ""
global g_NotifyAnchorX       := "right"
global g_NotifyAnchorY       := "bottom"
global g_NotifyMarginX       := 24
global g_NotifyMarginY       := 24
global g_ToastDurationMs     := 3000
global g_NotifyDurationMs    := 8000
global g_ExitAhkOnly         := false

Suite_LoadUserSettings() {
    global g_SettingsFile, g_ConfigFile, g_ObsidianVault, g_ObsidianRoot, g_ObsidianInbox, g_ObsidianJournal, g_ObsidianStudy, g_ObsidianSnips, g_Lang, g_Theme
    langPref := "auto"
    if FileExist(g_SettingsFile) {
        try {
            raw := FileRead(g_SettingsFile, "UTF-8")
            if RegExMatch(raw, '"language"\s*:\s*"([^"]+)"', &ml)
                langPref := StrLower(Trim(ml[1]))
            if RegExMatch(raw, '"theme"\s*:\s*"([^"]+)"', &mt)
                g_Theme := (StrLower(Trim(mt[1])) = "light") ? "light" : "dark"
            if RegExMatch(raw, '"obsidianVault"\s*:\s*"((?:\\.|[^"\\])*)"', &m1)
                g_ObsidianVault := StrReplace(m1[1], "\\", "\")
            if RegExMatch(raw, '"obsidianRoot"\s*:\s*"((?:\\.|[^"\\])*)"', &m2)
                g_ObsidianRoot := StrReplace(m2[1], "\\", "\")
            if RegExMatch(raw, '"obsidianInboxSub"\s*:\s*"((?:\\.|[^"\\])*)"', &m3)
                g_ObsidianInbox := StrReplace(m3[1], "\\", "\")
            if RegExMatch(raw, '"obsidianJournalSub"\s*:\s*"((?:\\.|[^"\\])*)"', &m4)
                g_ObsidianJournal := StrReplace(m4[1], "\\", "\")
            if RegExMatch(raw, '"obsidianStudySub"\s*:\s*"((?:\\.|[^"\\])*)"', &m5)
                g_ObsidianStudy := StrReplace(m5[1], "\\", "\")
            if RegExMatch(raw, '"obsidianSnippetsFile"\s*:\s*"((?:\\.|[^"\\])*)"', &m6)
                g_ObsidianSnips := StrReplace(m6[1], "\\", "\")
        }
    }
    if (langPref = "it" || langPref = "en")
        g_Lang := langPref
    else
        g_Lang := InStr("0410,0810", A_Language) ? "it" : "en"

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
Suite_ApplyTrayIcon() {
    for iconCandidate in [
        A_ScriptDir "\InfaHub-AHK.ico",
        A_ScriptDir "\webui\favicon.ico"
    ] {
        if FileExist(iconCandidate) {
            ; Freeze=1 keeps our custom icon even when hotkeys are suspended (never reverts to green AHK 'H'!)
            TraySetIcon(iconCandidate, , 1)
            break
        }
    }
    A_IconTip := A_IsSuspended
        ? L("InfaHub-AHK — ⏸️ Hotkeys Sospese", "InfaHub-AHK — ⏸️ Hotkeys Suspended")
        : "InfaHub-AHK (Ctrl+Win+Alt+A)"
}
Suite_ApplyTrayIcon()

Suite_SetSuspend(state := -1, showToast := false) {
    if (state = -1)
        Suspend(-1)
    else
        Suspend(state ? 1 : 0)
    Suite_ApplyTrayIcon()
    Suite_RebuildTrayMenu()
    try WebUi_PushAhkStatus(true)
    if showToast {
        Toast(A_IsSuspended
            ? L("⏸️ Hotkeys sospese (riattivabili da Tray o WebUI)", "⏸️ Hotkeys suspended (resume from Tray or WebUI)")
            : L("▶️ Hotkeys riattivate!", "▶️ Hotkeys resumed!"), 0, true)
    }
}

Suite_ExitAhkOnly() {
    global g_ExitAhkOnly
    g_ExitAhkOnly := true
    try WebUi_PushAhkStatus(false)
    ExitApp()
}

; --- Menu Personalizzato System Tray ---
Suite_RebuildTrayMenu() {
    A_TrayMenu.Delete()
    defItem := "InfaHub-AHK — " L("Comandi", "Commands") " (Ctrl+Win+Alt+A)"
    A_TrayMenu.Add(defItem, (*) => OneGui_ShowWeb())
    A_TrayMenu.Add("InfaHub-AHK " L("Classica (Nativa AHK)", "Classic (Native AHK)"), (*) => OneGui_ShowClassic())
    A_TrayMenu.Add()
    A_TrayMenu.Add("Workspace Manager (Ctrl+Win+W)", (*) => WorkspaceManager_Show())
    A_TrayMenu.Add("Media && Streaming Hub (Alt+Shift+M)", (*) => Media_ShowHub())
    A_TrayMenu.Add(L("Tasks && Produttività (Alt+Shift+P)", "Tasks && Productivity (Alt+Shift+P)"), (*) => Prod_ShowHub("tasks"))
    A_TrayMenu.Add("Watchlist (Win+Alt+Y)", (*) => Prod_ShowHub("watchlist"))
    A_TrayMenu.Add("Focus Timer && Tracker (Ctrl+Shift+T)", (*) => Focus_ShowHub())
    A_TrayMenu.Add(L("Dispositivi && Servizi (Alt+Shift+D)", "Devices && Services (Alt+Shift+D)"), (*) => Dev_ShowMonitorHub())
    A_TrayMenu.Add("Shell $PROFILE && SSH (Alt+Shift+S)", (*) => Dev_ShowShellHub())
    A_TrayMenu.Add(L("PC, Processi && Batteria (Alt+Shift+H)", "PC, Processes && Battery (Alt+Shift+H)"), (*) => System_ShowPcHub())
    A_TrayMenu.Add(L("Menu Manutenzione PC (Ctrl+Win+M)", "PC Maintenance Menu (Ctrl+Win+M)"), (*) => System_ShowMaintenanceMenu())
    A_TrayMenu.Add(L("Impostazioni, Config && Backup (Alt+Shift+C)", "Settings, Config && Backup (Alt+Shift+C)"), (*) => WebUi_OpenHub("settings", "", '{"app":"settings"}'))
    A_TrayMenu.Add()
    A_TrayMenu.Add(L("Ricarica InfaHub-AHK (Ctrl+Alt+R)", "Reload InfaHub-AHK (Ctrl+Alt+R)"), (*) => Reload())
    suspLbl := A_IsSuspended
        ? L("Riprendi Hotkeys (Sospese)", "Resume Hotkeys (Suspended)")
        : L("Sospendi Hotkeys", "Suspend Hotkeys")
    A_TrayMenu.Add(suspLbl, (*) => Suite_SetSuspend(-1, true))
    if A_IsSuspended
        A_TrayMenu.Check(suspLbl)
    A_TrayMenu.Add(L("Chiudi Tutto (Ctrl+Win+Alt+Q)", "Shutdown All (Ctrl+Win+Alt+Q)"), (*) => InfaHub_ShutdownAll())
    A_TrayMenu.Add(L("Esci (solo AHK)", "Exit (AHK only)"), (*) => Suite_ExitAhkOnly())
    A_TrayMenu.Default := defItem
}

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
        isHub := InStr(title, "InfaHub-AHK") || InStr(title, "AHK Command Hub") || InStr(title, "Productivity Hub") || InStr(title, "Media & Playlist Hub")
        if (!isHub && !InStr(proc, "autohotkey") && cls != "Shell_TrayWnd" && cls != "Shell_SecondaryTrayWnd" && cls != "Progman" && cls != "WorkerW")
            g_LastExternalHwnd := hwnd
    }
}

; --- Chiusura pulita OnExit (spegne server WebUI Node e ripristina risparmio energetico) ---
Suite_OnExit(ExitReason, ExitCode) {
    global g_ExitAhkOnly
    ; Su Reload o Exit (AHK only) lasciamo il server WebUI vivo così puoi riavviare AHK dalla navbar!
    if (ExitReason != "Reload" && !g_ExitAhkOnly) {
        try WebUi_Http("POST", "/api/shutdown", "", 400)
    } else if (g_ExitAhkOnly) {
        try WebUi_PushAhkStatus(false)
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
        if (res.Ok && InStr(res.Text, '"created":true')) {
            bkpBody := InStr(res.Text, '"driveSynced":true') ? L("Backup automatico e sincronizzazione Cloud completati!", "Auto-backup and Cloud sync completed!") : L("Backup automatico locale completato!", "Local auto-backup completed!")
            InfaGui_Notify(L("💾 Backup Completato", "💾 Backup Complete"), bkpBody, "settings", 7000, "backup")
        }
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
            Toast(L("🔄 Modifica rilevata, ricarico InfaHub-AHK...", "🔄 Change detected, reloading InfaHub-AHK..."), 800)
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

InfaGui_InitDarkMenus()
Suite_RebuildTrayMenu()
InitAutoReloadWatcher()
InitHotkeyUsageTracker()
WebUi_StartAhkBridge()
Toast(L("✅ InfaHub-AHK attivo!", "✅ InfaHub-AHK is active!"), 1700)

; ==============================================================================
; MODULI INCLUSI (Ordinati per cartella e nome A-Z)
; ==============================================================================
#Include "core\Helpers.ahk"

#Include "core\WebUiBridge.ahk"
#Include "core\InfaHub.ahk"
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
