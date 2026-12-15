; ==============================================================================
; INFAHUB-AHK COMMAND PALETTE (Classic Fallback + Web Bridge) (v6 Gestore Conflitti + Launch senza chiusura)
; Modulo incluso da Main.ahk - Non avviare direttamente!
; Scorciatoia: Ctrl + Win + Alt + A
; ==============================================================================

global g_OneGui := ""
global g_OneGuiState := Map()
global g_OneGuiCollapsed := Map()
global g_OneGuiCapturing := false
global g_OneGuiCaptureHook := ""
global g_OneGuiCapturedMouse := ""

; GROUP: InfaHub-AHK Core
^#!a::OneGui_ShowWeb() ; Open InfaHub-AHK Command Center (Modern WebUI)
^#a::OneGui_ShowWeb() ; Quick Open InfaHub-AHK -> Commands
!+c::WebUi_OpenHub("settings", "", '{"app":"settings"}') ; Open InfaHub-AHK -> Settings & Backup
!+b::Dev_RunManualBackup() ; Run 1-Click Suite Backup (.zip + optional Cloud sync)
^#i::InfaHub_ImportAhkScript() ; Import an external .ahk script dynamically into InfaHub-AHK
^!r::InfaHub_Reload() ; Reload InfaHub-AHK
^#!Esc::InfaHub_ExitAhk() ; Exit InfaHub-AHK (AHK script only)
^#!q::InfaHub_ShutdownAll() ; Full Shutdown InfaHub-AHK (AHK + WebUI window + local Node.js server)

; GROUP: InfaHub-AHK Workspaces
!+p::Prod_ShowHub("tasks") ; Open InfaHub-AHK -> Productivity: Tasks (List, Kanban, Calendar)
#!y::Prod_ShowHub("watchlist") ; Open InfaHub-AHK -> Productivity: Watchlist & Research
^+t::Focus_ShowHub() ; Open InfaHub-AHK -> Productivity: Focus Timer & Tracker
!+m::Media_ShowHub() ; Open InfaHub-AHK -> Media & Streaming Hub
!+d::Dev_ShowMonitorHub() ; Open InfaHub-AHK -> Devices & Services Monitor
!+s::Dev_ShowShellHub() ; Open InfaHub-AHK -> Shell & SSH Manager ($PROFILE + ~/.ssh/config)
!+h::System_ShowPcHub() ; Open InfaHub-AHK -> PC, Processes, Disks & Battery Health

InfaHub_Reload() {
    Toast(L("🔄 Ricarico InfaHub-AHK...", "🔄 Reloading InfaHub-AHK..."), 700)
    Sleep(350)
    Reload()
}

InfaHub_ExitAhk() {
    if (MsgBox(L("Vuoi chiudere InfaHub-AHK?", "Close InfaHub-AHK?"), L("Conferma chiusura", "Confirm Exit"), "YesNo Icon? 262144") = "Yes")
        ExitApp()
}

InfaHub_ShutdownAll(skipConfirm := false) {
    if !skipConfirm {
        ans := MsgBox(
            L("Vuoi chiudere completamente InfaHub-AHK (AHK + finestra WebUI + server locale)?",
              "Shut down InfaHub-AHK completely (AHK + WebUI window + local server)?"),
            "InfaHub-AHK", "YesNo Icon? 262144"
        )
        if (ans != "Yes")
            return
    }
    try WebUi_Http("POST", "/api/shutdown", "", 600)
    try {
        for hwnd in WinGetList() {
            t := ""
            try t := WinGetTitle("ahk_id " hwnd)
            if (InStr(t, "InfaHub-AHK") && WinGetProcessName("ahk_id " hwnd) ~= "i)^(chrome|msedge|brave)\.exe$")
                WinClose("ahk_id " hwnd)
        }
    }
    ExitApp()
}

InfaHub_ImportAhkScript() {
    srcFile := FileSelect(3, A_Desktop, L("Seleziona uno script .ahk da importare in InfaHub-AHK", "Select an .ahk script to import into InfaHub-AHK"), "AutoHotkey Scripts (*.ahk)")
    if (srcFile = "")
        return
    SplitPath(srcFile, &fileName)

    ; Scan existing subfolders inside InfaHub-AHK
    folders := ["modules", "private"]
    Loop Files, A_ScriptDir "\*", "D" {
        fn := A_LoopFileName
        if (fn ~= "i)^(\.git|config|webui|docs|node_modules|core)$")
            continue
        found := false
        for ex in folders
            if (StrLower(ex) = StrLower(fn))
                found := true
        if !found
            folders.Push(fn)
    }

    IG := InfaGui_Create(L("📥 Importa Script .ahk — InfaHub-AHK", "📥 Import .ahk Script — InfaHub-AHK"), "+AlwaysOnTop -MinimizeBox", 18, 16)
    IG.Add("Text", "xm w420", L("File selezionato: ", "Selected file: ") fileName)
    IG.Add("Text", "xm y+10 w420", L("Cartella di destinazione (esistente):", "Destination folder (existing):"))
    DDL := IG.Add("DropDownList", "xm y+4 w420 Choose1", folders)
    IG.Add("Text", "xm y+10 w420", L("Oppure crea una nuova cartella (opzionale):", "Or create a new folder (optional):"))
    EdtNew := IG.Add("Edit", "xm y+4 w420")
    ChkInclude := IG.Add("Checkbox", "xm y+10 Checked", L("Aggiungi automaticamente #Include in Main.ahk e ricarica", "Automatically add #Include to Main.ahk and reload"))
    BtnCancel := IG.Add("Button", "xm+196 y+14 w108 h30", L("Annulla", "Cancel"))
    BtnImport := IG.Add("Button", "x+8 yp w108 h30 Default", L("📥 Importa", "📥 Import"))

    DoImport(*) {
        targetFolder := Trim(EdtNew.Value) != "" ? RegExReplace(Trim(EdtNew.Value), '[\\/:*?"<>|]', "") : DDL.Text
        if (targetFolder = "")
            return Toast(L("⚠️ Cartella non valida!", "⚠️ Invalid folder name!"), 1800)
        destDir := A_ScriptDir "\" targetFolder
        if !DirExist(destDir)
            DirCreate(destDir)
        if (StrLower(targetFolder) = "core") {
            MsgBox(L("La cartella 'core' è riservata al sistema. Scegli un'altra cartella (es. modules o private).", "The 'core' folder is reserved for system files. Pick another folder (e.g. modules or private)."), "InfaHub-AHK", "Icon! 262144 Owner" IG.Hwnd)
            return
        }
        destFile := destDir "\" fileName
        isSameFile := (StrLower(RTrim(srcFile, "\")) = StrLower(RTrim(destFile, "\")))
        if (!isSameFile) {
            if FileExist(destFile) {
                if (MsgBox(L("Il file '" fileName "' esiste già in '" targetFolder "'. Sovrascrivere?", "File '" fileName "' already exists in '" targetFolder "'. Overwrite?"), "InfaHub-AHK", "YesNo Icon! 262144 Owner" IG.Hwnd) != "Yes")
                    return
            }
            try {
                FileCopy(srcFile, destFile, 1)
            } catch as err {
                try {
                    rawSrc := FileRead(srcFile, "UTF-8")
                    if FileExist(destFile)
                        FileDelete(destFile)
                    FileAppend(rawSrc, destFile, "UTF-8")
                } catch as err2 {
                    MsgBox(L("Errore copia file:`n", "File copy error:`n") err2.Message, "InfaHub-AHK", "IconX 262144 Owner" IG.Hwnd)
                    return
                }
            }
        }
        if (ChkInclude.Value) {
            relInc := targetFolder "\" fileName
            incLine := (StrLower(targetFolder) = "private") ? ('#Include *i "' relInc '"') : ('#Include "' relInc '"')
            mainFile := A_ScriptDir "\Main.ahk"
            mRaw := FileRead(mainFile, "UTF-8")
            if !InStr(mRaw, relInc) {
                FileAppend("`r`n" incLine "`r`n", mainFile, "UTF-8")
            }
        }
        IG.Destroy()
        Toast(L("✅ Importato " fileName " in " targetFolder "\! Ricarico...", "✅ Imported " fileName " into " targetFolder "\! Reloading..."), 2200)
        if (ChkInclude.Value) {
            Sleep(500)
            Reload()
        }
    }

    BtnImport.OnEvent("Click", DoImport)
    BtnCancel.OnEvent("Click", (*) => IG.Destroy())
    IG.OnEvent("Escape", (*) => IG.Destroy())
    IG.OnEvent("Close", (*) => IG.Destroy())
    InfaGui_ThemeAll(IG)
    IG.Show()
}


; Navigazione da tastiera attiva solo quando OneGui è in primo piano
OneGui_IsActive() {
    global g_OneGui
    return IsObject(g_OneGui) && WinExist("ahk_id " g_OneGui.Hwnd) && WinActive("ahk_id " g_OneGui.Hwnd)
}

OneGui_IsSearchFocused() {
    global g_OneGui
    if !OneGui_IsActive()
        return false
    try return g_OneGui.FocusedCtrl == g_OneGui["SearchBox"]
    return false
}

OneGui_IsCapturing() {
    global g_OneGuiCapturing
    return g_OneGuiCapturing
}

; Cattura rotellina / click centrale anche mentre gli altri shortcut sono sospesi
#SuspendExempt
#HotIf OneGui_IsCapturing()
*WheelUp::OneGui_CaptureMouseKey("ScrollUp") ;;; Cattura mouse interna GUI
*WheelDown::OneGui_CaptureMouseKey("ScrollDown") ;;; Cattura mouse interna GUI
*MButton::OneGui_CaptureMouseKey("MClick") ;;; Cattura mouse interna GUI
#HotIf
#SuspendExempt False

OneGui_CaptureMouseKey(btnName) {
    global g_OneGuiCapturedMouse, g_OneGuiCaptureHook
    mods := ""
    if GetKeyState("Ctrl", "P")
        mods .= "Ctrl+"
    if GetKeyState("Alt", "P")
        mods .= "Alt+"
    if GetKeyState("Shift", "P")
        mods .= "Shift+"
    if GetKeyState("LWin", "P") || GetKeyState("RWin", "P")
        mods .= "Win+"
    g_OneGuiCapturedMouse := mods btnName
    if IsObject(g_OneGuiCaptureHook)
        try g_OneGuiCaptureHook.Stop()
}

#HotIf OneGui_IsActive() && OneGui_IsSearchFocused() && !OneGui_IsCapturing()
Down::OneGui_FocusListFirstRow() ;;; Navigazione interna GUI
#HotIf

#HotIf OneGui_IsActive() && !OneGui_IsCapturing()
Enter::OneGui_HandleEnter() ;;; Navigazione interna GUI
^f::OneGui_FocusSearch() ;;; Navigazione interna GUI
^k::OneGui_TriggerCapture() ;;; Navigazione interna GUI
^e::OneGui_TriggerEditCode() ;;; Navigazione interna GUI
F5::Reload() ;;; Navigazione interna GUI
#HotIf

OneGui_FocusSearch() {
    global g_OneGui
    if !OneGui_IsActive()
        return
    g_OneGui["SearchBox"].Focus()
    Send("^a")
}

OneGui_FocusListFirstRow() {
    global g_OneGui, g_OneGuiState
    if !OneGui_IsActive()
        return
    LV := g_OneGui["MainLV"]
    lvMap := g_OneGuiState["LVMap"]
    LV.Focus()
    targetRow := 1
    Loop LV.GetCount() {
        if lvMap.Has(A_Index) && !lvMap[A_Index].isHeader && !lvMap[A_Index].isInfo {
            targetRow := A_Index
            break
        }
    }
    if (LV.GetCount() >= targetRow) {
        LV.Modify(0, "-Select -Focus")
        LV.Modify(targetRow, "Select Focus Vis")
    }
}

OneGui_HandleEnter() {
    global g_OneGuiState
    if !OneGui_IsActive()
        return
    fn := g_OneGuiState.Has("OnEnter") ? g_OneGuiState["OnEnter"] : ""
    if IsObject(fn)
        fn()
}

OneGui_TriggerEditCode() {
    global g_OneGuiState
    if !OneGui_IsActive()
        return
    fn := g_OneGuiState.Has("OnEditCode") ? g_OneGuiState["OnEditCode"] : ""
    if IsObject(fn)
        fn()
}

OneGui_TriggerCapture() {
    global g_OneGuiState
    if !OneGui_IsActive()
        return
    fn := g_OneGuiState.Has("OnCapture") ? g_OneGuiState["OnCapture"] : ""
    if IsObject(fn)
        fn()
}

; Formatta la stringa di #HotIf in un badge compatto e leggibile
OneGui_FormatContext(expr) {
    if (expr = "")
        return "Global"
    if InStr(expr, "Code.exe")
        return "VS Code"
    if InStr(expr, "CabinetWClass") && InStr(expr, "#32770")
        return "Explorer/Dialog"
    if InStr(expr, "CabinetWClass")
        return "Explorer"
    if InStr(expr, "chrome.exe") && InStr(expr, "obs")
        return "Chrome (OBS)"
    if InStr(expr, "chrome.exe")
        return "Chrome"
    if InStr(expr, "Obsidian.exe")
        return "Obsidian"
    if InStr(expr, "MouseIsOverTaskbar")
        return "Taskbar"
    if InStr(expr, "!ProcessExist") && InStr(expr, "obs")
        return "No OBS"
    return StrLen(expr) > 18 ? SubStr(expr, 1, 16) ".." : expr
}

; Normalizza il nome di un singolo tasto per confronto canonico
OneGui_NormalizeKeyToken(k) {
    k := StrLower(Trim(k))
    static aliasMap := Map(
        "esc", "escape",
        "del", "delete",
        "ins", "insert",
        "return", "enter",
        "bs", "backspace",
        "wheelup", "scrollup",
        "wheeldown", "scrolldown",
        "mbutton", "mclick",
        "lbutton", "lclick",
        "rbutton", "rclick",
        "numpadadd", "numpad+",
        "numpadsub", "numpad-",
        "numpaddiv", "numpad/",
        "numpadmult", "numpad*",
        "numpaddot", "numpad.",
        "spazio", "space"
    )
    return aliasMap.Has(k) ? aliasMap[k] : k
}

; Converte una hotkey raw AHK (es. ^!d, !^d, #~LButton, hs:!react) in forma canonica
OneGui_CanonicalizeRaw(hkRaw) {
    if (SubStr(hkRaw, 1, 3) = "hs:")
        return "hs:" StrLower(Trim(SubStr(hkRaw, 4)))

    if InStr(hkRaw, "&") {
        parts := StrSplit(hkRaw, "&")
        return OneGui_NormalizeKeyToken(parts[1]) "&" OneGui_NormalizeKeyToken(parts[2])
    }

    hasCtrl := false, hasAlt := false, hasShift := false, hasWin := false
    idx := 1
    len := StrLen(hkRaw)
    while (idx < len) {
        ch := SubStr(hkRaw, idx, 1)
        if (ch = "^")
            hasCtrl := true
        else if (ch = "!")
            hasAlt := true
        else if (ch = "+")
            hasShift := true
        else if (ch = "#")
            hasWin := true
        else if InStr("<>*~$ ", ch)
            idx := idx
        else
            break
        idx++
    }

    keyNorm := OneGui_NormalizeKeyToken(SubStr(hkRaw, idx))
    out := ""
    if hasCtrl
        out .= "ctrl+"
    if hasAlt
        out .= "alt+"
    if hasShift
        out .= "shift+"
    if hasWin
        out .= "win+"
    return out . keyNorm
}

; Converte una combo leggibile (es. "Win+Alt+D") in forma canonica
OneGui_CanonicalizeHuman(str) {
    s := StrLower(Trim(str))
    if (SubStr(s, 1, 4) = "[hs]")
        return "hs:" Trim(SubStr(s, 5))
    if (SubStr(s, 1, 3) = "hs:")
        return "hs:" Trim(SubStr(s, 4))

    s := RegExReplace(s, "\(\~\)\s*|\*\s*", "")
    s := RegExReplace(s, "(?i)\b[lr]-", "")

    if InStr(s, "&") {
        parts := StrSplit(s, "&")
        return OneGui_NormalizeKeyToken(parts[1]) "&" OneGui_NormalizeKeyToken(parts[2])
    }

    hasCtrl := false, hasAlt := false, hasShift := false, hasWin := false
    keyPart := ""
    parts := StrSplit(s, "+")
    for idx, p in parts {
        tok := Trim(p)
        if (tok = "")
            continue
        if (tok = "ctrl" || tok = "control")
            hasCtrl := true
        else if (tok = "alt")
            hasAlt := true
        else if (tok = "shift")
            hasShift := true
        else if (tok = "win" || tok = "lwin" || tok = "rwin")
            hasWin := true
        else
            keyPart := OneGui_NormalizeKeyToken(tok)
    }

    out := ""
    if hasCtrl
        out .= "ctrl+"
    if hasAlt
        out .= "alt+"
    if hasShift
        out .= "shift+"
    if hasWin
        out .= "win+"
    return out . keyPart
}

; Converte una combo leggibile (es. "Alt+Shift+M") in sintassi AHK raw (es. "!+m")
OneGui_HumanToAhkRaw(str) {
    s := Trim(str)
    if (s = "")
        return ""
    ; Se è già in sintassi AHK raw (inizia con ^ ! + # senza "+Parola")
    if RegExMatch(s, "^[\^!#<>~*$]") && !InStr(s, "+")
        return s

    static revKeyMap := Map(
        "scrollup", "WheelUp",
        "scrolldown", "WheelDown",
        "mclick", "MButton",
        "lclick", "LButton",
        "rclick", "RButton",
        "esc", "Esc",
        "escape", "Esc",
        "space", "Space",
        "spazio", "Space",
        "enter", "Enter",
        "backspace", "BackSpace",
        "left", "Left",
        "right", "Right",
        "up", "Up",
        "down", "Down",
        "numpad+", "NumpadAdd",
        "numpad-", "NumpadSub",
        "numpad/", "NumpadDiv",
        "numpad*", "NumpadMult",
        "numpad.", "NumpadDot"
    )

    mods := ""
    keyPart := ""
    parts := StrSplit(s, "+")
    for p in parts {
        tok := StrLower(Trim(p))
        if (tok = "")
            continue
        if (tok = "ctrl" || tok = "control")
            mods .= "^"
        else if (tok = "alt")
            mods .= "!"
        else if (tok = "shift")
            mods .= "+"
        else if (tok = "win" || tok = "lwin" || tok = "rwin")
            mods .= "#"
        else
            keyPart := revKeyMap.Has(tok) ? revKeyMap[tok] : (StrLen(tok) = 1 ? tok : Trim(p))
    }
    return (keyPart != "") ? mods . keyPart : ""
}

; Formatta un tasto catturato da InputHook (EndMods + EndKey) in forma leggibile
OneGui_FormatCapturedKey(endMods, endKey) {
    out := ""
    if InStr(endMods, "^")
        out .= "Ctrl+"
    if InStr(endMods, "#")
        out .= "Win+"
    if InStr(endMods, "!")
        out .= "Alt+"
    if InStr(endMods, "+")
        out .= "Shift+"

    static dispMap := Map(
        "Escape", "Esc",
        "NumpadAdd", "Numpad+",
        "NumpadSub", "Numpad-",
        "NumpadDiv", "Numpad/",
        "NumpadMult", "Numpad*",
        "NumpadDot", "Numpad."
    )
    k := dispMap.Has(endKey) ? dispMap[endKey] : (StrLen(endKey) = 1 ? StrUpper(endKey) : endKey)
    return out . k
}

; Cattura fisica riutilizzabile (sia per Ricerca che per Gestore Conflitti / Riassegna Hotkey)
OneGui_CapturePhysicalCombo(btnCtrl := "", promptMsg := "") {
    global g_OneGuiCapturing, g_OneGuiCaptureHook, g_OneGuiCapturedMouse
    if g_OneGuiCapturing
        return ""

    g_OneGuiCapturing := true
    g_OneGuiCapturedMouse := ""
    oldBtnTxt := IsObject(btnCtrl) ? btnCtrl.Text : ""
    if IsObject(btnCtrl)
        btnCtrl.Text := L("⏺ Premi...", "⏺ Press...")
    Toast(promptMsg != "" ? promptMsg : "⌨️ Premi la combinazione di tasti (o rotellina)`nPremi Esc per annullare", 6000)

    capturedDisplay := ""
    hadWinOrAlt := false

    try {
        Suspend(true)
        ih := InputHook("L1 T6")
        g_OneGuiCaptureHook := ih
        ih.KeyOpt("{All}", "E")
        ih.KeyOpt("{LCtrl}{RCtrl}{LAlt}{RAlt}{LShift}{RShift}{LWin}{RWin}", "-E")
        ih.Start()
        ih.Wait()

        if (g_OneGuiCapturedMouse != "") {
            capturedDisplay := g_OneGuiCapturedMouse
            hadWinOrAlt := InStr(capturedDisplay, "Win+") || InStr(capturedDisplay, "Alt+")
        } else if (ih.EndReason = "EndKey") {
            if (ih.EndKey = "Escape" && ih.EndMods = "") {
                capturedDisplay := ""
            } else {
                hadWinOrAlt := InStr(ih.EndMods, "#") || InStr(ih.EndMods, "!")
                capturedDisplay := OneGui_FormatCapturedKey(ih.EndMods, ih.EndKey)
            }
        }
    } finally {
        g_OneGuiCapturing := false
        g_OneGuiCaptureHook := ""
        Suspend(false)
        if IsObject(btnCtrl)
            try btnCtrl.Text := oldBtnTxt
        ToolTip()
    }

    if hadWinOrAlt
        Send("{Blind}{vkE8}")

    return capturedDisplay
}

; Converte correttamente una hotkey raw in formato leggibile
OneGui_FormatHotkeyDisplay(hkRaw) {
    if (SubStr(hkRaw, 1, 3) = "hs:")
        return "[hs] " SubStr(hkRaw, 4)

    static keyMap := Map(
        "WheelUp", "ScrollUp",
        "WheelDown", "ScrollDown",
        "MButton", "MClick",
        "LButton", "LClick",
        "RButton", "RClick",
        "NumpadAdd", "Numpad+",
        "NumpadSub", "Numpad-",
        "NumpadDiv", "Numpad/",
        "NumpadMult", "Numpad*",
        "NumpadDot", "Numpad."
    )

    if InStr(hkRaw, "&") {
        parts := StrSplit(hkRaw, "&")
        outParts := []
        for p in parts
            outParts.Push(OneGui_FormatHotkeyDisplay(Trim(p)))
        return outParts[1] " & " outParts[2]
    }

    prefixOut := ""
    idx := 1
    len := StrLen(hkRaw)
    while (idx <= len) {
        ch := SubStr(hkRaw, idx, 1)
        if (idx = len)
            break
        if (ch = "^")
            prefixOut .= "Ctrl+"
        else if (ch = "!")
            prefixOut .= "Alt+"
        else if (ch = "+")
            prefixOut .= "Shift+"
        else if (ch = "#")
            prefixOut .= "Win+"
        else if (ch = "<")
            prefixOut .= "L-"
        else if (ch = ">")
            prefixOut .= "R-"
        else if (ch = "*")
            prefixOut .= "* "
        else if (ch = "~")
            prefixOut .= "(~) "
        else if (ch = "$")
            prefixOut .= ""
        else
            break
        idx++
    }

    keyName := SubStr(hkRaw, idx)
    if keyMap.Has(keyName)
        keyName := keyMap[keyName]
    else if (StrLen(keyName) = 1)
        keyName := StrUpper(keyName)

    return prefixOut . keyName
}

; Estrae il commento inline AHK (richiede almeno uno spazio/tab prima del ';')
OneGui_ExtractComment(line, searchFromPos := 1) {
    tail := SubStr(line, searchFromPos)
    if RegExMatch(tail, "\s+;\s*(.+)$", &cm)
        return Trim(cm[1])
    return ""
}

; Estrae il corpo di una hotstring senza commento inline, per renderlo ricercabile
OneGui_ExtractHotstringBody(line, afterPos) {
    tail := SubStr(line, afterPos)
    body := RegExReplace(tail, "\s+;.*$", "")
    return Trim(body)
}

; Calcola il nome cartella relativo rispetto ad InfaHub-AHK (o esterni\ se fuori cartella)
OneGui_GetFolderInfo(fullPath) {
    rootPrefix := StrLower(RTrim(A_ScriptDir, "\") "\")
    fullLow := StrLower(fullPath)
    SplitPath(fullPath, , &parentDir)

    if (InStr(fullLow, rootPrefix) = 1) {
        relPath := SubStr(fullPath, StrLen(rootPrefix) + 1)
        SplitPath(relPath, , &relDir)
        if (relDir = "")
            return { Key: "(root)", Label: "(root)", FullDir: A_ScriptDir, IsExternal: false }
        return { Key: relDir, Label: relDir, FullDir: parentDir, IsExternal: false }
    }

    SplitPath(parentDir, &extFolderName)
    lbl := "esterni\" (extFolderName != "" ? extFolderName : "altro")
    return { Key: "zzz_" lbl, Label: lbl, FullDir: parentDir, IsExternal: true }
}

; Ordinamento generico con comparatore custom cmpFn(a, b)
OneGui_SortBy(arr, cmpFn) {
    Loop arr.Length {
        i := A_Index
        keyItem := arr[i]
        j := i - 1
        while (j >= 1 && cmpFn(arr[j], keyItem) > 0) {
            arr[j + 1] := arr[j]
            j--
        }
        arr[j + 1] := keyItem
    }
    return arr
}

; Carica stato gruppi collassati da Config.ini
OneGui_LoadCollapsedState() {
    global g_OneGuiCollapsed, g_ConfigFile
    g_OneGuiCollapsed := Map()
    try {
        sec := IniRead(g_ConfigFile, "CollapsedGroups", , "")
        Loop Parse, sec, "`n", "`r" {
            if (A_LoopField = "")
                continue
            eq := InStr(A_LoopField, "=")
            if (eq > 0) {
                k := SubStr(A_LoopField, 1, eq - 1)
                v := SubStr(A_LoopField, eq + 1)
                g_OneGuiCollapsed[k] := (v = "1")
            }
        }
    }
}

OneGui_SaveCollapsedState(stateKey, isCollapsed) {
    global g_ConfigFile
    try IniWrite(isCollapsed ? "1" : "0", g_ConfigFile, "CollapsedGroups", stateKey)
}

; Apre The One GUI nella WebUI moderna dell'InfaHub-AHK (con fallback automatico alla GUI classica)
OneGui_ShowWeb() {
    sse := '{"app":"onegui","action":"focus_onegui"}'
    if !WebUi_OpenHub("onegui", "", sse)
        OneGui_ShowClassic()
}

OneGui_ShowClassic() {
    OneGui_Show()
}

OneGui_EscapeForSendEvent(str) {
    out := ""
    Loop Parse, str {
        ch := A_LoopField
        if InStr("!+^#{}", ch)
            out .= "{" ch "}"
        else
            out .= ch
    }
    return out
}

OneGui_ConvertHKToSend(hkLabel) {
    if (SubStr(hkLabel, 1, 3) = "hs:")
        return OneGui_EscapeForSendEvent(SubStr(hkLabel, 4)) " "

    mods := ""
    idx := 1
    len := StrLen(hkLabel)
    while (idx < len) {
        ch := SubStr(hkLabel, idx, 1)
        if InStr("^!+#", ch)
            mods .= ch
        else if InStr("<>*~$ ", ch)
            mods .= ""
        else
            break
        idx++
    }
    key := Trim(SubStr(hkLabel, idx))
    return mods "{" key "}"
}

; Lancia un comando dalla WebUI OneGUI sulla finestra esterna precedente senza chiudere l'Hub
OneGui_BridgeLaunch(hkRaw, hkDisplay := "", ctx := "Global") {
    global g_SkipStatsUntil, g_LastExternalHwnd

    if (hkRaw = "")
        return

    canon := OneGui_CanonicalizeRaw(hkRaw)
    if (canon = "ctrl+alt+win+a") {
        Toast(L("ℹ️ InfaHub-AHK è già aperto!", "ℹ️ InfaHub-AHK is already open!"), 1500)
        return
    }
    if (ctx = "Taskbar") {
        Toast(L("ℹ️ Questo comando si attiva passando il mouse sopra la Taskbar", "ℹ️ Hover over the Taskbar to trigger this command"), 2200)
        return
    }

    targetHwnd := 0
    if (ctx = "VS Code") {
        targetHwnd := WinExist("ahk_exe Code.exe")
        if !targetHwnd {
            Toast(L("⚠️ Apri prima VS Code per avviare questo comando!", "⚠️ Open VS Code first to run this command!"), 2200)
            return
        }
    } else if (ctx = "Explorer" || ctx = "Explorer/Dialog") {
        targetHwnd := WinExist("ahk_class CabinetWClass")
        if !targetHwnd {
            Toast(L("⚠️ Apri prima Esplora File per avviare questo comando!", "⚠️ Open File Explorer first to run this command!"), 2200)
            return
        }
    } else if (ctx = "Obsidian") {
        targetHwnd := WinExist("ahk_exe Obsidian.exe")
        if !targetHwnd {
            Toast(L("⚠️ Apri prima Obsidian per avviare questo comando!", "⚠️ Open Obsidian first to run this command!"), 2200)
            return
        }
    } else if (g_LastExternalHwnd && WinExist("ahk_id " g_LastExternalHwnd)) {
        targetHwnd := g_LastExternalHwnd
    }

    KeyWait("Enter", "T0.25")
    var_Send := OneGui_ConvertHKToSend(hkRaw)
    g_SkipStatsUntil := A_TickCount + 750
    RecordHotkeyUsage(hkRaw)

    if (targetHwnd) {
        try WinActivate("ahk_id " targetHwnd)
        Sleep(100)
    }

    SendLevel(1)
    SendEvent(var_Send)
    SendLevel(0)

    Toast(L("🚀 Comando avviato: ", "🚀 Command launched: ") (hkDisplay != "" ? hkDisplay : hkRaw), 2000)
}

OneGui_Show() {
    global g_OneGui, g_OneGuiState, g_OneGuiCollapsed, g_ConfigFile, g_StatsFile, g_SuppressAutoReload
    global g_LastExternalHwnd

    var_GuiTitle := "InfaHub-AHK — Commands"
    if IsObject(g_OneGui) && WinExist("ahk_id " g_OneGui.Hwnd) {
        if (WinGetMinMax("ahk_id " g_OneGui.Hwnd) = -1 || !WinActive("ahk_id " g_OneGui.Hwnd)) {
            g_OneGui.Restore()
            WinActivate("ahk_id " g_OneGui.Hwnd)
            if (g_OneGuiState.Has("OnRefresh") && IsObject(g_OneGuiState["OnRefresh"]))
                try g_OneGuiState["OnRefresh"]()
            try g_OneGui["SearchBox"].Focus()
        } else {
            g_OneGui.Destroy()
            g_OneGui := ""
        }
        return
    }

    OneGui_LoadCollapsedState()

    ; --- Configurazione persistente ---
    currentTheme := IniRead(g_ConfigFile, "OneGui", "Theme", "dark")
    savedW       := Max(880, Integer(IniRead(g_ConfigFile, "OneGui", "Width", "1020")))
    savedH       := Max(540, Integer(IniRead(g_ConfigFile, "OneGui", "Height", "670")))
    treeSortIdx  := Max(1, Min(6, Integer(IniRead(g_ConfigFile, "OneGui", "TreeSort", "1"))))
    cmdSortIdx   := Max(1, Min(8, Integer(IniRead(g_ConfigFile, "OneGui", "CmdSort", "1"))))
    cmdSortDesc  := IniRead(g_ConfigFile, "OneGui", "CmdSortDesc", "0") = "1"
    groupView    := IniRead(g_ConfigFile, "OneGui", "GroupView", "1") = "1"

    lastW := savedW
    lastH := savedH
    sidebarW := 230

    treeSortModes := [
        L("Nome (A-Z)", "Name (A-Z)"),
        L("Nome (Z-A)", "Name (Z-A)"),
        L("N° Comandi (↓)", "Commands (↓)"),
        L("N° Comandi (↑)", "Commands (↑)"),
        L("Utilizzi totali (↓)", "Total Uses (↓)"),
        L("Ultima modifica (↓)", "Last Modified (↓)")
    ]

    cmdSortModes := [
        L("Descrizione", "Description"),
        L("Hotkey / Tasti", "Hotkey / Keys"),
        L("Utilizzi", "Uses"),
        L("Riga nel file", "Line in file"),
        L("Contesto (#HotIf)", "Context (#HotIf)"),
        L("File / Modulo", "File / Module"),
        L("Tipo (Hotkey / HS)", "Type (Hotkey / HS)"),
        L("Gruppo", "Group")
    ]

    map_Themes := Map(
        "dark", Map(
            "bg", "1E1E2E",
            "text", "CDD6F4",
            "subtext", "8990A8",
            "listBg", "181825",
            "listText", "CDD6F4",
            "toggleLabel", L("☀️ Chiaro", "☀️ Light")
        ),
        "light", Map(
            "bg", "E6E9EF",
            "text", "1E1E2E",
            "subtext", "4C4F69",
            "listBg", "F5F7FA",
            "listText", "1E1E2E",
            "toggleLabel", L("🌙 Scuro", "🌙 Dark")
        )
    )
    T := map_Themes.Has(currentTheme) ? map_Themes[currentTheme] : map_Themes["dark"]

    ; Dati caricati/ricaricati dinamicamente da LoadAndAnalyzeAll()
    arr_AllEntries := []
    arr_Folders := []
    arr_Conflicts := []
    arr_Overlaps := []
    totalScripts := 0
    totalAllUses := 0

    LoadAndAnalyzeAll()

    ; --- Costruzione GUI ---
    gui_HK := Gui("+AlwaysOnTop +Resize +MinSize860x500", var_GuiTitle)
    g_OneGui := gui_HK
    gui_HK.BackColor := T["bg"]
    gui_HK.MarginX := 12
    gui_HK.MarginY := 10

    ; Header
    gui_HK.SetFont("s11 c" T["text"] " Bold", "Segoe UI")
    gui_HK.AddText("xm y10 vLabelTitle", "THE ONE GUI TO RULE THEM ALL")
    gui_HK.SetFont("s8 c" T["subtext"] " norm", "Segoe UI")
    LblSub := gui_HK.AddText("xm y+2 w960 vLabelSub", BuildSubHeaderText())
    gui_HK.SetFont("s1", "Segoe UI")
    gui_HK.AddText("xm y+6 w980 h2 0x10 vSepTop")

    ; Barra pulsanti (incluso Gestore Conflitti diretto!)
    gui_HK.SetFont("s9 c" T["text"] " norm", "Segoe UI")
    BtnLaunch    := gui_HK.AddButton("xm y+8 h26 w92 vBtnLaunch", L("🚀 Lancia", "🚀 Launch"))
    BtnEdit      := gui_HK.AddButton("x+6 h26 w96 vBtnEdit", "💻 Edit Code")
    BtnEditDesc  := gui_HK.AddButton("x+6 h26 w82 vBtnEditDesc", "✏️ Info")
    BtnRebind    := gui_HK.AddButton("x+6 h26 w110 vBtnRebind", L("⌨️ Cambia Tasti", "⌨️ Rebind"))
    BtnConflicts := gui_HK.AddButton("x+6 h26 w130 vBtnConflicts", BuildConflictsBtnLabel())
    BtnReload    := gui_HK.AddButton("x+6 h26 w88 vBtnReload", L("🔄 Ricarica", "🔄 Reload"))
    BtnTheme     := gui_HK.AddButton("x+6 h26 w86 vBtnTheme", T["toggleLabel"])
    BtnDoc       := gui_HK.AddButton("x+6 h26 w88 vBtnDoc", "📖 Docs")

    ; Barra ricerca + Cattura Tasti + Pulisci
    gui_HK.AddText("xm y+10 h24 w45 +0x200 vLblSearch", L("Cerca:", "Search:"))
    SearchBox  := gui_HK.AddEdit("x+5 yp-2 h24 w800 vSearchBox")
    BtnCapture := gui_HK.AddButton("x+6 yp h24 w104 vBtnCapture", L("⌨️ Cattura", "⌨️ Capture"))
    BtnClear   := gui_HK.AddButton("x+4 yp h24 w28 vBtnClear", "✕")

    ; Barra ordinamento
    gui_HK.AddText("xm y+10 h22 w50 +0x200 vLblTreeSort", L("Albero:", "Tree:"))
    DropTreeSort := gui_HK.AddDropDownList("x+4 yp-1 w176 Choose" treeSortIdx " vDropTreeSort", treeSortModes)

    gui_HK.AddText("x" (12 + sidebarW + 8) " yp+1 h22 w55 +0x200 vLblCmdSort", L("Comandi:", "Sort:"))
    DropCmdSort  := gui_HK.AddDropDownList("x+4 yp-1 w165 Choose" cmdSortIdx " vDropCmdSort", cmdSortModes)
    BtnSortDir   := gui_HK.AddButton("x+6 yp h24 w78 vBtnSortDir", cmdSortDesc ? "↓ Desc" : "↑ Asc")
    ChkGroupView := gui_HK.AddCheckbox("x+12 yp+4 vChkGroupView" (groupView ? " Checked" : ""), L("📂 Raggruppa", "📂 Group"))

    gui_HK.SetFont("s1", "Segoe UI")
    gui_HK.AddText("xm y+8 w980 h2 0x10 vSepMid")

    ; Area Principale: Sidebar TreeView + ListView Comandi
    gui_HK.SetFont("s9 c" T["text"] " norm", "Segoe UI")
    TV := gui_HK.AddTreeView(
        "xm y+8 w" sidebarW " h440 vNavTree Background" T["listBg"] " c" T["listText"]
    )

    LV := gui_HK.AddListView(
        "x+8 yp w750 h440 vMainLV -Multi +LV0x21 Background" T["listBg"] " c" T["listText"],
        ["", "Hotkey", L("Descrizione", "Description"), "File", L("Contesto", "Context"), L("Usi", "Uses")]
    )
    LV.ModifyCol(1, 28)
    LV.ModifyCol(2, 145)
    LV.ModifyCol(3, 340)
    LV.ModifyCol(4, 110)
    LV.ModifyCol(5, 95)
    LV.ModifyCol(6, 44)

    map_TreeNodes := Map()
    allNodeId := 0
    currentNode := ""
    currentNodeKey := "Tutti"
    currentLVMap := Map()

    g_OneGuiState["LVMap"] := currentLVMap
    g_OneGuiState["OnEnter"] := HandleEnterKey
    g_OneGuiState["OnEditCode"] := EditSelectedCode
    g_OneGuiState["OnCapture"] := CaptureShortcutForSearch
    g_OneGuiState["OnRefresh"] := RefreshAllStatsAndView

    ; Eventi
    gui_HK.OnEvent("Close", CloseGui)
    gui_HK.OnEvent("Escape", CloseGui)
    gui_HK.OnEvent("Size", ResizeGui)
    TV.OnEvent("ItemSelect", TV_ItemSelect)
    TV.OnEvent("ContextMenu", TV_ContextMenu)
    LV.OnEvent("DoubleClick", LV_DblClick)
    LV.OnEvent("ContextMenu", LV_ContextMenu)
    LV.OnEvent("ColClick", LV_ColClick)
    BtnLaunch.OnEvent("Click", (*) => LaunchSelected())
    BtnEdit.OnEvent("Click", (*) => EditSelectedCode())
    BtnEditDesc.OnEvent("Click", (*) => EditSelectedDesc())
    BtnRebind.OnEvent("Click", (*) => RebindSelected())
    BtnConflicts.OnEvent("Click", (*) => OpenConflictManager())
    BtnReload.OnEvent("Click", (*) => Reload())
    BtnTheme.OnEvent("Click", ToggleTheme)
    BtnDoc.OnEvent("Click", (*) => Run("https://www.autohotkey.com/docs/v2"))
    BtnCapture.OnEvent("Click", CaptureShortcutForSearch)
    BtnClear.OnEvent("Click", (*) => (SearchBox.Value := "", RefreshLV(), SearchBox.Focus()))
    DropTreeSort.OnEvent("Change", OnTreeSortChange)
    DropCmdSort.OnEvent("Change", OnCmdSortChange)
    BtnSortDir.OnEvent("Click", OnToggleSortDir)
    ChkGroupView.OnEvent("Click", OnToggleGroupView)
    SearchBox.OnEvent("Change", (*) => RefreshLV())

    ApplyTheme(T)
    RebuildTree()
    RefreshLV()
    gui_HK.Show("w" savedW " h" savedH " Center")
    SearchBox.Focus()

    ; ==========================================================================
    ; CARICAMENTO & ANALISI CONFLITTI
    ; ==========================================================================

    BuildSubHeaderText() {
        badge := arr_Conflicts.Length > 0
            ? "⚠️ " arr_Conflicts.Length L(" conflitti", " conflicts")
            : L("✅ 0 conflitti", "✅ 0 conflicts")
        if (arr_Overlaps.Length > 0)
            badge .= "  •  🔀 " arr_Overlaps.Length L(" condivise", " shared")
        return arr_AllEntries.Length L(" comandi in ", " commands in ") totalScripts L(" file (", " files (") arr_Folders.Length L(" cartelle)  •  ", " folders)  •  ") badge L("  •  Ctrl+K Cattura  •  hs: Parole", "  •  Ctrl+K Capture  •  hs: Hotstrings")
    }

    BuildConflictsBtnLabel() {
        if (arr_Conflicts.Length > 0)
            return L("⚠️ Conflitti (", "⚠️ Conflicts (") arr_Conflicts.Length ")"
        if (arr_Overlaps.Length > 0)
            return L("🔀 Condivise (", "🔀 Shared (") arr_Overlaps.Length ")"
        return L("✅ Conflitti (0)", "✅ Conflicts (0)")
    }

    LoadAndAnalyzeAll() {
        arr_Exclusion := ["TillaGoto.ahk", "Toolbar.ahk", "WindowSpy.ahk", "Launcher.ahk"]
        candidatePaths := []
        seenPaths := Map()

        for p in GetSuiteScriptPaths() {
            key := StrLower(p)
            if !seenPaths.Has(key) {
                candidatePaths.Push(p)
                seenPaths[key] := true
            }
        }

        DetectHiddenWindows(true)
        for hwnd in WinGetList("ahk_class AutoHotkey") {
            if (hwnd = A_ScriptHwnd)
                continue
            winTitle := WinGetTitle("ahk_id " hwnd)
            fullPath := StrSplit(winTitle, " - AutoHotkey")[1]
            if !FileExist(fullPath)
                continue
            SplitPath(fullPath, &fileName)
            excluded := false
            for ex in arr_Exclusion {
                if (fileName = ex) {
                    excluded := true
                    break
                }
            }
            key := StrLower(fullPath)
            if !excluded && !seenPaths.Has(key) {
                candidatePaths.Push(fullPath)
                seenPaths[key] := true
            }
        }
        DetectHiddenWindows(false)

        arr_AllEntries := []
        arr_Folders := []
        map_Folders := Map()
        totalScripts := 0

        for fullPath in candidatePaths {
            SplitPath(fullPath, &fileName, , , &nameNoExt)
            fInfo := OneGui_GetFolderInfo(fullPath)
            parsed := ParseScriptFile(fullPath, nameNoExt, fInfo.Label)
            if (parsed.Length = 0)
                continue

            totalScripts++
            modTime := ""
            try modTime := FileGetTime(fullPath, "M")

            fileUses := 0
            for e in parsed
                fileUses += e.uses

            if !map_Folders.Has(fInfo.Key) {
                folderObj := {
                    SortKey: fInfo.Key,
                    Label: fInfo.Label,
                    FullDir: fInfo.FullDir,
                    Scripts: [],
                    Entries: [],
                    TotalUses: 0,
                    LatestMod: ""
                }
                map_Folders[fInfo.Key] := folderObj
                arr_Folders.Push(folderObj)
            }

            scriptObj := {
                Name: nameNoExt,
                FileName: fileName,
                FullPath: fullPath,
                FolderLabel: fInfo.Label,
                Entries: parsed,
                TotalUses: fileUses,
                ModTime: modTime
            }
            fObj := map_Folders[fInfo.Key]
            fObj.Scripts.Push(scriptObj)
            fObj.TotalUses += fileUses
            if (StrCompare(modTime, fObj.LatestMod) > 0)
                fObj.LatestMod := modTime

            for e in parsed {
                fObj.Entries.Push(e)
                arr_AllEntries.Push(e)
            }
        }

        totalAllUses := 0
        for fObj in arr_Folders
            totalAllUses += fObj.TotalUses

        map_ByCanonCtx := Map()
        map_ByCanon := Map()
        for e in arr_AllEntries {
            ctxKey := e.hk_canonical "|" e.context
            if !map_ByCanonCtx.Has(ctxKey)
                map_ByCanonCtx[ctxKey] := []
            map_ByCanonCtx[ctxKey].Push(e)

            if !map_ByCanon.Has(e.hk_canonical)
                map_ByCanon[e.hk_canonical] := []
            map_ByCanon[e.hk_canonical].Push(e)
        }

        arr_Conflicts := []
        arr_Overlaps := []
        for e in arr_AllEntries {
            ctxKey := e.hk_canonical "|" e.context
            if (map_ByCanonCtx[ctxKey].Length > 1) {
                e.dupStatus := "conflict"
                arr_Conflicts.Push(e)
            } else if (map_ByCanon[e.hk_canonical].Length > 1) {
                e.dupStatus := "overlap"
                arr_Overlaps.Push(e)
            } else {
                e.dupStatus := ""
            }
        }
    }

    FullRescanUI() {
        LoadAndAnalyzeAll()
        try LblSub.Value := BuildSubHeaderText()
        try BtnConflicts.Text := BuildConflictsBtnLabel()
        RebuildTree()
        RefreshLV()
    }

    ParseScriptFile(filePath, moduleName, folderLabel) {
        currentGroup := L("Senza gruppo", "Ungrouped")
        currentContext := "Global"
        hkList := []

        try {
            Loop Read, filePath {
                line := A_LoopReadLine
                lineNum := A_Index
                if (Trim(line) = "")
                    continue

                if RegExMatch(line, "^\s*;\s*GROUP:\s*(.+)$", &gm) && !InStr(gm[1], "<nome gruppo>") {
                    currentGroup := Trim(gm[1])
                    continue
                }
                if RegExMatch(line, "i)^\s*#HotIf\s*$") {
                    currentContext := "Global"
                    continue
                }
                if RegExMatch(line, "i)^\s*#HotIf\s+(.+)$", &hm) {
                    currentContext := OneGui_FormatContext(Trim(hm[1]))
                    continue
                }
                if RegExMatch(line, "^\s*;") || InStr(line, ";;;")
                    continue

                hkRaw := ""
                hkTrigger := ""
                hsBody := ""
                info := ""
                isHS := false

                if RegExMatch(line, "^\s*:([*?!0-9a-zA-Z]*):([^:]+)::", &hsm) {
                    hkTrigger := hsm[2]
                    hkRaw := "hs:" hkTrigger
                    isHS := true
                    afterPos := hsm.Pos + hsm.Len
                    info := OneGui_ExtractComment(line, afterPos)
                    hsBody := OneGui_ExtractHotstringBody(line, afterPos)
                } else if RegExMatch(line, '^\s*([^;\s"\x27:()=\[\]{},.]+?(?:\s*&\s*[^;\s"\x27:()=\[\]{},.]+)?)::', &hkm) {
                    hkRaw := Trim(hkm[1])
                    hkTrigger := hkRaw
                    afterPos := hkm.Pos + hkm.Len
                    info := OneGui_ExtractComment(line, afterPos)
                }

                if (hkRaw != "") {
                    uses := Integer(IniRead(g_StatsFile, "Stats", hkRaw, 0))
                    hkList.Push({
                        hk_raw: hkRaw,
                        hk_trigger: hkTrigger,
                        hk_canonical: OneGui_CanonicalizeRaw(hkRaw),
                        hk_display: OneGui_FormatHotkeyDisplay(hkRaw),
                        hs_body: hsBody,
                        isHotstring: isHS,
                        dupStatus: "",
                        info: info,
                        lineNum: lineNum,
                        group: currentGroup,
                        context: currentContext,
                        moduleName: moduleName,
                        folderLabel: folderLabel,
                        filePath: filePath,
                        uses: uses
                    })
                }
            }
        }
        return hkList
    }

    ; ==========================================================================
    ; GESTORE CONFLITTI & RIASSEGNAZIONE HOTKEY (REWRITE SICURO NEL FILE .AHK)
    ; ==========================================================================

    OpenConflictManager() {
        LoadAndAnalyzeAll()
        CGui := Gui("+AlwaysOnTop +Resize +MinSize760x420", L("Gestore Conflitti & Duplicati", "Conflict & Duplicate Manager"))
        CGui.BackColor := T["bg"]
        CGui.MarginX := 12, CGui.MarginY := 10
        CGui.SetFont("s10 c" T["text"] " Bold", "Segoe UI")
        CGui.AddText("xm y8", L("GESTORE CONFLITTI SCORCIATOIE", "SHORTCUT CONFLICT MANAGER"))
        CGui.SetFont("s8 c" T["subtext"] " norm", "Segoe UI")
        LblCInfo := CGui.AddText("xm y+2 w740", "")

        CGui.SetFont("s9 c" T["text"] " norm", "Segoe UI")
        ChkShowOverlaps := CGui.AddCheckbox("xm y+8 Checked", L("Mostra anche combinazioni condivise su contesti diversi (🔀)", "Also show shared shortcuts across different contexts (🔀)"))

        LV_C := CGui.AddListView(
            "xm y+8 w760 h280 -Multi +LV0x21 Background" T["listBg"] " c" T["listText"],
            [L("Tipo", "Type"), "Hotkey", L("Contesto", "Context"), "File", L("Riga", "Line"), L("Descrizione", "Description")]
        )
        LV_C.ModifyCol(1, 92)
        LV_C.ModifyCol(2, 135)
        LV_C.ModifyCol(3, 95)
        LV_C.ModifyCol(4, 110)
        LV_C.ModifyCol(5, 45)
        LV_C.ModifyCol(6, 265)

        BtnCRebind  := CGui.AddButton("xm y+10 w165 h32 Default", L("⌨️ Cambia Scorciatoia", "⌨️ Rebind Shortcut"))
        BtnCDisable := CGui.AddButton("x+6 yp w140 h32", L("❌ Disabilita (;;;)", "❌ Disable (;;;)"))
        BtnCEdit    := CGui.AddButton("x+6 yp w135 h32", L("💻 Apri in VS Code", "💻 Open in VS Code"))
        BtnCReload  := CGui.AddButton("x+12 yp w170 h32", L("🔄 Ricarica e Verifica", "🔄 Reload & Verify"))
        BtnCClose   := CGui.AddButton("x+6 yp w100 h32", L("Chiudi", "Close"))

        cRowEntries := []

        PopulateConflicts() {
            LV_C.Opt("-Redraw")
            LV_C.Delete()
            cRowEntries := []

            listToShow := []
            for e in arr_Conflicts
                listToShow.Push(e)
            if (ChkShowOverlaps.Value = 1) {
                for e in arr_Overlaps
                    listToShow.Push(e)
            }

            OneGui_SortBy(listToShow, (a, b) => StrCompare(a.dupStatus a.hk_canonical a.context a.moduleName, b.dupStatus b.hk_canonical b.context b.moduleName, false))

            if (listToShow.Length = 0) {
                LblCInfo.Value := L("✅ Nessun conflitto o duplicato trovato nei ", "✅ No conflicts or duplicates found across ") arr_AllEntries.Length L(" comandi attivi!", " active commands!")
                LV_C.Add("", "✅ OK", "—", "—", "—", "—", L("Tutti i comandi della suite sono privi di conflitti.", "All commands in the suite are conflict-free."))
            } else {
                LblCInfo.Value := L("⚠️ Conflitti reali: ", "⚠️ Real conflicts: ") arr_Conflicts.Length L("  •  🔀 Condivise tra contesti: ", "  •  🔀 Context overlaps: ") arr_Overlaps.Length L("  |  Seleziona una riga per cambiarne i tasti o disabilitarla.", "  |  Select a row to rebind or disable.")
                for e in listToShow {
                    tag := (e.dupStatus = "conflict") ? L("⚠️ Conflitto", "⚠️ Conflict") : L("🔀 Condivisa", "🔀 Shared")
                    LV_C.Add("", tag, e.hk_display, e.context, e.moduleName ".ahk", e.lineNum, e.info)
                    cRowEntries.Push(e)
                }
            }
            LV_C.Opt("+Redraw")
        }

        GetSelConflict() {
            row := LV_C.GetNext(0, "Focused")
            if !row
                row := LV_C.GetNext(0)
            if (!row || row > cRowEntries.Length)
                return ""
            return cRowEntries[row]
        }

        OnCRebind(*) {
            e := GetSelConflict()
            if !IsObject(e) {
                Toast(L("⚠️ Seleziona prima una voce in conflitto!", "⚠️ Select a conflicting entry first!"), 1600)
                return
            }
            if OpenRebindDialog(e) {
                FullRescanUI()
                PopulateConflicts()
            }
        }

        OnCDisable(*) {
            e := GetSelConflict()
            if !IsObject(e) {
                Toast(L("⚠️ Seleziona prima una voce da disabilitare!", "⚠️ Select an entry to disable first!"), 1600)
                return
            }
            if DisableEntryNoReload(e) {
                FullRescanUI()
                PopulateConflicts()
            }
        }

        OnCEdit(*) {
            e := GetSelConflict()
            if !IsObject(e)
                return
            OpenInVSCode(e.filePath, e.lineNum)
        }

        OnCResize(thisGui, minMax, W, H) {
            if (minMax = -1)
                return
            lvW := Max(400, W - 24)
            lvH := Max(160, H - 140)
            try LV_C.Move(, , lvW, lvH)
            try LV_C.ModifyCol(6, Max(160, lvW - 92 - 135 - 95 - 110 - 45 - 26))
            by := H - 42
            try BtnCRebind.Move(, by)
            try BtnCDisable.Move(, by)
            try BtnCEdit.Move(, by)
            try BtnCReload.Move(, by)
            try BtnCClose.Move(, by)
        }

        ChkShowOverlaps.OnEvent("Click", (*) => PopulateConflicts())
        BtnCRebind.OnEvent("Click", OnCRebind)
        BtnCDisable.OnEvent("Click", OnCDisable)
        BtnCEdit.OnEvent("Click", OnCEdit)
        BtnCReload.OnEvent("Click", (*) => Reload())
        BtnCClose.OnEvent("Click", (*) => CGui.Destroy())
        LV_C.OnEvent("DoubleClick", OnCRebind)
        CGui.OnEvent("Size", OnCResize)
        CGui.OnEvent("Escape", (*) => CGui.Destroy())

        PopulateConflicts()
        CGui.Show("w790 h450 Center")
    }

    ; Dialogo per riassegnare una hotkey (con Cattura Tasti + controllo conflitti live!)
    OpenRebindDialog(e) {
        global g_SuppressAutoReload
        saved := false

        RGui := Gui("+AlwaysOnTop -MinimizeBox", L("Cambia Scorciatoia — ", "Rebind Shortcut — ") e.moduleName ".ahk:" e.lineNum)
        RGui.BackColor := T["bg"]
        RGui.MarginX := 14, RGui.MarginY := 14
        RGui.SetFont("s9 c" T["text"], "Segoe UI")

        RGui.AddText("xm", L("Comando: ", "Command: ") e.info)
        RGui.AddText("xm y+4 c" T["subtext"], L("Attuale: ", "Current: ") e.hk_display L("   •   Contesto: ", "   •   Context: ") e.context "   •   File: " e.moduleName ".ahk (" L("riga ", "line ") e.lineNum ")")

        lblInput := e.isHotstring ? L("Nuovo trigger parola (es. !nuovo):", "New hotstring trigger (e.g. !new):") : L("Nuova combinazione (es. Alt+Shift+Z oppure premi Cattura):", "New key combo (e.g. Alt+Shift+Z or click Capture):")
        RGui.AddText("xm y+12", lblInput)
        EdtNew := RGui.AddEdit("xm y+4 w320 Background" T["listBg"] " c" T["listText"], e.isHotstring ? e.hk_trigger : e.hk_display)
        BtnCap := ""
        if !e.isHotstring
            BtnCap := RGui.AddButton("x+6 yp-1 w104 h24", L("⌨️ Cattura", "⌨️ Capture"))

        LblCheck := RGui.AddText("xm y+10 w430", "")
        BtnApply := RGui.AddButton("xm y+12 w210 h32 Default", L("💾 Salva nel file .ahk", "💾 Save to .ahk file"))
        BtnCancel := RGui.AddButton("x+10 yp w110 h32", L("Annulla", "Cancel"))

        CheckLiveConflict(*) {
            val := Trim(EdtNew.Value)
            if (val = "") {
                LblCheck.Value := L("⚠️ Inserisci una scorciatoia valida.", "⚠️ Enter a valid shortcut.")
                return
            }
            candCanon := e.isHotstring ? "hs:" StrLower(val) : (RegExMatch(val, "^[\^!#<>~*$]") ? OneGui_CanonicalizeRaw(val) : OneGui_CanonicalizeHuman(val))
            conflictList := []
            for other in arr_AllEntries {
                if (other.filePath = e.filePath && other.lineNum = e.lineNum)
                    continue
                if (other.hk_canonical = candCanon && other.context = e.context)
                    conflictList.Push(other.moduleName ".ahk:" other.lineNum " (" other.info ")")
            }
            if (conflictList.Length > 0)
                LblCheck.Value := L("⚠️ CONFLITTO nel contesto ", "⚠️ CONFLICT in context ") e.context L(": già usata in ", ": already used in ") conflictList[1]
            else
                LblCheck.Value := L("✅ Combinazione LIBERA nel contesto ", "✅ Shortcut is FREE in context ") e.context "!"
        }

        DoCaptureNew(*) {
            cap := OneGui_CapturePhysicalCombo(BtnCap, L("⌨️ Premi la NUOVA combinazione desiderata`n(Esc per annullare)", "⌨️ Press the NEW key combination`n(Esc to cancel)"))
            if (cap != "") {
                EdtNew.Value := cap
                CheckLiveConflict()
            }
            EdtNew.Focus()
        }

        DoSaveRebind(*) {
            val := Trim(EdtNew.Value)
            if (val = "")
                return

            if e.isHotstring {
                newTrigger := val
                if (InStr(newTrigger, ":")) {
                    MsgBox(L("Il trigger di una hotstring non può contenere ':'.", "Hotstring trigger cannot contain ':'."), L("Errore", "Error"), "Icon!")
                    return
                }
            } else {
                newRaw := OneGui_HumanToAhkRaw(val)
                if (newRaw = "") {
                    MsgBox(L("Combinazione non riconosciuta: ", "Unrecognized combination: ") val L("`nUsa ad esempio: Alt+Shift+Z oppure ^!z", "`nExample: Alt+Shift+Z or ^!z"), L("Errore", "Error"), "Icon!")
                    return
                }
            }

            try {
                g_SuppressAutoReload := true
                fileContent := FileRead(e.filePath, "UTF-8")
                fileLines := StrSplit(fileContent, "`n", "`r")
                oldLine := fileLines[e.lineNum]

                if e.isHotstring {
                    if !RegExMatch(oldLine, "^(\s*:[*?!0-9a-zA-Z]*:)([^:]+)(::.*)$", &m)
                        throw Error(L("Riga hotstring non riconosciuta.", "Unrecognized hotstring line."))
                    fileLines[e.lineNum] := m[1] newTrigger m[3]
                } else {
                    if !RegExMatch(oldLine, "^(\s*)([^;\s`"\x27:()=\[\]{},.]+?(?:\s*&\s*[^;\s`"\x27:()=\[\]{},.]+)?)(::.*)$", &m)
                        throw Error(L("Riga hotkey non riconosciuta.", "Unrecognized hotkey line."))
                    fileLines[e.lineNum] := m[1] newRaw m[3]
                }

                WriteLinesUTF8(e.filePath, fileLines)
                RefreshWatchedFileTime(e.filePath)
                g_SuppressAutoReload := false
                saved := true
                RGui.Destroy()
                Toast(L("✅ Scorciatoia aggiornata in ", "✅ Shortcut updated in ") e.moduleName L(".ahk! Premi Ricarica per applicare.", ".ahk! Click Reload to apply."), 2600)
            } catch as err {
                g_SuppressAutoReload := false
                MsgBox(L("Impossibile aggiornare il file:`n", "Could not update file:`n") err.Message, L("Errore", "Error"), "IconX")
            }
        }

        EdtNew.OnEvent("Change", CheckLiveConflict)
        if IsObject(BtnCap)
            BtnCap.OnEvent("Click", DoCaptureNew)
        BtnApply.OnEvent("Click", DoSaveRebind)
        BtnCancel.OnEvent("Click", (*) => RGui.Destroy())
        RGui.OnEvent("Escape", (*) => RGui.Destroy())

        CheckLiveConflict()
        RGui.Show("w460 Center")
        WinWaitClose("ahk_id " RGui.Hwnd)
        return saved
    }

    RebindSelected() {
        rowObj := GetSelectedRowObj()
        if (!rowObj || rowObj.isHeader || rowObj.isInfo) {
            Toast(L("⚠️ Seleziona prima una hotkey da modificare!", "⚠️ Select a hotkey to edit first!"), 1600)
            return
        }
        if OpenRebindDialog(rowObj.refEntry) {
            FullRescanUI()
        }
    }

    DisableEntryNoReload(e) {
        global g_SuppressAutoReload
        ans := MsgBox(
            L("Vuoi disabilitare '", "Disable '") e.hk_display "' in " e.moduleName ".ahk (" L("riga ", "line ") e.lineNum L(")?`nVerrà prefissata con ';;; '.", ")?`nIt will be prefixed with ';;; '."),
            L("Conferma Disabilitazione", "Confirm Disable"),
            "YesNo Icon? 262144"
        )
        if (ans != "Yes")
            return false

        try {
            g_SuppressAutoReload := true
            fileContent := FileRead(e.filePath, "UTF-8")
            fileLines := StrSplit(fileContent, "`n", "`r")
            fileLines[e.lineNum] := ";;; " fileLines[e.lineNum]
            WriteLinesUTF8(e.filePath, fileLines)
            RefreshWatchedFileTime(e.filePath)
            g_SuppressAutoReload := false
            Toast(L("❌ Disabilitato in ", "❌ Disabled in ") e.moduleName L(".ahk (premi Ricarica per applicare)", ".ahk (click Reload to apply)"), 2200)
            return true
        } catch as err {
            g_SuppressAutoReload := false
            MsgBox(L("Impossibile modificare il file:`n", "Could not modify file:`n") err.Message, L("Errore", "Error"), "IconX")
            return false
        }
    }

    ; --- Cattura fisica per la barra di ricerca ---
    CaptureShortcutForSearch(*) {
        capturedDisplay := OneGui_CapturePhysicalCombo(BtnCapture)
        if (capturedDisplay = "") {
            SearchBox.Focus()
            return
        }

        if (allNodeId && map_TreeNodes.Has(allNodeId)) {
            currentNode := map_TreeNodes[allNodeId]
            currentNodeKey := currentNode.Key
            TV.Modify(allNodeId, "Select Vis")
        }

        SearchBox.Value := "key:" capturedDisplay
        RefreshLV()
        SearchBox.Focus()
        Send("{End}")
    }

    ; --- Ordinamento e ricostruzione della Sidebar TreeView ---
    SortFoldersAndScripts() {
        CmpFolders(a, b) {
            Switch treeSortIdx {
                Case 1:
                    return StrCompare(a.SortKey, b.SortKey, false)
                Case 2:
                    return StrCompare(b.SortKey, a.SortKey, false)
                Case 3:
                    d := b.Entries.Length - a.Entries.Length
                    return d != 0 ? d : StrCompare(a.SortKey, b.SortKey, false)
                Case 4:
                    d := a.Entries.Length - b.Entries.Length
                    return d != 0 ? d : StrCompare(a.SortKey, b.SortKey, false)
                Case 5:
                    d := b.TotalUses - a.TotalUses
                    return d != 0 ? d : StrCompare(a.SortKey, b.SortKey, false)
                Case 6:
                    d := StrCompare(b.LatestMod, a.LatestMod, false)
                    return d != 0 ? d : StrCompare(a.SortKey, b.SortKey, false)
            }
            return 0
        }

        CmpScripts(a, b) {
            Switch treeSortIdx {
                Case 1:
                    return StrCompare(a.FileName, b.FileName, false)
                Case 2:
                    return StrCompare(b.FileName, a.FileName, false)
                Case 3:
                    d := b.Entries.Length - a.Entries.Length
                    return d != 0 ? d : StrCompare(a.FileName, b.FileName, false)
                Case 4:
                    d := a.Entries.Length - b.Entries.Length
                    return d != 0 ? d : StrCompare(a.FileName, b.FileName, false)
                Case 5:
                    d := b.TotalUses - a.TotalUses
                    return d != 0 ? d : StrCompare(a.FileName, b.FileName, false)
                Case 6:
                    d := StrCompare(b.ModTime, a.ModTime, false)
                    return d != 0 ? d : StrCompare(a.FileName, b.FileName, false)
            }
            return 0
        }

        OneGui_SortBy(arr_Folders, CmpFolders)
        for fObj in arr_Folders
            OneGui_SortBy(fObj.Scripts, CmpScripts)
    }

    RebuildTree() {
        SortFoldersAndScripts()
        TV.Opt("-Redraw")
        TV.Delete()
        map_TreeNodes := Map()

        showUsesInTree := (treeSortIdx = 5)
        allSuffix := showUsesInTree ? " (" arr_AllEntries.Length " • " totalAllUses L(" usi)", " uses)") : " (" arr_AllEntries.Length ")"
        allNodeId := TV.Add(L("🌐 Tutti", "🌐 All") allSuffix, 0)
        map_TreeNodes[allNodeId] := {
            Kind: "all",
            Key: "Tutti",
            Label: "Tutti",
            Entries: arr_AllEntries,
            FullPath: A_ScriptDir
        }
        nodeToSelect := allNodeId

        if (arr_Conflicts.Length > 0) {
            confNodeId := TV.Add(L("⚠️ Conflitti (", "⚠️ Conflicts (") arr_Conflicts.Length ")", 0)
            map_TreeNodes[confNodeId] := {
                Kind: "special",
                Key: "__conflicts__",
                Label: "Conflitti",
                Entries: arr_Conflicts,
                FullPath: A_ScriptDir
            }
            if (currentNodeKey = "__conflicts__")
                nodeToSelect := confNodeId
        }
        if (arr_Overlaps.Length > 0) {
            ovNodeId := TV.Add(L("🔀 Condivise (", "🔀 Shared (") arr_Overlaps.Length ")", 0)
            map_TreeNodes[ovNodeId] := {
                Kind: "special",
                Key: "__overlaps__",
                Label: "Condivise",
                Entries: arr_Overlaps,
                FullPath: A_ScriptDir
            }
            if (currentNodeKey = "__overlaps__")
                nodeToSelect := ovNodeId
        }

        for fObj in arr_Folders {
            fSuffix := showUsesInTree ? " (" fObj.Entries.Length " • " fObj.TotalUses " usi)" : " (" fObj.Entries.Length ")"
            folderNodeId := TV.Add("📁 " fObj.Label fSuffix, 0, "Expand")
            fKey := "dir_" fObj.Label
            map_TreeNodes[folderNodeId] := {
                Kind: "folder",
                Key: fKey,
                Label: fObj.Label,
                Entries: fObj.Entries,
                FullPath: fObj.FullDir
            }
            if (fKey = currentNodeKey)
                nodeToSelect := folderNodeId

            for sObj in fObj.Scripts {
                sSuffix := showUsesInTree ? " (" sObj.Entries.Length " • " sObj.TotalUses " usi)" : " (" sObj.Entries.Length ")"
                fileNodeId := TV.Add("📄 " sObj.FileName sSuffix, folderNodeId)
                sKey := "file_" sObj.FolderLabel "_" sObj.Name
                map_TreeNodes[fileNodeId] := {
                    Kind: "file",
                    Key: sKey,
                    Label: sObj.FileName,
                    Entries: sObj.Entries,
                    FullPath: sObj.FullPath
                }
                if (sKey = currentNodeKey)
                    nodeToSelect := fileNodeId
            }
        }

        currentNode := map_TreeNodes[nodeToSelect]
        currentNodeKey := currentNode.Key
        TV.Modify(nodeToSelect, "Select Vis")
        TV.Opt("+Redraw")
    }

    OnTreeSortChange(*) {
        global g_ConfigFile
        treeSortIdx := DropTreeSort.Value
        IniWrite(treeSortIdx, g_ConfigFile, "OneGui", "TreeSort")
        RebuildTree()
    }

    OnCmdSortChange(*) {
        global g_ConfigFile
        cmdSortIdx := DropCmdSort.Value
        cmdSortDesc := (cmdSortIdx = 3)
        BtnSortDir.Text := cmdSortDesc ? "↓ Desc" : "↑ Asc"
        IniWrite(cmdSortIdx, g_ConfigFile, "OneGui", "CmdSort")
        IniWrite(cmdSortDesc ? "1" : "0", g_ConfigFile, "OneGui", "CmdSortDesc")
        RefreshLV()
    }

    OnToggleSortDir(*) {
        global g_ConfigFile
        cmdSortDesc := !cmdSortDesc
        BtnSortDir.Text := cmdSortDesc ? "↓ Desc" : "↑ Asc"
        IniWrite(cmdSortDesc ? "1" : "0", g_ConfigFile, "OneGui", "CmdSortDesc")
        RefreshLV()
    }

    OnToggleGroupView(*) {
        global g_ConfigFile
        groupView := (ChkGroupView.Value = 1)
        IniWrite(groupView ? "1" : "0", g_ConfigFile, "OneGui", "GroupView")
        RefreshLV()
    }

    LV_ColClick(LVCtrl, colNum) {
        global g_ConfigFile
        targetSort := 0
        if (colNum = 2)
            targetSort := 2
        else if (colNum = 3)
            targetSort := 1
        else if (colNum = 4)
            targetSort := (currentNode.Kind = "file") ? 4 : 6
        else if (colNum = 5)
            targetSort := 5
        else if (colNum = 6)
            targetSort := 3
        else
            return

        if (cmdSortIdx = targetSort) {
            cmdSortDesc := !cmdSortDesc
        } else {
            cmdSortIdx := targetSort
            cmdSortDesc := (targetSort = 3)
        }
        DropCmdSort.Choose(cmdSortIdx)
        BtnSortDir.Text := cmdSortDesc ? "↓ Desc" : "↑ Asc"
        IniWrite(cmdSortIdx, g_ConfigFile, "OneGui", "CmdSort")
        IniWrite(cmdSortDesc ? "1" : "0", g_ConfigFile, "OneGui", "CmdSortDesc")
        RefreshLV()
    }

    TV_ItemSelect(TVCtrl, itemId) {
        if !map_TreeNodes.Has(itemId)
            return
        currentNode := map_TreeNodes[itemId]
        currentNodeKey := currentNode.Key
        RefreshLV()
    }

    TV_ContextMenu(TVCtrl, itemId, isRightClick, X, Y) {
        if (!itemId || !map_TreeNodes.Has(itemId))
            return
        node := map_TreeNodes[itemId]
        ctx := Menu()
        if (node.Kind = "special") {
            ctx.Add(L("⚠️ Apri Gestore Conflitti", "⚠️ Open Conflict Manager"), (*) => OpenConflictManager())
        } else if (node.Kind = "file") {
            ctx.Add(L("💻 Apri ", "💻 Open ") node.Label " in VS Code", (*) => OpenInVSCode(node.FullPath))
            SplitPath(node.FullPath, , &fileDir)
            ctx.Add(L("📂 Apri cartella in Esplora File", "📂 Open Folder in Explorer"), (*) => Run(fileDir))
        } else {
            ctx.Add(L("📂 Apri cartella in Esplora File", "📂 Open Folder in Explorer"), (*) => Run(node.FullPath))
            ctx.Add(L("💻 Apri cartella in VS Code", "💻 Open Folder in VS Code"), (*) => OpenInVSCode(node.FullPath))
        }
        ctx.Show(X, Y)
    }

    ; --- Motore di Ricerca Smart ---
    ParseSearchQuery(rawStr) {
        q := Trim(rawStr)
        if (q = "")
            return { Mode: "empty", Raw: "", Terms: [], KeyCanon: "", KeyPrefixOnly: false }

        low := StrLower(q)

        if (InStr(low, "key:") = 1) {
            sub := Trim(SubStr(q, 5))
            if (sub = "")
                return { Mode: "key_all", Raw: q, Terms: [], KeyCanon: "", KeyPrefixOnly: false }
            canon := RegExMatch(sub, "^[\^!#<>~*$]") ? OneGui_CanonicalizeRaw(sub) : OneGui_CanonicalizeHuman(sub)
            return { Mode: "key", Raw: sub, Terms: [], KeyCanon: canon, KeyPrefixOnly: (SubStr(sub, -1) = "+") }
        }

        if (InStr(low, "hs:") = 1 || InStr(low, "parola:") = 1) {
            sub := Trim(SubStr(q, InStr(low, ":") + 1))
            terms := []
            if (sub != "") {
                Loop Parse, StrLower(sub), " " {
                    t := Trim(A_LoopField)
                    if (t != "")
                        terms.Push(t)
                }
            }
            return { Mode: "hs", Raw: sub, Terms: terms, KeyCanon: "", KeyPrefixOnly: false }
        }

        norm := RegExReplace(low, "\s+\+\s+", " ")
        terms := []
        Loop Parse, norm, " " {
            t := Trim(A_LoopField)
            if (t != "")
                terms.Push(t)
        }
        return { Mode: "normal", Raw: q, Terms: terms, KeyCanon: "", KeyPrefixOnly: false }
    }

    MatchesSearchObj(entry, sObj) {
        if (sObj.Mode = "empty")
            return true
        if (sObj.Mode = "key_all")
            return !entry.isHotstring

        if (sObj.Mode = "key") {
            if entry.isHotstring
                return false
            if sObj.KeyPrefixOnly
                return InStr(entry.hk_canonical, sObj.KeyCanon) > 0
            return (entry.hk_canonical = sObj.KeyCanon)
        }

        if (sObj.Mode = "hs") {
            if !entry.isHotstring
                return false
            if (sObj.Terms.Length = 0)
                return true
            hay := StrLower(entry.hk_trigger " " entry.hk_display " " entry.hs_body " " entry.info " " entry.moduleName)
            for t in sObj.Terms {
                if !InStr(hay, t)
                    return false
            }
            return true
        }

        hay := StrLower(entry.hk_display " " entry.hk_raw " " entry.hk_trigger " " entry.hs_body " " entry.info " " entry.group " " entry.context " " entry.moduleName " " entry.folderLabel)
        for t in sObj.Terms {
            if RegExMatch(t, "^(ctrl|control|alt|shift|win)\+") {
                tCanon := OneGui_CanonicalizeHuman(t)
                if (SubStr(t, -1) = "+") {
                    if !InStr(entry.hk_canonical, tCanon)
                        return false
                } else {
                    if (entry.hk_canonical != tCanon)
                        return false
                }
                continue
            }
            if RegExMatch(t, "^[\^#][!^+#]*[^\s]+$") {
                tCanon := OneGui_CanonicalizeRaw(t)
                if (entry.hk_canonical = tCanon || InStr(hay, t))
                    continue
                return false
            }
            if !InStr(hay, t)
                return false
        }
        return true
    }

    CompareEntries(a, b) {
        cmp := 0
        Switch cmdSortIdx {
            Case 1:
                cmp := StrCompare(a.info, b.info, false)
            Case 2:
                cmp := StrCompare(a.hk_display, b.hk_display, false)
            Case 3:
                cmp := a.uses - b.uses
            Case 4:
                if (currentNode.Kind != "file") {
                    fc := StrCompare(a.moduleName, b.moduleName, false)
                    cmp := (fc != 0) ? fc : (a.lineNum - b.lineNum)
                } else {
                    cmp := a.lineNum - b.lineNum
                }
            Case 5:
                cmp := StrCompare(a.context, b.context, false)
            Case 6:
                cmp := StrCompare(a.moduleName, b.moduleName, false)
            Case 7:
                cmp := (a.isHotstring ? 1 : 0) - (b.isHotstring ? 1 : 0)
            Case 8:
                cmp := StrCompare(a.group, b.group, false)
        }
        if (cmp = 0)
            cmp := StrCompare(a.info, b.info, false)
        if (cmp = 0)
            cmp := StrCompare(a.hk_display, b.hk_display, false)
        return cmdSortDesc ? -cmp : cmp
    }

    GetEntryIcon(e, defaultIcon) {
        if (e.dupStatus = "conflict")
            return "⚠️"
        if (e.dupStatus = "overlap")
            return "🔀"
        return defaultIcon
    }

    RefreshAllStatsAndView() {
        totalAllUses := 0
        for fObj in arr_Folders {
            fObj.TotalUses := 0
            for sObj in fObj.Scripts {
                sObj.TotalUses := 0
                for e in sObj.Entries {
                    e.uses := Integer(IniRead(g_StatsFile, "Stats", e.hk_raw, 0))
                    sObj.TotalUses += e.uses
                }
                fObj.TotalUses += sObj.TotalUses
            }
            totalAllUses += fObj.TotalUses
        }
        if (treeSortIdx = 5)
            RebuildTree()
        RefreshLV()
    }

    FitDescriptionColumn(isSingleFile) {
        col4W := isSingleFile ? 52 : 110
        LV.ModifyCol(4, col4W, isSingleFile ? L("Riga", "Line") : "File")
        lvW := Max(300, lastW - (12 + sidebarW + 8) - 12)
        descW := Max(180, lvW - 28 - 145 - col4W - 95 - 44 - 26)
        LV.ModifyCol(3, descW)
    }

    RefreshLV() {
        LV.Opt("-Redraw")
        LV.Delete()

        isSingleFile := (currentNode.Kind = "file")
        FitDescriptionColumn(isSingleFile)

        hkList := currentNode.Entries
        rowMap := Map()
        rowNum := 0
        sObj := ParseSearchQuery(SearchBox.Value)

        for e in hkList
            e.uses := Integer(IniRead(g_StatsFile, "Stats", e.hk_raw, 0))

        useFlatView := (!groupView || currentNode.Kind = "special")

        if (useFlatView) {
            filtered := []
            for e in hkList {
                if MatchesSearchObj(e, sObj)
                    filtered.Push(e)
            }
            if (currentNode.Kind = "special")
                OneGui_SortBy(filtered, (a, b) => StrCompare(a.hk_canonical a.context, b.hk_canonical b.context, false))
            else
                OneGui_SortBy(filtered, CompareEntries)

            for e in filtered {
                rowNum++
                col4 := isSingleFile ? e.lineNum : e.moduleName
                LV.Add("", GetEntryIcon(e, "•"), e.hk_display, e.info, col4, e.context, e.uses)
                rowMap[rowNum] := { isHeader: false, isInfo: false, refEntry: e }
            }
        } else {
            arr_Groups := []
            map_ByGroup := Map()
            for e in hkList {
                if !map_ByGroup.Has(e.group) {
                    gObj := { Name: e.group, Items: [], TotalUses: 0, FirstLine: e.lineNum }
                    map_ByGroup[e.group] := gObj
                    arr_Groups.Push(gObj)
                }
                gObj := map_ByGroup[e.group]
                gObj.Items.Push(e)
                gObj.TotalUses += e.uses
                if (e.lineNum < gObj.FirstLine)
                    gObj.FirstLine := e.lineNum
            }

            CmpGroups(a, b) {
                if (cmdSortIdx = 3) {
                    d := a.TotalUses - b.TotalUses
                    return cmdSortDesc ? -d : d
                }
                if (cmdSortIdx = 4 && isSingleFile) {
                    d := a.FirstLine - b.FirstLine
                    return cmdSortDesc ? -d : d
                }
                d := StrCompare(a.Name, b.Name, false)
                return (cmdSortIdx = 8 && cmdSortDesc) ? -d : d
            }
            OneGui_SortBy(arr_Groups, CmpGroups)

            colIdx := 0
            for gObj in arr_Groups {
                groupName := gObj.Name
                stateKey := currentNode.Key "_" groupName

                filteredEntries := []
                for e in gObj.Items {
                    if MatchesSearchObj(e, sObj)
                        filteredEntries.Push(e)
                }

                if (sObj.Mode != "empty") {
                    if (filteredEntries.Length = 0)
                        continue
                    isCollapsed := false
                } else {
                    isCollapsed := g_OneGuiCollapsed.Has(stateKey) ? g_OneGuiCollapsed[stateKey] : false
                }

                OneGui_SortBy(filteredEntries, CompareEntries)

                colIdx++
                icon := isCollapsed ? "▶" : "▼"
                rowNum++
                LV.Add("", icon, "[" colIdx "] " StrUpper(groupName) " (" filteredEntries.Length ")", "", "", "", "")
                rowMap[rowNum] := { isHeader: true, isInfo: false, groupName: groupName, stateKey: stateKey }

                if !isCollapsed {
                    for e in filteredEntries {
                        rowNum++
                        col4 := isSingleFile ? e.lineNum : e.moduleName
                        LV.Add("", GetEntryIcon(e, "  └"), e.hk_display, e.info, col4, e.context, e.uses)
                        rowMap[rowNum] := { isHeader: false, isInfo: false, refEntry: e }
                    }
                }
            }
        }

        if (rowNum = 0 && sObj.Mode = "key" && sObj.Raw != "") {
            rowNum++
            LV.Add("", "✅", sObj.Raw, "Combinazione LIBERA! Nessun comando attivo usa questi tasti.", "", "", "")
            rowMap[rowNum] := { isHeader: false, isInfo: true }
        }

        currentLVMap := rowMap
        g_OneGuiState["LVMap"] := currentLVMap
        LV.Opt("+Redraw")
    }

    GetSelectedRowObj() {
        rowNum := LV.GetNext(0, "Focused")
        if !rowNum
            rowNum := LV.GetNext(0)
        if !rowNum
            return false
        return currentLVMap.Has(rowNum) ? currentLVMap[rowNum] : false
    }

    HandleEnterKey() {
        if (gui_HK.FocusedCtrl == SearchBox) {
            Loop LV.GetCount() {
                if currentLVMap.Has(A_Index) && !currentLVMap[A_Index].isHeader && !currentLVMap[A_Index].isInfo {
                    LaunchEntry(currentLVMap[A_Index].refEntry)
                    return
                }
            }
            return
        }
        if (gui_HK.FocusedCtrl == TV) {
            OneGui_FocusListFirstRow()
            return
        }
        rowObj := GetSelectedRowObj()
        if (!rowObj || rowObj.isInfo)
            return
        if rowObj.isHeader {
            ToggleGroupCollapse(rowObj.stateKey)
        } else {
            LaunchEntry(rowObj.refEntry)
        }
    }

    ToggleGroupCollapse(stateKey) {
        currentState := g_OneGuiCollapsed.Has(stateKey) ? g_OneGuiCollapsed[stateKey] : false
        g_OneGuiCollapsed[stateKey] := !currentState
        OneGui_SaveCollapsedState(stateKey, !currentState)
        RefreshLV()
    }

    LV_DblClick(LVCtrl, rowNum) {
        if !currentLVMap.Has(rowNum)
            return
        rowObj := currentLVMap[rowNum]
        if rowObj.isInfo
            return
        if rowObj.isHeader {
            ToggleGroupCollapse(rowObj.stateKey)
            return
        }
        LaunchEntry(rowObj.refEntry)
    }

    LaunchSelected() {
        rowObj := GetSelectedRowObj()
        if (!rowObj || rowObj.isHeader || rowObj.isInfo) {
            Toast(L("⚠️ Seleziona prima una hotkey valida!", "⚠️ Select a valid hotkey first!"))
            return
        }
        LaunchEntry(rowObj.refEntry)
    }

    ; Lancia il comando SENZA chiudere OneGui, usando SendEvent + SendLevel(1) così le hook hotkey funzionano al 100%!
    LaunchEntry(entry) {
        global g_SkipStatsUntil, g_LastExternalHwnd

        if (entry.hk_canonical = "ctrl+alt+win+a") {
            Toast(L("ℹ️ InfaHub-AHK è già aperto!", "ℹ️ InfaHub-AHK is already open!"), 1500)
            return
        }

        if (entry.context = "Taskbar") {
            Toast(L("ℹ️ Questo comando si attiva passando il mouse sopra la Taskbar", "ℹ️ Hover over the Taskbar to trigger this command"), 2200)
            return
        }

        ; Verifica e focalizza la finestra bersaglio corretta senza chiudere OneGui
        targetHwnd := 0
        if (entry.context = "VS Code") {
            targetHwnd := WinExist("ahk_exe Code.exe")
            if !targetHwnd {
                Toast(L("⚠️ Apri prima VS Code per avviare questo comando!", "⚠️ Open VS Code first to run this command!"), 2200)
                return
            }
        } else if (entry.context = "Explorer" || entry.context = "Explorer/Dialog") {
            targetHwnd := WinExist("ahk_class CabinetWClass")
            if !targetHwnd {
                Toast(L("⚠️ Apri prima Esplora File per avviare questo comando!", "⚠️ Open File Explorer first to run this command!"), 2200)
                return
            }
        } else if (g_LastExternalHwnd && WinExist("ahk_id " g_LastExternalHwnd)) {
            targetHwnd := g_LastExternalHwnd
        }

        KeyWait("Enter", "T0.3")
        var_Send := ConvertHKToSend(entry.hk_raw)
        g_SkipStatsUntil := A_TickCount + 750
        RecordHotkeyUsage(entry.hk_raw)

        if (targetHwnd && targetHwnd != gui_HK.Hwnd) {
            try WinActivate("ahk_id " targetHwnd)
            Sleep(90)
        }

        ; SendEvent con SendLevel(1) attraversa il keyboard hook AHK anche con SendMode("Input") attivo!
        SendLevel(1)
        SendEvent(var_Send)
        SendLevel(0)

        Toast(L("🚀 Comando avviato: ", "🚀 Command launched: ") entry.hk_display, 2000)
        SetTimer(RefreshAllStatsAndView, -300)
    }

    ShowAllSameKey(hkDisp) {
        if (allNodeId && map_TreeNodes.Has(allNodeId)) {
            currentNode := map_TreeNodes[allNodeId]
            currentNodeKey := currentNode.Key
            TV.Modify(allNodeId, "Select Vis")
        }
        SearchBox.Value := "key:" hkDisp
        RefreshLV()
    }

    LV_ContextMenu(LVCtrl, Item, IsRightClick, X, Y) {
        if !Item || !currentLVMap.Has(Item) || currentLVMap[Item].isHeader || currentLVMap[Item].isInfo
            return

        e := currentLVMap[Item].refEntry
        ctx := Menu()
        ctx.Add(L("🚀 Lancia (senza chiudere GUI)", "🚀 Launch (keep GUI open)"), (*) => LaunchEntry(e))
        ctx.Add(L("💻 Apri in VS Code (", "💻 Open in VS Code (") e.moduleName ".ahk:" e.lineNum ")", (*) => OpenInVSCode(e.filePath, e.lineNum))
        ctx.Add(L("⌨️ Cambia Scorciatoia", "⌨️ Rebind Shortcut"), (*) => (OpenRebindDialog(e) ? FullRescanUI() : ""))
        ctx.Add(L("✏️ Modifica Descrizione", "✏️ Edit Description"), (*) => EditEntryDesc(e))
        ctx.Add()
        if (e.dupStatus = "conflict" || e.dupStatus = "overlap") {
            ctx.Add(L("⚠️ Apri Gestore Conflitti", "⚠️ Open Conflict Manager"), (*) => OpenConflictManager())
            ctx.Add(L("🔍 Mostra tutti i comandi con ", "🔍 Show all commands using ") e.hk_display, (*) => ShowAllSameKey(e.hk_display))
            ctx.Add()
        }
        ctx.Add(L("📋 Copia Hotkey (", "📋 Copy Hotkey (") e.hk_display ")", (*) => (A_Clipboard := e.hk_display, Toast(L("📋 Copiato: ", "📋 Copied: ") e.hk_display, 1500)))
        ctx.Add(L("📋 Copia Descrizione", "📋 Copy Description"), (*) => (A_Clipboard := e.info, Toast(L("📋 Descrizione copiata!", "📋 Description copied!"), 1500)))
        ctx.Add()
        ctx.Add(L("❌ Disabilita Comando (commenta e ricarica)", "❌ Disable Command (comment & reload)"), (*) => DisableEntry(e))
        ctx.Show(X, Y)
    }

    EditSelectedCode() {
        if (gui_HK.FocusedCtrl == TV && currentNode.Kind = "file") {
            OpenInVSCode(currentNode.FullPath)
            return
        }
        rowObj := GetSelectedRowObj()
        if (!rowObj || rowObj.isHeader || rowObj.isInfo) {
            if (currentNode.Kind = "file") {
                OpenInVSCode(currentNode.FullPath)
                return
            }
            Toast(L("⚠️ Seleziona prima una hotkey valida!", "⚠️ Select a valid hotkey first!"))
            return
        }
        e := rowObj.refEntry
        OpenInVSCode(e.filePath, e.lineNum)
    }

    EditSelectedDesc() {
        rowObj := GetSelectedRowObj()
        if (!rowObj || rowObj.isHeader || rowObj.isInfo) {
            Toast(L("⚠️ Seleziona prima un comando per modificarne la descrizione!", "⚠️ Select a command to edit its description first!"))
            return
        }
        EditEntryDesc(rowObj.refEntry)
    }

    EditEntryDesc(e) {
        global g_SuppressAutoReload
        newDesc := InputBox(
            L("Modifica la descrizione per ", "Edit description for ") e.hk_display L(":`n(Verrà salvata in ", ":`n(Will be saved in ") e.moduleName ".ahk)",
            L("Modifica Descrizione", "Edit Description"),
            "w430 h135",
            e.info
        )
        if (newDesc.Result = "Cancel")
            return

        try {
            g_SuppressAutoReload := true
            fileContent := FileRead(e.filePath, "UTF-8")
            fileLines := StrSplit(fileContent, "`n", "`r")
            oldLine := fileLines[e.lineNum]

            searchStart := InStr(oldLine, "::") + 2
            if RegExMatch(oldLine, "^\s*:[^:]*:[^:]+::", &hm)
                searchStart := hm.Pos + hm.Len

            tail := SubStr(oldLine, searchStart)
            if RegExMatch(tail, "\s+;.*$", &cm) {
                prefix := SubStr(oldLine, 1, searchStart + cm.Pos - 2)
                fileLines[e.lineNum] := RTrim(prefix) " " Chr(59) " " newDesc.Value
            } else {
                fileLines[e.lineNum] := RTrim(oldLine) " " Chr(59) " " newDesc.Value
            }

            WriteLinesUTF8(e.filePath, fileLines)
            RefreshWatchedFileTime(e.filePath)
            g_SuppressAutoReload := false

            e.info := newDesc.Value
            Toast(L("✅ Descrizione aggiornata!", "✅ Description updated!"), 1800)
            RefreshLV()
        } catch as err {
            g_SuppressAutoReload := false
            MsgBox(L("Errore durante il salvataggio:`n", "Error saving:`n") err.Message, L("Errore", "Error"), "IconX")
        }
    }

    DisableEntry(e) {
        if DisableEntryNoReload(e) {
            CloseGui()
            Sleep(250)
            Reload()
        }
    }

    WriteLinesUTF8(path, linesArr) {
        out := ""
        for idx, l in linesArr
            out .= (idx > 1 ? "`r`n" : "") l
        f := FileOpen(path, "w", "UTF-8")
        f.Write(out)
        f.Close()
    }

    ResizeGui(thisGui, minMax, W, H) {
        if (minMax = -1)
            return
        lastW := W
        lastH := H

        bodyH := Max(200, H - 190)
        lvX := 12 + sidebarW + 8
        lvW := Max(300, W - lvX - 12)

        searchW := Max(200, W - 62 - 104 - 6 - 28 - 4 - 12)
        try SearchBox.Move(, , searchW)
        try BtnCapture.Move(62 + searchW + 6)
        try BtnClear.Move(62 + searchW + 6 + 104 + 4)
        try gui_HK["SepTop"].Move(, , W - 24)
        try gui_HK["SepMid"].Move(, , W - 24)
        try TV.Move(, , sidebarW, bodyH)
        try LV.Move(lvX, , lvW, bodyH)
        try FitDescriptionColumn(currentNode.Kind = "file")
    }

    ToggleTheme(*) {
        global g_ConfigFile
        currentTheme := (currentTheme = "dark") ? "light" : "dark"
        IniWrite(currentTheme, g_ConfigFile, "OneGui", "Theme")
        T := map_Themes[currentTheme]
        ApplyTheme(T)
        BtnTheme.Text := T["toggleLabel"]
    }

    ApplyTheme(themeMap) {
        gui_HK.BackColor := themeMap["bg"]
        try gui_HK["LabelTitle"].Opt("c" themeMap["text"])
        try gui_HK["LabelSub"].Opt("c" themeMap["subtext"])
        try gui_HK["LblSearch"].Opt("c" themeMap["text"])
        try gui_HK["LblTreeSort"].Opt("c" themeMap["text"])
        try gui_HK["LblCmdSort"].Opt("c" themeMap["text"])
        try gui_HK["ChkGroupView"].Opt("c" themeMap["text"])
        try SearchBox.Opt("Background" themeMap["listBg"] " c" themeMap["text"])
        try TV.Opt("Background" themeMap["listBg"] " c" themeMap["listText"])
        try LV.Opt("Background" themeMap["listBg"] " c" themeMap["listText"])
    }

    CloseGui(*) {
        global g_OneGui, g_ConfigFile
        try {
            IniWrite(lastW, g_ConfigFile, "OneGui", "Width")
            IniWrite(lastH, g_ConfigFile, "OneGui", "Height")
        }
        if IsObject(g_OneGui) {
            try g_OneGui.Destroy()
            g_OneGui := ""
        }
    }

    EscapeForSendEvent(str) {
        out := ""
        Loop Parse, str {
            ch := A_LoopField
            if InStr("!+^#{}", ch)
                out .= "{" ch "}"
            else
                out .= ch
        }
        return out
    }

    ConvertHKToSend(hkLabel) {
        if (SubStr(hkLabel, 1, 3) = "hs:")
            return EscapeForSendEvent(SubStr(hkLabel, 4)) " "

        mods := ""
        idx := 1
        len := StrLen(hkLabel)
        while (idx < len) {
            ch := SubStr(hkLabel, idx, 1)
            if InStr("^!+#", ch)
                mods .= ch
            else if InStr("<>*~$ ", ch)
                mods .= ""
            else
                break
            idx++
        }
        key := Trim(SubStr(hkLabel, idx))
        return mods "{" key "}"
    }
}
