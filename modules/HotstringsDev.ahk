; ==============================================================================
; MODULO HOTSTRINGS DEV (Espansioni rapide per sviluppo - JS/TS, Java, Python, MD)
; ==============================================================================

; GROUP: Dev Hotstrings
:X:clg::HS_SendClg() ; Type "clg" -> console.log()

; GROUP: Dev Hotstrings
:X:edef::SendText("export default ") ; Type "edef" -> export default

; GROUP: Dev Hotstrings
:X:]date::SendText(FormatTime(, "yyyy-MM-dd")) ; Type "]date" -> Today ISO date (YYYY-MM-DD)

; GROUP: Dev Hotstrings
:X:]now::SendText(FormatTime(, "yyyy-MM-dd HH:mm")) ; Type "]now" -> Current date & time

; GROUP: Dev Hotstrings
:X:!react::PasteTextClean("export default function MyComponent() {`n  return (`n    <div className=`"container`">`n      `n    </div>`n  );`n}`n") ; Type "!react" -> Modern React Component (JSX)

; GROUP: Dev Hotstrings
:X:!reactts::PasteTextClean("interface MyComponentProps {`n  // props`n}`n`nexport default function MyComponent({}: MyComponentProps) {`n  return (`n    <div className=`"container`">`n      `n    </div>`n  );`n}`n") ; Type "!reactts" -> TypeScript React Component (TSX)

; GROUP: Dev Hotstrings
:X:!boot::PasteTextClean("<div className=`"container mt-4`">`n  <div className=`"row justify-content-center`">`n    <div className=`"col-12 col-md-8`">`n      {/* Contenuto */}`n    </div>`n  </div>`n</div>") ; Type "!boot" -> Bootstrap Grid container

; GROUP: Dev Hotstrings
:X:!try::PasteTextClean("try {`n  `n} catch (err) {`n  console.error(err);`n}") ; Type "!try" -> try/catch block

; GROUP: Dev Hotstrings
:X:!fetch::PasteTextClean("try {`n  const res = await fetch(url);`n  if (!res.ok) throw new Error(`"HTTP `" + res.status);`n  const data = await res.json();`n  console.log(data);`n} catch (err) {`n  console.error(err);`n}") ; Type "!fetch" -> Async fetch call with error handling

; GROUP: Dev Hotstrings
:X:!useeff::PasteTextClean("useEffect(() => {`n  const controller = new AbortController();`n  const load = async () => {`n    try {`n      const res = await fetch(url, { signal: controller.signal });`n      if (!res.ok) throw new Error(`"HTTP `" + res.status);`n      const data = await res.json();`n    } catch (err) {`n      if (err.name !== 'AbortError') console.error(err);`n    }`n  };`n  load();`n  return () => controller.abort();`n}, []);") ; Type "!useeff" -> React useEffect with AbortController cleanup

; GROUP: Dev Hotstrings
:X:!exproute::PasteTextClean("router.get('/', async (req, res, next) => {`n  try {`n    res.json({ ok: true });`n  } catch (err) {`n    next(err);`n  }`n});") ; Type "!exproute" -> Express async route handler

; GROUP: Dev Hotstrings
:X:!sout::HS_SendSout() ; Type "!sout" -> System.out.println(); (Java)

; GROUP: Dev Hotstrings
:X:!pymain::PasteTextClean("def main():`n    pass`n`nif __name__ == `"__main__`":`n    main()`n") ; Type "!pymain" -> Python main() entry point

; GROUP: Dev Hotstrings
:X:!mdcode::HS_SendMdCode() ; Type "!mdcode" -> Markdown fenced code block

; GROUP: Dev Hotstrings
:X:!mdtab::PasteTextClean("| Colonna 1 | Colonna 2 | Colonna 3 |`n|---|---|---|`n| Valore 1 | Valore 2 | Valore 3 |`n") ; Type "!mdtab" -> Markdown table template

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
