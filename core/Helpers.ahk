; ==============================================================================
; CORE HELPERS - Funzioni riutilizzabili condivise da tutti i moduli
; ==============================================================================

; Mostra un ToolTip temporaneo pulito
; Bilingual helper: returns Italian or English string based on global g_Lang ("it" | "en")
L(itText, enText) {
    global g_Lang
    return (g_Lang = "en") ? enText : itText
}

; Reads latest theme & language from config\settings.json so popups/menus ALWAYS match WebUI live
InfaGui_SyncPrefsFromDisk() {
    global g_SettingsFile, g_Theme, g_Lang
    global g_NotifyEnabled, g_ToastEnabled, g_NotifyFocusComplete, g_NotifyBreakComplete, g_NotifyBackup, g_NotifyUpdates
    global g_NotifyAnchorX, g_NotifyAnchorY, g_NotifyMarginX, g_NotifyMarginY
    global g_ToastDurationMs, g_NotifyDurationMs
    if !IsSet(g_NotifyAnchorX)
        g_NotifyAnchorX := "right"
    if !IsSet(g_NotifyAnchorY)
        g_NotifyAnchorY := "bottom"
    if !IsSet(g_NotifyMarginX)
        g_NotifyMarginX := 24
    if !IsSet(g_NotifyMarginY)
        g_NotifyMarginY := 24
    if !IsSet(g_ToastDurationMs)
        g_ToastDurationMs := 3000
    if !IsSet(g_NotifyDurationMs)
        g_NotifyDurationMs := 8000
    if !FileExist(g_SettingsFile)
        return
    try {
        raw := FileRead(g_SettingsFile, "UTF-8")
        if RegExMatch(raw, '"theme"\s*:\s*"([^"]+)"', &mt)
            g_Theme := (StrLower(Trim(mt[1])) = "light") ? "light" : "dark"
        if RegExMatch(raw, '"language"\s*:\s*"([^"]+)"', &ml) {
            lp := StrLower(Trim(ml[1]))
            if (lp = "it" || lp = "en")
                g_Lang := lp
            else
                g_Lang := InStr("0410,0810", A_Language) ? "it" : "en"
        }
        if RegExMatch(raw, '"notifications"\s*:\s*\{([^}]*)\}', &mn) {
            nb := mn[1]
            if RegExMatch(nb, '"enabled"\s*:\s*(true|false)', &v)
                g_NotifyEnabled := (v[1] = "true")
            if RegExMatch(nb, '"ahkToasts"\s*:\s*(true|false)', &v)
                g_ToastEnabled := (v[1] = "true")
            if RegExMatch(nb, '"focusComplete"\s*:\s*(true|false)', &v)
                g_NotifyFocusComplete := (v[1] = "true")
            if RegExMatch(nb, '"breakComplete"\s*:\s*(true|false)', &v)
                g_NotifyBreakComplete := (v[1] = "true")
            if RegExMatch(nb, '"backup"\s*:\s*(true|false)', &v)
                g_NotifyBackup := (v[1] = "true")
            if RegExMatch(nb, '"updates"\s*:\s*(true|false)', &v)
                g_NotifyUpdates := (v[1] = "true")
            if RegExMatch(nb, '"anchorX"\s*:\s*"(left|center|right)"', &v)
                g_NotifyAnchorX := v[1]
            if RegExMatch(nb, '"anchorY"\s*:\s*"(top|bottom)"', &v)
                g_NotifyAnchorY := v[1]
            if RegExMatch(nb, '"marginX"\s*:\s*(\d+)', &v)
                g_NotifyMarginX := Max(0, Min(400, Integer(v[1])))
            if RegExMatch(nb, '"marginY"\s*:\s*(\d+)', &v)
                g_NotifyMarginY := Max(0, Min(500, Integer(v[1])))
            if RegExMatch(nb, '"toastDurationSec"\s*:\s*(\d+(?:\.\d+)?)', &v)
                g_ToastDurationMs := Max(1000, Min(15000, Round(Float(v[1]) * 1000)))
            if RegExMatch(nb, '"notifyDurationSec"\s*:\s*(\d+(?:\.\d+)?)', &v)
                g_NotifyDurationMs := Max(3000, Min(30000, Round(Float(v[1]) * 1000)))
        }
    }
}

; Positions any floating Toast / Notify window in exact physical pixels (100%-200% DPI safe!)
; Guarantees the window NEVER clips off any screen edge regardless of monitor scaling.
InfaGui_PositionPopup(hwnd, stackOffset := 0) {
    global g_NotifyAnchorX, g_NotifyAnchorY, g_NotifyMarginX, g_NotifyMarginY
    InfaGui_SyncPrefsFromDisk()

    ax := IsSet(g_NotifyAnchorX) ? g_NotifyAnchorX : "right"
    ay := IsSet(g_NotifyAnchorY) ? g_NotifyAnchorY : "bottom"
    mx := IsSet(g_NotifyMarginX) ? g_NotifyMarginX : 24
    my := IsSet(g_NotifyMarginY) ? g_NotifyMarginY : 24

    ; Win32 GetWindowRect works on HIDDEN windows (no DetectHiddenWindows needed!)
    ; and returns exact physical pixels matching MonitorGetWorkArea (100%-200% DPI safe!)
    rc := Buffer(16, 0)
    if !DllCall("GetWindowRect", "Ptr", hwnd, "Ptr", rc)
        return false
    pw := NumGet(rc, 8, "Int") - NumGet(rc, 0, "Int")
    ph := NumGet(rc, 12, "Int") - NumGet(rc, 4, "Int")
    if (pw <= 0 || ph <= 0)
        return false

    MonitorGetWorkArea(, &waL, &waT, &waR, &waB)

    if (ax = "left")
        px := waL + mx
    else if (ax = "center")
        px := waL + Round(((waR - waL) - pw) / 2)
    else
        px := waR - pw - mx

    if (ay = "top")
        py := waT + my + stackOffset
    else
        py := waB - ph - my - stackOffset

    ; Hard safety clamp inside monitor work area (minimum 12px breathing room from all edges)
    minPad := 12
    maxX := waR - pw - minPad
    maxY := waB - ph - minPad
    px := (maxX < waL + minPad) ? (waL + minPad) : Max(waL + minPad, Min(px, maxX))
    py := (maxY < waT + minPad) ? (waT + minPad) : Max(waT + minPad, Min(py, maxY))

    ; Move in exact physical pixels while hidden (HWND_TOPMOST = -1, SWP_NOSIZE|SWP_NOACTIVATE = 0x0011)
    ; then reveal without stealing focus (SW_SHOWNOACTIVATE = 4)
    DllCall("SetWindowPos", "Ptr", hwnd, "Ptr", -1, "Int", px, "Int", py, "Int", 0, "Int", 0, "UInt", 0x0011)
    DllCall("ShowWindow", "Ptr", hwnd, "Int", 4)
    ; Force immediate synchronous paint of frame + background + child Text controls
    ; so blocking calls right after Toast() (e.g. Backup HTTP, OCR, ADB) NEVER freeze an empty dark box!
    DllCall("RedrawWindow", "Ptr", hwnd, "Ptr", 0, "Ptr", 0, "UInt", 0x0585)
    DllCall("UpdateWindow", "Ptr", hwnd)
    Sleep(20)
    return true
}

InfaGui_IsNotifyAllowed(category := "general") {
    global g_NotifyEnabled, g_ToastEnabled, g_NotifyFocusComplete, g_NotifyBreakComplete, g_NotifyBackup, g_NotifyUpdates
    if !IsSet(g_NotifyEnabled)
        g_NotifyEnabled := true
    if !IsSet(g_ToastEnabled)
        g_ToastEnabled := true
    if !IsSet(g_NotifyFocusComplete)
        g_NotifyFocusComplete := true
    if !IsSet(g_NotifyBreakComplete)
        g_NotifyBreakComplete := true
    if !IsSet(g_NotifyBackup)
        g_NotifyBackup := true
    if !IsSet(g_NotifyUpdates)
        g_NotifyUpdates := true
    InfaGui_SyncPrefsFromDisk()
    if !g_NotifyEnabled
        return false
    Switch StrLower(Trim(category)) {
        Case "focuscomplete", "focus_complete": return g_NotifyFocusComplete
        Case "breakcomplete", "break_complete": return g_NotifyBreakComplete
        Case "backup": return g_NotifyBackup
        Case "updates", "update": return g_NotifyUpdates
        Case "ahktoasts", "toast": return g_ToastEnabled
        Default: return true
    }
}

; Theme helper: returns true when Light theme is active
InfaGui_IsLight() {
    global g_Theme
    InfaGui_SyncPrefsFromDisk()
    return (g_Theme = "light")
}

; Enables Windows 10/11 Dark or Light Mode for native context menus (Menu()) and Tray menu
InfaGui_ApplyMenuTheme() {
    InfaGui_SyncPrefsFromDisk()
    try {
        hUx := DllCall("GetModuleHandle", "Str", "uxtheme.dll", "Ptr")
        if !hUx
            hUx := DllCall("LoadLibrary", "Str", "uxtheme.dll", "Ptr")
        if hUx {
            ; SetPreferredAppMode (ordinal 135): 2 = ForceDark, 3 = ForceLight
            mode := InfaGui_IsLight() ? 3 : 2
            fnAppMode := DllCall("GetProcAddress", "Ptr", hUx, "Ptr", 135, "Ptr")
            if fnAppMode
                DllCall(fnAppMode, "Int", mode)
            ; FlushMenuThemes (ordinal 136)
            fnFlush := DllCall("GetProcAddress", "Ptr", hUx, "Ptr", 136, "Ptr")
            if fnFlush
                DllCall(fnFlush)
        }
    }
}

; Helper to show any Menu() with guaranteed synchronized Dark/Light theme
InfaMenu_Show(menuObj) {
    InfaGui_ApplyMenuTheme()
    menuObj.Show()
}

InfaGui_InitDarkMenus() {
    InfaGui_ApplyMenuTheme()
}

; Applies Dark or Light Titlebar + Rounded Corners + cohesive border to any Win32/AHK Gui HWND
InfaGui_ApplyWindowTheme(hwnd) {
    try {
        isLight := InfaGui_IsLight()
        darkFlag := isLight ? 0 : 1
        DllCall("dwmapi\DwmSetWindowAttribute", "Ptr", hwnd, "Int", 20, "Int*", &darkFlag, "Int", 4)
        DllCall("dwmapi\DwmSetWindowAttribute", "Ptr", hwnd, "Int", 19, "Int*", &darkFlag, "Int", 4)
        roundPref := 2 ; DWMWCP_ROUND
        DllCall("dwmapi\DwmSetWindowAttribute", "Ptr", hwnd, "Int", 33, "Int*", &roundPref, "Int", 4)
        borderCol := isLight ? 0x00E1D5CB : 0x0060423A
        DllCall("dwmapi\DwmSetWindowAttribute", "Ptr", hwnd, "Int", 34, "Int*", &borderCol, "Int", 4)
    }
}

InfaGui_ApplyDarkWindow(hwnd) {
    InfaGui_ApplyWindowTheme(hwnd)
}

; Styles a single AHK control in Dark or Light Explorer theme
InfaGui_StyleCtrl(ctrl) {
    try {
        isLight := InfaGui_IsLight()
        t := ctrl.Type
        bgHex := isLight ? "FFFFFF" : "191F2E"
        fgHex := isLight ? "0F172A" : "EEF1F8"
        subHex := isLight ? "334155" : "D6DCF0"
        thm := isLight ? "Explorer" : "DarkMode_Explorer"
        cfd := isLight ? "CFD" : "DarkMode_CFD"

        if (t = "Button") {
            DllCall("uxtheme\SetWindowTheme", "Ptr", ctrl.Hwnd, "Str", thm, "Ptr", 0)
        } else if (t = "DDL" || t = "ComboBox") {
            DllCall("uxtheme\SetWindowTheme", "Ptr", ctrl.Hwnd, "Str", cfd, "Ptr", 0)
            ctrl.Opt("+Background" bgHex " c" fgHex)
        } else if (t = "Edit" || t = "ListBox" || t = "ListView" || t = "TreeView") {
            DllCall("uxtheme\SetWindowTheme", "Ptr", ctrl.Hwnd, "Str", thm, "Ptr", 0)
            ctrl.Opt("+Background" bgHex " c" fgHex)
        } else if (t = "CheckBox" || t = "Radio" || t = "GroupBox") {
            DllCall("uxtheme\SetWindowTheme", "Ptr", ctrl.Hwnd, "Str", thm, "Ptr", 0)
            ctrl.SetFont("c" fgHex)
        } else if (t = "Text") {
            ctrl.SetFont("c" subHex)
        }
    }
}

; Creates a cohesive Dark Obsidian or Light Modern native AHK Gui matching InfaHub-AHK WebUI
InfaGui_Create(title, opts := "+AlwaysOnTop -MinimizeBox", marginX := 16, marginY := 14) {
    isLight := InfaGui_IsLight()
    g := Gui(opts, title)
    g.BackColor := isLight ? "F8FAFC" : "0C0E14"
    g.MarginX := marginX
    g.MarginY := marginY
    g.SetFont("s9.5 c" (isLight ? "0F172A" : "EEF1F8"), "Segoe UI")
    InfaGui_ApplyWindowTheme(g.Hwnd)
    return g
}

; Themes every control in an existing Gui according to g_Theme (call right before g.Show())
InfaGui_ThemeAll(g) {
    isLight := InfaGui_IsLight()
    g.BackColor := isLight ? "F8FAFC" : "0C0E14"
    InfaGui_ApplyWindowTheme(g.Hwnd)
    for ctrl in g
        InfaGui_StyleCtrl(ctrl)
}

; Modern themed InputBox (replaces legacy white Win32 InputBox!)
InfaGui_InputBox(prompt, title, defaultVal := "", width := 450) {
    resObj := { Result: "Cancel", Value: "" }
    isLight := InfaGui_IsLight()
    IG := InfaGui_Create(title, "+AlwaysOnTop -MinimizeBox", 18, 16)
    IG.Add("Text", "xm w" width " c" (isLight ? "334155" : "B4BDD0"), prompt)
    Edt := IG.Add("Edit", "xm y+10 w" width " Background" (isLight ? "FFFFFF" : "191F2E") " c" (isLight ? "0F172A" : "EEF1F8"), defaultVal)
    btnW := 115
    BtnCancel := IG.Add("Button", "xm+" (width - btnW*2 - 8) " y+14 w" btnW " h30", L("Annulla", "Cancel"))
    BtnOk     := IG.Add("Button", "x+8 yp w" btnW " h30 Default", L("Conferma", "OK"))

    DoOk(*) {
        resObj.Result := "OK"
        resObj.Value := Edt.Value
        IG.Destroy()
    }
    DoCancel(*) {
        IG.Destroy()
    }
    BtnOk.OnEvent("Click", DoOk)
    BtnCancel.OnEvent("Click", DoCancel)
    IG.OnEvent("Escape", DoCancel)
    IG.OnEvent("Close", DoCancel)

    InfaGui_ThemeAll(IG)
    IG.Show()
    Edt.Focus()
    WinWaitClose("ahk_id " IG.Hwnd)
    return resObj
}

; Modern themed Scrollable Output Modal (with Copy button)
InfaGui_TextModal(title, content, width := 560, height := 360) {
    isLight := InfaGui_IsLight()
    TG := InfaGui_Create(title, "+AlwaysOnTop -MinimizeBox +Resize", 16, 14)
    TG.SetFont("s9.5 c" (isLight ? "0F172A" : "EEF1F8"), "Consolas")
    Edt := TG.Add("Edit", "xm w" width " h" height " ReadOnly Multi VScroll HScroll Background" (isLight ? "FFFFFF" : "131722") " c" (isLight ? "0F172A" : "EEF1F8"), content)
    TG.SetFont("s9.5 c" (isLight ? "0F172A" : "EEF1F8"), "Segoe UI")
    BtnCopy := TG.Add("Button", "xm y+12 w135 h30", L("📋 Copia Output", "📋 Copy Output"))
    BtnClose := TG.Add("Button", "x+8 yp w100 h30 Default", L("Chiudi", "Close"))

    BtnCopy.OnEvent("Click", (*) => (A_Clipboard := Edt.Value, Toast(L("📋 Copiato negli appunti!", "📋 Copied to clipboard!"), 1600)))
    BtnClose.OnEvent("Click", (*) => TG.Destroy())
    TG.OnEvent("Escape", (*) => TG.Destroy())
    TG.OnEvent("Close", (*) => TG.Destroy())

    InfaGui_ThemeAll(TG)
    TG.Show()
}

; Modern themed floating Toast (bottom-right, never steals focus, guaranteed auto-dismiss!)
Toast(msg, durationMs := 0, forceShow := false) {
    global g_InfaToastGui, g_InfaNotifyGui, g_ToastDurationMs
    static activeTimerFn := ""
    if IsObject(activeTimerFn) {
        try SetTimer(activeTimerFn, 0)
        activeTimerFn := ""
    }
    try {
        if IsObject(g_InfaToastGui) {
            g_InfaToastGui.Destroy()
            g_InfaToastGui := ""
        }
    }
    if (Trim(msg) = "")
        return
    if (!forceShow && !InfaGui_IsNotifyAllowed("toast"))
        return
    try {
        isLight := InfaGui_IsLight()
        tg := Gui("+AlwaysOnTop -Caption +ToolWindow +E0x20 +Border", "InfaToast")
        tg.BackColor := isLight ? "FFFFFF" : "171C2B"
        tg.MarginX := 14, tg.MarginY := 10
        fg := isLight ? "0F172A" : "EEF1F8"
        tg.SetFont("s9.5 c" fg " Semibold", "Segoe UI")

        ; Auto-wrap long toast messages cleanly (in AHK v2 Text controls wrap automatically when wNNN is set)
        maxLineLen := 0
        for lineTxt in StrSplit(msg, "`n", "`r") {
            if (StrLen(lineTxt) > maxLineLen)
                maxLineLen := StrLen(lineTxt)
        }
        txtOpts := (maxLineLen > 46) ? ("w345 c" fg) : ("c" fg)
        tg.Add("Text", txtOpts, msg)

        InfaGui_ApplyWindowTheme(tg.Hwnd)
        tg.Show("AutoSize Hide")

        ; If an interactive notification is currently visible, stack the toast cleanly beside it
        stackOff := 0
        try {
            if (IsSet(g_InfaNotifyGui) && IsObject(g_InfaNotifyGui) && DllCall("IsWindowVisible", "Ptr", g_InfaNotifyGui.Hwnd)) {
                rcN := Buffer(16, 0)
                if DllCall("GetWindowRect", "Ptr", g_InfaNotifyGui.Hwnd, "Ptr", rcN) {
                    nh := NumGet(rcN, 12, "Int") - NumGet(rcN, 4, "Int")
                    if (nh > 0)
                        stackOff := nh + 10
                }
            }
        }
        if !InfaGui_PositionPopup(tg.Hwnd, stackOff)
            tg.Show("NoActivate")

        prefMs := (IsSet(g_ToastDurationMs) && g_ToastDurationMs >= 1000) ? g_ToastDurationMs : 3000
        effMs := (durationMs > 3500) ? Max(prefMs, durationMs) : prefMs
        g_InfaToastGui := tg
        activeTimerFn := InfaToast_DestroyObj.Bind(tg)
        SetTimer(activeTimerFn, -Abs(effMs))
    } catch {
        prefMs := (IsSet(g_ToastDurationMs) && g_ToastDurationMs >= 1000) ? g_ToastDurationMs : 3000
        effMs := (durationMs > 3500) ? Max(prefMs, durationMs) : prefMs
        ToolTip(msg)
        SetTimer(() => ToolTip(), -Abs(effMs))
    }
}

InfaToast_DestroyObj(tgObj) {
    global g_InfaToastGui
    try tgObj.Destroy()
    if (g_InfaToastGui = tgObj)
        g_InfaToastGui := ""
    ToolTip()
}

; Interactive clickable desktop notification (themed Dark/Light, never steals focus,
; clicking opens/focuses the ALREADY-OPEN InfaHub-AHK --app window on targetApp — never a new browser tab!)
InfaGui_Notify(title, body, targetApp := "focus", durationMs := 0, category := "general", forceShow := false) {
    global g_InfaNotifyGui, g_NotifyDurationMs
    static activeNotifyTimer := ""

    if (!forceShow && !InfaGui_IsNotifyAllowed(category))
        return

    if IsObject(activeNotifyTimer) {
        try SetTimer(activeNotifyTimer, 0)
        activeNotifyTimer := ""
    }
    try {
        if (IsSet(g_InfaNotifyGui) && IsObject(g_InfaNotifyGui)) {
            g_InfaNotifyGui.Destroy()
            g_InfaNotifyGui := ""
        }
    }

    try {
        isLight := InfaGui_IsLight()
        ng := Gui("+AlwaysOnTop -Caption +ToolWindow +Border", "InfaHubNotify")
        ng.BackColor := isLight ? "FFFFFF" : "151926"
        ng.MarginX := 15, ng.MarginY := 12

        fgTitle := isLight ? "0F172A" : "EEF1F8"
        fgBody  := isLight ? "334155" : "B4BDD0"
        fgHint  := isLight ? "4F46E5" : "8B9AFF"
        fgClose := isLight ? "64748B" : "7B849B"

        ng.SetFont("s9.5 c" fgTitle " Bold", "Segoe UI")
        lblTitle := ng.Add("Text", "xm ym w298 Section", title)

        ng.SetFont("s8.5 c" fgBody " Norm", "Segoe UI")
        lblBody := ng.Add("Text", "xs y+6 w326", body)

        ng.SetFont("s8 c" fgHint " Semibold", "Segoe UI")
        lblHint := ng.Add("Text", "xs y+8 w326", L("👉 Clicca per aprire in InfaHub-AHK", "👉 Click to open in InfaHub-AHK"))

        ng.SetFont("s9 c" fgClose " Bold", "Segoe UI")
        lblClose := ng.Add("Text", "xs+304 ys-1 w22 Right", "✕")

        InfaGui_ApplyWindowTheme(ng.Hwnd)

        DismissNotify(*) {
            global g_InfaNotifyGui
            if IsObject(activeNotifyTimer) {
                try SetTimer(activeNotifyTimer, 0)
                activeNotifyTimer := ""
            }
            try ng.Destroy()
            if (IsSet(g_InfaNotifyGui) && g_InfaNotifyGui = ng)
                g_InfaNotifyGui := ""
        }

        OpenTarget(*) {
            DismissNotify()
            app := (targetApp != "") ? targetApp : "focus"
            sse := '{"app":"' WebUi_JsonEscape(app) '"}'
            WebUi_OpenHub(app, "", sse)
        }

        lblClose.OnEvent("Click", DismissNotify)
        lblTitle.OnEvent("Click", OpenTarget)
        lblBody.OnEvent("Click", OpenTarget)
        lblHint.OnEvent("Click", OpenTarget)

        ng.Show("AutoSize Hide")
        if !InfaGui_PositionPopup(ng.Hwnd, 0)
            ng.Show("NoActivate")

        prefNotifyMs := (IsSet(g_NotifyDurationMs) && g_NotifyDurationMs >= 3000) ? g_NotifyDurationMs : 8000
        g_InfaNotifyGui := ng
        activeNotifyTimer := DismissNotify
        SetTimer(activeNotifyTimer, -Abs(prefNotifyMs))
    } catch {
        Toast(title "`n" body, 4500, forceShow)
    }
}


; Legge la lista completa di Main.ahk + tutti i file #Include esistenti
GetSuiteScriptPaths() {
    paths := [A_ScriptFullPath]
    seen := Map(StrLower(A_ScriptFullPath), true)

    try {
        content := FileRead(A_ScriptFullPath, "UTF-8")
        Loop Parse, content, "`n", "`r" {
            if RegExMatch(A_LoopField, 'i)^\s*#Include\s+(?:\*i\s+)?["\x27]?([^"\x27;]+?)["\x27]?\s*(?:;.*)?$', &m) {
                rel := Trim(m[1])
                full := InStr(rel, ":\") ? rel : A_ScriptDir "\" rel
                key := StrLower(full)
                if FileExist(full) && !seen.Has(key) {
                    paths.Push(full)
                    seen[key] := true
                }
            }
        }
    }
    return paths
}

; Copia il testo selezionato preservando la clipboard precedente (anche immagini/file)
CopySelectedText(&outText, timeoutSec := 1) {
    savedClip := ClipboardAll()
    A_Clipboard := ""
    Send("^c")
    ok := ClipWait(timeoutSec)
    outText := ok ? A_Clipboard : ""
    A_Clipboard := savedClip
    return ok && (outText != "")
}

; Trasforma il testo selezionato tramite una callback e lo reincolla preservando la clipboard
TransformSelection(transformFn, toastPrefix := "") {
    savedClip := ClipboardAll()
    A_Clipboard := ""
    Send("^c")
    if !ClipWait(1) {
        A_Clipboard := savedClip
        Toast(L("⚠️ Nessun testo selezionato!", "⚠️ No text selected!"))
        return false
    }

    originalText := A_Clipboard
    try {
        newText := transformFn(originalText)
    } catch as err {
        A_Clipboard := savedClip
        Toast(L("⚠️ Errore: ", "⚠️ Error: ") err.Message, 2500)
        return false
    }

    if (newText == "") {
        A_Clipboard := savedClip
        return false
    }

    A_Clipboard := newText
    if ClipWait(1) {
        Send("^v")
        Sleep(160)
    }
    A_Clipboard := savedClip

    if (toastPrefix != "")
        Toast(toastPrefix . newText)
    return true
}

; Incolla un blocco di testo istantaneamente via clipboard preservando il contenuto precedente
PasteTextClean(text) {
    savedClip := ClipboardAll()
    A_Clipboard := text
    if ClipWait(1) {
        Send("^v")
        Sleep(180)
    }
    A_Clipboard := savedClip
}

; Codifica una stringa per URL (UTF-8)
UriEncode(str) {
    out := ""
    buf := Buffer(StrPut(str, "UTF-8"))
    len := StrPut(str, buf, "UTF-8") - 1
    Loop len {
        b := NumGet(buf, A_Index - 1, "UChar")
        ch := Chr(b)
        if (b >= 0x30 && b <= 0x39) || (b >= 0x41 && b <= 0x5A) || (b >= 0x61 && b <= 0x7A)
            || ch = "-" || ch = "_" || ch = "." || ch = "~" {
            out .= ch
        } else if (b = 0x20) {
            out .= "%20"
        } else {
            out .= Format("%{:02X}", b)
        }
    }
    return out
}

; Decodifica una stringa URL-encoded (gestisce UTF-8 e "+")
UriDecode(str, plusAsSpace := false) {
    if plusAsSpace
        str := StrReplace(str, "+", " ")

    bytes := []
    i := 1
    len := StrLen(str)
    while (i <= len) {
        ch := SubStr(str, i, 1)
        if (ch = "%" && i + 2 <= len && RegExMatch(SubStr(str, i + 1, 2), "^[0-9A-Fa-f]{2}$")) {
            bytes.Push(Integer("0x" SubStr(str, i + 1, 2)))
            i += 3
        } else {
            tmpBuf := Buffer(StrPut(ch, "UTF-8"))
            tmpLen := StrPut(ch, tmpBuf, "UTF-8") - 1
            Loop tmpLen
                bytes.Push(NumGet(tmpBuf, A_Index - 1, "UChar"))
            i++
        }
    }

    if (bytes.Length = 0)
        return ""

    outBuf := Buffer(bytes.Length + 1, 0)
    for idx, b in bytes
        NumPut("UChar", b, outBuf, idx - 1)
    return StrGet(outBuf, bytes.Length, "UTF-8")
}

; Trova l'eseguibile di VS Code
FindVSCodeExe() {
    candidates := [
        "C:\Users\" A_UserName "\AppData\Local\Programs\Microsoft VS Code\Code.exe",
        "C:\Program Files\Microsoft VS Code\Code.exe",
        "C:\Program Files (x86)\Microsoft VS Code\Code.exe"
    ]
    for path in candidates {
        if FileExist(path)
            return path
    }
    return "code"
}

; Apre un file o cartella in VS Code (con supporto opzionale al numero di riga)
OpenInVSCode(targetPath, lineNum := 0) {
    exe := FindVSCodeExe()
    safeExe := InStr(exe, " ") ? '"' exe '"' : exe
    if (lineNum > 0)
        Run(safeExe ' -r -g "' targetPath '":' lineNum)
    else
        Run(safeExe ' "' targetPath '"')
}

; Restituisce il percorso della cartella attiva (o elemento selezionato) in Esplora File
GetActiveExplorerPath(preferSelected := false) {
    if !WinActive("ahk_class CabinetWClass")
        return ""
    hwnd := WinExist("A")
    try {
        for window in ComObject("Shell.Application").Windows {
            if (window.hwnd == hwnd) {
                if (preferSelected) {
                    sel := window.Document.SelectedItems()
                    if (sel.Count > 0)
                        return sel.Item(0).Path
                }
                return window.Document.Folder.Self.Path
            }
        }
    }
    return ""
}

; Cerca una cartella/workspace di VS Code leggendo storage.json senza rubare il focus
FindVSCodeFolderFromStorage(wsNameTitle) {
    if (wsNameTitle = "")
        return ""
    storagePath := A_AppData "\Code\User\globalStorage\storage.json"
    if !FileExist(storagePath)
        return ""

    try content := FileRead(storagePath, "UTF-8")
    catch
        return ""

    pos := 1
    targetLower := StrLower(wsNameTitle)
    while RegExMatch(content, 'i)"file:///([^"]+)"', &m, pos) {
        pos := m.Pos + m.Len
        decoded := UriDecode(m[1], false)
        winPath := StrReplace(decoded, "/", "\")
        winPath := RTrim(winPath, "\")
        SplitPath(winPath, &baseName, , , &nameNoExt)
        if (StrLower(baseName) = targetLower || StrLower(nameNoExt) = targetLower) {
            if DirExist(winPath) || FileExist(winPath)
                return winPath
        }
    }
    return ""
}

; Estrae la cartella radice del progetto dalla finestra di VS Code indicata
; 1) Prima prova storage.json (istantaneo, zero focus stealing, funziona anche su Welcome)
; 2) Fallback con +!c se necessario
GetVSCodeProjectPath(hwnd, allowFocusFallback := true) {
    winTitle := WinGetTitle(hwnd)
    titleParts := StrSplit(winTitle, " - ")
    wsNameTitle := ""
    if (titleParts.Length >= 2) {
        wsNameTitle := titleParts[titleParts.Length - 1]
        if (wsNameTitle = "Visual Studio Code" && titleParts.Length >= 3)
            wsNameTitle := titleParts[titleParts.Length - 2]
        wsNameTitle := Trim(RegExReplace(wsNameTitle, "\s*\[.*?\]|\s*\(.*?\)", ""))
    }

    ; Tentativo 1: storage.json (nessun cambio focus)
    fromStorage := FindVSCodeFolderFromStorage(wsNameTitle)
    if (fromStorage != "")
        return fromStorage

    if !allowFocusFallback
        return ""

    ; Tentativo 2: fallback Copy Path (+!c)
    WinActivate(hwnd)
    Sleep(150)

    savedClip := ClipboardAll()
    A_Clipboard := ""
    Send("+!c")
    copiedPath := ClipWait(0.8) ? A_Clipboard : ""
    A_Clipboard := savedClip

    extractedPath := ""
    if (copiedPath != "" && wsNameTitle != "") {
        pos := InStr(copiedPath, "\" wsNameTitle "\")
        if (pos > 0) {
            extractedPath := SubStr(copiedPath, 1, pos + StrLen(wsNameTitle))
        } else {
            pos2 := InStr(copiedPath, "\" wsNameTitle)
            if (pos2 > 0 && (pos2 + StrLen(wsNameTitle)) == StrLen(copiedPath))
                extractedPath := copiedPath
        }
    }

    if (extractedPath == "" && copiedPath != "") {
        if InStr(FileExist(copiedPath), "D")
            extractedPath := copiedPath
        else {
            SplitPath(copiedPath, , &outDir)
            extractedPath := outDir
        }
    }
    return extractedPath
}

; Esegue un comando shell nascosto e restituisce { ExitCode, Output }
RunCmdCapture(cmd, workDir := "") {
    tmpOut := A_Temp "\ahk_cmd_" A_TickCount ".txt"
    fullCmd := A_ComSpec ' /c "' cmd ' > "' tmpOut '" 2>&1"'
    exitCode := RunWait(fullCmd, workDir != "" ? workDir : A_WorkingDir, "Hide")
    output := ""
    if FileExist(tmpOut) {
        try output := FileRead(tmpOut, "UTF-8")
        try FileDelete(tmpOut)
    }
    return { ExitCode: exitCode, Output: Trim(output, " `t`r`n") }
}

; Mappa condivisa dei prefissi Obsidian (Inbox e Daily Journal)
GetObsidianPrefixMap() {
    static prefixMap := Map(
        "idea:",  "💡",
        "bug:",   "🐛",
        "feat:",  "🚀",
        "epi:",   "📚",
        "uni:",   "🧬",
        "study:", "🧠",
        "res:",   "🔍",
        "css:",   "🎨",
        "ui:",    "🎨",
        "ref:",   "🧹",
        "org:",   "📅",
        "ev:",    "⚡",
        "buy:",   "🛒",
        "task:",  "☑️",
        "todo:",  "⏳"
    )
    return prefixMap
}
