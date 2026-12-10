; ==============================================================================
; MODULO SISTEMA, MEDIA, ESPLORA FILE & BROWSER
; ==============================================================================

global g_CaffeineActive := false

; GROUP: Sistema
!+c::WebUi_OpenHub("settings", "", '{"app":"settings"}') ; Apri Settings & Config dell'AHK Command Hub
!+h::System_ShowPcHub() ; Apri AHK Command Hub -> PC & Battery Health (Battery Report, SleepStudy, Calibrazione)

System_ShowPcHub() {
    sse := '{"app":"pc"}'
    WebUi_OpenHub("pc", "", sse)
}


; GROUP: Sistema
^F5:: ; Hard refresh (Chrome/Edge)
{
    Send("^+r")
}

; GROUP: Sistema
^!d:: ; Toggle Non Disturbare (Windows 11)
{
    Send("#n")
    Sleep(550)
    SendEvent("{Enter}")
    Sleep(250)
    Send("{Esc}")
    Toast("🌙 Trigger Non Disturbare inviato!")
}

; GROUP: Sistema
^!a:: ; Switch rapido dispositivo Audio (menu nativo Windows 11)
{
    Send("#^v")
}

; GROUP: Sistema
^!m:: ; Mute / Unmute Microfono Globale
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
        Toast("⚠️ Nessun dispositivo microfono rilevato!", 2200)
        return
    }

    currMute := SoundGetMute(, micDevices[1].idx)
    newMute := !currMute
    for m in micDevices {
        try SoundSetMute(newMute, , m.idx)
    }

    if newMute
        Toast("🎙️❌ MICROFONO DISATTIVATO (" micDevices[1].name ")", 2200)
    else
        Toast("🎙️✅ MICROFONO ATTIVO (" micDevices[1].name ")", 2200)
}

; GROUP: Sistema
^#k:: ; Toggle "Caffeina" (impedisce sospensione PC e spegnimento schermo)
{
    global g_CaffeineActive
    g_CaffeineActive := !g_CaffeineActive
    if g_CaffeineActive {
        ; ES_CONTINUOUS (0x80000000) | ES_SYSTEM_REQUIRED (0x1) | ES_DISPLAY_REQUIRED (0x2)
        DllCall("kernel32\SetThreadExecutionState", "UInt", 0x80000003)
        A_IconTip := "AHK v2 Suite  |  ☕ Caffeina ATTIVA"
        Toast("☕ Caffeina ATTIVA: schermo e PC rimarranno svegli!", 2400)
    } else {
        DllCall("kernel32\SetThreadExecutionState", "UInt", 0x80000000)
        A_IconTip := "AHK v2 Suite (Ctrl+Win+Alt+A)"
        Toast("😴 Caffeina DISATTIVATA: risparmio energetico ripristinato.", 2200)
    }
}

; GROUP: Sistema
^!r:: ; Ricarica l'intera suite AHK v2
{
    Toast("🔄 Ricarico AHK v2 Suite...", 700)
    Sleep(350)
    Reload()
}

; GROUP: Sistema
^#!Esc:: ; Chiudi definitivamente la suite AHK v2
{
    if (MsgBox("Vuoi chiudere AHK v2 Suite?", "Conferma chiusura", "YesNo Icon?") = "Yes")
        ExitApp()
}

; GROUP: Sistema
#!x:: ; Spegnimento pulito del PC (con conferma rapida)
{
    if (MsgBox("Spegnere il computer adesso?", "Spegnimento PC", "YesNo Icon? T10") = "Yes")
        Shutdown(1)
}

; ==============================================================================
; ESPLORA FILE (Attivo solo in Esplora File)
; ==============================================================================

#HotIf WinActive("ahk_class CabinetWClass")

; GROUP: Esplora File
^e:: ; Apri VS Code nella cartella corrente
{
    folderPath := GetActiveExplorerPath(false)
    if (folderPath != "") {
        OpenInVSCode(folderPath)
        Toast("🚀 VS Code aperto in:`n" folderPath)
    }
}

; GROUP: Esplora File
!t:: ; Apri Windows Terminal nella cartella corrente
{
    folderPath := GetActiveExplorerPath(false)
    if (folderPath != "") {
        Run('wt.exe -d "' folderPath '"')
        Toast("💻 Terminale aperto in:`n" folderPath)
    }
}

; GROUP: Esplora File
^h:: ; Mostra / Nascondi file nascosti (.env, .git, .vscode)
{
    regKey := "HKCU\Software\Microsoft\Windows\CurrentVersion\Explorer\Advanced"
    curr := RegRead(regKey, "Hidden", 2)
    newVal := (curr = 1) ? 2 : 1
    RegWrite(newVal, "REG_DWORD", regKey, "Hidden")
    DllCall("shell32\SHChangeNotify", "UInt", 0x08000000, "UInt", 0x0000, "Ptr", 0, "Ptr", 0)
    Send("{F5}")
    Toast(newVal = 1 ? "👁️ File nascosti VISIBILI" : "🙈 File nascosti NASCOSTI", 1800)
}

; GROUP: Esplora File
^+c:: ; Copia percorso pulito con slash "/" (senza virgolette)
{
    targetPath := GetActiveExplorerPath(true)
    if (targetPath = "")
        return
    cleanPath := StrReplace(targetPath, "\", "/")
    A_Clipboard := cleanPath
    Toast("📋 Percorso copiato:`n" cleanPath, 2000)
}

#HotIf

; ==============================================================================
; SALTO RAPIDO CARTELLE (Esplora File + Finestre Apri/Salva)
; ==============================================================================

#HotIf WinActive("ahk_class CabinetWClass") || WinActive("ahk_class #32770")

; GROUP: Esplora File
^+g:: ; Salto rapido alle cartelle preferite (Esplora File e Apri/Salva)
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
    QFMenu.Add("⚙️ Modifica Cartelle Preferite (QuickFolders.ini)", (*) => OpenInVSCode(g_QuickFoldersIni))
    QFMenu.Show()
}

#HotIf

Sys_EnsureQuickFoldersIni() {
    global g_QuickFoldersIni, g_ObsidianRoot
    if FileExist(g_QuickFoldersIni)
        return

    userProfile := EnvGet("USERPROFILE")
    defaults := [
        ["AHK-Suite", A_ScriptDir],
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
        Toast("⚠️ Cartella non trovata:`n" folderPath, 2500)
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
^+p:: return ; Blocca il menu di stampa durante la registrazione OBS

#HotIf

; ==============================================================================
; APP TOGGLE (Apri / Chiudi App & Tailscale)
; ==============================================================================

; GROUP: App Toggle
^#t:: ToggleTailscale() ; Apri/Connetti o Disconnetti/Chiudi Tailscale

; GROUP: App Toggle
#!l:: ShowAppToggleMenu() ; Menu Apri/Chiudi App con stato live (🟢/⚪)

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
        Toast("🔴 " name " chiuso", 1800)
    } else {
        try {
            Run(launchTarget)
            Toast("🟢 Avvio " name "...", 1800)
        } catch as err {
            MsgBox("Impossibile avviare " name ":`n" err.Message, "App Toggle", "IconX")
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
        Toast("⏳ Disconnetto e chiudo Tailscale...", 4000)
        RunCmdCapture(tsCli " down")
        if ProcessExist("tailscale-ipn.exe")
            RunWait("taskkill /F /IM tailscale-ipn.exe", , "Hide")
        Toast("🔴 Tailscale disconnesso e chiuso!", 2200)
    } else {
        Toast("⏳ Avvio e connetto Tailscale...", 4000)
        if FileExist(tsGui)
            Run('"' tsGui '"')
        Sleep(800)
        upRes := RunCmdCapture(tsCli " up")
        if (upRes.ExitCode = 0)
            Toast("🟢 Tailscale avviato e connesso!", 2200)
        else
            Toast("🟡 Tailscale avviato (verifica stato nella tray)", 2500)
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
        action := isOn ? " [Chiudi]" : " [Apri]"
        if (app.custom = "tailscale") {
            AppMenu.Add(icon " " app.name action, (*) => ToggleTailscale())
        } else {
            AppMenu.Add(icon " " app.name action, MakeToggleAppFn(app.exe, app.path, app.name))
        }
    }
    AppMenu.Show()
}

MakeToggleAppFn(exe, path, name) {
    return (*) => ToggleApp(exe, path, name)
}