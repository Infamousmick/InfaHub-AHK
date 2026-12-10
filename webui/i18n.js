/* ============================================================================
   AHK Command Hub v4.0 — Bilingual i18n Engine (Italiano / English)
   ============================================================================ */
(() => {
  'use strict';

  const DICT = {
    it: {
      // Navbar & Tabs
      'brand.sub': 'Suite Modulare AHK v2',
      'tab.onegui': 'OneGUI',
      'tab.tasks': 'Tasks',
      'tab.watchlist': 'Watchlist',
      'tab.focus': 'Focus',
      'tab.media': 'Media',
      'tab.dev': 'Dev & Servizi',
      'tab.shell': 'Shell & SSH',
      'tab.pc': 'PC & Batteria',
      'tab.settings': 'Config',

      // Common
      'common.save': 'Salva',
      'common.cancel': 'Annulla',
      'common.close': 'Chiudi',
      'common.delete': 'Elimina',
      'common.edit': 'Modifica',
      'common.refresh': 'Aggiorna',
      'common.reload': 'Ricarica',
      'common.open': 'Apri',
      'common.copy': 'Copia',
      'common.add': 'Aggiungi',
      'common.apply': 'Applica',
      'common.search': 'Cerca...',
      'common.today': 'Oggi',
      'common.tomorrow': 'Domani',
      'common.yesterday': 'Ieri',
      'common.all': 'Tutti',
      'common.optional': 'opzionale',
      'common.guide': 'Guida',
      'common.config': 'Config',

      // OneGUI
      'og.nav': 'Navigazione',
      'og.title': 'The One GUI',
      'og.searchPh': 'Cerca comando, descrizione, file, key:Ctrl+Alt+... oppure hs:parola...',
      'og.capture': '⌨️ Cattura',
      'og.launch': '🚀 Lancia',
      'og.editCode': '💻 Edit Code',
      'og.editDesc': '✏️ Info',
      'og.rebind': '⌨️ Cambia Tasti',
      'og.docs': '📖 Docs',
      'og.groupsOn': '📂 Gruppi ON',
      'og.groupsOff': '📂 Gruppi OFF',
      'og.footerHints': '<code>↑/↓</code> Naviga • <code>Enter</code> Lancia • <code>Ctrl+E</code> Edit Code • <code>Ctrl+K</code> Cattura Tasti • <code>Ctrl+F</code> Cerca',
      'og.freeTitle': 'Combinazione LIBERA!',
      'og.freeDesc': 'Nessun comando attivo usa questa combinazione nella suite.',
      'og.empty': 'Nessun comando corrisponde alla ricerca.',
      'og.conflictsTitle': '⚠️ Gestore Conflitti & Duplicati',
      'og.showOverlaps': 'Mostra condivise tra contesti diversi (🔀)',
      'og.reloadVerify': '🔄 Ricarica Suite e Verifica',

      // Tasks & Watchlist
      'prod.smartViews': 'Viste Smart',
      'prod.myLists': 'Le mie Liste',
      'prod.searchPh': '🔍 Cerca task, tag, video...',
      'prod.layoutList': '☰ Lista',
      'prod.layoutKanban': '⫴ Kanban',
      'prod.layoutCal': '📅 Calendario',
      'prod.hideDone': 'Nascondi completati',
      'prod.cleanDone': '🧹 Pulisci completati',
      'prod.exportObs': '📥 Obsidian',

      // Focus
      'focus.title': '⏱️ FOCUS TIMER',
      'focus.timer': '⏳ Timer',
      'focus.stopwatch': '⏱ Cronometro',
      'focus.category': 'Categoria',
      'focus.linkTask': 'Collega a Task',
      'focus.notePh': 'Nota sessione opzionale...',
      'focus.start': '▶ Avvia',
      'focus.pause': '⏸ Pausa',
      'focus.resume': '▶ Riprendi',
      'focus.skipBreak': '⏭️ Salta Riposo',
      'focus.toBreak': '⏭️ Riposo',
      'focus.save': '⏹ Salva',
      'focus.reset': '↺ Reset',
      'focus.chartTitle': '📊 Andamento Ultimi 7 Giorni (minuti)',
      'focus.options': '⚙️ Opzioni Focus',
      'focus.history': '🕒 Cronologia Sessioni (Live)',

      // Media & Streaming
      'media.title': '🎧 Media & Streaming Hub',
      'media.subtitle': 'Piattaforme Audio & Video • Server Media personale • Cattura Playlist (Win+Alt+Z)',
      'media.managePlatforms': '🎛️ Piattaforme',
      'media.smartCapture': '✨ Cattura da Appunti',
      'media.addPlaylist': '＋ Nuova Playlist / Link',
      'media.quickDock': '🚀 Accesso Rapido Streaming (Audio & Video)',
      'media.audio': '🎵 Audio',
      'media.video': '🎬 Video',
      'media.nowPlaying': '🎵 In Riproduzione (Windows Media)',
      'media.mediaServer': '🎬 Server Media Personale (LAN / VPN)',
      'media.filterAll': 'Tutte',
      'media.filterFav': '⭐ Preferite',
      'media.filterAudio': '🎵 Audio',
      'media.filterVideo': '🎬 Video',
      'media.searchPh': '🔍 Cerca playlist, piattaforma, mood...',
      'media.openMusic': '🎵 Musica',
      'media.openPlaylists': '📂 Playlists',
      'media.openHome': '🎬 Home',
      'media.sync': '📥 Sync',

      // Dev & Devices Monitor
      'dev.title': '🖥️ Dispositivi, Servizi & Backup',
      'dev.subtitle': 'Monitora dispositivi (Android, Linux, Windows, Router) • Porte Dev Locali • Backup Locale & Cloud (rclone)',
      'dev.addDevice': '＋ Aggiungi Dispositivo',
      'dev.refreshAll': '🔄 Aggiorna Tutto',
      'dev.backupNow': '💾 Backup Ora',
      'dev.noDevicesTitle': 'Nessun dispositivo o server configurato',
      'dev.noDevicesDesc': 'Aggiungi uno smartphone Android, un Raspberry Pi, un server Linux, un NAS, un PC Windows o un router per monitorare stato LAN/VPN, avviare comandi dedicati e gestire i servizi collegati.',
      'dev.localPorts': '⚡ Porte Locali in Ascolto',
      'dev.onlyDev': 'Solo Dev',
      'dev.otherServices': '🌐 Altri Servizi & Local Dev',
      'dev.addService': '＋ Servizio',
      'dev.backupTitle': '💾 Backup Suite & Cloud Sync (rclone)',
      'dev.backupGuide': '📖 Guida Cloud / rclone',
      'dev.rcloneConfig': '⚙️ rclone config',
      'dev.testRemote': '🧪 Test Remote',
      'dev.autoBackup': 'Backup Automatico Periodico',
      'dev.autoBackupSub': 'Crea uno .zip della suite e sincronizza opzionalmente su Cloud via rclone',
      'dev.active': 'Attivo',
      'dev.frequency': 'Frequenza',
      'dev.rotation': 'Rotazione (mantieni ultimi N)',
      'dev.localDir': 'Cartella Locale Backup',
      'dev.cloudRemote': '☁️ Remote Cloud (rclone — es. gdrive:Backup/AHK-Suite)',
      'dev.autoSync': 'Auto-Sync Cloud',
      'dev.includePrivate': 'Includi private\\Personal.ahk',
      'dev.saveBackupCfg': '💾 Salva Impostazioni',
      'dev.archives': '📦 Archivi Backup (Locale & Cloud)',

      // Shell & SSH
      'shell.title': '💻 PowerShell Scripts & SSH Devices',
      'shell.subtitle': 'Gestisci e avvia funzioni del tuo $PROFILE • Host ~/.ssh/config • Libreria Comandi (Alt+Shift+S)',
      'shell.subPs': '⚡ PowerShell $PROFILE',
      'shell.subSsh': '🔑 SSH Config',
      'shell.subPresets': '✨ Comandi Consigliati',
      'shell.sectionGuideTitle': '💡 Come funzionano le sezioni nel tuo $PROFILE',
      'shell.sectionGuideBody': 'Le funzioni del tuo file <code>$PROFILE</code> vengono raggruppate automaticamente leggendo i commenti che iniziano con <code>## Nome Sezione</code> (es. <code>## Git</code>, <code>## Servers</code>, <code>## Dev</code>). <b>È totalmente opzionale:</b> se il tuo profilo non usa commenti <code>##</code>, tutte le funzioni compariranno normalmente sotto <code>Generale</code>.',
      'shell.newFunc': '＋ Nuova Funzione',
      'shell.newHost': '＋ Nuovo Host',
      'shell.cards': '🧩 Schede',
      'shell.raw': '📝 File Completo',
      'shell.searchPh': '🔍 Cerca funzione...',
      'shell.presetsTitle': '✨ Libreria Comandi PowerShell Universali (1-Click)',
      'shell.presetsSub': 'Aggiungi funzioni utili al tuo $PROFILE in 1 click (puoi modificarle dopo)',

      // PC & Battery
      'pc.title': '🔋 PC & Battery Health',
      'pc.subtitle': 'Battery Report • Sleep Study • Calibrazione Batteria • Risorse & Diagnostica Windows (Alt+Shift+H)',
      'pc.batStatus': '🔋 Stato & Salute Batteria',
      'pc.calibTitle': '🎯 Calibrazione Batteria & Report Windows',
      'pc.calibGuide': '📖 Guida Calibrazione',
      'pc.calibDoneToday': '✅ Fatta Oggi',
      'pc.calibCustom': '📅 Registra Data / Nota',
      'pc.resources': '💻 Risorse & Sistema',
      'pc.powerTools': '🛠️ Piano Energetico & Strumenti PC',
      'pc.powerPlanLbl': '⚡ Piano Energetico Windows Attivo',
      'pc.diagTitle': '🧰 Diagnostica & Scorciatoie Sistema',

      // Settings & Config Tab (v4.0)
      'set.title': '⚙️ Impostazioni, Configurazione & Info',
      'set.subtitle': 'Personalizza lingua, integrazione Obsidian, Media Server, dipendenze di sistema e crediti progetto (Alt+Shift+C)',
      'set.genTitle': '🌐 Generale & Lingua',
      'set.langLbl': 'Lingua Interfaccia (UI Language)',
      'set.langAuto': '🌍 Automatica (lingua del browser/sistema)',
      'set.showMediaSrv': 'Mostra la card "Server Media Personale" (Jellyfin/Plex/Emby) nella scheda Media',
      'set.mediaSrvName': 'Nome Server Media (es. Jellyfin, Plex, Emby)',
      'set.obsTitle': '📓 Integrazione Obsidian (Opzionale)',
      'set.obsSub': 'Configura il tuo Vault Obsidian per usare Quick Capture, Daily Logger e gli export Markdown. Lascia vuoto se non usi Obsidian.',
      'set.obsVault': 'Nome Vault Obsidian',
      'set.obsRoot': 'Percorso Cartella Vault',
      'set.obsInbox': 'Sottocartella Inbox',
      'set.obsJournal': 'Sottocartella Daily Journal',
      'set.obsDetect': '🔍 Auto-Rileva Vault',
      'set.saveAll': '💾 Salva Impostazioni',
      'set.depsTitle': '🧩 Checklist Dipendenze & Privacy',
      'set.depsSub': 'Verifica rapida degli strumenti opzionali installati sul PC. I tuoi dati privati restano solo in locale grazie al .gitignore.',
      'set.refreshDeps': '🔄 Ricontrolla',
      'set.aboutTitle': '⚡ Informazioni sul Progetto & Crediti',
      'set.aboutDesc': 'Suite modulare open-source per AutoHotkey v2 + WebUI unificata pensata per trasformare Windows in una workstation rapida, pulita e personalizzabile da chiunque.',
      'set.author': 'Autore',
      'set.license': 'Licenza',
      'set.credits': 'Ispirazione originale',
      'set.openGithub': '🐙 Profilo GitHub',
      'set.openTelegram': '📢 InfaChannel (Telegram)',
      'set.openOriginal': '🌟 Repo Originale (EpicKeyboardGuy)'
    },
    en: {
      // Navbar & Tabs
      'brand.sub': 'Modular AHK v2 Suite',
      'tab.onegui': 'OneGUI',
      'tab.tasks': 'Tasks',
      'tab.watchlist': 'Watchlist',
      'tab.focus': 'Focus',
      'tab.media': 'Media',
      'tab.dev': 'Devices & Dev',
      'tab.shell': 'Shell & SSH',
      'tab.pc': 'PC & Battery',
      'tab.settings': 'Settings',

      // Common
      'common.save': 'Save',
      'common.cancel': 'Cancel',
      'common.close': 'Close',
      'common.delete': 'Delete',
      'common.edit': 'Edit',
      'common.refresh': 'Refresh',
      'common.reload': 'Reload',
      'common.open': 'Open',
      'common.copy': 'Copy',
      'common.add': 'Add',
      'common.apply': 'Apply',
      'common.search': 'Search...',
      'common.today': 'Today',
      'common.tomorrow': 'Tomorrow',
      'common.yesterday': 'Yesterday',
      'common.all': 'All',
      'common.optional': 'optional',
      'common.guide': 'Guide',
      'common.config': 'Config',

      // OneGUI
      'og.nav': 'Navigation',
      'og.title': 'The One GUI',
      'og.searchPh': 'Search command, description, file, key:Ctrl+Alt+... or hs:trigger...',
      'og.capture': '⌨️ Capture',
      'og.launch': '🚀 Launch',
      'og.editCode': '💻 Edit Code',
      'og.editDesc': '✏️ Edit Info',
      'og.rebind': '⌨️ Rebind Keys',
      'og.docs': '📖 Docs',
      'og.groupsOn': '📂 Groups ON',
      'og.groupsOff': '📂 Groups OFF',
      'og.footerHints': '<code>↑/↓</code> Navigate • <code>Enter</code> Launch • <code>Ctrl+E</code> Edit Code • <code>Ctrl+K</code> Capture Keys • <code>Ctrl+F</code> Search',
      'og.freeTitle': 'Shortcut is FREE!',
      'og.freeDesc': 'No active command in the suite uses this key combination.',
      'og.empty': 'No commands match your search.',
      'og.conflictsTitle': '⚠️ Conflict & Duplicate Manager',
      'og.showOverlaps': 'Show shortcuts shared across different contexts (🔀)',
      'og.reloadVerify': '🔄 Reload Suite & Verify',

      // Tasks & Watchlist
      'prod.smartViews': 'Smart Views',
      'prod.myLists': 'My Lists',
      'prod.searchPh': '🔍 Search tasks, tags, videos...',
      'prod.layoutList': '☰ List',
      'prod.layoutKanban': '⫴ Kanban',
      'prod.layoutCal': '📅 Calendar',
      'prod.hideDone': 'Hide completed',
      'prod.cleanDone': '🧹 Clear completed',
      'prod.exportObs': '📥 Obsidian',

      // Focus
      'focus.title': '⏱️ FOCUS TIMER',
      'focus.timer': '⏳ Timer',
      'focus.stopwatch': '⏱ Stopwatch',
      'focus.category': 'Category',
      'focus.linkTask': 'Link to Task',
      'focus.notePh': 'Optional session note...',
      'focus.start': '▶ Start',
      'focus.pause': '⏸ Pause',
      'focus.resume': '▶ Resume',
      'focus.skipBreak': '⏭️ Skip Break',
      'focus.toBreak': '⏭️ Break',
      'focus.save': '⏹ Save',
      'focus.reset': '↺ Reset',
      'focus.chartTitle': '📊 Last 7 Days Trend (minutes)',
      'focus.options': '⚙️ Focus Options',
      'focus.history': '🕒 Session History (Live)',

      // Media & Streaming
      'media.title': '🎧 Media & Streaming Hub',
      'media.subtitle': 'Audio & Video Platforms • Personal Media Server • Smart Playlist Capture (Win+Alt+Z)',
      'media.managePlatforms': '🎛️ Platforms',
      'media.smartCapture': '✨ Capture Clipboard',
      'media.addPlaylist': '＋ New Playlist / Link',
      'media.quickDock': '🚀 Quick Launch Streaming (Audio & Video)',
      'media.audio': '🎵 Audio',
      'media.video': '🎬 Video',
      'media.nowPlaying': '🎵 Now Playing (Windows Media)',
      'media.mediaServer': '🎬 Personal Media Server (LAN / VPN)',
      'media.filterAll': 'All',
      'media.filterFav': '⭐ Favorites',
      'media.filterAudio': '🎵 Audio',
      'media.filterVideo': '🎬 Video',
      'media.searchPh': '🔍 Search playlist, platform, mood...',
      'media.openMusic': '🎵 Music',
      'media.openPlaylists': '📂 Playlists',
      'media.openHome': '🎬 Home',
      'media.sync': '📥 Sync',

      // Dev & Devices Monitor
      'dev.title': '🖥️ Devices, Services & Backup',
      'dev.subtitle': 'Monitor any device (Android, Linux, Windows, Router) • Local Dev Ports • Local & Cloud Backup (rclone)',
      'dev.addDevice': '＋ Add Device',
      'dev.refreshAll': '🔄 Refresh All',
      'dev.backupNow': '💾 Backup Now',
      'dev.noDevicesTitle': 'No devices or servers configured yet',
      'dev.noDevicesDesc': 'Add an Android smartphone, Raspberry Pi, Linux server, NAS, Windows PC, or router to monitor LAN/VPN status, trigger device-specific commands, and attach web services.',
      'dev.localPorts': '⚡ Listening Local Ports',
      'dev.onlyDev': 'Dev Only',
      'dev.otherServices': '🌐 Other Services & Local Dev',
      'dev.addService': '＋ Service',
      'dev.backupTitle': '💾 Suite Backup & Cloud Sync (rclone)',
      'dev.backupGuide': '📖 Cloud / rclone Guide',
      'dev.rcloneConfig': '⚙️ rclone config',
      'dev.testRemote': '🧪 Test Remote',
      'dev.autoBackup': 'Scheduled Auto-Backup',
      'dev.autoBackupSub': 'Zips your suite locally and optionally syncs to Cloud via rclone',
      'dev.active': 'Enabled',
      'dev.frequency': 'Frequency',
      'dev.rotation': 'Retention (keep last N)',
      'dev.localDir': 'Local Backup Folder',
      'dev.cloudRemote': '☁️ Cloud Remote (rclone — e.g. gdrive:Backup/AHK-Suite)',
      'dev.autoSync': 'Auto-Sync Cloud',
      'dev.includePrivate': 'Include private\\Personal.ahk',
      'dev.saveBackupCfg': '💾 Save Settings',
      'dev.archives': '📦 Backup Archives (Local & Cloud)',

      // Shell & SSH
      'shell.title': '💻 PowerShell Scripts & SSH Devices',
      'shell.subtitle': 'Manage & run $PROFILE functions • ~/.ssh/config Hosts • Universal Command Library (Alt+Shift+S)',
      'shell.subPs': '⚡ PowerShell $PROFILE',
      'shell.subSsh': '🔑 SSH Config',
      'shell.subPresets': '✨ Recommended Commands',
      'shell.sectionGuideTitle': '💡 How sections work in your $PROFILE',
      'shell.sectionGuideBody': 'Functions inside your <code>$PROFILE</code> are automatically grouped using comment headers starting with <code>## Section Name</code> (e.g. <code>## Git</code>, <code>## Servers</code>, <code>## Dev</code>). <b>This is completely optional:</b> if your profile does not use <code>##</code> comments, all functions simply appear under <code>General</code>.',
      'shell.newFunc': '＋ New Function',
      'shell.newHost': '＋ New Host',
      'shell.cards': '🧩 Cards',
      'shell.raw': '📝 Raw File',
      'shell.searchPh': '🔍 Search function...',
      'shell.presetsTitle': '✨ Universal PowerShell Command Library (1-Click)',
      'shell.presetsSub': 'Add useful functions to your $PROFILE with 1 click (fully customizable afterwards)',

      // PC & Battery
      'pc.title': '🔋 PC & Battery Health',
      'pc.subtitle': 'Battery Report • Sleep Study • Battery Calibration • Windows Telemetry & Diagnostics (Alt+Shift+H)',
      'pc.batStatus': '🔋 Battery Status & Health',
      'pc.calibTitle': '🎯 Battery Calibration & Windows Reports',
      'pc.calibGuide': '📖 Calibration Guide',
      'pc.calibDoneToday': '✅ Done Today',
      'pc.calibCustom': '📅 Log Date / Note',
      'pc.resources': '💻 Hardware & System',
      'pc.powerTools': '🛠️ Power Plan & PC Tools',
      'pc.powerPlanLbl': '⚡ Active Windows Power Plan',
      'pc.diagTitle': '🧰 Diagnostics & System Shortcuts',

      // Settings & Config Tab (v4.0)
      'set.title': '⚙️ Settings, Configuration & About',
      'set.subtitle': 'Customize language, Obsidian integration, Media Server visibility, system dependencies & project credits (Alt+Shift+C)',
      'set.genTitle': '🌐 General & Language',
      'set.langLbl': 'UI Language',
      'set.langAuto': '🌍 Auto (follow system/browser language)',
      'set.showMediaSrv': 'Show "Personal Media Server" card (Jellyfin/Plex/Emby) in the Media tab',
      'set.mediaSrvName': 'Media Server Label (e.g. Jellyfin, Plex, Emby)',
      'set.obsTitle': '📓 Obsidian Integration (Optional)',
      'set.obsSub': 'Set your Obsidian Vault to enable Quick Capture, Daily Logger, and Markdown exports. Leave blank if you do not use Obsidian.',
      'set.obsVault': 'Obsidian Vault Name',
      'set.obsRoot': 'Vault Root Folder Path',
      'set.obsInbox': 'Inbox Subfolder',
      'set.obsJournal': 'Daily Journal Subfolder',
      'set.obsDetect': '🔍 Auto-Detect Vault',
      'set.saveAll': '💾 Save Settings',
      'set.depsTitle': '🧩 Dependencies & Privacy Checklist',
      'set.depsSub': 'Live check of optional tools installed on your PC. Personal configs & secrets always stay local via .gitignore.',
      'set.refreshDeps': '🔄 Recheck',
      'set.aboutTitle': '⚡ About & Credits',
      'set.aboutDesc': 'Open-source modular AutoHotkey v2 suite + unified WebUI designed to turn Windows into a fast, clean, fully customizable personal workstation.',
      'set.author': 'Author',
      'set.license': 'License',
      'set.credits': 'Original inspiration',
      'set.openGithub': '🐙 GitHub Profile',
      'set.openTelegram': '📢 InfaChannel (Telegram)',
      'set.openOriginal': '🌟 Original Repo (EpicKeyboardGuy)'
    }
  };

  let currentLang = (navigator.language || 'en').toLowerCase().startsWith('it') ? 'it' : 'en';

  function resolveLang(pref) {
    if (pref === 'it' || pref === 'en') return pref;
    return (navigator.language || 'en').toLowerCase().startsWith('it') ? 'it' : 'en';
  }

  function t(key, fallback) {
    const pack = DICT[currentLang] || DICT.en;
    if (pack && pack[key] !== undefined) return pack[key];
    if (DICT.en && DICT.en[key] !== undefined) return DICT.en[key];
    return fallback !== undefined ? fallback : key;
  }

  function applyDomI18n() {
    document.documentElement.lang = currentLang;
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const k = el.getAttribute('data-i18n');
      const v = t(k, '');
      if (v) el.textContent = v;
    });
    document.querySelectorAll('[data-i18n-html]').forEach(el => {
      const k = el.getAttribute('data-i18n-html');
      const v = t(k, '');
      if (v) el.innerHTML = v;
    });
    document.querySelectorAll('[data-i18n-ph]').forEach(el => {
      const k = el.getAttribute('data-i18n-ph');
      const v = t(k, '');
      if (v) el.setAttribute('placeholder', v);
    });
    const langBtn = document.querySelector('#btnQuickLang');
    if (langBtn) langBtn.textContent = currentLang === 'it' ? '🇮🇹 IT' : '🇬🇧 EN';
  }

  window.HubI18n = {
    getLang: () => currentLang,
    isIt: () => currentLang === 'it',
    setLang: (pref) => { currentLang = resolveLang(pref); applyDomI18n(); return currentLang; },
    t,
    applyDomI18n
  };
})();
