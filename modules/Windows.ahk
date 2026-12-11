; ==============================================================================
; MODULO GESTIONE FINESTRE, TASKBAR VOLUME & WORKSPACE MANAGER v2
; ==============================================================================

; GROUP: Window Management
^Space:: ; Toggle "Always On Top" (Pin) for active window
{
    WinSetAlwaysOnTop(-1, "A")
    nomeFinestra := WinGetTitle("A")
    isPinned := WinGetExStyle("A") & 0x8
    Toast(isPinned ? "📌 PIN ATTIVATO`n" nomeFinestra : "❌ PIN DISATTIVATO`n" nomeFinestra)
}

; GROUP: Window Management
#WheelDown:: ; Decrease active window opacity (more transparent)
{
    curr := WinGetTransparent("A")
    if (curr = "")
        curr := 255
    WinSetTransparent(Max(30, curr - 15), "A")
}

; GROUP: Window Management
#WheelUp:: ; Increase active window opacity (more opaque)
{
    curr := WinGetTransparent("A")
    if (curr = "")
        return
    nextVal := curr + 15
    WinSetTransparent(nextVal >= 255 ? "Off" : nextVal, "A")
}

; GROUP: Window Management
#~LButton:: ; Reset active window opacity to 100%
{
    WinSetTransparent("Off", "A")
}

; GROUP: Window Management
^!Down:: ; Fast scroll down
{
    Loop 60 {
        Send("{WheelDown}")
        Sleep(10)
    }
    Toast("🔽 Picchiata completata!", 1200)
}

; GROUP: Window Management
^!Up:: ; Fast scroll up
{
    Loop 60 {
        Send("{WheelUp}")
        Sleep(10)
    }
    Toast("🔼 Risalita completata!", 1200)
}

; GROUP: Window Management
#!c:: ; Center & resize active window to 80% of current monitor
{
    hwnd := WinExist("A")
    if !hwnd
        return
    WinRestore("ahk_id " hwnd)
    monIdx := GetWindowMonitorIndex(hwnd)
    MonitorGetWorkArea(monIdx, &mL, &mT, &mR, &mB)
    monW := mR - mL
    monH := mB - mT
    newW := Round(monW * 0.80)
    newH := Round(monH * 0.82)
    newX := mL + Round((monW - newW) / 2)
    newY := mT + Round((monH - newH) / 2)
    WinMove(newX, newY, newW, newH, "ahk_id " hwnd)
    Toast("🪟 Finestra centrata (Monitor " monIdx ")", 1200)
}

; GROUP: Window Management
#!m:: ; Move active window to next monitor
{
    monCount := MonitorGetCount()
    if (monCount < 2) {
        Toast("🖥️ Nessun secondo monitor rilevato!", 1500)
        return
    }
    hwnd := WinExist("A")
    if !hwnd
        return
    wasMax := WinGetMinMax("ahk_id " hwnd) = 1
    currMon := GetWindowMonitorIndex(hwnd)
    nextMon := Mod(currMon, monCount) + 1

    MonitorGetWorkArea(currMon, &cL, &cT, &cR, &cB)
    MonitorGetWorkArea(nextMon, &nL, &nT, &nR, &nB)

    if wasMax
        WinRestore("ahk_id " hwnd)

    WinGetPos(&x, &y, &w, &h, "ahk_id " hwnd)
    relX := (x - cL) / Max(1, cR - cL)
    relY := (y - cT) / Max(1, cB - cT)
    newW := Min(w, nR - nL)
    newH := Min(h, nB - nT)
    newX := nL + Round(relX * (nR - nL))
    newY := nT + Round(relY * (nB - nT))

    newX := Max(nL, Min(newX, nR - newW))
    newY := Max(nT, Min(newY, nB - newH))

    WinMove(newX, newY, newW, newH, "ahk_id " hwnd)
    if wasMax
        WinMaximize("ahk_id " hwnd)
    Toast("🖥️ Spostata su Monitor " nextMon, 1200)
}

; GROUP: Window Management
#!Left:: ; Snap active window to left 65% of current monitor
{
    Windows_SnapSplit(0.0, 0.65, "⬅️ Split 65% Sinistra")
}

; GROUP: Window Management
#!Right:: ; Snap active window to right 35% of current monitor
{
    Windows_SnapSplit(0.65, 0.35, "➡️ Split 35% Destra")
}

Windows_SnapSplit(offsetRatio, widthRatio, toastMsg) {
    hwnd := WinExist("A")
    if !hwnd
        return
    WinRestore("ahk_id " hwnd)
    monIdx := GetWindowMonitorIndex(hwnd)
    MonitorGetWorkArea(monIdx, &mL, &mT, &mR, &mB)
    monW := mR - mL
    monH := mB - mT
    newX := mL + Round(monW * offsetRatio)
    newW := (offsetRatio + widthRatio >= 0.99) ? (mR - newX) : Round(monW * widthRatio)
    WinMove(newX, mT, newW, monH, "ahk_id " hwnd)
    Toast(toastMsg " (Monitor " monIdx ")", 1200)
}

; --- Volume con rotellina sulla Taskbar ---
MouseIsOverTaskbar() {
    MouseGetPos(, , &winId)
    try cls := WinGetClass("ahk_id " winId)
    catch
        return false
    return (cls = "Shell_TrayWnd" || cls = "Shell_SecondaryTrayWnd")
}

#HotIf MouseIsOverTaskbar()

; GROUP: Window Management
WheelUp:: ; Increase volume by scrolling mouse wheel on Taskbar
{
    try {
        if SoundGetMute()
            SoundSetMute(false)
        SoundSetVolume("+4")
        Toast("🔊 Volume: " Round(SoundGetVolume()) "%", 800)
    } catch {
        Send("{Volume_Up}")
    }
}

; GROUP: Window Management
WheelDown:: ; Decrease volume by scrolling mouse wheel on Taskbar
{
    try {
        SoundSetVolume("-4")
        Toast("🔉 Volume: " Round(SoundGetVolume()) "%", 800)
    } catch {
        Send("{Volume_Down}")
    }
}

; GROUP: Window Management
MButton:: ; Toggle audio Mute by middle-clicking Taskbar
{
    try {
        SoundSetMute(-1)
        Toast(SoundGetMute() ? "🔇 Audio Silenziato" : "🔊 Audio Attivo (" Round(SoundGetVolume()) "%)", 1000)
    } catch {
        Send("{Volume_Mute}")
    }
}

#HotIf

GetWindowMonitorIndex(hwnd) {
    WinGetPos(&x, &y, &w, &h, "ahk_id " hwnd)
    cx := x + w // 2
    cy := y + h // 2
    Loop MonitorGetCount() {
        MonitorGet(A_Index, &mL, &mT, &mR, &mB)
        if (cx >= mL && cx <= mR && cy >= mT && cy <= mB)
            return A_Index
    }
    return 1
}

; Restituisce le coordinate reali (normali) evitando -8,-8 (Maximized) e -32000 (Minimized)
GetSafeWindowBounds(hwnd) {
    minMax := 0
    try minMax := WinGetMinMax("ahk_id " hwnd)
    if (minMax = 0) {
        WinGetPos(&x, &y, &w, &h, "ahk_id " hwnd)
        return { X: x, Y: y, W: w, H: h, State: "Normal" }
    }

    wp := Buffer(44, 0)
    NumPut("UInt", 44, wp, 0)
    if DllCall("GetWindowPlacement", "Ptr", hwnd, "Ptr", wp) {
        left   := NumGet(wp, 28, "Int")
        top    := NumGet(wp, 32, "Int")
        right  := NumGet(wp, 36, "Int")
        bottom := NumGet(wp, 40, "Int")
        return { X: left, Y: top, W: right - left, H: bottom - top, State: (minMax = 1 ? "Max" : "Min") }
    }
    WinGetPos(&x, &y, &w, &h, "ahk_id " hwnd)
    return { X: x, Y: y, W: w, H: h, State: (minMax = 1 ? "Max" : "Normal") }
}

; ==============================================================================
; WORKSPACE MANAGER v2 (Salva, Modifica, Escludi App, Multi-Finestra, Multi-Monitor)
; ==============================================================================

; GROUP: Workspace Manager
^#w::WorkspaceManager_Show() ; Open Workspace Manager v2 (save/edit/launch multi-app layouts)

; Helper per leggere/scrivere la lista persistente di eseguibili esclusi
Ws_GetExcludedExes() {
    global g_WsIniFile
    defaultExcl := "SearchHost.exe|SearchApp.exe|ShellExperienceHost.exe|StartMenuExperienceHost.exe|TextInputHost.exe|ApplicationFrameHost.exe|SystemSettings.exe|Taskmgr.exe|NVIDIA Overlay.exe"
    raw := IniRead(g_WsIniFile, "__Settings__", "ExcludedExes", defaultExcl)
    exMap := Map()
    Loop Parse, raw, "|" {
        t := StrLower(Trim(A_LoopField))
        if (t != "")
            exMap[t] := true
    }
    return exMap
}

Ws_SaveExcludedExes(exMap) {
    global g_WsIniFile
    out := ""
    for k in exMap
        out .= (out != "" ? "|" : "") k
    IniWrite(out, g_WsIniFile, "__Settings__", "ExcludedExes")
}

; Normalizza il campo Extra (retrocompatibile con vecchi Workspaces.ini con URL tra virgolette)
Ws_DecodeTargetsToLines(extraStr) {
    extraStr := Trim(extraStr)
    if (extraStr = "")
        return ""
    if InStr(extraStr, "||") {
        parts := StrSplit(extraStr, "||")
        out := ""
        for p in parts {
            t := Trim(p, ' "')
            if (t != "")
                out .= (out != "" ? "`r`n" : "") t
        }
        return out
    }
    ; Retrocompatibilita con vecchio formato: "https://a" "https://b" (o con virgolette esterne tagliate da IniRead)
    if RegExMatch(extraStr, "i)https?://") && InStr(extraStr, '"') {
        clean := StrReplace(extraStr, '" "', "`r`n")
        clean := Trim(clean, '" ')
        return clean
    }
    return Trim(extraStr, '"')
}

Ws_EncodeLinesToIni(multilineStr) {
    out := ""
    Loop Parse, multilineStr, "`n", "`r" {
        t := Trim(A_LoopField, ' "')
        if (t != "")
            out .= (out != "" ? "||" : "") t
    }
    return out
}

Ws_FormatTargetsForList(iniExtra) {
    if (iniExtra = "")
        return ""
    if InStr(iniExtra, "||") {
        parts := StrSplit(iniExtra, "||")
        return "(" parts.Length " tab) " parts[1]
    }
    return iniExtra
}

WorkspaceManager_Show() {
    global g_WsIniFile

    MainGui := Gui("+AlwaysOnTop -MinimizeBox", "Workspace Manager v2")
    MainGui.MarginX := 15, MainGui.MarginY := 15
    MainGui.SetFont("s10", "Segoe UI")
    MainGui.OnEvent("Escape", (*) => MainGui.Destroy())

    MainGui.Add("Text", "w330", L("Seleziona un Workspace salvato:", "Select a saved Workspace:"))

    arr_WsNames := []
    if FileExist(g_WsIniFile) {
        try {
            str_Workspaces := IniRead(g_WsIniFile)
            Loop Parse, str_Workspaces, "`n", "`r" {
                name := Trim(A_LoopField)
                if (name != "" && SubStr(name, 1, 2) != "__")
                    arr_WsNames.Push(name)
            }
        }
    }

    ComboWs := MainGui.Add("ComboBox", "w330 Choose1", arr_WsNames)
    ChkNewWin := MainGui.Add("Checkbox", "xm y+10 Checked", L("Forza nuova finestra per Chrome/Edge/VS Code", "Force new window for Chrome/Edge/VS Code"))

    MainGui.Add("Text", "xm y+10 w330 h2 0x10")

    BtnAvvia := MainGui.Add("Button", "xm y+10 w330 h40 Default", L("🚀 AVVIA WORKSPACE", "🚀 LAUNCH WORKSPACE"))
    BtnCrea := MainGui.Add("Button", "xm y+8 w160 h34", L("➕ Crea Nuovo", "➕ Create New"))
    BtnModifica := MainGui.Add("Button", "x+10 w160 h34", L("✏️ Modifica / Elimina", "✏️ Edit / Delete"))
    BtnEsclusioni := MainGui.Add("Button", "xm y+8 w330 h28", L("🚫 Gestisci App Escluse dallo Scan", "🚫 Manage Scan Exclusions"))

    BtnAvvia.OnEvent("Click", (*) => LaunchWorkspace(ComboWs.Text, ChkNewWin.Value = 1, MainGui))
    BtnCrea.OnEvent("Click", (*) => OpenWorkspaceEditor("", MainGui))
    BtnModifica.OnEvent("Click", (*) => OpenWorkspaceEditor(ComboWs.Text, MainGui))
    BtnEsclusioni.OnEvent("Click", (*) => OpenExclusionsGui())

    InfaGui_ThemeAll(MainGui)
    MainGui.Show()

    ; ==========================================================================
    ; GESTIONE LISTA PERSISTENTE DI APP ESCLUSE
    ; ==========================================================================
    OpenExclusionsGui() {
        exMap := Ws_GetExcludedExes()
        exText := ""
        for k in exMap
            exText .= (exText != "" ? "`r`n" : "") k

        ExGui := Gui("+AlwaysOnTop -MinimizeBox", L("App Escluse dallo Scan", "Scan Exclusions"))
        ExGui.MarginX := 14, ExGui.MarginY := 14
        ExGui.SetFont("s9", "Segoe UI")
        ExGui.OnEvent("Escape", (*) => ExGui.Destroy())

        ExGui.Add("Text", "w360", "Un eseguibile per riga (es. Spotify.exe, Discord.exe).`nQueste app non appariranno quando premi 'Rileva Finestre':")
        EdtEx := ExGui.Add("Edit", "xm y+8 w360 r12 Multi VScroll", exText)
        BtnSaveEx := ExGui.Add("Button", "xm y+10 w360 h32 Default", L("💾 Salva Lista Esclusioni", "💾 Save Exclusion List"))

        SaveEx(*) {
            newMap := Map()
            Loop Parse, EdtEx.Value, "`n", "`r" {
                t := StrLower(Trim(A_LoopField))
                if (t != "")
                    newMap[t] := true
            }
            Ws_SaveExcludedExes(newMap)
            ExGui.Destroy()
            Toast("✅ Lista esclusioni salvata!", 1800)
        }

        BtnSaveEx.OnEvent("Click", SaveEx)
        InfaGui_ThemeAll(ExGui)
        ExGui.Show()
    }

    ; ==========================================================================
    ; EDITOR UNIFICATO: CREA NUOVO O MODIFICA ESISTENTE
    ; ==========================================================================
    OpenWorkspaceEditor(existingWsName, parentGui) {
        isEdit := (existingWsName != "")
        if (isEdit && (!FileExist(g_WsIniFile) || IniRead(g_WsIniFile, existingWsName, "Count", "0") = "0")) {
            MsgBox("Seleziona prima un workspace valido dal menu a tendina.", "Errore", "IconX")
            return
        }
        parentGui.Destroy()

        ; Dati completi per ogni riga della ListView (indicizzati per rowNum dinamico -> usiamo array parallelo)
        rowsData := []

        EdGui := Gui("+AlwaysOnTop -MinimizeBox +Resize +MinSize820x580", isEdit ? "Modifica Workspace: " existingWsName : "Crea Nuovo Workspace")
        EdGui.MarginX := 14, EdGui.MarginY := 12
        EdGui.SetFont("s9", "Segoe UI")
        EdGui.OnEvent("Escape", (*) => EdGui.Destroy())

        ; Barra superiore
        EdGui.Add("Text", "xm y15 w115", L("Nome Workspace:", "Workspace Name:"))
        InpName := EdGui.Add("Edit", "x+6 yp-3 w230", isEdit ? existingWsName : "Workspace_" FormatTime(, "ddMM_HHmm"))

        BtnScanReplace := EdGui.Add("Button", "x+12 yp-1 w155 h26", L("🔍 Rileva Finestre Ora", "🔍 Scan Open Windows"))
        BtnScanAppend := EdGui.Add("Button", "x+6 yp w140 h26", L("➕ Aggiungi Aperte", "➕ Append Open"))
        BtnAddManual := EdGui.Add("Button", "x+6 yp w125 h26", L("📝 Aggiungi App", "📝 Add App"))

        EdGui.Add("Text", "xm y+10 c666666", "Spunta le finestre da includere. Click destro su una riga per rimuoverla, testarla o escludere l'app per sempre.")

        LV := EdGui.Add("ListView", "xm y+5 w820 h210 Checked -Multi Grid", ["App", "Titolo", "Stato", "X", "Y", "W", "H", "Target / Schede"])
        LV.ModifyCol(1, 115), LV.ModifyCol(2, 165), LV.ModifyCol(3, 55), LV.ModifyCol(4, 50), LV.ModifyCol(5, 50), LV.ModifyCol(6, 50), LV.ModifyCol(7, 50), LV.ModifyCol(8, 265)

        ; --- Pannello Dettagli Riga Selezionata ---
        EdGui.Add("GroupBox", "xm y+10 w820 h178", L("Modifica Parametri Riga Selezionata", "Edit Selected Row Parameters"))

        EdGui.Add("Text", "xm+12 yp+24 w45", L("Stato:", "State:"))
        DropState := EdGui.Add("DropDownList", "x+4 yp-3 w85 Choose1", ["Normal", "Max"])
        EdGui.Add("Text", "x+14 yp+3 w16", "X:")
        EdtX := EdGui.Add("Edit", "x+4 yp-3 w55")
        EdGui.Add("Text", "x+10 yp+3 w16", "Y:")
        EdtY := EdGui.Add("Edit", "x+4 yp-3 w55")
        EdGui.Add("Text", "x+10 yp+3 w18", "W:")
        EdtW := EdGui.Add("Edit", "x+4 yp-3 w55")
        EdGui.Add("Text", "x+10 yp+3 w18", "H:")
        EdtH := EdGui.Add("Edit", "x+4 yp-3 w55")
        BtnSnapCurr := EdGui.Add("Button", "x+14 yp-1 w120 h24", L("📐 Usa 80% Schermo", "📐 Use 80% Screen"))
        BtnBrowseTarget := EdGui.Add("Button", "x+6 yp w115 h24", L("📂 Sfoglia Cartella", "📂 Browse Folder"))

        EdGui.Add("Text", "xm+12 y+12 w790", "Target / URL Chrome (uno per riga) oppure Percorso Cartella VS Code / Esplora File:")
        EdtTargets := EdGui.Add("Edit", "xm+12 y+4 w660 h72 Multi VScroll WantReturn")

        BtnApplyRow := EdGui.Add("Button", "x+10 yp w125 h34", L("✅ Applica a Riga", "✅ Apply to Row"))
        BtnTestRow := EdGui.Add("Button", "xp y+6 w125 h32", L("▶️ Testa Solo Riga", "▶️ Test Row Only"))

        ; Barra inferiore
        EdGui.Add("Text", "xm y+22 w820 h2 0x10")
        BtnSalva := EdGui.Add("Button", "xm y+10 w250 h36 Default", isEdit ? "💾 Salva Modifiche" : "💾 Salva Nuovo Workspace")
        BtnBack := EdGui.Add("Button", "x+10 yp w130 h36", L("⬅️ Indietro", "⬅️ Back"))
        BtnElimina := ""
        if isEdit
            BtnElimina := EdGui.Add("Button", "x+280 yp w150 h36", L("🗑️ Elimina Workspace", "🗑️ Delete Workspace"))

        ; --- Helper interni dell'Editor ---
        RebuildLV() {
            LV.Opt("-Redraw")
            LV.Delete()
            for item in rowsData {
                opts := item.Checked ? "Check" : ""
                LV.Add(opts, item.DisplayExe, item.Title, item.State, item.X, item.Y, item.W, item.H, Ws_FormatTargetsForList(item.Extra))
            }
            LV.Opt("+Redraw")
        }

        SyncChecksFromLV() {
            Loop LV.GetCount() {
                if (A_Index <= rowsData.Length)
                    rowsData[A_Index].Checked := (LV.GetNext(A_Index - 1, "Checked") == A_Index)
            }
        }

        LoadExisting() {
            appCount := Integer(IniRead(g_WsIniFile, existingWsName, "Count", 0))
            Loop appCount {
                p := "App" A_Index "_"
                proc := IniRead(g_WsIniFile, existingWsName, p "Exe", "")
                extraRaw := IniRead(g_WsIniFile, existingWsName, p "Extra", "")
                ; Normalizza eventuali vecchi formati
                normalizedExtra := Ws_EncodeLinesToIni(Ws_DecodeTargetsToLines(extraRaw))
                rowsData.Push({
                    Checked: true,
                    DisplayExe: proc,
                    Exe: RegExReplace(proc, "\s*\(Finestra \d+\)$", ""),
                    Title: IniRead(g_WsIniFile, existingWsName, p "Title", ""),
                    State: IniRead(g_WsIniFile, existingWsName, p "State", "Normal"),
                    X: IniRead(g_WsIniFile, existingWsName, p "X", "100"),
                    Y: IniRead(g_WsIniFile, existingWsName, p "Y", "100"),
                    W: IniRead(g_WsIniFile, existingWsName, p "W", "1200"),
                    H: IniRead(g_WsIniFile, existingWsName, p "H", "800"),
                    Extra: normalizedExtra,
                    Path: IniRead(g_WsIniFile, existingWsName, p "Path", proc)
                })
            }
            RebuildLV()
        }

        ScanRunningWindows(appendMode := false) {
            SyncChecksFromLV()
            if !appendMode
                rowsData := []

            exMap := Ws_GetExcludedExes()
            Toast("🔍 Scansione finestre e schede in corso...", 15000)
            EdGui.Hide()
            Sleep(120)

            appCounts := Map()
            scanned := []

            for hwnd in WinGetList() {
                if (hwnd = EdGui.Hwnd)
                    continue
                winTitle := ""
                winProc := ""
                try {
                    winTitle := WinGetTitle(hwnd)
                    winProc := WinGetProcessName(hwnd)
                } catch
                    continue

                if (winTitle = "" || winTitle = "Program Manager" || InStr(winProc, "AutoHotkey"))
                    continue
                if exMap.Has(StrLower(winProc))
                    continue
                try {
                    if (WinGetExStyle(hwnd) & 0x08000000) ; WS_EX_NOACTIVATE
                        continue
                }

                bounds := GetSafeWindowBounds(hwnd)
                ; Ignora finestre minimizzate invisibili di sistema con dimensioni 0
                if (bounds.W <= 50 || bounds.H <= 50)
                    continue

                try winPath := WinGetProcessPath(hwnd)
                catch
                    winPath := winProc

                extractedExtra := ""
                procLow := StrLower(winProc)

                if (procLow = "explorer.exe") {
                    try {
                        for window in ComObject("Shell.Application").Windows {
                            if (window.hwnd == hwnd) {
                                extractedExtra := window.Document.Folder.Self.Path
                                break
                            }
                        }
                    }
                } else if (procLow = "chrome.exe" || procLow = "msedge.exe" || procLow = "brave.exe") {
                    extractedExtra := ExtractBrowserTabs(hwnd)
                } else if (procLow = "code.exe") {
                    extractedExtra := GetVSCodeProjectPath(hwnd, true)
                }

                appCounts[winProc] := appCounts.Has(winProc) ? appCounts[winProc] + 1 : 1
                scanned.Push({
                    Checked: true,
                    Exe: winProc,
                    Title: winTitle,
                    State: (bounds.State = "Max" ? "Max" : "Normal"),
                    X: bounds.X,
                    Y: bounds.Y,
                    W: bounds.W,
                    H: bounds.H,
                    Extra: extractedExtra,
                    Path: winPath
                })
            }

            appCounters := Map()
            for item in scanned {
                appCounters[item.Exe] := appCounters.Has(item.Exe) ? appCounters[item.Exe] + 1 : 1
                item.DisplayExe := appCounts[item.Exe] > 1 ? item.Exe " (Finestra " appCounters[item.Exe] ")" : item.Exe
                rowsData.Push(item)
            }

            InfaGui_ThemeAll(EdGui)
            EdGui.Show()
            RebuildLV()
            Toast("✅ Rilevate " scanned.Length " finestre!", 2000)
        }

        ExtractBrowserTabs(hwnd) {
            try WinActivate("ahk_id " hwnd)
            if !WinWaitActive("ahk_id " hwnd, , 1.5)
                return ""
            Sleep(120)

            clipSaved := ClipboardAll()
            urls := []
            firstSig := ""

            Loop 30 {
                A_Clipboard := ""
                Send("^l")
                Sleep(65)
                Send("^c")
                currUrl := ClipWait(0.5) ? Trim(A_Clipboard) : ""
                currTitle := WinGetTitle("ahk_id " hwnd)
                sig := currUrl "|" currTitle

                if (A_Index > 1 && sig = firstSig)
                    break
                if (A_Index = 1)
                    firstSig := sig

                if (currUrl != "" && RegExMatch(currUrl, "i)^(https?://|file://|chrome://|edge://)")) {
                    urls.Push(currUrl)
                }

                Send("^{Tab}")
                Sleep(140)
            }

            A_Clipboard := clipSaved
            out := ""
            for u in urls
                out .= (out != "" ? "||" : "") u
            return out
        }

        OnRowSelect(Ctrl, Item, Selected) {
            if (!Selected || Item < 1 || Item > rowsData.Length)
                return
            d := rowsData[Item]
            DropState.Choose(d.State = "Max" ? 2 : 1)
            EdtX.Value := d.X
            EdtY.Value := d.Y
            EdtW.Value := d.W
            EdtH.Value := d.H
            EdtTargets.Value := Ws_DecodeTargetsToLines(d.Extra)
        }

        OnApplyRow(*) {
            rowNum := LV.GetNext(0, "Focused")
            if (!rowNum || rowNum > rowsData.Length) {
                Toast("⚠️ Seleziona prima una riga dalla lista!", 1500)
                return
            }
            SyncChecksFromLV()
            d := rowsData[rowNum]
            d.State := DropState.Text
            d.X := Trim(EdtX.Value)
            d.Y := Trim(EdtY.Value)
            d.W := Trim(EdtW.Value)
            d.H := Trim(EdtH.Value)
            d.Extra := Ws_EncodeLinesToIni(EdtTargets.Value)
            RebuildLV()
            LV.Modify(rowNum, "Select Focus Vis")
            Toast("✅ Riga aggiornata!", 1100)
        }

        OnTestRow(*) {
            rowNum := LV.GetNext(0, "Focused")
            if (!rowNum || rowNum > rowsData.Length) {
                Toast("⚠️ Seleziona prima una riga da testare!", 1500)
                return
            }
            OnApplyRow()
            LaunchSingleAppEntry(rowsData[rowNum], true)
        }

        OnSnap80(*) {
            MonitorGetWorkArea(1, &mL, &mT, &mR, &mB)
            w := Round((mR - mL) * 0.80)
            h := Round((mB - mT) * 0.82)
            EdtX.Value := mL + Round(((mR - mL) - w) / 2)
            EdtY.Value := mT + Round(((mB - mT) - h) / 2)
            EdtW.Value := w
            EdtH.Value := h
            DropState.Choose(1)
        }

        OnBrowseTarget(*) {
            picked := DirSelect(, 3, "Seleziona cartella (per VS Code o Esplora File)")
            if (picked != "")
                EdtTargets.Value := picked
        }

        OnAddManualApp(*) {
            SyncChecksFromLV()
            exeFile := FileSelect(3, "C:\Program Files", "Seleziona eseguibile (.exe) dell'app", "Applicazioni (*.exe)")
            if (exeFile = "")
                return
            SplitPath(exeFile, &exeName, , , &baseTitle)
            MonitorGetWorkArea(1, &mL, &mT, &mR, &mB)
            rowsData.Push({
                Checked: true,
                DisplayExe: exeName,
                Exe: exeName,
                Title: baseTitle,
                State: "Normal",
                X: mL + 100,
                Y: mT + 80,
                W: 1200,
                H: 760,
                Extra: "",
                Path: exeFile
            })
            RebuildLV()
            lastIdx := rowsData.Length
            LV.Modify(lastIdx, "Select Focus Vis")
            OnRowSelect(LV, lastIdx, true)
        }

        OnLVContextMenu(Ctrl, Item, IsRightClick, X, Y) {
            if (!Item || Item > rowsData.Length)
                return
            d := rowsData[Item]
            ctx := Menu()
            ctx.Add(L("▶️ Testa avvio di questa riga", "▶️ Test launch this row"), (*) => LaunchSingleAppEntry(d, true))
            ctx.Add(L("🗑️ Rimuovi riga da questo Workspace", "🗑️ Remove row from Workspace"), (*) => RemoveRow(Item))
            ctx.Add()
            ctx.Add("🚫 Escludi sempre '" d.Exe "' dallo scan", (*) => ExcludeAppForever(Item))
            ctx.Show(X, Y)
        }

        RemoveRow(idx) {
            SyncChecksFromLV()
            rowsData.RemoveAt(idx)
            RebuildLV()
            Toast("🗑️ Riga rimossa", 1200)
        }

        ExcludeAppForever(idx) {
            exeLow := StrLower(rowsData[idx].Exe)
            exMap := Ws_GetExcludedExes()
            exMap[exeLow] := true
            Ws_SaveExcludedExes(exMap)
            RemoveRow(idx)
            Toast("🚫 '" exeLow "' aggiunta alle esclusioni permanenti!", 2200)
        }

        OnSave(*) {
            SyncChecksFromLV()
            newName := Trim(InpName.Value)
            if (newName = "" || SubStr(newName, 1, 2) = "__") {
                MsgBox("Inserisci un nome valido per il Workspace!", "Errore", "IconX")
                return
            }

            selectedItems := []
            for d in rowsData {
                if d.Checked
                    selectedItems.Push(d)
            }
            if (selectedItems.Length = 0) {
                MsgBox("Spunta almeno un'app da salvare!", "Attenzione", "Icon!")
                return
            }

            ; Se e' stato rinominato, rimuovi il vecchio nome
            if (isEdit && existingWsName != newName) {
                try IniDelete(g_WsIniFile, existingWsName)
            }
            if (IniRead(g_WsIniFile, newName, "Count", "0") != "0")
                IniDelete(g_WsIniFile, newName)

            IniWrite(selectedItems.Length, g_WsIniFile, newName, "Count")
            for idx, o in selectedItems {
                p := "App" idx "_"
                IniWrite(o.DisplayExe, g_WsIniFile, newName, p "Exe")
                IniWrite(o.Title, g_WsIniFile, newName, p "Title")
                IniWrite(o.State, g_WsIniFile, newName, p "State")
                IniWrite(o.X, g_WsIniFile, newName, p "X")
                IniWrite(o.Y, g_WsIniFile, newName, p "Y")
                IniWrite(o.W, g_WsIniFile, newName, p "W")
                IniWrite(o.H, g_WsIniFile, newName, p "H")
                IniWrite(o.Extra, g_WsIniFile, newName, p "Extra")
                IniWrite(o.Path, g_WsIniFile, newName, p "Path")
            }

            EdGui.Destroy()
            Toast("✅ Workspace '" newName "' salvato (" selectedItems.Length " app)!", 2500)
        }

        OnDelete(*) {
            if (MsgBox(L("Eliminare definitivamente '" existingWsName "'?", "Permanently delete '" existingWsName "'?"), L("Conferma", "Confirm"), "YesNo Icon?") = "Yes") {
                IniDelete(g_WsIniFile, existingWsName)
                EdGui.Destroy()
                Toast("🗑️ Workspace eliminato!", 1800)
            }
        }

        BtnScanReplace.OnEvent("Click", (*) => ScanRunningWindows(false))
        BtnScanAppend.OnEvent("Click", (*) => ScanRunningWindows(true))
        BtnAddManual.OnEvent("Click", OnAddManualApp)
        BtnSnapCurr.OnEvent("Click", OnSnap80)
        BtnBrowseTarget.OnEvent("Click", OnBrowseTarget)
        BtnApplyRow.OnEvent("Click", OnApplyRow)
        BtnTestRow.OnEvent("Click", OnTestRow)
        BtnSalva.OnEvent("Click", OnSave)
        BtnBack.OnEvent("Click", (*) => (EdGui.Destroy(), WorkspaceManager_Show()))
        if IsObject(BtnElimina)
            BtnElimina.OnEvent("Click", OnDelete)

        LV.OnEvent("ItemSelect", OnRowSelect)
        LV.OnEvent("ContextMenu", OnLVContextMenu)

        if isEdit
            LoadExisting()

        EdGui.Show()
    }

    ; ==========================================================================
    ; AVVIO AFFIDABILE SINGOLA APP CON TRACKING HWND (ANTI-SOVRAPPOSIZIONE)
    ; ==========================================================================
    LaunchSingleAppEntry(o, forceNewWindow := true) {
        proc := RegExReplace(o.Exe, "\s*\(Finestra \d+\)$", "")
        procLow := StrLower(proc)
        safePath := InStr(o.Path, " ") ? '"' o.Path '"' : o.Path
        extra := o.Extra

        ; Snapshot di tutte le finestre gia aperte PRIMA del lancio
        beforeHwnds := Map()
        for h in WinGetList("ahk_exe " proc)
            beforeHwnds[h] := true

        runCmd := safePath
        if (procLow = "explorer.exe" && extra != "") {
            runCmd := 'explorer.exe "' extra '"'
        } else if (procLow = "chrome.exe" || procLow = "msedge.exe" || procLow = "brave.exe") {
            urlArgs := ""
            if (extra != "") {
                for u in StrSplit(extra, "||") {
                    t := Trim(u, ' "')
                    if (t != "")
                        urlArgs .= ' "' t '"'
                }
            }
            newWinFlag := forceNewWindow ? " --new-window" : ""
            runCmd := safePath newWinFlag urlArgs
        } else if (procLow = "code.exe") {
            newWinFlag := forceNewWindow ? " -n" : ""
            if (extra != "" && !InStr(extra, "C:\INSERISCI_PERCORSO"))
                runCmd := safePath newWinFlag ' "' extra '"'
            else
                runCmd := safePath newWinFlag
        } else if (extra != "" && !InStr(extra, "C:\INSERISCI_PERCORSO")) {
            runCmd := safePath ' "' extra '"'
        }

        try {
            Run(runCmd)
        } catch as err {
            MsgBox("Impossibile avviare " proc ":`n" err.Message, "Errore Avvio", "IconX")
            return
        }

        ; Attende fino a 5 secondi una NUOVA finestra visibile di quel processo
        targetHwnd := 0
        deadline := A_TickCount + 5000
        while (A_TickCount < deadline) {
            for h in WinGetList("ahk_exe " proc) {
                if !beforeHwnds.Has(h) {
                    try {
                        if (WinGetTitle("ahk_id " h) != "") {
                            targetHwnd := h
                            break
                        }
                    }
                }
            }
            if targetHwnd
                break
            Sleep(150)
        }

        ; Fallback per app single-instance (es. Obsidian, Spotify) che riattivano la finestra esistente
        if !targetHwnd
            targetHwnd := WinExist("ahk_exe " proc)

        if targetHwnd {
            Sleep(150)
            try {
                WinRestore("ahk_id " targetHwnd)
                WinMove(Integer(o.X), Integer(o.Y), Integer(o.W), Integer(o.H), "ahk_id " targetHwnd)
                if (o.State = "Max")
                    WinMaximize("ahk_id " targetHwnd)
            }
        }
    }

    LaunchWorkspace(wsName, forceNewWin, guiObj) {
        if (wsName = "")
            return
        appCount := Integer(IniRead(g_WsIniFile, wsName, "Count", 0))
        if (appCount = 0) {
            MsgBox("Workspace vuoto o inesistente.", "Errore", "IconX")
            return
        }

        guiObj.Destroy()
        Toast("🚀 Avvio Workspace '" wsName "' (" appCount " app)...", 15000)

        Loop appCount {
            p := "App" A_Index "_"
            procRaw := IniRead(g_WsIniFile, wsName, p "Exe", "")
            extraRaw := IniRead(g_WsIniFile, wsName, p "Extra", "")
            entry := {
                Exe: RegExReplace(procRaw, "\s*\(Finestra \d+\)$", ""),
                Path: IniRead(g_WsIniFile, wsName, p "Path", procRaw),
                State: IniRead(g_WsIniFile, wsName, p "State", "Normal"),
                X: IniRead(g_WsIniFile, wsName, p "X", "100"),
                Y: IniRead(g_WsIniFile, wsName, p "Y", "100"),
                W: IniRead(g_WsIniFile, wsName, p "W", "1200"),
                H: IniRead(g_WsIniFile, wsName, p "H", "800"),
                Extra: Ws_EncodeLinesToIni(Ws_DecodeTargetsToLines(extraRaw))
            }
            LaunchSingleAppEntry(entry, forceNewWin)
            Sleep(300)
        }

        Toast("✅ Workspace '" wsName "' avviato!", 2200)
    }
}
