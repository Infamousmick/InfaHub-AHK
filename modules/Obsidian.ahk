; ==============================================================================
; MODULO OBSIDIAN & PRODUTTIVITÀ
; ==============================================================================


Obsidian_RequireConfigured() {
    global g_ObsidianRoot
    Suite_LoadUserSettings()
    if (g_ObsidianRoot != "" && DirExist(g_ObsidianRoot))
        return true
    ans := MsgBox("Obsidian Vault path not configured yet.`nOpen Settings in AHK Command Hub now?", "Obsidian Config", "YesNo Icon?")
    if (ans = "Yes")
        WebUi_OpenHub("settings", "", '{"app":"settings"}')
    return false
}

; GROUP: Obsidian & Produttività
#s:: ; Apre la Libreria Snippet da Obsidian (con ricerca live)
{
    if !Obsidian_RequireConfigured()
        return
    percorsoFile := g_ObsidianRoot "\03 - Risorse\Snippets\Snippets.md"
    if !FileExist(percorsoFile) {
        MsgBox("File non trovato:`n" percorsoFile, "Errore", "IconX")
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
        if RegExMatch(riga, "^###\s+(.*)", &m) {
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
        MsgBox("Nessuno snippet formattato trovato in Snippets.md.", "Attenzione", "Icon!")
        return
    }

    SnipGui := Gui("+AlwaysOnTop -MinimizeBox", "Libreria Snippet (Obsidian)")
    SnipGui.MarginX := 14, SnipGui.MarginY := 14
    SnipGui.SetFont("s9", "Segoe UI")
    SnipGui.OnEvent("Escape", (*) => SnipGui.Destroy())

    SnipGui.Add("Text", , "Filtra snippet:")
    EdtFilter := SnipGui.Add("Edit", "w380")
    LB_Snips := SnipGui.Add("ListBox", "w380 r10 Choose1", listaNomi)
    BtnPaste := SnipGui.Add("Button", "w380 h34 Default", "📋 Incolla Snippet")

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
        Toast("✅ Incollato: " sel, 1800)
    }

    EdtFilter.OnEvent("Change", FilterSnips)
    LB_Snips.OnEvent("DoubleClick", IncollaSnippet)
    BtnPaste.OnEvent("Click", IncollaSnippet)

    SnipGui.Show()
    EdtFilter.Focus()
}

; GROUP: Obsidian & Produttività
#!i:: ; Quick Capture in Inbox (Obsidian)
{
    if !Obsidian_RequireConfigured()
        return
    inboxPath := g_ObsidianRoot "\00 - Inbox\Inbox.md"
    prompt := "Scrivi un task o un'idea per la Inbox:`n(Prefissi: idea: | bug: | feat: | epi: | study: | css: | res: | ev: | buy:)"
    CaptureBox := InputBox(prompt, "Quick Capture Obsidian", "w470 h145")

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
        Toast("✅ Inviato alla Inbox (" timeStr ")", 2200)
    } catch as err {
        MsgBox("Impossibile scrivere in Inbox.md:`n" err.Message, "Errore", "IconX")
    }
}

; GROUP: Obsidian & Produttività
^!j:: ; Daily Work/Study Logger (Obsidian)
{
    if !Obsidian_RequireConfigured()
        return
    journalDir := g_ObsidianRoot "\05 - Journal\Day Notes\"
    dataOdierna := FormatTime(, "yyyy-MM-dd")
    percorsoFile := journalDir dataOdierna ".md"

    prompt := "Cosa stai facendo? (Prefissi opzionali):`nbug: | feat: | epi: | uni: | study: | res: | css:/ui: | ref: | idea: | org: | ev: | task: | todo:"
    LogBox := InputBox(prompt, "Work/Study Logger", "w500 h155")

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
        Toast("✅ Log salvato in " dataOdierna ".md", 2200)
    } catch as err {
        MsgBox("Errore salvataggio Journal:`n" err.Message, "Errore", "IconX")
    }
}

; GROUP: Obsidian & Produttività
^!n:: ; Nuova Nota di Studio in Obsidian
{
    if !Obsidian_RequireConfigured()
        return
    projectDir := g_ObsidianRoot "\01 - Progetti\"
    TitoloBox := InputBox("Argomento della sessione (es. TypeScript Generics, React Hooks):", "Nuova Nota di Studio", "w420 h130")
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
        Toast("✅ Nota creata e aperta in Obsidian!")
    } catch as err {
        MsgBox("Errore creazione nota:`n" err.Message, "Errore", "IconX")
    }
}

; GROUP: Obsidian & Produttività
^!t:: ; Triage Rapido Task (formatta e copia per Calendar/Reminders)
{
    TaskGui := Gui("+AlwaysOnTop -MinimizeBox", "Smistamento Task")
    TaskGui.MarginX := 15, TaskGui.MarginY := 15
    TaskGui.SetFont("s9", "Segoe UI")
    TaskGui.OnEvent("Escape", (*) => TaskGui.Destroy())

    TaskGui.Add("Text", , "Descrizione del Task/Evento:")
    InputTask := TaskGui.Add("Edit", "w300 r2")

    TaskGui.Add("Text", "xm y+12", "Destinazione:")
    BtnReminders := TaskGui.Add("Button", "xm w145 h30", "⏱️ Samsung Reminders")
    BtnStudy := TaskGui.Add("Button", "x+10 w145 h30", "💻 Calendario Study")
    BtnWork := TaskGui.Add("Button", "xm y+8 w145 h30", "💼 Lavoro / Progetti")
    BtnWellness := TaskGui.Add("Button", "x+10 w145 h30", "🏋️ Wellness")

    Smista(prefix) {
        txt := Trim(InputTask.Value)
        if (txt = "") {
            Toast("⚠️ Inserisci un testo prima!", 1500)
            return
        }
        TaskGui.Destroy()
        out := prefix " " txt
        A_Clipboard := out
        Toast("✅ Copiato:`n" out, 2500)
    }

    BtnReminders.OnEvent("Click", (*) => Smista("[PROMEMORIA FLASH]"))
    BtnStudy.OnEvent("Click", (*) => Smista("[SKILL DEV]"))
    BtnWork.OnEvent("Click", (*) => Smista("[DEV WORK]"))
    BtnWellness.OnEvent("Click", (*) => Smista("[HYPERTROPHY M&A]"))

    TaskGui.Show()
    InputTask.Focus()
}

; GROUP: Obsidian & Produttività
#!w:: ; Web Clipper lampo (salva Titolo + URL scheda browser in Inbox.md)
{
    KeyWait("LWin", "T0.5")
    KeyWait("RWin", "T0.5")
    KeyWait("Alt", "T0.5")
    proc := StrLower(WinGetProcessName("A"))
    if !(proc = "chrome.exe" || proc = "msedge.exe" || proc = "brave.exe" || proc = "firefox.exe") {
        Toast("⚠️ Apri prima una scheda nel browser (Chrome/Edge/Brave/Firefox)!", 2400)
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
        Toast("⚠️ Nessun URL valido catturato dalla barra indirizzi!", 2200)
        return
    }

    if (cleanTitle = "")
        cleanTitle := url

    if !Obsidian_RequireConfigured()
        return
    inboxPath := g_ObsidianRoot "\00 - Inbox\Inbox.md"
    timeStr := FormatTime(, "yyyy-MM-dd HH:mm")
    lineOut := "- [ ] 🔗 [" timeStr "] [" cleanTitle "](" url ")`n"

    try {
        FileAppend(lineOut, inboxPath, "UTF-8")
        Toast("🔗 Salvato in Inbox:`n" cleanTitle, 2500)
    } catch as err {
        MsgBox("Impossibile scrivere in Inbox.md:`n" err.Message, "Errore Web Clipper", "IconX")
    }
}
