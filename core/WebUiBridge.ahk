; ==============================================================================
; WEBUI BRIDGE v4.2.0 - Server Node locale (127.0.0.1:47891) + Finestra Unificata
; ==============================================================================

global g_WebUiPort    := 47891
global g_WebUiBaseUrl := "http://127.0.0.1:47891"
global g_WebUiVersion := "4.2.0"

WebUi_JsonEscape(str) {
    s := String(str)
    s := StrReplace(s, "\", "\\")
    s := StrReplace(s, '"', '\"')
    s := StrReplace(s, "`r", "\r")
    s := StrReplace(s, "`n", "\n")
    s := StrReplace(s, "`t", "\t")
    return s
}

WebUi_Http(method, endpoint, jsonBody := "", timeoutMs := 1200) {
    global g_WebUiBaseUrl
    try {
        req := ComObject("WinHttp.WinHttpRequest.5.1")
        req.SetTimeouts(timeoutMs, timeoutMs, timeoutMs, timeoutMs)
        req.Open(method, g_WebUiBaseUrl endpoint, false)
        if (jsonBody != "")
            req.SetRequestHeader("Content-Type", "application/json; charset=utf-8")
        req.Send(jsonBody)
        return { Ok: (req.Status >= 200 && req.Status < 300), Status: req.Status, Text: req.ResponseText }
    } catch {
        return { Ok: false, Status: 0, Text: "" }
    }
}

WebUi_EnsureServer() {
    global g_WebUiVersion
    ping := WebUi_Http("GET", "/api/ping", "", 400)
    if (ping.Ok && InStr(ping.Text, '"version":"' g_WebUiVersion '"'))
        return true

    if ping.Ok {
        WebUi_Http("POST", "/api/shutdown", "", 400)
        Sleep(250)
    }

    serverScript := A_ScriptDir "\webui\server.cjs"
    if !FileExist(serverScript) {
        MsgBox(L("File server non trovato:`n", "Server file not found:`n") serverScript, L("Errore WebUI", "WebUI Error"), "IconX")
        return false
    }

    try {
        Run('node.exe "' serverScript '"', A_ScriptDir, "Hide")
    } catch {
        MsgBox(L("Impossibile avviare 'node.exe'.`nVerifica che Node.js sia installato nel PATH di sistema.", "Could not start 'node.exe'.`nMake sure Node.js is installed in your system PATH."), L("Errore WebUI", "WebUI Error"), "IconX")
        return false
    }

    Loop 28 {
        Sleep(125)
        check := WebUi_Http("GET", "/api/ping", "", 350)
        if check.Ok
            return true
    }

    Toast(L("⚠️ Avvio server WebUI lento o fallito!", "⚠️ WebUI server startup slow or failed!"), 2800)
    return false
}

WebUi_FindChromiumExe() {
    candidates := [
        "C:\Program Files\Google\Chrome\Application\chrome.exe",
        "C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
        "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        "C:\Program Files\Microsoft\Edge\Application\msedge.exe"
    ]
    for p in candidates {
        if FileExist(p)
            return p
    }
    return ""
}

WebUi_FindHubWindow() {
    fallbackHwnd := 0
    for hwnd in WinGetList() {
        try {
            t := WinGetTitle("ahk_id " hwnd)
            if (InStr(t, "InfaHub-AHK") || InStr(t, "AHK Command Hub")) {
                proc := StrLower(WinGetProcessName("ahk_id " hwnd))
                if (proc = "chrome.exe" || proc = "msedge.exe" || proc = "brave.exe") {
                    ; Prioritize the dedicated --app window (no " - Google Chrome / Edge / Brave" suffix)
                    if !RegExMatch(t, " - (Google Chrome|Microsoft.? Edge|Brave)$")
                        return hwnd
                    if !fallbackHwnd
                        fallbackHwnd := hwnd
                }
            }
        }
    }
    return fallbackHwnd
}

; Apre o riusa SEMPRE la stessa finestra "InfaHub-AHK" (zero finestre duplicate!)
WebUi_OpenHub(appTab := "onegui", queryStr := "", sseJson := "", width := 1240, height := 800) {
    global g_WebUiBaseUrl, g_ConfigDir
    if !WebUi_EnsureServer()
        return false

    existingHwnd := WebUi_FindHubWindow()
    if existingHwnd {
        if (sseJson != "")
            WebUi_Http("POST", "/api/event", sseJson, 800)
        try {
            if (WinGetMinMax("ahk_id " existingHwnd) = -1)
                WinRestore("ahk_id " existingHwnd)
            WinActivate("ahk_id " existingHwnd)
        }
        return true
    }

    qs := "app=" appTab (queryStr != "" ? "&" queryStr : "")
    url := g_WebUiBaseUrl "/hub.html?" qs
    chrome := WebUi_FindChromiumExe()
    profileDir := g_ConfigDir "\webui-profile"
    if !DirExist(profileDir)
        DirCreate(profileDir)

    if (chrome != "") {
        cmd := '"' chrome '" --user-data-dir="' profileDir '" --app="' url '" --window-size=' width ',' height ' --no-first-run --no-default-browser-check --disable-features=Translate'
        Run(cmd)
    } else {
        Run(url)
    }
    return true
}

; Cattura Titolo e URL dalla finestra browser attiva o piu recente (escludendo InfaHub-AHK)
WebUi_CaptureBrowserTab(&outTitle, &outUrl) {
    global g_LastExternalHwnd
    outTitle := ""
    outUrl := ""

    KeyWait("LWin", "T0.5")
    KeyWait("RWin", "T0.5")
    KeyWait("Alt", "T0.5")

    isExternalBrowser(h) {
        if !h
            return false
        try {
            p := StrLower(WinGetProcessName("ahk_id " h))
            if !(p = "chrome.exe" || p = "msedge.exe" || p = "brave.exe" || p = "firefox.exe")
                return false
            t := WinGetTitle("ahk_id " h)
            if (InStr(t, "InfaHub-AHK") || InStr(t, "Productivity Hub") || InStr(t, "Media & Playlist Hub"))
                return false
            return true
        } catch {
            return false
        }
    }

    browserHwnd := 0
    activeHwnd := WinExist("A")
    if isExternalBrowser(activeHwnd)
        browserHwnd := activeHwnd
    else if isExternalBrowser(g_LastExternalHwnd)
        browserHwnd := g_LastExternalHwnd
    else {
        for h in WinGetList() {
            if isExternalBrowser(h) {
                browserHwnd := h
                break
            }
        }
    }

    if browserHwnd {
        if (WinExist("A") != browserHwnd) {
            try WinActivate("ahk_id " browserHwnd)
            WinWaitActive("ahk_id " browserHwnd, , 0.8)
            Sleep(90)
        }
        rawTitle := ""
        try rawTitle := WinGetTitle("ahk_id " browserHwnd)
        outTitle := Trim(RegExReplace(rawTitle, " - (Google Chrome|Microsoft.? Edge|Brave|Mozilla Firefox)$", ""))
        outTitle := Trim(RegExReplace(outTitle, "^\(\d+\)\s*", ""))

        savedClip := ClipboardAll()
        A_Clipboard := ""
        Send("^l")
        Sleep(110)
        Send("^c")
        if ClipWait(0.8) {
            u := Trim(A_Clipboard)
            if RegExMatch(u, "i)^(https?://|spotify:)")
                outUrl := u
        }
        A_Clipboard := savedClip
    }

    if (outUrl = "" && RegExMatch(Trim(A_Clipboard), "i)^(https?://|spotify:)"))
        outUrl := Trim(A_Clipboard)

    return (outUrl != "" || outTitle != "")
}

; ==============================================================================
; AHK <-> WEBUI COMMAND BRIDGE (Lancio comandi, Cattura fisica tasti, Reload)
; Usa FileExist() locale (0% CPU a riposo, ~120ms latenza, zero socket aperti!)
; ==============================================================================
global g_AhkBridgeBusy := false

WebUi_PushAhkStatus(isRunning := true) {
    try {
        payload := '{"running":' (isRunning ? "true" : "false") ',"suspended":' (A_IsSuspended ? "true" : "false") '}'
        WebUi_Http("POST", "/api/hub/ahk-status", payload, 350)
    }
}

WebUi_HeartbeatTimer() {
    WebUi_PushAhkStatus(true)
}

WebUi_StartAhkBridge() {
    global g_AhkBridgeBusy
    g_AhkBridgeBusy := false
    SetTimer(WebUi_PollAhkBridge, 120)
    SetTimer(WebUi_HeartbeatTimer, 4000)
    SetTimer(() => WebUi_PushAhkStatus(true), -900)
}

WebUi_JsonGetStr(jsonTxt, key) {
    if RegExMatch(jsonTxt, '"' key '"\s*:\s*"((?:\\.|[^"\\])*)"', &m) {
        val := m[1]
        val := StrReplace(val, '\"', '"')
        val := StrReplace(val, "\n", "`n")
        val := StrReplace(val, "\r", "`r")
        val := StrReplace(val, "\t", "`t")
        val := StrReplace(val, "\\", "\")
        return val
    }
    return ""
}

WebUi_PollAhkBridge() {
    global g_ConfigDir, g_AhkBridgeBusy
    if !IsSet(g_AhkBridgeBusy)
        g_AhkBridgeBusy := false
    if g_AhkBridgeBusy
        return

    cmdFile := g_ConfigDir "\.ahk_cmd.json"
    if !FileExist(cmdFile)
        return

    g_AhkBridgeBusy := true
    raw := ""
    try {
        raw := FileRead(cmdFile, "UTF-8")
        FileDelete(cmdFile)
    } catch {
        g_AhkBridgeBusy := false
        return
    }

    try {
        action := WebUi_JsonGetStr(raw, "action")
        reqId  := WebUi_JsonGetStr(raw, "id")

        Switch action {
            Case "launch":
                hkRaw  := WebUi_JsonGetStr(raw, "hk_raw")
                hkDisp := WebUi_JsonGetStr(raw, "hk_display")
                ctx    := WebUi_JsonGetStr(raw, "context")
                OneGui_BridgeLaunch(hkRaw, hkDisp, ctx)

            Case "capture":
                prompt := WebUi_JsonGetStr(raw, "prompt")
                captured := OneGui_CapturePhysicalCombo("", prompt)
                payload := '{"id":"' WebUi_JsonEscape(reqId) '","captured":"' WebUi_JsonEscape(captured) '"}'
                WebUi_Http("POST", "/api/onegui/capture-result", payload, 1500)
                hubHwnd := WebUi_FindHubWindow()
                if hubHwnd
                    try WinActivate("ahk_id " hubHwnd)

            Case "refresh_mtime":
                fp := WebUi_JsonGetStr(raw, "filePath")
                if (fp != "")
                    RefreshWatchedFileTime(fp)

            Case "reload", "reload_suite":
                Toast(L("🔄 Ricarico InfaHub-AHK...", "🔄 Reloading InfaHub-AHK..."), 1000)
                Sleep(180)
                Reload()

            Case "toggle_suspend":
                SetTimer(() => Suite_SetSuspend(-1, true), -20)

            Case "set_suspend":
                wantSusp := InStr(raw, '"suspended":true') > 0
                SetTimer(() => Suite_SetSuspend(wantSusp, true), -20)

            Case "import_ahk":
                SetTimer(() => InfaHub_ImportAhkScript(), -40)
            Case "shutdown_all":
                SetTimer(() => InfaHub_ShutdownAll(true), -40)
            Case "open_classic":
                SetTimer(() => OneGui_ShowClassic(), -40)



            Case "notify":
                nTitle := WebUi_JsonGetStr(raw, "title")
                nBody  := WebUi_JsonGetStr(raw, "body")
                nApp   := WebUi_JsonGetStr(raw, "app")
                nCat   := WebUi_JsonGetStr(raw, "category")
                nForce := InStr(raw, '"force":true') > 0
                if (nApp = "")
                    nApp := "focus"
                if (nCat = "")
                    nCat := "general"
                SetTimer(() => InfaGui_Notify(nTitle, nBody, nApp, 8500, nCat, nForce), -20)

            Case "toast":
                tMsg   := WebUi_JsonGetStr(raw, "message")
                tForce := InStr(raw, '"force":true') > 0
                if (tMsg != "")
                    SetTimer(() => Toast(tMsg, 2800, tForce), -20)

            Case "focus_hub":
                fApp := WebUi_JsonGetStr(raw, "app")
                if (fApp = "")
                    fApp := "focus"
                SetTimer(() => WebUi_OpenHub(fApp, "", '{"app":"' WebUi_JsonEscape(fApp) '"}'), -20)

            Case "reload_settings":
                Suite_LoadUserSettings()
        }
    } finally {
        g_AhkBridgeBusy := false
    }
}
