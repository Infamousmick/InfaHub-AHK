; ==============================================================================
; MODULO PRODUTTIVITÀ (Unified AHK Command Hub: Tasks, Watchlist & Focus Timer)
; ==============================================================================

; GROUP: Produttività
!+p::Prod_ShowHub("tasks") ; Apri AHK Command Hub -> Tasks (Lista, Kanban, Calendario)

; GROUP: Produttività
#!y::Prod_ShowHub("watchlist") ; Apri AHK Command Hub -> Watchlist Video & Ricerche

; GROUP: Produttività
^+t::Focus_ShowHub() ; Apri AHK Command Hub -> Focus Timer & Tracker (Pomodoro)

; GROUP: Produttività
#!n::Prod_QuickAddTask() ; Quick Add Task (modale rapido con data e priorità)

; GROUP: Produttività
#!e::Prod_QuickCaptureWatchlist() ; Cattura Smart dal Browser -> Watchlist Video & Ricerche

Prod_ShowHub(tab := "tasks") {
    t := (tab = 1 || tab = "watchlist") ? "watchlist" : (tab = "focus" ? "focus" : "tasks")
    sse := '{"app":"' t '"}'
    WebUi_OpenHub(t, "", sse)
}

Focus_ShowHub() {
    sse := '{"app":"focus"}'
    WebUi_OpenHub("focus", "", sse)
}

Prod_QuickAddTask() {
    sse := '{"app":"tasks","action":"quick_task","prefill":{}}'
    WebUi_OpenHub("tasks", "action=quick_task", sse)
}

Prod_QuickCaptureWatchlist() {
    WebUi_CaptureBrowserTab(&title, &url)
    cat := "Studio"
    if InStr(url, "youtube.com") || InStr(url, "youtu.be")
        cat := "Video"
    else if InStr(url, "developer.mozilla.org") || InStr(url, "docs.") || InStr(url, "github.com")
        cat := "Ricerca"

    qs := "action=quick_watch&title=" UriEncode(title) "&url=" UriEncode(url) "&category=" UriEncode(cat)
    sse := '{"app":"watchlist","action":"quick_watch","prefill":{"title":"' WebUi_JsonEscape(title) '","url":"' WebUi_JsonEscape(url) '","category":"' cat '"}}'
    WebUi_OpenHub("watchlist", qs, sse)
}
