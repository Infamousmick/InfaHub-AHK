; ==============================================================================
; MODULO OBSIDIAN & PRODUTTIVITÀ
; ==============================================================================


Obsidian_ResolvePath(subOrAbs) {
    global g_ObsidianRoot
    p := Trim(subOrAbs)
    if (p = "")
        return g_ObsidianRoot
    if RegExMatch(p, "^[A-Za-z]:\\") || SubStr(p, 1, 2) = "\\"
        return p
    return RTrim(g_ObsidianRoot, "\") "\" LTrim(p, "\")
}

Obsidian_RequireConfigured() {
    global g_ObsidianRoot
    Suite_LoadUserSettings()
    if (g_ObsidianRoot != "" && DirExist(g_ObsidianRoot))
        return true
    ans := MsgBox(L("Percorso Vault Obsidian non configurato.`nVuoi aprire le Impostazioni di InfaHub-AHK?", "Obsidian Vault path not configured yet.`nOpen InfaHub-AHK Settings now?"), "Obsidian Config", "YesNo Icon?")
    if (ans = "Yes")
        WebUi_OpenHub("obsidian", "", '{"app":"obsidian"}')
    return false
}


; GROUP: Obsidian & Notes
#s:: ; Open Obsidian Snippet Library (live search)
{
    if !Obsidian_RequireConfigured()

        return

    global g_ObsidianSnips
    percorsoFile := Obsidian_ResolvePath(g_ObsidianSnips != "" ? g_ObsidianSnips : "Snippets.md")
    if !FileExist(percorsoFile) {
        MsgBox(L("File non trovato:`n", "File not found:`n") percorsoFile, L("Errore", "Error"), "IconX")
        return
    }

    contenutoFile := FileRead(percorsoFile, "UTF-8")
    mappaSnippet := Map()
    listaNomi := []

    inBlocco := false
    nomeCorrente := ""
    codiceCorrente := ""

    Loop Parse, contenutoFile, "`n", "`r" {
        riga := A_LoopField
        if RegExMatch(riga, "^#{2,4}\s+(.*)", &m) {
            nomeCorrente := Trim(m[1])
            continue
        }
        if RegExMatch(riga, "^\s*\x60{3}") {
            if !inBlocco {
                inBlocco := true
                codiceCorrente := ""
            } else {
                inBlocco := false
                if (nomeCorrente != "") {
                    mappaSnippet[nomeCorrente] := RTrim(codiceCorrente, "`n")
                    listaNomi.Push(nomeCorrente)
                    nomeCorrente := ""
                }
            }
            continue
        }
        if inBlocco
            codiceCorrente .= riga "`n"
    }

    if (listaNomi.Length = 0) {
        MsgBox(L("Nessuno snippet formattato trovato in Snippets.md.", "No formatted snippets found in Snippets.md."), L("Attenzione", "Warning"), "Icon!")
        return
    }

    SnipGui := Gui("+AlwaysOnTop -MinimizeBox", L("Libreria Snippet (Obsidian)", "Snippet Library (Obsidian)"))
    SnipGui.MarginX := 14, SnipGui.MarginY := 14
    SnipGui.SetFont("s9", "Segoe UI")
    SnipGui.OnEvent("Escape", (*) => SnipGui.Destroy())

    SnipGui.Add("Text", , L("Filtra snippet:", "Filter snippets:"))
    EdtFilter := SnipGui.Add("Edit", "w380")
    LB_Snips := SnipGui.Add("ListBox", "w380 r10 Choose1", listaNomi)
    BtnPaste := SnipGui.Add("Button", "w380 h34 Default", L("📋 Incolla Snippet", "📋 Paste Snippet"))

    FilterSnips(*) {
        q := StrLower(Trim(EdtFilter.Value))
        LB_Snips.Delete()
        for name in listaNomi {
            if (q = "" || InStr(StrLower(name), q))
                LB_Snips.Add([name])
        }
        try LB_Snips.Choose(1)
    }

    IncollaSnippet(*) {
        sel := LB_Snips.Text
        if (sel = "" || !mappaSnippet.Has(sel))
            return
        codice := mappaSnippet[sel]
        SnipGui.Destroy()
        Sleep(120)
        PasteTextClean(codice)
        Toast(L("✅ Incollato: ", "✅ Pasted: ") sel, 1800)
    }

    EdtFilter.OnEvent("Change", FilterSnips)
    LB_Snips.OnEvent("DoubleClick", IncollaSnippet)
    BtnPaste.OnEvent("Click", IncollaSnippet)

    InfaGui_ThemeAll(SnipGui)
    SnipGui.Show()
    EdtFilter.Focus()
}

; GROUP: Obsidian & Notes
#!i:: ; Quick Capture to Obsidian Inbox
{
    if !Obsidian_RequireConfigured()

        return

    global g_ObsidianInbox
    inboxDir := Obsidian_ResolvePath(g_ObsidianInbox != "" ? g_ObsidianInbox : "00 - Inbox")
    if !DirExist(inboxDir)
        DirCreate(inboxDir)
    inboxPath := RTrim(inboxDir, "\") "\Inbox.md"
    prompt := L("Scrivi un task o un'idea per la Inbox:`n(Prefissi: idea: | bug: | feat: | study: | css: | res: | ev: | buy:)", "Write a task or idea for your Inbox:`n(Prefixes: idea: | bug: | feat: | study: | css: | res: | ev: | buy:)")
    CaptureBox := InfaGui_InputBox(prompt, L("📥 Quick Capture Obsidian", "📥 Obsidian Quick Capture"), "", 480)

    if (CaptureBox.Result = "Cancel" || Trim(CaptureBox.Value) = "")
        return

    timeStr := FormatTime(, "yyyy-MM-dd HH:mm")
    rawText := Trim(CaptureBox.Value)
    icon := "📥"
    body := rawText

    for pfx, emoji in GetObsidianPrefixMap() {
        if (InStr(rawText, pfx) = 1) {
            icon := emoji
            body := Trim(SubStr(rawText, StrLen(pfx) + 1))
            break
        }
    }

    lineOut := "- [ ] " icon " [" timeStr "] " body "`n"
    try {
        FileAppend(lineOut, inboxPath, "UTF-8")
        Toast(L("✅ Inviato alla Inbox (", "✅ Saved to Inbox (") timeStr ")", 2200)
    } catch as err {
        MsgBox(L("Impossibile scrivere in Inbox.md:`n", "Could not write to Inbox.md:`n") err.Message, L("Errore", "Error"), "IconX")
    }
}

; GROUP: Obsidian & Notes
^!j:: ; Daily Work/Study Logger (Obsidian)
{
    if !Obsidian_RequireConfigured()

        return

    global g_ObsidianJournal
    journalDir := RTrim(Obsidian_ResolvePath(g_ObsidianJournal != "" ? g_ObsidianJournal : "05 - Journal\Day Notes"), "\") "\"
    dataOdierna := FormatTime(, "yyyy-MM-dd")
    percorsoFile := journalDir dataOdierna ".md"

    prompt := L("Cosa stai facendo? (Prefissi opzionali):`nbug: | feat: | study: | res: | css:/ui: | ref: | idea: | org: | ev: | task: | todo:", "What are you working on? (Optional prefixes):`nbug: | feat: | study: | res: | css:/ui: | ref: | idea: | org: | ev: | task: | todo:")
    LogBox := InfaGui_InputBox(prompt, L("📓 Work/Study Logger", "📓 Work/Study Logger"), "", 500)

    if (LogBox.Result = "Cancel" || Trim(LogBox.Value) = "")
        return

    ora := FormatTime(, "HH:mm")
    rawText := Trim(LogBox.Value)
    icon := "💻"
    body := rawText
    isCheckbox := false

    for pfx, emoji in GetObsidianPrefixMap() {
        if (InStr(rawText, pfx) = 1) {
            icon := emoji
            body := Trim(SubStr(rawText, StrLen(pfx) + 1))
            if (pfx = "todo:")
                isCheckbox := true
            break
        }
    }

    lineOut := (isCheckbox ? "- [ ] " : "- ") icon " **[" ora "]** " body "`n"

    try {
        if !DirExist(journalDir)
            DirCreate(journalDir)
        if !FileExist(percorsoFile) {
            template := "# Log di Sviluppo: " dataOdierna "`n`n## Diario di Bordo`n"
            FileAppend(template, percorsoFile, "UTF-8")
        }
        FileAppend(lineOut, percorsoFile, "UTF-8")
        Toast(L("✅ Log salvato in ", "✅ Log saved to ") dataOdierna ".md", 2200)
    } catch as err {
        MsgBox(L("Errore salvataggio Journal:`n", "Error saving to Journal:`n") err.Message, L("Errore", "Error"), "IconX")
    }
}

; GROUP: Obsidian & Notes
^!n:: ; Create New Study Note in Obsidian
{
    if !Obsidian_RequireConfigured()

        return

    global g_ObsidianStudy
    projectDir := RTrim(Obsidian_ResolvePath(g_ObsidianStudy != "" ? g_ObsidianStudy : "02 - Study"), "\") "\"
    TitoloBox := InfaGui_InputBox(L("Argomento della sessione (es. TypeScript Generics, React Hooks):", "Study session topic (e.g. TypeScript Generics, React Hooks):"), L("📚 Nuova Nota di Studio", "📚 New Study Note"), "", 450)
    if (TitoloBox.Result = "Cancel" || Trim(TitoloBox.Value) = "")
        return

    titoloPulito := RegExReplace(Trim(TitoloBox.Value), '[\\/:*?"<>|]', "_")
    dataOdierna := FormatTime(A_Now, "yyyy-MM-dd")
    nomeFile := dataOdierna " - " titoloPulito ".md"
    percorsoCompleto := projectDir nomeFile

    template := "# Argomento: " TitoloBox.Value "`n"
              . "Data: " dataOdierna "`n"
              . "Tag: #studio #skill-dev`n`n"
              . "---`n`n"
              . "## Obiettivi della Sessione`n- [ ] `n`n"
              . "## Appunti & Snippet`n- `n`n"
              . "## Link e Documentazione`n- "

    try {
        if !DirExist(projectDir)
            DirCreate(projectDir)
        if !FileExist(percorsoCompleto)
            FileAppend(template, percorsoCompleto, "UTF-8")

        uriPath := UriEncode("01 - Progetti/" nomeFile)
        Run("obsidian://open?vault=" g_ObsidianVault "&file=" uriPath)
        Toast(L("✅ Nota creata e aperta in Obsidian!", "✅ Note created & opened in Obsidian!"))
    } catch as err {
        MsgBox(L("Errore creazione nota:`n", "Error creating note:`n") err.Message, L("Errore", "Error"), "IconX")
    }
}

; GROUP: Obsidian & Notes
^!t:: ; Quick Task Triage (formats & copies for Calendar/Reminders)
{
    TaskGui := Gui("+AlwaysOnTop -MinimizeBox", L("Smistamento Task", "Task Triage"))
    TaskGui.MarginX := 15, TaskGui.MarginY := 15
    TaskGui.SetFont("s9", "Segoe UI")
    TaskGui.OnEvent("Escape", (*) => TaskGui.Destroy())

    TaskGui.Add("Text", , L("Descrizione del Task/Evento:", "Task / Event Description:"))
    InputTask := TaskGui.Add("Edit", "w300 r2")

    TaskGui.Add("Text", "xm y+12", L("Destinazione:", "Destination:"))
    BtnReminders := TaskGui.Add("Button", "xm w145 h30", "⏱️ Samsung Reminders")
    BtnStudy := TaskGui.Add("Button", "x+10 w145 h30", L("💻 Calendario Study", "💻 Study Calendar"))
    BtnWork := TaskGui.Add("Button", "xm y+8 w145 h30", L("💼 Lavoro / Progetti", "💼 Work / Projects"))
    BtnWellness := TaskGui.Add("Button", "x+10 w145 h30", "🏋️ Wellness")

    Smista(prefix) {
        txt := Trim(InputTask.Value)
        if (txt = "") {
            Toast(L("⚠️ Inserisci un testo prima!", "⚠️ Enter some text first!"), 1500)
            return
        }
        TaskGui.Destroy()
        out := prefix " " txt
        A_Clipboard := out
        Toast(L("✅ Copiato:`n", "✅ Copied:`n") out, 2500)
    }

    BtnReminders.OnEvent("Click", (*) => Smista("[PROMEMORIA FLASH]"))
    BtnStudy.OnEvent("Click", (*) => Smista("[SKILL DEV]"))
    BtnWork.OnEvent("Click", (*) => Smista("[DEV WORK]"))
    BtnWellness.OnEvent("Click", (*) => Smista("[HYPERTROPHY M&A]"))

    InfaGui_ThemeAll(TaskGui)
    TaskGui.Show()
    InputTask.Focus()
}

; GROUP: Obsidian & Notes
#!w:: ; Instant Web Clipper (saves browser tab Title + URL to Inbox.md)
{
    KeyWait("LWin", "T0.5")
    KeyWait("RWin", "T0.5")
    KeyWait("Alt", "T0.5")
    proc := StrLower(WinGetProcessName("A"))
    if !(proc = "chrome.exe" || proc = "msedge.exe" || proc = "brave.exe" || proc = "firefox.exe") {
        Toast(L("⚠️ Apri prima una scheda nel browser (Chrome/Edge/Brave/Firefox)!", "⚠️ Focus a browser tab first (Chrome/Edge/Brave/Firefox)!"), 2400)
        return
    }

    rawTitle := WinGetTitle("A")
    cleanTitle := RegExReplace(rawTitle, " - (Google Chrome|Microsoft.? Edge|Brave|Mozilla Firefox)$", "")
    cleanTitle := Trim(cleanTitle)

    savedClip := ClipboardAll()
    A_Clipboard := ""
    Send("^l")
    Sleep(70)
    Send("^c")
    ok := ClipWait(0.8)
    url := ok ? Trim(A_Clipboard) : ""
    A_Clipboard := savedClip

    if (url = "" || !RegExMatch(url, "i)^https?://")) {
        Toast(L("⚠️ Nessun URL valido catturato dalla barra indirizzi!", "⚠️ No valid URL captured from the address bar!"), 2200)
        return
    }

    if (cleanTitle = "")
        cleanTitle := url

    if !Obsidian_RequireConfigured()

        return

    global g_ObsidianInbox
    inboxDir := Obsidian_ResolvePath(g_ObsidianInbox != "" ? g_ObsidianInbox : "00 - Inbox")
    if !DirExist(inboxDir)
        DirCreate(inboxDir)
    inboxPath := RTrim(inboxDir, "\") "\Inbox.md"
    timeStr := FormatTime(, "yyyy-MM-dd HH:mm")
    lineOut := "- [ ] 🔗 [" timeStr "] [" cleanTitle "](" url ")`n"

    try {
        FileAppend(lineOut, inboxPath, "UTF-8")
        Toast(L("🔗 Salvato in Inbox:`n", "🔗 Saved to Inbox:`n") cleanTitle, 2500)
    } catch as err {
        MsgBox(L("Impossibile scrivere in Inbox.md:`n", "Could not write to Inbox.md:`n") err.Message, L("Errore Web Clipper", "Web Clipper Error"), "IconX")
    }
}
