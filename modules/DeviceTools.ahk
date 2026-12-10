; ==============================================================================
; MODULO DEVICE TOOLS (ADB USB/Wi-Fi, Multi-Device Android, Power, scrcpy & Shizuku)
; Legge dinamicamente i dispositivi Android configurati in config\services.json
; ==============================================================================

DevTools_LoadAndroidDevices() {
    global g_ConfigDir
    devs := []
    srvFile := g_ConfigDir "\services.json"
    if !FileExist(srvFile)
        return devs

    raw := ""
    try raw := FileRead(srvFile, "UTF-8")
    if (raw = "")
        return devs

    ; 1) Schema v4.0: array "devices": [ { ... "type":"android" ... } ]
    if RegExMatch(raw, 's)"devices"\s*:\s*\[(.*?)\]\s*,', &dm) {
        block := dm[1]
        pos := 1
        while RegExMatch(block, 's)\{([^{}]*)\}', &objM, pos) {
            pos := objM.Pos + objM.Len
            chunk := objM[1]
            if (DevTools_JsonField(chunk, "type") != "android")
                continue
            lanIp := DevTools_JsonField(chunk, "lanIp")
            vpnIp := DevTools_JsonField(chunk, "vpnIp")
            if (vpnIp = "")
                vpnIp := DevTools_JsonField(chunk, "tailscaleIp")
            if (lanIp = "" && vpnIp = "")
                continue
            name := DevTools_JsonField(chunk, "name")
            port := DevTools_JsonNum(chunk, "adbPort", "5555")
            devs.Push({ name: (name != "" ? name : "Android Device"), lanIp: lanIp, vpnIp: vpnIp, adbPort: port })
        }
        return devs
    }

    ; 2) Migrazione trasparente legacy v3.x: oggetto "s10"
    if RegExMatch(raw, 's)"s10"\s*:\s*\{([^{}]*)\}', &sm) {
        chunk := sm[1]
        lanIp := DevTools_JsonField(chunk, "lanIp")
        vpnIp := DevTools_JsonField(chunk, "tailscaleIp")
        if (lanIp != "" || vpnIp != "") {
            name := DevTools_JsonField(chunk, "name")
            port := DevTools_JsonNum(chunk, "adbPort", "5555")
            devs.Push({ name: (name != "" ? name : "Android Device"), lanIp: lanIp, vpnIp: vpnIp, adbPort: port })
        }
    }
    return devs
}

DevTools_JsonField(chunk, key) {
    if RegExMatch(chunk, '"' key '"\s*:\s*"((?:\\.|[^"\\])*)"', &m)
        return StrReplace(StrReplace(m[1], '\"', '"'), "\\", "\")
    return ""
}

DevTools_JsonNum(chunk, key, fallback := "5555") {
    if RegExMatch(chunk, '"' key '"\s*:\s*(\d+)', &m)
        return m[1]
    return fallback
}

; GROUP: Device Tools
#!s:: ; Avvia Shizuku via ADB USB (libshizuku.so senza attivare ADB Wi-Fi)
{
    serial := DevTools_GetTargetSerial()
    if (serial = "")
        return

    if (InStr(serial, ":") || InStr(serial, "_adb-tls")) {
        ans := MsgBox(
            "Il dispositivo selezionato (" serial ") sembra connesso via ADB Wi-Fi.`nContinuare comunque? (No per annullare ed evitare wakelock Wi-Fi)",
            "Attenzione ADB Wi-Fi",
            "YesNo Icon!"
        )
        if (ans != "Yes")
            return
    }

    Toast("⏳ Avvio Shizuku su " serial "...", 6000)
    pathRes := RunCmdCapture("adb -s " serial " shell pm path moe.shizuku.privileged.api")
    if (pathRes.ExitCode != 0 || !InStr(pathRes.Output, "package:")) {
        MsgBox("Impossibile trovare Shizuku sul dispositivo:`n`n" (pathRes.Output != "" ? pathRes.Output : "Verifica che Shizuku sia installato."), "Shizuku ADB", "IconX")
        return
    }

    apkPath := ""
    Loop Parse, pathRes.Output, "`n", "`r" {
        line := Trim(A_LoopField)
        if (InStr(line, "package:") = 1) {
            apkPath := Trim(SubStr(line, 9))
            break
        }
    }

    lastSlash := InStr(apkPath, "/", , -1)
    if (lastSlash <= 1) {
        MsgBox("Percorso APK non valido:`n" apkPath, "Shizuku ADB", "IconX")
        return
    }

    libPath := SubStr(apkPath, 1, lastSlash - 1) "/lib/arm64/libshizuku.so"
    res := RunCmdCapture("adb -s " serial " shell " libPath)
    if (res.ExitCode = 0 && !InStr(res.Output, "not found") && !InStr(res.Output, "Permission denied") && !InStr(res.Output, "error:"))
        Toast("✅ Shizuku avviato su " serial "!", 2500)
    else
        MsgBox("Errore durante l'avvio di Shizuku:`n`nComando: adb -s " serial " shell " libPath "`n`nOutput:`n" (res.Output != "" ? res.Output : "Nessun output."), "Shizuku ADB", "IconX")
}

; GROUP: Device Tools
#!d:: ; Menu completo Device Tools (Power, scrcpy, ADB Wi-Fi & Dispositivi Configurati)
{
    savedDevs := DevTools_LoadAndroidDevices()

    ScrcpyMenu := Menu()
    ScrcpyMenu.Add("📱 Standard (Win+Alt+P)", (*) => DevTools_LaunchScrcpy("standard"))
    ScrcpyMenu.Add("🖥️ Schermo Spento + AlwaysOnTop + Stay Awake", (*) => DevTools_LaunchScrcpy("screenoff"))
    ScrcpyMenu.Add("📶 Ottimizzato Wi-Fi / VPN (720p • 4M • 60fps)", (*) => DevTools_LaunchScrcpy("wifi"))
    ScrcpyMenu.Add("🔇 Mirroring Senza Audio (--no-audio)", (*) => DevTools_LaunchScrcpy("noaudio"))
    ScrcpyMenu.Add("🔊 Solo Audio dal Telefono (--no-video)", (*) => DevTools_LaunchScrcpy("audioonly"))
    ScrcpyMenu.Add("🔴 Registra Schermo via scrcpy (MP4 su Desktop)", (*) => DevTools_LaunchScrcpy("record"))
    ScrcpyMenu.Add("🪟 Display Virtuale / Desktop Mode (--new-display)", (*) => DevTools_LaunchScrcpy("virtual"))
    if (savedDevs.Length > 0) {
        ScrcpyMenu.Add()
        for d in savedDevs {
            devCopy := d
            ScrcpyMenu.Add("⚡ " devCopy.name " (Auto + Screen Off)", DevTools_MakeScrcpyCb(devCopy))
        }
    }

    PowerMenu := Menu()
    PowerMenu.Add("🔄 Riavvia Dispositivo (adb reboot)", (*) => DevTools_PowerAction("reboot"))
    PowerMenu.Add("⏻ Spegni Dispositivo (reboot -p)", (*) => DevTools_PowerAction("shutdown"))
    PowerMenu.Add()
    PowerMenu.Add("🛠️ Riavvia in Recovery (adb reboot recovery)", (*) => DevTools_PowerAction("recovery"))
    PowerMenu.Add("⬇️ Riavvia in Download Mode (Odin)", (*) => DevTools_PowerAction("download"))
    PowerMenu.Add("⚡ Riavvia in Bootloader / Fastboot", (*) => DevTools_PowerAction("bootloader"))

    WifiMenu := Menu()
    if (savedDevs.Length > 0) {
        for d in savedDevs {
            devCopy := d
            WifiMenu.Add("⚡ Connetti " devCopy.name " (Auto LAN → VPN)", DevTools_MakeConnectCb(devCopy, "auto"))
            if (devCopy.lanIp != "")
                WifiMenu.Add("   🏠 " devCopy.name " LAN (" devCopy.lanIp ":" devCopy.adbPort ")", DevTools_MakeConnectCb(devCopy, "lan"))
            if (devCopy.vpnIp != "")
                WifiMenu.Add("   🌐 " devCopy.name " VPN (" devCopy.vpnIp ":" devCopy.adbPort ")", DevTools_MakeConnectCb(devCopy, "vpn"))
        }
        WifiMenu.Add()
    } else {
        WifiMenu.Add("➕ Configura dispositivi Android nell'Hub...", (*) => Dev_ShowMonitorHub())
        WifiMenu.Add()
    }
    WifiMenu.Add("📶 Finestra ADB Wi-Fi / Pairing (Win+Alt+A)", (*) => DevTools_WifiAdbGui())
    WifiMenu.Add("🔌 Abilita TCP/IP 5555 su dispositivo USB", (*) => DevTools_EnableTcpip5555())
    WifiMenu.Add("❌ Disconnetti tutti i dispositivi Wi-Fi", (*) => DevTools_DisconnectWifiAdb())

    AppCtrlMenu := Menu()
    AppCtrlMenu.Add("🎯 Copia Package & Activity in primo piano (Win+Alt+Q)", (*) => DevTools_CopyCurrentPackage())
    AppCtrlMenu.Add("🛑 Forza Arresto App in primo piano", (*) => DevTools_CurrentAppAction("stop"))
    AppCtrlMenu.Add("🔄 Riavvia App in primo piano", (*) => DevTools_CurrentAppAction("restart"))
    AppCtrlMenu.Add("⚙️ Apri Info App in primo piano", (*) => DevTools_CurrentAppAction("settings"))
    AppCtrlMenu.Add("📤 Estrai APK dell'App in primo piano su Desktop", (*) => DevTools_ExtractCurrentApk())
    AppCtrlMenu.Add()
    AppCtrlMenu.Add("💡 Sveglia / Blocca Schermo (Tasto Power)", (*) => DevTools_SendKeyEvent("26", "💡 Toggle Schermo"))
    AppCtrlMenu.Add("🔊 Volume +", (*) => DevTools_SendKeyEvent("24", "🔊 Volume +"))
    AppCtrlMenu.Add("🔉 Volume -", (*) => DevTools_SendKeyEvent("25", "🔉 Volume -"))
    AppCtrlMenu.Add("🏠 Tasto Home", (*) => DevTools_SendKeyEvent("3", "🏠 Home"))
    AppCtrlMenu.Add("◀️ Tasto Indietro", (*) => DevTools_SendKeyEvent("4", "◀️ Indietro"))

    DiagMenu := Menu()
    DiagMenu.Add("📸 Screenshot -> Appunti + Desktop (Win+Alt+B)", (*) => DevTools_TakeScreenshot())
    DiagMenu.Add("📦 Installa APK selezionato in Explorer (Win+Alt+K)", (*) => DevTools_InstallSelectedApk())
    DiagMenu.Add("📤 Quick Push file -> /sdcard/Download (Win+Alt+F)", (*) => DevTools_QuickPushFile())
    DiagMenu.Add("📥 Pull Ultimo Screenshot / File da Android -> Desktop", (*) => DevTools_PullFromDevice())
    DiagMenu.Add("⌨️ Digita testo dal PC sul Telefono (Win+Alt+T)", (*) => DevTools_InputTextOnDevice())
    DiagMenu.Add("🔗 Apri URL appunti sul Telefono (Win+Alt+U)", (*) => DevTools_OpenClipboardUrlOnDevice())
    DiagMenu.Add()
    DiagMenu.Add("💻 Apri ADB Shell interattiva (Windows Terminal)", (*) => DevTools_OpenAdbShell())
    DiagMenu.Add("⚡ Esegui Comando ADB Shell Rapido...", (*) => DevTools_QuickShellCommand())
    DiagMenu.Add("📋 Logcat Errori Live (Windows Terminal)", (*) => DevTools_OpenLogcat())
    DiagMenu.Add("📊 Info Sistema, IP & Storage Dispositivo", (*) => DevTools_ShowDeviceInfo())
    DiagMenu.Add("🔋 Info Batteria e Temperatura (dumpsys battery)", (*) => DevTools_ShowBatteryInfo())
    DiagMenu.Add("🔄 Riavvia Demone ADB (kill-server / start-server)", (*) => DevTools_RestartAdbServer())

    DevMenu := Menu()
    DevMenu.Add("⚡ Avvia Shizuku (Win+Alt+S)", (*) => (SendLevel(1), SendEvent("#!s"), SendLevel(0)))
    DevMenu.Add("📱 scrcpy (Mirroring & Controllo)", ScrcpyMenu)
    DevMenu.Add("⏻ Alimentazione & Riavvio (ADB)", PowerMenu)
    DevMenu.Add("📶 ADB Wi-Fi & Dispositivi Salvati", WifiMenu)
    DevMenu.Add("🛠️ App & Controllo Rapido", AppCtrlMenu)
    DevMenu.Add("📁 File, Shell & Diagnostica", DiagMenu)
    DevMenu.Add()
    DevMenu.Add("🖥️ Apri Monitor Dispositivi nell'Hub (Alt+Shift+D)", (*) => Dev_ShowMonitorHub())
    DevMenu.Show()
}

DevTools_MakeConnectCb(devObj, mode) => (*) => DevTools_ConnectSavedDevice(devObj, mode, true)
DevTools_MakeScrcpyCb(devObj) => (*) => DevTools_LaunchScrcpyOnSaved(devObj)

; GROUP: Device Tools
#!p::DevTools_LaunchScrcpy("standard") ; Avvia mirroring schermo Android con scrcpy (USB o Wi-Fi)

; GROUP: Device Tools
#!a::DevTools_WifiAdbGui() ; Connetti o associa dispositivo Android via ADB Wi-Fi

; GROUP: Device Tools
#!b::DevTools_TakeScreenshot() ; Cattura screenshot Android e copialo negli appunti Windows

; GROUP: Device Tools
#!k::DevTools_InstallSelectedApk() ; Installa su Android il file .apk selezionato in Esplora File

; GROUP: Device Tools
#!u::DevTools_OpenClipboardUrlOnDevice() ; Apri sul telefono l'URL presente negli appunti (o testo selezionato)

; GROUP: Device Tools
#!f::DevTools_QuickPushFile() ; Quick Push: invia il file selezionato in Explorer a /sdcard/Download/

; GROUP: Device Tools
#!t::DevTools_InputTextOnDevice() ; Digita testo dal PC direttamente nel campo attivo dello smartphone

; GROUP: Device Tools
#!q::DevTools_CopyCurrentPackage() ; Copia Package & Activity dell'app in primo piano su Android

; ==============================================================================
; FUNZIONI HELPER DI DEVICETOOLS (USB + ADB WI-FI + MULTI-DISPOSITIVO CONFIGURABILE)
; ==============================================================================

DevTools_FormatSerialTag(serial) {
    for d in DevTools_LoadAndroidDevices() {
        if (d.lanIp != "" && InStr(serial, d.lanIp))
            return "🏠 " d.name " (LAN)"
        if (d.vpnIp != "" && InStr(serial, d.vpnIp))
            return "🌐 " d.name " (VPN)"
    }
    if (InStr(serial, ":") || InStr(serial, "_adb-tls"))
        return "📶 Wi-Fi"
    return "🔌 USB"
}

DevTools_ConnectSavedDevice(devObj, mode := "auto", showToast := true) {
    if !IsObject(devObj)
        return ""
    port := (devObj.adbPort != "") ? devObj.adbPort : "5555"
    lanTarget := (devObj.lanIp != "") ? (devObj.lanIp ":" port) : ""
    vpnTarget := (devObj.vpnIp != "") ? (devObj.vpnIp ":" port) : ""

    TryConnect(target, label) {
        if (target = "")
            return ""
        if showToast
            Toast("⏳ Connessione ADB a " label " (" target ")...", 3500)
        res := RunCmdCapture('adb connect "' target '"')
        if (res.ExitCode = 0 && (InStr(res.Output, "connected to") || InStr(res.Output, "already connected"))) {
            if showToast
                Toast("✅ Connesso a " label " (" target ")!", 2200)
            return target
        }
        return ""
    }

    if (mode = "lan") {
        s := TryConnect(lanTarget, devObj.name " LAN")
        if (s = "" && showToast)
            Toast("❌ " devObj.name " LAN (" lanTarget ") non raggiungibile!", 2600)
        return s
    }
    if (mode = "vpn" || mode = "tailscale") {
        s := TryConnect(vpnTarget, devObj.name " VPN")
        if (s = "" && showToast)
            Toast("❌ " devObj.name " VPN (" vpnTarget ") non raggiungibile!", 2600)
        return s
    }

    s := TryConnect(lanTarget, devObj.name " LAN")
    if (s != "")
        return s
    s := TryConnect(vpnTarget, devObj.name " VPN")
    if (s != "")
        return s
    if showToast
        Toast("❌ " devObj.name " non raggiungibile via ADB!", 3000)
    return ""
}

DevTools_GetTargetSerial() {
    res := RunCmdCapture("adb devices")
    if (res.ExitCode != 0) {
        Toast("⚠️ 'adb' non trovato nel PATH di sistema!", 2800)
        return ""
    }

    savedDevs := DevTools_LoadAndroidDevices()
    devices := []
    Loop Parse, res.Output, "`n", "`r" {
        line := Trim(A_LoopField)
        if (line = "" || InStr(line, "List of devices") = 1)
            continue
        if RegExMatch(line, "^(\S+)\s+device\b", &m) {
            serial := m[1]
            modelRes := RunCmdCapture('adb -s "' serial '" shell getprop ro.product.model')
            model := (modelRes.ExitCode = 0 && modelRes.Output != "") ? Trim(modelRes.Output) : "Android"
            devices.Push({ serial: serial, model: model, tag: DevTools_FormatSerialTag(serial) })
        } else if RegExMatch(line, "^(\S+)\s+unauthorized\b", &m) {
            Toast("⚠️ Dispositivo " m[1] " non autorizzato! Accetta il popup RSA sul telefono.", 3500)
            return ""
        }
    }

    if (devices.Length = 0) {
        chosen := ""
        NoDevGui := Gui("+AlwaysOnTop -MinimizeBox", "Nessun dispositivo ADB connesso")
        NoDevGui.MarginX := 15, NoDevGui.MarginY := 14
        NoDevGui.SetFont("s9", "Segoe UI")
        NoDevGui.OnEvent("Escape", (*) => NoDevGui.Destroy())
        NoDevGui.Add("Text", "w340", "Nessun dispositivo USB o Wi-Fi rilevato.`nSeleziona un dispositivo salvato o connetti un IP manuale:")

        MakeQuickPick(devObj) => (*) => (NoDevGui.Destroy(), chosen := DevTools_ConnectSavedDevice(devObj, "auto", true))
        for d in savedDevs {
            devCopy := d
            btnD := NoDevGui.Add("Button", "xm y+8 w340 h30", "⚡ Connetti " devCopy.name " (Auto LAN → VPN)")
            btnD.OnEvent("Click", MakeQuickPick(devCopy))
        }

        BtnMan := NoDevGui.Add("Button", "xm y+8 w340 h30 Default", "📶 Connessione Manuale / Pairing ADB Wi-Fi...")
        BtnHub := NoDevGui.Add("Button", "xm y+6 w340 h28", "⚙️ Configura Dispositivi nell'Hub")
        BtnMan.OnEvent("Click", (*) => (NoDevGui.Destroy(), DevTools_WifiAdbGui()))
        BtnHub.OnEvent("Click", (*) => (NoDevGui.Destroy(), Dev_ShowMonitorHub()))
        NoDevGui.Show()
        WinWaitClose("ahk_id " NoDevGui.Hwnd)
        return chosen
    }

    if (devices.Length = 1)
        return devices[1].serial

    chosen := ""
    PickGui := Gui("+AlwaysOnTop -MinimizeBox", "Seleziona Dispositivo ADB")
    PickGui.MarginX := 14, PickGui.MarginY := 14
    PickGui.SetFont("s9", "Segoe UI")
    PickGui.OnEvent("Escape", (*) => PickGui.Destroy())
    PickGui.Add("Text", , "Trovati " devices.Length " dispositivi connessi (USB / Wi-Fi):")
    labels := []
    for d in devices
        labels.Push(d.tag "  •  " d.model "  [" d.serial "]")
    LB := PickGui.Add("ListBox", "w380 r" Min(6, devices.Length) " Choose1", labels)
    BtnOk := PickGui.Add("Button", "w380 h32 Default", "Usa Dispositivo Selezionato")
    ConfirmPick(*) {
        idx := LB.Value
        if (idx >= 1 && idx <= devices.Length)
            chosen := devices[idx].serial
        PickGui.Destroy()
    }
    LB.OnEvent("DoubleClick", ConfirmPick)
    BtnOk.OnEvent("Click", ConfirmPick)
    PickGui.Show()
    WinWaitClose("ahk_id " PickGui.Hwnd)
    return chosen
}

DevTools_PowerAction(action) {
    serial := DevTools_GetTargetSerial()
    if (serial = "")
        return
    modelRes := RunCmdCapture('adb -s "' serial '" shell getprop ro.product.model')
    model := (modelRes.ExitCode = 0 && modelRes.Output != "") ? Trim(modelRes.Output) : "Dispositivo"
    tag := DevTools_FormatSerialTag(serial)

    adbArgs := "", label := ""
    Switch action {
        Case "shutdown":   adbArgs := "shell reboot -p",    label := "SPEGNERE definitivamente"
        Case "reboot":     adbArgs := "reboot",             label := "RIAVVIARE normalmente"
        Case "recovery":   adbArgs := "reboot recovery",    label := "RIAVVIARE in RECOVERY"
        Case "download":   adbArgs := "reboot download",    label := "RIAVVIARE in DOWNLOAD MODE (Odin)"
        Case "bootloader": adbArgs := "reboot bootloader",  label := "RIAVVIARE in BOOTLOADER / FASTBOOT"
        Default: return
    }

    ans := MsgBox("Confermi di voler " label " il seguente dispositivo?`n`nDispositivo: " model " (" tag ")`nSeriale: " serial, "Conferma Alimentazione ADB", "YesNo Icon! Default2")
    if (ans != "Yes")
        return
    Toast("⏳ Invio comando '" adbArgs "' a " model "...", 3500)
    res := RunCmdCapture('adb -s "' serial '" ' adbArgs)
    if (res.ExitCode = 0)
        Toast("✅ Comando inviato: " label " su " model "!", 2800)
    else
        MsgBox("Errore durante il comando:`nadb -s " serial " " adbArgs "`n`n" res.Output, "Errore ADB Power", "IconX")
}

DevTools_LaunchScrcpy(preset := "standard", explicitSerial := "") {
    serial := (explicitSerial != "") ? explicitSerial : DevTools_GetTargetSerial()
    if (serial = "")
        return
    isWifi := InStr(serial, ":") || InStr(serial, "_adb-tls")
    flags := '--serial="' serial '" --window-title="scrcpy - ' serial '"'
    toastMsg := "📱 Avvio scrcpy (" preset ") su " serial "..."

    Switch preset {
        Case "screenoff":
            flags .= " --turn-screen-off --always-on-top --stay-awake"
            if isWifi
                flags .= " -b 6M --max-fps 60"
        Case "wifi":
            flags .= " -m 1280 -b 4M --max-fps 60 --stay-awake"
            toastMsg := "📶 Avvio scrcpy Wi-Fi (720p • 4M • 60fps) su " serial "..."
        Case "noaudio":   flags .= " --no-audio"
        Case "audioonly": flags .= " --no-video --no-control", toastMsg := "🔊 Avvio solo audio scrcpy da " serial "..."
        Case "record":
            recDir := A_Desktop "\Android_Recordings"
            if !DirExist(recDir)
                DirCreate(recDir)
            recFile := recDir "\scrcpy_" FormatTime(, "yyyyMMdd_HHmmss") ".mp4"
            flags .= ' --record="' recFile '"'
            toastMsg := "🔴 Registrazione scrcpy avviata!`nSalvataggio in Desktop\Android_Recordings"
        Case "virtual":   flags .= " --new-display=1920x1080/240", toastMsg := "🪟 Avvio Display Virtuale scrcpy su " serial "..."
        Default:
            if isWifi
                flags .= " -b 6M --max-fps 60"
    }

    try {
        Run("scrcpy.exe " flags, , "Hide")
        Toast(toastMsg, 2600)
    } catch {
        Toast("⚠️ 'scrcpy.exe' non trovato nel PATH!", 2800)
    }
}

DevTools_LaunchScrcpyOnSaved(devObj) {
    serial := DevTools_ConnectSavedDevice(devObj, "auto", true)
    if (serial != "")
        DevTools_LaunchScrcpy("screenoff", serial)
}

DevTools_WifiAdbGui() {
    savedDevs := DevTools_LoadAndroidDevices()
    WGui := Gui("+AlwaysOnTop -MinimizeBox", "ADB Wireless (Connect / Pair)")
    WGui.MarginX := 15, WGui.MarginY := 14
    WGui.SetFont("s9", "Segoe UI")
    WGui.OnEvent("Escape", (*) => WGui.Destroy())

    MakeWifiQuickCb(devObj) => (*) => (WGui.Destroy(), DevTools_ConnectSavedDevice(devObj, "auto", true))
    defaultTarget := ""
    if (savedDevs.Length > 0) {
        WGui.Add("Text", "xm", "Dispositivi Android configurati nell'Hub:")
        for d in savedDevs {
            devCopy := d
            if (defaultTarget = "" && devCopy.lanIp != "")
                defaultTarget := devCopy.lanIp ":" devCopy.adbPort
            BtnAuto := WGui.Add("Button", "xm y+6 w310 h28", "⚡ " devCopy.name " (Auto LAN → VPN)")
            BtnAuto.OnEvent("Click", MakeWifiQuickCb(devCopy))
        }
    }

    WGui.Add("Text", "xm y+12", "Connessione Manuale — IP:Porta (es. 192.168.1.50:5555):")
    EdtIpPort := WGui.Add("Edit", "xm y+4 w310", defaultTarget)
    WGui.Add("Text", "xm y+10", "Codice Pairing 6 cifre (solo Android 11+ primo abbinamento):")
    EdtPairCode := WGui.Add("Edit", "xm y+4 w150 Number")
    BtnConnect := WGui.Add("Button", "xm y+14 w150 h32 Default", "🔗 Connetti")
    BtnPair    := WGui.Add("Button", "x+10 yp w150 h32", "🔑 Abbina (Pair)")
    BtnTcpip   := WGui.Add("Button", "xm y+8 w150 h28", "🔌 TCP/IP 5555 (USB)")
    BtnDisc    := WGui.Add("Button", "x+10 yp w150 h28", "❌ Disconnetti Wi-Fi")

    DoConnect(*) {
        target := Trim(EdtIpPort.Value)
        if (target = "")
            return Toast("⚠️ Inserisci IP:Porta!", 1500)
        WGui.Destroy()
        res := RunCmdCapture('adb connect "' target '"')
        Toast(res.Output != "" ? res.Output : "Comando inviato", 3000)
    }
    DoPair(*) {
        target := Trim(EdtIpPort.Value), code := Trim(EdtPairCode.Value)
        if (target = "" || code = "")
            return Toast("⚠️ Inserisci IP:Porta di pairing e codice a 6 cifre!", 2000)
        WGui.Destroy()
        res := RunCmdCapture('adb pair "' target '" ' code)
        Toast(res.Output != "" ? res.Output : "Pairing inviato", 3000)
    }

    BtnConnect.OnEvent("Click", DoConnect)
    BtnPair.OnEvent("Click", DoPair)
    BtnTcpip.OnEvent("Click", (*) => (WGui.Destroy(), DevTools_EnableTcpip5555()))
    BtnDisc.OnEvent("Click", (*) => (WGui.Destroy(), DevTools_DisconnectWifiAdb()))
    WGui.Show()
    EdtIpPort.Focus()
}

DevTools_EnableTcpip5555() {
    serial := DevTools_GetTargetSerial()
    if (serial = "")
        return
    res := RunCmdCapture('adb -s "' serial '" tcpip 5555')
    Toast("🔌 " (res.Output != "" ? res.Output : "Porta 5555 aperta su " serial), 2600)
}

DevTools_DisconnectWifiAdb() {
    res := RunCmdCapture("adb disconnect")
    Toast("❌ " (res.Output != "" ? res.Output : "Disconnessi tutti i dispositivi Wi-Fi"), 2400)
}

; ==============================================================================
; ALTRE OPERAZIONI ADB UTILI (APP CONTROL, APK EXTRACT, PULL, INFO, SHELL)
; ==============================================================================

DevTools_GetForegroundPkgAct(serial, &outPkg, &outAct) {
    outPkg := "", outAct := ""
    res := RunCmdCapture('adb -s "' serial '" shell dumpsys window')
    Loop Parse, res.Output, "`n", "`r" {
        if RegExMatch(A_LoopField, "mCurrentFocus=Window\{[^}]*\s+([A-Za-z0-9_.]+)/([A-Za-z0-9_.$]+)\}", &m) {
            outPkg := m[1], outAct := m[2]
            return true
        }
        if (outPkg = "" && RegExMatch(A_LoopField, "mFocusedApp=.*?\s([A-Za-z0-9_.]+)/([A-Za-z0-9_.$]+)", &m)) {
            outPkg := m[1], outAct := m[2]
        }
    }
    if (outPkg = "") {
        res2 := RunCmdCapture('adb -s "' serial '" shell dumpsys activity activities')
        Loop Parse, res2.Output, "`n", "`r" {
            if RegExMatch(A_LoopField, "mResumedActivity:.*?\s([A-Za-z0-9_.]+)/([A-Za-z0-9_.$]+)", &m) {
                outPkg := m[1], outAct := m[2]
                return true
            }
        }
    }
    return (outPkg != "")
}

DevTools_CurrentAppAction(act) {
    serial := DevTools_GetTargetSerial()
    if (serial = "")
        return
    if !DevTools_GetForegroundPkgAct(serial, &pkg, &activity) {
        Toast("⚠️ Impossibile rilevare l'app in primo piano (schermo bloccato?)", 2400)
        return
    }

    Switch act {
        Case "stop":
            RunCmdCapture('adb -s "' serial '" shell am force-stop ' pkg)
            Toast("🛑 Forzato arresto di: " pkg, 2200)
        Case "restart":
            RunCmdCapture('adb -s "' serial '" shell am force-stop ' pkg)
            Sleep(250)
            RunCmdCapture('adb -s "' serial '" shell monkey -p ' pkg ' -c android.intent.category.LAUNCHER 1')
            Toast("🔄 Riavviata app: " pkg, 2200)
        Case "settings":
            RunCmdCapture('adb -s "' serial '" shell am start -a android.settings.APPLICATION_DETAILS_SETTINGS -d package:' pkg)
            Toast("⚙️ Aperte info app: " pkg, 2000)
    }
}

DevTools_ExtractCurrentApk() {
    serial := DevTools_GetTargetSerial()
    if (serial = "")
        return
    if !DevTools_GetForegroundPkgAct(serial, &pkg, &activity) {
        Toast("⚠️ Nessuna app in primo piano rilevata!", 2200)
        return
    }

    pathRes := RunCmdCapture('adb -s "' serial '" shell pm path ' pkg)
    apkRemote := ""
    Loop Parse, pathRes.Output, "`n", "`r" {
        line := Trim(A_LoopField)
        if (InStr(line, "package:") = 1) {
            apkRemote := Trim(SubStr(line, 9))
            break
        }
    }
    if (apkRemote = "") {
        Toast("⚠️ Impossibile trovare il percorso APK di " pkg, 2400)
        return
    }

    outDir := A_Desktop "\Android_APKs"
    if !DirExist(outDir)
        DirCreate(outDir)
    outFile := outDir "\" pkg ".apk"

    Toast("📤 Estraggo " pkg ".apk su Desktop...", 8000)
    res := RunCmdCapture('adb -s "' serial '" pull "' apkRemote '" "' outFile '"')
    if (res.ExitCode = 0 && FileExist(outFile))
        Toast("✅ Estratto: Desktop\Android_APKs\" pkg ".apk", 3000)
    else
        MsgBox("Estrazione APK fallita:`n`n" res.Output, "ADB Pull APK", "IconX")
}

DevTools_SendKeyEvent(code, toastLbl) {
    serial := DevTools_GetTargetSerial()
    if (serial = "")
        return
    res := RunCmdCapture('adb -s "' serial '" shell input keyevent ' code)
    if (res.ExitCode = 0)
        Toast(toastLbl " (" serial ")", 1400)
}

DevTools_PullFromDevice() {
    serial := DevTools_GetTargetSerial()
    if (serial = "")
        return

    ib := InputBox(
        "Inserisci il percorso sul telefono da scaricare su Desktop\Android_Pull`n(lascia vuoto per scaricare l'ULTIMO screenshot in /sdcard/DCIM/Screenshots):",
        "ADB Pull da Dispositivo (" serial ")",
        "w460 h140",
        ""
    )
    if (ib.Result = "Cancel")
        return

    remotePath := Trim(ib.Value)
    if (remotePath = "") {
        lsRes := RunCmdCapture('adb -s "' serial '" shell ls -t /sdcard/DCIM/Screenshots /sdcard/Pictures/Screenshots 2>/dev/null')
        ; Trova la cartella corretta e il file piu recente
        for dirCand in ["/sdcard/DCIM/Screenshots", "/sdcard/Pictures/Screenshots", "/sdcard/Download"] {
            r := RunCmdCapture('adb -s "' serial '" shell ls -1t ' dirCand)
            if (r.ExitCode = 0 && Trim(r.Output) != "" && !InStr(r.Output, "No such file")) {
                firstFile := Trim(StrSplit(r.Output, "`n", "`r")[1])
                if (firstFile != "") {
                    remotePath := dirCand "/" firstFile
                    break
                }
            }
        }
        if (remotePath = "") {
            Toast("⚠️ Nessun file recente trovato automaticamente!", 2400)
            return
        }
    }

    outDir := A_Desktop "\Android_Pull"
    if !DirExist(outDir)
        DirCreate(outDir)

    Toast("📥 Scarico " remotePath "...", 10000)
    res := RunCmdCapture('adb -s "' serial '" pull "' remotePath '" "' outDir '"')
    if (res.ExitCode = 0) {
        Toast("✅ Scaricato in Desktop\Android_Pull!", 2600)
        Run(outDir)
    } else {
        MsgBox("Download fallito:`n`n" res.Output, "ADB Pull", "IconX")
    }
}

DevTools_QuickShellCommand() {
    serial := DevTools_GetTargetSerial()
    if (serial = "")
        return

    ib := InputBox(
        "Inserisci il comando da eseguire via 'adb -s " serial " shell ...':`n(Es. ip addr show wlan0, df -h /data, pm list packages -3)",
        "ADB Shell Rapido",
        "w460 h135"
    )
    if (ib.Result = "Cancel" || Trim(ib.Value) = "")
        return

    Toast("⏳ Eseguo comando su " serial "...", 5000)
    res := RunCmdCapture('adb -s "' serial '" shell ' Trim(ib.Value))
    out := (res.Output != "") ? res.Output : "(Nessun output — ExitCode: " res.ExitCode ")"
    if (StrLen(out) > 1800)
        out := SubStr(out, 1, 1800) "`n... (troncato, copiato intero negli appunti)"
    A_Clipboard := res.Output
    MsgBox(out, "Output ADB Shell (" serial ")", "Iconi")
}

DevTools_ShowDeviceInfo() {
    serial := DevTools_GetTargetSerial()
    if (serial = "")
        return

    Toast("📊 Raccolgo info dispositivo...", 4000)
    model := Trim(RunCmdCapture('adb -s "' serial '" shell getprop ro.product.model').Output)
    ver   := Trim(RunCmdCapture('adb -s "' serial '" shell getprop ro.build.version.release').Output)
    sdk   := Trim(RunCmdCapture('adb -s "' serial '" shell getprop ro.build.version.sdk').Output)
    ipRes := RunCmdCapture('adb -s "' serial '" shell ip -4 addr show wlan0')
    wlanIp := "N/D"
    if RegExMatch(ipRes.Output, "inet\s+(\d+\.\d+\.\d+\.\d+)", &im)
        wlanIp := im[1]

    battRes := RunCmdCapture('adb -s "' serial '" shell dumpsys battery')
    battLvl := "?", battTemp := "?"
    if RegExMatch(battRes.Output, "level:\s*(\d+)", &bm)
        battLvl := bm[1] "%"
    if RegExMatch(battRes.Output, "temperature:\s*(\d+)", &tm)
        battTemp := Format("{:.1f} °C", Integer(tm[1]) / 10)

    dfRes := RunCmdCapture('adb -s "' serial '" shell df -h /data')
    diskLine := ""
    for l in StrSplit(dfRes.Output, "`n", "`r") {
        if InStr(l, "/data")
            diskLine := Trim(l)
    }

    infoTxt := "Modello: " model " (" DevTools_FormatSerialTag(serial) ")`n"
             . "Seriale ADB: " serial "`n"
             . "Android: " ver " (API " sdk ")`n"
             . "IP Wi-Fi (wlan0): " wlanIp "`n"
             . "Batteria: " battLvl "  •  Temp: " battTemp "`n`n"
             . "Storage /data:`n" (diskLine != "" ? diskLine : "N/D")

    MsgBox(infoTxt, "Info Dispositivo — " model, "Iconi")
}

DevTools_TakeScreenshot() {
    serial := DevTools_GetTargetSerial()
    if (serial = "")
        return

    outDir := A_Desktop "\Android_Screenshots"
    if !DirExist(outDir)
        DirCreate(outDir)

    fileName := "android_" FormatTime(, "yyyyMMdd_HHmmss") ".png"
    fullPath := outDir "\" fileName

    Toast("📸 Catturo screenshot...", 4000)
    cmd := 'adb -s "' serial '" exec-out screencap -p > "' fullPath '"'
    res := RunCmdCapture(cmd)

    if (res.ExitCode != 0 || !FileExist(fullPath) || FileGetSize(fullPath) < 100) {
        try FileDelete(fullPath)
        Toast("⚠️ Errore durante la cattura dello screenshot!", 2500)
        return
    }

    psCmd := 'powershell -NoProfile -Command "Add-Type -AssemblyName System.Windows.Forms,System.Drawing; [System.Windows.Forms.Clipboard]::SetImage([System.Drawing.Image]::FromFile(`'' fullPath '`'))"'
    RunWait(psCmd, , "Hide")
    Toast("✅ Screenshot salvato su Desktop e copiato negli appunti!", 2600)
}

DevTools_InstallSelectedApk() {
    apkPath := GetActiveExplorerPath(true)
    if (apkPath = "" || !RegExMatch(apkPath, "i)\.apk$")) {
        apkPath := FileSelect(3, , "Seleziona un file APK da installare", "Android Package (*.apk)")
        if (apkPath = "")
            return
    }

    serial := DevTools_GetTargetSerial()
    if (serial = "")
        return

    SplitPath(apkPath, &apkName)
    Toast("📦 Installazione di " apkName " in corso...", 15000)
    res := RunCmdCapture('adb -s "' serial '" install -r -d "' apkPath '"')

    if (res.ExitCode = 0 && InStr(res.Output, "Success")) {
        Toast("✅ " apkName " installato con successo!", 2800)
    } else {
        MsgBox("Installazione fallita:`n`n" res.Output, "Errore ADB Install", "IconX")
    }
}

DevTools_QuickPushFile() {
    targetPath := GetActiveExplorerPath(true)
    if (targetPath = "" || !FileExist(targetPath)) {
        targetPath := FileSelect(3, , "Seleziona il file da inviare a /sdcard/Download/")
        if (targetPath = "")
            return
    }

    serial := DevTools_GetTargetSerial()
    if (serial = "")
        return

    SplitPath(targetPath, &fileName)
    Toast("📤 Invio '" fileName "' in /sdcard/Download/...", 15000)
    res := RunCmdCapture('adb -s "' serial '" push "' targetPath '" "/sdcard/Download/"')

    if (res.ExitCode = 0) {
        Toast("✅ '" fileName "' inviato in /sdcard/Download/!", 2800)
    } else {
        MsgBox("Trasferimento fallito:`n`n" res.Output, "Errore ADB Push", "IconX")
    }
}

DevTools_InputTextOnDevice() {
    defaultVal := ""
    if (A_Clipboard != "" && StrLen(A_Clipboard) <= 180 && !InStr(A_Clipboard, "`n"))
        defaultVal := Trim(A_Clipboard)

    ib := InputBox("Inserisci il testo da digitare nel campo attivo dello smartphone:`n(Premi Invio per inviare)", "Digita su Android (ADB)", "w440 h130", defaultVal)
    if (ib.Result = "Cancel" || ib.Value = "")
        return

    serial := DevTools_GetTargetSerial()
    if (serial = "")
        return

    txt := ib.Value
    txt := StrReplace(txt, "\", "\\")
    txt := StrReplace(txt, '"', '\"')
    txt := StrReplace(txt, " ", "%s")
    for ch in ["&", "|", ";", "(", ")", "<", ">", "'", "$", "!", "?", "*", "~"]
        txt := StrReplace(txt, ch, "\" ch)

    res := RunCmdCapture('adb -s "' serial '" shell input text "' txt '"')
    if (res.ExitCode = 0)
        Toast("⌨️ Testo digitato su " serial "!", 1800)
    else
        Toast("⚠️ Errore input text: " res.Output, 2500)
}

DevTools_CopyCurrentPackage() {
    serial := DevTools_GetTargetSerial()
    if (serial = "")
        return

    if !DevTools_GetForegroundPkgAct(serial, &pkg, &act) {
        Toast("⚠️ Impossibile rilevare l'app in primo piano (schermo bloccato?)", 2500)
        return
    }

    A_Clipboard := pkg
    Toast("🎯 Package copiato: " pkg "`nActivity: " act, 3200)
}

DevTools_OpenClipboardUrlOnDevice() {
    url := Trim(A_Clipboard)
    if !RegExMatch(url, "i)^https?://") {
        if CopySelectedText(&sel) && RegExMatch(Trim(sel), "i)^https?://")
            url := Trim(sel)
        else {
            Toast("⚠️ Copia prima un link http/https negli appunti!", 2200)
            return
        }
    }

    serial := DevTools_GetTargetSerial()
    if (serial = "")
        return

    res := RunCmdCapture('adb -s "' serial '" shell am start -a android.intent.action.VIEW -d "' url '"')
    if (res.ExitCode = 0)
        Toast("🔗 Link aperto sul telefono!", 2000)
    else
        Toast("⚠️ Impossibile aprire il link: " res.Output, 2500)
}

DevTools_OpenAdbShell() {
    serial := DevTools_GetTargetSerial()
    if (serial = "")
        return
    Run('wt.exe adb -s "' serial '" shell')
}

DevTools_OpenLogcat() {
    serial := DevTools_GetTargetSerial()
    if (serial = "")
        return
    Run('wt.exe adb -s "' serial '" logcat *:E')
}

DevTools_ShowBatteryInfo() {
    serial := DevTools_GetTargetSerial()
    if (serial = "")
        return
    res := RunCmdCapture('adb -s "' serial '" shell dumpsys battery')
    if (res.ExitCode != 0) {
        Toast("⚠️ Errore lettura batteria", 2000)
        return
    }
    MsgBox(res.Output, "Batteria Dispositivo (" serial ")", "Iconi")
}

DevTools_RestartAdbServer() {
    Toast("🔄 Riavvio server ADB...", 3000)
    RunCmdCapture("adb kill-server")
    RunCmdCapture("adb start-server")
    Toast("✅ Server ADB riavviato!", 2000)
}
