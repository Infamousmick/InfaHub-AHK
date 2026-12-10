; ==============================================================================
; MODULO HOTSTRINGS DEV (Espansioni rapide per sviluppo - JS/TS, Java, Python, MD)
; ==============================================================================

; GROUP: Hotstrings Dev
:X:clg::HS_SendClg() ; Digita "clg" -> console.log()

; GROUP: Hotstrings Dev
:X:edef::SendText("export default ") ; Digita "edef" -> export default

; GROUP: Hotstrings Dev
:X:]date::SendText(FormatTime(, "yyyy-MM-dd")) ; Digita "]date" -> Data ISO odierna (YYYY-MM-DD)

; GROUP: Hotstrings Dev
:X:]now::SendText(FormatTime(, "yyyy-MM-dd HH:mm")) ; Digita "]now" -> Data e ora corrente

; GROUP: Hotstrings Dev
:X:!react::PasteTextClean("export default function MyComponent() {`n  return (`n    <div className=`"container`">`n      `n    </div>`n  );`n}`n") ; Digita "!react" -> Componente React moderno (JSX)

; GROUP: Hotstrings Dev
:X:!reactts::PasteTextClean("interface MyComponentProps {`n  // props`n}`n`nexport default function MyComponent({}: MyComponentProps) {`n  return (`n    <div className=`"container`">`n      `n    </div>`n  );`n}`n") ; Digita "!reactts" -> Componente React TypeScript (TSX)

; GROUP: Hotstrings Dev
:X:!boot::PasteTextClean("<div className=`"container mt-4`">`n  <div className=`"row justify-content-center`">`n    <div className=`"col-12 col-md-8`">`n      {/* Contenuto */}`n    </div>`n  </div>`n</div>") ; Digita "!boot" -> Griglia Bootstrap

; GROUP: Hotstrings Dev
:X:!try::PasteTextClean("try {`n  `n} catch (err) {`n  console.error(err);`n}") ; Digita "!try" -> Blocco try/catch

; GROUP: Hotstrings Dev
:X:!fetch::PasteTextClean("try {`n  const res = await fetch(url);`n  if (!res.ok) throw new Error(`"HTTP `" + res.status);`n  const data = await res.json();`n  console.log(data);`n} catch (err) {`n  console.error(err);`n}") ; Digita "!fetch" -> Chiamata fetch async con gestione errori

; GROUP: Hotstrings Dev
:X:!useeff::PasteTextClean("useEffect(() => {`n  const controller = new AbortController();`n  const load = async () => {`n    try {`n      const res = await fetch(url, { signal: controller.signal });`n      if (!res.ok) throw new Error(`"HTTP `" + res.status);`n      const data = await res.json();`n    } catch (err) {`n      if (err.name !== 'AbortError') console.error(err);`n    }`n  };`n  load();`n  return () => controller.abort();`n}, []);") ; Digita "!useeff" -> useEffect con AbortController e cleanup

; GROUP: Hotstrings Dev
:X:!exproute::PasteTextClean("router.get('/', async (req, res, next) => {`n  try {`n    res.json({ ok: true });`n  } catch (err) {`n    next(err);`n  }`n});") ; Digita "!exproute" -> Route handler Express async

; GROUP: Hotstrings Dev
:X:!sout::HS_SendSout() ; Digita "!sout" -> System.out.println(); (Java)

; GROUP: Hotstrings Dev
:X:!pymain::PasteTextClean("def main():`n    pass`n`nif __name__ == `"__main__`":`n    main()`n") ; Digita "!pymain" -> Entry point Python main()

; GROUP: Hotstrings Dev
:X:!mdcode::HS_SendMdCode() ; Digita "!mdcode" -> Blocco codice Markdown (tripli backtick)

; GROUP: Hotstrings Dev
:X:!mdtab::PasteTextClean("| Colonna 1 | Colonna 2 | Colonna 3 |`n|---|---|---|`n| Valore 1 | Valore 2 | Valore 3 |`n") ; Digita "!mdtab" -> Scheletro tabella Markdown

HS_SendClg() {
    SendText("console.log();")
    Send("{Left 2}")
}

HS_SendSout() {
    SendText("System.out.println();")
    Send("{Left 2}")
}

HS_SendMdCode() {
    bt := Chr(96) Chr(96) Chr(96)
    PasteTextClean(bt "`n`n" bt)
    Send("{Up}")
}
