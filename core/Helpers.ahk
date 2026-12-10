; ==============================================================================
; CORE HELPERS - Funzioni riutilizzabili condivise da tutti i moduli
; ==============================================================================

; Mostra un ToolTip temporaneo pulito
Toast(msg, durationMs := 2000) {
    ToolTip(msg)
    SetTimer(() => ToolTip(), -Abs(durationMs))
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
        Toast("⚠️ Nessun testo selezionato!")
        return false
    }

    originalText := A_Clipboard
    try {
        newText := transformFn(originalText)
    } catch as err {
        A_Clipboard := savedClip
        Toast("⚠️ Errore: " err.Message, 2500)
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
