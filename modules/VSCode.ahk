; ==============================================================================
; MODULO VS CODE (Attivo solo quando VS Code è in primo piano)
; ==============================================================================

#HotIf WinActive("ahk_exe Code.exe")

; GROUP: Solo VS Code
^!l:: ; Commenta rapidamente i "console.log" nella selezione
{
    TransformSelection((txt) => StrReplace(txt, "console.log", "// console.log"))
}

; GROUP: Solo VS Code
^+r:: ; React Component Generator (JS / TypeScript .tsx)
{
    RCGui := Gui("+AlwaysOnTop -MinimizeBox", "React Component Builder")
    RCGui.MarginX := 15, RCGui.MarginY := 15
    RCGui.SetFont("s9", "Segoe UI")
    RCGui.OnEvent("Escape", (*) => RCGui.Destroy())

    RCGui.Add("Text", , "Nome Componente:")
    InpNome := RCGui.Add("Edit", "w260 vCompName", "MyComponent")

    ChkTS := RCGui.Add("Checkbox", "xm y+10 Checked", "TypeScript (.tsx + interface Props)")
    ChkState := RCGui.Add("Checkbox", "xm y+6", "Includi useState")
    ChkEffect := RCGui.Add("Checkbox", "xm y+6", "Includi useEffect")
    ChkCSS := RCGui.Add("Checkbox", "xm y+6", "Importa CSS Module")

    BtnGen := RCGui.Add("Button", "xm y+14 w260 h35 Default", "Genera e Incolla")
    BtnGen.OnEvent("Click", GeneraReact)
    RCGui.Show()

    GeneraReact(*) {
        Nome := Trim(InpNome.Value)
        if (Nome = "")
            Nome := "UnnamedComponent"
        UseTS := ChkTS.Value = 1
        UseState := ChkState.Value = 1
        UseEffect := ChkEffect.Value = 1
        UseCSS := ChkCSS.Value = 1

        RCGui.Destroy()

        code := ""
        if (UseState || UseEffect) {
            hooks := []
            if UseState
                hooks.Push("useState")
            if UseEffect
                hooks.Push("useEffect")
            hookStr := ""
            for i, h in hooks
                hookStr .= (i > 1 ? ", " : "") h
            code .= "import { " hookStr " } from 'react';`n"
        }
        if UseCSS
            code .= "import styles from './" Nome ".module.css';`n"

        if (code != "")
            code .= "`n"

        if UseTS {
            code .= "interface " Nome "Props {`n  // props`n}`n`n"
            code .= "export default function " Nome "({}: " Nome "Props) {`n"
        } else {
            code .= "export default function " Nome "() {`n"
        }

        if UseState
            code .= UseTS ? "  const [state, setState] = useState<string>('');`n" : "  const [state, setState] = useState(null);`n"
        if UseEffect
            code .= "  useEffect(() => {`n    // Mount logic`n    return () => {`n      // Cleanup`n    };`n  }, []);`n"

        classAttr := UseCSS ? " className={styles.container}" : ' className="container"'
        code .= "`n  return (`n    <div" classAttr ">`n      <h2>" Nome "</h2>`n    </div>`n  );`n}`n"

        Sleep(100)
        PasteTextClean(code)
        Toast("✅ Componente " Nome (UseTS ? " (TSX)" : " (JSX)") " incollato!")
    }
}

; GROUP: Solo VS Code
^#!WheelUp:: ; Vai al simbolo ¤ successivo nel file
; GROUP: Solo VS Code
^#!WheelDown:: ; Vai al simbolo ¤ precedente nel file
{
    SendMode("Event")
    SetKeyDelay(25)
    Send("^f")
    Send("¤")
    Send((SubStr(A_ThisHotkey, -2, 2) = "Up" ? "+" : "") "{Enter}")
    Send("{Esc}")
}

; GROUP: Solo VS Code
^!g:: ; Git Committer Visuale (esegue git in background senza sporcare il terminale)
{
    vscodeHwnd := WinExist("A")
    detectedRepo := GetVSCodeProjectPath(vscodeHwnd)

    GitGui := Gui("+AlwaysOnTop -MinimizeBox", "Git Committer")
    GitGui.MarginX := 15, GitGui.MarginY := 15
    GitGui.SetFont("s9", "Segoe UI")
    GitGui.OnEvent("Escape", (*) => GitGui.Destroy())

    GitGui.Add("Text", , "Cartella Repository:")
    InpRepo := GitGui.Add("Edit", "xm y+4 w270", detectedRepo)
    BtnBrowse := GitGui.Add("Button", "x+6 yp-1 w74 h24", "Sfoglia...")
    BrowseRepo(*) {
        picked := DirSelect("*" InpRepo.Value, 3, "Seleziona cartella Git")
        if (picked != "")
            InpRepo.Value := picked
    }
    BtnBrowse.OnEvent("Click", BrowseRepo)

    GitGui.Add("Text", "xm y+12", "Tipo di Commit:")
    DropTipo := GitGui.Add("DropDownList", "xm y+4 w350 Choose1", [
        "feat (Nuova funzionalità o componente)",
        "fix (Risoluzione di un bug)",
        "refactor (Ottimizzazione codice senza nuove feature)",
        "style (CSS, formattazione, niente logica)",
        "docs (Aggiornamento README o commenti)",
        "chore (Manutenzione, dipendenze npm)",
        "test (Aggiunta o modifica test)"
    ])

    GitGui.Add("Text", "xm y+10", "Messaggio del Commit:")
    InpMessaggio := GitGui.Add("Edit", "xm y+4 w350 r2")

    ChkPush := GitGui.Add("Checkbox", "xm y+10 Checked", "Esegui anche git push dopo il commit")
    BtnRun := GitGui.Add("Button", "xm y+14 w350 h36 Default", "🚀 Add, Commit & Push")
    BtnRun.OnEvent("Click", EseguiGit)
    ChkPush.OnEvent("Click", (*) => BtnRun.Text := ChkPush.Value ? "🚀 Add, Commit & Push" : "✅ Add & Commit (solo locale)")

    GitGui.Show()
    InpMessaggio.Focus()

    EseguiGit(*) {
        repoDir := Trim(InpRepo.Value)
        msg := Trim(InpMessaggio.Value)
        doPush := ChkPush.Value = 1
        tipo := StrSplit(DropTipo.Text, " ")[1]

        if (repoDir = "" || !DirExist(repoDir)) {
            MsgBox("⚠️ Specifica una cartella repository valida!", "Errore", "Icon!")
            return
        }
        if (msg = "") {
            MsgBox("⚠️ Inserisci un messaggio di commit!", "Errore", "Icon!")
            return
        }

        safeMsg := StrReplace(msg, '"', '\"')
        commitFull := tipo ": " safeMsg
        GitGui.Destroy()

        Toast("⏳ Eseguo git add & commit...", 10000)
        resAdd := RunCmdCapture("git add .", repoDir)
        if (resAdd.ExitCode != 0) {
            Toast("")
            MsgBox("Errore durante git add:`n`n" resAdd.Output, "Git Errore", "IconX")
            return
        }

        resCommit := RunCmdCapture('git commit -m "' commitFull '"', repoDir)
        if (resCommit.ExitCode != 0) {
            Toast("")
            MsgBox("Errore durante git commit:`n`n" resCommit.Output, "Git Errore", "IconX")
            return
        }

        if doPush {
            Toast("⏳ Eseguo git push...", 15000)
            resPush := RunCmdCapture("git push", repoDir)
            if (resPush.ExitCode != 0) {
                Toast("")
                MsgBox("Commit eseguito, ma git push è fallito:`n`n" resPush.Output, "Git Push Errore", "IconX")
                return
            }
            Toast("✅ Commit & Push completati!`n" commitFull, 3000)
        } else {
            Toast("✅ Commit locale completato!`n" commitFull, 3000)
        }
    }
}

; GROUP: Solo VS Code
^!x:: ; Avvia Backend + Frontend in split pane con Windows Terminal
{
    vscodeHwnd := WinExist("A")
    projDir := GetVSCodeProjectPath(vscodeHwnd)
    if (projDir = "" || !DirExist(projDir)) {
        projDir := DirSelect(, 3, "Seleziona la cartella root del progetto")
        if (projDir = "")
            return
    }

    ; Rileva automaticamente sottocartelle backend/frontend (App\backend o backend)
    beDir := DirExist(projDir "\App\backend") ? projDir "\App\backend"
           : DirExist(projDir "\backend") ? projDir "\backend" : ""
    feDir := DirExist(projDir "\App\frontend") ? projDir "\App\frontend"
           : DirExist(projDir "\frontend") ? projDir "\frontend" : ""

    if (beDir = "" || feDir = "") {
        MsgBox("Non trovo le cartelle backend/frontend dentro:`n" projDir, "Dev Runner", "Icon!")
        return
    }

    Run('wt.exe -d "' beDir '" cmd /k "npm run dev" ' Chr(59) ' split-pane -d "' feDir '" cmd /k "npm run dev"')
    Toast("🚀 Backend & Frontend avviati in Windows Terminal!")
}
; GROUP: Solo VS Code
^!p:: ; console.log intelligente della variabile selezionata (riga sotto)
{
    if !CopySelectedText(&sel) {
        Toast("⚠️ Seleziona prima una variabile!")
        return
    }
    varName := Trim(sel, " `t`r`n")
    safeLabel := StrReplace(varName, '"', '\"')
    logLine := 'console.log("' safeLabel ':", ' varName ');'

    Send("{End}{Enter}")
    Sleep(60)
    PasteTextClean(logLine)
}

; GROUP: Solo VS Code
^!o:: ; Apri il repository corrente su GitHub nel browser
{
    vscodeHwnd := WinExist("A")
    projDir := GetVSCodeProjectPath(vscodeHwnd)
    if (projDir = "" || !DirExist(projDir)) {
        Toast("⚠️ Impossibile rilevare la cartella del progetto!", 2500)
        return
    }

    res := RunCmdCapture("git remote get-url origin", projDir)
    if (res.ExitCode != 0 || res.Output = "") {
        Toast("⚠️ Nessun remote Git 'origin' trovato in questo progetto!", 2500)
        return
    }

    url := Trim(res.Output)
    ; Converte SSH git@github.com:user/repo.git -> https://github.com/user/repo
    if RegExMatch(url, "^git@([^:]+):(.+)$", &m)
        url := "https://" m[1] "/" m[2]
    url := RegExReplace(url, "\.git$", "")

    Run(url)
    Toast("🌐 Apro repository: " url, 2200)
}

; GROUP: Solo VS Code
^!s:: ; Peek rapido di git status + ultimi 3 commit (senza aprire il terminale)
{
    vscodeHwnd := WinExist("A")
    projDir := GetVSCodeProjectPath(vscodeHwnd)
    if (projDir = "" || !DirExist(projDir)) {
        Toast("⚠️ Impossibile rilevare la cartella del progetto!", 2500)
        return
    }

    resStatus := RunCmdCapture("git status -sb", projDir)
    if (resStatus.ExitCode != 0) {
        Toast("⚠️ Questa cartella non sembra una repository Git!", 2500)
        return
    }
    resLog := RunCmdCapture("git log -n 4 --oneline", projDir)

    report := "📂 " projDir "`r`n"
            . "==================================================`r`n"
            . "STATO (git status -sb):`r`n"
            . resStatus.Output "`r`n`r`n"
            . "ULTIMI COMMIT:`r`n"
            . resLog.Output

    StGui := Gui("+AlwaysOnTop -MinimizeBox +Resize", "Git Status Peek")
    StGui.BackColor := "1E1E2E"
    StGui.MarginX := 12, StGui.MarginY := 12
    StGui.OnEvent("Escape", (*) => StGui.Destroy())

    StGui.SetFont("s9 cCDD6F4", "Consolas")
    StGui.Add("Edit", "w540 h280 ReadOnly Multi VScroll Background181825", report)

    StGui.SetFont("s9 cCDD6F4", "Segoe UI")
    BtnCommit := StGui.Add("Button", "xm y+10 w160 h30 Default", "🚀 Apri Git Committer")
    BtnClose := StGui.Add("Button", "x+8 w110 h30", "Chiudi (Esc)")

    BtnCommit.OnEvent("Click", (*) => (StGui.Destroy(), WinActivate("ahk_id " vscodeHwnd), Sleep(100), SendLevel(1), SendEvent("^!g"), SendLevel(0)))
    BtnClose.OnEvent("Click", (*) => StGui.Destroy())
    StGui.Show()
}

#HotIf
