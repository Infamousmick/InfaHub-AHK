; ==============================================================================
; MODULO SISTEMA, MEDIA, ESPLORA FILE & BROWSER
; ==============================================================================

global g_CaffeineActive := false


System_ShowPcHub() {
    sse := '{"app":"pc"}'
    WebUi_OpenHub("pc", "", sse)
}

; GROUP: PC Maintenance
^#m::System_ShowMaintenanceMenu() ; PC Maintenance Menu (Task Manager, Temp Cleanup, Disk Cleanup, TRIM, Partitions, Energy Report)

; GROUP: PC Maintenance
^#p::Run("taskmgr.exe") ; Open Windows Task Manager (taskmgr.exe)

; GROUP: PC Maintenance
^#x::Run("cleanmgr.exe") ; Open Windows Disk Cleanup (cleanmgr.exe)

; GROUP: PC Maintenance
^#u::Run("dfrgui.exe") ; Open Optimize Drives / Defrag & SSD TRIM (dfrgui.exe)

; GROUP: PC Maintenance
^#d::Run("diskmgmt.msc") ; Open Disk Management & System Partitions (diskmgmt.msc)

; GROUP: PC Maintenance
^#e::System_RunEnergyReport() ; Generate Windows Energy Efficiency Report (energy-report.html on Desktop, UAC)

System_RunEnergyReport() {
    Toast(L("⚡ Avvio Energy Report (60s — accetta UAC)...`nSalvataggio su Desktop\energy-report.html", "⚡ Running Energy Report (60s — accept UAC)...`nSaving to Desktop\energy-report.html"), 4200)
    outFile := A_Desktop "\energy-report.html"
    psCmd := 'Start-Process -FilePath "powercfg.exe" -ArgumentList @("/energy", "/output", "' outFile '") -Verb RunAs -Wait'
    try {
        RunWait('powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "' psCmd '"', , "Hide")
        if FileExist(outFile) {
            Toast(L("✅ Energy Report creato! Apertura in corso...", "✅ Energy Report created! Opening..."), 2400)
            Run(outFile)
        } else {
            Toast(L("⚠️ Energy Report annullato o permessi UAC negati.", "⚠️ Energy Report cancelled or UAC denied."), 2800)
        }
    } catch as err {
        Toast("⚠️ " err.Message, 2800)
    }
}


System_CleanTempQuick() {
    Toast(L("🧹 Pulizia file temporanei (%TEMP%) in corso...", "🧹 Cleaning temporary files (%TEMP%)..."), 2500)
    freedBytes := 0
    deletedCount := 0
    Loop Files, A_Temp "\*", "FD" {
        try {
            sz := FileGetSize(A_LoopFileFullPath)
            if InStr(FileExist(A_LoopFileFullPath), "D")
                DirDelete(A_LoopFileFullPath, true)
            else
                FileDelete(A_LoopFileFullPath)
            freedBytes += sz
            deletedCount++
        }
    }
    mb := Round(freedBytes / 1048576, 1)
    Toast(L("✅ Pulizia completata: " deletedCount " elementi rimossi (~" mb " MB liberati)", "✅ Cleanup complete: " deletedCount " items removed (~" mb " MB freed)"), 3200)
}

System_ShowMaintenanceMenu() {
    MMenu := Menu()
    MMenu.Add(L("📈 Gestione Attività / Task Manager (Ctrl+Win+P)", "📈 Task Manager (Ctrl+Win+P)"), (*) => Run("taskmgr.exe"))
    MMenu.Add(L("📊 Monitoraggio Risorse (resmon)", "📊 Resource Monitor (resmon)"), (*) => Run("resmon.exe"))
    MMenu.Add(L("🔋 Apri PC, Processi & Batteria in InfaHub-AHK (Alt+Shift+H)", "🔋 Open PC, Processes & Battery in InfaHub-AHK (Alt+Shift+H)"), (*) => System_ShowPcHub())
    MMenu.Add()
    MMenu.Add(L("🧹 Pulizia rapida %TEMP% (1-click)", "🧹 Quick %TEMP% Cleanup (1-click)"), (*) => System_CleanTempQuick())
    MMenu.Add(L("🧼 Pulizia Disco di Windows — cleanmgr (Ctrl+Win+X)", "🧼 Windows Disk Cleanup — cleanmgr (Ctrl+Win+X)"), (*) => Run("cleanmgr.exe"))
    MMenu.Add(L("⚡ Ottimizza Unità Disco / TRIM — dfrgui (Ctrl+Win+U)", "⚡ Optimize Drives / TRIM — dfrgui (Ctrl+Win+U)"), (*) => Run("dfrgui.exe"))
    MMenu.Add(L("💽 Gestione Disco & Partizioni — diskmgmt.msc (Ctrl+Win+D)", "💽 Disk Management & Partitions — diskmgmt.msc (Ctrl+Win+D)"), (*) => Run("diskmgmt.msc"))
    MMenu.Add(L("💾 Impostazioni Archiviazione (Storage Sense)", "💾 Windows Storage Sense Settings"), (*) => Run("ms-settings:storagesense"))
    MMenu.Add()
    MMenu.Add(L("🗑️ Svuota Cestino", "🗑️ Empty Recycle Bin"), (*) => (RunWait('powershell -NoProfile -Command "Clear-RecycleBin -Force -ErrorAction SilentlyContinue"', , "Hide"), Toast(L("🗑️ Cestino svuotato!", "🗑️ Recycle Bin emptied!"), 2000)))
    MMenu.Add(L("⚡ Genera Energy Report (60s • UAC — Ctrl+Win+E)", "⚡ Generate Energy Report (60s • UAC — Ctrl+Win+E)"), (*) => System_RunEnergyReport())
    MMenu.Add(L("🧹 Svuota Cache DNS (ipconfig /flushdns)", "🧹 Flush DNS Cache (ipconfig /flushdns)"), (*) => (RunWait("ipconfig /flushdns", , "Hide"), Toast(L("🧹 Cache DNS svuotata!", "🧹 DNS cache flushed!"), 2000)))
    InfaMenu_Show(MMenu)
}



; GROUP: System
^F5:: ; Hard refresh browser tab (Chrome/Edge)
{
    Send("^+r")
}

; GROUP: System
^!d:: ; Toggle Do Not Disturb (Windows 11)
{
    Send("#n")
    Sleep(550)
    SendEvent("{Enter}")
    Sleep(250)
    Send("{Esc}")
    Toast(L("🌙 Trigger Non Disturbare inviato!", "🌙 Do Not Disturb toggled!"))
}

; GROUP: System
^!a:: ; Quick Audio Output Switcher (native Windows 11 flyout)
{
    Send("#^v")
}

; GROUP: System
^!m:: ; Toggle Global Microphone Mute
{
    micDevices := []
    Loop 40 {
        try devName := SoundGetName(, A_Index)
        catch
            break
        if RegExMatch(devName, "i)(micro|mic\b|input|line in|registrazione|cattura|hands-free)") {
            try {
                _ := SoundGetMute(, A_Index)
                micDevices.Push({ idx: A_Index, name: devName })
            }
        }
    }

    if (micDevices.Length = 0) {
        Toast(L("⚠️ Nessun dispositivo microfono rilevato!", "⚠️ No microphone device detected!"), 2200)
        return
    }

    currMute := SoundGetMute(, micDevices[1].idx)
    newMute := !currMute
    for m in micDevices {
        try SoundSetMute(newMute, , m.idx)
    }

    if newMute
        Toast(L("🎙️❌ MICROFONO DISATTIVATO (", "🎙️❌ MICROPHONE MUTED (") micDevices[1].name ")", 2200)
    else
        Toast(L("🎙️✅ MICROFONO ATTIVO (", "🎙️✅ MICROPHONE ACTIVE (") micDevices[1].name ")", 2200)
}

; GROUP: System
^#k:: ; Toggle "Caffeine" (prevents PC sleep & display off)
{
    global g_CaffeineActive
    g_CaffeineActive := !g_CaffeineActive
    if g_CaffeineActive {
        ; ES_CONTINUOUS (0x80000000) | ES_SYSTEM_REQUIRED (0x1) | ES_DISPLAY_REQUIRED (0x2)
        DllCall("kernel32\SetThreadExecutionState", "UInt", 0x80000003)
        A_IconTip := L("InfaHub-AHK  |  ☕ Caffeina ATTIVA", "InfaHub-AHK  |  ☕ Caffeine ON")
        Toast(L("☕ Caffeina ATTIVA: schermo e PC rimarranno svegli!", "☕ Caffeine ON: screen & PC will stay awake!"), 2400)
    } else {
        DllCall("kernel32\SetThreadExecutionState", "UInt", 0x80000000)
        A_IconTip := "InfaHub-AHK (Ctrl+Win+Alt+A)"
        Toast(L("😴 Caffeina DISATTIVATA: risparmio energetico ripristinato.", "😴 Caffeine OFF: normal power settings restored."), 2200)
    }
}



; GROUP: System
#!x:: ; Clean PC Shutdown (with confirmation)
{
    if (MsgBox(L("Spegnere il computer adesso?", "Shut down your PC now?"), L("Spegnimento PC", "PC Shutdown"), "YesNo Icon? T10") = "Yes")
        Shutdown(1)
}

; ==============================================================================
; ESPLORA FILE (Attivo solo in Esplora File)
; ==============================================================================

#HotIf WinActive("ahk_class CabinetWClass")

; GROUP: File Explorer
^e:: ; Open VS Code in current Explorer folder
{
    folderPath := GetActiveExplorerPath(false)
    if (folderPath != "") {
        OpenInVSCode(folderPath)
        Toast(L("🚀 VS Code aperto in:`n", "🚀 VS Code opened in:`n") folderPath)
    }
}

; GROUP: File Explorer
!t:: ; Open Windows Terminal in current Explorer folder
{
    folderPath := GetActiveExplorerPath(false)
    if (folderPath != "") {
        Run('wt.exe -d "' folderPath '"')
        Toast(L("💻 Terminale aperto in:`n", "💻 Terminal opened in:`n") folderPath)
    }
}

; GROUP: File Explorer
^h:: ; Show / Hide hidden files (.env, .git, .vscode)
{
    regKey := "HKCU\Software\Microsoft\Windows\CurrentVersion\Explorer\Advanced"
    curr := RegRead(regKey, "Hidden", 2)
    newVal := (curr = 1) ? 2 : 1
    RegWrite(newVal, "REG_DWORD", regKey, "Hidden")
    DllCall("shell32\SHChangeNotify", "UInt", 0x08000000, "UInt", 0x0000, "Ptr", 0, "Ptr", 0)
    Send("{F5}")
    Toast(newVal = 1 ? L("👁️ File nascosti VISIBILI", "👁️ Hidden files SHOWN") : L("🙈 File nascosti NASCOSTI", "🙈 Hidden files HIDDEN"), 1800)
}

; GROUP: File Explorer
^+c:: ; Copy clean forward-slash "/" path (without quotes)
{
    targetPath := GetActiveExplorerPath(true)
    if (targetPath = "")
        return
    cleanPath := StrReplace(targetPath, "\", "/")
    A_Clipboard := cleanPath
    Toast(L("📋 Percorso copiato:`n", "📋 Path copied:`n") cleanPath, 2000)
}

#HotIf

; ==============================================================================
; SALTO RAPIDO CARTELLE (Esplora File + Finestre Apri/Salva)
; ==============================================================================

#HotIf WinActive("ahk_class CabinetWClass") || WinActive("ahk_class #32770")

; GROUP: File Explorer
^+g:: ; Quick Jump to Favorite Folders (Explorer & Open/Save dialogs)
{
    targetHwnd := WinExist("A")
    winCls := WinGetClass("ahk_id " targetHwnd)
    Sys_EnsureQuickFoldersIni()

    QFMenu := Menu()
    rawSec := IniRead(g_QuickFoldersIni, "Folders", , "")
    count := 0

    Loop Parse, rawSec, "`n", "`r" {
        line := Trim(A_LoopField)
        eq := InStr(line, "=")
        if (eq <= 1)
            continue
        lbl := Trim(SubStr(line, 1, eq - 1))
        path := Trim(SubStr(line, eq + 1))
        if (lbl != "" && path != "") {
            QFMenu.Add("📁 " lbl, Sys_MakeJumpFolderFn(targetHwnd, winCls, path))
            count++
        }
    }

    if (count > 0)
        QFMenu.Add()
    QFMenu.Add(L("⚙️ Modifica Cartelle Preferite (QuickFolders.ini)", "⚙️ Edit Favorite Folders (QuickFolders.ini)"), (*) => OpenInVSCode(g_QuickFoldersIni))
    InfaMenu_Show(QFMenu)
}

#HotIf

Sys_EnsureQuickFoldersIni() {
    global g_QuickFoldersIni, g_ObsidianRoot
    if FileExist(g_QuickFoldersIni)
        return

    userProfile := EnvGet("USERPROFILE")
    defaults := [
        ["InfaHub-AHK", A_ScriptDir],
        ["Obsidian", g_ObsidianRoot],
        ["Desktop", A_Desktop],
        ["Download", userProfile "\Downloads"],
        ["Documenti", A_MyDocuments]
    ]

    ; Aggiunge automaticamente eventuali cartelle dev/screenshot se presenti
    optionalDirs := [
        ["GitHub", [A_MyDocuments "\github", userProfile "\github", userProfile "\Documents\GitHub"]],
        ["Android Studio", [userProfile "\AndroidStudioProjects", A_MyDocuments "\AndroidStudio"]],
        ["Screenshot", [userProfile "\Pictures\Screenshots", A_Desktop "\Android_Screenshots"]]
    ]
    for opt in optionalDirs {
        for cand in opt[2] {
            if DirExist(cand) {
                defaults.Push([opt[1], cand])
                break
            }
        }
    }

    for pair in defaults
        IniWrite(pair[2], g_QuickFoldersIni, "Folders", pair[1])
}

Sys_MakeJumpFolderFn(hwnd, winCls, folderPath) {
    return (*) => Sys_JumpToFolder(hwnd, winCls, folderPath)
}

Sys_JumpToFolder(hwnd, winCls, folderPath) {
    if !DirExist(folderPath) {
        Toast(L("⚠️ Cartella non trovata:`n", "⚠️ Folder not found:`n") folderPath, 2500)
        return
    }

    if (winCls = "CabinetWClass") {
        try {
            for window in ComObject("Shell.Application").Windows {
                if (window.hwnd == hwnd) {
                    window.Navigate(folderPath)
                    Toast("📂 " folderPath, 1400)
                    return
                }
            }
        }
    }

    ; Fallback per finestre Apri/Salva (#32770) o Explorer se COM non aggancia
    try WinActivate("ahk_id " hwnd)
    Sleep(80)
    Send("!d")
    Sleep(90)
    PasteTextClean(folderPath)
    Sleep(60)
    Send("{Enter}")
    Toast("📂 " folderPath, 1400)
}

; ==============================================================================
; GOOGLE CHROME + OBS (Attivo solo in Chrome mentre OBS è aperto)
; ==============================================================================

#HotIf WinActive("ahk_exe chrome.exe") and (ProcessExist("obs64.exe") or ProcessExist("obs32.exe"))

; GROUP: Google Chrome
^+p:: return ; Block Print dialog during OBS recording

#HotIf

; ==============================================================================
; APP TOGGLE (Apri / Chiudi App & Tailscale)
; ==============================================================================

; GROUP: App Toggle
^#t:: ToggleTailscale() ; Connect/Open or Disconnect/Close Tailscale VPN

; GROUP: App Toggle
#!l:: ShowAppToggleMenu() ; App Launch & Kill Menu with live running status

; Helper riutilizzabile: apre l'app se chiusa, la chiude (anche dalla tray) se aperta
ToggleApp(exeName, launchTarget, displayName := "", killBackground := true) {
    name := (displayName != "") ? displayName : exeName
    if ProcessExist(exeName) {
        ; 1. Prova prima la chiusura pulita di tutte le finestre dell'app
        for hwnd in WinGetList("ahk_exe " exeName) {
            try WinClose("ahk_id " hwnd)
        }
        Sleep(400)
        ; 2. Se l'app resta nella tray o ha più processi (es. Discord, OBS, Spotify), termina
        if (killBackground && ProcessExist(exeName)) {
            RunWait('taskkill /F /IM "' exeName '"', , "Hide")
        }
        Toast("🔴 " name L(" chiuso", " closed"), 1800)
    } else {
        try {
            Run(launchTarget)
            Toast(L("🟢 Avvio ", "🟢 Launching ") name "...", 1800)
        } catch as err {
            MsgBox(L("Impossibile avviare ", "Could not launch ") name ":`n" err.Message, "App Toggle", "IconX")
        }
    }
}

; Toggle dedicato per Tailscale (gestisce sia il tunnel VPN che l'app nella tray)
ToggleTailscale() {
    tsDir := "C:\Program Files\Tailscale"
    tsGui := tsDir "\tailscale-ipn.exe"
    tsCli := FileExist(tsDir "\tailscale.exe") ? '"' tsDir '\tailscale.exe"' : "tailscale"

    isGuiRunning := ProcessExist("tailscale-ipn.exe") != 0
    statusRes := RunCmdCapture(tsCli " status")
    isConnected := (statusRes.ExitCode = 0 && !InStr(statusRes.Output, "Tailscale is stopped"))

    if (isGuiRunning || isConnected) {
        Toast(L("⏳ Disconnetto e chiudo Tailscale...", "⏳ Disconnecting and closing Tailscale..."), 4000)
        RunCmdCapture(tsCli " down")
        if ProcessExist("tailscale-ipn.exe")
            RunWait("taskkill /F /IM tailscale-ipn.exe", , "Hide")
        Toast(L("🔴 Tailscale disconnesso e chiuso!", "🔴 Tailscale disconnected & closed!"), 2200)
    } else {
        Toast(L("⏳ Avvio e connetto Tailscale...", "⏳ Starting and connecting Tailscale..."), 4000)
        if FileExist(tsGui)
            Run('"' tsGui '"')
        Sleep(800)
        upRes := RunCmdCapture(tsCli " up")
        if (upRes.ExitCode = 0)
            Toast(L("🟢 Tailscale avviato e connesso!", "🟢 Tailscale started & connected!"), 2200)
        else
            Toast(L("🟡 Tailscale avviato (verifica stato nella tray)", "🟡 Tailscale started (check tray status)"), 2500)
    }
}

; Menu rapido configurabile: aggiungi o rimuovi app in questa lista
ShowAppToggleMenu() {
    apps := [{ name: "Tailscale (VPN + Tray)", exe: "tailscale-ipn.exe", path: "", custom: "tailscale" }, { name: "Obsidian", exe: "Obsidian.exe", path: "C:\Program Files\Obsidian\Obsidian.exe", custom: "" }, { name: "OBS Studio", exe: "obs64.exe", path: "C:\Program Files\obs-studio\bin\64bit\obs64.exe", custom: "" }, { name: "Spotify", exe: "Spotify.exe", path: EnvGet("APPDATA") "\Spotify\Spotify.exe", custom: "" }, { name: "Discord", exe: "Discord.exe", path: EnvGet("LOCALAPPDATA") "\Discord\Update.exe --processStart Discord.exe", custom: "" }
    ]

    AppMenu := Menu()
    for app in apps {
        isOn := ProcessExist(app.exe) != 0
        icon := isOn ? "🟢" : "⚪"
        action := isOn ? L(" [Chiudi]", " [Close]") : L(" [Apri]", " [Open]")
        if (app.custom = "tailscale") {
            AppMenu.Add(icon " " app.name action, (*) => ToggleTailscale())
        } else {
            AppMenu.Add(icon " " app.name action, MakeToggleAppFn(app.exe, app.path, app.name))
        }
    }
    InfaMenu_Show(AppMenu)
}

MakeToggleAppFn(exe, path, name) {
    return (*) => ToggleApp(exe, path, name)
}