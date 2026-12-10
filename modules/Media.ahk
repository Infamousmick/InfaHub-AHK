; ==============================================================================
; MODULO MEDIA (Controlli Musica/Video SMTC + Modern Media Hub Spotify & Jellyfin)
; ==============================================================================

; --- Controlli Riproduzione & Volume Globali (Core Audio nativo) ---

; GROUP: Controlli Media
^!Space:: ; Media: Play / Pausa globale
{
    Send("{Media_Play_Pause}")
    Toast("⏯️ Play / Pausa", 900)
}

; GROUP: Controlli Media
^!Left:: ; Media: Traccia precedente
{
    Send("{Media_Prev}")
    Toast("⏮️ Traccia precedente", 900)
}

; GROUP: Controlli Media
^!Right:: ; Media: Traccia successiva
{
    Send("{Media_Next}")
    Toast("⏭️ Traccia successiva", 900)
}

; GROUP: Controlli Media
^!BackSpace:: ; Media: Stop riproduzione globale
{
    Send("{Media_Stop}")
    Toast("⏹️ Stop Media", 900)
}

; GROUP: Controlli Media
^!9::Media_ChangeVolume("+5") ; Volume: Alza volume globale (+5%)

; GROUP: Controlli Media
^!8::Media_ChangeVolume("-5") ; Volume: Abbassa volume globale (-5%)

; GROUP: Controlli Media
^!0::Media_ToggleMute() ; Volume: Mute / Unmute audio globale (Core Audio nativo)

; --- Controlli Video & Musica Smart (anche su tab YouTube in background) ---

; GROUP: Controlli Video
!+j::Media_SmartSeek(-10) ; Media/Video: Indietro -10s (YouTube, Spotify, Jellyfin, VLC)

; GROUP: Controlli Video
!+l::Media_SmartSeek(10) ; Media/Video: Avanti +10s (YouTube, Spotify, Jellyfin, VLC)

; GROUP: Controlli Video
!+w::Media_ShowVideoRemoteMenu() ; Video: Menu telecomando rapido (Velocità, Mute, Fullscreen, Seek)

; --- Modern Media & Playlist Hub + Smart Playlist Capture ---

; GROUP: Lettori Musicali
!+m::Media_ShowHub() ; Apri Media & Playlist Hub moderno (Spotify & Jellyfin Dual LAN/Tailscale)

; GROUP: Lettori Musicali
#!z::Media_SmartCapturePlaylist() ; Cattura Smart Playlist dal Browser / Appunti -> Media Hub

; ==============================================================================
; APERTURA MODERN MEDIA HUB & CATTURA SMART PLAYLIST
; ==============================================================================

Media_ShowHub() {
    sse := '{"app":"media"}'
    WebUi_OpenHub("media", "", sse)
}

Media_SmartCapturePlaylist() {
    WebUi_CaptureBrowserTab(&title, &url)
    qs := "action=smart_capture&url=" UriEncode(url) "&title=" UriEncode(title)
    sse := '{"app":"media","action":"smart_capture","prefill":{"url":"' WebUi_JsonEscape(url) '","name":"' WebUi_JsonEscape(title) '"}}'
    WebUi_OpenHub("media", qs, sse)
}

; ==============================================================================
; CORE AUDIO NATIVO (VOLUME & MUTE)
; ==============================================================================

Media_ChangeVolume(deltaStr) {
    try {
        if (SubStr(deltaStr, 1, 1) = "+" && SoundGetMute())
            SoundSetMute(false)
        SoundSetVolume(deltaStr)
        vol := Round(SoundGetVolume())
        icon := (vol = 0) ? "🔇" : (vol < 45 ? "🔉" : "🔊")
        Toast(icon " Volume: " vol "%", 950)
    } catch {
        Send(SubStr(deltaStr, 1, 1) = "+" ? "{Volume_Up 2}" : "{Volume_Down 2}")
    }
}

Media_ToggleMute() {
    try {
        SoundSetMute(-1)
        isMuted := SoundGetMute()
        vol := Round(SoundGetVolume())
        Toast(isMuted ? "🔇 Audio Silenziato" : "🔊 Audio Attivo (" vol "%)", 1200)
    } catch {
        Send("{Volume_Mute}")
        Toast("🔇 Toggle Mute", 1000)
    }
}

; ==============================================================================
; MOTORE SEEK SMART: DIRETTO + WINDOWS 11 SMTC
; ==============================================================================

Media_EnsureSmtcScript() {
    global g_ConfigDir
    psPath := g_ConfigDir "\smtc_seek.ps1"
    if FileExist(psPath)
        return psPath

    psCode := "param([int]$deltaSec)`r`n"
            . "Add-Type -AssemblyName System.Runtime.WindowsRuntime`r`n"
            . "$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation``1' })[0]`r`n"
            . "Function Await($WinRtTask, $ResultType) {`r`n"
            . "  $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)`r`n"
            . "  $netTask = $asTask.Invoke($null, @($WinRtTask))`r`n"
            . "  $netTask.Wait(3000) | Out-Null`r`n"
            . "  return $netTask.Result`r`n"
            . "}`r`n"
            . "[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager,Windows.Media.Control,ContentType=WindowsRuntime] | Out-Null`r`n"
            . "$mgr = Await ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])`r`n"
            . "if ($null -eq $mgr) { Write-Output 'NOSESSION'; exit 1 }`r`n"
            . "$session = $null`r`n"
            . "foreach ($s in $mgr.GetSessions()) {`r`n"
            . "  try { if ($s.GetPlaybackInfo().PlaybackStatus.ToString() -eq 'Playing') { $session = $s; break } } catch {}`r`n"
            . "}`r`n"
            . "if ($null -eq $session) { $session = $mgr.GetCurrentSession() }`r`n"
            . "if ($null -eq $session) { Write-Output 'NOSESSION'; exit 1 }`r`n"
            . "$appId = $session.SourceAppUserModelId`r`n"
            . "$tl = $session.GetTimelineProperties()`r`n"
            . "$pb = $session.GetPlaybackInfo()`r`n"
            . "$posTicks = $tl.Position.Ticks`r`n"
            . "if ($pb.PlaybackStatus.ToString() -eq 'Playing' -and $tl.LastUpdatedTime.Year -gt 2000) {`r`n"
            . "  $elapsed = ([DateTimeOffset]::UtcNow - $tl.LastUpdatedTime).Ticks`r`n"
            . "  if ($elapsed -gt 0 -and $elapsed -lt 360000000000) { $posTicks += $elapsed }`r`n"
            . "}`r`n"
            . "$newTicks = $posTicks + ([int64]$deltaSec * 10000000)`r`n"
            . "if ($newTicks -lt $tl.StartTime.Ticks) { $newTicks = $tl.StartTime.Ticks }`r`n"
            . "if ($tl.EndTime.Ticks -gt 0 -and $newTicks -gt $tl.EndTime.Ticks) { $newTicks = $tl.EndTime.Ticks }`r`n"
            . "$ok = Await ($session.TryChangePlaybackPositionAsync([int64]$newTicks)) ([bool])`r`n"
            . "$ts = [TimeSpan]::FromTicks($newTicks)`r`n"
            . "$fmt = if ($ts.Hours -gt 0) { $ts.ToString('hh\:mm\:ss') } else { $ts.ToString('mm\:ss') }`r`n"
            . "if ($ok) { Write-Output ('OK|' + $appId + '|' + $fmt); exit 0 } else { Write-Output ('UNSUPPORTED|' + $appId); exit 2 }`r`n"

    f := FileOpen(psPath, "w", "UTF-8")
    f.Write(psCode)
    f.Close()
    return psPath
}

Media_IsDirectMediaWindow(hwnd, &kind) {
    kind := ""
    if !hwnd
        return false
    try {
        proc := StrLower(WinGetProcessName("ahk_id " hwnd))
        title := WinGetTitle("ahk_id " hwnd)
    } catch
        return false

    if (proc = "spotify.exe") {
        kind := "spotify"
        return true
    }
    if (proc = "vlc.exe") {
        kind := "vlc"
        return true
    }
    if (proc = "mpv.exe" || proc = "mpc-hc64.exe" || proc = "potplayermini64.exe") {
        kind := "mpv"
        return true
    }
    if (proc = "chrome.exe" || proc = "msedge.exe" || proc = "brave.exe" || proc = "firefox.exe") {
        if InStr(title, "YouTube") {
            kind := "youtube"
            return true
        }
        if (InStr(title, "Jellyfin") || InStr(title, "Netflix") || InStr(title, "Twitch") || InStr(title, "Udemy") || InStr(title, "Prime Video") || InStr(title, "Disney+")) {
            kind := "webvideo"
            return true
        }
    }
    return false
}

Media_FindOpenMediaWindow(&kind) {
    kind := ""
    spotifyHwnd := 0
    for hwnd in WinGetList() {
        if Media_IsDirectMediaWindow(hwnd, &k) {
            if (k = "spotify") {
                if !spotifyHwnd
                    spotifyHwnd := hwnd
                continue
            }
            kind := k
            return hwnd
        }
    }
    if spotifyHwnd {
        kind := "spotify"
        return spotifyHwnd
    }
    return 0
}

Media_SendDirectSeek(hwnd, kind, deltaSec, restoreHwnd := 0) {
    isForward := deltaSec > 0
    if (restoreHwnd && restoreHwnd != hwnd) {
        WinActivate("ahk_id " hwnd)
        WinWaitActive("ahk_id " hwnd, , 0.5)
        Sleep(45)
    }

    if (kind = "youtube") {
        if (Abs(deltaSec) <= 5)
            Send(isForward ? "{Right}" : "{Left}")
        else
            Send(isForward ? "l" : "j")
    } else if (kind = "spotify") {
        steps := Abs(deltaSec) >= 10 ? 2 : 1
        Loop steps {
            Send(isForward ? "+{Right}" : "+{Left}")
            Sleep(35)
        }
    } else if (kind = "vlc") {
        Send(isForward ? "!{Right}" : "!{Left}")
    } else {
        Send(isForward ? "{Right}" : "{Left}")
    }

    if (restoreHwnd && restoreHwnd != hwnd && WinExist("ahk_id " restoreHwnd)) {
        Sleep(55)
        WinActivate("ahk_id " restoreHwnd)
    }
}

Media_SmartSeek(deltaSec) {
    dirIcon := deltaSec > 0 ? "⏩ +" deltaSec "s" : "⏪ " deltaSec "s"
    activeHwnd := WinExist("A")

    if Media_IsDirectMediaWindow(activeHwnd, &activeKind) {
        Media_SendDirectSeek(activeHwnd, activeKind, deltaSec, 0)
        Toast(dirIcon, 950)
        return
    }

    psPath := Media_EnsureSmtcScript()
    res := RunCmdCapture('powershell -NoProfile -ExecutionPolicy Bypass -File "' psPath '" -deltaSec ' deltaSec)
    if (res.ExitCode = 0 && InStr(res.Output, "OK|") = 1) {
        parts := StrSplit(res.Output, "|")
        timeStr := parts.Length >= 3 ? " (" parts[3] ")" : ""
        Toast(dirIcon timeStr, 1100)
        return
    }

    targetHwnd := Media_FindOpenMediaWindow(&foundKind)
    if targetHwnd {
        Media_SendDirectSeek(targetHwnd, foundKind, deltaSec, activeHwnd)
        Toast(dirIcon " (" foundKind ")", 1100)
        return
    }

    Toast("⚠️ Nessun video o musica in riproduzione rilevato!", 1800)
}

Media_SmartVideoAction(action) {
    if (action = "back") {
        Media_SmartSeek(-10)
        return
    }
    if (action = "fwd") {
        Media_SmartSeek(10)
        return
    }
    if (action = "back5") {
        Media_SmartSeek(-5)
        return
    }
    if (action = "fwd5") {
        Media_SmartSeek(5)
        return
    }

    prevHwnd := WinExist("A")
    targetHwnd := 0
    kind := ""
    isSame := false

    if Media_IsDirectMediaWindow(prevHwnd, &kind) {
        targetHwnd := prevHwnd
        isSame := true
    } else {
        targetHwnd := Media_FindOpenMediaWindow(&kind)
    }

    if !targetHwnd {
        if (action = "pause") {
            Send("{Media_Play_Pause}")
            Toast("⏯️ Play / Pausa", 900)
            return
        }
        Toast("⚠️ Nessuna finestra video trovata!", 1800)
        return
    }

    keyToSend := ""
    toastLabel := ""
    Switch action {
        Case "pause":
            keyToSend := (kind = "youtube") ? "k" : "{Space}"
            toastLabel := "⏯️ Play / Pausa Video"
        Case "mute":
            keyToSend := "m"
            toastLabel := "🔇 Mute Video"
        Case "fullscreen":
            keyToSend := "f"
            toastLabel := "🖥️ Fullscreen Video"
        Case "speed_up":
            keyToSend := (kind = "vlc" || kind = "mpv") ? "]" : "+."
            toastLabel := "⚡ Velocità +"
        Case "speed_down":
            keyToSend := (kind = "vlc" || kind = "mpv") ? "[" : "+,"
            toastLabel := "🐢 Velocità -"
    }

    if (keyToSend = "")
        return

    if !isSame {
        WinActivate("ahk_id " targetHwnd)
        WinWaitActive("ahk_id " targetHwnd, , 0.5)
        Sleep(45)
    }

    Send(keyToSend)

    if (!isSame && prevHwnd && WinExist("ahk_id " prevHwnd)) {
        Sleep(55)
        WinActivate("ahk_id " prevHwnd)
    }
    Toast(toastLabel, 1000)
}

Media_ShowVideoRemoteMenu() {
    VMenu := Menu()
    VMenu.Add("⏯️ Play / Pausa Video", (*) => Media_SmartVideoAction("pause"))
    VMenu.Add("⏪ Indietro -10s (Alt+Shift+J)", (*) => Media_SmartSeek(-10))
    VMenu.Add("⏩ Avanti +10s (Alt+Shift+L)", (*) => Media_SmartSeek(10))
    VMenu.Add("◀️ Indietro -5s", (*) => Media_SmartSeek(-5))
    VMenu.Add("▶️ Avanti +5s", (*) => Media_SmartSeek(5))
    VMenu.Add()
    VMenu.Add("⚡ Aumenta Velocità (+0.25x)", (*) => Media_SmartVideoAction("speed_up"))
    VMenu.Add("🐢 Riduci Velocità (-0.25x)", (*) => Media_SmartVideoAction("speed_down"))
    VMenu.Add("🔇 Mute / Unmute Video", (*) => Media_SmartVideoAction("mute"))
    VMenu.Add("🖥️ Fullscreen Video", (*) => Media_SmartVideoAction("fullscreen"))
    VMenu.Add()
    VMenu.Add("🎵 Apri Media & Playlist Hub (Alt+Shift+M)", (*) => Media_ShowHub())
    VMenu.Show()
}
