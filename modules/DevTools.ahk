; ==============================================================================
; MODULO DEV TOOLS & RICERCA WEB
; ==============================================================================

; ==============================================================================
; RICERCA WEB
; ==============================================================================

; GROUP: Web Search
^+m:: ; Search selected text on MDN Web Docs
{
    if !CopySelectedText(&sel) {
        Toast(L("⚠️ Nessun testo selezionato!", "⚠️ No text selected!"))
        return
    }
    Run("https://developer.mozilla.org/it/search?q=" UriEncode(Trim(sel)))
}

; GROUP: Web Search
^+s:: ; Search selected text on StackOverflow
{
    if !CopySelectedText(&sel) {
        Toast(L("⚠️ Nessun testo selezionato!", "⚠️ No text selected!"))
        return
    }
    Run("https://stackoverflow.com/search?q=" UriEncode(Trim(sel)))
}

; GROUP: Web Search
#Space:: ; Global Search Bar (prefixes: npm, yt, git, mdn, so)
{
    Query := InfaGui_InputBox(L("Prefissi: 'npm ', 'yt ', 'git ', 'mdn ', 'so ' oppure cerca su Google:", "Prefixes: 'npm ', 'yt ', 'git ', 'mdn ', 'so ' or search Google:"), L("🔍 Cerca Ovunque — InfaHub-AHK", "🔍 Search Everywhere — InfaHub-AHK"), "", 460)
    if (Query.Result = "Cancel" || Trim(Query.Value) = "")
        return

    testo := Trim(Query.Value)
    if (InStr(testo, "npm ") = 1)
        Run("https://www.npmjs.com/search?q=" UriEncode(SubStr(testo, 5)))
    else if (InStr(testo, "yt ") = 1)
        Run("https://www.youtube.com/results?search_query=" UriEncode(SubStr(testo, 4)))
    else if (InStr(testo, "git ") = 1)
        Run("https://github.com/search?q=" UriEncode(SubStr(testo, 5)))
    else if (InStr(testo, "mdn ") = 1)
        Run("https://developer.mozilla.org/it/search?q=" UriEncode(SubStr(testo, 5)))
    else if (InStr(testo, "so ") = 1)
        Run("https://stackoverflow.com/search?q=" UriEncode(SubStr(testo, 4)))
    else
        Run("https://www.google.com/search?q=" UriEncode(testo))
}

; ==============================================================================
; DEV TOOLS
; ==============================================================================

; GROUP: Dev Tools
#^l:: ; Smart Localhost (auto-detects active dev ports 5173/3000/8000/8080)
{
    devPorts := Map("3000", 1, "3001", 1, "4000", 1, "4173", 1, "5000", 1, "5173", 1, "5174", 1, "5500", 1, "8000", 1, "8080", 1, "8888", 1)
    res := RunCmdCapture("netstat -ano -p tcp")
    active := []
    seenPort := Map()

    Loop Parse, res.Output, "`n", "`r" {
        if !InStr(A_LoopField, "LISTENING")
            continue
        if RegExMatch(A_LoopField, "^\s*TCP\s+\S+:(\d+)\s+\S+\s+LISTENING\s+(\d+)", &m) {
            port := m[1], pid := Integer(m[2])
            if !devPorts.Has(port) || seenPort.Has(port)
                continue
            seenPort[port] := true
            procName := ""
            try procName := ProcessGetName(pid)
            active.Push({ port: port, proc: procName })
        }
    }

    if (active.Length = 0) {
        Run("http://localhost:5173")
        Toast(L("🌐 Nessun server rilevato, apro localhost:5173", "🌐 No server detected, opening localhost:5173"), 1800)
        return
    }

    if (active.Length = 1) {
        p := active[1].port
        Run("http://localhost:" p)
        Toast(L("🌐 Apro http://localhost:", "🌐 Opening http://localhost:") p (active[1].proc != "" ? " (" active[1].proc ")" : ""), 1800)
        return
    }

    LMenu := Menu()
    for item in active {
        portCopy := item.port
        label := "🌐 http://localhost:" portCopy (item.proc != "" ? "  (" item.proc ")" : "")
        LMenu.Add(label, Dev_MakeOpenUrlFn("http://localhost:" portCopy))
    }
    LMenu.Add()
    LMenu.Add(L("⚡ Apri comunque localhost:5173", "⚡ Open localhost:5173 anyway"), (*) => Run("http://localhost:5173"))
    InfaMenu_Show(LMenu)
}

Dev_MakeOpenUrlFn(url) {
    return (*) => Run(url)
}

; GROUP: Dev Tools
#!v:: ; Paste as plain text (strips HTML/font formatting)
{
    if (A_Clipboard = "")
        return
    savedClip := ClipboardAll()
    plain := A_Clipboard
    A_Clipboard := plain
    if ClipWait(1) {
        Send("^v")
        Sleep(160)
    }
    A_Clipboard := savedClip
}

; GROUP: Dev Tools
^#c:: ; HEX Color Picker (Left-click copies, Right-click/Esc cancels)
{
    CoordMode("Mouse", "Screen")
    CoordMode("Pixel", "Screen")
    Dev_SetCrosshairCursor()
    Toast(L("🎨 Click sinistro per copiare il colore (Esc o Click destro per annullare)", "🎨 Left-click to copy color (Esc or Right-click to cancel)"), 4000)

    cancelled := false
    while true {
        if GetKeyState("Escape", "P") || GetKeyState("RButton", "P") {
            cancelled := true
            break
        }
        if GetKeyState("LButton", "P")
            break
        Sleep(20)
    }

    Dev_RestoreCursor()
    if cancelled {
        Toast(L("❌ Color Picker annullato", "❌ Color Picker cancelled"), 1200)
        return
    }

    MouseGetPos(&mouseX, &mouseY)
    color := PixelGetColor(mouseX, mouseY)
    colorClean := "#" SubStr(color, 3)
    A_Clipboard := colorClean
    Toast(L("🎨 Colore copiato: ", "🎨 Color copied: ") colorClean)
}

Dev_SetCrosshairCursor() {
    hCursor := DllCall("LoadCursor", "Ptr", 0, "Int", 32515, "Ptr")
    DllCall("SetSystemCursor", "Ptr", hCursor, "Int", 32512)
}

Dev_RestoreCursor() {
    DllCall("SystemParametersInfo", "UInt", 0x0057, "UInt", 0, "Ptr", 0, "UInt", 0)
}

; GROUP: Dev Tools
^+k:: ; Toggle selected text between kebab-case and camelCase
{
    TransformSelection(ConvertCase, "🔄 Convertito: ")

    ConvertCase(txt) {
        if InStr(txt, "-") {
            parts := StrSplit(txt, "-")
            res := parts[1]
            Loop parts.Length - 1
                res .= StrTitle(parts[A_Index + 1])
            return res
        }
        return StrLower(RegExReplace(txt, "([A-Z])", "-$1"))
    }
}

; GROUP: Dev Tools
!u:: ; Toggle selected text between UPPERCASE and lowercase
{
    TransformSelection((txt) => (txt == StrUpper(txt)) ? StrLower(txt) : StrUpper(txt))
}

; GROUP: Dev Tools
!\:: ; Smart Window Switcher (cycles windows of the active app)
{
    AppName := WinGetProcessName("A")
    WinActivateBottom("ahk_exe " AppName)
}

; GROUP: Dev Tools
^!b:: ; Wrap selected text in `${...}`
{
    TransformSelection((txt) => "``${" txt "}``")
}

; GROUP: Dev Tools
^!f:: ; JSON Pretty-Print / Minify on selection (via Node.js)
{
    savedClip := ClipboardAll()
    A_Clipboard := ""
    Send("^c")
    if !ClipWait(1) {
        A_Clipboard := savedClip
        Toast(L("⚠️ Seleziona prima un blocco JSON!", "⚠️ Select a JSON block first!"))
        return
    }
    rawJson := Trim(A_Clipboard)
    A_Clipboard := savedClip

    tmpIn := A_Temp "\ahk_json_in.json"
    tmpOut := A_Temp "\ahk_json_out.json"
    try FileDelete(tmpIn)
    try FileDelete(tmpOut)

    f := FileOpen(tmpIn, "w", "UTF-8")
    f.Write(rawJson)
    f.Close()

    isMultiLine := InStr(rawJson, "`n") > 0
    indentArg := isMultiLine ? "0" : "2"
    nodeCode := "const fs=require('fs');const d=JSON.parse(fs.readFileSync(process.argv[1],'utf8'));fs.writeFileSync(process.argv[2],JSON.stringify(d,null,Number(process.argv[3]))); "

    res := RunCmdCapture('node -e "' nodeCode '" "' tmpIn '" "' tmpOut '" ' indentArg)
    try FileDelete(tmpIn)

    if (res.ExitCode != 0 || !FileExist(tmpOut)) {
        try FileDelete(tmpOut)
        Toast(L("⚠️ JSON non valido (o Node.js non trovato)", "⚠️ Invalid JSON (or Node.js not found)"), 2500)
        return
    }

    formatted := FileRead(tmpOut, "UTF-8")
    try FileDelete(tmpOut)

    PasteTextClean(formatted)
    Toast(isMultiLine ? L("📦 JSON minificato!", "📦 JSON minified!") : L("✨ JSON formattato!", "✨ JSON formatted!"), 1800)
}

; GROUP: Dev Tools
^!k:: ; Selective Port Killer (list open ports & kill specific PID or Node.js)
{
    PKGui := Gui("+AlwaysOnTop -MinimizeBox", L("Port Killer Selettivo", "Selective Port Killer"))
    PKGui.MarginX := 14, PKGui.MarginY := 14
    PKGui.SetFont("s9", "Segoe UI")
    PKGui.OnEvent("Escape", (*) => PKGui.Destroy())

    ChkDevOnly := PKGui.AddCheckbox("xm Checked", L("Mostra solo porte Dev / Node / Python / Java", "Show Dev / Node / Python / Java ports only"))
    LV_Ports := PKGui.AddListView("xm y+8 w480 h230 -Multi Grid", [L("Porta", "Port"), "PID", L("Processo", "Process"), L("Indirizzo", "Address")])
    LV_Ports.ModifyCol(1, 70), LV_Ports.ModifyCol(2, 70), LV_Ports.ModifyCol(3, 160), LV_Ports.ModifyCol(4, 160)

    BtnKill := PKGui.AddButton("xm y+10 w160 h32 Default", L("💀 Termina Selezionato", "💀 Kill Selected"))
    BtnRefresh := PKGui.AddButton("x+8 w110 h32", L("🔄 Aggiorna", "🔄 Refresh"))
    BtnKillNode := PKGui.AddButton("x+8 w194 h32", L("💣 Termina tutti i node.exe", "💣 Kill all node.exe"))

    LoadPorts() {
        LV_Ports.Opt("-Redraw")
        LV_Ports.Delete()
        devPorts := Map("3000", 1, "3001", 1, "4000", 1, "4173", 1, "5000", 1, "5173", 1, "5174", 1, "5500", 1, "8000", 1, "8080", 1, "8888", 1, "27017", 1)
        devProcs := Map("node.exe", 1, "python.exe", 1, "java.exe", 1, "javaw.exe", 1, "mongod.exe", 1, "vite.exe", 1)

        res := RunCmdCapture("netstat -ano -p tcp")
        seen := Map()
        Loop Parse, res.Output, "`n", "`r" {
            if !InStr(A_LoopField, "LISTENING")
                continue
            if RegExMatch(A_LoopField, "^\s*TCP\s+(\S+):(\d+)\s+\S+\s+LISTENING\s+(\d+)", &m) {
                addr := m[1], port := m[2], pid := Integer(m[3])
                uniq := port "_" pid
                if seen.Has(uniq)
                    continue
                seen[uniq] := true

                procName := ""
                try procName := ProcessGetName(pid)
                catch
                    procName := "(sistema)"

                if (ChkDevOnly.Value = 1) {
                    if !devPorts.Has(port) && !devProcs.Has(StrLower(procName))
                        continue
                }
                LV_Ports.Add("", port, pid, procName, addr)
            }
        }
        LV_Ports.ModifyCol(1, "Integer Sort")
        LV_Ports.Opt("+Redraw")
    }

    KillSelected(*) {
        row := LV_Ports.GetNext(0, "Focused")
        if !row
            row := LV_Ports.GetNext(0)
        if !row {
            Toast(L("⚠️ Seleziona una porta dalla lista!", "⚠️ Select a port from the list first!"))
            return
        }
        port := LV_Ports.GetText(row, 1)
        pid := LV_Ports.GetText(row, 2)
        proc := LV_Ports.GetText(row, 3)

        RunWait("taskkill /F /PID " pid, , "Hide")
        Toast(L("💀 Terminato ", "💀 Killed ") proc " (PID " pid L(", porta ", ", port ") port ")")
        Sleep(250)
        LoadPorts()
    }

    KillAllNode(*) {
        RunWait("taskkill /F /IM node.exe", , "Hide")
        Toast(L("💣 Tutti i processi node.exe terminati!", "💣 All node.exe processes terminated!"))
        Sleep(250)
        LoadPorts()
    }

    ChkDevOnly.OnEvent("Click", (*) => LoadPorts())
    BtnKill.OnEvent("Click", KillSelected)
    BtnRefresh.OnEvent("Click", (*) => LoadPorts())
    BtnKillNode.OnEvent("Click", KillAllNode)
    LV_Ports.OnEvent("DoubleClick", KillSelected)

    LoadPorts()
    InfaGui_ThemeAll(PKGui)
    PKGui.Show()
}

; GROUP: Dev Tools
^!c:: ; CSS clamp() Calculator
{
    ClampGui := Gui("+AlwaysOnTop -MinimizeBox", "CSS Clamp Calculator")
    ClampGui.MarginX := 15, ClampGui.MarginY := 15
    ClampGui.SetFont("s10", "Segoe UI")
    ClampGui.OnEvent("Escape", (*) => ClampGui.Destroy())

    ClampGui.Add("Text", "w125", "Min Width (px):")
    InMinW := ClampGui.Add("Edit", "x+10 w80", "320")

    ClampGui.Add("Text", "xm w125", "Max Width (px):")
    InMaxW := ClampGui.Add("Edit", "x+10 w80", "1200")

    ClampGui.Add("Text", "xm w125", "Min Font (px):")
    InMinF := ClampGui.Add("Edit", "x+10 w80", "16")

    ClampGui.Add("Text", "xm w125", "Max Font (px):")
    InMaxF := ClampGui.Add("Edit", "x+10 w80", "24")

    BtnCalc := ClampGui.Add("Button", "xm y+12 w215 h35 Default", L("Calcola e Copia", "Calculate & Copy"))
    BtnCalc.OnEvent("Click", CalcolaClamp)
    InfaGui_ThemeAll(ClampGui)
    ClampGui.Show()

    CalcolaClamp(*) {
        try {
            MinW := Float(InMinW.Value), MaxW := Float(InMaxW.Value)
            MinF := Float(InMinF.Value), MaxF := Float(InMaxF.Value)
        } catch {
            MsgBox(L("Inserisci solo valori numerici validi.", "Enter valid numeric values only."), L("Errore", "Error"), "Icon!")
            return
        }
        if (MinW = MaxW) {
            MsgBox(L("Le larghezze non possono essere identiche.", "Widths cannot be identical."), L("Errore", "Error"), "Icon!")
            return
        }

        Slope := (MaxF - MinF) / (MaxW - MinW)
        yAxisIntersection := MinF - (MinW * Slope)
        VwValue := Round(Slope * 100, 4)
        RemValue := Round(yAxisIntersection / 16, 4)
        MinRem := Round(MinF / 16, 4)
        MaxRem := Round(MaxF / 16, 4)

        Risultato := "font-size: clamp(" MinRem "rem, " VwValue "vw + " RemValue "rem, " MaxRem "rem);"
        A_Clipboard := Risultato
        ClampGui.Destroy()
        Toast(L("✅ Copiato negli appunti:`n", "✅ Copied to clipboard:`n") Risultato, 3000)
    }
}

; GROUP: Dev Tools
^!z:: ; Smart Folder Zip (excludes node_modules, .git & dist)
{
    folderPath := ""
    if WinActive("ahk_class CabinetWClass") {
        folderPath := GetActiveExplorerPath(true)
    } else if WinActive("ahk_exe Code.exe") {
        savedClip := ClipboardAll()
        A_Clipboard := ""
        Send("+!c")
        if ClipWait(1)
            folderPath := A_Clipboard
        A_Clipboard := savedClip
    }

    if (folderPath = "" || !InStr(FileExist(folderPath), "D")) {
        Toast(L("⚠️ Seleziona una CARTELLA da zippare (in Esplora File o VS Code)!", "⚠️ Select a FOLDER to zip (in Explorer or VS Code)!"), 2500)
        return
    }

    Toast(L("📦 Compressione in corso (ignoro node_modules, .git, dist)...", "📦 Compressing (excluding node_modules, .git, dist)..."), 10000)
    SplitPath(folderPath, &outFileName, &outDir)
    zipPath := outDir "\" outFileName ".zip"
    if FileExist(zipPath)
        FileDelete(zipPath)

    cmd := 'tar.exe -a -c -f "' zipPath '" --exclude="node_modules" --exclude=".git" --exclude="dist" -C "' outDir '" "' outFileName '"'
    RunWait(A_ComSpec ' /c "' cmd '"', , "Hide")
    Toast(L("✅ Cartella zippata:`n", "✅ Folder zipped:`n") zipPath, 3000)
}
; GROUP: Dev Tools
#!j:: ; Instant JWT Decoder (Header, Payload & expiration date)
{
    if !CopySelectedText(&sel) {
        Toast(L("⚠️ Seleziona prima un token JWT!", "⚠️ Select a JWT token first!"))
        return
    }
    token := Trim(sel, " `t`r`n`"'")
    if (InStr(token, "Bearer ") = 1)
        token := Trim(SubStr(token, 8))

    parts := StrSplit(token, ".")
    if (parts.Length < 2) {
        Toast(L("⚠️ Il testo selezionato non sembra un JWT valido!", "⚠️ Selected text does not look like a valid JWT!"), 2500)
        return
    }

    tmpIn := A_Temp "\ahk_jwt_in.txt"
    tmpOut := A_Temp "\ahk_jwt_out.txt"
    try FileDelete(tmpIn)
    try FileDelete(tmpOut)

    f := FileOpen(tmpIn, "w", "UTF-8")
    f.Write(token)
    f.Close()

    tmpJs := A_Temp "\ahk_jwt_dec.cjs"
    try FileDelete(tmpJs)

    jsCode := "const fs = require('fs');`n"
            . "const t = fs.readFileSync(process.argv[2], 'utf8').trim().split('.');`n"
            . "const dec = (s) => JSON.parse(Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));`n"
            . "const h = dec(t[0]);`n"
            . "const p = dec(t[1]);`n"
            . "let meta = '';`n"
            . "if (p.iat) meta += '" L("Emesso (iat): ", "Issued (iat): ") "' + new Date(p.iat * 1000).toLocaleString() + '\r\n';`n"
            . "if (p.exp) {`n"
            . "  const d = new Date(p.exp * 1000);`n"
            . "  const expired = Date.now() > p.exp * 1000;`n"
            . "  meta += '" L("Scadenza (exp): ", "Expires (exp): ") "' + d.toLocaleString() + (expired ? '" L(" [SCADUTO]", " [EXPIRED]") "' : '" L(" [VALIDO]", " [VALID]") "') + '\r\n';`n"
            . "}`n"
            . "const out = (meta ? meta + '\r\n' : '') + '=== HEADER ===\r\n' + JSON.stringify(h, null, 2).replace(/\n/g, '\r\n') + '\r\n\r\n=== PAYLOAD ===\r\n' + JSON.stringify(p, null, 2).replace(/\n/g, '\r\n');`n"
            . "fs.writeFileSync(process.argv[3], out, 'utf8');`n"

    fj := FileOpen(tmpJs, "w", "UTF-8")
    fj.Write(jsCode)
    fj.Close()

    res := RunCmdCapture('node "' tmpJs '" "' tmpIn '" "' tmpOut '"')
    try FileDelete(tmpIn)
    try FileDelete(tmpJs)

    if (res.ExitCode != 0 || !FileExist(tmpOut)) {
        try FileDelete(tmpOut)
        Toast(L("⚠️ Errore decodifica JWT (token non valido o Node.js assente)", "⚠️ JWT decode failed (invalid token or Node.js missing)"), 2800)
        return
    }

    decodedOut := FileRead(tmpOut, "UTF-8")
    try FileDelete(tmpOut)

    JwtGui := Gui("+AlwaysOnTop -MinimizeBox +Resize", "JWT Decoder")
    JwtGui.BackColor := "1E1E2E"
    JwtGui.MarginX := 12, JwtGui.MarginY := 12
    JwtGui.OnEvent("Escape", (*) => JwtGui.Destroy())

    JwtGui.SetFont("s9 cCDD6F4", "Consolas")
    EdtJwt := JwtGui.Add("Edit", "w540 h360 ReadOnly Multi VScroll Background181825", decodedOut)

    JwtGui.SetFont("s9 cCDD6F4", "Segoe UI")
    BtnCopy := JwtGui.Add("Button", "xm y+10 w160 h30 Default", L("📋 Copia Tutto", "📋 Copy All"))
    BtnClose := JwtGui.Add("Button", "x+8 w110 h30", L("Chiudi (Esc)", "Close (Esc)"))

    BtnCopy.OnEvent("Click", (*) => (A_Clipboard := decodedOut, Toast(L("📋 JWT decodificato copiato!", "📋 Decoded JWT copied!"), 1600)))
    BtnClose.OnEvent("Click", (*) => JwtGui.Destroy())

    InfaGui_ThemeAll(JwtGui)
    JwtGui.Show()
}

; GROUP: Dev Tools
#!r:: ; Convert px <-> rem on selection (16px base)
{
    TransformSelection(ConvertPxRem, "📐 Convertito: ")

    ConvertPxRem(txt) {
        ; Supporta anche piu valori nella stessa selezione (es. "16px 24px")
        out := txt
        converted := false

        ; Prima verifica se contiene px o rem
        if RegExMatch(out, "i)-?\d+(?:\.\d+)?\s*px\b") {
            pos := 1
            res := ""
            while RegExMatch(out, "i)(-?\d+(?:\.\d+)?)\s*px\b", &m, pos) {
                res .= SubStr(out, pos, m.Pos - pos)
                val := Round(Float(m[1]) / 16, 4)
                valStr := RegExReplace(String(val), "\.?0+$", "")
                res .= valStr "rem"
                pos := m.Pos + m.Len
                converted := true
            }
            res .= SubStr(out, pos)
            return converted ? res : ""
        } else if RegExMatch(out, "i)-?\d+(?:\.\d+)?\s*rem\b") {
            pos := 1
            res := ""
            while RegExMatch(out, "i)(-?\d+(?:\.\d+)?)\s*rem\b", &m, pos) {
                res .= SubStr(out, pos, m.Pos - pos)
                val := Round(Float(m[1]) * 16, 2)
                valStr := RegExReplace(String(val), "\.?0+$", "")
                res .= valStr "px"
                pos := m.Pos + m.Len
                converted := true
            }
            res .= SubStr(out, pos)
            return converted ? res : ""
        }
        Toast(L("⚠️ Seleziona un valore in px o rem (es. 24px o 1.5rem)", "⚠️ Select a px or rem value (e.g. 24px or 1.5rem)"))
        return ""
    }
}

; GROUP: Dev Tools
#!g:: ; Dev Generators Menu (UUID v4, JWT Secret, ISO Date, Unix Timestamp)
{
    GenMenu := Menu()
    GenMenu.Add("🆔 UUID v4", (*) => Dev_GenerateAndPaste("uuid"))
    GenMenu.Add(L("🔐 Segreto 64-hex (.env / JWT)", "🔐 64-hex Secret (.env / JWT)"), (*) => Dev_GenerateAndPaste("secret"))
    GenMenu.Add(L("📅 Data ISO 8601 (UTC)", "📅 ISO 8601 Date (UTC)"), (*) => Dev_GenerateAndPaste("iso"))
    GenMenu.Add(L("⏱️ Timestamp Unix (secondi)", "⏱️ Unix Timestamp (seconds)"), (*) => Dev_GenerateAndPaste("unix"))
    GenMenu.Add(L("📝 Lorem Ipsum breve", "📝 Short Lorem Ipsum"), (*) => Dev_GenerateAndPaste("lorem"))
    InfaMenu_Show(GenMenu)
}

Dev_GenerateAndPaste(kind) {
    val := ""
    if (kind = "uuid") {
        res := RunCmdCapture('node -e "console.log(require(`'crypto`').randomUUID())"')
        if (res.ExitCode = 0 && res.Output != "") {
            val := res.Output
        } else {
            ; Fallback nativo Windows CoCreateGuid
            guid := Buffer(16, 0)
            DllCall("ole32\CoCreateGuid", "Ptr", guid)
            strBuf := Buffer(78, 0)
            DllCall("ole32\StringFromGUID2", "Ptr", guid, "Ptr", strBuf, "Int", 39)
            val := StrLower(Trim(StrGet(strBuf, "UTF-16"), "{}"))
        }
    } else if (kind = "secret") {
        res := RunCmdCapture('node -e "console.log(require(`'crypto`').randomBytes(32).toString(`'hex`'))"')
        val := (res.ExitCode = 0 && res.Output != "") ? res.Output : ""
    } else if (kind = "iso") {
        val := FormatTime(A_NowUTC, "yyyy-MM-dd'T'HH:mm:ss'Z'")
    } else if (kind = "unix") {
        val := String(DateDiff(A_NowUTC, "19700101000000", "Seconds"))
    } else if (kind = "lorem") {
        val := "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua."
    }

    if (val = "") {
        Toast(L("⚠️ Generazione fallita (verifica Node.js)", "⚠️ Generation failed (check Node.js)"))
        return
    }
    Sleep(80)
    PasteTextClean(val)
    Toast(L("✨ Inserito: ", "✨ Inserted: ") (StrLen(val) > 36 ? SubStr(val, 1, 36) "..." : val), 1800)
}

; GROUP: Dev Tools
^!u:: ; Auto URL Encode / Decode on selection
{
    TransformSelection(ToggleUrlCodec, "🔗 URL: ")

    ToggleUrlCodec(txt) {
        if RegExMatch(txt, "%[0-9A-Fa-f]{2}")
            return UriDecode(txt, false)
        return UriEncode(txt)
    }
}
; ==============================================================================
; QUICK SCRATCHPAD & SCREEN OCR
; ==============================================================================

global g_ScratchGui := ""
global g_ScratchEdit := ""
global g_ScratchSaveFn := ""

; GROUP: Dev Tools
!+n::DevTools_ToggleScratchpad() ; Floating Quick Scratchpad (local auto-save)

DevTools_ToggleScratchpad() {
    global g_ScratchGui, g_ScratchEdit, g_ScratchSaveFn, g_ScratchpadFile, g_ObsidianRoot

    if IsObject(g_ScratchGui) && WinExist("ahk_id " g_ScratchGui.Hwnd) {
        if WinActive("ahk_id " g_ScratchGui.Hwnd) {
            SaveScratchNow()
            g_ScratchGui.Destroy()
            g_ScratchGui := ""
        } else {
            WinActivate("ahk_id " g_ScratchGui.Hwnd)
            try g_ScratchEdit.Focus()
        }
        return
    }

    initialText := ""
    if FileExist(g_ScratchpadFile) {
        try initialText := FileRead(g_ScratchpadFile, "UTF-8")
    }

    SGui := Gui("+AlwaysOnTop -MinimizeBox +Resize +MinSize360x260", "Quick Scratchpad (Alt+Shift+N)")
    g_ScratchGui := SGui
    SGui.BackColor := "1E1E2E"
    SGui.MarginX := 10, SGui.MarginY := 10

    SGui.SetFont("s9 cCDD6F4", "Segoe UI")
    BtnCopy  := SGui.Add("Button", "xm y8 w95 h25", L("📋 Copia", "📋 Copy"))
    BtnClear := SGui.Add("Button", "x+6 yp w85 h25", L("🧹 Pulisci", "🧹 Clear"))
    BtnInbox := SGui.Add("Button", "x+6 yp w135 h25", L("📥 Invia a Obsidian", "📥 Send to Obsidian"))
    ChkPin   := SGui.Add("Checkbox", "x+10 yp+4 Checked", "📌 Pin")
    LblStat  := SGui.Add("Text", "x+10 yp w85 c8990A8 Right", L("Salvato", "Saved"))

    SGui.SetFont("s10 cCDD6F4", "Consolas")
    Edt := SGui.Add("Edit", "xm y+10 w520 h320 Multi VScroll HScroll WantTab Background181825", initialText)
    g_ScratchEdit := Edt

    SaveScratchNow() {
        global g_ScratchEdit, g_ScratchpadFile
        if !IsObject(g_ScratchEdit)
            return
        try {
            f := FileOpen(g_ScratchpadFile, "w", "UTF-8")
            f.Write(g_ScratchEdit.Value)
            f.Close()
            try LblStat.Value := L("Salvato ✓", "Saved ✓")
        }
    }
    g_ScratchSaveFn := SaveScratchNow

    OnTextChange(*) {
        try LblStat.Value := L("Salvo...", "Saving...")
        SetTimer(g_ScratchSaveFn, -600)
    }

    OnSendToInbox(*) {
        txt := Trim(Edt.Value)
        if (txt = "") {
            Toast(L("⚠️ Scratchpad vuoto!", "⚠️ Scratchpad is empty!"), 1500)
            return
        }
        inboxPath := g_ObsidianRoot "\00 - Inbox\Inbox.md"
        timeStr := FormatTime(, "yyyy-MM-dd HH:mm")
        block := "`n- [ ] 📝 [" timeStr "] (da Scratchpad)`n  " StrReplace(txt, "`n", "`n  ") "`n"
        try {
            FileAppend(block, inboxPath, "UTF-8")
            Toast(L("✅ Inviato in Inbox.md!", "✅ Sent to Inbox.md!"), 2000)
        } catch as err {
            MsgBox(L("Errore scrittura Inbox:`n", "Error writing Inbox:`n") err.Message, L("Errore", "Error"), "IconX")
        }
    }

    OnCloseScratch(*) {
        global g_ScratchGui, g_ScratchEdit
        SetTimer(g_ScratchSaveFn, 0)
        SaveScratchNow()
        if IsObject(g_ScratchGui) {
            try g_ScratchGui.Destroy()
            g_ScratchGui := ""
            g_ScratchEdit := ""
        }
    }

    OnResizeScratch(thisGui, minMax, W, H) {
        if (minMax = -1)
            return
        try Edt.Move(, , W - 20, H - 55)
    }

    Edt.OnEvent("Change", OnTextChange)
    BtnCopy.OnEvent("Click", (*) => (A_Clipboard := Edt.Value, Toast(L("📋 Scratchpad copiato!", "📋 Scratchpad copied!"), 1400)))
    BtnClear.OnEvent("Click", (*) => (Edt.Value := "", SaveScratchNow(), Toast(L("🧹 Scratchpad svuotato", "🧹 Scratchpad cleared"), 1200)))
    BtnInbox.OnEvent("Click", OnSendToInbox)
    ChkPin.OnEvent("Click", (*) => WinSetAlwaysOnTop(ChkPin.Value, "ahk_id " SGui.Hwnd))
    SGui.OnEvent("Close", OnCloseScratch)
    SGui.OnEvent("Escape", OnCloseScratch)
    SGui.OnEvent("Size", OnResizeScratch)

    InfaGui_ThemeAll(SGui)
    SGui.Show("w540 h380")
    Edt.Focus()
}

; GROUP: Dev Tools
#!o:: ; Quick Screen OCR (native Windows 11 -> copies text to clipboard)
{
    CoordMode("Mouse", "Screen")
    Dev_SetCrosshairCursor()
    Toast(L("🔍 Trascina con il tasto sinistro sull'area da leggere (Esc / Click destro per annullare)", "🔍 Drag left-click over area to read (Esc / Right-click to cancel)"), 5000)

    cancelled := false
    while true {
        if GetKeyState("Escape", "P") || GetKeyState("RButton", "P") {
            cancelled := true
            break
        }
        if GetKeyState("LButton", "P")
            break
        Sleep(15)
    }

    if cancelled {
        Dev_RestoreCursor()
        Toast(L("❌ OCR annullato", "❌ OCR cancelled"), 1200)
        return
    }

    MouseGetPos(&startX, &startY)

    ; Rettangolo visivo semi-trasparente click-through
    SelGui := Gui("+AlwaysOnTop -Caption +ToolWindow +Border +E0x20")
    SelGui.BackColor := "3399FF"
    SelGui.Show("NoActivate x" startX " y" startY " w1 h1")
    WinSetTransparent(75, "ahk_id " SelGui.Hwnd)

    curX := startX, curY := startY
    while GetKeyState("LButton", "P") {
        if GetKeyState("Escape", "P") {
            cancelled := true
            break
        }
        MouseGetPos(&curX, &curY)
        rx := Min(startX, curX)
        ry := Min(startY, curY)
        rw := Max(1, Abs(curX - startX))
        rh := Max(1, Abs(curY - startY))
        SelGui.Move(rx, ry, rw, rh)
        Sleep(15)
    }

    SelGui.Destroy()
    Dev_RestoreCursor()

    if cancelled {
        Toast(L("❌ OCR annullato", "❌ OCR cancelled"), 1200)
        return
    }

    rx := Min(startX, curX)
    ry := Min(startY, curY)
    rw := Abs(curX - startX)
    rh := Abs(curY - startY)

    if (rw < 12 || rh < 12) {
        Toast(L("⚠️ Area troppo piccola per OCR!", "⚠️ Area too small for OCR!"), 1800)
        return
    }

    Toast(L("⏳ Riconoscimento testo OCR in corso...", "⏳ Running OCR text recognition..."), 8000)

    tmpPs1 := A_Temp "\ahk_ocr_run.ps1"
    tmpPng := A_Temp "\ahk_ocr_cap.png"
    tmpTxt := A_Temp "\ahk_ocr_out.txt"
    try FileDelete(tmpPs1)
    try FileDelete(tmpPng)
    try FileDelete(tmpTxt)

    psCode := "param([int]$x, [int]$y, [int]$w, [int]$h, [string]$imgPath, [string]$outPath)`r`n"
            . "Add-Type -AssemblyName System.Drawing`r`n"
            . "Add-Type -AssemblyName System.Runtime.WindowsRuntime`r`n"
            . "$bmp = New-Object System.Drawing.Bitmap($w, $h)`r`n"
            . "$g = [System.Drawing.Graphics]::FromImage($bmp)`r`n"
            . "$g.CopyFromScreen($x, $y, 0, 0, $bmp.Size)`r`n"
            . "$g.Dispose()`r`n"
            . "$bmp.Save($imgPath, [System.Drawing.Imaging.ImageFormat]::Png)`r`n"
            . "$bmp.Dispose()`r`n"
            . "$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation``1' })[0]`r`n"
            . "Function Await($WinRtTask, $ResultType) {`r`n"
            . "  $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)`r`n"
            . "  $netTask = $asTask.Invoke($null, @($WinRtTask))`r`n"
            . "  $netTask.Wait(-1) | Out-Null`r`n"
            . "  return $netTask.Result`r`n"
            . "}`r`n"
            . "[Windows.Storage.StorageFile,Windows.Storage,ContentType=WindowsRuntime] | Out-Null`r`n"
            . "[Windows.Graphics.Imaging.BitmapDecoder,Windows.Graphics.Imaging,ContentType=WindowsRuntime] | Out-Null`r`n"
            . "[Windows.Graphics.Imaging.SoftwareBitmap,Windows.Graphics.Imaging,ContentType=WindowsRuntime] | Out-Null`r`n"
            . "[Windows.Storage.Streams.IRandomAccessStream,Windows.Storage.Streams,ContentType=WindowsRuntime] | Out-Null`r`n"
            . "[Windows.Media.Ocr.OcrEngine,Windows.Foundation,ContentType=WindowsRuntime] | Out-Null`r`n"
            . "[Windows.Media.Ocr.OcrResult,Windows.Foundation,ContentType=WindowsRuntime] | Out-Null`r`n"
            . "$file = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync($imgPath)) ([Windows.Storage.StorageFile])`r`n"
            . "$stream = Await ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])`r`n"
            . "$decoder = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])`r`n"
            . "$softBmp = Await ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])`r`n"
            . "$engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()`r`n"
            . "$ocrRes = Await ($engine.RecognizeAsync($softBmp)) ([Windows.Media.Ocr.OcrResult])`r`n"
            . "$lines = ($ocrRes.Lines | ForEach-Object { $_.Text }) -join [Environment]::NewLine`r`n"
            . "[System.IO.File]::WriteAllText($outPath, $lines, [System.Text.UTF8Encoding]::new($false))`r`n"
            . "$stream.Dispose()`r`n"

    f := FileOpen(tmpPs1, "w", "UTF-8")
    f.Write(psCode)
    f.Close()

    cmd := 'powershell -NoProfile -ExecutionPolicy Bypass -File "' tmpPs1 '" -x ' rx ' -y ' ry ' -w ' rw ' -h ' rh ' -imgPath "' tmpPng '" -outPath "' tmpTxt '"'
    res := RunCmdCapture(cmd)

    ocrText := ""
    if FileExist(tmpTxt) {
        try ocrText := Trim(FileRead(tmpTxt, "UTF-8"), " `t`r`n")
    }
    try FileDelete(tmpPs1)
    try FileDelete(tmpPng)
    try FileDelete(tmpTxt)

    if (ocrText = "") {
        Toast(L("⚠️ Nessun testo rilevato nell'area selezionata!", "⚠️ No text detected in selected area!"), 2400)
        return
    }

    A_Clipboard := ocrText
    preview := StrLen(ocrText) > 90 ? SubStr(ocrText, 1, 90) "..." : ocrText
    Toast(L("✅ OCR copiato negli appunti:`n", "✅ OCR copied to clipboard:`n") preview, 3000)
}
; ==============================================================================
; DEVICES & SERVICES MONITOR + BACKUP HELPERS (InfaHub-AHK)
; ==============================================================================


Dev_ShowShellHub() {
    sse := '{"app":"shell"}'
    WebUi_OpenHub("shell", "", sse)
}



Dev_ShowMonitorHub() {
    sse := '{"app":"dev"}'
    WebUi_OpenHub("dev", "", sse)
}

Dev_RunManualBackup() {
    if !WebUi_EnsureServer()
        return
    Toast(L("💾 Creo backup completo e sincronizzo su Cloud...", "💾 Creating backup and syncing to Cloud..."), 15000)
    res := WebUi_Http("POST", "/api/backup/run", '{"source":"ahk"}', 30000)
    Toast("", 1) ; Dismiss progress toast cleanly before showing completion notification
    if (res.Ok && InStr(res.Text, '"ok":true')) {
        fileName := ""
        if RegExMatch(res.Text, '"filename":"([^"]+)"', &m)
            fileName := m[1]
        if InStr(res.Text, '"driveSynced":true')
            InfaGui_Notify(L("💾☁️ Backup + Cloud Sync", "💾☁️ Backup + Cloud Sync"), L("Backup creato e sincronizzato su Cloud:`n", "Backup created & synced to Cloud:`n") fileName, "settings", 8000, "backup")
        else if RegExMatch(res.Text, '"driveError":"([^"]+)"', &em)
            InfaGui_Notify(L("💾 Backup Locale (Errore Cloud)", "💾 Local Backup (Cloud Error)"), fileName "`n" em[1], "settings", 8500, "backup")
        else
            InfaGui_Notify(L("💾 Backup Completato", "💾 Backup Complete"), L("Archivio locale creato:`n", "Local archive created:`n") fileName, "settings", 7500, "backup")
    } else {
        Toast(L("⚠️ Errore durante il backup!", "⚠️ Backup failed!"), 2500)
    }
}
