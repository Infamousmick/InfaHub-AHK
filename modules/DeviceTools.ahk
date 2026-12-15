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
#!s:: ; Start Shizuku via ADB USB (libshizuku.so without enabling ADB Wi-Fi)
{
    serial := DevTools_GetTargetSerial()
    if (serial = "")
        return

    if (InStr(serial, ":") || InStr(serial, "_adb-tls")) {
        ans := MsgBox(
            L("Il dispositivo selezionato (" serial ") sembra connesso via ADB Wi-Fi.`nContinuare comunque? (No per annullare)",
              "The selected device (" serial ") appears connected via ADB Wi-Fi.`nContinue anyway? (No to cancel)"),
            L("Attenzione ADB Wi-Fi", "ADB Wi-Fi Warning"),
            "YesNo Icon!"
        )
        if (ans != "Yes")
            return
    }

    Toast(L("⏳ Avvio Shizuku su ", "⏳ Starting Shizuku on ") serial "...", 6000)
    pathRes := RunCmdCapture("adb -s " serial " shell pm path moe.shizuku.privileged.api")
    if (pathRes.ExitCode != 0 || !InStr(pathRes.Output, "package:")) {
        MsgBox(L("Impossibile trovare Shizuku sul dispositivo:`n`n", "Could not find Shizuku on device:`n`n") (pathRes.Output != "" ? pathRes.Output : L("Verifica che Shizuku sia installato.", "Verify Shizuku is installed.")), "Shizuku ADB", "IconX")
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
        MsgBox(L("Percorso APK non valido:`n", "Invalid APK path:`n") apkPath, "Shizuku ADB", "IconX")
        return
    }

    libPath := SubStr(apkPath, 1, lastSlash - 1) "/lib/arm64/libshizuku.so"
    res := RunCmdCapture("adb -s " serial " shell " libPath)
    if (res.ExitCode = 0 && !InStr(res.Output, "not found") && !InStr(res.Output, "Permission denied") && !InStr(res.Output, "error:"))
        Toast(L("✅ Shizuku avviato su ", "✅ Shizuku started on ") serial "!", 2500)
    else
        MsgBox(L("Errore durante l'avvio di Shizuku:`n`n", "Error starting Shizuku:`n`n") res.Output, "Shizuku ADB", "IconX")
}

; GROUP: Device Tools
#!d:: ; Full Android Device Tools Menu (Power, scrcpy, ADB Wi-Fi & Saved Devices)
{
    savedDevs := DevTools_LoadAndroidDevices()

    ScrcpyMenu := Menu()
    ScrcpyMenu.Add(L("📱 Standard (Win+Alt+P)", "📱 Standard (Win+Alt+P)"), (*) => DevTools_LaunchScrcpy("standard"))
    ScrcpyMenu.Add(L("🖥️ Schermo Spento + AlwaysOnTop + Stay Awake", "🖥️ Screen Off + AlwaysOnTop + Stay Awake"), (*) => DevTools_LaunchScrcpy("screenoff"))
    ScrcpyMenu.Add(L("📶 Ottimizzato Wi-Fi / VPN (720p • 4M • 60fps)", "📶 Wi-Fi / VPN Optimized (720p • 4M • 60fps)"), (*) => DevTools_LaunchScrcpy("wifi"))
    ScrcpyMenu.Add(L("🔇 Mirroring Senza Audio (--no-audio)", "🔇 Mirroring Without Audio (--no-audio)"), (*) => DevTools_LaunchScrcpy("noaudio"))
    ScrcpyMenu.Add(L("🔊 Solo Audio dal Telefono (--no-video)", "🔊 Audio Only from Phone (--no-video)"), (*) => DevTools_LaunchScrcpy("audioonly"))
    ScrcpyMenu.Add(L("🔴 Registra Schermo via scrcpy (MP4 su Desktop)", "🔴 Record Screen via scrcpy (MP4 on Desktop)"), (*) => DevTools_LaunchScrcpy("record"))
    ScrcpyMenu.Add(L("🪟 Display Virtuale / Desktop Mode (--new-display)", "🪟 Virtual Display / Desktop Mode (--new-display)"), (*) => DevTools_LaunchScrcpy("virtual"))
    if (savedDevs.Length > 0) {
        ScrcpyMenu.Add()
        for d in savedDevs {
            devCopy := d
            ScrcpyMenu.Add("⚡ " devCopy.name L(" (Auto + Schermo Spento)", " (Auto + Screen Off)"), DevTools_MakeScrcpyCb(devCopy))
        }
    }

    PowerMenu := Menu()
    PowerMenu.Add(L("🔄 Riavvia Dispositivo (adb reboot)", "🔄 Reboot Device (adb reboot)"), (*) => DevTools_PowerAction("reboot"))
    PowerMenu.Add(L("⏻ Spegni Dispositivo (reboot -p)", "⏻ Shutdown Device (reboot -p)"), (*) => DevTools_PowerAction("shutdown"))
    PowerMenu.Add()
    PowerMenu.Add(L("🛠️ Riavvia in Recovery (adb reboot recovery)", "🛠️ Reboot to Recovery (adb reboot recovery)"), (*) => DevTools_PowerAction("recovery"))
    PowerMenu.Add(L("⬇️ Riavvia in Download Mode (Odin)", "⬇️ Reboot to Download Mode (Odin)"), (*) => DevTools_PowerAction("download"))
    PowerMenu.Add(L("⚡ Riavvia in Bootloader / Fastboot", "⚡ Reboot to Bootloader / Fastboot"), (*) => DevTools_PowerAction("bootloader"))

    WifiMenu := Menu()
    if (savedDevs.Length > 0) {
        for d in savedDevs {
            devCopy := d
            WifiMenu.Add(L("⚡ Connetti ", "⚡ Connect ") devCopy.name " (Auto LAN → VPN)", DevTools_MakeConnectCb(devCopy, "auto"))
            if (devCopy.lanIp != "")
                WifiMenu.Add("   🏠 " devCopy.name " LAN (" devCopy.lanIp ":" devCopy.adbPort ")", DevTools_MakeConnectCb(devCopy, "lan"))
            if (devCopy.vpnIp != "")
                WifiMenu.Add("   🌐 " devCopy.name " VPN (" devCopy.vpnIp ":" devCopy.adbPort ")", DevTools_MakeConnectCb(devCopy, "vpn"))
        }
        WifiMenu.Add()
    } else {
        WifiMenu.Add(L("➕ Configura dispositivi Android in InfaHub-AHK...", "➕ Configure Android devices in InfaHub-AHK..."), (*) => Dev_ShowMonitorHub())
        WifiMenu.Add()
    }
    WifiMenu.Add(L("📶 Finestra ADB Wi-Fi / Pairing (Win+Alt+A)", "📶 ADB Wi-Fi / Pairing Window (Win+Alt+A)"), (*) => DevTools_WifiAdbGui())
    WifiMenu.Add(L("🔌 Abilita TCP/IP 5555 su dispositivo USB", "🔌 Enable TCP/IP 5555 on USB device"), (*) => DevTools_EnableTcpip5555())
    WifiMenu.Add(L("❌ Disconnetti tutti i dispositivi Wi-Fi", "❌ Disconnect all Wi-Fi devices"), (*) => DevTools_DisconnectWifiAdb())

    AppCtrlMenu := Menu()
    AppCtrlMenu.Add(L("🎯 Copia Package & Activity in primo piano (Win+Alt+Q)", "🎯 Copy Foreground Package & Activity (Win+Alt+Q)"), (*) => DevTools_CopyCurrentPackage())
    AppCtrlMenu.Add(L("🛑 Forza Arresto App in primo piano", "🛑 Force Stop Foreground App"), (*) => DevTools_CurrentAppAction("stop"))
    AppCtrlMenu.Add(L("🔄 Riavvia App in primo piano", "🔄 Restart Foreground App"), (*) => DevTools_CurrentAppAction("restart"))
    AppCtrlMenu.Add(L("⚙️ Apri Info App in primo piano", "⚙️ Open Foreground App Info"), (*) => DevTools_CurrentAppAction("settings"))
    AppCtrlMenu.Add(L("📤 Estrai APK dell'App in primo piano su Desktop", "📤 Extract Foreground App APK to Desktop"), (*) => DevTools_ExtractCurrentApk())
    AppCtrlMenu.Add()
    AppCtrlMenu.Add(L("💡 Sveglia / Blocca Schermo (Tasto Power)", "💡 Wake / Lock Screen (Power Key)"), (*) => DevTools_SendKeyEvent("26", L("💡 Toggle Schermo", "💡 Screen Toggle")))
    AppCtrlMenu.Add("🔊 Volume +", (*) => DevTools_SendKeyEvent("24", "🔊 Volume +"))
    AppCtrlMenu.Add("🔉 Volume -", (*) => DevTools_SendKeyEvent("25", "🔉 Volume -"))
    AppCtrlMenu.Add(L("🏠 Tasto Home", "🏠 Home Key"), (*) => DevTools_SendKeyEvent("3", "🏠 Home"))
    AppCtrlMenu.Add(L("◀️ Tasto Indietro", "◀️ Back Key"), (*) => DevTools_SendKeyEvent("4", L("◀️ Indietro", "◀️ Back")))

    DiagMenu := Menu()
    DiagMenu.Add(L("📸 Screenshot -> Appunti + Desktop (Win+Alt+B)", "📸 Screenshot -> Clipboard + Desktop (Win+Alt+B)"), (*) => DevTools_TakeScreenshot())
    DiagMenu.Add(L("📦 Installa APK selezionato in Explorer (Win+Alt+K)", "📦 Install Selected APK from Explorer (Win+Alt+K)"), (*) => DevTools_InstallSelectedApk())
    DiagMenu.Add(L("📤 Quick Push file -> /sdcard/Download (Win+Alt+F)", "📤 Quick Push File -> /sdcard/Download (Win+Alt+F)"), (*) => DevTools_QuickPushFile())
    DiagMenu.Add(L("📥 Pull Ultimo Screenshot / File da Android -> Desktop", "📥 Pull Latest Screenshot / File -> Desktop"), (*) => DevTools_PullFromDevice())
    DiagMenu.Add(L("⌨️ Digita testo dal PC sul Telefono (Win+Alt+T)", "⌨️ Type Text from PC onto Phone (Win+Alt+T)"), (*) => DevTools_InputTextOnDevice())
    DiagMenu.Add(L("🔗 Apri URL appunti sul Telefono (Win+Alt+U)", "🔗 Open Clipboard URL on Phone (Win+Alt+U)"), (*) => DevTools_OpenClipboardUrlOnDevice())
    DiagMenu.Add()
    DiagMenu.Add(L("💻 Apri ADB Shell interattiva (Windows Terminal)", "💻 Open Interactive ADB Shell (Windows Terminal)"), (*) => DevTools_OpenAdbShell())
    DiagMenu.Add(L("⚡ Esegui Comando ADB Shell Rapido...", "⚡ Run Quick ADB Shell Command..."), (*) => DevTools_QuickShellCommand())
    DiagMenu.Add(L("📋 Logcat Errori Live (Windows Terminal)", "📋 Live Error Logcat (Windows Terminal)"), (*) => DevTools_OpenLogcat())
    DiagMenu.Add(L("📊 Info Sistema, IP & Storage Dispositivo", "📊 Device System Info, IP & Storage"), (*) => DevTools_ShowDeviceInfo())
    DiagMenu.Add(L("🔋 Info Batteria e Temperatura (dumpsys battery)", "🔋 Battery & Temperature Info (dumpsys battery)"), (*) => DevTools_ShowBatteryInfo())
    DiagMenu.Add(L("🔄 Riavvia Demone ADB (kill-server / start-server)", "🔄 Restart ADB Daemon (kill-server / start-server)"), (*) => DevTools_RestartAdbServer())

    DevMenu := Menu()
    DevMenu.Add(L("⚡ Avvia Shizuku (Win+Alt+S)", "⚡ Start Shizuku (Win+Alt+S)"), (*) => (SendLevel(1), SendEvent("#!s"), SendLevel(0)))
    DevMenu.Add(L("📱 scrcpy (Mirroring & Controllo)", "📱 scrcpy (Mirroring & Control)"), ScrcpyMenu)
    DevMenu.Add(L("⏻ Alimentazione & Riavvio (ADB)", "⏻ Power & Reboot (ADB)"), PowerMenu)
    DevMenu.Add(L("📶 ADB Wi-Fi & Dispositivi Salvati", "📶 ADB Wi-Fi & Saved Devices"), WifiMenu)
    DevMenu.Add(L("🛠️ App & Controllo Rapido", "🛠️ Apps & Quick Controls"), AppCtrlMenu)
    DevMenu.Add(L("📁 File, Shell & Diagnostica", "📁 Files, Shell & Diagnostics"), DiagMenu)
    DevMenu.Add()
    DevMenu.Add(L("🖥️ Apri Monitor Dispositivi in InfaHub-AHK (Alt+Shift+D)", "🖥️ Open Device Monitor in InfaHub-AHK (Alt+Shift+D)"), (*) => Dev_ShowMonitorHub())
    InfaMenu_Show(DevMenu)
}

DevTools_MakeConnectCb(devObj, mode) => (*) => DevTools_ConnectSavedDevice(devObj, mode, true)
DevTools_MakeScrcpyCb(devObj) => (*) => DevTools_LaunchScrcpyOnSaved(devObj)

; GROUP: Device Tools
#!p::DevTools_LaunchScrcpy("standard") ; Launch Android screen mirroring with scrcpy (USB or Wi-Fi)

; GROUP: Device Tools
#!a::DevTools_WifiAdbGui() ; Connect or pair Android device via ADB Wi-Fi

; GROUP: Device Tools
#!b::DevTools_TakeScreenshot() ; Capture Android screenshot & copy to Windows clipboard

; GROUP: Device Tools
#!k::DevTools_InstallSelectedApk() ; Install selected .apk file from Explorer onto Android

; GROUP: Device Tools
#!u::DevTools_OpenClipboardUrlOnDevice() ; Open clipboard URL (or selected text) on Android phone

; GROUP: Device Tools
#!f::DevTools_QuickPushFile() ; Quick Push selected Explorer file to /sdcard/Download/

; GROUP: Device Tools
#!t::DevTools_InputTextOnDevice() ; Type text from PC directly into active Android input field

; GROUP: Device Tools
#!q::DevTools_CopyCurrentPackage() ; Copy foreground Android app Package & Activity

; ==============================================================================
; FUNZIONI HELPER DI DEVICETOOLS (DARK OBSIDIAN UI + BILINGUAL IT/EN)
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
            Toast(L("⏳ Connessione ADB a ", "⏳ Connecting ADB to ") label " (" target ")...", 3500)
        res := RunCmdCapture('adb connect "' target '"')
        if (res.ExitCode = 0 && (InStr(res.Output, "connected to") || InStr(res.Output, "already connected"))) {
            if showToast
                Toast(L("✅ Connesso a ", "✅ Connected to ") label " (" target ")!", 2200)
            return target
        }
        return ""
    }

    if (mode = "lan") {
        s := TryConnect(lanTarget, devObj.name " LAN")
        if (s = "" && showToast)
            Toast("❌ " devObj.name " LAN (" lanTarget ") " L("non raggiungibile!", "unreachable!"), 2600)
        return s
    }
    if (mode = "vpn" || mode = "tailscale") {
        s := TryConnect(vpnTarget, devObj.name " VPN")
        if (s = "" && showToast)
            Toast("❌ " devObj.name " VPN (" vpnTarget ") " L("non raggiungibile!", "unreachable!"), 2600)
        return s
    }

    s := TryConnect(lanTarget, devObj.name " LAN")
    if (s != "")
        return s
    s := TryConnect(vpnTarget, devObj.name " VPN")
    if (s != "")
        return s
    if showToast
        Toast("❌ " devObj.name L(" non raggiungibile via ADB!", " unreachable via ADB!"), 3000)
    return ""
}

DevTools_GetTargetSerial() {
    res := RunCmdCapture("adb devices")
    if (res.ExitCode != 0) {
        Toast(L("⚠️ 'adb' non trovato nel PATH di sistema!", "⚠️ 'adb' not found in system PATH!"), 2800)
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
            Toast(L("⚠️ Dispositivo " m[1] " non autorizzato! Accetta il popup RSA sul telefono.", "⚠️ Device " m[1] " unauthorized! Accept the RSA prompt on your phone."), 3500)
            return ""
        }
    }

    if (devices.Length = 0) {
        chosen := ""
        NoDevGui := InfaGui_Create(L("Nessun dispositivo ADB connesso", "No ADB Device Connected"))
        NoDevGui.OnEvent("Escape", (*) => NoDevGui.Destroy())
        NoDevGui.Add("Text", "w350 cB4BDD0", L("Nessun dispositivo USB o Wi-Fi rilevato.`nSeleziona un dispositivo salvato o connetti un IP manuale:", "No USB or Wi-Fi device detected.`nPick a saved device or connect manually via IP:"))

        MakeQuickPick(devObj) => (*) => (NoDevGui.Destroy(), chosen := DevTools_ConnectSavedDevice(devObj, "auto", true))
        for d in savedDevs {
            devCopy := d
            btnD := NoDevGui.Add("Button", "xm y+8 w350 h32", L("⚡ Connetti ", "⚡ Connect ") devCopy.name " (Auto LAN → VPN)")
            btnD.OnEvent("Click", MakeQuickPick(devCopy))
        }

        BtnMan := NoDevGui.Add("Button", "xm y+10 w350 h32 Default", L("📶 Connessione Manuale / Pairing ADB Wi-Fi...", "📶 Manual Connect / ADB Wi-Fi Pairing..."))
        BtnHub := NoDevGui.Add("Button", "xm y+6 w350 h30", L("⚙️ Configura Dispositivi in InfaHub-AHK", "⚙️ Configure Devices in InfaHub-AHK"))
        BtnMan.OnEvent("Click", (*) => (NoDevGui.Destroy(), DevTools_WifiAdbGui()))
        BtnHub.OnEvent("Click", (*) => (NoDevGui.Destroy(), Dev_ShowMonitorHub()))
        InfaGui_ThemeAll(NoDevGui)
        NoDevGui.Show()
        WinWaitClose("ahk_id " NoDevGui.Hwnd)
        return chosen
    }

    if (devices.Length = 1)
        return devices[1].serial

    chosen := ""
    PickGui := InfaGui_Create(L("Seleziona Dispositivo ADB", "Select ADB Device"))
    PickGui.OnEvent("Escape", (*) => PickGui.Destroy())
    PickGui.Add("Text", "cB4BDD0", L("Trovati " devices.Length " dispositivi connessi (USB / Wi-Fi):", "Found " devices.Length " connected devices (USB / Wi-Fi):"))
    labels := []
    for d in devices
        labels.Push(d.tag "  •  " d.model "  [" d.serial "]")
    LB := PickGui.Add("ListBox", "w400 r" Min(6, devices.Length) " Choose1 Background191F2E cEEF1F8", labels)
    BtnOk := PickGui.Add("Button", "w400 h32 y+10 Default", L("Usa Dispositivo Selezionato", "Use Selected Device"))
    ConfirmPick(*) {
        idx := LB.Value
        if (idx >= 1 && idx <= devices.Length)
            chosen := devices[idx].serial
        PickGui.Destroy()
    }
    LB.OnEvent("DoubleClick", ConfirmPick)
    BtnOk.OnEvent("Click", ConfirmPick)
    InfaGui_ThemeAll(PickGui)
    PickGui.Show()
    WinWaitClose("ahk_id " PickGui.Hwnd)
    return chosen
}

DevTools_PowerAction(action) {
    serial := DevTools_GetTargetSerial()
    if (serial = "")
        return
    modelRes := RunCmdCapture('adb -s "' serial '" shell getprop ro.product.model')
    model := (modelRes.ExitCode = 0 && modelRes.Output != "") ? Trim(modelRes.Output) : "Device"
    tag := DevTools_FormatSerialTag(serial)

    adbArgs := "", label := ""
    Switch action {
        Case "shutdown":   adbArgs := "shell reboot -p",   label := L("SPEGNERE definitivamente", "SHUT DOWN")
        Case "reboot":     adbArgs := "reboot",            label := L("RIAVVIARE normalmente", "REBOOT")
        Case "recovery":   adbArgs := "reboot recovery",   label := L("RIAVVIARE in RECOVERY", "REBOOT TO RECOVERY")
        Case "download":   adbArgs := "reboot download",   label := L("RIAVVIARE in DOWNLOAD MODE (Odin)", "REBOOT TO DOWNLOAD MODE (Odin)")
        Case "bootloader": adbArgs := "reboot bootloader", label := L("RIAVVIARE in BOOTLOADER / FASTBOOT", "REBOOT TO BOOTLOADER / FASTBOOT")
        Default: return
    }

    ans := MsgBox(L("Confermi di voler " label " il seguente dispositivo?`n`nDispositivo: " model " (" tag ")`nSeriale: " serial, "Are you sure you want to " label " this device?`n`nDevice: " model " (" tag ")`nSerial: " serial), L("Conferma Alimentazione ADB", "Confirm ADB Power Action"), "YesNo Icon! Default2")
    if (ans != "Yes")
        return
    Toast(L("⏳ Invio comando '" adbArgs "' a " model "...", "⏳ Sending '" adbArgs "' to " model "..."), 3500)
    res := RunCmdCapture('adb -s "' serial '" ' adbArgs)
    if (res.ExitCode = 0)
        Toast(L("✅ Comando inviato: " label " su " model "!", "✅ Sent command: " label " on " model "!"), 2800)
    else
        MsgBox(L("Errore durante il comando:`n", "Error running command:`n") "adb -s " serial " " adbArgs "`n`n" res.Output, "ADB Power Error", "IconX")
}

DevTools_LaunchScrcpy(preset := "standard", explicitSerial := "") {
    serial := (explicitSerial != "") ? explicitSerial : DevTools_GetTargetSerial()
    if (serial = "")
        return
    isWifi := InStr(serial, ":") || InStr(serial, "_adb-tls")
    flags := '--serial="' serial '" --window-title="scrcpy - ' serial '"'
    toastMsg := L("📱 Avvio scrcpy (" preset ") su " serial "...", "📱 Starting scrcpy (" preset ") on " serial "...")

    Switch preset {
        Case "screenoff":
            flags .= " --turn-screen-off --always-on-top --stay-awake"
            if isWifi
                flags .= " -b 6M --max-fps 60"
        Case "wifi":
            flags .= " -m 1280 -b 4M --max-fps 60 --stay-awake"
            toastMsg := L("📶 Avvio scrcpy Wi-Fi (720p • 4M • 60fps) su " serial "...", "📶 Starting scrcpy Wi-Fi (720p • 4M • 60fps) on " serial "...")
        Case "noaudio":   flags .= " --no-audio"
        Case "audioonly": flags .= " --no-video --no-control", toastMsg := L("🔊 Avvio solo audio scrcpy da " serial "...", "🔊 Starting audio-only scrcpy from " serial "...")
        Case "record":
            recDir := A_Desktop "\Android_Recordings"
            if !DirExist(recDir)
                DirCreate(recDir)
            recFile := recDir "\scrcpy_" FormatTime(, "yyyyMMdd_HHmmss") ".mp4"
            flags .= ' --record="' recFile '"'
            toastMsg := L("🔴 Registrazione scrcpy avviata!`nSalvataggio in Desktop\Android_Recordings", "🔴 scrcpy recording started!`nSaving to Desktop\Android_Recordings")
        Case "virtual":   flags .= " --new-display=1920x1080/240", toastMsg := L("🪟 Avvio Display Virtuale scrcpy su " serial "...", "🪟 Starting scrcpy Virtual Display on " serial "...")
        Default:
            if isWifi
                flags .= " -b 6M --max-fps 60"
    }

    try {
        Run("scrcpy.exe " flags, , "Hide")
        Toast(toastMsg, 2600)
    } catch {
        Toast(L("⚠️ 'scrcpy.exe' non trovato nel PATH!", "⚠️ 'scrcpy.exe' not found in system PATH!"), 2800)
    }
}

DevTools_LaunchScrcpyOnSaved(devObj) {
    serial := DevTools_ConnectSavedDevice(devObj, "auto", true)
    if (serial != "")
        DevTools_LaunchScrcpy("screenoff", serial)
}

DevTools_WifiAdbGui() {
    savedDevs := DevTools_LoadAndroidDevices()
    WGui := InfaGui_Create(L("ADB Wireless — Connetti / Abbina", "ADB Wireless — Connect / Pair"), "+AlwaysOnTop -MinimizeBox", 18, 16)
    WGui.OnEvent("Escape", (*) => WGui.Destroy())

    MakeWifiQuickCb(devObj) => (*) => (WGui.Destroy(), DevTools_ConnectSavedDevice(devObj, "auto", true))
    defaultTarget := ""
    if (savedDevs.Length > 0) {
        WGui.Add("Text", "xm c7C8CFF", L("⚡ Dispositivi Android salvati in InfaHub-AHK:", "⚡ Saved Android Devices in InfaHub-AHK:"))
        for d in savedDevs {
            devCopy := d
            if (defaultTarget = "" && devCopy.lanIp != "")
                defaultTarget := devCopy.lanIp ":" devCopy.adbPort
            BtnAuto := WGui.Add("Button", "xm y+6 w330 h30", "⚡ " devCopy.name " (Auto LAN → VPN)")
            BtnAuto.OnEvent("Click", MakeWifiQuickCb(devCopy))
        }
    }

    WGui.Add("Text", "xm y+12 cB4BDD0", L("Connessione Manuale — IP:Porta (es. 192.168.1.50:5555):", "Manual Connect — IP:Port (e.g. 192.168.1.50:5555):"))
    EdtIpPort := WGui.Add("Edit", "xm y+5 w330 Background191F2E cEEF1F8", defaultTarget)
    WGui.Add("Text", "xm y+10 cB4BDD0", L("Codice Pairing 6 cifre (solo Android 11+ primo abbinamento):", "6-Digit Pairing Code (Android 11+ first-time pairing only):"))
    EdtPairCode := WGui.Add("Edit", "xm y+5 w160 Number Background191F2E cEEF1F8")
    BtnConnect := WGui.Add("Button", "xm y+14 w160 h32 Default", L("🔗 Connetti", "🔗 Connect"))
    BtnPair    := WGui.Add("Button", "x+10 yp w160 h32", L("🔑 Abbina (Pair)", "🔑 Pair Device"))
    BtnTcpip   := WGui.Add("Button", "xm y+8 w160 h30", L("🔌 TCP/IP 5555 (USB)", "🔌 TCP/IP 5555 (USB)"))
    BtnDisc    := WGui.Add("Button", "x+10 yp w160 h30", L("❌ Disconnetti Wi-Fi", "❌ Disconnect Wi-Fi"))

    DoConnect(*) {
        target := Trim(EdtIpPort.Value)
        if (target = "")
            return Toast(L("⚠️ Inserisci IP:Porta!", "⚠️ Enter IP:Port!"), 1500)
        WGui.Destroy()
        res := RunCmdCapture('adb connect "' target '"')
        Toast(res.Output != "" ? res.Output : L("Comando inviato", "Command sent"), 3000)
    }
    DoPair(*) {
        target := Trim(EdtIpPort.Value), code := Trim(EdtPairCode.Value)
        if (target = "" || code = "")
            return Toast(L("⚠️ Inserisci IP:Porta di pairing e codice a 6 cifre!", "⚠️ Enter pairing IP:Port and 6-digit code!"), 2000)
        WGui.Destroy()
        res := RunCmdCapture('adb pair "' target '" ' code)
        Toast(res.Output != "" ? res.Output : L("Pairing inviato", "Pairing sent"), 3000)
    }

    BtnConnect.OnEvent("Click", DoConnect)
    BtnPair.OnEvent("Click", DoPair)
    BtnTcpip.OnEvent("Click", (*) => (WGui.Destroy(), DevTools_EnableTcpip5555()))
    BtnDisc.OnEvent("Click", (*) => (WGui.Destroy(), DevTools_DisconnectWifiAdb()))
    InfaGui_ThemeAll(WGui)
    WGui.Show()
    EdtIpPort.Focus()
}

DevTools_EnableTcpip5555() {
    serial := DevTools_GetTargetSerial()
    if (serial = "")
        return
    res := RunCmdCapture('adb -s "' serial '" tcpip 5555')
    Toast("🔌 " (res.Output != "" ? res.Output : L("Porta 5555 aperta su ", "Port 5555 opened on ") serial), 2600)
}

DevTools_DisconnectWifiAdb() {
    res := RunCmdCapture("adb disconnect")
    Toast("❌ " (res.Output != "" ? res.Output : L("Disconnessi tutti i dispositivi Wi-Fi", "Disconnected all Wi-Fi devices")), 2400)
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
        Toast(L("⚠️ Impossibile rilevare l'app in primo piano (schermo bloccato?)", "⚠️ Could not detect foreground app (screen locked?)"), 2400)
        return
    }

    Switch act {
        Case "stop":
            RunCmdCapture('adb -s "' serial '" shell am force-stop ' pkg)
            Toast(L("🛑 Forzato arresto di: ", "🛑 Force-stopped: ") pkg, 2200)
        Case "restart":
            RunCmdCapture('adb -s "' serial '" shell am force-stop ' pkg)
            Sleep(250)
            RunCmdCapture('adb -s "' serial '" shell monkey -p ' pkg ' -c android.intent.category.LAUNCHER 1')
            Toast(L("🔄 Riavviata app: ", "🔄 Restarted app: ") pkg, 2200)
        Case "settings":
            RunCmdCapture('adb -s "' serial '" shell am start -a android.settings.APPLICATION_DETAILS_SETTINGS -d package:' pkg)
            Toast(L("⚙️ Aperte info app: ", "⚙️ Opened app info: ") pkg, 2000)
    }
}

DevTools_ExtractCurrentApk() {
    serial := DevTools_GetTargetSerial()
    if (serial = "")
        return
    if !DevTools_GetForegroundPkgAct(serial, &pkg, &activity) {
        Toast(L("⚠️ Nessuna app in primo piano rilevata!", "⚠️ No foreground app detected!"), 2200)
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
        Toast(L("⚠️ Impossibile trovare il percorso APK di ", "⚠️ Could not find APK path for ") pkg, 2400)
        return
    }

    outDir := A_Desktop "\Android_APKs"
    if !DirExist(outDir)
        DirCreate(outDir)
    outFile := outDir "\" pkg ".apk"

    Toast(L("📤 Estraggo ", "📤 Extracting ") pkg L(".apk su Desktop...", ".apk to Desktop..."), 8000)
    res := RunCmdCapture('adb -s "' serial '" pull "' apkRemote '" "' outFile '"')
    if (res.ExitCode = 0 && FileExist(outFile))
        Toast(L("✅ Estratto: Desktop\Android_APKs\", "✅ Extracted: Desktop\Android_APKs\") pkg ".apk", 3000)
    else
        MsgBox(L("Estrazione APK fallita:`n`n", "APK extraction failed:`n`n") res.Output, "ADB Pull APK", "IconX")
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
        L("Inserisci il percorso sul telefono da scaricare su Desktop\Android_Pull`n(lascia vuoto per scaricare l'ULTIMO screenshot in /sdcard/DCIM/Screenshots):", "Enter phone path to pull to Desktop\Android_Pull`n(leave blank to pull LATEST screenshot from /sdcard/DCIM/Screenshots):"),
        L("ADB Pull da Dispositivo (", "ADB Pull from Device (") serial ")",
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
            Toast(L("⚠️ Nessun file recente trovato automaticamente!", "⚠️ No recent file found automatically!"), 2400)
            return
        }
    }

    outDir := A_Desktop "\Android_Pull"
    if !DirExist(outDir)
        DirCreate(outDir)

    Toast(L("📥 Scarico ", "📥 Pulling ") remotePath "...", 10000)
    res := RunCmdCapture('adb -s "' serial '" pull "' remotePath '" "' outDir '"')
    if (res.ExitCode = 0) {
        Toast(L("✅ Scaricato in Desktop\Android_Pull!", "✅ Pulled to Desktop\Android_Pull!"), 2600)
        Run(outDir)
    } else {
        MsgBox(L("Download fallito:`n`n", "Download failed:`n`n") res.Output, "ADB Pull", "IconX")
    }
}

DevTools_QuickShellCommand() {
    serial := DevTools_GetTargetSerial()
    if (serial = "")
        return

    ib := InputBox(
        L("Inserisci il comando da eseguire via 'adb -s ", "Enter command to run via 'adb -s ") serial L(" shell ...':`n(Es. ip addr show wlan0, df -h /data, pm list packages -3)", " shell ...':`n(e.g. ip addr show wlan0, df -h /data, pm list packages -3)"),
        L("ADB Shell Rapido", "Quick ADB Shell"),
        "w460 h135"
    )
    if (ib.Result = "Cancel" || Trim(ib.Value) = "")
        return

    Toast(L("⏳ Eseguo comando su ", "⏳ Running command on ") serial "...", 5000)
    res := RunCmdCapture('adb -s "' serial '" shell ' Trim(ib.Value))
    out := (res.Output != "") ? res.Output : L("(Nessun output — ExitCode: ", "(No output — ExitCode: ") res.ExitCode ")"
    if (StrLen(out) > 1800)
        out := SubStr(out, 1, 1800) L("`n... (troncato, copiato intero negli appunti)", "`n... (truncated, full output copied to clipboard)")
    A_Clipboard := res.Output
    InfaGui_TextModal(L("Output ADB Shell (", "ADB Shell Output (") serial ")", out, 580, 380)
}

DevTools_ShowDeviceInfo() {
    serial := DevTools_GetTargetSerial()
    if (serial = "")
        return

    Toast(L("📊 Raccolgo info dispositivo...", "📊 Gathering device info..."), 4000)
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

    InfaGui_TextModal(L("Info Dispositivo — ", "Device Info — ") model, infoTxt, 520, 320)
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

    Toast(L("📸 Catturo screenshot...", "📸 Capturing screenshot..."), 4000)
    cmd := 'adb -s "' serial '" exec-out screencap -p > "' fullPath '"'
    res := RunCmdCapture(cmd)

    if (res.ExitCode != 0 || !FileExist(fullPath) || FileGetSize(fullPath) < 100) {
        try FileDelete(fullPath)
        Toast(L("⚠️ Errore durante la cattura dello screenshot!", "⚠️ Error capturing screenshot!"), 2500)
        return
    }

    psCmd := 'powershell -NoProfile -Command "Add-Type -AssemblyName System.Windows.Forms,System.Drawing; [System.Windows.Forms.Clipboard]::SetImage([System.Drawing.Image]::FromFile(`'' fullPath '`'))"'
    RunWait(psCmd, , "Hide")
    Toast(L("✅ Screenshot salvato su Desktop e copiato negli appunti!", "✅ Screenshot saved to Desktop & copied to clipboard!"), 2600)
}

DevTools_InstallSelectedApk() {
    apkPath := GetActiveExplorerPath(true)
    if (apkPath = "" || !RegExMatch(apkPath, "i)\.apk$")) {
        apkPath := FileSelect(3, , L("Seleziona un file APK da installare", "Select an APK file to install"), "Android Package (*.apk)")
        if (apkPath = "")
            return
    }

    serial := DevTools_GetTargetSerial()
    if (serial = "")
        return

    SplitPath(apkPath, &apkName)
    Toast(L("📦 Installazione di ", "📦 Installing ") apkName "...", 15000)
    res := RunCmdCapture('adb -s "' serial '" install -r -d "' apkPath '"')

    if (res.ExitCode = 0 && InStr(res.Output, "Success")) {
        Toast("✅ " apkName L(" installato con successo!", " installed successfully!"), 2800)
    } else {
        MsgBox(L("Installazione fallita:`n`n", "Installation failed:`n`n") res.Output, L("Errore ADB Install", "ADB Install Error"), "IconX")
    }
}

DevTools_QuickPushFile() {
    targetPath := GetActiveExplorerPath(true)
    if (targetPath = "" || !FileExist(targetPath)) {
        targetPath := FileSelect(3, , L("Seleziona il file da inviare a /sdcard/Download/", "Select file to push to /sdcard/Download/"))
        if (targetPath = "")
            return
    }

    serial := DevTools_GetTargetSerial()
    if (serial = "")
        return

    SplitPath(targetPath, &fileName)
    Toast(L("📤 Invio '", "📤 Pushing '") fileName L("' in /sdcard/Download/...", "' to /sdcard/Download/..."), 15000)
    res := RunCmdCapture('adb -s "' serial '" push "' targetPath '" "/sdcard/Download/"')

    if (res.ExitCode = 0) {
        Toast("✅ '" fileName L("' inviato in /sdcard/Download/!", "' pushed to /sdcard/Download/!"), 2800)
    } else {
        MsgBox(L("Trasferimento fallito:`n`n", "Transfer failed:`n`n") res.Output, L("Errore ADB Push", "ADB Push Error"), "IconX")
    }
}

DevTools_InputTextOnDevice() {
    defaultVal := ""
    if (A_Clipboard != "" && StrLen(A_Clipboard) <= 180 && !InStr(A_Clipboard, "`n"))
        defaultVal := Trim(A_Clipboard)

    ib := InfaGui_InputBox(L("Inserisci il testo da digitare nel campo attivo dello smartphone:", "Type text to send to the active input field on your phone:"), L("⌨️ Digita su Android (ADB)", "⌨️ Type on Android (ADB)"), defaultVal, 460)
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
        Toast(L("⌨️ Testo digitato su ", "⌨️ Text sent to ") serial "!", 1800)
    else
        Toast(L("⚠️ Errore input text: ", "⚠️ Input text error: ") res.Output, 2500)
}

DevTools_CopyCurrentPackage() {
    serial := DevTools_GetTargetSerial()
    if (serial = "")
        return

    if !DevTools_GetForegroundPkgAct(serial, &pkg, &act) {
        Toast(L("⚠️ Impossibile rilevare l'app in primo piano (schermo bloccato?)", "⚠️ Could not detect foreground app (screen locked?)"), 2500)
        return
    }

    A_Clipboard := pkg
    Toast(L("🎯 Package copiato: ", "🎯 Package copied: ") pkg "`nActivity: " act, 3200)
}

DevTools_OpenClipboardUrlOnDevice() {
    url := Trim(A_Clipboard)
    if !RegExMatch(url, "i)^https?://") {
        if CopySelectedText(&sel) && RegExMatch(Trim(sel), "i)^https?://")
            url := Trim(sel)
        else {
            Toast(L("⚠️ Copia prima un link http/https negli appunti!", "⚠️ Copy an http/https link to clipboard first!"), 2200)
            return
        }
    }

    serial := DevTools_GetTargetSerial()
    if (serial = "")
        return

    res := RunCmdCapture('adb -s "' serial '" shell am start -a android.intent.action.VIEW -d "' url '"')
    if (res.ExitCode = 0)
        Toast(L("🔗 Link aperto sul telefono!", "🔗 Link opened on phone!"), 2000)
    else
        Toast(L("⚠️ Impossibile aprire il link: ", "⚠️ Could not open link: ") res.Output, 2500)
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
        Toast(L("⚠️ Errore lettura batteria", "⚠️ Error reading battery"), 2000)
        return
    }
    InfaGui_TextModal(L("Batteria Dispositivo (", "Device Battery (") serial ")", res.Output, 520, 360)
}

DevTools_RestartAdbServer() {
    Toast(L("🔄 Riavvio server ADB...", "🔄 Restarting ADB server..."), 3000)
    RunCmdCapture("adb kill-server")
    RunCmdCapture("adb start-server")
    Toast(L("✅ Server ADB riavviato!", "✅ ADB server restarted!"), 2000)
}
