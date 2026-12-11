; ==============================================================================
; MODULO PRODUTTIVITÀ (Unified InfaHub-AHK: Tasks, Watchlist & Focus Timer)
; ==============================================================================




; GROUP: Productivity
#!n::Prod_QuickAddTask() ; Quick Add Task (instant modal with due date & priority)

; GROUP: Productivity
#!e::Prod_QuickCaptureWatchlist() ; Smart-Capture active Browser tab -> Watchlist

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
