(() => {
  'use strict';

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));
  const T = (k, fb) => (window.HubI18n ? window.HubI18n.t(k, fb) : (fb || k));
  const isIt = () => (window.HubI18n ? window.HubI18n.isIt() : true);
  const L = (it, en) => (isIt() ? it : en);

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function todayISO() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function offsetISO(days) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function nowHHMM() {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function formatDateHuman(iso) {
    if (!iso) return '';
    const today = todayISO();
    if (iso === today) return isIt() ? 'Oggi' : 'Today';
    if (iso === offsetISO(1)) return isIt() ? 'Domani' : 'Tomorrow';
    if (iso === offsetISO(-1)) return isIt() ? 'Ieri' : 'Yesterday';
    const [y, m, d] = iso.split('-');
    const months = isIt() ? ['Gen','Feb','Mar','Apr','Mag','Giu','Lug','Ago','Set','Ott','Nov','Dic'] : ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const yr = Number(y) !== new Date().getFullYear() ? ` ${y}` : '';
    return `${Number(d)} ${months[Number(m) - 1] || m}${yr}`;
  }

  function fmtSec(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    return h > 0
      ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`
      : `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function priRank(p) { return p === 'high' ? 1 : (p === 'medium' ? 2 : 3); }
  function priLabel(p) { return isIt() ? (p === 'high' ? '🔴 Alta' : (p === 'low' ? '🟢 Bassa' : '🟡 Media')) : (p === 'high' ? '🔴 High' : (p === 'low' ? '🟢 Low' : '🟡 Medium')); }
  function recLabel(r) { return isIt() ? (r === 'daily' ? '🔁 Ogni giorno' : (r === 'weekly' ? '🔁 Settimanale' : (r === 'monthly' ? '🔁 Mensile' : ''))) : (r === 'daily' ? '🔁 Daily' : (r === 'weekly' ? '🔁 Weekly' : (r === 'monthly' ? '🔁 Monthly' : ''))); }

  async function api(url, opts = {}) {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
      ...opts,
      body: opts.body ? JSON.stringify(opts.body) : undefined
    });
    return res.json();
  }

  function applyHubToastPosition() {
    const box = $('#toastContainer');
    if (!box) return;
    const n = (appState && appState.settings && appState.settings.notifications) || {};
    const ax = ['left', 'center', 'right'].includes(n.hubAnchorX) ? n.hubAnchorX : 'right';
    const ay = ['top', 'bottom'].includes(n.hubAnchorY) ? n.hubAnchorY : 'bottom';
    const maxSafeX = Math.max(12, Math.floor((window.innerWidth || 1000) * 0.45));
    const maxSafeY = Math.max(12, Math.floor((window.innerHeight || 700) * 0.45));
    const mx = Math.max(8, Math.min(maxSafeX, Number.isFinite(Number(n.hubMarginX)) ? Math.round(Number(n.hubMarginX)) : 18));
    const my = Math.max(8, Math.min(maxSafeY, Number.isFinite(Number(n.hubMarginY)) ? Math.round(Number(n.hubMarginY)) : 18));

    if (ax === 'left') {
      box.style.left = `${mx}px`;
      box.style.right = 'auto';
      box.style.transform = 'none';
      box.style.alignItems = 'flex-start';
    } else if (ax === 'center') {
      box.style.left = '50%';
      box.style.right = 'auto';
      box.style.transform = 'translateX(-50%)';
      box.style.alignItems = 'center';
    } else {
      box.style.right = `${mx}px`;
      box.style.left = 'auto';
      box.style.transform = 'none';
      box.style.alignItems = 'flex-end';
    }

    if (ay === 'top') {
      box.style.top = `${my}px`;
      box.style.bottom = 'auto';
      box.style.flexDirection = 'column';
    } else {
      box.style.bottom = `${my}px`;
      box.style.top = 'auto';
      box.style.flexDirection = 'column-reverse';
    }
  }

  function toast(msg) {
    applyHubToastPosition();
    const n = (appState && appState.settings && appState.settings.notifications) || {};
    const sec = Number.isFinite(Number(n.toastDurationSec)) ? Math.max(1, Math.min(15, Number(n.toastDurationSec))) : 3;
    const durMs = Math.round(sec * 1000);
    const box = $('#toastContainer');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity 0.2s'; setTimeout(() => el.remove(), 220); }, durMs);
  }

  function openModal(id) { $('#' + id).classList.add('open'); }
  function closeModal(id) { $('#' + id).classList.remove('open'); }

  function parseQuickText(raw) {
    let title = raw.trim();
    const tags = [];
    let priority = null;
    let dueDate = '';
    title = title.replace(/#([\w-]+)/g, (_, t) => { tags.push(t); return ''; });
    title = title.replace(/!(alta|high|media|medium|bassa|low)\b/gi, (_, p) => {
      const lp = p.toLowerCase();
      priority = (lp === 'alta' || lp === 'high') ? 'high' : ((lp === 'bassa' || lp === 'low') ? 'low' : 'medium');
      return '';
    });
    title = title.replace(/@(oggi|today|domani|tomorrow|settimana|week)\b/gi, (_, d) => {
      const ld = d.toLowerCase();
      dueDate = (ld === 'oggi' || ld === 'today') ? todayISO() : ((ld === 'domani' || ld === 'tomorrow') ? offsetISO(1) : offsetISO(7));
      return '';
    });
    return { title: title.replace(/\s+/g, ' ').trim(), tags, priority, dueDate };
  }

  // ==========================================================================
  // UNIFIED APP STATE
  // ==========================================================================
  const appState = {
    version: '4.2.0',
    ahkStatus: { running: true, suspended: false },
    activeApp: 'onegui', // 'onegui' | 'tasks' | 'watchlist' | 'focus' | 'obsidian' | 'media' | 'dev' | 'shell' | 'pc' | 'settings'
    lastEventSeq: 0,
    onegui: {
      entries: [],
      folders: [],
      conflictsCount: 0,
      overlapsCount: 0,
      totalScripts: 0,
      totalAllUses: 0,
      prefs: { treeSort: 1, cmdSort: 1, cmdSortDesc: false, groupView: true },
      collapsed: {},
      collapsedFolders: {},
      activeNode: { kind: 'all', key: 'all', label: 'Tutti' },
      search: '',
      selectedId: null,
      visibleEntries: [],
      rebindEntry: null,
      descEntry: null,
      capturing: false,
      statusFilter: 'all',
      disabledCount: 0,
      reloadPending: false
    },
    prod: {
      data: { lists: [], tasks: [], watchlist: [] },
      activeNav: 'all',
      layout: 'list',
      sortBy: 'smart',
      search: '',
      hideDone: false,
      watchCategory: 'Tutte',
      calMonth: new Date().getMonth(),
      calYear: new Date().getFullYear(),
      editingTaskId: null,
      drawerSubtasks: [],
      editingListId: null,
      editingWatchId: null,
      dragTaskId: null
    },
    focus: {
      data: {
        dailyGoalMin: 120,
        shortBreakMin: 5,
        longBreakMin: 15,
        cyclesBeforeLongBreak: 4,
        autoStartBreak: true,
        autoStartNextFocus: false,
        soundEnabled: true,
        soundVolume: 0.7,
        cycleCount: 0,
        activeTimer: null,
        sessions: []
      },
      clockOffsetMs: 0,
      engine: 'countdown', // 'countdown' | 'stopwatch'
      phase: 'focus',      // 'focus' | 'break'
      targetSec: 1500,
      remainingSec: 1500,
      elapsedSec: 0,
      modeName: 'Pomodoro',
      focusPresetSec: 1500,
      focusPresetName: 'Pomodoro',
      running: false,
      startedAtHHMM: '',
      syncingFinish: false,
      uiTickId: null,
      histFilter: 'all'
    },
    settings: {
      language: 'auto',
      theme: 'dark',
      obsidianVault: '',
      obsidianRoot: '',
      obsidianInboxSub: '00 - Inbox',
      obsidianJournalSub: '05 - Journal\\Day Notes',
      showMediaServerCard: true,
      mediaServerName: 'Jellyfin',
      notifications: { enabled: true, focusComplete: true, breakComplete: true, backup: true, updates: true, ahkToasts: true, anchorX: 'right', anchorY: 'bottom', marginX: 24, marginY: 24, hubAnchorX: 'right', hubAnchorY: 'bottom', hubMarginX: 18, hubMarginY: 18, toastDurationSec: 3, notifyDurationSec: 8 },
      sounds: {
        enabled: true,
        volume: 0.7,
        events: {
          start_focus:    { enabled: true, preset: 'default', customFile: '' },
          pause:          { enabled: true, preset: 'default', customFile: '' },
          focus_complete: { enabled: true, preset: 'default', customFile: '' },
          break_complete: { enabled: true, preset: 'default', customFile: '' },
          skip:           { enabled: true, preset: 'default', customFile: '' },
          backup:         { enabled: true, preset: 'default', customFile: '' },
          update:         { enabled: true, preset: 'default', customFile: '' }
        }
      }
    },
    posEditTarget: 'desktop',
    customSounds: [],
    updater: null,
    author: {
      nickname: 'infamousmick',
      github: 'https://github.com/Infamousmick/',
      telegram: 'https://t.me/InfaScript',
      inspiredBy: 'https://github.com/EpicKeyboardGuy/AHKV2-The-One-GUI-to-rule-them-all'
    },
    deps: null,
    dev: {
      ports: [],
      devPortsOnly: true,
      devices: [],
      templates: [],
      sortOther: 'manual',
      services: [],
      editingDeviceId: null,
      powerDeviceId: null,
      selectedIcon: 'server-rack',
      selectedSeedTpls: [],
      editingServiceId: null,
      dragServiceId: null,
      dragServiceDeviceId: '',
      rcloneInfo: null,
      backupConfig: null,
      backups: []
    },
    shell: {
      subTab: 'ps',
      psMode: 'cards',
      sshMode: 'cards',
      edition: '',
      editions: [],
      profilePath: '',
      profileRaw: '',
      functions: [],
      sections: [],
      hasDoubleIex: false,
      presets: [],
      psSearch: '',
      editingPsName: null,
      sshPath: '',
      sshRaw: '',
      sshHosts: [],
      editingSshHost: null
    },
    pc: {
      snapshot: null,
      loading: false,
      processes: [],
      procSort: 'mem',
      procSearch: ''
    },
    media: {
      jellyfin: { lanUrl: '', tailscaleUrl: '', apiKey: '', musicLibraryUrl: '', playlistsLibraryUrl: '', mode: 'auto', openMode: 'app-window' },
      jellyfinStatus: null,
      streamingPlatforms: [],
      playlists: [],
      platFilter: 'all',
      platDropdown: 'all',
      search: '',
      sortBy: 'fav',
      editingId: null,
      editingPlatId: null,
      volDragging: false
    }
  };

  // ==========================================================================
  // TOP APP SWITCHER (Zero nuove finestre!)
  // ==========================================================================
  function switchApp(appName, skipLoad = false) {
    if (appName === 'productivity') appName = appState.lastProdSub || 'tasks';
    const isProdGroup = ['tasks', 'watchlist', 'focus', 'obsidian'].includes(appName);
    if (isProdGroup) appState.lastProdSub = appName;
    appState.activeApp = appName;

    const topActive = isProdGroup ? 'productivity' : appName;
    $$('#hubTabs .hub-tab').forEach(b => b.classList.toggle('active', b.dataset.app === topActive));

    const subbar = $('#prodSubbar');
    if (subbar) subbar.classList.toggle('visible', isProdGroup);
    $$('#prodSubSwitch button').forEach(b => b.classList.toggle('active', b.dataset.psub === appName));

    $('#viewOneGui').classList.toggle('active', appName === 'onegui');
    $('#viewProd').classList.toggle('active', appName === 'tasks' || appName === 'watchlist');
    $('#viewFocus').classList.toggle('active', appName === 'focus');
    $('#viewObsidian').classList.toggle('active', appName === 'obsidian');
    $('#viewMedia').classList.toggle('active', appName === 'media');
    $('#viewDev').classList.toggle('active', appName === 'dev');
    $('#viewShell').classList.toggle('active', appName === 'shell');
    $('#viewPc').classList.toggle('active', appName === 'pc');
    $('#viewSettings').classList.toggle('active', appName === 'settings');

    if (skipLoad) {
      if (appName === 'watchlist') appState.prod.activeNav = 'watchlist';
      else if (appName === 'tasks' && appState.prod.activeNav === 'watchlist') appState.prod.activeNav = 'all';
      else if (appName === 'onegui') setTimeout(() => { try { $('#ogSearch').focus(); } catch {} }, 40);
      return;
    }
    if (appName === 'watchlist') {
      appState.prod.activeNav = 'watchlist';
      renderProdAll();
    } else if (appName === 'tasks') {
      if (appState.prod.activeNav === 'watchlist') appState.prod.activeNav = 'all';
      renderProdAll();
    } else if (appName === 'focus') {
      populateFocusTaskDropdown();
      loadFocusData();
    } else if (appName === 'obsidian') {
      syncObsidianAdvForm();
      loadObsidianSnippets();
    } else if (appName === 'media') {
      renderJellyfin();
      renderPlaylists();
      refreshAhkStatus();
  setInterval(refreshAhkStatus, 8000);
  pollMediaState();
    } else if (appName === 'dev') {
      loadDevAll();
    } else if (appName === 'shell') {
      loadShellAll();
    } else if (appName === 'pc') {
      loadPcStatus(false);
      loadPcProcesses();
    } else if (appName === 'settings') {
      loadAppSettings();
      loadCustomSoundsList();
      loadSystemDeps();
      loadBackupStatus();
      loadUpdaterStatus(false);
    } else if (appName === 'onegui') {
      loadOneGuiData();
      setTimeout(() => { try { $('#ogSearch').focus(); } catch {} }, 40);
    }
    updateTopTabBadges();
  }

  function updateTopTabBadges() {
    const activeTasks = appState.prod.data.tasks.filter(t => t.status !== 'done').length;
    const watchPending = appState.prod.data.watchlist.filter(w => !w.done).length;
    const today = todayISO();
    const todayMin = Math.round(
      appState.focus.data.sessions
        .filter(s => s.date === today)
        .reduce((a, s) => a + (s.durationSec || 0), 0) / 60
    );
    $('#tabCntOneGui').textContent = appState.onegui.entries.length;
    $('#tabCntProd').textContent = activeTasks + watchPending;
    $('#tabCntTasks').textContent = activeTasks;
    $('#tabCntWatch').textContent = watchPending;
    $('#tabCntFocus').textContent = `${todayMin}m`;
    $('#tabCntMedia').textContent = appState.media.playlists.length;
    $('#tabCntDev').textContent = appState.dev.ports.filter(p => p.isDev).length;
    $('#tabCntShell').textContent = appState.shell.functions.length;
    const pcBat = appState.pc.snapshot && appState.pc.snapshot.battery;
    $('#tabCntPc').textContent = (pcBat && pcBat.present) ? `${pcBat.percent}%` : 'PC';
  }

  $$('#hubTabs .hub-tab').forEach(b => b.addEventListener('click', () => switchApp(b.dataset.app)));
  $('#liveTimerPill').addEventListener('click', () => switchApp('focus'));

  function renderAhkStatusPill() {
    const pill = $('#ahkStatusPill');
    const txt = $('#ahkStatusText');
    if (!pill || !txt) return;
    const st = appState.ahkStatus || { running: true, suspended: false };
    pill.classList.remove('is-active', 'is-suspended', 'is-offline');
    if (!st.running) {
      pill.classList.add('is-offline');
      txt.textContent = L('AHK Off', 'AHK Off');
      pill.title = L('InfaHub-AHK non è attivo — Clicca per avviarlo', 'InfaHub-AHK is not running — Click to start it');
    } else if (st.suspended) {
      pill.classList.add('is-suspended');
      txt.textContent = L('Pausa', 'Paused');
      pill.title = L('Hotkeys sospese — Clicca per riattivarle', 'Hotkeys suspended — Click to resume');
    } else {
      pill.classList.add('is-active');
      txt.textContent = 'AHK';
      pill.title = L('InfaHub-AHK & Hotkeys attivi — Clicca per sospendere le hotkeys', 'InfaHub-AHK & Hotkeys active — Click to suspend hotkeys');
    }
  }

  async function refreshAhkStatus() {
    try {
      const res = await api('/api/hub/ahk-status');
      if (res && res.ok) {
        appState.ahkStatus = { running: Boolean(res.running), suspended: Boolean(res.suspended) };
        renderAhkStatusPill();
      }
    } catch {}
  }

  $('#ahkStatusPill')?.addEventListener('click', async () => {
    const st = appState.ahkStatus || { running: true, suspended: false };
    if (!st.running) {
      toast(L('🚀 Avvio InfaHub-AHK...', '🚀 Starting InfaHub-AHK...'));
      const res = await api('/api/hub/start-ahk', { method: 'POST' });
      if (res && res.ok) setTimeout(refreshAhkStatus, 1400);
      else toast(`⚠️ ${(res && res.error) || 'Error'}`);
      return;
    }
    const res = await api('/api/hub/suspend', { method: 'POST', body: { mode: 'toggle' } });
    if (res && res.ok) {
      appState.ahkStatus.suspended = !st.suspended;
      renderAhkStatusPill();
      setTimeout(refreshAhkStatus, 450);
    } else if (res && res.offline) {
      appState.ahkStatus = { running: false, suspended: false };
      renderAhkStatusPill();
      toast(`⚠️ ${res.error}`);
    }
  });


  // ==========================================================================
  // MODULE 1: PRODUCTIVITY (TASKS & WATCHLIST)
  // ==========================================================================
  async function loadProdData() {
    appState.prod.data = await api('/api/productivity');
    renderProdAll();
    populateFocusTaskDropdown();
    updateTopTabBadges();
  }

  function getListById(id) {
    return appState.prod.data.lists.find(l => l.id === id)
      || appState.prod.data.lists[0]
      || { id: 'generale', name: 'Generale', icon: '⚡', color: '#7c8cff' };
  }

  function getFilteredTasks() {
    const p = appState.prod;
    const today = todayISO();
    const in7 = offsetISO(7);
    const q = p.search.trim().toLowerCase();

    const arr = p.data.tasks.filter(t => {
      if (p.hideDone && t.status === 'done') return false;
      if (p.activeNav === 'today') { if (!t.dueDate || t.dueDate > today) return false; }
      else if (p.activeNav === 'week') { if (!t.dueDate || t.dueDate > in7) return false; }
      else if (p.activeNav === 'high') { if (t.priority !== 'high') return false; }
      else if (p.activeNav.startsWith('list:')) { if (t.listId !== p.activeNav.slice(5)) return false; }
      if (q) {
        const hay = `${t.title} ${t.notes || ''} ${(t.tags || []).join(' ')} ${(t.subtasks || []).map(s => s.text).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    arr.sort((a, b) => {
      if (p.sortBy === 'title') return a.title.localeCompare(b.title);
      if (p.sortBy === 'priority') {
        const d = priRank(a.priority) - priRank(b.priority);
        return d !== 0 ? d : (a.dueDate || '9999').localeCompare(b.dueDate || '9999');
      }
      if (p.sortBy === 'due') return (a.dueDate || '9999-99-99').localeCompare(b.dueDate || '9999-99-99');
      const aDone = a.status === 'done' ? 1 : 0;
      const bDone = b.status === 'done' ? 1 : 0;
      if (aDone !== bDone) return aDone - bDone;
      const aOver = (a.dueDate && a.dueDate < today && !aDone) ? 0 : 1;
      const bOver = (b.dueDate && b.dueDate < today && !bDone) ? 0 : 1;
      if (aOver !== bOver) return aOver - bOver;
      if ((a.dueDate || '') !== (b.dueDate || '')) {
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return a.dueDate.localeCompare(b.dueDate);
      }
      return (priRank(a.priority) - priRank(b.priority)) || ((b.order || 0) - (a.order || 0));
    });
    return arr;
  }

  function getFilteredWatchlist() {
    const p = appState.prod;
    const q = p.search.trim().toLowerCase();
    return p.data.watchlist
      .filter(w => {
        if (p.hideDone && w.done) return false;
        if (p.watchCategory !== 'Tutte' && w.category !== p.watchCategory) return false;
        if (q) {
          const hay = `${w.title} ${w.category} ${w.url || ''} ${w.notes || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.done !== b.done) return a.done ? 1 : -1;
        return (priRank(a.priority) - priRank(b.priority)) || (b.createdAt || '').localeCompare(a.createdAt || '');
      });
  }

  function renderProdSidebar() {
    const p = appState.prod;
    const today = todayISO();
    const in7 = offsetISO(7);
    const activeTasks = p.data.tasks.filter(t => t.status !== 'done');
    const overdueCount = activeTasks.filter(t => t.dueDate && t.dueDate < today).length;
    const todayCount = activeTasks.filter(t => t.dueDate && t.dueDate <= today).length;
    const weekCount = activeTasks.filter(t => t.dueDate && t.dueDate <= in7).length;
    const highCount = activeTasks.filter(t => t.priority === 'high').length;
    const watchPending = p.data.watchlist.filter(w => !w.done).length;

    const smartItems = [
      { id: 'all', icon: '📥', label: isIt() ? 'Tutti i Task' : 'All Tasks', count: activeTasks.length },
      { id: 'today', icon: '☀️', label: isIt() ? 'Oggi & Scaduti' : 'Today & Overdue', count: todayCount, warn: overdueCount > 0 },
      { id: 'week', icon: '📅', label: isIt() ? 'Prossimi 7 giorni' : 'Next 7 Days', count: weekCount },
      { id: 'high', icon: '🔥', label: isIt() ? 'Priorità Alta' : 'High Priority', count: highCount },
      { id: 'watchlist', icon: '📺', label: isIt() ? 'Watchlist & Ricerche' : 'Watchlist & Research', count: watchPending },
      { id: 'stats', icon: '📊', label: isIt() ? 'Statistiche' : 'Statistics', count: p.data.tasks.filter(t => t.status === 'done').length }
    ];

    $('#smartNav').innerHTML = smartItems.map(it => `
      <button class="nav-item ${p.activeNav === it.id ? 'active' : ''}" data-nav="${it.id}">
        <span class="nav-item-left"><span>${it.icon}</span><span class="nav-item-label">${it.label}</span></span>
        <span class="nav-badge ${it.warn ? 'overdue' : ''}">${it.count}</span>
      </button>
    `).join('');

    $('#listsNav').innerHTML = p.data.lists.map(l => {
      const cnt = p.data.tasks.filter(t => t.listId === l.id && t.status !== 'done').length;
      const navId = `list:${l.id}`;
      return `
        <div class="list-item-row">
          <button class="nav-item ${p.activeNav === navId ? 'active' : ''}" data-nav="${navId}">
            <span class="nav-item-left">
              <span class="nav-dot" style="background:${esc(l.color)}"></span>
              <span>${esc(l.icon)}</span>
              <span class="nav-item-label">${esc(l.name)}</span>
            </span>
            <span class="nav-badge">${cnt}</span>
          </button>
          <div class="list-item-actions">
            <button class="btn btn-ghost btn-sm" style="padding:1px 5px;" data-edit-list="${l.id}" title="${L('Modifica', 'Edit')}">✏️</button>
            <button class="btn btn-ghost btn-sm" style="padding:1px 5px;" data-del-list="${l.id}" title="${L('Elimina', 'Delete')}">🗑️</button>
          </div>
        </div>
      `;
    }).join('');

    $$('[data-nav]').forEach(btn => btn.addEventListener('click', () => {
      p.activeNav = btn.dataset.nav;
      appState.activeApp = (p.activeNav === 'watchlist') ? 'watchlist' : 'tasks';
      $$('#hubTabs .hub-tab').forEach(b => b.classList.toggle('active', b.dataset.app === appState.activeApp));
      renderProdAll();
    }));
    $$('[data-edit-list]').forEach(btn => btn.addEventListener('click', (e) => {
      e.stopPropagation();
      openListModal(btn.dataset.editList);
    }));
    $$('[data-del-list]').forEach(btn => btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const l = getListById(btn.dataset.delList);
      if (p.data.lists.length <= 1) return toast(L('⚠️ Devi mantenere almeno una lista', '⚠️ You must keep at least one list'));
      if (!confirm(L(`Eliminare la lista "${l.name}" e tutti i suoi task?`, `Delete list "${l.name}" and all its tasks?`))) return;
      const res = await api(`/api/lists/${l.id}`, { method: 'DELETE' });
      if (res.ok) {
        p.data = res.data;
        if (p.activeNav === `list:${l.id}`) p.activeNav = 'all';
        renderProdAll();
        updateTopTabBadges();
        toast(L(`🗑️ Lista "${l.name}" eliminata`, `🗑️ List "${l.name}" deleted`));
      }
    }));
  }

  function renderProdHeaderAndQuickBar() {
    const p = appState.prod;
    const isWatch = p.activeNav === 'watchlist';
    const isStats = p.activeNav === 'stats';

    const titles = {
      all: isIt() ? '📥 Tutti i Task' : '📥 All Tasks',
      today: isIt() ? '☀️ Oggi & Scaduti' : '☀️ Today & Overdue',
      week: isIt() ? '📅 Prossimi 7 giorni' : '📅 Next 7 Days',
      high: isIt() ? '🔥 Priorità Alta' : '🔥 High Priority',
      watchlist: isIt() ? '📺 Watchlist Video & Ricerche' : '📺 Video & Research Watchlist',
      stats: isIt() ? '📊 Panoramica & Statistiche' : '📊 Overview & Statistics'
    };
    if (p.activeNav.startsWith('list:')) {
      const l = getListById(p.activeNav.slice(5));
      $('#viewHeading').innerHTML = `${esc(l.icon)} ${esc(l.name)}`;
    } else {
      $('#viewHeading').textContent = titles[p.activeNav] || 'Tasks';
    }

    $('#layoutSwitch').style.display = (isWatch || isStats) ? 'none' : 'inline-flex';
    $('#prodSort').style.display = (isWatch || isStats) ? 'none' : 'inline-block';
    $('#progressStrip').style.display = isStats ? 'none' : 'flex';
    $('#quickBar').style.display = isStats ? 'none' : 'flex';
    $$('#layoutSwitch button').forEach(b => b.classList.toggle('active', b.dataset.layout === p.layout));

    if (isWatch) {
      const cats = [
        { v: 'Tutte', l: L('Tutte', 'All') },
        { v: 'Studio', l: L('Studio', 'Study') },
        { v: 'Video', l: 'Video' },
        { v: 'Ricerca', l: L('Ricerca', 'Research') },
        { v: 'Corso', l: L('Corso', 'Course') },
        { v: 'Articolo', l: L('Articolo', 'Article') },
        { v: 'Altro', l: L('Altro', 'Other') }
      ];
      $('#quickBar').innerHTML = `
        <input type="text" class="input title-in" id="qbWatchTitle" autocomplete="off" placeholder="${L('Aggiungi titolo video o argomento di ricerca...', 'Add video title or research topic...')}" />
        <input type="text" class="input" id="qbWatchUrl" autocomplete="off" style="width:210px;" placeholder="${L('URL opzionale (https://...)', 'Optional URL (https://...)')}" />
        <select class="select" id="qbWatchCat" style="width:118px;">
          ${cats.slice(1).map(c => `<option value="${c.v}">${c.l}</option>`).join('')}
        </select>
        <select class="select" id="qbWatchPri" style="width:108px;">
          <option value="high">${L('🔴 Alta', '🔴 High')}</option>
          <option value="medium" selected>${L('🟡 Media', '🟡 Medium')}</option>
          <option value="low">${L('🟢 Bassa', '🟢 Low')}</option>
        </select>
        <button class="btn btn-primary" id="btnQbWatchAdd">＋ ${L('Salva', 'Save')}</button>
        <div class="segmented" style="margin-left:auto;">
          ${cats.map(c => `<button data-wcat="${c.v}" class="${p.watchCategory === c.v ? 'active' : ''}">${c.l}</button>`).join('')}
        </div>
      `;
      const addW = async () => {
        const title = $('#qbWatchTitle').value.trim();
        if (!title) return $('#qbWatchTitle').focus();
        const res = await api('/api/watchlist', {
          method: 'POST',
          body: { title, url: $('#qbWatchUrl').value.trim(), category: $('#qbWatchCat').value, priority: $('#qbWatchPri').value }
        });
        if (res.ok) {
          p.data = res.data;
          renderProdAll();
          updateTopTabBadges();
          toast(L('📺 Aggiunto alla Watchlist!', '📺 Added to Watchlist!'));
          $('#qbWatchTitle').focus();
        }
      };
      $('#btnQbWatchAdd').addEventListener('click', addW);
      $('#qbWatchTitle').addEventListener('keydown', e => { if (e.key === 'Enter') addW(); });
      $$('[data-wcat]').forEach(b => b.addEventListener('click', () => { p.watchCategory = b.dataset.wcat; renderProdAll(); }));
    } else if (!isStats) {
      const activeListId = p.activeNav.startsWith('list:') ? p.activeNav.slice(5) : (p.data.lists[0]?.id || 'generale');
      const defaultDate = p.activeNav === 'today' ? todayISO() : '';
      const defaultPri = p.activeNav === 'high' ? 'high' : 'medium';
      $('#quickBar').innerHTML = `
        <input type="text" class="input title-in" id="qbTaskTitle" autocomplete="off" placeholder="${isIt() ? 'Nuovo task... (supporta #tag, !alta, @oggi, @domani)' : 'New task... (supports #tag, !high, @today, @tomorrow)'}" />
        <input type="date" class="input date-in" id="qbTaskDue" value="${defaultDate}" title="${L('Data scadenza', 'Due date')}" />
        <select class="select" id="qbTaskPri" style="width:112px;">
          <option value="high" ${defaultPri === 'high' ? 'selected' : ''}>${L('🔴 Alta', '🔴 High')}</option>
          <option value="medium" ${defaultPri === 'medium' ? 'selected' : ''}>${L('🟡 Media', '🟡 Medium')}</option>
          <option value="low">${L('🟢 Bassa', '🟢 Low')}</option>
        </select>
        <select class="select" id="qbTaskList" style="width:155px;">
          ${p.data.lists.map(l => `<option value="${l.id}" ${l.id === activeListId ? 'selected' : ''}>${esc(l.icon)} ${esc(l.name)}</option>`).join('')}
        </select>
        <button class="btn btn-primary" id="btnQbTaskAdd">＋ ${isIt() ? 'Aggiungi' : 'Add'}</button>
      `;
      const addT = async () => {
        const raw = $('#qbTaskTitle').value;
        if (!raw.trim()) return $('#qbTaskTitle').focus();
        const parsed = parseQuickText(raw);
        if (!parsed.title) return;
        const res = await api('/api/tasks', {
          method: 'POST',
          body: {
            title: parsed.title,
            listId: $('#qbTaskList').value,
            priority: parsed.priority || $('#qbTaskPri').value,
            dueDate: parsed.dueDate || $('#qbTaskDue').value,
            tags: parsed.tags
          }
        });
        if (res.ok) {
          p.data = res.data;
          renderProdAll();
          populateFocusTaskDropdown();
          updateTopTabBadges();
          toast(L('✅ Task aggiunto!', '✅ Task added!'));
          $('#qbTaskTitle').focus();
        }
      };
      $('#btnQbTaskAdd').addEventListener('click', addT);
      $('#qbTaskTitle').addEventListener('keydown', e => { if (e.key === 'Enter') addT(); });
    }
  }

  function renderProdProgress() {
    const p = appState.prod;
    if (p.activeNav === 'watchlist') {
      const total = p.data.watchlist.length;
      const done = p.data.watchlist.filter(w => w.done).length;
      const pct = total ? Math.round((done / total) * 100) : 0;
      $('#progressFill').style.width = `${pct}%`;
      $('#progressText').textContent = isIt() ? `Da vedere: ${total - done} • Completati: ${done} (${pct}%)` : `To watch: ${total - done} • Completed: ${done} (${pct}%)`;
      return;
    }
    const base = p.activeNav.startsWith('list:')
      ? p.data.tasks.filter(t => t.listId === p.activeNav.slice(5))
      : p.data.tasks;
    const total = base.length;
    const done = base.filter(t => t.status === 'done').length;
    const pct = total ? Math.round((done / total) * 100) : 0;
    $('#progressFill').style.width = `${pct}%`;
    $('#progressText').textContent = isIt() ? `${done} / ${total} completati (${pct}%)` : `${done} / ${total} completed (${pct}%)`;
  }

  function taskCardHtml(t, compact = false) {
    const p = appState.prod;
    const today = todayISO();
    const listObj = getListById(t.listId);
    const isDone = t.status === 'done';
    const isOverdue = !isDone && t.dueDate && t.dueDate < today;
    const isToday = !isDone && t.dueDate === today;
    const subTotal = (t.subtasks || []).length;
    const subDone = (t.subtasks || []).filter(s => s.done).length;

    return `
      <div class="task-card pri-${t.priority} ${isDone ? 'done' : ''} ${p.editingTaskId === t.id ? 'selected' : ''}"
           data-task-id="${t.id}" draggable="${compact ? 'true' : 'false'}">
        <div class="check-circle ${isDone ? 'checked' : ''}" data-toggle-task="${t.id}" title="${L('Segna completato', 'Toggle complete')}">${isDone ? '✓' : ''}</div>
        <div class="task-body">
          <div class="task-title">${esc(t.title)}</div>
          <div class="task-meta">
            ${!p.activeNav.startsWith('list:') ? `<span class="pill"><span class="nav-dot" style="background:${esc(listObj.color)}"></span>${esc(listObj.name)}</span>` : ''}
            ${t.status === 'doing' ? `<span class="pill pill-accent">${L('⚡ In corso', '⚡ In Progress')}</span>` : ''}
            <span class="pill pill-${t.priority}">${priLabel(t.priority)}</span>
            ${t.dueDate ? `<span class="pill due-pill ${isOverdue ? 'overdue' : (isToday ? 'today' : '')}">📅 ${formatDateHuman(t.dueDate)}${isOverdue ? L(' (Scaduto)', ' (Overdue)') : ''}</span>` : ''}
            ${t.recurrence && t.recurrence !== 'none' ? `<span class="pill pill-purple">${recLabel(t.recurrence)}</span>` : ''}
            ${subTotal > 0 ? `<span class="pill">☑️ ${subDone}/${subTotal}</span>` : ''}
            ${t.notes ? `<span class="pill" title="${L('Contiene note', 'Has notes')}">📝</span>` : ''}
            ${(t.tags || []).map(tg => `<span class="pill">#${esc(tg)}</span>`).join('')}
          </div>
        </div>
        <div class="task-actions">
          ${t.url ? `<button class="btn btn-ghost btn-icon" data-open-url="${esc(t.url)}" title="${L('Apri link', 'Open link')}">↗️</button>` : ''}
          ${!isDone && !compact ? `<button class="btn btn-ghost btn-icon" data-focus-task="${t.id}" title="${L('Avvia Focus su questo task', 'Start Focus on this task')}">⏱️</button>` : ''}
          ${!isDone && !compact ? `<button class="btn btn-ghost btn-icon" data-doing-task="${t.id}" title="${L('Segna In Corso / Da Fare', 'Toggle In Progress / To Do')}">${t.status === 'doing' ? '⏸' : '⚡'}</button>` : ''}
          <button class="btn btn-ghost btn-icon" data-del-task="${t.id}" title="${L('Elimina', 'Delete')}">🗑️</button>
        </div>
      </div>
    `;
  }

  function bindTaskCardEvents(container) {
    const p = appState.prod;
    container.querySelectorAll('[data-task-id]').forEach(card => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('button') || e.target.closest('[data-toggle-task]')) return;
        openTaskDrawer(card.dataset.taskId);
      });
      card.addEventListener('dragstart', () => { p.dragTaskId = card.dataset.taskId; });
    });

    container.querySelectorAll('[data-toggle-task]').forEach(el => el.addEventListener('click', async (e) => {
      e.stopPropagation();
      const t = p.data.tasks.find(x => x.id === el.dataset.toggleTask);
      if (!t) return;
      const res = await api(`/api/tasks/${t.id}`, { method: 'PUT', body: { status: t.status === 'done' ? 'todo' : 'done' } });
      if (res.ok) {
        p.data = res.data;
        renderProdAll();
        updateTopTabBadges();
        if (res.spawned) toast(L(`🔁 Completato! Creata prossima scadenza (${formatDateHuman(res.spawned.dueDate)})`, `🔁 Completed! Next due created (${formatDateHuman(res.spawned.dueDate)})`));
      }
    }));

    container.querySelectorAll('[data-focus-task]').forEach(btn => btn.addEventListener('click', (e) => {
      e.stopPropagation();
      startFocusOnTask(btn.dataset.focusTask);
    }));

    container.querySelectorAll('[data-doing-task]').forEach(btn => btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const t = p.data.tasks.find(x => x.id === btn.dataset.doingTask);
      if (!t) return;
      const res = await api(`/api/tasks/${t.id}`, { method: 'PUT', body: { status: t.status === 'doing' ? 'todo' : 'doing' } });
      if (res.ok) { p.data = res.data; renderProdAll(); }
    }));

    container.querySelectorAll('[data-del-task]').forEach(btn => btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const res = await api(`/api/tasks/${btn.dataset.delTask}`, { method: 'DELETE' });
      if (res.ok) {
        p.data = res.data;
        if (p.editingTaskId === btn.dataset.delTask) closeTaskDrawer();
        renderProdAll();
        updateTopTabBadges();
        toast(L('🗑️ Task eliminato', '🗑️ Task deleted'));
      }
    }));

    container.querySelectorAll('[data-open-url]').forEach(btn => btn.addEventListener('click', (e) => {
      e.stopPropagation();
      api('/api/open', { method: 'POST', body: { url: btn.dataset.openUrl } });
    }));
  }

  function renderProdContent() {
    const p = appState.prod;
    const area = $('#prodContent');
    if (p.activeNav === 'watchlist') return renderWatchlist(area);
    if (p.activeNav === 'stats') return renderProdStats(area);
    if (p.layout === 'kanban') return renderKanban(area);
    if (p.layout === 'calendar') return renderCalendar(area);

    const tasks = getFilteredTasks();
    if (tasks.length === 0) {
      area.innerHTML = `<div class="empty-state"><div style="font-size:32px; margin-bottom:8px;">✨</div><div>${L('Nessun task in questa vista.<br/>Usa la barra in alto o <b>Win + Alt + N</b> per aggiungerne uno.', 'No tasks in this view.<br/>Use the bar above or press <b>Win + Alt + N</b> to add one.')}</div></div>`;
      return;
    }
    area.innerHTML = `<div class="task-list">${tasks.map(t => taskCardHtml(t, false)).join('')}</div>`;
    bindTaskCardEvents(area);
  }

  function renderKanban(area) {
    const tasks = getFilteredTasks();
    const cols = [
      { key: 'todo', title: isIt() ? '📋 Da Fare' : '📋 To Do', items: tasks.filter(t => t.status === 'todo') },
      { key: 'doing', title: isIt() ? '⚡ In Corso' : '⚡ In Progress', items: tasks.filter(t => t.status === 'doing') },
      { key: 'done', title: isIt() ? '✅ Completati' : '✅ Done', items: tasks.filter(t => t.status === 'done') }
    ];
    area.innerHTML = `
      <div class="kanban-grid">
        ${cols.map(c => `
          <div class="kanban-col" data-drop-status="${c.key}">
            <div class="kanban-head"><span>${c.title}</span><span class="nav-badge">${c.items.length}</span></div>
            <div class="kanban-cards">
              ${c.items.length ? c.items.map(t => taskCardHtml(t, true)).join('') : `<div style="color:var(--muted); font-size:12px; padding:12px; text-align:center;">${L('Trascina qui un task', 'Drop a task here')}</div>`}
            </div>
          </div>
        `).join('')}
      </div>
    `;
    bindTaskCardEvents(area);
    area.querySelectorAll('[data-drop-status]').forEach(col => {
      col.addEventListener('dragover', e => { e.preventDefault(); col.classList.add('drag-over'); });
      col.addEventListener('dragleave', () => col.classList.remove('drag-over'));
      col.addEventListener('drop', async (e) => {
        e.preventDefault();
        col.classList.remove('drag-over');
        if (!appState.prod.dragTaskId) return;
        const res = await api(`/api/tasks/${appState.prod.dragTaskId}`, { method: 'PUT', body: { status: col.dataset.dropStatus } });
        appState.prod.dragTaskId = null;
        if (res.ok) { appState.prod.data = res.data; renderProdAll(); updateTopTabBadges(); }
      });
    });
  }

  function renderCalendar(area) {
    const p = appState.prod;
    const monthNames = isIt() ? ['Gennaio','Febbraio','Marzo','Aprile','Maggio','Giugno','Luglio','Agosto','Settembre','Ottobre','Novembre','Dicembre'] : ['January','February','March','April','May','June','July','August','September','October','November','December'];
    const dows = isIt() ? ['Lun','Mar','Mer','Gio','Ven','Sab','Dom'] : ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
    const first = new Date(p.calYear, p.calMonth, 1);
    const startOffset = (first.getDay() + 6) % 7;
    const startDate = new Date(p.calYear, p.calMonth, 1 - startOffset);
    const today = todayISO();

    const byDate = {};
    for (const t of getFilteredTasks()) {
      if (!t.dueDate) continue;
      (byDate[t.dueDate] = byDate[t.dueDate] || []).push(t);
    }

    let cells = '';
    for (let i = 0; i < 42; i++) {
      const d = new Date(startDate);
      d.setDate(startDate.getDate() + i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const isCurMonth = d.getMonth() === p.calMonth;
      const items = byDate[iso] || [];
      cells += `
        <div class="cal-cell ${isCurMonth ? '' : 'other-month'} ${iso === today ? 'is-today' : ''}" data-cal-date="${iso}">
          <div class="cal-day-num"><span>${d.getDate()}</span>${items.length ? `<span style="font-size:10px; color:var(--muted);">${items.length}</span>` : ''}</div>
          ${items.slice(0, 3).map(t => `<div class="cal-chip pri-${t.priority} ${t.status === 'done' ? 'done' : ''}" data-cal-task="${t.id}">${esc(t.title)}</div>`).join('')}
          ${items.length > 3 ? `<div style="font-size:10.5px; color:var(--muted);">+${items.length - 3} ${L('altri', 'more')}</div>` : ''}
        </div>
      `;
    }

    area.innerHTML = `
      <div class="cal-header">
        <div style="display:flex; align-items:center; gap:8px;">
          <button class="btn btn-sm" id="btnCalPrev">◀</button>
          <strong style="font-size:15px; min-width:150px; text-align:center;">${monthNames[p.calMonth]} ${p.calYear}</strong>
          <button class="btn btn-sm" id="btnCalNext">▶</button>
          <button class="btn btn-ghost btn-sm" id="btnCalToday">${L('Oggi', 'Today')}</button>
        </div>
        <span style="font-size:12px; color:var(--muted);">${L('Clicca un giorno per creare un task in quella data', 'Click any day to create a task on that date')}</span>
      </div>
      <div class="cal-grid">${dows.map(d => `<div class="cal-dow">${d}</div>`).join('')}${cells}</div>
    `;

    $('#btnCalPrev').addEventListener('click', () => { p.calMonth--; if (p.calMonth < 0) { p.calMonth = 11; p.calYear--; } renderProdContent(); });
    $('#btnCalNext').addEventListener('click', () => { p.calMonth++; if (p.calMonth > 11) { p.calMonth = 0; p.calYear++; } renderProdContent(); });
    $('#btnCalToday').addEventListener('click', () => { const n = new Date(); p.calMonth = n.getMonth(); p.calYear = n.getFullYear(); renderProdContent(); });
    area.querySelectorAll('[data-cal-task]').forEach(el => el.addEventListener('click', e => { e.stopPropagation(); openTaskDrawer(el.dataset.calTask); }));
    area.querySelectorAll('[data-cal-date]').forEach(el => el.addEventListener('click', () => openQuickTaskModal({ dueDate: el.dataset.calDate })));
  }

  function renderWatchlist(area) {
    const items = getFilteredWatchlist();
    if (items.length === 0) {
      area.innerHTML = `<div class="empty-state"><div style="font-size:32px; margin-bottom:8px;">📺</div><div>${L('Watchlist vuota.<br/>Premi <b>Win + Alt + E</b> su Chrome per salvare un video o articolo al volo!', 'Watchlist is empty.<br/>Press <b>Win + Alt + E</b> in your browser to quick-save any video or article!')}</div></div>`;
      return;
    }
    const getSrc = (url, cat) => /youtube\.com|youtu\.be/i.test(url) ? '▶️ YouTube' : (/github\.com/i.test(url) ? '🐙 GitHub' : (/developer\.mozilla\.org/i.test(url) ? '📘 MDN' : (url ? '🌐 Web' : `🔍 ${cat}`)));

    area.innerHTML = `
      <div class="watch-grid">
        ${items.map(w => `
          <div class="watch-card ${w.done ? 'done' : ''}">
            <div class="watch-top">
              <div class="check-circle ${w.done ? 'checked' : ''}" data-toggle-watch="${w.id}">${w.done ? '✓' : ''}</div>
              <div style="flex:1; min-width:0;">
                <div class="watch-title">${esc(w.title)}</div>
                ${w.url ? `<div class="watch-url" title="${esc(w.url)}">${esc(w.url)}</div>` : ''}
              </div>
            </div>
            <div class="task-meta">
              <span class="pill pill-accent">${esc(getSrc(w.url, w.category))}</span>
              <span class="pill">${esc(w.category)}</span>
              <span class="pill pill-${w.priority}">${priLabel(w.priority)}</span>
              ${w.dueDate ? `<span class="pill">📅 ${formatDateHuman(w.dueDate)}</span>` : ''}
            </div>
            ${w.notes ? `<div style="font-size:12px; color:var(--text-2);">${esc(w.notes)}</div>` : ''}
            <div class="watch-footer">
              <div style="display:flex; gap:5px; flex-wrap:wrap;">
                ${/^https?:\/\//i.test(w.url || '')
                  ? `<button class="btn btn-primary btn-sm" data-w-open="${esc(w.url)}">▶️ ${L('Apri', 'Open')}</button>`
                  : `<button class="btn btn-sm" data-w-search="google" data-w-q="${esc(w.title)}">Google</button>
                     <button class="btn btn-sm" data-w-search="yt" data-w-q="${esc(w.title)}">YouTube</button>
                     <button class="btn btn-sm" data-w-search="mdn" data-w-q="${esc(w.title)}">MDN</button>`
                }
                <button class="btn btn-sm" data-w-totask="${w.id}">➡️ Task</button>
              </div>
              <div style="display:flex; gap:3px;">
                <button class="btn btn-ghost btn-icon" data-w-edit="${w.id}" title="${L('Modifica', 'Edit')}">✏️</button>
                <button class="btn btn-ghost btn-icon" data-w-del="${w.id}" title="${L('Elimina', 'Delete')}">🗑️</button>
              </div>
            </div>
          </div>
        `).join('')}
      </div>
    `;

    area.querySelectorAll('[data-toggle-watch]').forEach(el => el.addEventListener('click', async () => {
      const w = appState.prod.data.watchlist.find(x => x.id === el.dataset.toggleWatch);
      if (!w) return;
      const res = await api(`/api/watchlist/${w.id}`, { method: 'PUT', body: { done: !w.done } });
      if (res.ok) { appState.prod.data = res.data; renderProdAll(); updateTopTabBadges(); }
    }));
    area.querySelectorAll('[data-w-open]').forEach(b => b.addEventListener('click', () => api('/api/open', { method: 'POST', body: { url: b.dataset.wOpen } })));
    area.querySelectorAll('[data-w-search]').forEach(b => b.addEventListener('click', () => {
      const q = encodeURIComponent(b.dataset.wQ);
      const u = b.dataset.wSearch === 'yt' ? `https://www.youtube.com/results?search_query=${q}` : (b.dataset.wSearch === 'mdn' ? `https://developer.mozilla.org/it/search?q=${q}` : `https://www.google.com/search?q=${q}`);
      api('/api/open', { method: 'POST', body: { url: u } });
    }));
    area.querySelectorAll('[data-w-totask]').forEach(b => b.addEventListener('click', async () => {
      const w = appState.prod.data.watchlist.find(x => x.id === b.dataset.wTotask);
      if (!w) return;
      const studioList = appState.prod.data.lists.find(l => l.name.toLowerCase().includes('studio')) || appState.prod.data.lists[0];
      const res = await api('/api/tasks', {
        method: 'POST',
        body: { title: w.title, url: w.url, notes: w.notes, priority: w.priority, dueDate: w.dueDate || todayISO(), listId: studioList.id, tags: [w.category.toLowerCase()] }
      });
      if (res.ok) { appState.prod.data = res.data; renderProdSidebar(); updateTopTabBadges(); toast(L(`✅ Convertito in Task in "${studioList.name}"!`, `✅ Converted to Task in "${studioList.name}"!`)); }
    }));
    area.querySelectorAll('[data-w-edit]').forEach(b => b.addEventListener('click', () => {
      const w = appState.prod.data.watchlist.find(x => x.id === b.dataset.wEdit);
      if (w) openWatchModal(w);
    }));
    area.querySelectorAll('[data-w-del]').forEach(b => b.addEventListener('click', async () => {
      const res = await api(`/api/watchlist/${b.dataset.wDel}`, { method: 'DELETE' });
      if (res.ok) { appState.prod.data = res.data; renderProdAll(); updateTopTabBadges(); toast(L('🗑️ Voce rimossa', '🗑️ Item removed')); }
    }));
  }

  function renderProdStats(area) {
    const p = appState.prod.data;
    const today = todayISO();
    const total = p.tasks.length;
    const done = p.tasks.filter(t => t.status === 'done').length;
    const doing = p.tasks.filter(t => t.status === 'doing').length;
    const overdue = p.tasks.filter(t => t.status !== 'done' && t.dueDate && t.dueDate < today).length;
    const watchDone = p.watchlist.filter(w => w.done).length;
    const pct = total ? Math.round((done / total) * 100) : 0;

    area.innerHTML = `
      <div class="stats-grid">
        <div class="stat-card"><div class="stat-lbl">${L('Task Completati', 'Completed Tasks')}</div><div class="stat-num" style="color:var(--green)">${done} <span style="font-size:14px; color:var(--muted)">/ ${total} (${pct}%)</span></div></div>
        <div class="stat-card"><div class="stat-lbl">${L('In Corso', 'In Progress')}</div><div class="stat-num" style="color:var(--accent)">${doing}</div></div>
        <div class="stat-card"><div class="stat-lbl">${L('Scaduti', 'Overdue')}</div><div class="stat-num" style="color:var(--red)">${overdue}</div></div>
        <div class="stat-card"><div class="stat-lbl">${L('Watchlist Completati', 'Watchlist Completed')}</div><div class="stat-num" style="color:var(--purple)">${watchDone} / ${p.watchlist.length}</div></div>
      </div>
      <div class="chart-card">
        <div style="font-weight:600; margin-bottom:12px;">${L('Avanzamento per Lista', 'Progress by List')}</div>
        ${p.lists.map(l => {
          const lt = p.tasks.filter(t => t.listId === l.id);
          const ld = lt.filter(t => t.status === 'done').length;
          const lp = lt.length ? Math.round((ld / lt.length) * 100) : 0;
          return `
            <div style="margin-bottom:12px;">
              <div style="display:flex; justify-content:space-between; font-size:12.5px; margin-bottom:4px;">
                <span>${esc(l.icon)} ${esc(l.name)}</span>
                <span style="color:var(--muted)">${ld}/${lt.length} (${lp}%)</span>
              </div>
              <div class="progress-track" style="max-width:none; height:8px;">
                <div class="progress-fill" style="width:${lp}%; background:${esc(l.color)}"></div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderProdAll() {
    renderProdSidebar();
    renderProdHeaderAndQuickBar();
    renderProdProgress();
    renderProdContent();
  }

  // --- Task Drawer ---
  function openTaskDrawer(taskId) {
    const p = appState.prod;
    const t = p.data.tasks.find(x => x.id === taskId);
    if (!t) return;
    p.editingTaskId = taskId;
    p.drawerSubtasks = JSON.parse(JSON.stringify(t.subtasks || []));

    $('#dTitle').value = t.title;
    $('#dList').innerHTML = p.data.lists.map(l => `<option value="${l.id}">${esc(l.icon)} ${esc(l.name)}</option>`).join('');
    $('#dList').value = t.listId;
    $('#dStatus').value = t.status || 'todo';
    $('#dPriority').value = t.priority || 'medium';
    $('#dRecurrence').value = t.recurrence || 'none';
    $('#dDueDate').value = t.dueDate || '';
    $('#dTags').value = (t.tags || []).join(', ');
    $('#dUrl').value = t.url || '';
    $('#dNotes').value = t.notes || '';
    renderDrawerSubtasks();
    $('#taskDrawerBackdrop').classList.add('open');
  }

  function closeTaskDrawer() {
    appState.prod.editingTaskId = null;
    $('#taskDrawerBackdrop').classList.remove('open');
    renderProdContent();
  }

  function renderDrawerSubtasks() {
    const box = $('#dSubtasksList');
    const subs = appState.prod.drawerSubtasks;
    if (subs.length === 0) {
      box.innerHTML = `<div style="font-size:12px; color:var(--muted); padding:4px 0;">${L('Nessuna sotto-attività', 'No subtasks yet')}</div>`;
      return;
    }
    box.innerHTML = subs.map((st, idx) => `
      <div class="subtask-row ${st.done ? 'done' : ''}">
        <input type="checkbox" ${st.done ? 'checked' : ''} data-st-chk="${idx}" />
        <span style="flex:1; font-size:13px;">${esc(st.text)}</span>
        <button class="btn btn-ghost btn-sm" style="padding:1px 6px;" data-st-del="${idx}">✕</button>
      </div>
    `).join('');
    box.querySelectorAll('[data-st-chk]').forEach(c => c.addEventListener('change', () => { subs[Number(c.dataset.stChk)].done = c.checked; renderDrawerSubtasks(); }));
    box.querySelectorAll('[data-st-del]').forEach(b => b.addEventListener('click', () => { subs.splice(Number(b.dataset.stDel), 1); renderDrawerSubtasks(); }));
  }

  $('#btnAddSubtask').addEventListener('click', () => {
    const v = $('#dNewSubtask').value.trim();
    if (!v) return;
    appState.prod.drawerSubtasks.push({ id: String(Date.now()), text: v, done: false });
    $('#dNewSubtask').value = '';
    renderDrawerSubtasks();
  });
  $('#dNewSubtask').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#btnAddSubtask').click(); } });
  $$('[data-qdate]').forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.qdate;
    $('#dDueDate').value = k === 'today' ? todayISO() : (k === 'tomorrow' ? offsetISO(1) : (k === 'week' ? offsetISO(7) : ''));
  }));
  $('#btnOpenTaskUrl').addEventListener('click', () => { const u = $('#dUrl').value.trim(); if (u) api('/api/open', { method: 'POST', body: { url: u } }); });
  $('#btnFocusThisTask').addEventListener('click', () => {
    const tid = appState.prod.editingTaskId;
    closeTaskDrawer();
    if (tid) startFocusOnTask(tid);
  });
  $('#btnSaveDrawer').addEventListener('click', async () => {
    const tid = appState.prod.editingTaskId;
    if (!tid) return;
    const title = $('#dTitle').value.trim();
    if (!title) return toast(L('⚠️ Il titolo è obbligatorio', '⚠️ Title is required'));
    const tags = $('#dTags').value.split(',').map(s => s.trim().replace(/^#/, '')).filter(Boolean);
    const res = await api(`/api/tasks/${tid}`, {
      method: 'PUT',
      body: {
        title, listId: $('#dList').value, status: $('#dStatus').value, priority: $('#dPriority').value,
        recurrence: $('#dRecurrence').value, dueDate: $('#dDueDate').value, tags,
        url: $('#dUrl').value.trim(), notes: $('#dNotes').value, subtasks: appState.prod.drawerSubtasks
      }
    });
    if (res.ok) { appState.prod.data = res.data; closeTaskDrawer(); renderProdAll(); updateTopTabBadges(); toast(L('💾 Task salvato!', '💾 Task saved!')); }
  });
  $('#btnDeleteTask').addEventListener('click', async () => {
    const tid = appState.prod.editingTaskId;
    if (!tid) return;
    const res = await api(`/api/tasks/${tid}`, { method: 'DELETE' });
    if (res.ok) { appState.prod.data = res.data; closeTaskDrawer(); renderProdAll(); updateTopTabBadges(); toast(L('🗑️ Task eliminato', '🗑️ Task deleted')); }
  });
  $('#btnCloseDrawer').addEventListener('click', closeTaskDrawer);
  $('#taskDrawerBackdrop').addEventListener('click', e => { if (e.target.id === 'taskDrawerBackdrop') closeTaskDrawer(); });

  // --- List, Watchlist & Quick Task Modals ---
  function openListModal(editId = null) {
    appState.prod.editingListId = editId;
    const l = editId ? getListById(editId) : null;
    $('#listModalTitle').textContent = l ? L('Modifica Lista', 'Edit List') : L('Nuova Lista', 'New List');
    $('#lmName').value = l ? l.name : '';
    $('#lmIcon').value = l ? l.icon : '📋';
    $('#lmColor').value = l ? l.color : '#7c8cff';
    openModal('listModal');
    setTimeout(() => $('#lmName').focus(), 40);
  }
  $('#btnAddList').addEventListener('click', () => openListModal(null));
  $('#btnSaveList').addEventListener('click', async () => {
    const name = $('#lmName').value.trim();
    if (!name) return toast(L('⚠️ Inserisci un nome', '⚠️ Enter a name'));
    const body = { name, icon: $('#lmIcon').value.trim() || '📋', color: $('#lmColor').value };
    const res = appState.prod.editingListId
      ? await api(`/api/lists/${appState.prod.editingListId}`, { method: 'PUT', body })
      : await api('/api/lists', { method: 'POST', body });
    if (res.ok) {
      appState.prod.data = res.data;
      if (!appState.prod.editingListId && res.list) appState.prod.activeNav = `list:${res.list.id}`;
      closeModal('listModal');
      renderProdAll();
      toast(L(`✅ Lista "${name}" salvata!`, `✅ List "${name}" saved!`));
    }
  });

  function openWatchModal(item = null, prefill = null) {
    appState.prod.editingWatchId = item ? item.id : null;
    $('#watchModalTitle').textContent = item ? L('Modifica Voce Watchlist', 'Edit Watchlist Item') : L('📺 Salva Video / Ricerca', '📺 Save Video / Research');
    $('#wmTitle').value = item ? item.title : (prefill?.title || '');
    $('#wmUrl').value = item ? (item.url || '') : (prefill?.url || '');
    $('#wmCategory').value = item ? item.category : (prefill?.category || 'Studio');
    $('#wmPriority').value = item ? item.priority : (prefill?.priority || 'medium');
    $('#wmDue').value = item ? (item.dueDate || '') : '';
    $('#wmNotes').value = item ? (item.notes || '') : '';
    openModal('watchModal');
    setTimeout(() => ($('#wmTitle').value ? $('#btnSaveWatch') : $('#wmTitle')).focus(), 50);
  }
  $('#wmTitle').addEventListener('keydown', e => { if (e.key === 'Enter') $('#btnSaveWatch').click(); });
  $('#wmUrl').addEventListener('keydown', e => { if (e.key === 'Enter') $('#btnSaveWatch').click(); });
  $('#btnSaveWatch').addEventListener('click', async () => {
    const title = $('#wmTitle').value.trim();
    if (!title) return toast(L('⚠️ Inserisci un titolo', '⚠️ Enter a title'));
    const body = { title, url: $('#wmUrl').value.trim(), category: $('#wmCategory').value, priority: $('#wmPriority').value, dueDate: $('#wmDue').value, notes: $('#wmNotes').value };
    const res = appState.prod.editingWatchId
      ? await api(`/api/watchlist/${appState.prod.editingWatchId}`, { method: 'PUT', body })
      : await api('/api/watchlist', { method: 'POST', body });
    if (res.ok) { appState.prod.data = res.data; closeModal('watchModal'); renderProdAll(); updateTopTabBadges(); toast(L('📺 Watchlist salvata!', '📺 Watchlist saved!')); }
  });

  function openQuickTaskModal(prefill = {}) {
    $('#qtList').innerHTML = appState.prod.data.lists.map(l => `<option value="${l.id}">${esc(l.icon)} ${esc(l.name)}</option>`).join('');
    if (appState.prod.activeNav.startsWith('list:')) $('#qtList').value = appState.prod.activeNav.slice(5);
    $('#qtTitle').value = prefill.title || '';
    $('#qtPriority').value = prefill.priority || 'medium';
    $('#qtDue').value = prefill.dueDate || '';
    $('#qtTags').value = prefill.tags || '';
    openModal('quickTaskModal');
    setTimeout(() => $('#qtTitle').focus(), 40);
  }
  $('#btnSaveQuickTask').addEventListener('click', async () => {
    const raw = $('#qtTitle').value;
    if (!raw.trim()) return toast(L('⚠️ Scrivi cosa devi fare', '⚠️ Enter a task title'));
    const parsed = parseQuickText(raw);
    const manualTags = $('#qtTags').value.split(',').map(s => s.trim().replace(/^#/, '')).filter(Boolean);
    const res = await api('/api/tasks', {
      method: 'POST',
      body: { title: parsed.title || raw.trim(), listId: $('#qtList').value, priority: parsed.priority || $('#qtPriority').value, dueDate: parsed.dueDate || $('#qtDue').value, tags: [...new Set([...parsed.tags, ...manualTags])] }
    });
    if (res.ok) { appState.prod.data = res.data; closeModal('quickTaskModal'); renderProdAll(); updateTopTabBadges(); toast(L('✅ Task aggiunto!', '✅ Task added!')); }
  });
  $('#qtTitle').addEventListener('keydown', e => { if (e.key === 'Enter') $('#btnSaveQuickTask').click(); });

  $('#prodSearch').addEventListener('input', e => { appState.prod.search = e.target.value; renderProdContent(); });
  $('#prodSort').addEventListener('change', e => { appState.prod.sortBy = e.target.value; renderProdContent(); });
  $('#chkHideDone').addEventListener('change', e => { appState.prod.hideDone = e.target.checked; renderProdContent(); });
  $$('#layoutSwitch button').forEach(b => b.addEventListener('click', () => { appState.prod.layout = b.dataset.layout; renderProdAll(); }));
  $('#btnCleanDone').addEventListener('click', async () => {
    if (appState.prod.activeNav === 'watchlist') {
      const res = await api('/api/watchlist/clean-done', { method: 'POST' });
      if (res.ok) { appState.prod.data = res.data; renderProdAll(); updateTopTabBadges(); toast(L(`🧹 Rimossi ${res.removed} completati`, `🧹 Removed ${res.removed} completed`)); }
    } else {
      const listId = appState.prod.activeNav.startsWith('list:') ? appState.prod.activeNav.slice(5) : '';
      const res = await api('/api/tasks/clean-done', { method: 'POST', body: { listId } });
      if (res.ok) { appState.prod.data = res.data; renderProdAll(); updateTopTabBadges(); toast(L(`🧹 Rimossi ${res.removed} task completati`, `🧹 Removed ${res.removed} completed tasks`)); }
    }
  });
  $('#btnExportObs').addEventListener('click', async () => {
    const kind = appState.prod.activeNav === 'watchlist' ? 'watchlist' : 'tasks';
    const listId = appState.prod.activeNav.startsWith('list:') ? appState.prod.activeNav.slice(5) : '';
    const res = await api('/api/export/obsidian', { method: 'POST', body: { kind, listId } });
    if (res.ok) toast(L('📥 Esportato in Obsidian (00 - Inbox)!', '📥 Exported to Obsidian (00 - Inbox)!'));
  });

  // ==========================================================================
  // MODULE 2: FOCUS TIMER & TRACKER v3.7 (Wall-Clock + Auto-Break + Sounds + Live Log)
  // ==========================================================================
  const RING_CIRC = 2 * Math.PI * 92; // ~578.05

  // --- Web Audio API Sound Engine (sblocca automaticamente al primo click) ---
  let sharedAudioCtx = null;
  function getAudioCtx() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      if (!sharedAudioCtx) sharedAudioCtx = new Ctx();
      if (sharedAudioCtx.state === 'suspended') sharedAudioCtx.resume().catch(() => {});
      return sharedAudioCtx;
    } catch { return null; }
  }
  ['click', 'keydown'].forEach(ev => document.addEventListener(ev, () => { getAudioCtx(); }, { passive: true }));

  let activeCustomAudio = null;
  let sharedAudioMaster = null;
  function getAudioMaster(ctx) {
    if (sharedAudioMaster && sharedAudioMaster.context === ctx) return sharedAudioMaster;
    try {
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-10, ctx.currentTime);
      comp.knee.setValueAtTime(12, ctx.currentTime);
      comp.ratio.setValueAtTime(6, ctx.currentTime);
      comp.attack.setValueAtTime(0.004, ctx.currentTime);
      comp.release.setValueAtTime(0.15, ctx.currentTime);
      comp.connect(ctx.destination);
      sharedAudioMaster = comp;
      return comp;
    } catch {
      return ctx.destination;
    }
  }

  function resolveSoundEventKey(kind) {
    const map = { resume: 'start_focus', break_start: 'skip', save: 'skip', reset: 'skip' };
    return map[kind] || kind;
  }

  function playFocusSound(kind, forcePlay = false, overrideCfg = null) {
    const sCfg = (appState.settings && appState.settings.sounds) || {};
    const evKey = resolveSoundEventKey(kind);
    const evCfg = overrideCfg || (sCfg.events && sCfg.events[evKey]) || { enabled: true, preset: 'default', customFile: '' };

    if (!forcePlay) {
      if (sCfg.enabled === false || appState.focus.data.soundEnabled === false) return;
      if (evCfg.enabled === false) return;
    }

    const vol = Math.max(0.05, Math.min(2.0, Number(sCfg.volume ?? appState.focus.data.soundVolume) || 0.7));
    const ctx = getAudioCtx();

    // If browser blocked autoplay (window never clicked yet / background SSE), play natively via server!
    if (!ctx || (!forcePlay && ctx.state === 'suspended')) {
      api('/api/sounds/play', { method: 'POST', body: { kind, force: Boolean(forcePlay), overrideCfg: overrideCfg || null } }).catch(() => {});
      return;
    }

    const masterOut = getAudioMaster(ctx);

    // Custom uploaded audio file playback (with full 0%-200% GainNode boost!)
    if (evCfg.preset === 'custom' && evCfg.customFile) {
      try {
        if (activeCustomAudio) { try { activeCustomAudio.pause(); } catch {} }
        const a = new Audio(`/api/sounds/file/${encodeURIComponent(evCfg.customFile)}`);
        a.crossOrigin = 'anonymous';
        activeCustomAudio = a;
        try {
          const src = ctx.createMediaElementSource(a);
          const g = ctx.createGain();
          g.gain.setValueAtTime(vol, ctx.currentTime);
          src.connect(g);
          g.connect(masterOut);
          a.volume = 1.0;
        } catch {
          a.volume = Math.min(1.0, vol);
        }
        a.play().catch(() => {
          api('/api/sounds/play', { method: 'POST', body: { kind, force: Boolean(forcePlay), overrideCfg: evCfg } }).catch(() => {});
        });
        return;
      } catch {}
    }

    const now = ctx.currentTime + 0.012;
    const tone = (freq, startOff, dur, type = 'sine', gainScale = 0.65, freqEnd = null) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + startOff);
      if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, now + startOff + dur);
      const peak = Math.max(0.01, Math.min(1.8, gainScale * vol));
      g.gain.setValueAtTime(0.0001, now + startOff);
      g.gain.linearRampToValueAtTime(peak, now + startOff + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + startOff + dur);
      osc.connect(g);
      g.connect(masterOut);
      osc.start(now + startOff);
      osc.stop(now + startOff + dur + 0.03);
    };

    const preset = evCfg.preset || 'default';
    if (preset === 'bell') {
      tone(880.00, 0.00, 0.55, 'sine', 0.72);
      tone(1760.00, 0.00, 0.35, 'triangle', 0.28);
      tone(1318.51, 0.14, 0.65, 'sine', 0.68);
      return;
    }
    if (preset === 'digital') {
      tone(1046.50, 0.00, 0.11, 'triangle', 0.70);
      tone(1567.98, 0.09, 0.20, 'sine', 0.76);
      return;
    }
    if (preset === 'zen') {
      tone(293.66, 0.00, 0.95, 'sine', 0.78);
      tone(440.00, 0.03, 0.85, 'sine', 0.44);
      tone(587.33, 0.08, 0.70, 'triangle', 0.26);
      return;
    }
    if (preset === 'retro') {
      tone(523.25, 0.00, 0.08, 'square', 0.42);
      tone(659.25, 0.08, 0.08, 'square', 0.42);
      tone(783.99, 0.16, 0.08, 'square', 0.42);
      tone(1046.50, 0.24, 0.22, 'square', 0.48);
      return;
    }

    switch (kind) {
      case 'start_focus':
        tone(523.25, 0.00, 0.22, 'triangle', 0.66);
        tone(783.99, 0.11, 0.34, 'sine', 0.72);
        break;
      case 'resume':
        tone(587.33, 0.00, 0.14, 'sine', 0.58);
        tone(880.00, 0.08, 0.22, 'sine', 0.64);
        break;
      case 'pause':
        tone(659.25, 0.00, 0.16, 'sine', 0.58);
        tone(523.25, 0.10, 0.26, 'sine', 0.54);
        break;
      case 'focus_complete':
        tone(523.25, 0.00, 0.30, 'triangle', 0.70);
        tone(659.25, 0.12, 0.32, 'triangle', 0.70);
        tone(783.99, 0.24, 0.36, 'sine', 0.76);
        tone(1046.50, 0.36, 0.65, 'sine', 0.80);
        tone(392.00, 0.68, 0.70, 'sine', 0.44);
        tone(493.88, 0.76, 0.70, 'sine', 0.44);
        break;
      case 'break_start':
        tone(783.99, 0.00, 0.30, 'sine', 0.56);
        tone(587.33, 0.14, 0.35, 'sine', 0.56);
        tone(493.88, 0.28, 0.50, 'sine', 0.52);
        break;
      case 'break_complete':
        tone(880.00, 0.00, 0.22, 'triangle', 0.72);
        tone(1174.66, 0.14, 0.26, 'sine', 0.74);
        tone(880.00, 0.34, 0.20, 'triangle', 0.68);
        tone(1318.51, 0.48, 0.55, 'sine', 0.78);
        break;
      case 'skip':
        tone(587.33, 0.00, 0.10, 'triangle', 0.58, 880.00);
        tone(987.77, 0.08, 0.16, 'sine', 0.62);
        break;
      case 'save':
      case 'backup':
        tone(783.99, 0.00, 0.16, 'sine', 0.68);
        tone(1046.50, 0.10, 0.32, 'sine', 0.76);
        break;
      case 'update':
        tone(659.25, 0.00, 0.16, 'triangle', 0.66);
        tone(987.77, 0.10, 0.22, 'sine', 0.70);
        tone(1318.51, 0.22, 0.34, 'sine', 0.74);
        break;
      case 'reset':
        tone(392.00, 0.00, 0.12, 'sine', 0.48, 261.63);
        break;
    }
  }

  function showFocusDesktopNotification(title, body, targetApp = 'focus', category = 'general') {
    api('/api/hub/notify', { method: 'POST', body: { title, body, app: targetApp, category } }).catch(() => {});
  }

  function computeLocalFocusClock() {
    const f = appState.focus;
    const t = f.data.activeTimer;
    if (!t) {
      f.elapsedSec = 0;
      f.remainingSec = f.targetSec;
      f.running = false;
      return;
    }
    const nowEst = Date.now() + f.clockOffsetMs;
    const base = Math.max(0, Number(t.accumulatedSec) || 0);
    const liveDelta = (t.running && t.segmentStartedAt) ? Math.max(0, Math.floor((nowEst - t.segmentStartedAt) / 1000)) : 0;
    f.engine = t.engine === 'stopwatch' ? 'stopwatch' : 'countdown';
    f.phase = t.phase === 'break' ? 'break' : 'focus';
    f.modeName = t.modeName || (f.phase === 'break' ? L('Riposo', 'Break') : 'Pomodoro');
    f.targetSec = Math.max(10, Number(t.targetSec) || 1500);
    f.focusPresetSec = Math.max(10, Number(t.focusPresetSec) || 1500);
    f.focusPresetName = t.focusPresetName || 'Pomodoro';
    f.running = Boolean(t.running);
    f.startedAtHHMM = t.startedAtHHMM || '';
    f.elapsedSec = base + liveDelta;
    f.remainingSec = f.engine === 'countdown' ? Math.max(0, f.targetSec - f.elapsedSec) : f.elapsedSec;
  }

  function applyFocusServerData(data, opts = {}) {
    if (!data) return;
    const f = appState.focus;
    if (typeof data.serverNow === 'number') {
      f.clockOffsetMs = data.serverNow - Date.now();
    }
    f.data = data;
    f.syncingFinish = false;

    const t = data.activeTimer;
    if (t) {
      if (t.category && $('#focusCat')) $('#focusCat').value = t.category;
      if (t.taskId !== undefined && $('#focusTaskLink')) {
        const hasOpt = Array.from($('#focusTaskLink').options).some(o => o.value === t.taskId);
        if (hasOpt) $('#focusTaskLink').value = t.taskId;
      }
      if (!opts.preserveNote && t.note !== undefined && document.activeElement !== $('#focusNote')) {
        $('#focusNote').value = t.note || '';
      }
    }

    computeLocalFocusClock();
    renderFocusAll();
    updateTopTabBadges();

    if (opts.sound) playFocusSound(opts.sound);
    if (opts.toast) {
      toast(opts.toast);
      if (opts.sound === 'focus_complete') showFocusDesktopNotification(L('🎉 Focus completato!', '🎉 Focus completed!'), opts.toast, 'focus', 'focusComplete');
      else if (opts.sound === 'break_complete') showFocusDesktopNotification(L('🔔 Riposo terminato!', '🔔 Break finished!'), opts.toast, 'focus', 'breakComplete');
    }
  }

  async function loadFocusData() {
    try {
      const data = await api('/api/focus');
      applyFocusServerData(data, { preserveNote: true });
    } catch {}
  }

  function populateFocusTaskDropdown() {
    const sel = $('#focusTaskLink');
    const prev = sel.value || (appState.focus.data.activeTimer && appState.focus.data.activeTimer.taskId) || '';
    const openTasks = appState.prod.data.tasks.filter(t => t.status !== 'done');
    sel.innerHTML = `<option value="">${L('(Nessun task collegato)', '(No linked task)')}</option>`
      + openTasks.map(t => `<option value="${t.id}">${esc(t.title.slice(0, 48))}</option>`).join('');
    if (prev && openTasks.some(t => t.id === prev)) sel.value = prev;
  }

  function startFocusOnTask(taskId) {
    switchApp('focus');
    populateFocusTaskDropdown();
    $('#focusTaskLink').value = taskId;
    if (!appState.focus.running) toggleFocusStart();
  }

  function updateFocusClockUI() {
    computeLocalFocusClock();
    const f = appState.focus;
    const isBreak = f.phase === 'break';
    const displaySec = f.engine === 'stopwatch' ? f.elapsedSec : f.remainingSec;
    const txt = fmtSec(displaySec);

    $('#focusClock').textContent = txt;
    const dispMode = (n) => { const m = String(n||''); if (isIt()) return m.replace(/^Short Break/i,'Pausa Breve').replace(/^Long Break/i,'Pausa Lunga').replace(/^Gym Rest/i,'Recupero Palestra').replace(/^Stopwatch/i,'Cronometro'); return m.replace(/^Pausa Breve/i,'Short Break').replace(/^Pausa Lunga/i,'Long Break').replace(/^Recupero Palestra/i,'Gym Rest').replace(/^Cronometro/i,'Stopwatch').replace(/^Riposo/i,'Break'); };
    $('#focusModeLbl').textContent = f.engine === 'stopwatch' ? L('Cronometro', 'Stopwatch') : dispMode(f.modeName);
    $('#btnFocusStart').textContent = f.running ? T('focus.pause', '⏸ Pause') : (f.elapsedSec > 0 ? T('focus.resume', '▶ Resume') : T('focus.start', '▶ Start'));
    $('#btnFocusSoundToggle').textContent = f.data.soundEnabled === false ? '🔇' : '🔊';

    // Aggiorna engine switch visuale
    $$('#focusEngineSwitch button').forEach(x => x.classList.toggle('active', x.dataset.fengine === f.engine));
    $('#focusPresets').style.display = f.engine === 'countdown' ? 'flex' : 'none';

    // Card theme + Phase Pill + Cycle Dots
    const card = $('#focusTimerCard');
    card.classList.toggle('phase-break', isBreak);
    card.classList.toggle('phase-focus', !isBreak);
    card.classList.toggle('is-running', f.running);

    const pPill = $('#focusPhasePill');
    if (f.engine === 'stopwatch') {
      pPill.className = 'pill pill-accent';
      pPill.textContent = isIt() ? '⏱ CRONOMETRO' : '⏱ STOPWATCH';
    } else if (isBreak) {
      pPill.className = 'pill pill-break';
      pPill.textContent = isIt() ? '☕ FASE RIPOSO' : '☕ BREAK PHASE';
    } else {
      pPill.className = f.running ? 'pill pill-low' : 'pill pill-accent';
      pPill.textContent = isIt() ? (f.running ? '🍅 FOCUS ATTIVO' : '🍅 FASE FOCUS') : (f.running ? '🍅 FOCUS ACTIVE' : '🍅 FOCUS PHASE');
    }

    const totalCycles = Math.max(2, Number(f.data.cyclesBeforeLongBreak) || 4);
    const doneInSet = (f.data.cycleCount || 0) % totalCycles;
    const completedDisplay = (f.data.cycleCount > 0 && doneInSet === 0 && isBreak) ? totalCycles : doneInSet;
    $('#focusCycleText').textContent = `${isIt() ? 'Ciclo' : 'Cycle'} ${completedDisplay}/${totalCycles}`;
    $('#focusCycleDots').innerHTML = Array.from({ length: totalCycles }, (_, i) => {
      const cls = i < completedDisplay ? 'done' : (i === completedDisplay && !isBreak ? 'current' : '');
      return `<span class="cycle-dot ${cls}"></span>`;
    }).join('');

    // Pulsante Skip contestuale
    const skipBtn = $('#btnFocusSkip');
    if (f.engine === 'stopwatch') {
      skipBtn.style.display = 'none';
    } else {
      skipBtn.style.display = 'inline-flex';
      skipBtn.textContent = isBreak ? T('focus.skipBreak', '⏭️ Skip Break') : T('focus.toBreak', '⏭️ Break');
      skipBtn.title = isBreak
        ? L('Salta il riposo e torna subito al prossimo Focus', 'Skip break and jump straight to next Focus')
        : L('Passa subito alla fase di riposo (se hai già lavorato puoi salvare i minuti)', 'Jump to break phase now (you can save logged minutes)');
    }

    // Ring SVG progress + color
    let ratio = 1;
    if (f.engine === 'countdown') {
      ratio = f.targetSec > 0 ? Math.max(0, f.remainingSec / f.targetSec) : 0;
    } else {
      ratio = (f.elapsedSec % 3600) / 3600;
    }
    const offset = RING_CIRC * (1 - ratio);
    $('#focusRing').style.strokeDashoffset = String(offset);
    if (isBreak) {
      $('#focusRing').style.stroke = f.running ? '#22d3ee' : 'var(--amber)';
    } else {
      $('#focusRing').style.stroke = f.running ? 'var(--green)' : (f.elapsedSec > 0 ? 'var(--amber)' : 'var(--accent)');
    }

    // Live indicator pill in top navbar (visibile in TUTTE le schede!)
    const pill = $('#liveTimerPill');
    const showPill = f.running || f.elapsedSec > 0 || isBreak;
    pill.classList.toggle('visible', showPill);
    pill.classList.toggle('running', f.running && !isBreak);
    pill.classList.toggle('break-mode', isBreak);
    $('#liveTimerText').textContent = `${isBreak ? '☕ ' : '🍅 '}${txt}`;
    document.title = f.running ? `${isBreak ? '☕' : '🍅'} ${txt} • InfaHub-AHK` : 'InfaHub-AHK';

    // Real-time delta live su Oggi + Tab Badge mentre il Focus scorre!
    const liveFocusMin = (!isBreak && f.elapsedSec >= 60) ? Math.floor(f.elapsedSec / 60) : 0;
    const liveDeltaEl = $('#statFocusLiveDelta');
    if (liveDeltaEl) {
      liveDeltaEl.textContent = (!isBreak && f.running)
        ? (liveFocusMin > 0 ? `(+${liveFocusMin}m live)` : L('(in corso...)', '(running...)'))
        : '';
    }

    // Se il countdown è arrivato a 0 lato client, sincronizza subito col server per log & transizione!
    if (f.running && f.engine === 'countdown' && f.remainingSec <= 0 && !f.syncingFinish) {
      f.syncingFinish = true;
      setTimeout(() => loadFocusData(), 350);
    }
  }

  function ensureFocusUiTicker() {
    if (appState.focus.uiTickId) return;
    appState.focus.uiTickId = setInterval(() => {
      const t = appState.focus.data.activeTimer;
      if (t && t.running) {
        updateFocusClockUI();
      }
    }, 500);
  }

  async function toggleFocusStart() {
    getAudioCtx();
    // Native InfaHub-AHK notifications do not require Chrome permission prompts

    const f = appState.focus;
    if (f.running) {
      const res = await api('/api/focus/timer/pause', { method: 'POST' });
      if (res && res.ok) applyFocusServerData(res.data, { sound: 'pause', preserveNote: true });
      return;
    }

    const taskId = $('#focusTaskLink').value;
    const taskObj = appState.prod.data.tasks.find(t => t.id === taskId);
    const res = await api('/api/focus/timer/start', {
      method: 'POST',
      body: {
        engine: f.engine,
        phase: f.phase,
        targetSec: f.targetSec,
        modeName: f.modeName,
        focusPresetSec: f.focusPresetSec,
        focusPresetName: f.focusPresetName,
        category: $('#focusCat').value,
        taskId: taskId || '',
        taskTitle: taskObj ? taskObj.title : '',
        note: $('#focusNote').value.trim()
      }
    });
    if (res && res.ok) {
      applyFocusServerData(res.data, { sound: res.sound || 'start_focus', preserveNote: true });
    }
  }

  async function skipFocusPhase() {
    getAudioCtx();
    const f = appState.focus;
    computeLocalFocusClock();

    let savePartial = false;
    if (f.phase === 'focus' && f.elapsedSec >= 60) {
      const mins = Math.max(1, Math.round(f.elapsedSec / 60));
      savePartial = confirm(L(`Hai già svolto ${mins} minuti di Focus.\nVuoi salvare questa sessione nel log prima di passare al riposo?\n\nOK = Salva e passa al riposo\nAnnulla = Passa al riposo senza salvare`, `You already logged ${mins} minutes of Focus.\nSave this session before starting the break?\n\nOK = Save & start break\nCancel = Start break without saving`));
    }

    const taskId = $('#focusTaskLink').value;
    const taskObj = appState.prod.data.tasks.find(t => t.id === taskId);
    const res = await api('/api/focus/timer/skip', {
      method: 'POST',
      body: {
        savePartial,
        category: $('#focusCat').value,
        taskId: taskId || '',
        taskTitle: taskObj ? taskObj.title : '',
        note: $('#focusNote').value.trim()
      }
    });
    if (res && res.ok) {
      if (savePartial) $('#focusNote').value = '';
      applyFocusServerData(res.data, { sound: res.sound || 'skip', toast: res.toast || L('⏭️ Fase saltata', '⏭️ Phase skipped') });
    }
  }

  async function finishAndSaveFocusNow() {
    getAudioCtx();
    const f = appState.focus;
    computeLocalFocusClock();
    const taskId = $('#focusTaskLink').value;
    const taskObj = appState.prod.data.tasks.find(t => t.id === taskId);
    const res = await api('/api/focus/timer/finish', {
      method: 'POST',
      body: {
        startBreak: false,
        category: $('#focusCat').value,
        taskId: taskId || '',
        taskTitle: taskObj ? taskObj.title : '',
        note: $('#focusNote').value.trim()
      }
    });
    if (res && res.ok) {
      $('#focusNote').value = '';
      applyFocusServerData(res.data, { sound: res.sound || 'save', toast: res.toast });
    } else if (res && res.tooShort) {
      toast(L('ℹ️ Sessione troppo breve (< 10s), non salvata', 'ℹ️ Session too short (< 10s), not saved'));
    }
  }

  async function resetFocusTimer(silent = false) {
    getAudioCtx();
    const res = await api('/api/focus/timer/reset', { method: 'POST' });
    if (res && res.ok) {
      applyFocusServerData(res.data, { sound: silent ? '' : 'reset', preserveNote: true });
    }
  }

  async function selectFocusPreset(targetSec, modeName, phase = 'focus', engine = 'countdown') {
    const taskId = $('#focusTaskLink').value;
    const taskObj = appState.prod.data.tasks.find(t => t.id === taskId);
    const res = await api('/api/focus/timer/select', {
      method: 'POST',
      body: {
        engine,
        phase,
        targetSec,
        modeName,
        category: $('#focusCat').value,
        taskId: taskId || '',
        taskTitle: taskObj ? taskObj.title : '',
        note: $('#focusNote').value.trim()
      }
    });
    if (res && res.ok) applyFocusServerData(res.data, { preserveNote: true });
  }

  function computeStreak(sessions) {
    const dates = new Set(sessions.map(s => s.date));
    let streak = 0;
    let d = 0;
    if (!dates.has(todayISO())) d = -1;
    while (dates.has(offsetISO(d))) {
      streak++;
      d--;
    }
    return streak;
  }

  function renderFocusStatsAndHistory() {
    const f = appState.focus;
    const sessions = f.data.sessions || [];
    const today = todayISO();
    const goal = f.data.dailyGoalMin || 120;

    const todaySess = sessions.filter(s => s.date === today);
    const todayMin = Math.round(todaySess.reduce((a, s) => a + (s.durationSec || 0), 0) / 60);
    const goalPct = Math.min(100, Math.round((todayMin / goal) * 100));

    // Last 7 days bar chart
    const dayNames = isIt() ? ['Dom','Lun','Mar','Mer','Gio','Ven','Sab'] : ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
    const days7 = [];
    let weekMin = 0;
    for (let i = -6; i <= 0; i++) {
      const iso = offsetISO(i);
      const mins = Math.round(sessions.filter(s => s.date === iso).reduce((a, s) => a + (s.durationSec || 0), 0) / 60);
      weekMin += mins;
      const dt = new Date(`${iso}T12:00:00`);
      days7.push({ iso, lbl: dayNames[dt.getDay()], mins, isToday: i === 0 });
    }
    const maxMin = Math.max(goal, ...days7.map(d => d.mins), 30);

    $('#lblDailyGoal').textContent = goal;
    $('#statFocusToday').textContent = `${todayMin}m`;
    $('#focusGoalBar').style.width = `${goalPct}%`;
    $('#statFocusWeek').textContent = weekMin >= 60 ? `${Math.floor(weekMin / 60)}h ${weekMin % 60}m` : `${weekMin}m`;
    $('#statFocusStreak').textContent = `${computeStreak(sessions)} 🔥`;
    $('#statFocusCount').textContent = todaySess.length;

    $('#focusBarChart').innerHTML = days7.map(d => {
      const hPct = Math.max(4, Math.round((d.mins / maxMin) * 100));
      return `
        <div class="bar-col" title="${d.iso}: ${d.mins} min">
          <div class="bar-val">${d.mins > 0 ? `${d.mins}m` : ''}</div>
          <div class="bar-fill ${d.isToday ? 'is-today' : ''}" style="height:${d.mins > 0 ? hPct : 4}%"></div>
          <div class="bar-lbl">${d.lbl}</div>
        </div>
      `;
    }).join('');

    // History list
    const filt = f.histFilter;
    const visible = sessions.filter(s => {
      if (filt === 'today') return s.date === today;
      if (filt !== 'all') return s.category === filt;
      return true;
    }).slice(0, 60);

    const hBox = $('#focusHistoryList');
    if (visible.length === 0) {
      hBox.innerHTML = `<div style="color:var(--muted); font-size:12.5px; text-align:center; padding:18px;">${L('Nessuna sessione registrata ancora. Avvia il timer per iniziare il tracking!', 'No sessions recorded yet. Start the timer to begin tracking!')}</div>`;
      return;
    }
    hBox.innerHTML = visible.map(s => {
      const mins = Math.max(1, Math.round((s.durationSec || 0) / 60));
      const badgeSt = s.status === 'completed' ? `<span class="pill pill-low">${L('✓ Completato', '✓ Completed')}</span>` : '';
      return `
        <div class="session-row">
          <div style="min-width:0;">
            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
              <strong>${mins} min</strong>
              <span class="pill pill-accent">${esc(s.category || 'Focus')}</span>
              <span class="pill">${esc(s.mode || 'Timer')}</span>
              ${badgeSt}
              <span style="font-size:11.5px; color:var(--muted);">${formatDateHuman(s.date)} ${s.startTime ? `(${s.startTime}–${s.endTime})` : ''}</span>
            </div>
            ${s.taskTitle ? `<div style="font-size:12.5px; margin-top:3px;">✅ ${esc(s.taskTitle)}</div>` : ''}
            ${s.note ? `<div style="font-size:12px; color:var(--text-2); margin-top:2px;">📝 ${esc(s.note)}</div>` : ''}
          </div>
          <button class="btn btn-ghost btn-icon" data-del-sess="${s.id}" title="${L('Elimina', 'Delete')}">🗑️</button>
        </div>
      `;
    }).join('');

    hBox.querySelectorAll('[data-del-sess]').forEach(b => b.addEventListener('click', async () => {
      const res = await api(`/api/focus/sessions/${b.dataset.delSess}`, { method: 'DELETE' });
      if (res.ok) applyFocusServerData(res.data, { preserveNote: true });
    }));
  }

  function renderFocusAll() {
    updateFocusClockUI();
    renderFocusStatsAndHistory();
  }

  function openFocusSettingsModal() {
    const d = appState.focus.data;
    $('#fsGoalIn').value = d.dailyGoalMin || 120;
    $('#fsShortBreakIn').value = d.shortBreakMin || 5;
    $('#fsLongBreakIn').value = d.longBreakMin || 15;
    $('#fsCyclesIn').value = d.cyclesBeforeLongBreak || 4;
    $('#fsAutoBreakIn').checked = d.autoStartBreak !== false;
    $('#fsAutoNextFocusIn').checked = Boolean(d.autoStartNextFocus);
    $('#fsSoundEnabledIn').checked = d.soundEnabled !== false;
    const volPct = Math.round((typeof d.soundVolume === 'number' ? d.soundVolume : 0.7) * 100);
    $('#fsSoundVolIn').value = volPct;
    $('#fsVolLbl').innerHTML = volPct > 100 ? `${volPct}%<span class="vol-boost-badge">⚡ Boost</span>` : `${volPct}%`;
    openModal('focusSettingsModal');
  }

  ensureFocusUiTicker();

  $$('#focusEngineSwitch button').forEach(b => b.addEventListener('click', () => {
    const eng = b.dataset.fengine;
    const f = appState.focus;
    selectFocusPreset(f.focusPresetSec || 1500, eng === 'stopwatch' ? L('Cronometro', 'Stopwatch') : (f.focusPresetName || 'Pomodoro'), 'focus', eng);
  }));
  $$('#focusPresets [data-fsec]').forEach(b => b.addEventListener('click', () => {
    selectFocusPreset(Number(b.dataset.fsec), b.dataset.fname, b.dataset.fphase || 'focus', 'countdown');
  }));
  $('#btnFocusCustom').addEventListener('click', () => {
    const val = prompt(L('Inserisci durata Focus in minuti (es. 45):', 'Enter Focus duration in minutes (e.g. 45):'), '45');
    const mins = parseInt(val || '', 10);
    if (mins > 0 && mins <= 360) {
      selectFocusPreset(mins * 60, `Custom ${mins}m`, 'focus', 'countdown');
    }
  });
  $('#btnFocusStart').addEventListener('click', toggleFocusStart);
  $('#btnFocusSkip').addEventListener('click', skipFocusPhase);
  $('#btnFocusFinish').addEventListener('click', finishAndSaveFocusNow);
  $('#btnFocusReset').addEventListener('click', () => resetFocusTimer(false));
  $('#focusHistFilter').addEventListener('change', e => { appState.focus.histFilter = e.target.value; renderFocusStatsAndHistory(); });

  $('#btnFocusSoundToggle').addEventListener('click', async () => {
    const nextEnabled = appState.focus.data.soundEnabled === false;
    const res = await api('/api/focus/settings', { method: 'PUT', body: { soundEnabled: nextEnabled } });
    if (res && res.ok) {
      if (appState.settings.sounds) appState.settings.sounds.enabled = nextEnabled;
      applyFocusServerData(res.data, { preserveNote: true });
      try { renderNotifSoundsPanel(); } catch {}
      if (nextEnabled) playFocusSound('save', true);
      toast(nextEnabled ? L('🔊 Suoni Focus attivati', '🔊 Focus sounds enabled') : L('🔇 Suoni Focus disattivati', '🔇 Focus sounds muted'));
    }
  });
  $('#btnFocusSettings').addEventListener('click', openFocusSettingsModal);
  $('#btnEditGoal').addEventListener('click', openFocusSettingsModal);
  $('#fsSoundVolIn').addEventListener('input', e => {
    const vp = Number(e.target.value) || 70;
    $('#fsVolLbl').innerHTML = vp > 100 ? `${vp}%<span class="vol-boost-badge">⚡ Boost</span>` : `${vp}%`;
    appState.focus.data.soundVolume = vp / 100;
    if (appState.settings.sounds) appState.settings.sounds.volume = vp / 100;
  });
  $$('[data-testsnd]').forEach(b => b.addEventListener('click', () => playFocusSound(b.dataset.testsnd, true)));
  $('#btnSaveFocusSettings').addEventListener('click', async () => {
    const res = await api('/api/focus/settings', {
      method: 'PUT',
      body: {
        dailyGoalMin: Number($('#fsGoalIn').value) || 120,
        shortBreakMin: Number($('#fsShortBreakIn').value) || 5,
        longBreakMin: Number($('#fsLongBreakIn').value) || 15,
        cyclesBeforeLongBreak: Number($('#fsCyclesIn').value) || 4,
        autoStartBreak: $('#fsAutoBreakIn').checked,
        autoStartNextFocus: $('#fsAutoNextFocusIn').checked,
        soundEnabled: $('#fsSoundEnabledIn').checked,
        soundVolume: (Number($('#fsSoundVolIn').value) || 70) / 100
      }
    });
    if (res && res.ok) {
      applyFocusServerData(res.data, { preserveNote: true });
      closeModal('focusSettingsModal');
      toast(L('✅ Impostazioni Focus salvate!', '✅ Focus settings saved!'));
    }
  });
  $('#btnResetFocusCycles').addEventListener('click', async () => {
    const res = await api('/api/focus/settings', { method: 'PUT', body: { resetCycles: true } });
    if (res && res.ok) {
      applyFocusServerData(res.data, { preserveNote: true });
      toast(L('↺ Contatore cicli azzerato', '↺ Cycle counter reset'));
    }
  });
  $('#btnFocusExpJournal').addEventListener('click', async () => {
    const res = await api('/api/focus/export-obsidian', { method: 'POST', body: { mode: 'journal' } });
    if (res.ok) toast(L('📓 Sessioni di oggi salvate nel Daily Journal Obsidian!', '📓 Today\x27s sessions appended to Obsidian Daily Journal!'));
  });
  $('#btnFocusExpInbox').addEventListener('click', async () => {
    const res = await api('/api/focus/export-obsidian', { method: 'POST', body: { mode: 'inbox' } });
    if (res.ok) toast(L('📥 Storico Focus esportato in Obsidian (00 - Inbox)!', '📥 Focus history exported to Obsidian (00 - Inbox)!'));
  });

  // ==========================================================================
  // MODULE 3: MEDIA & STREAMING HUB (Audio & Video Platforms + Media Server)
  // ==========================================================================
  async function loadMediaData() {
    const res = await api('/api/media');
    appState.media.jellyfin = res.jellyfin || appState.media.jellyfin;
    appState.media.playlists = res.playlists || [];
    appState.media.streamingPlatforms = res.streamingPlatforms || [];
    appState.media.jellyfinStatus = res.jellyfinStatus || null;
    renderStreamDock();
    renderJellyfin();
    renderPlaylists();
    updateTopTabBadges();
  }

  function renderStreamDock() {
    const plats = (appState.media.streamingPlatforms || []).filter(p => p.enabled !== false);
    const audio = plats.filter(p => p.kind === 'audio');
    const video = plats.filter(p => p.kind === 'video');
    const box = $('#streamDockGroups');
    if (!box) return;

    const mkChips = (arr) => arr.map(p =>
      `<button class="stream-chip" data-open-plat="${esc(p.id)}" title="${esc(p.url)}"><span>${esc(p.icon || '🎵')}</span><span>${esc(p.name)}</span></button>`
    ).join('');

    box.innerHTML = `
      ${audio.length ? `<div class="stream-group-row"><span class="stream-group-lbl">${esc(T('media.audio', '🎵 Audio'))}</span>${mkChips(audio)}</div>` : ''}
      ${video.length ? `<div class="stream-group-row"><span class="stream-group-lbl">${esc(T('media.video', '🎬 Video'))}</span>${mkChips(video)}</div>` : ''}
      ${!plats.length ? `<span style="font-size:12px; color:var(--muted);">${isIt() ? 'Nessuna piattaforma attiva — clicca 🎛️ Piattaforme' : 'No platforms enabled — click 🎛️ Platforms'}</span>` : ''}
    `;

    box.querySelectorAll('[data-open-plat]').forEach(b => b.addEventListener('click', async () => {
      const p = appState.media.streamingPlatforms.find(x => x.id === b.dataset.openPlat);
      if (!p) return;
      if (p.mode === 'desktop-app' || p.desktopPath) {
        const res = await api('/api/media/launch-app', { method: 'POST', body: { desktopPath: p.desktopPath || '', fallbackUrl: p.url || '', name: p.name } });
        if (res && res.ok) toast(`${p.icon || '🖥️'} ${p.name}`);
        else toast(`⚠️ ${(res && res.error) || L('App non trovata', 'App not found')}`);
      } else if (p.name === 'Spotify' && p.mode === 'app') {
        await api('/api/spotify/open', { method: 'POST' });
        toast(`${p.icon || '▶️'} ${p.name}`);
      } else {
        await api('/api/open', { method: 'POST', body: { url: p.url, mode: p.mode || 'browser', reusePlatform: p.name } });
        toast(`${p.icon || '▶️'} ${p.name}`);
      }
    }));
  }

  function renderPlatformsManager() {
    const list = appState.media.streamingPlatforms || [];
    const box = $('#platformsMgrList');
    box.innerHTML = list.map(p => {
      const subTarget = p.desktopPath || p.url || (p.mode === 'desktop-app' ? L('Auto-rileva app desktop', 'Auto-detect desktop app') : '');
      const modeBadge = (p.mode === 'desktop-app' || p.desktopPath) ? `<span class="pill pill-accent" style="font-size:10px;">🖥️ App</span>` : '';
      return `
      <div class="plat-mgr-row">
        <div style="display:flex; align-items:center; gap:9px; min-width:0;">
          <input type="checkbox" ${p.enabled !== false ? 'checked' : ''} data-pmgr-tog="${esc(p.id)}" />
          <span style="font-size:16px;">${esc(p.icon || '🎵')}</span>
          <div style="min-width:0;">
            <div style="font-weight:600; font-size:13px;">${esc(p.name)} <span class="pill" style="font-size:10px;">${p.kind === 'video' ? '🎬 Video' : '🎵 Audio'}</span> ${modeBadge}</div>
            <div style="font-size:11px; color:var(--muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(subTarget)}</div>
          </div>
        </div>
        <div style="display:flex; gap:5px; flex-shrink:0;">
          <button class="btn btn-ghost btn-sm" data-pmgr-edit="${esc(p.id)}" title="${L('Modifica', 'Edit')}">✏️</button>
          <button class="btn btn-sm" data-pmgr-open="${esc(p.id)}">↗️</button>
          ${!p.builtin ? `<button class="btn btn-ghost btn-sm" data-pmgr-del="${esc(p.id)}">🗑️</button>` : ''}
        </div>
      </div>
    `;
    }).join('');

    box.querySelectorAll('[data-pmgr-tog]').forEach(chk => chk.addEventListener('change', async () => {
      const res = await api(`/api/media/platforms/${encodeURIComponent(chk.dataset.pmgrTog)}`, { method: 'PUT', body: { enabled: chk.checked } });
      if (res.ok) { appState.media.streamingPlatforms = res.streamingPlatforms; renderStreamDock(); }
    }));
    box.querySelectorAll('[data-pmgr-edit]').forEach(b => b.addEventListener('click', () => {
      const p = appState.media.streamingPlatforms.find(x => x.id === b.dataset.pmgrEdit);
      if (!p) return;
      appState.media.editingPlatId = p.id;
      $('#newPlatName').value = p.name || '';
      $('#newPlatKind').value = p.kind === 'video' ? 'video' : 'audio';
      $('#newPlatUrl').value = p.url || '';
      $('#newPlatExe').value = p.desktopPath || '';
      $('#newPlatIcon').value = p.icon || '🎵';
      $('#newPlatMode').value = p.mode === 'app' ? 'desktop-app' : (p.mode || 'browser');
      $('#btnAddCustomPlatform').textContent = L('💾 Salva Piattaforma', '💾 Save Platform');
      $('#btnCancelEditPlat').style.display = 'inline-flex';
      $('#newPlatName').focus();
    }));
    box.querySelectorAll('[data-pmgr-open]').forEach(b => b.addEventListener('click', async () => {
      const p = appState.media.streamingPlatforms.find(x => x.id === b.dataset.pmgrOpen);
      if (!p) return;
      if (p.mode === 'desktop-app' || p.desktopPath) {
        const res = await api('/api/media/launch-app', { method: 'POST', body: { desktopPath: p.desktopPath || '', fallbackUrl: p.url || '', name: p.name } });
        if (!res || !res.ok) toast(`⚠️ ${(res && res.error) || L('App non trovata', 'App not found')}`);
      } else {
        api('/api/open', { method: 'POST', body: { url: p.url, mode: p.mode || 'browser' } });
      }
    }));
    box.querySelectorAll('[data-pmgr-del]').forEach(b => b.addEventListener('click', async () => {
      const res = await api(`/api/media/platforms/${encodeURIComponent(b.dataset.pmgrDel)}`, { method: 'DELETE' });
      if (res.ok) { appState.media.streamingPlatforms = res.streamingPlatforms; renderStreamDock(); renderPlatformsManager(); toast(L('🗑️ Piattaforma rimossa', '🗑️ Platform removed')); }
    }));
  }

  function openPlatformsModal() {
    renderPlatformsManager();
    openModal('platformsModal');
  }

  async function refreshJellyfinStatus() {
    $('#jfActiveRouteText').textContent = isIt() ? 'Verifica LAN e VPN in corso...' : 'Checking LAN & VPN...';
    appState.media.jellyfinStatus = await api('/api/jellyfin/status');
    renderJellyfin();
  }

  function renderJellyfin() {
    const showCard = appState.settings.showMediaServerCard !== false;
    const jfCard = $('#jfHeroCard');
    const heroGrid = $('#mediaHeroGrid');
    if (jfCard) jfCard.style.display = showCard ? 'flex' : 'none';
    if (heroGrid) heroGrid.style.gridTemplateColumns = showCard ? '' : '1fr';
    if (!showCard) return;

    const jfCfg = appState.media.jellyfin || {};
    const srvName = jfCfg.serverName || appState.settings.mediaServerName || 'Jellyfin';
    const titleEl = $('#jfCardTitle');
    if (titleEl) titleEl.textContent = `🎬 ${srvName} — Dual LAN / VPN`;
    const deskBtn = $('#btnOpenJfDesktopApp');
    if (deskBtn) {
      const hasDesk = Boolean((jfCfg.desktopAppName || '').trim() || (jfCfg.desktopAppPath || '').trim());
      deskBtn.style.display = hasDesk ? 'inline-flex' : 'none';
      const derivedDeskName = (jfCfg.desktopAppName || '').trim() || (jfCfg.desktopAppPath ? jfCfg.desktopAppPath.split(/[\\/]/).pop().replace(/\.(exe|lnk)$/i, '') : 'App');
      if (hasDesk) deskBtn.textContent = `🖥️ ${derivedDeskName}`;
    }

    const st = appState.media.jellyfinStatus;
    const mode = (st && st.mode) || appState.media.jellyfin.mode || 'auto';
    $$('#jfModeSwitch button').forEach(b => b.classList.toggle('active', b.dataset.jfmode === mode));
    if (!st) return;

    const lanActive = st.activeMode.startsWith('lan');
    const tsActive = st.activeMode.startsWith('tailscale');
    $('#badgeLan').className = `net-badge ${st.lanOnline ? 'online' : ''} ${lanActive ? 'active-route' : ''}`;
    $('#badgeLan').innerHTML = `<span class="dot ${st.lanOnline ? 'on' : ''}"></span> 🏠 LAN ${st.lanOnline ? `Online (${st.lanMs}ms)` : 'Offline'}`;
    $('#badgeTs').className = `net-badge ${st.tailscaleOnline ? 'online' : ''} ${tsActive ? 'active-route' : ''}`;
    $('#badgeTs').innerHTML = `<span class="dot ${st.tailscaleOnline ? 'on' : ''}"></span> 🌐 VPN ${st.tailscaleOnline ? `Online (${st.tailscaleMs}ms)` : 'Offline'}`;

    const notConfigured = !st.lanUrl && !st.tailscaleUrl;
    const routeLabel = notConfigured
      ? (isIt() ? 'ℹ️ Non configurato — clicca ⚙️ Config (o nascondi questa card in ⚙️ Impostazioni)' : 'ℹ️ Not configured — click ⚙️ Config (or hide this card in ⚙️ Settings)')
      : st.activeMode === 'lan' ? `🏠 LAN (${st.activeUrl})`
      : st.activeMode === 'tailscale' ? `🌐 VPN (${st.activeUrl})`
      : st.activeMode === 'lan_forced' ? `🏠 LAN Forced (${st.activeUrl})`
      : st.activeMode === 'tailscale_forced' ? `🌐 VPN Forced (${st.activeUrl})`
      : (isIt() ? '⚠️ Server non raggiungibile — verifica LAN/VPN o ⚙️ Config' : '⚠️ Server unreachable — check LAN/VPN or ⚙️ Config');
    $('#jfActiveRouteText').textContent = routeLabel;
  }

  async function pollMediaState(action = null, value = 0) {
    try {
      const st = action
        ? await api('/api/media/action', { method: 'POST', body: { action, value } })
        : await api('/api/media/state');
      if (!st || !st.ok) return;

      if (!appState.media.volDragging && typeof st.volume === 'number') {
        $('#volSlider').value = st.volume;
        $('#volPct').textContent = `${st.volume}%`;
      }
      $('#btnMute').textContent = st.muted ? '🔇' : (st.volume < 40 ? '🔉' : '🔊');

      if (st.hasSession && (st.title || st.app)) {
        $('#npTitle').textContent = st.title || L('Media attivo', 'Active media');
        $('#npArtist').textContent = st.artist || L('In riproduzione', 'Now playing');
        const cleanApp = String(st.app || '').replace(/\.exe$/i, '').split('!').pop();
        $('#npAppBadge').textContent = `${st.status === 'Playing' ? '▶' : '⏸'} ${cleanApp || 'Media'}`;
        $('#btnPlayPause').textContent = st.status === 'Playing' ? '⏸' : '▶';
        $('#npPos').textContent = fmtSec(st.positionSec);
        $('#npDur').textContent = fmtSec(st.durationSec);
        const pct = st.durationSec > 0 ? Math.min(100, Math.round((st.positionSec / st.durationSec) * 100)) : 0;
        $('#npFill').style.width = `${pct}%`;
      } else {
        $('#npTitle').textContent = isIt() ? 'Nessun media attivo' : 'No active media';
        $('#npArtist').textContent = isIt() ? 'Avvia una piattaforma qui sopra o una playlist salvata' : 'Launch a streaming platform above or a saved playlist below';
        $('#npAppBadge').textContent = isIt() ? 'In attesa' : 'Idle';
        $('#btnPlayPause').textContent = '▶';
        $('#npPos').textContent = '00:00';
        $('#npDur').textContent = '00:00';
        $('#npFill').style.width = '0%';
      }
    } catch {}
  }

  function renderPlaylists() {
    const m = appState.media;
    // Update dynamic platform filter dropdown
    const platSel = $('#mediaPlatSelect');
    if (platSel) {
      const uniquePlats = [...new Set(m.playlists.map(p => p.platform).filter(Boolean))].sort();
      const prev = m.platDropdown || 'all';
      platSel.innerHTML = `<option value="all">${isIt() ? 'Tutte le piattaforme' : 'All platforms'}</option>`
        + uniquePlats.map(pl => `<option value="${esc(pl)}" ${pl === prev ? 'selected' : ''}>${esc(pl)}</option>`).join('');
    }

    const q = m.search.trim().toLowerCase();
    const list = m.playlists.filter(p => {
      const mType = p.mediaType || (['YouTube', 'Twitch', 'Netflix', 'Prime Video', 'Disney+', 'Crunchyroll', 'Plex'].includes(p.platform) ? 'video' : 'audio');
      if (m.platFilter === 'fav' && !p.favorite) return false;
      if (m.platFilter === 'kind:audio' && mType !== 'audio') return false;
      if (m.platFilter === 'kind:video' && mType !== 'video') return false;
      if (m.platDropdown && m.platDropdown !== 'all' && p.platform !== m.platDropdown) return false;
      if (q) {
        const hay = `${p.name} ${p.platform} ${p.category} ${p.notes || ''} ${p.url}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => {
      if (m.sortBy === 'name') return a.name.localeCompare(b.name);
      if (m.sortBy === 'plays') return (b.plays || 0) - (a.plays || 0);
      if (Boolean(a.favorite) !== Boolean(b.favorite)) return a.favorite ? -1 : 1;
      return (b.plays || 0) - (a.plays || 0) || a.name.localeCompare(b.name);
    });

    const grid = $('#playlistGrid');
    if (list.length === 0) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><div style="font-size:32px; margin-bottom:8px;">🎧</div><div>${isIt() ? 'Nessuna playlist o link trovato.<br/>Premi <b>Win + Alt + Z</b> sul browser per catturare qualsiasi playlist o canale al volo!' : 'No playlists or links found.<br/>Press <b>Win + Alt + Z</b> in your browser to smart-capture any playlist or channel!'}</div></div>`;
      return;
    }

    grid.innerHTML = list.map(p => {
      const cls = String(p.platform || '').toLowerCase().replace(/\s+/g, '');
      const platPill = p.platform === 'Spotify' ? 'pill-low' : (p.platform === 'Jellyfin' || p.platform === 'Twitch' ? 'pill-purple' : (p.platform === 'YouTube' || p.platform === 'Netflix' ? 'pill-high' : 'pill-accent'));
      const iconStr = (p.icon || '🎵').trim();
      const isMulti = Array.from(iconStr).length > 2;
      return `
        <div class="pl-card">
          <div class="pl-top">
            <div class="pl-cover ${cls} ${isMulti ? 'multi-emoji' : ''}">${esc(iconStr)}</div>
            <div class="pl-info">
              <div class="pl-name" title="${esc(p.name)}">${esc(p.name)}</div>
              <div class="pl-sub">
                <span class="pill ${platPill}">${esc(p.platform)}</span>
                <span class="pill">${esc(p.category || 'General')}</span>
              </div>
            </div>
            <button class="fav-btn ${p.favorite ? 'active' : ''}" data-fav="${p.id}" title="${L('Preferito', 'Favorite')}">${p.favorite ? '⭐' : '☆'}</button>
          </div>
          ${p.notes ? `<div class="pl-notes">${esc(p.notes)}</div>` : ''}
          <div class="pl-url" title="${esc(p.url)}">${esc(p.url)}</div>
          <div class="pl-playbar">
            <button class="btn btn-sm btn-play-card" data-launch="${p.id}" data-act="play">▶️ ${isIt() ? 'Riproduci' : 'Play'}</button>
            <button class="btn btn-sm btn-shuffle-card" data-launch="${p.id}" data-act="shuffle">🔀 Shuffle</button>
            <button class="btn btn-sm" data-launch="${p.id}" data-act="open" title="${L('Apri', 'Open')}">↗️</button>
          </div>
          <div class="pl-card-footer">
            <span>▶ ${p.plays || 0} ${isIt() ? 'avvii' : 'plays'}</span>
            <div style="display:flex; gap:4px;">
              <button class="btn btn-ghost btn-sm" style="padding:2px 6px;" data-copy="${esc(p.url)}" title="${L('Copia URL', 'Copy URL')}">📋</button>
              <button class="btn btn-ghost btn-sm" style="padding:2px 6px;" data-edit="${p.id}" title="${L('Modifica', 'Edit')}">✏️</button>
              <button class="btn btn-ghost btn-sm" style="padding:2px 6px;" data-del="${p.id}" title="${L('Elimina', 'Delete')}">🗑️</button>
            </div>
          </div>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('[data-launch]').forEach(b => b.addEventListener('click', async () => {
      const id = b.dataset.launch, action = b.dataset.act;
      const pl = appState.media.playlists.find(x => x.id === id);
      toast(`${action === 'shuffle' ? '🔀' : '▶️'} ${pl ? pl.name : ''}...`);
      const res = await api('/api/playlists/launch', { method: 'POST', body: { id, action } });
      if (res.ok) {
        appState.media.playlists = res.playlists;
        renderPlaylists();
        setTimeout(() => pollMediaState(), 2500);
      }
    }));
    grid.querySelectorAll('[data-fav]').forEach(b => b.addEventListener('click', async () => {
      const pl = appState.media.playlists.find(x => x.id === b.dataset.fav);
      if (!pl) return;
      const res = await api(`/api/playlists/${pl.id}`, { method: 'PUT', body: { favorite: !pl.favorite } });
      if (res.ok) { appState.media.playlists = res.playlists; renderPlaylists(); }
    }));
    grid.querySelectorAll('[data-copy]').forEach(b => b.addEventListener('click', () => {
      navigator.clipboard?.writeText(b.dataset.copy).catch(() => {});
      toast(L('📋 Copiato!', '📋 Copied!'));
    }));
    grid.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => {
      const pl = appState.media.playlists.find(x => x.id === b.dataset.edit);
      if (pl) openPlaylistModal(pl);
    }));
    grid.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', async () => {
      const pl = appState.media.playlists.find(x => x.id === b.dataset.del);
      if (!pl || !confirm(L(`Eliminare "${pl.name}"?`, `Delete "${pl.name}"?`))) return;
      const res = await api(`/api/playlists/${pl.id}`, { method: 'DELETE' });
      if (res.ok) { appState.media.playlists = res.playlists; renderPlaylists(); updateTopTabBadges(); toast(L('🗑️ Eliminata', '🗑️ Deleted')); }
    }));
  }

  async function resolveAndFillMeta(rawUrl, fallbackTitle = '') {
    const u = (rawUrl || '').trim();
    if (!u) return;
    const meta = await api('/api/playlists/resolve-meta', { method: 'POST', body: { url: u, title: fallbackTitle } });
    if (meta && meta.ok) {
      $('#pmUrl').value = meta.url || u;
      if (Array.from($('#pmPlat').options).some(o => o.value === meta.platform)) $('#pmPlat').value = meta.platform;
      $('#pmMode').value = meta.mode || 'browser';
      $('#pmIcon').value = meta.icon || '🎵';
      if (meta.name) $('#pmName').value = meta.name;
    }
  }

  function openPlaylistModal(item = null, prefill = null) {
    appState.media.editingId = item ? item.id : null;
    $('#plModalTitle').textContent = item ? L('✏️ Modifica Playlist / Link', '✏️ Edit Playlist / Link') : L('✨ Nuova Playlist / Link', '✨ New Playlist / Link');
    $('#pmUrl').value = item ? item.url : (prefill?.url || '');
    $('#pmName').value = item ? item.name : (prefill?.name || '');
    $('#pmCat').value = item ? (item.category || 'Coding') : (prefill?.category || 'Music');
    $('#pmPlat').value = item ? item.platform : (prefill?.platform || 'Spotify');
    $('#pmMode').value = item ? (item.mode || 'app') : (prefill?.mode || 'app');
    $('#pmIcon').value = item ? (item.icon || '🎧') : (prefill?.icon || '🎧');
    $('#pmFav').checked = item ? Boolean(item.favorite) : false;
    $('#pmNotes').value = item ? (item.notes || '') : '';
    openModal('playlistModal');
    if (!item && prefill && prefill.url) resolveAndFillMeta(prefill.url, prefill.name || '');
    setTimeout(() => ($('#pmUrl').value ? $('#pmName') : $('#pmUrl')).focus(), 60);
  }

  $('#btnManagePlatforms').addEventListener('click', openPlatformsModal);
  $('#btnManagePlatformsInline').addEventListener('click', openPlatformsModal);
  function resetPlatForm() {
    appState.media.editingPlatId = null;
    $('#newPlatName').value = '';
    $('#newPlatUrl').value = '';
    $('#newPlatExe').value = '';
    $('#newPlatIcon').value = '🎵';
    $('#newPlatMode').value = 'browser';
    $('#btnAddCustomPlatform').textContent = L('＋ Aggiungi Piattaforma', '＋ Add Platform');
    $('#btnCancelEditPlat').style.display = 'none';
  }
  $('#btnCancelEditPlat')?.addEventListener('click', resetPlatForm);
  $('#btnBrowsePlatExe')?.addEventListener('click', async () => {
    const res = await api('/api/media/browse-exe', { method: 'POST' });
    if (res && res.path) {
      $('#newPlatExe').value = res.path;
      $('#newPlatMode').value = 'desktop-app';
      if (!$('#newPlatName').value.trim()) {
        const bn = res.path.split(/[\\/]/).pop().replace(/\.(exe|lnk)$/i, '');
        $('#newPlatName').value = bn;
      }
    }
  });
  $('#btnDetectMediaApps')?.addEventListener('click', async () => {
    const res = await api('/api/media/detect-apps');
    const bar = $('#detectedMediaAppsBar');
    if (!bar) return;
    const apps = (res && res.apps) || [];
    if (!apps.length) {
      bar.style.display = 'none';
      return toast(L('ℹ️ Nessun player rilevato nei percorsi standard — usa 📁 Sfoglia', 'ℹ️ No players found in standard paths — use 📁 Browse'));
    }
    bar.style.display = 'flex';
    bar.innerHTML = `<span style="font-size:11.5px; color:var(--muted); width:100%;">${L('Trovati sul PC (clicca per compilare):', 'Found on PC (click to fill):')}</span>`
      + apps.map((a, idx) => `<button type="button" class="tpl-chip" data-det-app="${idx}">${esc(a.icon)} ${esc(a.name)}</button>`).join('');
    bar.querySelectorAll('[data-det-app]').forEach(btn => btn.addEventListener('click', () => {
      const a = apps[Number(btn.dataset.detApp)];
      if (!a) return;
      $('#newPlatName').value = a.name;
      $('#newPlatKind').value = a.kind || 'audio';
      $('#newPlatIcon').value = a.icon || '🎵';
      $('#newPlatExe').value = a.path;
      $('#newPlatMode').value = 'desktop-app';
      toast(L(`✅ Selezionato ${a.name}! Premi Aggiungi/Salva.`, `✅ Selected ${a.name}! Click Add/Save.`));
    }));
  });
  $('#btnAddCustomPlatform').addEventListener('click', async () => {
    const name = $('#newPlatName').value.trim();
    const url = $('#newPlatUrl').value.trim();
    const desktopPath = ($('#newPlatExe')?.value || '').trim();
    const mode = $('#newPlatMode').value;
    if (!name || (!url && !desktopPath && mode !== 'desktop-app')) {
      return toast(L('⚠️ Inserisci Nome e URL oppure Percorso App (.exe)', '⚠️ Enter Name and URL or App Path (.exe)'));
    }
    const body = { name, kind: $('#newPlatKind').value, url, desktopPath, icon: $('#newPlatIcon').value.trim() || '🎵', mode, enabled: true };
    const editId = appState.media.editingPlatId;
    const res = editId
      ? await api(`/api/media/platforms/${encodeURIComponent(editId)}`, { method: 'PUT', body })
      : await api('/api/media/platforms', { method: 'POST', body });
    if (res.ok) {
      appState.media.streamingPlatforms = res.streamingPlatforms;
      resetPlatForm();
      renderStreamDock();
      renderPlatformsManager();
      toast(editId ? L(`💾 ${name} aggiornata!`, `💾 ${name} updated!`) : L(`✅ ${name} aggiunta!`, `✅ ${name} added!`));
    }
  });

  $('#btnResolveMeta').addEventListener('click', async () => {
    const u = $('#pmUrl').value.trim();
    if (!u) return toast(L('⚠️ Incolla prima un URL', '⚠️ Paste a URL first'));
    await resolveAndFillMeta(u, $('#pmName').value);
    toast(L('✅ Metadati rilevati!', '✅ Metadata resolved!'));
  });
  $('#btnSmartCapture').addEventListener('click', async () => {
    try {
      const clip = (await navigator.clipboard.readText()).trim();
      openPlaylistModal(null, clip ? { url: clip } : null);
    } catch { openPlaylistModal(null); }
  });
  $('#btnAddPlaylist').addEventListener('click', () => openPlaylistModal(null));
  $('#pmName').addEventListener('keydown', e => { if (e.key === 'Enter') $('#btnSavePlaylist').click(); });
  $('#pmUrl').addEventListener('keydown', e => { if (e.key === 'Enter') $('#btnSavePlaylist').click(); });
  $('#btnSavePlaylist').addEventListener('click', async () => {
    const name = $('#pmName').value.trim();
    const url = $('#pmUrl').value.trim();
    if (!name || !url) return toast(L('⚠️ Inserisci Nome e URL', '⚠️ Enter Name and URL'));
    const plat = $('#pmPlat').value;
    const body = {
      name, url, category: $('#pmCat').value.trim() || 'General', platform: plat,
      mediaType: ['YouTube', 'Twitch', 'Netflix', 'Prime Video', 'Disney+', 'Crunchyroll', 'Plex'].includes(plat) ? 'video' : 'audio',
      mode: $('#pmMode').value, icon: $('#pmIcon').value.trim() || '🎵',
      favorite: $('#pmFav').checked, notes: $('#pmNotes').value.trim()
    };
    const res = appState.media.editingId
      ? await api(`/api/playlists/${appState.media.editingId}`, { method: 'PUT', body })
      : await api('/api/playlists', { method: 'POST', body });
    if (res.ok) { appState.media.playlists = res.playlists; closeModal('playlistModal'); renderPlaylists(); updateTopTabBadges(); toast(L('💾 Salvata!', '💾 Saved!')); }
  });

  $('#btnRevealKey').addEventListener('click', () => $('#jfApiKeyIn').classList.toggle('revealed'));
  $('#btnConfigJf').addEventListener('click', () => {
    const jf = appState.media.jellyfin;
    $('#jfServerNameIn').value = jf.serverName || appState.settings.mediaServerName || 'Jellyfin';
    $('#jfLanIn').value = jf.lanUrl || '';
    $('#jfTsIn').value = jf.tailscaleUrl || '';
    $('#jfModeIn').value = jf.mode || 'auto';
    $('#jfOpenModeIn').value = jf.openMode || 'app-window';
    if ($('#jfDeskAppNameIn')) $('#jfDeskAppNameIn').value = jf.desktopAppName || '';
    if ($('#jfDeskAppPathIn')) $('#jfDeskAppPathIn').value = jf.desktopAppPath || '';
    $('#jfMusicLibIn').value = jf.musicLibraryUrl || '';
    $('#jfPlaylistsLibIn').value = jf.playlistsLibraryUrl || '';
    $('#jfApiKeyIn').value = jf.apiKey || '';
    $('#jfApiKeyIn').classList.remove('revealed');
    openModal('jfConfigModal');
  });
  $('#btnSaveJfConfig').addEventListener('click', async () => {
    const res = await api('/api/jellyfin/config', {
      method: 'PUT',
      body: {
        serverName: $('#jfServerNameIn').value.trim() || 'Jellyfin',
        lanUrl: $('#jfLanIn').value.trim(),
        tailscaleUrl: $('#jfTsIn').value.trim(),
        mode: $('#jfModeIn').value,
        openMode: $('#jfOpenModeIn').value,
        desktopAppName: ($('#jfDeskAppNameIn')?.value || '').trim(),
        desktopAppPath: ($('#jfDeskAppPathIn')?.value || '').trim(),
        musicLibraryUrl: $('#jfMusicLibIn').value.trim(),
        playlistsLibraryUrl: $('#jfPlaylistsLibIn').value.trim(),
        apiKey: $('#jfApiKeyIn').value.trim()
      }
    });
    if (res.ok) {
      appState.media.jellyfin = res.jellyfin;
      appState.media.jellyfinStatus = res.jellyfinStatus;
      closeModal('jfConfigModal');
      renderJellyfin();
      toast(L('✅ Configurazione Media Server salvata!', '✅ Media Server configuration saved!'));
    }
  });
  $$('#jfModeSwitch button').forEach(b => b.addEventListener('click', async () => {
    const res = await api('/api/jellyfin/config', { method: 'PUT', body: { mode: b.dataset.jfmode } });
    if (res.ok) { appState.media.jellyfin = res.jellyfin; appState.media.jellyfinStatus = res.jellyfinStatus; renderJellyfin(); }
  }));
  $('#btnOpenJellyfin').addEventListener('click', async () => {
    const res = await api('/api/jellyfin/open', { method: 'POST', body: { target: 'home' } });
    if (!res.ok) toast(`⚠️ ${res.error}`);
  });
  $('#btnBrowseJfApp')?.addEventListener('click', async () => {
    const res = await api('/api/media/browse-exe', { method: 'POST' });
    if (res && res.path) {
      $('#jfDeskAppPathIn').value = res.path;
      if (!$('#jfDeskAppNameIn').value.trim()) {
        $('#jfDeskAppNameIn').value = res.path.split(/[\\/]/).pop().replace(/\.(exe|lnk)$/i, '');
      }
    }
  });
  $('#btnOpenJfDesktopApp')?.addEventListener('click', async () => {
    const jf = appState.media.jellyfin || {};
    const res = await api('/api/media/launch-app', {
      method: 'POST',
      body: { desktopPath: jf.desktopAppPath || '', name: jf.desktopAppName || 'Feishin' }
    });
    if (res && res.ok) toast(`🖥️ ${jf.desktopAppName || 'App'}`);
    else toast(`⚠️ ${(res && res.error) || L('App non trovata', 'App not found')}`);
  });
  $('#btnOpenJfMusic').addEventListener('click', async () => {
    const res = await api('/api/jellyfin/open', { method: 'POST', body: { target: 'music' } });
    if (!res.ok) toast(`⚠️ ${res.error}`);
  });
  $('#btnOpenJfPlaylists').addEventListener('click', async () => {
    const res = await api('/api/jellyfin/open', { method: 'POST', body: { target: 'playlists' } });
    if (!res.ok) toast(`⚠️ ${res.error}`);
  });
  $('#btnSyncJellyfin').addEventListener('click', async () => {
    const res = await api('/api/jellyfin/sync-playlists', { method: 'POST' });
    if (res.ok) {
      appState.media.playlists = res.playlists;
      renderPlaylists();
      updateTopTabBadges();
      toast(L(`✅ Sync: +${res.added} nuove, ${res.updated} aggiornate`, `✅ Sync: +${res.added} new, ${res.updated} updated`));
    } else {
      toast(`⚠️ ${res.error}`);
      if (res.error && res.error.includes('API Key')) $('#btnConfigJf').click();
    }
  });
  $('#btnToggleTailscale').addEventListener('click', async () => {
    const res = await api('/api/tailscale/toggle', { method: 'POST' });
    toast(res.connected ? L('🟢 Tailscale connesso!', '🟢 Tailscale connected!') : L('🔴 Tailscale disconnesso', '🔴 Tailscale disconnected'));
    setTimeout(refreshJellyfinStatus, 1400);
  });
  $('#btnPingJf').addEventListener('click', refreshJellyfinStatus);

  $('#btnPrev').addEventListener('click', () => pollMediaState('prev'));
  $('#btnPlayPause').addEventListener('click', () => pollMediaState('play_pause'));
  $('#btnNext').addEventListener('click', () => pollMediaState('next'));
  $('#btnSeekBack').addEventListener('click', () => pollMediaState('seek', -10));
  $('#btnSeekFwd').addEventListener('click', () => pollMediaState('seek', 10));
  $('#btnMute').addEventListener('click', () => pollMediaState('vol_mute'));

  const slider = $('#volSlider');
  slider.addEventListener('mousedown', () => { appState.media.volDragging = true; });
  slider.addEventListener('input', () => { $('#volPct').textContent = `${slider.value}%`; });
  slider.addEventListener('change', async () => { appState.media.volDragging = false; await pollMediaState('vol_set', Number(slider.value)); });

  $$('#platFilter button').forEach(b => b.addEventListener('click', () => {
    appState.media.platFilter = b.dataset.plat;
    $$('#platFilter button').forEach(x => x.classList.toggle('active', x === b));
    renderPlaylists();
  }));
  $('#mediaPlatSelect').addEventListener('change', e => { appState.media.platDropdown = e.target.value; renderPlaylists(); });
  $('#mediaSearch').addEventListener('input', e => { appState.media.search = e.target.value; renderPlaylists(); });
  $('#mediaSort').addEventListener('change', e => { appState.media.sortBy = e.target.value; renderPlaylists(); });

  // Global modal close
  $$('[data-close]').forEach(b => b.addEventListener('click', () => closeModal(b.dataset.close)));
  $$('.modal-backdrop').forEach(mb => mb.addEventListener('click', e => { if (e.target === mb) mb.classList.remove('open'); }));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      $$('.modal-backdrop.open').forEach(m => m.classList.remove('open'));
      closeTaskDrawer();
    }
  });

  // ==========================================================================
  // MODULE 4: MULTI-DEVICE & SERVICES MONITOR (+ BACKUP HELPERS FOR SETTINGS)
  // ==========================================================================
  const DEVICE_ICONS = [
    { id: 'phone-pill',   label: 'Phone Pill', svg: `<svg viewBox="0 0 46 68" width="34" height="50"><rect x="3" y="2" width="40" height="64" rx="9" fill="#0d111d" stroke="#8b9aff" stroke-width="2.2"/><rect x="6" y="5" width="34" height="58" rx="6" fill="#151d33"/><rect x="26" y="8" width="11" height="4.2" rx="2.1" fill="#05070d"/><circle cx="29" cy="10.1" r="1.1" fill="#38bdf8"/><circle cx="34.5" cy="10.1" r="1.1" fill="#818cf8"/><rect x="10" y="22" width="26" height="3.5" rx="1.7" fill="#7c8cff"/><rect x="10" y="29" width="18" height="3" rx="1.5" fill="#34d399"/><rect x="10" y="36" width="22" height="3" rx="1.5" fill="#c084fc"/></svg>` },
    { id: 'phone-modern', label: 'Smartphone', svg: `<svg viewBox="0 0 46 68" width="34" height="50"><rect x="3" y="2" width="40" height="64" rx="9" fill="#0d111d" stroke="#34d399" stroke-width="2.2"/><rect x="6" y="5" width="34" height="58" rx="6" fill="#132229"/><circle cx="23" cy="9.5" r="2.1" fill="#05070d"/><rect x="11" y="22" width="24" height="14" rx="4" fill="rgba(52,211,153,0.22)" stroke="#34d399" stroke-width="1.2"/><rect x="16" y="58" width="14" height="2" rx="1" fill="rgba(255,255,255,0.35)"/></svg>` },
    { id: 'tablet',       label: 'Tablet',     svg: `<svg viewBox="0 0 56 44" width="40" height="32"><rect x="2" y="2" width="52" height="40" rx="6" fill="#0d111d" stroke="#a855f7" stroke-width="2.2"/><rect x="5" y="5" width="46" height="34" rx="3.5" fill="#171c30"/><rect x="10" y="11" width="18" height="10" rx="2" fill="#7c8cff" opacity="0.6"/><rect x="32" y="11" width="14" height="22" rx="2" fill="#c084fc" opacity="0.45"/></svg>` },
    { id: 'server-rack',  label: 'Server',     svg: `<svg viewBox="0 0 54 54" width="38" height="38"><rect x="4" y="6" width="46" height="12" rx="3" fill="#151c2f" stroke="#7c8cff" stroke-width="1.8"/><circle cx="11" cy="12" r="2" fill="#34d399"/><rect x="18" y="10.5" width="24" height="3" rx="1.5" fill="#475569"/><rect x="4" y="21" width="46" height="12" rx="3" fill="#151c2f" stroke="#7c8cff" stroke-width="1.8"/><circle cx="11" cy="27" r="2" fill="#38bdf8"/><rect x="18" y="25.5" width="24" height="3" rx="1.5" fill="#475569"/><rect x="4" y="36" width="46" height="12" rx="3" fill="#151c2f" stroke="#7c8cff" stroke-width="1.8"/><circle cx="11" cy="42" r="2" fill="#c084fc"/><rect x="18" y="40.5" width="24" height="3" rx="1.5" fill="#475569"/></svg>` },
    { id: 'raspberry-pi', label: 'SBC / Pi',   svg: `<svg viewBox="0 0 54 44" width="38" height="32"><rect x="4" y="6" width="46" height="32" rx="4" fill="#142923" stroke="#34d399" stroke-width="2"/><rect x="18" y="14" width="16" height="16" rx="2" fill="#0d111d" stroke="#8b9aff" stroke-width="1.5"/><rect x="8" y="10" width="6" height="10" rx="1" fill="#94a3b8"/><rect x="8" y="24" width="6" height="10" rx="1" fill="#94a3b8"/><circle cx="42" cy="13" r="2" fill="#f87171"/><circle cx="42" cy="20" r="2" fill="#34d399"/></svg>` },
    { id: 'nas',          label: 'NAS',        svg: `<svg viewBox="0 0 54 50" width="38" height="36"><rect x="4" y="4" width="46" height="42" rx="6" fill="#141a2b" stroke="#38bdf8" stroke-width="2"/><rect x="9" y="10" width="9" height="30" rx="2" fill="#1e293b" stroke="#475569"/><rect x="22" y="10" width="9" height="30" rx="2" fill="#1e293b" stroke="#475569"/><rect x="35" y="10" width="9" height="30" rx="2" fill="#1e293b" stroke="#475569"/><circle cx="13.5" cy="14" r="1.5" fill="#34d399"/><circle cx="26.5" cy="14" r="1.5" fill="#34d399"/><circle cx="39.5" cy="14" r="1.5" fill="#38bdf8"/></svg>` },
    { id: 'desktop',      label: 'Desktop PC', svg: `<svg viewBox="0 0 56 48" width="38" height="34"><rect x="4" y="4" width="48" height="30" rx="4" fill="#121828" stroke="#7c8cff" stroke-width="2"/><rect x="22" y="34" width="12" height="6" fill="#475569"/><rect x="14" y="40" width="28" height="3.5" rx="1.7" fill="#64748b"/><path d="M12 24 L20 17 L28 22 L42 12" fill="none" stroke="#34d399" stroke-width="2.2" stroke-linecap="round"/></svg>` },
    { id: 'laptop',       label: 'Laptop',     svg: `<svg viewBox="0 0 58 42" width="40" height="30"><rect x="8" y="4" width="42" height="26" rx="3.5" fill="#121828" stroke="#c084fc" stroke-width="2"/><path d="M2 34 L56 34 L52 38 L6 38 Z" fill="#64748b"/><rect x="14" y="11" width="16" height="3" rx="1.5" fill="#7c8cff"/><rect x="14" y="17" width="24" height="3" rx="1.5" fill="#34d399" opacity="0.8"/></svg>` },
    { id: 'router',       label: 'Router',     svg: `<svg viewBox="0 0 56 46" width="38" height="32"><line x1="14" y1="22" x2="10" y2="6" stroke="#94a3b8" stroke-width="2.4" stroke-linecap="round"/><line x1="42" y1="22" x2="46" y2="6" stroke="#94a3b8" stroke-width="2.4" stroke-linecap="round"/><rect x="4" y="22" width="48" height="18" rx="4" fill="#141b2d" stroke="#fbbf24" stroke-width="2"/><circle cx="13" cy="31" r="2.2" fill="#34d399"/><circle cx="21" cy="31" r="2.2" fill="#38bdf8"/><circle cx="29" cy="31" r="2.2" fill="#fbbf24"/></svg>` },
    { id: 'docker-box',   label: 'Container',  svg: `<svg viewBox="0 0 54 48" width="38" height="34"><rect x="6" y="8" width="42" height="32" rx="6" fill="#0f1d33" stroke="#38bdf8" stroke-width="2"/><rect x="12" y="14" width="8" height="8" rx="1.5" fill="#38bdf8"/><rect x="23" y="14" width="8" height="8" rx="1.5" fill="#7c8cff"/><rect x="34" y="14" width="8" height="8" rx="1.5" fill="#38bdf8"/><rect x="12" y="25" width="8" height="8" rx="1.5" fill="#7c8cff"/><rect x="23" y="25" width="8" height="8" rx="1.5" fill="#34d399"/><rect x="34" y="25" width="8" height="8" rx="1.5" fill="#c084fc"/></svg>` }
  ];

  function renderDeviceIconHtml(dev) {
    if (dev.customImage && /^(https?:\/\/|data:image\/)/i.test(dev.customImage)) {
      return `<img src="${esc(dev.customImage)}" alt="${esc(dev.name)}" />`;
    }
    const found = DEVICE_ICONS.find(x => x.id === dev.icon) || DEVICE_ICONS[3];
    return found.svg;
  }

  function devTypeBadge(t) {
    const map = { android: '📱 Android', linux: '🐧 Linux / Server', windows: '💻 Windows', router: '📡 Router', custom: '🔧 Device' };
    return map[t] || '🔧 Device';
  }

  function fmtBytes(b) {
    const n = Number(b) || 0;
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  }

  async function loadDevPorts() {
    const res = await api('/api/dev/ports');
    if (res && res.ok) {
      appState.dev.ports = res.ports || [];
      renderDevPorts();
      updateTopTabBadges();
    }
  }

  function renderDevPorts() {
    const onlyDev = appState.dev.devPortsOnly;
    const rows = appState.dev.ports.filter(p => !p.isSelf && (!onlyDev || p.isDev));
    const box = $('#devPortsList');
    if (rows.length === 0) {
      box.innerHTML = `<div style="color:var(--muted); font-size:12.5px; text-align:center; padding:22px;">${isIt() ? 'Nessuna porta attiva al momento.' : 'No listening ports right now.'}</div>`;
      return;
    }
    box.innerHTML = rows.map(p => `
      <div class="port-row">
        <div class="port-badge">:${p.port}</div>
        <div style="min-width:0;">
          <div style="font-weight:600; font-size:13px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(p.process)}</div>
          <div style="font-size:11px; color:var(--muted); font-family:Consolas,monospace;">${esc(p.address)}</div>
        </div>
        <div style="font-size:11.5px; color:var(--text-2); font-family:Consolas,monospace;">PID ${p.pid}</div>
        <div style="display:flex; gap:5px;">
          <button class="btn btn-sm" data-open-port="${p.port}" title="Open http://localhost:${p.port}">🌐</button>
          <button class="btn btn-danger btn-sm" data-kill-pid="${p.pid}" data-kill-name="${esc(p.process)}:${p.port}" title="Kill process">💀</button>
        </div>
      </div>
    `).join('');

    box.querySelectorAll('[data-open-port]').forEach(b => b.addEventListener('click', () => {
      api('/api/open', { method: 'POST', body: { url: `http://localhost:${b.dataset.openPort}` } });
    }));
    box.querySelectorAll('[data-kill-pid]').forEach(b => b.addEventListener('click', async () => {
      const res = await api('/api/dev/kill-pid', { method: 'POST', body: { pid: Number(b.dataset.killPid) } });
      if (res.ok) { toast(L(`💀 Terminato ${b.dataset.killName}`, `💀 Killed ${b.dataset.killName}`)); setTimeout(loadDevPorts, 250); }
      else toast(`⚠️ ${res.error || 'Error'}`);
    }));
  }

  async function loadDevServices() {
    const res = await api('/api/dev/services');
    if (res && res.ok) applyServicesSnapshot(res);
  }

  function applyServicesSnapshot(res) {
    if (Array.isArray(res.devices)) appState.dev.devices = res.devices;
    if (Array.isArray(res.templates)) appState.dev.templates = res.templates;
    if (res.sortOther) appState.dev.sortOther = res.sortOther;
    if (Array.isArray(res.services)) appState.dev.services = res.services;
    $('#selSortOther').value = appState.dev.sortOther || 'manual';
    renderDevDevices();
    renderServiceGroupGrid($('#devOtherServicesGrid'), '', appState.dev.sortOther || 'manual');
  }

  function sortServicesList(arr, sortMode) {
    const copy = [...arr];
    if (sortMode === 'online') copy.sort((a, b) => (b.online ? 1 : 0) - (a.online ? 1 : 0) || (a.order || 0) - (b.order || 0));
    else if (sortMode === 'name') copy.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    else if (sortMode === 'latency') copy.sort((a, b) => ((a.online && typeof a.ms === 'number') ? a.ms : 999999) - ((b.online && typeof b.ms === 'number') ? b.ms : 999999));
    else copy.sort((a, b) => (a.order || 0) - (b.order || 0) || (a.name || '').localeCompare(b.name || ''));
    return copy;
  }

  function renderServiceGroupGrid(gridEl, deviceId, sortMode) {
    if (!gridEl) return;
    const items = sortServicesList(appState.dev.services.filter(s => (s.deviceId || '') === (deviceId || '')), sortMode);
    const isManual = sortMode === 'manual';

    if (items.length === 0) {
      gridEl.innerHTML = `<div style="color:var(--muted); font-size:12px; padding:14px; grid-column:1/-1; text-align:center;">${isIt() ? 'Nessun servizio collegato. Clicca ＋ Servizio per aggiungerne uno.' : 'No services attached yet. Click ＋ Service to add one.'}</div>`;
      return;
    }

    gridEl.innerHTML = items.map((s, idx) => {
      const badge = s.online
        ? (deviceId ? (s.route === 'vpn' ? `🟢 VPN ${s.ms}ms` : `🟢 LAN ${s.ms}ms`) : `🟢 ${s.ms}ms`)
        : '🔴 Off';
      return `
        <div class="svc-card ${s.online ? 'online' : ''}" data-svc-id="${s.id}" data-svc-dev="${esc(deviceId)}" draggable="${isManual ? 'true' : 'false'}">
          <div class="svc-card-top">
            <div style="display:flex; align-items:center; gap:7px; min-width:0;">
              <span>${esc(s.icon || '🌐')}</span>
              <span class="svc-name" title="${esc(s.name)}">${esc(s.name)}</span>
            </div>
            <span class="pill ${s.online ? 'pill-low' : 'pill-high'}">${badge}</span>
          </div>
          <div class="svc-url" title="${esc(s.activeUrl)}">${esc(s.activeUrl)}</div>
          <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; margin-top:auto;">
            <span class="pill">${esc(s.category || 'Service')}</span>
            <div style="display:flex; align-items:center; gap:3px;">
              ${isManual && items.length > 1 ? `
                <span class="svc-move-btns">
                  <button class="btn btn-ghost btn-sm" data-svc-move="${s.id}" data-dir="-1" data-dev="${esc(deviceId)}" ${idx === 0 ? 'disabled' : ''}>◀</button>
                  <button class="btn btn-ghost btn-sm" data-svc-move="${s.id}" data-dir="1" data-dev="${esc(deviceId)}" ${idx === items.length - 1 ? 'disabled' : ''}>▶</button>
                </span>
              ` : ''}
              <button class="btn btn-primary btn-sm" data-svc-open="${esc(s.activeUrl)}" data-svc-mode="${esc(s.openMode || 'browser')}">↗️</button>
              <button class="btn btn-ghost btn-sm" style="padding:2px 6px;" data-svc-edit="${s.id}" title="${L('Modifica', 'Edit')}">✏️</button>
              <button class="btn btn-ghost btn-sm" style="padding:2px 6px;" data-svc-del="${s.id}" title="${L('Elimina', 'Delete')}">🗑️</button>
            </div>
          </div>
        </div>
      `;
    }).join('');

    gridEl.querySelectorAll('[data-svc-open]').forEach(b => b.addEventListener('click', () => {
      api('/api/open', { method: 'POST', body: { url: b.dataset.svcOpen, mode: b.dataset.svcMode } });
    }));
    gridEl.querySelectorAll('[data-svc-edit]').forEach(b => b.addEventListener('click', () => {
      const s = appState.dev.services.find(x => x.id === b.dataset.svcEdit);
      if (s) openServiceModal(s);
    }));
    gridEl.querySelectorAll('[data-svc-del]').forEach(b => b.addEventListener('click', async () => {
      const s = appState.dev.services.find(x => x.id === b.dataset.svcDel);
      if (!s || !confirm(L(`Rimuovere "${s.name}"?`, `Remove "${s.name}"?`))) return;
      const res = await api(`/api/dev/services/${s.id}`, { method: 'DELETE' });
      if (res.ok) { applyServicesSnapshot(res); toast(L('🗑️ Servizio rimosso', '🗑️ Service removed')); }
    }));
    gridEl.querySelectorAll('[data-svc-move]').forEach(b => b.addEventListener('click', async () => {
      const id = b.dataset.svcMove, dir = Number(b.dataset.dir), did = b.dataset.dev || '';
      const ordered = sortServicesList(appState.dev.services.filter(s => (s.deviceId || '') === did), 'manual').map(s => s.id);
      const idx = ordered.indexOf(id), target = idx + dir;
      if (idx < 0 || target < 0 || target >= ordered.length) return;
      [ordered[idx], ordered[target]] = [ordered[target], ordered[idx]];
      const res = await api('/api/dev/services/reorder', { method: 'PUT', body: { deviceId: did, ids: ordered } });
      if (res.ok) applyServicesSnapshot(res);
    }));

    if (isManual) {
      gridEl.querySelectorAll('.svc-card').forEach(card => {
        card.addEventListener('dragstart', () => {
          appState.dev.dragServiceId = card.dataset.svcId;
          appState.dev.dragServiceDeviceId = card.dataset.svcDev || '';
        });
        card.addEventListener('dragover', e => {
          if (appState.dev.dragServiceDeviceId !== (card.dataset.svcDev || '')) return;
          e.preventDefault();
          card.classList.add('drag-over');
        });
        card.addEventListener('dragleave', () => card.classList.remove('drag-over'));
        card.addEventListener('drop', async e => {
          e.preventDefault();
          card.classList.remove('drag-over');
          const dragId = appState.dev.dragServiceId, dropId = card.dataset.svcId, did = card.dataset.svcDev || '';
          if (!dragId || !dropId || dragId === dropId || appState.dev.dragServiceDeviceId !== did) return;
          const ordered = sortServicesList(appState.dev.services.filter(s => (s.deviceId || '') === did), 'manual').map(s => s.id);
          const f = ordered.indexOf(dragId), t = ordered.indexOf(dropId);
          if (f < 0 || t < 0) return;
          ordered.splice(f, 1); ordered.splice(t, 0, dragId);
          appState.dev.dragServiceId = null;
          const res = await api('/api/dev/services/reorder', { method: 'PUT', body: { deviceId: did, ids: ordered } });
          if (res.ok) applyServicesSnapshot(res);
        });
      });
    }
  }

  function buildDeviceActionButtonsHtml(dev) {
    const btns = [];
    if (dev.type === 'android') {
      btns.push(`<button class="btn btn-sm" data-dev-act="scrcpy_off" data-dev-id="${dev.id}" title="scrcpy (screen off)">📱 scrcpy</button>`);
      btns.push(`<button class="btn btn-sm" data-dev-act="shell" data-dev-id="${dev.id}" title="ADB Shell">💻 ADB</button>`);
      if (dev.sshHost) btns.push(`<button class="btn btn-sm" data-dev-act="ssh" data-dev-id="${dev.id}">🔑 SSH</button>`);
    } else if (dev.type === 'linux') {
      btns.push(`<button class="btn btn-sm" data-dev-act="ssh" data-dev-id="${dev.id}">💻 SSH</button>`);
      btns.push(`<button class="btn btn-sm" data-dev-act="docker_ps" data-dev-id="${dev.id}">🐳 Docker</button>`);
      btns.push(`<button class="btn btn-sm" data-dev-act="sys_stats" data-dev-id="${dev.id}">📊 Stats</button>`);
      if (dev.webUrl) btns.push(`<button class="btn btn-sm" data-dev-act="web_ui" data-dev-id="${dev.id}">🌐 Web</button>`);
    } else if (dev.type === 'windows') {
      btns.push(`<button class="btn btn-sm" data-dev-act="rdp" data-dev-id="${dev.id}">🖥️ RDP</button>`);
      btns.push(`<button class="btn btn-sm" data-dev-act="ssh" data-dev-id="${dev.id}">💻 SSH</button>`);
      if (dev.webUrl) btns.push(`<button class="btn btn-sm" data-dev-act="web_ui" data-dev-id="${dev.id}">🌐 Web</button>`);
    } else if (dev.type === 'router') {
      btns.push(`<button class="btn btn-sm" data-dev-act="web_ui" data-dev-id="${dev.id}">🌐 Admin UI</button>`);
      btns.push(`<button class="btn btn-sm" data-dev-act="ssh" data-dev-id="${dev.id}">💻 SSH</button>`);
      btns.push(`<button class="btn btn-sm" data-dev-act="ping_term" data-dev-id="${dev.id}">📡 Ping</button>`);
    } else {
      if (dev.webUrl || dev.lanIp) btns.push(`<button class="btn btn-sm" data-dev-act="web_ui" data-dev-id="${dev.id}">🌐 Web</button>`);
      btns.push(`<button class="btn btn-sm" data-dev-act="ssh" data-dev-id="${dev.id}">💻 SSH</button>`);
      btns.push(`<button class="btn btn-sm" data-dev-act="ping_term" data-dev-id="${dev.id}">📡 Ping</button>`);
    }
    btns.push(`<button class="btn btn-sm" data-dev-power="${dev.id}" title="Power / Reboot / Wake-on-LAN">⏻ Power</button>`);
    return btns.join('');
  }

  function renderDevDevices() {
    const stack = $('#devDevicesStack');
    const devs = appState.dev.devices || [];

    if (devs.length === 0) {
      stack.innerHTML = `
        <div class="empty-devices-card">
          <div style="font-size:34px;">🖥️ 📱 🐧</div>
          <div style="font-size:16px; font-weight:700;">${esc(T('dev.noDevicesTitle', 'Nessun dispositivo configurato'))}</div>
          <div style="font-size:12.5px; color:var(--text-2); max-width:560px;">${esc(T('dev.noDevicesDesc', ''))}</div>
          <div style="display:flex; gap:8px; flex-wrap:wrap; justify-content:center; margin-top:4px;">
            <button class="btn btn-primary btn-sm" data-quick-dev="android">📱 + Android / Phone Server</button>
            <button class="btn btn-sm" data-quick-dev="linux">🐧 + Linux / Raspberry Pi / NAS</button>
            <button class="btn btn-sm" data-quick-dev="windows">💻 + Windows PC</button>
            <button class="btn btn-sm" data-quick-dev="router">📡 + Router / OpenWrt</button>
          </div>
        </div>
      `;
      stack.querySelectorAll('[data-quick-dev]').forEach(b => b.addEventListener('click', () => openDeviceModal(null, b.dataset.quickDev)));
      return;
    }

    stack.innerHTML = devs.map((dev, idx) => {
      const st = dev.status || {};
      const isOnline = Boolean(st.lanOnline || st.vpnOnline);
      const devSvcs = appState.dev.services.filter(s => s.deviceId === dev.id);
      const onSvcs = devSvcs.filter(s => s.online).length;
      const routePill = st.activeRoute === 'lan'
        ? `<span class="pill pill-low">⚡ LAN</span>`
        : (st.activeRoute === 'vpn' ? `<span class="pill pill-accent">⚡ VPN</span>` : `<span class="pill pill-high">🔴 Offline</span>`);

      return `
        <div class="s10-panel" data-dev-panel="${dev.id}">
          <div class="s10-header">
            <div class="s10-identity">
              <div class="device-icon-box" title="${esc(dev.name)}">
                ${renderDeviceIconHtml(dev)}
                <span class="s10-led-dot ${isOnline ? 'online' : 'offline'}"></span>
              </div>
              <div>
                <div class="s10-title-row">
                  <span class="s10-title">${esc(dev.name)}</span>
                  <span class="pill pill-purple">${devTypeBadge(dev.type)}</span>
                  ${dev.subtitle ? `<span class="pill">${esc(dev.subtitle)}</span>` : ''}
                </div>
                <div class="s10-badges">
                  ${dev.lanIp ? `<div class="net-badge ${st.lanOnline ? 'online' : ''} ${st.activeRoute === 'lan' ? 'active-route' : ''}"><span class="dot ${st.lanOnline ? 'on' : ''}"></span> 🏠 ${esc(dev.lanIp)} ${st.lanOnline ? `(${st.lanMs}ms)` : 'Off'}</div>` : ''}
                  ${dev.vpnIp ? `<div class="net-badge ${st.vpnOnline ? 'online' : ''} ${st.activeRoute === 'vpn' ? 'active-route' : ''}"><span class="dot ${st.vpnOnline ? 'on' : ''}"></span> 🌐 ${esc(dev.vpnIp)} ${st.vpnOnline ? `(${st.vpnMs}ms)` : 'Off'}</div>` : ''}
                  ${routePill}
                </div>
              </div>
            </div>

            <div class="s10-toolbar">
              ${(dev.lanIp && dev.vpnIp) ? `
                <div class="segmented">
                  <button data-dev-route="${dev.id}" data-rmode="auto" class="${dev.routeMode === 'auto' ? 'active' : ''}">⚡ Auto</button>
                  <button data-dev-route="${dev.id}" data-rmode="lan" class="${dev.routeMode === 'lan' ? 'active' : ''}">🏠 LAN</button>
                  <button data-dev-route="${dev.id}" data-rmode="vpn" class="${dev.routeMode === 'vpn' ? 'active' : ''}">🌐 VPN</button>
                </div>
              ` : ''}
              ${buildDeviceActionButtonsHtml(dev)}
              ${devs.length > 1 ? `<button class="btn btn-ghost btn-sm" data-dev-move="${dev.id}" data-dir="-1" ${idx === 0 ? 'disabled' : ''}>▲</button><button class="btn btn-ghost btn-sm" data-dev-move="${dev.id}" data-dir="1" ${idx === devs.length - 1 ? 'disabled' : ''}>▼</button>` : ''}
              <button class="btn btn-ghost btn-sm" data-dev-edit="${dev.id}" title="Edit Device">⚙️</button>
            </div>
          </div>

          <div class="s10-subbar">
            <div style="display:flex; align-items:center; gap:8px;">
              <strong style="font-size:13px;">🔗 ${isIt() ? 'Servizi su' : 'Services on'} ${esc(dev.name)}</strong>
              <span class="pill">${onSvcs} / ${devSvcs.length} online</span>
            </div>
            <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
              <select class="select" data-dev-sort="${dev.id}" style="width:146px; padding:4px 8px; font-size:12px;">
                <option value="manual" ${dev.sortMode === 'manual' ? 'selected' : ''}>${L('✋ Manuale', '✋ Manual')}</option>
                <option value="online" ${dev.sortMode === 'online' ? 'selected' : ''}>${L('🟢 Online prima', '🟢 Online first')}</option>
                <option value="name" ${dev.sortMode === 'name' ? 'selected' : ''}>${L('🔤 Nome (A-Z)', '🔤 Name (A-Z)')}</option>
                <option value="latency" ${dev.sortMode === 'latency' ? 'selected' : ''}>${L('⚡ Latenza (ms)', '⚡ Latency (ms)')}</option>
              </select>
              <button class="btn btn-ghost btn-sm" data-dev-ping="1">🔄 Ping</button>
              <button class="btn btn-primary btn-sm" data-dev-addsvc="${dev.id}">＋ ${isIt() ? 'Servizio' : 'Service'}</button>
            </div>
          </div>

          <div class="svc-grid" id="devSvcGrid_${dev.id}"></div>
        </div>
      `;
    }).join('');

    // Render each device's services grid
    for (const dev of devs) {
      renderServiceGroupGrid($(`#devSvcGrid_${dev.id}`), dev.id, dev.sortMode || 'manual');
    }

    // Bind events
    stack.querySelectorAll('[data-dev-route]').forEach(b => b.addEventListener('click', async () => {
      const res = await api(`/api/dev/devices/${encodeURIComponent(b.dataset.devRoute)}`, { method: 'PUT', body: { routeMode: b.dataset.rmode } });
      if (res.ok) applyServicesSnapshot(res);
    }));
    stack.querySelectorAll('[data-dev-sort]').forEach(sel => sel.addEventListener('change', async () => {
      const res = await api(`/api/dev/devices/${encodeURIComponent(sel.dataset.devSort)}`, { method: 'PUT', body: { sortMode: sel.value } });
      if (res.ok) applyServicesSnapshot(res);
    }));
    stack.querySelectorAll('[data-dev-ping]').forEach(b => b.addEventListener('click', () => { toast('🔄 Ping...'); loadDevServices(); }));
    stack.querySelectorAll('[data-dev-addsvc]').forEach(b => b.addEventListener('click', () => openServiceModal(null, b.dataset.devAddsvc)));
    stack.querySelectorAll('[data-dev-edit]').forEach(b => b.addEventListener('click', () => {
      const dev = appState.dev.devices.find(x => x.id === b.dataset.devEdit);
      if (dev) openDeviceModal(dev);
    }));
    stack.querySelectorAll('[data-dev-power]').forEach(b => b.addEventListener('click', () => {
      const dev = appState.dev.devices.find(x => x.id === b.dataset.devPower);
      if (dev) openDevicePowerModal(dev);
    }));
    stack.querySelectorAll('[data-dev-act]').forEach(b => b.addEventListener('click', async () => {
      const id = b.dataset.devId, act = b.dataset.devAct;
      toast(`⚡ ${act}...`);
      const res = await api(`/api/dev/devices/${encodeURIComponent(id)}/action`, { method: 'POST', body: { action: act } });
      toast(res.ok ? `✅ ${res.message}` : `⚠️ ${res.error}`);
    }));
    stack.querySelectorAll('[data-dev-move]').forEach(b => b.addEventListener('click', async () => {
      const id = b.dataset.devMove, dir = Number(b.dataset.dir);
      const ids = appState.dev.devices.map(d => d.id);
      const i = ids.indexOf(id), j = i + dir;
      if (i < 0 || j < 0 || j >= ids.length) return;
      [ids[i], ids[j]] = [ids[j], ids[i]];
      const res = await api('/api/dev/devices/reorder', { method: 'PUT', body: { ids } });
      if (res.ok) applyServicesSnapshot(res);
    }));
  }

  function syncDeviceModalTypeFields() {
    const t = $('#dmType').value;
    $('#dmAndroidRow').style.display = t === 'android' ? 'grid' : 'none';
    $('#dmSshRow').style.display = t === 'android' ? 'none' : 'grid';
  }

  function renderDeviceIconPicker() {
    const box = $('#dmIconPicker');
    box.innerHTML = DEVICE_ICONS.map(ic => `
      <button type="button" class="icon-pick-btn ${appState.dev.selectedIcon === ic.id ? 'active' : ''}" data-pick-icon="${ic.id}">
        <div style="height:36px; display:grid; place-items:center;">${ic.svg}</div>
        <span>${ic.label}</span>
      </button>
    `).join('');
    box.querySelectorAll('[data-pick-icon]').forEach(b => b.addEventListener('click', () => {
      appState.dev.selectedIcon = b.dataset.pickIcon;
      $('#dmCustomImg').value = '';
      renderDeviceIconPicker();
    }));
  }

  function openDeviceModal(dev = null, presetType = 'linux') {
    appState.dev.editingDeviceId = dev ? dev.id : null;
    appState.dev.selectedSeedTpls = [];
    const t = dev ? dev.type : presetType;
    const defIconByType = { android: 'phone-modern', linux: 'server-rack', windows: 'desktop', router: 'router', custom: 'docker-box' };
    appState.dev.selectedIcon = dev ? (dev.icon || 'server-rack') : (defIconByType[t] || 'server-rack');

    $('#devModalTitle').textContent = dev ? `✏️ ${dev.name}` : (isIt() ? '🖥️ Nuovo Dispositivo / Server' : '🖥️ New Device / Server');
    $('#dmName').value = dev ? dev.name : '';
    $('#dmType').value = t;
    $('#dmSub').value = dev ? (dev.subtitle || '') : '';
    $('#dmRoute').value = dev ? (dev.routeMode || 'auto') : 'auto';
    $('#dmCustomImg').value = dev ? (dev.customImage || '') : '';
    $('#dmLanIp').value = dev ? (dev.lanIp || '') : '';
    $('#dmVpnIp').value = dev ? (dev.vpnIp || '') : '';
    $('#dmAdbPort').value = dev ? (dev.adbPort || 5555) : 5555;
    $('#dmSshHost').value = dev ? (dev.sshHost || '') : '';
    $('#dmSshHostAndroid').value = dev ? (dev.sshHost || '') : '';
    $('#dmSshUser').value = dev ? (dev.sshUser || '') : '';
    $('#dmSshPort').value = dev ? (dev.sshPort || 22) : 22;
    $('#dmWebUrl').value = dev ? (dev.webUrl || '') : '';
    $('#dmMac').value = dev ? (dev.macAddress || '') : '';
    $('#btnDeleteDevice').style.display = dev ? 'inline-flex' : 'none';

    syncDeviceModalTypeFields();
    renderDeviceIconPicker();

    // Optional service seed templates on creation
    const seedWrap = $('#dmSeedTemplatesWrap');
    seedWrap.style.display = dev ? 'none' : 'flex';
    if (!dev) {
      const tpls = (appState.dev.templates || []).filter(x => x.category !== 'Local Dev');
      const g = $('#dmSeedTemplatesGrid');
      g.innerHTML = tpls.map(tp => `<button type="button" class="tpl-chip" data-seed-tpl="${tp.id}">${tp.icon} ${esc(tp.name)} <span style="opacity:0.65;">:${tp.port}</span></button>`).join('');
      g.querySelectorAll('[data-seed-tpl]').forEach(b => b.addEventListener('click', () => {
        const id = b.dataset.seedTpl;
        const idx = appState.dev.selectedSeedTpls.indexOf(id);
        if (idx >= 0) { appState.dev.selectedSeedTpls.splice(idx, 1); b.classList.remove('selected'); }
        else { appState.dev.selectedSeedTpls.push(id); b.classList.add('selected'); }
      }));
    }

    openModal('deviceModal');
    setTimeout(() => $('#dmName').focus(), 40);
  }

  function openDevicePowerModal(dev) {
    appState.dev.powerDeviceId = dev.id;
    $('#devPowerTitle').textContent = `⏻ Power — ${dev.name}`;
    const grid = $('#devPowerGrid');
    let actions = [];
    if (dev.type === 'android') {
      $('#devPowerSub').textContent = isIt()
        ? 'Comandi di alimentazione Android via ADB (LAN/VPN). Ogni operazione richiede conferma.'
        : 'Android power commands via ADB (LAN/VPN). Confirmation required.';
      actions = [
        { act: 'reboot',     lbl: '🔄 Reboot',          cls: '' },
        { act: 'shutdown',   lbl: '⏻ Shutdown',         cls: 'btn-danger' },
        { act: 'recovery',   lbl: '🛠️ Recovery',        cls: '' },
        { act: 'download',   lbl: '⬇️ Download Mode',   cls: '' },
        { act: 'bootloader', lbl: '⚡ Bootloader / Fastboot', cls: '', full: true }
      ];
    } else {
      $('#devPowerSub').textContent = isIt()
        ? 'Comandi di alimentazione remoti via SSH o accensione Wake-on-LAN (MAC Address).'
        : 'Remote power commands via SSH or Wake-on-LAN Magic Packet (requires MAC Address).';
      actions = [
        { act: 'reboot',   lbl: '🔄 Reboot (SSH)',   cls: '' },
        { act: 'shutdown', lbl: '⏻ Shutdown (SSH)',  cls: 'btn-danger' },
        { act: 'wol',      lbl: '⚡ Wake-on-LAN (Magic Packet)', cls: 'btn-primary', full: true }
      ];
    }
    grid.innerHTML = actions.map(a => `<button class="btn ${a.cls}" data-dpwr="${a.act}" ${a.full ? 'style="grid-column:1/-1;"' : ''}>${a.lbl}</button>`).join('');
    grid.querySelectorAll('[data-dpwr]').forEach(b => b.addEventListener('click', async () => {
      const act = b.dataset.dpwr;
      if (act !== 'wol' && !confirm(L(`Inviare '${act.toUpperCase()}' a ${dev.name}?`, `Send '${act.toUpperCase()}' to ${dev.name}?`))) return;
      closeModal('devicePowerModal');
      const res = await api(`/api/dev/devices/${encodeURIComponent(dev.id)}/action`, { method: 'POST', body: { action: act } });
      toast(res.ok ? `✅ ${res.message}` : `⚠️ ${res.error}`);
    }));
    openModal('devicePowerModal');
  }

  function openServiceModal(item = null, defaultDeviceId = '') {
    appState.dev.editingServiceId = item ? item.id : null;
    const did = item ? (item.deviceId || '') : (defaultDeviceId || '');
    $('#svcModalTitle').textContent = item ? L('✏️ Modifica Servizio', '✏️ Edit Service') : L('🌐 Nuovo Servizio da Monitorare', '🌐 New Monitored Service');

    const sel = $('#smDeviceId');
    sel.innerHTML = `<option value="">🌐 ${isIt() ? 'Standalone / Local Dev' : 'Standalone / Local Dev'}</option>`
      + (appState.dev.devices || []).map(d => `<option value="${esc(d.id)}" ${d.id === did ? 'selected' : ''}>${esc(d.name)} (${esc(d.lanIp || d.vpnIp || d.type)})</option>`).join('');

    $('#smPort').value = item && item.port ? item.port : '';
    $('#smName').value = item ? item.name : '';
    $('#smCat').value = item ? (item.category || '') : (did ? 'Server' : 'Local Dev');
    $('#smUrl').value = item ? item.url : '';
    $('#smFallback').value = item ? (item.fallbackUrl || '') : '';
    $('#smIcon').value = item ? (item.icon || '🌐') : '🌐';
    $('#smOpenMode').value = item ? (item.openMode || 'browser') : 'browser';

    const tplGrid = $('#svcTemplatesGrid');
    tplGrid.innerHTML = (appState.dev.templates || []).map(tp =>
      `<button type="button" class="tpl-chip" data-pick-svctpl="${tp.id}">${tp.icon} ${esc(tp.name)} <span style="opacity:0.65;">:${tp.port}</span></button>`
    ).join('');
    tplGrid.querySelectorAll('[data-pick-svctpl]').forEach(b => b.addEventListener('click', () => {
      const tp = appState.dev.templates.find(x => x.id === b.dataset.pickSvctpl);
      if (!tp) return;
      $('#smName').value = tp.name;
      $('#smCat').value = tp.category;
      $('#smIcon').value = tp.icon;
      $('#smPort').value = tp.port;
      $('#smOpenMode').value = tp.openMode || 'browser';
      const chosenDev = appState.dev.devices.find(d => d.id === $('#smDeviceId').value);
      const proto = tp.proto || 'http';
      const suffix = tp.path || '';
      if (chosenDev) {
        $('#smUrl').value = chosenDev.lanIp ? `${proto}://${chosenDev.lanIp}:${tp.port}${suffix}` : (chosenDev.vpnIp ? `${proto}://${chosenDev.vpnIp}:${tp.port}${suffix}` : '');
        $('#smFallback').value = (chosenDev.lanIp && chosenDev.vpnIp) ? `${proto}://${chosenDev.vpnIp}:${tp.port}${suffix}` : '';
      } else {
        $('#smUrl').value = `${proto}://localhost:${tp.port}${suffix}`;
        $('#smFallback').value = '';
      }
    }));

    openModal('serviceModal');
    setTimeout(() => $('#smName').focus(), 40);
  }

  $('#smPort').addEventListener('input', () => {
    const port = parseInt($('#smPort').value, 10);
    if (!port || port < 1 || port > 65535) return;
    const chosenDev = appState.dev.devices.find(d => d.id === $('#smDeviceId').value);
    if (chosenDev) {
      if (chosenDev.lanIp) $('#smUrl').value = `http://${chosenDev.lanIp}:${port}`;
      if (chosenDev.vpnIp) $('#smFallback').value = `http://${chosenDev.vpnIp}:${port}`;
    } else if (!$('#smUrl').value.trim()) {
      $('#smUrl').value = `http://localhost:${port}`;
    }
  });

  $('#dmType').addEventListener('change', syncDeviceModalTypeFields);
  $('#dmCustomImgFile').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { $('#dmCustomImg').value = String(reader.result || ''); toast(L('🖼️ Immagine caricata!', '🖼️ Image loaded!')); };
    reader.readAsDataURL(file);
  });

  $('#btnAddDeviceTop').addEventListener('click', () => openDeviceModal(null, 'linux'));
  $('#btnSaveDevice').addEventListener('click', async () => {
    const name = $('#dmName').value.trim();
    if (!name) return toast(L('⚠️ Inserisci un nome dispositivo', '⚠️ Enter a device name'));
    const type = $('#dmType').value;
    const body = {
      name, type,
      subtitle: $('#dmSub').value.trim(),
      routeMode: $('#dmRoute').value,
      icon: appState.dev.selectedIcon,
      customImage: $('#dmCustomImg').value.trim(),
      lanIp: $('#dmLanIp').value.trim(),
      vpnIp: $('#dmVpnIp').value.trim(),
      adbPort: Number($('#dmAdbPort').value) || 5555,
      sshHost: (type === 'android' ? $('#dmSshHostAndroid').value : $('#dmSshHost').value).trim(),
      sshUser: $('#dmSshUser').value.trim(),
      sshPort: Number($('#dmSshPort').value) || 22,
      webUrl: $('#dmWebUrl').value.trim(),
      macAddress: $('#dmMac').value.trim(),
      templateIds: appState.dev.editingDeviceId ? [] : appState.dev.selectedSeedTpls
    };
    const res = appState.dev.editingDeviceId
      ? await api(`/api/dev/devices/${encodeURIComponent(appState.dev.editingDeviceId)}`, { method: 'PUT', body })
      : await api('/api/dev/devices', { method: 'POST', body });
    if (res.ok) { applyServicesSnapshot(res); closeModal('deviceModal'); toast(L('✅ Dispositivo salvato!', '✅ Device saved!')); }
  });
  $('#btnDeleteDevice').addEventListener('click', async () => {
    const id = appState.dev.editingDeviceId;
    if (!id || !confirm(L('Eliminare questo dispositivo e i servizi collegati?', 'Delete this device and its attached services?'))) return;
    const res = await api(`/api/dev/devices/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res.ok) { applyServicesSnapshot(res); closeModal('deviceModal'); toast(L('🗑️ Dispositivo eliminato', '🗑️ Device deleted')); }
  });

  $('#btnAddService').addEventListener('click', () => openServiceModal(null, ''));
  $('#btnSaveService').addEventListener('click', async () => {
    const name = $('#smName').value.trim();
    const url = $('#smUrl').value.trim();
    const port = Number($('#smPort').value) || 0;
    if (!name || (!url && !port)) return toast(L('⚠️ Inserisci Nome e URL (o Porta)', '⚠️ Enter Name and URL (or Port)'));
    const body = {
      deviceId: $('#smDeviceId').value || '',
      port, name, url,
      fallbackUrl: $('#smFallback').value.trim(),
      category: $('#smCat').value.trim() || 'Service',
      icon: $('#smIcon').value.trim() || '🌐',
      openMode: $('#smOpenMode').value
    };
    const res = appState.dev.editingServiceId
      ? await api(`/api/dev/services/${appState.dev.editingServiceId}`, { method: 'PUT', body })
      : await api('/api/dev/services', { method: 'POST', body });
    if (res.ok) { applyServicesSnapshot(res); closeModal('serviceModal'); toast(L('✅ Servizio salvato!', '✅ Service saved!')); }
  });

  $('#selSortOther').addEventListener('change', async (e) => {
    const res = await api('/api/dev/other/sort', { method: 'PUT', body: { sortOther: e.target.value } });
    if (res.ok) applyServicesSnapshot(res);
  });

  // --- Universal Backup & rclone Cloud Setup ---
  async function loadBackupStatus() {
    const [res, rc] = await Promise.all([api('/api/backup/status'), api('/api/backup/rclone-check')]);
    if (res && res.ok) {
      if (res.version) appState.version = res.version;
      appState.dev.backupConfig = res.config;
      appState.dev.backups = res.backups || [];
      appState.dev.driveReachable = Boolean(res.driveReachable);
    }
    if (rc && rc.ok) appState.dev.rcloneInfo = rc;
    renderBackupPanel();
  }

  function renderBackupPanel() {
    const cfg = appState.dev.backupConfig;
    if (!cfg) return;
    $('#chkBackupEnabled').checked = Boolean(cfg.enabled);
    $('#selBackupInterval').value = String(cfg.intervalHours || 24);
    $('#inpBackupKeep').value = cfg.keepCount || 10;
    $('#inpBackupDir').value = cfg.destDir || '';
    if ($('#inpBackupPrefix')) $('#inpBackupPrefix').value = cfg.filePrefix || 'InfaHub-AHK_backup';
    if ($('#selBackupDateFmt')) $('#selBackupDateFmt').value = cfg.dateFormat || 'YYYY-MM-DD_HH-mm-ss';
    if ($('#chkBackupVersion')) $('#chkBackupVersion').checked = cfg.includeVersion !== false;
    updateBackupFilenamePreview();
    $('#inpBackupRemote').value = cfg.gdriveRemote || '';
    $('#chkBackupDrive').checked = Boolean(cfg.gdriveEnabled);
    $('#chkBackupPrivate').checked = Boolean(cfg.includePrivate);

    const rc = appState.dev.rcloneInfo;
    if (rc) {
      $('#lblRcloneDetected').textContent = !rc.installed
        ? (isIt() ? '⚠️ rclone non installato (apri 📖 Guida)' : '⚠️ rclone not installed (see 📖 Guide)')
        : (rc.remotes.length ? `✅ rclone (${rc.remotes.join(', ')})` : '✅ rclone OK (0 remotes)');
    }

    const drivePill = $('#lblDriveStatus');
    if (!cfg.gdriveEnabled || !cfg.gdriveRemote) {
      drivePill.className = 'pill';
      drivePill.textContent = isIt() ? '☁️ Cloud: disattivato' : '☁️ Cloud: off';
    } else if (appState.dev.driveReachable) {
      drivePill.className = 'pill pill-low';
      drivePill.textContent = isIt() ? '☁️ Cloud: connesso' : '☁️ Cloud: connected';
    } else {
      drivePill.className = 'pill pill-medium';
      drivePill.textContent = isIt() ? '☁️ Cloud: verifica remote' : '☁️ Cloud: check remote';
    }

    $('#lblLastBackup').textContent = cfg.lastBackupAt
      ? `${isIt() ? 'Ultimo' : 'Last'}: ${new Date(cfg.lastBackupAt).toLocaleString()}`
      : (isIt() ? 'Nessun backup' : 'No backups yet');

    const box = $('#backupFilesList');
    const files = appState.dev.backups || [];
    if (files.length === 0) {
      box.innerHTML = `<div style="color:var(--muted); font-size:12.5px; text-align:center; padding:18px;">${isIt() ? 'Nessun archivio presente. Premi <b>💾 Backup Ora</b>!' : 'No archives yet. Click <b>💾 Backup Now</b>!'}</div>`;
      return;
    }
    box.innerHTML = files.map(f => {
      const badges = [
        f.inLocal ? `<span class="pill pill-accent">💻 Local</span>` : '',
        f.inDrive ? `<span class="pill pill-low">☁️ Cloud</span>` : ''
      ].filter(Boolean).join(' ');
      return `
        <div class="backup-row">
          <div style="min-width:0; flex:1;">
            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
              <span style="font-weight:600; font-family:Consolas,monospace; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(f.filename)}</span>
              ${badges}
            </div>
            <div style="font-size:11px; color:var(--muted); margin-top:2px;">${fmtBytes(f.sizeBytes)} • ${new Date(f.mtime).toLocaleString()}</div>
          </div>
          <div style="display:flex; gap:4px; flex-shrink:0;">
            ${(!f.inLocal && f.inDrive) ? `<button class="btn btn-sm" data-dl-bkp="${esc(f.filename)}" title="Download to local">⬇️</button>` : ''}
            <button class="btn btn-ghost btn-icon" data-del-bkp="${esc(f.filename)}" title="Delete">🗑️</button>
          </div>
        </div>
      `;
    }).join('');

    box.querySelectorAll('[data-dl-bkp]').forEach(b => b.addEventListener('click', async () => {
      const res = await api('/api/backup/download', { method: 'POST', body: { filename: b.dataset.dlBkp } });
      if (res.ok) { appState.dev.backups = res.backups; renderBackupPanel(); toast(L('✅ Scaricato in locale!', '✅ Downloaded locally!')); }
      else toast(`⚠️ ${res.error}`);
    }));
    box.querySelectorAll('[data-del-bkp]').forEach(b => b.addEventListener('click', async () => {
      const fn = b.dataset.delBkp;
      if (!confirm(L(`Eliminare "${fn}"?`, `Delete "${fn}"?`))) return;
      const res = await api(`/api/backup/${encodeURIComponent(fn)}?scope=both`, { method: 'DELETE' });
      if (res.ok) { appState.dev.backups = res.backups; renderBackupPanel(); toast(L('🗑️ Eliminato', '🗑️ Deleted')); }
    }));
  }

  function openRcloneGuideModal() {
    $('#rcloneGuideBody').innerHTML = isIt()
      ? `
        <div><strong>Sicurezza & Privacy:</strong> nessun token o credenziale viene mai salvato nella repository. Ogni utente collega il proprio account Google Drive, OneDrive, Dropbox o S3 localmente tramite <code>rclone</code>.</div>
        <div><strong>1. Installa rclone su Windows:</strong> apri PowerShell ed esegui:<br/><code style="display:block; padding:6px 10px; margin-top:4px; background:#090b10; border-radius:7px;">winget install Rclone.Rclone</code></div>
        <div><strong>2. Crea il tuo remote personale:</strong> clicca <b>⚙️ Apri rclone config</b> qui sotto (oppure esegui <code>rclone config</code>), scegli <code>n</code> (New remote), dagli un nome (es. <code>gdrive</code>), seleziona <b>Google Drive</b> (o OneDrive/Dropbox) e completa il login OAuth nel browser.</div>
        <div><strong>3. Collega l'Hub:</strong> inserisci nel campo <b>Remote Cloud</b> il percorso desiderato, ad esempio <code>gdrive:Backup/InfaHub-AHK</code>, clicca <b>🧪 Test Remote</b>, attiva <b>Auto-Sync Cloud</b> e salva!</div>
      `
      : `
        <div><strong>Privacy First:</strong> zero cloud credentials are stored in this repository. Each user connects their own Google Drive, OneDrive, Dropbox, or S3 account locally via <code>rclone</code>.</div>
        <div><strong>1. Install rclone on Windows:</strong> open PowerShell and run:<br/><code style="display:block; padding:6px 10px; margin-top:4px; background:#090b10; border-radius:7px;">winget install Rclone.Rclone</code></div>
        <div><strong>2. Create your personal remote:</strong> click <b>⚙️ Open rclone config</b> below (or run <code>rclone config</code>), pick <code>n</code> (New remote), name it (e.g. <code>gdrive</code>), choose <b>Google Drive</b> (or OneDrive/Dropbox), and finish the browser OAuth login.</div>
        <div><strong>3. Connect the Hub:</strong> enter your target path in <b>Cloud Remote</b> (e.g. <code>gdrive:Backup/InfaHub-AHK</code>), click <b>🧪 Test Remote</b>, enable <b>Auto-Sync Cloud</b>, and click Save!</div>
      `;
    openModal('rcloneGuideModal');
  }

  async function triggerManualBackupUI() {
    toast(isIt() ? '💾 Creazione backup in corso...' : '💾 Creating backup...');
    const res = await api('/api/backup/run', { method: 'POST' });
    if (res.ok) {
      appState.dev.backupConfig = res.config;
      appState.dev.backups = res.backups;
      appState.dev.driveReachable = Boolean(res.driveReachable);
      renderBackupPanel();
      toast(res.driveSynced ? L(`✅☁️ Backup + Sync Cloud: ${res.filename}`, `✅☁️ Backup + Cloud Sync: ${res.filename}`) : L(`✅ Backup creato: ${res.filename}`, `✅ Backup created: ${res.filename}`));
    } else toast(`⚠️ ${res.error || 'Backup error'}`);
  }

  function loadDevAll() {
    loadDevPorts();
    loadDevServices();
    loadBackupStatus();
  }

  $('#chkDevPortsOnly').addEventListener('change', e => { appState.dev.devPortsOnly = e.target.checked; renderDevPorts(); });
  $('#btnRefreshPorts').addEventListener('click', loadDevPorts);
  $('#btnDevRefreshAll').addEventListener('click', loadDevAll);
  $('#btnRefreshBackups').addEventListener('click', loadBackupStatus);
  $('#btnKillOtherNode').addEventListener('click', async () => {
    const res = await api('/api/dev/kill-node', { method: 'POST' });
    toast(res.killed > 0 ? L(`💣 Terminati ${res.killed} node.exe`, `💣 Killed ${res.killed} node.exe`) : L('ℹ️ Nessun altro node.exe attivo', 'ℹ️ No other node.exe running'));
    setTimeout(loadDevPorts, 250);
  });
  $('#btnBackupNow').addEventListener('click', triggerManualBackupUI);
  $('#btnBackupGuide').addEventListener('click', openRcloneGuideModal);
  $('#btnRunRcloneConfig').addEventListener('click', async () => { await api('/api/backup/rclone-config', { method: 'POST' }); toast(L('⚙️ Aperto rclone config', '⚙️ rclone config opened')); });
  $('#btnGuideLaunchRclone').addEventListener('click', async () => { await api('/api/backup/rclone-config', { method: 'POST' }); toast(L('⚙️ Aperto rclone config', '⚙️ rclone config opened')); });
  $('#btnTestRcloneRemote').addEventListener('click', async () => {
    toast(L('🧪 Test remote in corso...', '🧪 Testing remote...'));
    const res = await api('/api/backup/test-remote', { method: 'POST', body: { remote: $('#inpBackupRemote').value.trim() } });
    toast(res.ok ? `✅ ${res.message}` : `⚠️ ${res.error}`);
  });
  $('#btnSyncDriveNow').addEventListener('click', async () => {
    toast(L('☁️ Sincronizzazione...', '☁️ Syncing...'));
    const res = await api('/api/backup/sync-drive', { method: 'POST' });
    if (res.ok) { appState.dev.backupConfig = res.config; appState.dev.backups = res.backups; appState.dev.driveReachable = Boolean(res.driveReachable); renderBackupPanel(); toast(L('☁️ Cloud sincronizzato!', '☁️ Cloud synced!')); }
    else toast(`⚠️ ${res.error || 'Sync error'}`);
  });
  $('#btnOpenBackupDir').addEventListener('click', () => api('/api/backup/open-folder', { method: 'POST' }));
  $('#btnOpenBackupDrive').addEventListener('click', () => api('/api/backup/open-drive', { method: 'POST' }));
  $('#btnSaveBackupCfg').addEventListener('click', async () => {
    const res = await api('/api/backup/config', {
      method: 'PUT',
      body: {
        enabled: $('#chkBackupEnabled').checked,
        intervalHours: Number($('#selBackupInterval').value),
        keepCount: Number($('#inpBackupKeep').value),
        destDir: $('#inpBackupDir').value.trim(),
        gdriveEnabled: $('#chkBackupDrive').checked,
        gdriveRemote: $('#inpBackupRemote').value.trim(),
        includePrivate: $('#chkBackupPrivate').checked,
        filePrefix: $('#inpBackupPrefix')?.value.trim() || 'InfaHub-AHK_backup',
        includeVersion: $('#chkBackupVersion') ? $('#chkBackupVersion').checked : true,
        dateFormat: $('#selBackupDateFmt')?.value || 'YYYY-MM-DD_HH-mm-ss'
      }
    });
    if (res.ok) { appState.dev.backupConfig = res.config; appState.dev.backups = res.backups; appState.dev.driveReachable = Boolean(res.driveReachable); renderBackupPanel(); toast(L('✅ Impostazioni backup salvate!', '✅ Backup settings saved!')); }
  });

  // ==========================================================================
  // MODULE 5: SHELL ($PROFILE) & SSH (~/.ssh/config) MANAGER (Alt+Shift+S)
  // ==========================================================================
  async function loadPsProfile(edition = '') {
    const q = edition ? `?edition=${encodeURIComponent(edition)}` : '';
    const res = await api(`/api/shell/profile${q}`);
    if (res && res.ok) {
      const sh = appState.shell;
      sh.edition = res.edition;
      sh.editions = res.editions || [];
      sh.profilePath = res.path || '';
      sh.profileRaw = res.raw || '';
      sh.functions = res.functions || [];
      sh.sections = res.sections || [];
      sh.hasDoubleIex = Boolean(res.hasDoubleIex);
      if (Array.isArray(res.presets)) sh.presets = res.presets;
      renderPsProfile();
      renderPsPresets();
      updateTopTabBadges();
    }
  }

  async function loadSshConfig() {
    const res = await api('/api/shell/ssh');
    if (res && res.ok) {
      const sh = appState.shell;
      sh.sshPath = res.path || '';
      sh.sshRaw = res.raw || '';
      sh.sshHosts = res.hosts || [];
      renderSshConfig();
    }
  }

  function loadShellAll() {
    loadPsProfile(appState.shell.edition);
    loadSshConfig();
  }

  function switchShellSub(sub) {
    appState.shell.subTab = sub;
    $$('#shellSubSwitch button').forEach(b => b.classList.toggle('active', b.dataset.shsub === sub));
    $('#shellPanePs').style.display = sub === 'ps' ? 'flex' : 'none';
    $('#shellPaneSsh').style.display = sub === 'ssh' ? 'flex' : 'none';
    $('#shellPanePresets').style.display = sub === 'presets' ? 'flex' : 'none';
  }

  function renderPsProfile() {
    const sh = appState.shell;
    $('#selPsEdition').innerHTML = sh.editions.map(e => `<option value="${esc(e.id)}" ${e.id === sh.edition ? 'selected' : ''}>${esc(e.label)}</option>`).join('');
    $('#lblPsProfilePath').textContent = sh.profilePath || L('Non rilevato', 'Not detected');
    $('#psRawEditor').value = sh.profileRaw;
    $('#psDoubleIexBanner').classList.toggle('visible', sh.hasDoubleIex);

    const isRaw = sh.psMode === 'raw';
    $$('#psModeSwitch button').forEach(b => b.classList.toggle('active', b.dataset.psmode === sh.psMode));
    $('#psCardsWrap').style.display = isRaw ? 'none' : 'block';
    $('#psRawWrap').style.display = isRaw ? 'flex' : 'none';

    const q = sh.psSearch.trim().toLowerCase();
    const filtered = sh.functions.filter(f => {
      if (!q) return true;
      return `${f.name} ${f.section} ${f.body}`.toLowerCase().includes(q);
    });

    const box = $('#psFunctionsContainer');
    if (filtered.length === 0) {
      box.innerHTML = `<div class="empty-state">${L('Nessuna funzione trovata nel profilo PowerShell.<br/>Clicca <b>＋ Nuova Funzione</b> o esplora <b>✨ Comandi Consigliati</b>!', 'No functions found in your PowerShell profile.<br/>Click <b>＋ New Function</b> or explore <b>✨ Recommended Commands</b>!')}</div>`;
      return;
    }

    // Raggruppa per sezione ##
    const groups = new Map();
    for (const f of filtered) {
      const sec = f.section || L('Generale', 'General');
      if (!groups.has(sec)) groups.set(sec, []);
      groups.get(sec).push(f);
    }

    box.innerHTML = Array.from(groups.entries()).map(([sec, items]) => `
      <div class="ps-sec-group">
        <div class="ps-sec-title"><span>## ${esc(sec)}</span><span class="nav-badge">${items.length}</span></div>
        <div class="ps-fn-grid">
          ${items.map(fn => `
            <div class="ps-fn-card">
              <div class="ps-fn-head">
                <span class="ps-fn-name">${esc(fn.name)}</span>
                <div style="display:flex; gap:4px; align-items:center;">
                  ${fn.hasParams ? `<span class="pill pill-purple" title="${esc(fn.params)}">param</span>` : ''}
                  <span class="pill">L${fn.lineNumber}</span>
                </div>
              </div>
              <div class="ps-fn-code">${esc(fn.body)}</div>
              <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; margin-top:auto;">
                <div style="display:flex; gap:5px;">
                  <button class="btn btn-primary btn-sm" data-ps-run="${esc(fn.name)}" data-ps-hasp="${fn.hasParams ? '1' : '0'}" title="${L('Avvia in Windows Terminal', 'Run in Windows Terminal')}">▶️ ${L('Esegui', 'Run')}</button>
                  <button class="btn btn-ghost btn-sm" data-ps-copy="${esc(fn.name)}" title="${L('Copia nome comando', 'Copy command name')}">📋</button>
                </div>
                <div style="display:flex; gap:3px;">
                  <button class="btn btn-ghost btn-sm" style="padding:3px 7px;" data-ps-edit="${esc(fn.name)}" title="${L('Modifica funzione', 'Edit function')}">✏️</button>
                  <button class="btn btn-ghost btn-sm" style="padding:3px 7px;" data-ps-del="${esc(fn.name)}" title="${L('Elimina dal $PROFILE', 'Delete from $PROFILE')}">🗑️</button>
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `).join('');

    box.querySelectorAll('[data-ps-run]').forEach(b => b.addEventListener('click', async () => {
      const name = b.dataset.psRun;
      let cmd = name;
      if (b.dataset.psHasp === '1') {
        const extra = prompt(L(`Parametri opzionali per "${name}" (es. -Lan, -Connect — lascia vuoto per default):`, `Optional parameters for "${name}" (e.g. -Lan, -Connect — leave blank for default):`), '');
        if (extra === null) return;
        if (extra.trim()) cmd = `${name} ${extra.trim()}`;
      }
      toast(L(`⚡ Avvio "${cmd}" nel terminale...`, `⚡ Running "${cmd}" in terminal...`));
      await api('/api/shell/profile/run', { method: 'POST', body: { edition: sh.edition, command: cmd } });
    }));
    box.querySelectorAll('[data-ps-copy]').forEach(b => b.addEventListener('click', () => {
      navigator.clipboard?.writeText(b.dataset.psCopy).catch(() => {});
      toast(L(`📋 Copiato: ${b.dataset.psCopy}`, `📋 Copied: ${b.dataset.psCopy}`));
    }));
    box.querySelectorAll('[data-ps-edit]').forEach(b => b.addEventListener('click', () => {
      const fn = sh.functions.find(x => x.name === b.dataset.psEdit);
      if (fn) openPsFuncModal(fn);
    }));
    box.querySelectorAll('[data-ps-del]').forEach(b => b.addEventListener('click', async () => {
      const fnName = b.dataset.psDel;
      if (!confirm(L(`Eliminare la funzione "${fnName}" dal tuo $PROFILE? (Verrà creato un .bak)`, `Delete function "${fnName}" from your $PROFILE? (A .bak backup will be created)`))) return;
      const res = await api('/api/shell/profile/function', { method: 'DELETE', body: { edition: sh.edition, name: fnName } });
      if (res.ok) {
        sh.profileRaw = res.raw; sh.functions = res.functions; sh.sections = res.sections; sh.hasDoubleIex = res.hasDoubleIex;
        renderPsProfile(); renderPsPresets(); updateTopTabBadges();
        toast(L(`🗑️ Funzione "${fnName}" rimossa`, `🗑️ Function "${fnName}" removed`));
      }
    }));
  }

  function openPsFuncModal(fn = null) {
    appState.shell.editingPsName = fn ? fn.name : null;
    $('#psFuncModalTitle').textContent = fn ? L(`✏️ Modifica: ${fn.name}`, `✏️ Edit: ${fn.name}`) : L('⚡ Nuova Funzione PowerShell', '⚡ New PowerShell Function');
    $('#psfName').value = fn ? fn.name : '';
    $('#psfSection').value = fn ? (fn.section || 'General') : 'Dev';
    $('#psfBody').value = fn ? fn.body : '';
    openModal('psFuncModal');
    setTimeout(() => (fn ? $('#psfBody') : $('#psfName')).focus(), 40);
  }

  function renderSshConfig() {
    const sh = appState.shell;
    $('#lblSshConfigPath').textContent = sh.sshPath || '~/.ssh/config';
    $('#sshRawEditor').value = sh.sshRaw;

    const isRaw = sh.sshMode === 'raw';
    $$('#sshModeSwitch button').forEach(b => b.classList.toggle('active', b.dataset.sshmode === sh.sshMode));
    $('#sshCardsWrap').style.display = isRaw ? 'none' : 'block';
    $('#sshRawWrap').style.display = isRaw ? 'flex' : 'none';

    const grid = $('#sshHostsGrid');
    if (sh.sshHosts.length === 0) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">${L('Nessun host trovato in <code>~/.ssh/config</code>. Clicca <b>＋ Nuovo Host</b>.', 'No hosts found in <code>~/.ssh/config</code>. Click <b>＋ New Host</b>.')}</div>`;
      return;
    }
    grid.innerHTML = sh.sshHosts.map(h => `
      <div class="ssh-card">
        <div class="ps-fn-head">
          <span class="ps-fn-name">🔑 ${esc(h.host)}</span>
          <span class="pill pill-purple">:${esc(h.port || '22')}</span>
        </div>
        <div class="ssh-meta">
          <div>👤 ${esc(h.user || '(default)')}@${esc(h.hostName)}</div>
          ${h.identityFile ? `<div>🗝️ ${esc(h.identityFile)}</div>` : ''}
          ${h.proxyJump ? `<div>🔀 ProxyJump: ${esc(h.proxyJump)}</div>` : ''}
        </div>
        <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; margin-top:auto; padding-top:4px;">
          <div style="display:flex; gap:5px;">
            <button class="btn btn-primary btn-sm" data-ssh-conn="${esc(h.host)}">💻 SSH</button>
            <button class="btn btn-sm" data-ssh-copy="ssh ${esc(h.host)}" title="${L('Copia comando ssh', 'Copy ssh command')}">📋</button>
          </div>
          <div style="display:flex; gap:3px;">
            <button class="btn btn-ghost btn-sm" style="padding:3px 7px;" data-ssh-edit="${esc(h.host)}">✏️</button>
            <button class="btn btn-ghost btn-sm" style="padding:3px 7px;" data-ssh-del="${esc(h.host)}">🗑️</button>
          </div>
        </div>
      </div>
    `).join('');

    grid.querySelectorAll('[data-ssh-conn]').forEach(b => b.addEventListener('click', async () => {
      toast(L(`💻 Connessione SSH a ${b.dataset.sshConn}...`, `💻 Connecting via SSH to ${b.dataset.sshConn}...`));
      await api('/api/shell/ssh/connect', { method: 'POST', body: { host: b.dataset.sshConn } });
    }));
    grid.querySelectorAll('[data-ssh-copy]').forEach(b => b.addEventListener('click', () => {
      navigator.clipboard?.writeText(b.dataset.sshCopy).catch(() => {});
      toast(L(`📋 Copiato: ${b.dataset.sshCopy}`, `📋 Copied: ${b.dataset.sshCopy}`));
    }));
    grid.querySelectorAll('[data-ssh-edit]').forEach(b => b.addEventListener('click', () => {
      const h = sh.sshHosts.find(x => x.host === b.dataset.sshEdit);
      if (h) openSshHostModal(h);
    }));
    grid.querySelectorAll('[data-ssh-del]').forEach(b => b.addEventListener('click', async () => {
      const hostName = b.dataset.sshDel;
      if (!confirm(L(`Eliminare l'host "${hostName}" da ~/.ssh/config?`, `Delete host "${hostName}" from ~/.ssh/config?`))) return;
      const res = await api('/api/shell/ssh/host', { method: 'DELETE', body: { host: hostName } });
      if (res.ok) { sh.sshRaw = res.raw; sh.sshHosts = res.hosts; renderSshConfig(); toast(L(`🗑️ Host "${hostName}" eliminato`, `🗑️ Host "${hostName}" deleted`)); }
    }));
  }

  function openSshHostModal(h = null) {
    appState.shell.editingSshHost = h ? h.host : null;
    $('#sshModalTitle').textContent = h ? L(`✏️ Modifica Host: ${h.host}`, `✏️ Edit Host: ${h.host}`) : L('🔑 Nuovo Host SSH', '🔑 New SSH Host');
    $('#shAlias').value = h ? h.host : '';
    $('#shHostName').value = h ? h.hostName : '';
    $('#shUser').value = h ? (h.user || '') : 'user';
    $('#shPort').value = h ? (h.port || '22') : '22';
    $('#shKey').value = h ? (h.identityFile || '') : '~/.ssh/id_ed25519';
    $('#shProxy').value = h ? (h.proxyJump || '') : '';
    $('#shExtra').value = h && Array.isArray(h.extraLines) ? h.extraLines.join('\n') : '';
    openModal('sshHostModal');
    setTimeout(() => $('#shAlias').focus(), 40);
  }

  function renderPsPresets() {
    const sh = appState.shell;
    const existingNames = new Set(sh.functions.map(f => f.name.toLowerCase()));
    const grid = $('#psPresetsGrid');
    grid.innerHTML = (sh.presets || []).map(p => {
      const installed = existingNames.has(p.name.toLowerCase());
      return `
        <div class="preset-card">
          <div class="ps-fn-head">
            <span class="ps-fn-name">${esc(p.name)}</span>
            <span class="pill ${installed ? 'pill-low' : 'pill-accent'}">${installed ? (isIt() ? '✅ Già nel profilo' : '✅ Installed') : esc(p.badge)}</span>
          </div>
          <div style="font-size:12px; color:var(--text-2);">${esc(isIt() ? p.desc : (p.descEn || p.desc))}</div>
          <div class="ps-fn-code">${esc(p.body)}</div>
          <div style="display:flex; justify-content:space-between; align-items:center; margin-top:auto;">
            <span class="pill">## ${esc(p.section)}</span>
            <button class="btn ${installed ? '' : 'btn-primary'} btn-sm" data-add-preset="${esc(p.id)}">${installed ? (isIt() ? '🔄 Aggiorna' : '🔄 Update') : (isIt() ? '＋ Aggiungi al $PROFILE' : '＋ Add to $PROFILE')}</button>
          </div>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('[data-add-preset]').forEach(b => b.addEventListener('click', async () => {
      const pr = sh.presets.find(x => x.id === b.dataset.addPreset);
      if (!pr) return;
      const res = await api('/api/shell/profile/function', {
        method: 'POST',
        body: { edition: sh.edition, originalName: pr.name, name: pr.name, section: pr.section, body: pr.body }
      });
      if (res.ok) {
        sh.profileRaw = res.raw; sh.functions = res.functions; sh.sections = res.sections; sh.hasDoubleIex = res.hasDoubleIex;
        renderPsProfile(); renderPsPresets(); updateTopTabBadges();
        toast(L(`✅ "${pr.name}" aggiunto al tuo $PROFILE!`, `✅ "${pr.name}" added to your $PROFILE!`));
      }
    }));
  }

  // Event listeners for Shell & SSH tab
  $$('#shellSubSwitch button').forEach(b => b.addEventListener('click', () => switchShellSub(b.dataset.shsub)));
  $$('#psModeSwitch button').forEach(b => b.addEventListener('click', () => { appState.shell.psMode = b.dataset.psmode; renderPsProfile(); }));
  $$('#sshModeSwitch button').forEach(b => b.addEventListener('click', () => { appState.shell.sshMode = b.dataset.sshmode; renderSshConfig(); }));
  $('#selPsEdition').addEventListener('change', e => loadPsProfile(e.target.value));
  $('#psSearch').addEventListener('input', e => { appState.shell.psSearch = e.target.value; renderPsProfile(); });
  $('#btnShellRefresh').addEventListener('click', () => { toast(L('🔄 Ricarico $PROFILE e ~/.ssh/config...', '🔄 Reloading $PROFILE & ~/.ssh/config...')); loadShellAll(); });
  $('#btnAddPsFunc').addEventListener('click', () => openPsFuncModal(null));
  $('#btnSavePsFunc').addEventListener('click', async () => {
    const sh = appState.shell;
    const name = $('#psfName').value.trim();
    const section = $('#psfSection').value.trim() || 'Generale';
    const body = $('#psfBody').value.trim();
    if (!name || !body) return toast(L('⚠️ Inserisci Nome e Corpo della funzione', '⚠️ Enter Function Name and Body'));
    const res = await api('/api/shell/profile/function', {
      method: 'POST',
      body: { edition: sh.edition, originalName: sh.editingPsName || '', name, section, body }
    });
    if (res.ok) {
      sh.profileRaw = res.raw; sh.functions = res.functions; sh.sections = res.sections; sh.hasDoubleIex = res.hasDoubleIex;
      closeModal('psFuncModal'); renderPsProfile(); renderPsPresets(); updateTopTabBadges();
      toast(L(`💾 Funzione "${name}" salvata nel $PROFILE!`, `💾 Function "${name}" saved to $PROFILE!`));
    } else {
      toast(`⚠️ ${res.error || L('Errore salvataggio', 'Save error')}`);
    }
  });
  $('#btnSavePsRaw').addEventListener('click', async () => {
    const sh = appState.shell;
    const res = await api('/api/shell/profile/raw', { method: 'PUT', body: { edition: sh.edition, raw: $('#psRawEditor').value } });
    if (res.ok) {
      sh.profileRaw = res.raw; sh.functions = res.functions; sh.sections = res.sections; sh.hasDoubleIex = res.hasDoubleIex;
      renderPsProfile(); renderPsPresets(); updateTopTabBadges();
      toast(L('💾 File $PROFILE salvato (creato .bak)!', '💾 $PROFILE saved (.bak backup created)!'));
    }
  });
  $('#btnFixDoubleIex').addEventListener('click', async () => {
    const sh = appState.shell;
    const res = await api('/api/shell/profile/fix-iex', { method: 'POST', body: { edition: sh.edition } });
    if (res.ok) {
      sh.profileRaw = res.raw; sh.functions = res.functions; sh.sections = res.sections; sh.hasDoubleIex = res.hasDoubleIex;
      renderPsProfile();
      toast(L('✅ Doppio Invoke-Expression corretto!', '✅ Duplicate Invoke-Expression fixed!'));
    }
  });
  $('#btnCopyPsPath').addEventListener('click', () => {
    navigator.clipboard?.writeText(appState.shell.profilePath || '').catch(() => {});
    toast(L('📋 Percorso $PROFILE copiato!', '📋 $PROFILE path copied!'));
  });
  $('#btnOpenPsCode').addEventListener('click', () => api('/api/shell/open-file', { method: 'POST', body: { target: 'ps', edition: appState.shell.edition, editor: 'code' } }));
  $('#btnOpenPsNotepad').addEventListener('click', () => api('/api/shell/open-file', { method: 'POST', body: { target: 'ps', edition: appState.shell.edition, editor: 'notepad' } }));

  $('#btnAddSshHost').addEventListener('click', () => openSshHostModal(null));
  $('#btnSaveSshHost').addEventListener('click', async () => {
    const sh = appState.shell;
    const host = $('#shAlias').value.trim();
    const hostName = $('#shHostName').value.trim();
    if (!host || !hostName) return toast(L('⚠️ Inserisci Alias Host e HostName/IP', '⚠️ Enter Host Alias and HostName/IP'));
    const res = await api('/api/shell/ssh/host', {
      method: 'POST',
      body: {
        originalHost: sh.editingSshHost || '',
        host, hostName,
        user: $('#shUser').value.trim(),
        port: $('#shPort').value.trim() || '22',
        identityFile: $('#shKey').value.trim(),
        proxyJump: $('#shProxy').value.trim(),
        extraText: $('#shExtra').value
      }
    });
    if (res.ok) {
      sh.sshRaw = res.raw; sh.sshHosts = res.hosts;
      closeModal('sshHostModal'); renderSshConfig();
      toast(L(`💾 Host SSH "${host}" salvato!`, `💾 SSH Host "${host}" saved!`));
    }
  });
  $('#btnSaveSshRaw').addEventListener('click', async () => {
    const res = await api('/api/shell/ssh/raw', { method: 'PUT', body: { raw: $('#sshRawEditor').value } });
    if (res.ok) { appState.shell.sshRaw = res.raw; appState.shell.sshHosts = res.hosts; renderSshConfig(); toast(L('💾 ~/.ssh/config salvato (creato .bak)!', '💾 ~/.ssh/config saved (.bak backup created)!')); }
  });
  $('#btnOpenSshCode').addEventListener('click', () => api('/api/shell/open-file', { method: 'POST', body: { target: 'ssh', editor: 'code' } }));
  $('#btnOpenSshNotepad').addEventListener('click', () => api('/api/shell/open-file', { method: 'POST', body: { target: 'ssh', editor: 'notepad' } }));


  // ==========================================================================
  // MODULE 6: PC & BATTERY HEALTH (Alt+Shift+H)
  // ==========================================================================
  function fmtUptime(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    if (d > 0) return `${d}${isIt() ? 'g' : 'd'} ${h}h ${m}m`;
    if (h > 0) return `${h}h ${m}m`;
    return `${m}m`;
  }

  async function loadPcStatus(forceXml = false) {
    if (appState.pc.loading) return;
    appState.pc.loading = true;
    try {
      const res = await api(`/api/pc/status${forceXml ? '?force=1' : ''}`);
      if (res && res.ok) {
        appState.pc.snapshot = res;
        renderPcPanel();
        updateTopTabBadges();
      }
    } finally {
      appState.pc.loading = false;
    }
  }

  function renderPcCalibration(cal) {
    if (!cal) return;
    $('#selCalibInterval').value = String(cal.calibrationIntervalDays || 90);
    const box = $('#pcCalibBox');
    const badge = $('#pcCalibBadge');

    if (cal.lastCalibrationAt) {
      const dTxt = new Date(`${cal.lastCalibrationAt}T12:00:00`).toLocaleDateString(isIt() ? 'it-IT' : 'en-US');
      const agoTxt = cal.daysSince === 0 ? L('oggi', 'today') : (cal.daysSince === 1 ? L('1 giorno fa', '1 day ago') : L(`${cal.daysSince} giorni fa`, `${cal.daysSince} days ago`));
      $('#pcCalibTitle').textContent = L(`Ultima calibrazione: ${dTxt} (${agoTxt})`, `Last calibration: ${dTxt} (${agoTxt})`);
      if (cal.due) {
        box.classList.add('due');
        badge.className = 'pill pill-medium';
        badge.textContent = L('⚠️ Consigliata ora', '⚠️ Calibration due');
        $('#pcCalibSub').textContent = L(`Sono passati più di ${cal.calibrationIntervalDays} giorni dall'ultima calibrazione.`, `More than ${cal.calibrationIntervalDays} days since your last calibration.`);
      } else {
        box.classList.remove('due');
        badge.className = 'pill pill-low';
        badge.textContent = L('✅ In regola', '✅ Up to date');
        const rem = Math.max(1, cal.calibrationIntervalDays - (cal.daysSince || 0));
        $('#pcCalibSub').textContent = L(`Prossima calibrazione consigliata tra circa ${rem} giorni.`, `Next recommended calibration in ~${rem} days.`);
      }
    } else {
      box.classList.remove('due');
      $('#pcCalibTitle').textContent = isIt() ? 'Ultima calibrazione: mai registrata' : 'Last calibration: never logged';
      badge.className = 'pill';
      badge.textContent = isIt() ? 'ℹ️ Non tracciata' : 'ℹ️ Not tracked';
      $('#pcCalibSub').textContent = L('Premi "✅ Fatta Oggi" o "📅 Registra Data" per iniziare il monitoraggio.', 'Click "✅ Done Today" or "📅 Log Date / Note" to start tracking.');
    }

    const histBox = $('#pcCalibHistory');
    const hist = cal.history || [];
    if (hist.length === 0) {
      histBox.innerHTML = '';
    } else {
      histBox.innerHTML = hist.slice(0, 6).map(h => {
        const dt = new Date(`${h.date}T12:00:00`).toLocaleDateString(isIt() ? 'it-IT' : 'en-US');
        const hp = h.healthPct !== null && h.healthPct !== undefined ? L(` • Salute ${h.healthPct}%`, ` • Health ${h.healthPct}%`) : '';
        const cyc = h.cycleCount ? L(` • ${h.cycleCount} cicli`, ` • ${h.cycleCount} cycles`) : '';
        return `
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:5px 8px; margin-top:4px; border-radius:7px; background:var(--surface); border:1px solid var(--border); font-size:11.5px;">
            <div style="min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
              <strong>${dt}</strong>${hp}${cyc}${h.note ? ` — <span style="color:var(--text-2);">${esc(h.note)}</span>` : ''}
            </div>
            <button class="btn btn-ghost btn-sm" style="padding:1px 5px;" data-del-calib="${esc(h.id)}" title="${L('Rimuovi voce', 'Remove entry')}">✕</button>
          </div>
        `;
      }).join('');

      histBox.querySelectorAll('[data-del-calib]').forEach(b => b.addEventListener('click', async () => {
        const res = await api(`/api/pc/calibration/${encodeURIComponent(b.dataset.delCalib)}`, { method: 'DELETE' });
        if (res && res.ok) {
          if (appState.pc.snapshot) appState.pc.snapshot.calibration = res.calibration;
          renderPcCalibration(res.calibration);
          toast(L('🗑️ Voce calibrazione rimossa', '🗑️ Calibration entry removed'));
        }
      }));
    }
  }

  function renderPcPanel() {
    const snap = appState.pc.snapshot;
    if (!snap) return;

    // 1. Battery Hero
    const b = snap.battery || {};
    const statusPill = $('#pcBatStatusPill');
    statusPill.textContent = b.statusText || 'N/D';
    statusPill.className = `pill ${b.statusKind === 'charging' ? 'pill-low' : (b.statusKind === 'ac' ? 'pill-accent' : (b.statusKind === 'low' ? 'pill-high' : ''))}`;

    if (b.present) {
      const pct = Math.max(0, Math.min(100, Number(b.percent) || 0));
      $('#pcBatPct').textContent = `${pct}%`;
      const fill = $('#pcBatFill');
      fill.style.width = `${pct}%`;
      fill.className = `bat-fill ${b.statusKind === 'ac' ? 'ac' : (pct <= 20 ? 'low' : (pct <= 45 ? 'warn' : ''))}`;

      let subParts = [];
      if (b.estimatedRunMin > 0 && !b.powerOnline) {
        const rh = Math.floor(b.estimatedRunMin / 60);
        const rm = b.estimatedRunMin % 60;
        subParts.push(`${L('Autonomia stimata', 'Estimated runtime')}: ${rh > 0 ? `${rh}h ` : ''}${rm}m`);
      }
      if (b.manufacturer) subParts.push(b.manufacturer);
      if (b.batteryName) subParts.push(b.batteryName);
      $('#pcBatSubInfo').textContent = subParts.length ? subParts.join(' • ') : L('Batteria rilevata e attiva', 'Battery detected and active');
    } else {
      $('#pcBatPct').textContent = 'AC';
      $('#pcBatFill').style.width = '100%';
      $('#pcBatFill').className = 'bat-fill ac';
      $('#pcBatSubInfo').textContent = L('Nessuna batteria interna rilevata', 'No internal battery detected');
    }

    $('#pcBatHealth').textContent = b.healthPct !== null && b.healthPct !== undefined ? `${b.healthPct}%` : 'N/D';
    $('#pcBatHealth').style.color = (b.healthPct !== null && b.healthPct < 75) ? 'var(--amber)' : 'var(--green)';
    $('#pcBatWear').textContent = b.wearPct !== null && b.wearPct !== undefined ? `${b.wearPct}%` : 'N/D';
    $('#pcBatCycles').textContent = b.cycleCount > 0 ? String(b.cycleCount) : (b.hasXmlData ? L('0 / N/D', '0 / N/A') : '--');

    if (b.designCapacityMwh > 0 && b.fullChargeCapacityMwh > 0) {
      $('#pcBatCap').textContent = `${(b.fullChargeCapacityMwh / 1000).toFixed(1)} / ${(b.designCapacityMwh / 1000).toFixed(1)} Wh`;
    } else {
      $('#pcBatCap').textContent = 'N/D';
    }
    $('#pcBatVolt').textContent = b.voltageMv > 0 ? `${(b.voltageMv / 1000).toFixed(2)} V` : 'N/D';
    $('#pcBatChem').textContent = [b.chemistry, b.batteryName].filter(Boolean).join(' • ') || 'N/D';

    // Battery capacity history trend
    const trendBox = $('#pcBatTrendBars');
    const hist = b.capacityHistory || [];
    if (hist.length === 0) {
      trendBox.innerHTML = `<div style="font-size:11.5px; color:var(--muted); margin:auto;">${L('Storico capacità non ancora disponibile (genera un Battery Report).', 'Capacity history not available yet (generate a Battery Report).')}</div>`;
      $('#pcBatHistRange').textContent = L('Nessuno storico', 'No history');
    } else {
      $('#pcBatHistRange').textContent = `${hist[0].date} → ${hist[hist.length - 1].date}`;
      trendBox.innerHTML = hist.map(pt => {
        const h = Math.max(12, Math.min(100, Math.round(pt.healthPct)));
        const shortDt = pt.date.slice(5);
        return `
          <div class="bat-trend-col" title="${pt.date}: ${pt.healthPct}% (${(pt.fullChargeMwh / 1000).toFixed(1)} / ${(pt.designMwh / 1000).toFixed(1)} Wh)">
            <div style="font-size:9.5px; color:var(--text-2);">${Math.round(pt.healthPct)}%</div>
            <div class="bat-trend-bar" style="height:${h}%"></div>
            <div class="bat-trend-lbl">${esc(shortDt)}</div>
          </div>
        `;
      }).join('');
    }

    // 2. Calibration
    renderPcCalibration(snap.calibration);

    // 3. Reports status
    const reps = snap.reports || {};
    const fmtRep = (obj, fname) => obj && obj.exists
      ? `Desktop\\${fname} • ${L('Aggiornato', 'Updated')} ${new Date(obj.mtime).toLocaleString(isIt() ? 'it-IT' : 'en-US')}`
      : `Desktop\\${fname} • ${L('non ancora generato', 'not generated yet')}`;
    $('#lblRepBattery').textContent = fmtRep(reps.battery, 'battery-report.html');
    $('#lblRepSleep').textContent = fmtRep(reps.sleepstudy, 'sleepstudy-report.html');
    $('#lblRepEnergy').textContent = fmtRep(reps.energy, 'energy-report.html');
    $('#btnOpenRepBattery').disabled = !(reps.battery && reps.battery.exists);
    $('#btnOpenRepSleep').disabled = !(reps.sleepstudy && reps.sleepstudy.exists);
    $('#btnOpenRepEnergy').disabled = !(reps.energy && reps.energy.exists);

    // 4. System Telemetry
    const sys = snap.system || {};
    $('#pcHostnameLbl').textContent = sys.hostname || 'PC';
    $('#pcOsLbl').textContent = sys.osCaption || 'Windows';
    $('#pcUptimePill').textContent = `⏱️ Uptime: ${fmtUptime(sys.uptimeSec)}`;
    $('#pcFastBootWarn').style.display = sys.fastStartupWarn ? 'inline-flex' : 'none';

    const cpuLoad = Math.max(0, Math.min(100, Number(sys.cpuLoadPct) || 0));
    $('#pcCpuName').textContent = `⚙️ ${sys.cpuName || 'CPU'} (${sys.cpuCores || '?'}C/${sys.cpuThreads || '?'}T)`;
    $('#pcCpuPct').textContent = `${cpuLoad}%`;
    $('#pcCpuBar').style.width = `${cpuLoad}%`;
    $('#pcCpuBar').className = `sys-meter-fill ${cpuLoad >= 85 ? 'high' : (cpuLoad >= 65 ? 'warn' : '')}`;

    const ramPct = Math.max(0, Math.min(100, Number(sys.ramPct) || 0));
    $('#pcRamText').textContent = `${sys.ramUsedGb} / ${sys.ramTotalGb} GB (${ramPct}%)`;
    $('#pcRamBar').style.width = `${ramPct}%`;
    $('#pcRamBar').className = `sys-meter-fill ${ramPct >= 85 ? 'high' : (ramPct >= 70 ? 'warn' : '')}`;

    const disks = sys.disks || [];
    $('#pcDisksList').innerHTML = disks.map(d => {
      const p = Math.max(0, Math.min(100, Number(d.pct) || 0));
      const cls = p >= 88 ? 'high' : (p >= 75 ? 'warn' : '');
      return `
        <div class="sys-meter-row">
          <div class="sys-meter-head">
            <span>💾 ${isIt() ? 'Disco' : 'Drive'} ${esc(d.letter)} ${d.label ? `(${esc(d.label)})` : ''}</span>
            <strong>${d.usedGb} / ${d.totalGb} GB • ${d.freeGb} GB ${isIt() ? 'liberi' : 'free'}</strong>
          </div>
          <div class="sys-meter-track"><div class="sys-meter-fill ${cls}" style="width:${p}%"></div></div>
        </div>
      `;
    }).join('');

    const net = sys.network || {};
    $('#pcNetworkBadges').innerHTML = [
      net.wifiName ? `<span class="pill pill-accent">📶 ${esc(net.wifiName)}${net.wifiSignal ? ` (${esc(net.wifiSignal)})` : ''}</span>` : '',
      net.lanIp ? `<span class="pill">🏠 LAN: ${esc(net.lanIp)}</span>` : '',
      net.tailscaleIp ? `<span class="pill pill-purple">🌐 Tailscale: ${esc(net.tailscaleIp)}</span>` : '',
      sys.lastBootIso ? `<span class="pill">🔄 Boot: ${new Date(sys.lastBootIso).toLocaleString(isIt() ? 'it-IT' : 'en-US')}</span>` : ''
    ].filter(Boolean).join('');

    // 5. Power Plans
    const plans = sys.powerPlans || [];
    const selPlan = $('#selPcPowerPlan');
    if (plans.length > 0) {
      selPlan.innerHTML = plans.map(p => `<option value="${esc(p.guid)}" ${p.active ? 'selected' : ''}>${p.active ? '⚡ ' : ''}${esc(p.name)}</option>`).join('');
    } else {
      selPlan.innerHTML = `<option value="">${L('(Nessun piano rilevato)', '(No power plan detected)')}</option>`;
    }
  }

  async function triggerPcReport(type) {
    const msgs = {
      battery: L('📊 Genero battery-report.html sul Desktop...', '📊 Generating battery-report.html on Desktop...'),
      sleepstudy: L('🌙 Genero sleepstudy-report.html (accetta eventuale UAC)...', '🌙 Generating sleepstudy-report.html (accept UAC)...'),
      energy: L('⚡ Energy Report (60s) in corso — accetta UAC e attendi...', '⚡ Energy Report (60s) running — accept UAC and wait...')
    };
    toast(msgs[type] || L('⏳ Generazione report...', '⏳ Generating report...'));
    const res = await api('/api/pc/report', { method: 'POST', body: { type, openAfter: true } });
    if (res && res.ok) {
      if (res.snapshot) {
        appState.pc.snapshot = res.snapshot;
        renderPcPanel();
        updateTopTabBadges();
      }
      toast(L(`✅ Report creato e aperto: ${res.path}`, `✅ Report created & opened: ${res.path}`));
    } else {
      toast(`⚠️ ${(res && res.error) || L('Errore generazione report', 'Report generation error')}`);
    }
  }

  $('#btnPcRefresh').addEventListener('click', () => { toast(L('🔄 Aggiorno telemetria PC & Batteria...', '🔄 Refreshing PC & Battery telemetry...')); loadPcStatus(true); });
  $('#btnPcGenBatteryTop').addEventListener('click', () => triggerPcReport('battery'));
  $('#btnPcGenSleepTop').addEventListener('click', () => triggerPcReport('sleepstudy'));
  $('#btnPcGenEnergyTop').addEventListener('click', () => triggerPcReport('energy'));
  $$('[data-gen-rep]').forEach(b => b.addEventListener('click', () => triggerPcReport(b.dataset.genRep)));
  $$('[data-open-rep]').forEach(b => b.addEventListener('click', async () => {
    const res = await api('/api/pc/report/open', { method: 'POST', body: { type: b.dataset.openRep } });
    if (!res || !res.ok) toast(`⚠️ ${(res && res.error) || L('Report non trovato', 'Report not found')}`);
  }));

  $('#btnCalibGuide').addEventListener('click', () => openModal('pcCalibGuideModal'));
  $('#btnCalibToday').addEventListener('click', async () => {
    const res = await api('/api/pc/calibration/log', { method: 'POST', body: { date: todayISO(), note: L('Calibrazione completata', 'Calibration completed') } });
    if (res && res.ok) {
      if (appState.pc.snapshot) appState.pc.snapshot.calibration = res.calibration;
      renderPcCalibration(res.calibration);
      toast(L('✅ Calibrazione batteria registrata per oggi!', '✅ Battery calibration logged for today!'));
    }
  });
  $('#btnCalibCustom').addEventListener('click', () => {
    $('#pcmDate').value = todayISO();
    $('#pcmNote').value = '';
    openModal('pcCalibModal');
    setTimeout(() => $('#pcmNote').focus(), 40);
  });
  $('#btnSaveCalibModal').addEventListener('click', async () => {
    const dt = $('#pcmDate').value || todayISO();
    const note = $('#pcmNote').value.trim();
    const res = await api('/api/pc/calibration/log', { method: 'POST', body: { date: dt, note } });
    if (res && res.ok) {
      if (appState.pc.snapshot) appState.pc.snapshot.calibration = res.calibration;
      renderPcCalibration(res.calibration);
      closeModal('pcCalibModal');
      toast(L('✅ Calibrazione salvata nel log!', '✅ Calibration saved to log!'));
    }
  });
  $('#selCalibInterval').addEventListener('change', async (e) => {
    const res = await api('/api/pc/calibration/settings', { method: 'PUT', body: { calibrationIntervalDays: Number(e.target.value) } });
    if (res && res.ok) {
      if (appState.pc.snapshot) appState.pc.snapshot.calibration = res.calibration;
      renderPcCalibration(res.calibration);
      toast(L(`📅 Promemoria calibrazione: ogni ${e.target.value} giorni`, `📅 Calibration reminder: every ${e.target.value} days`));
    }
  });

  $('#btnApplyPowerPlan').addEventListener('click', async () => {
    const guid = $('#selPcPowerPlan').value;
    if (!guid) return;
    const res = await api('/api/pc/powerplan', { method: 'POST', body: { guid } });
    if (res && res.ok) {
      if (res.snapshot) { appState.pc.snapshot = res.snapshot; renderPcPanel(); }
      toast(L('⚡ Piano energetico applicato!', '⚡ Power plan applied!'));
    } else {
      toast(`⚠️ ${(res && res.error) || L('Errore cambio piano', 'Power plan error')}`);
    }
  });

  $$('[data-pctool]').forEach(b => b.addEventListener('click', async () => {
    const tool = b.dataset.pctool;
    if (tool === 'wake_diag') toast(L('🔍 Analizzo risvegli e timer Windows...', '🔍 Analyzing Windows wake sources & timers...'));
    const res = await api('/api/pc/tool', { method: 'POST', body: { tool } });
    if (res && res.ok) {
      if (tool === 'wake_diag') {
        $('#pcDiagTitle').textContent = res.title || L('🔍 Diagnostica Risvegli', '🔍 Wake Diagnostics');
        $('#pcDiagOutput').textContent = res.output || L('Nessun output.', 'No output.');
        openModal('pcDiagModal');
      } else if (res.message) {
        toast(res.message);
      }
    } else {
      toast(`⚠️ ${(res && res.error) || L('Errore esecuzione strumento', 'Tool execution error')}`);
    }
  }));
  $('#btnCopyPcDiag').addEventListener('click', () => {
    navigator.clipboard?.writeText($('#pcDiagOutput').textContent || '').catch(() => {});
    toast(L('📋 Copiato!', '📋 Copied!'));
  });

  async function loadPcProcesses() {
    try {
      const res = await api(`/api/pc/processes?sort=${encodeURIComponent(appState.pc.procSort || 'mem')}`);
      if (res && res.ok) {
        appState.pc.processes = res.processes || [];
        renderPcProcesses();
      }
    } catch {}
  }

  function renderPcProcesses() {
    const box = $('#pcProcsList');
    if (!box) return;
    const q = (appState.pc.procSearch || '').trim().toLowerCase();
    const list = (appState.pc.processes || []).filter(p => {
      if (!q) return true;
      return `${p.name} ${p.title || ''} ${p.pid}`.toLowerCase().includes(q);
    });
    if (list.length === 0) {
      box.innerHTML = `<div style="color:var(--muted); font-size:12px; text-align:center; padding:18px;">${isIt() ? 'Nessun processo trovato.' : 'No processes found.'}</div>`;
      return;
    }
    box.innerHTML = list.map(p => `
      <div class="proc-row">
        <div style="min-width:0;">
          <div class="proc-name" title="${esc(p.name)}">${esc(p.name)}.exe <span style="font-size:10.5px; color:var(--muted); font-weight:400;">PID ${p.pid}</span></div>
          ${p.title ? `<div class="proc-sub" title="${esc(p.title)}">${esc(p.title)}</div>` : ''}
        </div>
        <div class="proc-mem">${p.memMb.toFixed(1)} MB</div>
        <div class="proc-cpu">${p.cpuSec.toFixed(0)}s</div>
        <div>
          ${p.protected
            ? `<span class="pill" style="font-size:10px;" title="${L('Protetto', 'Protected')}">🔒</span>`
            : `<button class="btn btn-danger btn-sm" style="padding:2px 7px;" data-kill-pcproc="${p.pid}" data-proc-name="${esc(p.name)}" title="${L('Termina processo', 'Kill Process')}">💀</button>`
          }
        </div>
      </div>
    `).join('');

    box.querySelectorAll('[data-kill-pcproc]').forEach(b => b.addEventListener('click', async () => {
      const pid = Number(b.dataset.killPcproc);
      const pname = b.dataset.procName;
      if (!confirm(isIt() ? `Terminare il processo "${pname}.exe" (PID ${pid})?` : `Terminate process "${pname}.exe" (PID ${pid})?`)) return;
      const res = await api('/api/pc/processes/kill', { method: 'POST', body: { pid } });
      if (res && res.ok) {
        toast(L(`💀 ${pname}.exe (PID ${pid}) terminato`, `💀 ${pname}.exe (PID ${pid}) terminated`));
        setTimeout(loadPcProcesses, 300);
      } else {
        toast(`⚠️ ${(res && res.error) || 'Error'}`);
      }
    }));
  }

  $('#btnRefreshProcs').addEventListener('click', () => { toast(L('🔄 Aggiorno processi...', '🔄 Refreshing processes...')); loadPcProcesses(); });
  $('#pcProcSort').addEventListener('change', e => { appState.pc.procSort = e.target.value; loadPcProcesses(); });
  $('#pcProcSearch').addEventListener('input', e => { appState.pc.procSearch = e.target.value; renderPcProcesses(); });



  // ==========================================================================
  // MODULE 0: THE ONE GUI WEB EDITION (Ctrl+Win+Alt+A)
  // ==========================================================================
  const OG_KEY_ALIASES = {
    esc: 'escape', del: 'delete', ins: 'insert', return: 'enter', bs: 'backspace',
    wheelup: 'scrollup', wheeldown: 'scrolldown', mbutton: 'mclick', lbutton: 'lclick',
    rbutton: 'rclick', numpadadd: 'numpad+', numpadsub: 'numpad-', numpaddiv: 'numpad/',
    numpadmult: 'numpad*', numpaddot: 'numpad.', spazio: 'space'
  };

  function ogNormKey(k) {
    const s = String(k || '').trim().toLowerCase();
    return OG_KEY_ALIASES[s] || s;
  }

  function ogCanonicalizeHuman(str) {
    let s = String(str || '').trim().toLowerCase();
    if (s.startsWith('[hs]')) return 'hs:' + s.slice(4).trim();
    if (s.startsWith('hs:')) return 'hs:' + s.slice(3).trim();
    s = s.replace(/\(\~\)\s*|\*\s*/g, '').replace(/\b[lr]-/gi, '');
    if (s.includes('&')) {
      const p = s.split('&');
      return `${ogNormKey(p[0])}&${ogNormKey(p[1] || '')}`;
    }
    if (/^[\^!#<>~*$]/.test(s) && !s.includes('+')) {
      let c = false, a = false, sh = false, w = false, i = 0;
      while (i < s.length - 1) {
        const ch = s[i];
        if (ch === '^') c = true; else if (ch === '!') a = true; else if (ch === '+') sh = true; else if (ch === '#') w = true;
        else if ('<>*~$ '.includes(ch)) {} else break;
        i++;
      }
      return `${c ? 'ctrl+' : ''}${a ? 'alt+' : ''}${sh ? 'shift+' : ''}${w ? 'win+' : ''}${ogNormKey(s.slice(i))}`;
    }
    let c = false, a = false, sh = false, w = false, kp = '';
    for (const part of s.split('+')) {
      const t = part.trim();
      if (!t) continue;
      if (t === 'ctrl' || t === 'control') c = true;
      else if (t === 'alt') a = true;
      else if (t === 'shift') sh = true;
      else if (t === 'win' || t === 'lwin' || t === 'rwin') w = true;
      else kp = ogNormKey(t);
    }
    return `${c ? 'ctrl+' : ''}${a ? 'alt+' : ''}${sh ? 'shift+' : ''}${w ? 'win+' : ''}${kp}`;
  }

  function ogRenderKeycaps(entry) {
    if (entry.isHotstring) {
      return `<span class="og-hs-pill">HS · ${esc(entry.hk_trigger)}</span>`;
    }
    const disp = String(entry.hk_display || entry.hk_raw || '');
    if (disp.includes(' & ')) {
      const parts = disp.split(' & ');
      return parts.map(p => `<kbd class="og-kbd">${esc(p.trim())}</kbd>`).join('<span class="og-kbd-plus">&amp;</span>');
    }
    const clean = disp.replace(/^\(\~\)\s*/, '').replace(/^\*\s*/, '');
    const tokens = clean.split('+').map(s => s.trim()).filter(Boolean);
    if (tokens.length === 0) return `<kbd class="og-kbd">${esc(disp)}</kbd>`;
    return tokens.map(t => `<kbd class="og-kbd">${esc(t)}</kbd>`).join('<span class="og-kbd-plus">+</span>');
  }

  function ogContextPillClass(ctx) {
    const c = String(ctx || 'Global');
    if (c === 'VS Code') return 'pill-accent';
    if (c === 'Explorer' || c === 'Explorer/Dialog') return 'pill-medium';
    if (c === 'Obsidian') return 'pill-purple';
    if (c === 'Chrome' || c === 'Chrome (OBS)') return 'pill-low';
    if (c === 'Taskbar') return 'pill-break';
    return '';
  }

  function applyOneGuiSnapshot(res) {
    if (!res || !res.ok) return;
    const og = appState.onegui;
    og.entries = res.entries || [];
    og.folders = res.folders || [];
    og.conflictsCount = res.conflictsCount || 0;
    og.overlapsCount = res.overlapsCount || 0;
    og.disabledCount = res.disabledCount || 0;
    og.totalScripts = res.totalScripts || 0;
    og.totalAllUses = res.totalAllUses || 0;
    if (res.prefs) og.prefs = res.prefs;
    if (res.collapsed) og.collapsed = res.collapsed;
    renderOneGuiAll();
    updateTopTabBadges();
  }

  async function loadOneGuiData() {
    const res = await api('/api/onegui/data');
    if (res && res.ok) applyOneGuiSnapshot(res);
  }

  function ogParseSearch(raw) {
    const q = String(raw || '').trim();
    if (!q) return { mode: 'empty', raw: '' };
    if (/^key:/i.test(q)) {
      const val = q.slice(4).trim();
      return { mode: 'key', raw: val, canon: ogCanonicalizeHuman(val) };
    }
    if (/^hs:/i.test(q)) {
      return { mode: 'hs', raw: q.slice(3).trim().toLowerCase() };
    }
    return { mode: 'text', raw: q.toLowerCase(), canon: q.includes('+') ? ogCanonicalizeHuman(q) : '' };
  }

  function ogMatchesSearch(e, sObj) {
    if (sObj.mode === 'empty') return true;
    if (sObj.mode === 'key') return sObj.canon ? (e.hk_canonical === sObj.canon) : true;
    if (sObj.mode === 'hs') {
      if (!e.isHotstring) return false;
      if (!sObj.raw) return true;
      return `${e.hk_trigger} ${e.info} ${e.hs_body || ''} ${e.group}`.toLowerCase().includes(sObj.raw);
    }
    if (sObj.canon && e.hk_canonical === sObj.canon) return true;
    const hay = `${e.hk_display} ${e.hk_raw} ${e.info} ${e.moduleName} ${e.group} ${e.context} ${e.folderLabel} ${e.hs_body || ''}`.toLowerCase();
    return hay.includes(sObj.raw);
  }

  function ogGetNodeEntries() {
    const og = appState.onegui;
    const n = og.activeNode;
    if (n.kind === 'conflicts') return og.entries.filter(e => e.dupStatus === 'conflict');
    if (n.kind === 'overlaps') return og.entries.filter(e => e.dupStatus === 'overlap');
    if (n.kind === 'folder') return og.entries.filter(e => e.folderLabel === n.folderLabel);
    if (n.kind === 'file') return og.entries.filter(e => e.filePath === n.filePath);
    return og.entries;
  }

  function ogCompareEntries(a, b) {
    const p = appState.onegui.prefs;
    let cmp = 0;
    switch (p.cmdSort) {
      case 1: cmp = (a.info || '').localeCompare(b.info || ''); break;
      case 2: cmp = (a.hk_display || '').localeCompare(b.hk_display || ''); break;
      case 3: cmp = (a.uses || 0) - (b.uses || 0); break;
      case 4:
        cmp = (appState.onegui.activeNode.kind !== 'file')
          ? ((a.moduleName || '').localeCompare(b.moduleName || '') || (a.lineNum - b.lineNum))
          : (a.lineNum - b.lineNum);
        break;
      case 5: cmp = (a.context || '').localeCompare(b.context || ''); break;
      case 6: cmp = (a.moduleName || '').localeCompare(b.moduleName || ''); break;
      case 7: cmp = (a.isHotstring ? 1 : 0) - (b.isHotstring ? 1 : 0); break;
      case 8: cmp = (a.group || '').localeCompare(b.group || ''); break;
    }
    if (cmp === 0) cmp = (a.info || '').localeCompare(b.info || '');
    if (cmp === 0) cmp = (a.hk_display || '').localeCompare(b.hk_display || '');
    return p.cmdSortDesc ? -cmp : cmp;
  }

  function renderOneGuiHeader() {
    const og = appState.onegui;
    const badgeTxt = og.conflictsCount > 0 ? `⚠️ ${og.conflictsCount} ${isIt() ? 'conflitti' : 'conflicts'}` : (isIt() ? '✅ 0 conflitti' : '✅ 0 conflicts');
    const ovTxt = og.overlapsCount > 0 ? ` • 🔀 ${og.overlapsCount} ${isIt() ? 'condivise' : 'shared'}` : '';
    const disTxt = og.disabledCount > 0 ? ` • ⏸️ ${og.disabledCount} off` : '';
    $('#ogSubtitle').textContent = isIt() ? `${og.entries.length} comandi in ${og.totalScripts} file (${og.folders.length} cartelle) • ${og.totalAllUses} utilizzi • ${badgeTxt}${ovTxt}${disTxt}` : `${og.entries.length} commands across ${og.totalScripts} files (${og.folders.length} folders) • ${og.totalAllUses} total uses • ${badgeTxt}${ovTxt}${disTxt}`;
    const relBtn = $('#btnOgReload');
    if (relBtn) {
      relBtn.classList.toggle('btn-reload-pending', Boolean(og.reloadPending));
      relBtn.textContent = og.reloadPending ? L('🔄 Applica modifiche', '🔄 Apply changes') : T('og.reload', '🔄 Reload');
    }
    $('#ogActiveNodePill').textContent = (og.activeNode.kind === 'all') ? (isIt() ? 'Tutti' : 'All') : (og.activeNode.label || 'All');

    const cb = $('#btnOgConflicts');
    if (og.conflictsCount > 0) {
      cb.className = 'btn btn-danger btn-sm';
      cb.textContent = isIt() ? `⚠️ Conflitti (${og.conflictsCount})` : `⚠️ Conflicts (${og.conflictsCount})`;
    } else if (og.overlapsCount > 0) {
      cb.className = 'btn btn-sm';
      cb.textContent = isIt() ? `🔀 Condivise (${og.overlapsCount})` : `🔀 Shared (${og.overlapsCount})`;
    } else {
      cb.className = 'btn btn-sm';
      cb.textContent = isIt() ? '✅ 0 Conflitti' : '✅ 0 Conflicts';
    }

    $('#ogTreeSort').value = String(og.prefs.treeSort || 1);
    $('#ogCmdSort').value = String(og.prefs.cmdSort || 1);
    $('#btnOgSortDir').textContent = og.prefs.cmdSortDesc ? '↓ Desc' : '↑ Asc';
    const grpBtn = $('#btnOgGroupToggle');
    grpBtn.textContent = og.prefs.groupView ? T('og.groupsOn', '📂 Groups ON') : T('og.groupsOff', '📂 Groups OFF');
    grpBtn.className = og.prefs.groupView ? 'btn btn-primary btn-sm' : 'btn btn-sm';
  }

  function renderOneGuiSidebar() {
    const og = appState.onegui;
    const ts = og.prefs.treeSort || 1;

    const smarts = [
      { kind: 'all', key: 'all', icon: '🌐', label: isIt() ? 'Tutti i Comandi' : 'All Commands', count: og.entries.length, warn: false },
      ...(og.conflictsCount > 0 ? [{ kind: 'conflicts', key: 'conflicts', icon: '⚠️', label: isIt() ? 'Conflitti' : 'Conflicts', count: og.conflictsCount, warn: true }] : []),
      ...(og.overlapsCount > 0 ? [{ kind: 'overlaps', key: 'overlaps', icon: '🔀', label: isIt() ? 'Condivise' : 'Shared', count: og.overlapsCount, warn: false }] : [])
    ];

    $('#ogSmartNav').innerHTML = smarts.map(s => `
      <button class="nav-item ${og.activeNode.key === s.key ? 'active' : ''}" data-og-smart="${s.key}">
        <span class="nav-item-left"><span>${s.icon}</span><span class="nav-item-label">${esc(s.label)}</span></span>
        <span class="nav-badge ${s.warn ? 'overdue' : ''}">${s.count}</span>
      </button>
    `).join('');

    $('#ogSmartNav').querySelectorAll('[data-og-smart]').forEach(b => b.addEventListener('click', () => {
      const k = b.dataset.ogSmart;
      const item = smarts.find(x => x.key === k);
      if (item) {
        og.activeNode = { kind: item.kind, key: item.key, label: item.label };
        renderOneGuiAll();
      }
    }));

    const sortedFolders = [...og.folders].sort((a, b) => {
      if (ts === 2) return b.label.localeCompare(a.label);
      if (ts === 3) return b.entryCount - a.entryCount || a.label.localeCompare(b.label);
      if (ts === 4) return a.entryCount - b.entryCount || a.label.localeCompare(b.label);
      if (ts === 5) return b.totalUses - a.totalUses || a.label.localeCompare(b.label);
      if (ts === 6) return b.latestMod - a.latestMod || a.label.localeCompare(b.label);
      return a.key.localeCompare(b.key);
    });

    const treeEl = $('#ogFolderTree');
    treeEl.innerHTML = sortedFolders.map(f => {
      const fKey = `folder_${f.label}`;
      const isCol = Boolean(og.collapsedFolders[fKey]);
      const sortedScripts = [...f.scripts].sort((a, b) => {
        if (ts === 2) return b.fileName.localeCompare(a.fileName);
        if (ts === 3) return b.entryCount - a.entryCount || a.fileName.localeCompare(b.fileName);
        if (ts === 4) return a.entryCount - b.entryCount || a.fileName.localeCompare(b.fileName);
        if (ts === 5) return b.totalUses - a.totalUses || a.fileName.localeCompare(b.fileName);
        if (ts === 6) return b.mtime - a.mtime || a.fileName.localeCompare(b.fileName);
        return a.fileName.localeCompare(b.fileName);
      });

      return `
        <div class="og-tree-folder">
          <div class="og-folder-wrap">
            <button class="og-folder-row ${og.activeNode.key === fKey ? 'active' : ''}" data-og-folder="${esc(f.label)}" data-og-fkey="${esc(fKey)}">
              <span class="nav-item-left">
                <span data-og-ftoggle="${esc(fKey)}" style="opacity:0.7; width:12px;">${isCol ? '▶' : '▼'}</span>
                <span>📁</span>
                <span class="nav-item-label">${esc(f.label)}</span>
              </span>
              <span class="nav-badge">${f.entryCount}</span>
            </button>
            ${f.label.toLowerCase() !== 'core' && f.label.toLowerCase() !== 'root'
              ? `<button class="og-folder-add" data-og-newin="${esc(f.label)}" title="${isIt() ? `Crea nuovo file .ahk in ${f.label}` : `Create new .ahk file in ${f.label}`}">＋</button>`
              : ''}
          </div>
          ${isCol ? '' : `
            <div class="og-file-children">
              ${sortedScripts.map(sc => `
                <button class="og-file-row ${og.activeNode.key === sc.key ? 'active' : ''}"
                        data-og-file="${esc(sc.fullPath)}" data-og-fkey="${esc(sc.key)}" data-og-fname="${esc(sc.fileName)}">
                  <span class="nav-item-left"><span>📄</span><span class="nav-item-label">${esc(sc.fileName)}</span></span>
                  <span class="nav-badge">${ts === 5 ? `🔥${sc.totalUses}` : sc.entryCount}</span>
                </button>
              `).join('')}
            </div>
          `}
        </div>
      `;
    }).join('');

    treeEl.querySelectorAll('[data-og-ftoggle]').forEach(el => el.addEventListener('click', (e) => {
      e.stopPropagation();
      const fk = el.dataset.ogFtoggle;
      og.collapsedFolders[fk] = !og.collapsedFolders[fk];
      renderOneGuiSidebar();
    }));
    treeEl.querySelectorAll('[data-og-newin]').forEach(b => b.addEventListener('click', (e) => { e.stopPropagation(); openOgNewScriptModal(b.dataset.ogNewin); }));
    treeEl.querySelectorAll('[data-og-folder]').forEach(b => b.addEventListener('click', () => {
      og.activeNode = { kind: 'folder', key: b.dataset.ogFkey, label: `📁 ${b.dataset.ogFolder}`, folderLabel: b.dataset.ogFolder };
      renderOneGuiAll();
    }));
    treeEl.querySelectorAll('[data-og-file]').forEach(b => b.addEventListener('click', () => {
      og.activeNode = { kind: 'file', key: b.dataset.ogFkey, label: `📄 ${b.dataset.ogFname}`, filePath: b.dataset.ogFile };
      renderOneGuiAll();
    }));
  }

  function ogCommandRowHtml(e, isSingleFile) {
    const og = appState.onegui;
    const isSel = og.selectedId === e.id;
    const isEn = e.enabled !== false;
    const clsExtra = [
      !isEn ? 'is-disabled' : '',
      e.dupStatus === 'conflict' ? 'is-conflict' : (e.dupStatus === 'overlap' ? 'is-overlap' : '')
    ].filter(Boolean).join(' ');
    const dupBadge = !isEn
      ? `<span class="pill">OFF</span>`
      : (e.dupStatus === 'conflict'
          ? `<span class="pill pill-high">${L('⚠️ Conflitto', '⚠️ Conflict')}</span>`
          : (e.dupStatus === 'overlap' ? `<span class="pill pill-medium">${L('🔀 Condivisa', '🔀 Shared')}</span>` : ''));
    const fileLabel = isSingleFile ? `${isIt() ? 'Riga' : 'Line'} ${e.lineNum}` : `${e.moduleName}.ahk:${e.lineNum}`;
    const ctxCls = ogContextPillClass(e.context);

    return `
      <div class="og-cmd-row ${isSel ? 'selected' : ''} ${clsExtra}" data-og-id="${esc(e.id)}">
        <div class="og-keys-cell">${ogRenderKeycaps(e)}</div>
        <div class="og-desc-cell">
          <div class="og-desc-title" title="${esc(e.info)}">${esc(e.info)}</div>
          <div class="og-desc-sub">
            <span>${esc(fileLabel)}</span>
            ${!og.prefs.groupView ? `<span>• ${esc(e.group)}</span>` : ''}
            ${e.hs_body ? `<span style="font-family:Consolas,monospace; opacity:0.85;">→ ${esc(e.hs_body)}</span>` : ''}
            ${dupBadge}
          </div>
        </div>
        <div class="og-meta-cell">
          <span class="pill ${ctxCls}">${esc(e.context)}</span>
          <span class="pill" title="${L('Utilizzi registrati', 'Recorded uses')}">${e.uses > 0 ? `🔥 ${e.uses}` : '0'}</span>
        </div>
        <div class="og-actions-cell">
          <button class="btn btn-primary btn-sm" style="padding:3px 8px;" data-og-act="launch" data-og-eid="${esc(e.id)}" ${!isEn ? 'disabled' : ''} title="${L('Lancia comando', 'Launch command')}">🚀</button>
          <button class="btn btn-ghost btn-sm" style="padding:3px 7px;" data-og-act="code" data-og-eid="${esc(e.id)}" title="${L('Apri in VS Code', 'Open in VS Code')}">💻</button>
          <button class="btn btn-ghost btn-sm" style="padding:3px 7px;" data-og-act="rebind" data-og-eid="${esc(e.id)}" title="${L('Cambia scorciatoia', 'Rebind shortcut')}">⌨️</button>
          <button class="btn btn-ghost btn-sm" style="padding:3px 7px;" data-og-act="desc" data-og-eid="${esc(e.id)}" title="${L('Modifica descrizione', 'Edit description')}">✏️</button>
          <button class="btn btn-ghost btn-sm" style="padding:3px 7px;" data-og-act="copy" data-og-eid="${esc(e.id)}" title="${L('Copia hotkey', 'Copy hotkey')}">📋</button>
          <label class="og-switch" title="${isEn ? L('Disabilita comando', 'Disable command') : L('Riabilita comando', 'Re-enable command')}">
            <input type="checkbox" ${isEn ? 'checked' : ''} data-og-toggle="${esc(e.id)}" />
            <span class="og-switch-track"></span>
          </label>
        </div>
      </div>
    `;
  }

  function renderOneGuiList() {
    const og = appState.onegui;
    const base = ogGetNodeEntries();
    const sObj = ogParseSearch(og.search);
    const isSingleFile = og.activeNode.kind === 'file';
    const stF = og.statusFilter || 'all';
    const filtered = base.filter(e => {
      if (stF === 'on' && e.enabled === false) return false;
      if (stF === 'off' && e.enabled !== false) return false;
      return ogMatchesSearch(e, sObj);
    });

    const container = $('#ogListContainer');
    $('#ogFooterCount').textContent = isIt() ? `Mostrati: ${filtered.length} / ${base.length} comandi` : `Showing: ${filtered.length} / ${base.length} commands`;

    if (filtered.length === 0) {
      og.visibleEntries = [];
      if (sObj.mode === 'key' && sObj.raw) {
        container.innerHTML = `
          <div class="og-free-card">
            <div style="font-size:32px;">✅</div>
            <div style="font-size:15px; font-weight:700; color:var(--green);">${L('Combinazione LIBERA!', 'Shortcut is FREE!')}</div>
            <div style="font-size:13px; color:var(--text-2);">${L(`Nessun comando attivo usa <strong>${esc(sObj.raw)}</strong> nella suite.`, `No active command uses <strong>${esc(sObj.raw)}</strong> in the suite.`)}</div>
          </div>
        `;
      } else {
        container.innerHTML = `<div class="empty-state"><div style="font-size:28px; margin-bottom:8px;">🔍</div><div>${L('Nessun comando corrisponde alla ricerca.', 'No commands match your search.')}</div></div>`;
      }
      return;
    }

    const useFlat = !og.prefs.groupView || og.activeNode.kind === 'conflicts' || og.activeNode.kind === 'overlaps';
    const visibleOrdered = [];

    if (useFlat) {
      const sorted = [...filtered].sort((a, b) => {
        if (og.activeNode.kind === 'conflicts' || og.activeNode.kind === 'overlaps') {
          return `${a.hk_canonical}|${a.context}`.localeCompare(`${b.hk_canonical}|${b.context}`);
        }
        return ogCompareEntries(a, b);
      });
      visibleOrdered.push(...sorted);
      container.innerHTML = `<div class="og-group-block">${sorted.map(e => ogCommandRowHtml(e, isSingleFile)).join('')}</div>`;
    } else {
      const groupsMap = new Map();
      for (const e of filtered) {
        const gName = e.group || L('Senza gruppo', 'Ungrouped');
        if (!groupsMap.has(gName)) groupsMap.set(gName, { name: gName, items: [], totalUses: 0, firstLine: e.lineNum });
        const g = groupsMap.get(gName);
        g.items.push(e);
        g.totalUses += (e.uses || 0);
        if (e.lineNum < g.firstLine) g.firstLine = e.lineNum;
      }

      const groupsArr = Array.from(groupsMap.values()).sort((a, b) => {
        if (og.prefs.cmdSort === 3) {
          const d = a.totalUses - b.totalUses;
          return og.prefs.cmdSortDesc ? -d : d;
        }
        if (og.prefs.cmdSort === 4 && isSingleFile) {
          const d = a.firstLine - b.firstLine;
          return og.prefs.cmdSortDesc ? -d : d;
        }
        const d = a.name.localeCompare(b.name);
        return (og.prefs.cmdSort === 8 && og.prefs.cmdSortDesc) ? -d : d;
      });

      container.innerHTML = groupsArr.map((g, idx) => {
        const stateKey = `${og.activeNode.key}_${g.name}`;
        const isCollapsed = (sObj.mode === 'empty') ? Boolean(og.collapsed[stateKey]) : false;
        const sortedItems = [...g.items].sort(ogCompareEntries);
        if (!isCollapsed) visibleOrdered.push(...sortedItems);
        return `
          <div class="og-group-block">
            <div class="og-group-head" data-og-grpkey="${esc(stateKey)}">
              <span>${isCollapsed ? '▶' : '▼'}  [${idx + 1}] ${esc(g.name)}</span>
              <span class="nav-badge">${sortedItems.length}</span>
            </div>
            ${isCollapsed ? '' : sortedItems.map(e => ogCommandRowHtml(e, isSingleFile)).join('')}
          </div>
        `;
      }).join('');
    }

    og.visibleEntries = visibleOrdered;
    if (!visibleOrdered.some(x => x.id === og.selectedId) && visibleOrdered.length > 0) {
      og.selectedId = visibleOrdered[0].id;
      const firstRow = container.querySelector(`[data-og-id="${CSS.escape(og.selectedId)}"]`);
      if (firstRow) firstRow.classList.add('selected');
    }

    // Bind Group collapse toggle
    container.querySelectorAll('[data-og-grpkey]').forEach(h => h.addEventListener('click', () => {
      const sk = h.dataset.ogGrpkey;
      og.collapsed[sk] = !og.collapsed[sk];
      api('/api/onegui/prefs', { method: 'PUT', body: { toggleCollapsedKey: sk, isCollapsed: og.collapsed[sk] } });
      renderOneGuiList();
    }));

    // Bind Row click + DoubleClick (Launch)
    container.querySelectorAll('[data-og-id]').forEach(row => {
      row.addEventListener('click', (ev) => {
        if (ev.target.closest('button, .og-switch, input')) return;
        og.selectedId = row.dataset.ogId;
        container.querySelectorAll('.og-cmd-row.selected').forEach(r => r.classList.remove('selected'));
        row.classList.add('selected');
      });
      row.addEventListener('dblclick', (ev) => {
        if (ev.target.closest('button, .og-switch, input')) return;
        const entry = og.entries.find(x => x.id === row.dataset.ogId);
        if (entry && entry.enabled !== false) ogLaunchEntry(entry);
      });
    });

    // Bind Elegant Enable/Disable Switch
    container.querySelectorAll('[data-og-toggle]').forEach(chk => chk.addEventListener('change', async (ev) => {
      ev.stopPropagation();
      const entry = og.entries.find(x => x.id === chk.dataset.ogToggle);
      if (!entry) return;
      const wantEnabled = chk.checked;
      const res = await api('/api/onegui/toggle', {
        method: 'POST',
        body: { filePath: entry.filePath, lineNum: entry.lineNum, enabled: wantEnabled, reloadAfter: false }
      });
      if (res && res.ok) {
        og.reloadPending = true;
        applyOneGuiSnapshot(res.snapshot);
        toast(wantEnabled
          ? L(`✅ Riattivato: ${entry.hk_display} — premi 🔄 Applica modifiche`, `✅ Enabled: ${entry.hk_display} — click 🔄 Apply changes`)
          : L(`⏸️ Disabilitato: ${entry.hk_display} — premi 🔄 Applica modifiche`, `⏸️ Disabled: ${entry.hk_display} — click 🔄 Apply changes`));
      } else {
        chk.checked = !wantEnabled;
        toast(`⚠️ ${(res && res.error) || L('Errore toggle comando', 'Toggle error')}`);
      }
    }));

    // Bind Row Action Buttons
    container.querySelectorAll('[data-og-act]').forEach(btn => btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const act = btn.dataset.ogAct;
      const entry = og.entries.find(x => x.id === btn.dataset.ogEid);
      if (!entry) return;
      og.selectedId = entry.id;
      if (act === 'launch') ogLaunchEntry(entry);
      else if (act === 'code') api('/api/onegui/open-vscode', { method: 'POST', body: { filePath: entry.filePath, lineNum: entry.lineNum } });
      else if (act === 'rebind') openOgRebindModal(entry);
      else if (act === 'desc') openOgDescModal(entry);
      else if (act === 'copy') { navigator.clipboard?.writeText(entry.hk_display).catch(() => {}); toast(L(`📋 Copiato: ${entry.hk_display}`, `📋 Copied: ${entry.hk_display}`)); }
      else if (act === 'disable') ogDisableEntry(entry);
    }));
  }

  function renderOneGuiAll() {
    renderOneGuiHeader();
    renderOneGuiSidebar();
    renderOneGuiList();
  }

  function ogGetSelectedEntry() {
    const og = appState.onegui;
    return og.visibleEntries.find(x => x.id === og.selectedId) || og.entries.find(x => x.id === og.selectedId) || null;
  }

  async function ogLaunchEntry(entry) {
    if (!entry) return toast(L('⚠️ Seleziona prima un comando!', '⚠️ Select a command first!'));
    toast(L(`🚀 Avvio: ${entry.hk_display}...`, `🚀 Launching: ${entry.hk_display}...`));
    await api('/api/onegui/launch', {
      method: 'POST',
      body: { hk_raw: entry.hk_raw, hk_display: entry.hk_display, context: entry.context }
    });
    setTimeout(loadOneGuiData, 500);
  }

  async function ogCapturePhysicalCombo(btnEl, promptMsg, onCaptured) {
    if (appState.onegui.capturing) return;
    appState.onegui.capturing = true;
    const oldTxt = btnEl ? btnEl.textContent : '';
    if (btnEl) btnEl.textContent = L('⏺ Premi tasti...', '⏺ Press keys...');
    toast(L('⌨️ Premi la combinazione fisica (anche Win / Rotellina) — Esc per annullare', '⌨️ Press physical key combo (Win / Wheel supported) — Esc to cancel'));
    try {
      const res = await api('/api/onegui/capture', { method: 'POST', body: { prompt: promptMsg } });
      if (res && res.ok && res.captured) {
        onCaptured(res.captured);
      } else if (res && res.timeout) {
        toast(L('ℹ️ Cattura scaduta', 'ℹ️ Capture timed out'));
      }
    } finally {
      appState.onegui.capturing = false;
      if (btnEl) btnEl.textContent = oldTxt;
    }
  }

  async function ogDisableEntry(entry, reloadAfter = true) {
    if (!confirm(L(`Vuoi disabilitare "${entry.hk_display}" in ${entry.moduleName}.ahk (riga ${entry.lineNum})?\nVerrà commentata con ';;; '.`, `Disable "${entry.hk_display}" in ${entry.moduleName}.ahk (line ${entry.lineNum})?\nIt will be commented with ';;; '.`))) return;
    const res = await api('/api/onegui/disable', {
      method: 'POST',
      body: { filePath: entry.filePath, lineNum: entry.lineNum, reloadAfter }
    });
    if (res && res.ok) {
      applyOneGuiSnapshot(res.snapshot);
      if ($('#ogConflictsModal').classList.contains('open')) renderOgConflictsModal();
      toast(L(`❌ Disabilitato in ${entry.moduleName}.ahk`, `❌ Disabled in ${entry.moduleName}.ahk`));
    } else {
      toast(`⚠️ ${(res && res.error) || L('Errore disabilitazione', 'Disable error')}`);
    }
  }

  // --- Conflict Manager Modal ---
  function renderOgConflictsModal() {
    const og = appState.onegui;
    const showOv = $('#chkOgShowOverlaps').checked;
    const list = og.entries.filter(e => e.dupStatus === 'conflict' || (showOv && e.dupStatus === 'overlap'))
      .sort((a, b) => `${a.dupStatus}|${a.hk_canonical}|${a.context}`.localeCompare(`${b.dupStatus}|${b.hk_canonical}|${b.context}`));

    $('#ogConfSummary').textContent = list.length === 0
      ? L(`✅ Nessun conflitto trovato nei ${og.entries.length} comandi attivi!`, `✅ No conflicts found across ${og.entries.length} active commands!`)
      : L(`⚠️ Conflitti reali: ${og.conflictsCount}  •  🔀 Condivise tra contesti: ${og.overlapsCount}`, `⚠️ Real conflicts: ${og.conflictsCount}  •  🔀 Context overlaps: ${og.overlapsCount}`);

    const box = $('#ogConflictsList');
    if (list.length === 0) {
      box.innerHTML = `<div class="og-free-card"><div style="font-size:28px;">✅</div><div style="font-weight:700; color:var(--green);">${L('Tutta la suite è priva di conflitti!', 'Your entire suite is conflict-free!')}</div></div>`;
      return;
    }

    box.innerHTML = list.map(e => `
      <div class="og-conflict-row">
        <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap; min-width:0; flex:1;">
          <span class="pill ${e.dupStatus === 'conflict' ? 'pill-high' : 'pill-medium'}">${e.dupStatus === 'conflict' ? L('⚠️ Conflitto', '⚠️ Conflict') : L('🔀 Condivisa', '🔀 Shared')}</span>
          <span class="og-keys-cell">${ogRenderKeycaps(e)}</span>
          <span class="pill ${ogContextPillClass(e.context)}">${esc(e.context)}</span>
          <div style="min-width:0;">
            <div style="font-weight:600; font-size:13px;">${esc(e.info)}</div>
            <div style="font-size:11px; color:var(--muted);">${esc(e.moduleName)}.ahk:${e.lineNum}</div>
          </div>
        </div>
        <div style="display:flex; gap:5px; flex-shrink:0;">
          <button class="btn btn-primary btn-sm" data-ogc-rebind="${esc(e.id)}">⌨️ ${L('Cambia', 'Rebind')}</button>
          <button class="btn btn-sm" data-ogc-code="${esc(e.id)}">💻</button>
          <button class="btn btn-danger btn-sm" data-ogc-dis="${esc(e.id)}">❌</button>
        </div>
      </div>
    `).join('');

    box.querySelectorAll('[data-ogc-rebind]').forEach(b => b.addEventListener('click', () => {
      const e = og.entries.find(x => x.id === b.dataset.ogcRebind);
      if (e) openOgRebindModal(e);
    }));
    box.querySelectorAll('[data-ogc-code]').forEach(b => b.addEventListener('click', () => {
      const e = og.entries.find(x => x.id === b.dataset.ogcCode);
      if (e) api('/api/onegui/open-vscode', { method: 'POST', body: { filePath: e.filePath, lineNum: e.lineNum } });
    }));
    box.querySelectorAll('[data-ogc-dis]').forEach(b => b.addEventListener('click', () => {
      const e = og.entries.find(x => x.id === b.dataset.ogcDis);
      if (e) ogDisableEntry(e, false);
    }));
  }

  // --- Rebind Modal ---
  function checkOgRebindConflictLive() {
    const e = appState.onegui.rebindEntry;
    if (!e) return;
    const val = $('#ogRbInput').value.trim();
    const out = $('#ogRbLiveCheck');
    if (!val) {
      out.style.color = 'var(--amber)';
      out.textContent = L('⚠️ Inserisci una scorciatoia valida.', '⚠️ Enter a valid shortcut.');
      return;
    }
    const candCanon = e.isHotstring ? `hs:${val.toLowerCase()}` : ogCanonicalizeHuman(val);
    const hits = appState.onegui.entries.filter(other =>
      !(other.filePath === e.filePath && other.lineNum === e.lineNum) &&
      other.hk_canonical === candCanon &&
      other.context === e.context
    );
    if (hits.length > 0) {
      out.style.color = 'var(--red)';
      out.textContent = L(`⚠️ CONFLITTO nel contesto ${e.context}: già usata in ${hits[0].moduleName}.ahk:${hits[0].lineNum} (${hits[0].info})`, `⚠️ CONFLICT in context ${e.context}: already used in ${hits[0].moduleName}.ahk:${hits[0].lineNum} (${hits[0].info})`);
    } else {
      out.style.color = 'var(--green)';
      out.textContent = L(`✅ Combinazione LIBERA nel contesto ${e.context}!`, `✅ Shortcut is FREE in context ${e.context}!`);
    }
  }

  function openOgRebindModal(entry) {
    appState.onegui.rebindEntry = entry;
    $('#ogRebindTitle').textContent = L(`⌨️ Cambia Scorciatoia — ${entry.moduleName}.ahk:${entry.lineNum}`, `⌨️ Rebind Shortcut — ${entry.moduleName}.ahk:${entry.lineNum}`);
    $('#ogRbCmdName').textContent = entry.info;
    $('#ogRbCmdMeta').textContent = L(`Attuale: ${entry.hk_display} • Contesto: ${entry.context} • ${entry.moduleName}.ahk:${entry.lineNum}`, `Current: ${entry.hk_display} • Context: ${entry.context} • ${entry.moduleName}.ahk:${entry.lineNum}`);
    $('#ogRbInputLbl').textContent = entry.isHotstring
      ? L('Nuovo trigger parola (es. !nuovo):', 'New hotstring trigger (e.g. !new):')
      : L('Nuova combinazione (es. Alt+Shift+Z oppure premi Cattura):', 'New key combo (e.g. Alt+Shift+Z or click Capture):');
    $('#ogRbInput').value = entry.isHotstring ? entry.hk_trigger : entry.hk_display;
    $('#btnOgRbCapture').style.display = entry.isHotstring ? 'none' : 'inline-flex';
    checkOgRebindConflictLive();
    openModal('ogRebindModal');
    setTimeout(() => $('#ogRbInput').focus(), 40);
  }

  // --- Edit Description Modal ---
  function openOgDescModal(entry) {
    appState.onegui.descEntry = entry;
    $('#ogDescMeta').textContent = `${entry.hk_display} • ${entry.moduleName}.ahk (${L('riga', 'line')} ${entry.lineNum})`;
    $('#ogDescInput').value = entry.rawInfo || entry.info || '';
    openModal('ogDescModal');
    setTimeout(() => { $('#ogDescInput').focus(); $('#ogDescInput').select(); }, 40);
  }

  function saveOgPrefs() {
    api('/api/onegui/prefs', { method: 'PUT', body: { prefs: appState.onegui.prefs } });
  }

  // Event listeners for OneGUI Web
  $('#ogSearch').addEventListener('input', e => { appState.onegui.search = e.target.value; renderOneGuiList(); });
  $('#btnOgClearSearch').addEventListener('click', () => { appState.onegui.search = ''; $('#ogSearch').value = ''; renderOneGuiList(); $('#ogSearch').focus(); });
  $('#btnOgCapture').addEventListener('click', () => {
    ogCapturePhysicalCombo($('#btnOgCapture'), L('⌨️ Premi la combinazione da cercare\n(Esc per annullare)', '⌨️ Press the key combo to search\n(Esc to cancel)'), (cap) => {
      appState.onegui.activeNode = { kind: 'all', key: 'all', label: 'Tutti' };
      appState.onegui.search = `key:${cap}`;
      $('#ogSearch').value = `key:${cap}`;
      renderOneGuiAll();
      $('#ogSearch').focus();
    });
  });

  $('#ogTreeSort').addEventListener('change', e => { appState.onegui.prefs.treeSort = Number(e.target.value) || 1; saveOgPrefs(); renderOneGuiSidebar(); });
  $('#ogCmdSort').addEventListener('change', e => { appState.onegui.prefs.cmdSort = Number(e.target.value) || 1; saveOgPrefs(); renderOneGuiList(); });
  $('#btnOgSortDir').addEventListener('click', () => { appState.onegui.prefs.cmdSortDesc = !appState.onegui.prefs.cmdSortDesc; saveOgPrefs(); renderOneGuiAll(); });
  $('#btnOgGroupToggle').addEventListener('click', () => { appState.onegui.prefs.groupView = !appState.onegui.prefs.groupView; saveOgPrefs(); renderOneGuiAll(); });

  $('#btnOgLaunchSel').addEventListener('click', () => ogLaunchEntry(ogGetSelectedEntry()));
  $('#btnOgEditSel').addEventListener('click', () => {
    const e = ogGetSelectedEntry();
    if (e) api('/api/onegui/open-vscode', { method: 'POST', body: { filePath: e.filePath, lineNum: e.lineNum } });
    else if (appState.onegui.activeNode.kind === 'file') api('/api/onegui/open-vscode', { method: 'POST', body: { filePath: appState.onegui.activeNode.filePath, lineNum: 1 } });
    else toast(L('⚠️ Seleziona prima un comando o un file!', '⚠️ Select a command or file first!'));
  });
  $('#btnOgDescSel').addEventListener('click', () => { const e = ogGetSelectedEntry(); if (e) openOgDescModal(e); else toast(L('⚠️ Seleziona prima un comando!', '⚠️ Select a command first!')); });
  $('#btnOgRebindSel').addEventListener('click', () => { const e = ogGetSelectedEntry(); if (e) openOgRebindModal(e); else toast(L('⚠️ Seleziona prima un comando!', '⚠️ Select a command first!')); });

  $('#btnOgConflicts').addEventListener('click', () => { renderOgConflictsModal(); openModal('ogConflictsModal'); });
  $('#chkOgShowOverlaps').addEventListener('change', renderOgConflictsModal);
  $('#btnOgConfReload').addEventListener('click', async () => { toast(L('🔄 Ricarico InfaHub-AHK...', '🔄 Reloading InfaHub-AHK...')); await api('/api/onegui/reload', { method: 'POST' }); setTimeout(loadOneGuiData, 800); });
  $$('#ogStatusFilter button').forEach(b => b.addEventListener('click', () => {
    appState.onegui.statusFilter = b.dataset.ogstat || 'all';
    $$('#ogStatusFilter button').forEach(x => x.classList.toggle('active', x === b));
    renderOneGuiList();
  }));
  $('#btnOgReload').addEventListener('click', async () => {
    appState.onegui.reloadPending = false;
    renderOneGuiHeader();
    toast(isIt() ? '🔄 Ricarico InfaHub-AHK...' : '🔄 Reloading InfaHub-AHK...');
    await api('/api/onegui/reload', { method: 'POST' });
    setTimeout(loadOneGuiData, 800);
  });

  function openOgNewScriptModal(preFolder = 'modules') {
    const existing = new Set(['modules', 'private']);
    for (const f of (appState.onegui.folders || [])) {
      const low = String(f.label || '').toLowerCase();
      if (low && low !== 'core' && low !== 'root') existing.add(low === 'modules' ? 'modules' : (low === 'private' ? 'private' : f.label));
    }
    const sel = $('#nsFolderSel');
    const preLow = String(preFolder || 'modules').toLowerCase();
    const targetVal = preLow === 'modules' ? 'modules' : (preLow === 'private' ? 'private' : preFolder);
    if (targetVal && targetVal.toLowerCase() !== 'core') existing.add(targetVal);
    sel.innerHTML = Array.from(existing).map(f => `<option value="${esc(f)}" ${f.toLowerCase() === preLow ? 'selected' : ''}>📁 ${esc(f)}</option>`).join('');
    $('#nsNewFolderIn').value = '';
    $('#nsFileNameIn').value = '';
    $('#nsGroupIn').value = '';
    $('#nsAutoIncludeChk').checked = true;
    $('#nsOpenCodeChk').checked = true;
    openModal('ogNewScriptModal');
    setTimeout(() => $('#nsFileNameIn').focus(), 40);
  }

  $('#btnOgNewScript')?.addEventListener('click', () => openOgNewScriptModal('modules'));
  $('#nsFileNameIn')?.addEventListener('keydown', e => { if (e.key === 'Enter') $('#btnOgCreateScriptSave').click(); });
  $('#btnOgCreateScriptSave')?.addEventListener('click', async () => {
    const customFolder = $('#nsNewFolderIn').value.trim();
    const folder = customFolder || $('#nsFolderSel').value || 'modules';
    const fileName = $('#nsFileNameIn').value.trim();
    if (!fileName) return toast(isIt() ? '⚠️ Inserisci il nome del file .ahk' : '⚠️ Enter a script filename');
    if (folder.toLowerCase() === 'core') return toast(isIt() ? '⚠️ La cartella Core è protetta!' : '⚠️ The Core folder is protected!');
    const res = await api('/api/onegui/create-script', {
      method: 'POST',
      body: {
        folder,
        fileName,
        groupName: $('#nsGroupIn').value.trim(),
        autoInclude: $('#nsAutoIncludeChk').checked,
        openInCode: $('#nsOpenCodeChk').checked,
        reloadAfter: $('#nsAutoIncludeChk').checked
      }
    });
    if (res && res.ok) {
      if (res.snapshot) applyOneGuiSnapshot(res.snapshot);
      closeModal('ogNewScriptModal');
      toast(isIt() ? `✅ Creato e importato: ${res.relPath}` : `✅ Created & imported: ${res.relPath}`);
    } else {
      toast(`⚠️ ${(res && res.error) || 'Error creating script'}`);
    }
  });

  $('#btnOgImportAhk')?.addEventListener('click', async () => { toast(isIt() ? '📥 Seleziona lo script .ahk...' : '📥 Select an .ahk script...'); await api('/api/onegui/import-ahk', { method: 'POST' }); });
  $('#btnOgShutdownAll')?.addEventListener('click', async () => {
    if (!confirm(isIt() ? 'Chiudere completamente InfaHub-AHK (AHK + WebUI + Server)?' : 'Shut down InfaHub-AHK completely (AHK + WebUI + Server)?')) return;
    await api('/api/onegui/shutdown-all', { method: 'POST' });
    window.close();
  });
  $('#btnOgDocs').addEventListener('click', () => api('/api/open', { method: 'POST', body: { url: 'https://www.autohotkey.com/docs/v2' } }));
  $('#btnOgClassic').addEventListener('click', () => { toast(isIt() ? '🪟 Apro InfaHub-AHK Classica...' : '🪟 Opening InfaHub-AHK Classic...'); api('/api/onegui/open-classic', { method: 'POST' }); });

  $('#ogRbInput').addEventListener('input', checkOgRebindConflictLive);
  $('#ogRbInput').addEventListener('keydown', e => { if (e.key === 'Enter') $('#btnOgRbSave').click(); });
  $('#btnOgRbCapture').addEventListener('click', () => {
    ogCapturePhysicalCombo($('#btnOgRbCapture'), L('⌨️ Premi la NUOVA combinazione desiderata\n(Esc per annullare)', '⌨️ Press the NEW key combination\n(Esc to cancel)'), (cap) => {
      $('#ogRbInput').value = cap;
      checkOgRebindConflictLive();
      $('#ogRbInput').focus();
    });
  });
  $('#btnOgRbSave').addEventListener('click', async () => {
    const entry = appState.onegui.rebindEntry;
    if (!entry) return;
    const newCombo = $('#ogRbInput').value.trim();
    if (!newCombo) return toast(L('⚠️ Inserisci una combinazione', '⚠️ Enter a key combination'));
    const res = await api('/api/onegui/rebind', {
      method: 'PUT',
      body: { filePath: entry.filePath, lineNum: entry.lineNum, newCombo, isHotstring: entry.isHotstring }
    });
    if (res && res.ok) {
      applyOneGuiSnapshot(res.snapshot);
      closeModal('ogRebindModal');
      if ($('#ogConflictsModal').classList.contains('open')) renderOgConflictsModal();
      toast(L(`✅ Scorciatoia aggiornata in ${entry.moduleName}.ahk! Premi 🔄 Ricarica per applicare.`, `✅ Shortcut updated in ${entry.moduleName}.ahk! Click 🔄 Reload to apply.`));
    } else {
      toast(`⚠️ ${(res && res.error) || L('Errore salvataggio', 'Save error')}`);
    }
  });

  $('#ogDescInput').addEventListener('keydown', e => { if (e.key === 'Enter') $('#btnOgDescSave').click(); });
  $('#btnOgDescSave').addEventListener('click', async () => {
    const entry = appState.onegui.descEntry;
    if (!entry) return;
    const res = await api('/api/onegui/edit-desc', {
      method: 'PUT',
      body: { filePath: entry.filePath, lineNum: entry.lineNum, newDesc: $('#ogDescInput').value }
    });
    if (res && res.ok) {
      applyOneGuiSnapshot(res.snapshot);
      closeModal('ogDescModal');
      toast(L('✅ Descrizione aggiornata!', '✅ Description updated!'));
    } else {
      toast(`⚠️ ${(res && res.error) || L('Errore salvataggio', 'Save error')}`);
    }
  });

  // Keyboard navigation inside Web OneGUI (Ctrl+F, Ctrl+K, Ctrl+E, ArrowUp/Down, Enter)
  document.addEventListener('keydown', e => {
    if (appState.activeApp !== 'onegui') return;
    if (document.querySelector('.modal-backdrop.open')) return;

    if (e.ctrlKey && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      $('#ogSearch').focus();
      $('#ogSearch').select();
      return;
    }
    if (e.ctrlKey && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      $('#btnOgCapture').click();
      return;
    }
    if (e.ctrlKey && e.key.toLowerCase() === 'e') {
      e.preventDefault();
      $('#btnOgEditSel').click();
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const vis = appState.onegui.visibleEntries;
      if (!vis.length) return;
      e.preventDefault();
      const curIdx = vis.findIndex(x => x.id === appState.onegui.selectedId);
      const nextIdx = e.key === 'ArrowDown'
        ? (curIdx < vis.length - 1 ? curIdx + 1 : 0)
        : (curIdx > 0 ? curIdx - 1 : vis.length - 1);
      appState.onegui.selectedId = vis[nextIdx].id;
      const cont = $('#ogListContainer');
      cont.querySelectorAll('.og-cmd-row.selected').forEach(r => r.classList.remove('selected'));
      const targetRow = cont.querySelector(`[data-og-id="${CSS.escape(appState.onegui.selectedId)}"]`);
      if (targetRow) {
        targetRow.classList.add('selected');
        targetRow.scrollIntoView({ block: 'nearest' });
      }
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.altKey) {
      const entry = ogGetSelectedEntry();
      if (entry) {
        e.preventDefault();
        ogLaunchEntry(entry);
      }
    }
  });


  // ==========================================================================
  // MODULE 7: SETTINGS, BILINGUAL I18N (IT/EN), DEPS CHECKLIST & ABOUT (v4.0)
  // ==========================================================================
  async function loadAppSettings() {
    try {
      const res = await api('/api/settings');
      if (res && res.ok) {
        appState.settings = Object.assign(appState.settings, res.settings || {});
        if (res.author) appState.author = res.author;
        if (res.version) { appState.version = res.version; if ($('#lblHubVersion')) $('#lblHubVersion').textContent = `v${res.version}`; updateBackupFilenamePreview(); }
        if (window.HubI18n) window.HubI18n.setLang(appState.settings.language || 'auto');
        applyAppTheme(appState.settings.theme || 'dark');
        applySettingsForm();
        applyHubToastPosition();
        renderNotifSoundsPanel();
        renderJellyfin();
      }
    } catch {}
  }

  function applyAppTheme(theme) {
    const t = (theme === 'light') ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', t);
    const btn = $('#btnQuickTheme');
    if (btn) {
      btn.textContent = t === 'light' ? '☀️' : '🌙';
      btn.title = t === 'light'
        ? (isIt() ? 'Tema Chiaro attivo — clicca per Scuro' : 'Light Theme active — click for Dark')
        : (isIt() ? 'Tema Scuro attivo — clicca per Chiaro' : 'Dark Theme active — click for Light');
    }
    const sel = $('#setThemeSel');
    if (sel) sel.value = t;
  }

  function applySettingsForm() {
    const s = appState.settings;
    if ($('#setLangSel')) $('#setLangSel').value = s.language || 'auto';
    if ($('#setThemeSel')) $('#setThemeSel').value = s.theme || 'dark';
    if ($('#setMediaSrvName')) $('#setMediaSrvName').value = s.mediaServerName || 'Jellyfin';
    if ($('#setShowMediaSrv')) $('#setShowMediaSrv').checked = s.showMediaServerCard !== false;
    if ($('#setObsVault')) $('#setObsVault').value = s.obsidianVault || '';
    if ($('#setObsRoot')) $('#setObsRoot').value = s.obsidianRoot || '';
    if ($('#setObsInbox')) $('#setObsInbox').value = s.obsidianInboxSub || '00 - Inbox';
    if ($('#setObsJournal')) $('#setObsJournal').value = s.obsidianJournalSub || '05 - Journal\\Day Notes';
  }

  function reRenderAllViewsForLanguage() {
    if (window.HubI18n) window.HubI18n.applyDomI18n();
    try { renderOneGuiAll(); } catch {}
    try { renderProdAll(); } catch {}
    try { renderFocusAll(); } catch {}
    try { renderStreamDock(); renderJellyfin(); renderPlaylists(); } catch {}
    try { renderDevPorts(); renderDevDevices(); renderServiceGroupGrid($('#devOtherServicesGrid'), '', appState.dev.sortOther || 'manual'); renderBackupPanel(); } catch {}
    try { renderPsProfile(); renderSshConfig(); renderPsPresets(); } catch {}
    try { renderPcPanel(); renderPcProcesses(); renderObsidianSnippets(); } catch {}
    try { renderAhkStatusPill(); renderNotifSoundsPanel(); renderUpdaterBox(); loadSystemDeps(); loadPcStatus(false); } catch {}
    if (window.HubI18n) window.HubI18n.applyDomI18n();
  }

  async function saveAppSettingsFromUI() {
    const { notifications, sounds } = collectNotifSoundsFromUI();
    const body = {
      ...appState.settings,
      notifications,
      sounds,
      language: $('#setLangSel').value,
      theme: $('#setThemeSel') ? $('#setThemeSel').value : (appState.settings.theme || 'dark'),
      mediaServerName: $('#setMediaSrvName').value.trim() || 'Jellyfin',
      showMediaServerCard: $('#setShowMediaSrv').checked,
      obsidianVault: $('#setObsVault').value.trim(),
      obsidianRoot: $('#setObsRoot').value.trim(),
      obsidianInboxSub: $('#setObsInbox').value.trim() || '00 - Inbox',
      obsidianJournalSub: $('#setObsJournal').value.trim() || '05 - Journal\\Day Notes'
    };
    const res = await api('/api/settings', { method: 'PUT', body });
    if (res && res.ok) {
      appState.settings = res.settings;
      if (window.HubI18n) window.HubI18n.setLang(appState.settings.language || 'auto');
      applyAppTheme(appState.settings.theme || 'dark');
      reRenderAllViewsForLanguage();
      toast(isIt() ? '✅ Impostazioni salvate!' : '✅ Settings saved!');
    }
  }

  async function loadSystemDeps() {
    try {
      const d = await api('/api/system/deps');
      if (!d || !d.ok) return;
      appState.deps = d;
      const items = [
        { name: `Node.js (${d.nodeVersion || 'OK'})`, ok: true },
        { name: 'ADB (Android)', ok: d.adb },
        { name: 'scrcpy (Mirroring)', ok: d.scrcpy },
        { name: 'rclone (Cloud Sync)', ok: d.rclone },
        { name: 'VS Code CLI (code)', ok: d.code },
        { name: 'Windows Terminal', ok: d.wt },
        { name: 'Tailscale VPN', ok: d.tailscale },
        { name: 'private\\Personal.ahk', ok: d.personalAhk },
        { name: 'Obsidian Vault', ok: d.obsidianConfigured }
      ];
      const box = $('#settingsDepsGrid');
      if (!box) return;
      box.innerHTML = items.map(it => `
        <div class="dep-item ${it.ok ? 'ok' : 'missing'}">
          <span>${esc(it.name)}</span>
          <span class="pill ${it.ok ? 'pill-low' : 'pill-medium'}">${it.ok ? '✅ OK' : (isIt() ? 'Opzionale' : 'Optional')}</span>
        </div>
      `).join('');
    } catch {}
  }

  $('#btnQuickTheme').addEventListener('click', async () => {
    const next = (appState.settings.theme === 'light') ? 'dark' : 'light';
    appState.settings.theme = next;
    applyAppTheme(next);
    await api('/api/settings', { method: 'PUT', body: { ...appState.settings, theme: next } });
    toast(next === 'light'
      ? (isIt() ? '☀️ Tema Chiaro attivato (WebUI + Popup AHK)' : '☀️ Light Theme enabled (WebUI + AHK Popups)')
      : (isIt() ? '🌙 Tema Scuro attivato (WebUI + Popup AHK)' : '🌙 Dark Theme enabled (WebUI + AHK Popups)'));
  });

  $('#btnQuickLang').addEventListener('click', async () => {
    const next = isIt() ? 'en' : 'it';
    appState.settings.language = next;
    if (window.HubI18n) window.HubI18n.setLang(next);
    applySettingsForm();
    await api('/api/settings', { method: 'PUT', body: { ...appState.settings, language: next } });
    reRenderAllViewsForLanguage();
    toast(next === 'it' ? '🇮🇹 Lingua impostata: Italiano' : '🇬🇧 Language set to English');
  });

  $('#btnSaveAppSettings').addEventListener('click', saveAppSettingsFromUI);
  $('#btnSaveAppSettingsTop').addEventListener('click', saveAppSettingsFromUI);
  $('#btnRefreshDeps').addEventListener('click', () => { loadSystemDeps(); toast(L('🔄 Verificato!', '🔄 Checked!')); });
  $('#btnDetectObsidian').addEventListener('click', async () => {
    const res = await api('/api/settings/detect-obsidian', { method: 'POST' });
    if (res && res.ok && res.root) {
      $('#setObsVault').value = res.vault || '';
      $('#setObsRoot').value = res.root || '';
      toast(L(`✅ Vault trovato: ${res.vault}`, `✅ Found vault: ${res.vault}`));
    } else {
      toast(isIt() ? 'ℹ️ Nessun vault trovato in Documenti\\Obsidian' : 'ℹ️ No vault detected in Documents\\Obsidian');
    }
  });
  $('#btnAboutGithub').addEventListener('click', () => api('/api/open', { method: 'POST', body: { url: 'https://github.com/Infamousmick/' } }));
  $('#btnAboutTelegram').addEventListener('click', () => api('/api/open', { method: 'POST', body: { url: 'https://t.me/InfaScript' } }));
  $('#btnAboutOriginal').addEventListener('click', () => api('/api/open', { method: 'POST', body: { url: 'https://github.com/EpicKeyboardGuy/AHKV2-The-One-GUI-to-rule-them-all' } }));



  // --- Notifications & Sounds Center (Settings) ---
  const SOUND_EVENTS_META = [
    { key: 'start_focus',    it: '▶ Avvio Focus',       en: '▶ Focus Start' },
    { key: 'pause',          it: '⏸ Pausa',             en: '⏸ Pause' },
    { key: 'focus_complete', it: '🎉 Fine Focus',       en: '🎉 Focus Completed' },
    { key: 'break_complete', it: '🔔 Fine Riposo',      en: '🔔 Break Finished' },
    { key: 'skip',           it: '⏭️ Skip / Salva',     en: '⏭️ Skip / Save' },
    { key: 'backup',         it: '💾 Backup Completato', en: '💾 Backup Complete' },
    { key: 'update',         it: '🚀 Nuovo Update',     en: '🚀 New Update' }
  ];

  async function loadCustomSoundsList() {
    try {
      const res = await api('/api/sounds/list');
      if (res && res.ok) {
        appState.customSounds = res.files || [];
        renderNotifSoundsPanel();
      }
    } catch {}
  }

  function renderNotifSoundsPanel() {
    const n = appState.settings.notifications || {};
    const s = appState.settings.sounds || {};
    const evMap = s.events || {};

    if ($('#chkNotifMaster')) $('#chkNotifMaster').checked = n.enabled !== false;
    if ($('#chkNotifFocus')) $('#chkNotifFocus').checked = n.focusComplete !== false;
    if ($('#chkNotifBreak')) $('#chkNotifBreak').checked = n.breakComplete !== false;
    if ($('#chkNotifBackup')) $('#chkNotifBackup').checked = n.backup !== false;
    if ($('#chkNotifUpdates')) $('#chkNotifUpdates').checked = n.updates !== false;
    if ($('#chkNotifAhkToasts')) $('#chkNotifAhkToasts').checked = n.ahkToasts !== false;
    $('#nsNotifCard')?.classList.toggle('is-muted', n.enabled === false);

    if ($('#chkSoundMaster')) $('#chkSoundMaster').checked = s.enabled !== false;
    const isHubTgt = appState.posEditTarget === 'hub';
    const axKey = isHubTgt ? 'hubAnchorX' : 'anchorX';
    const ayKey = isHubTgt ? 'hubAnchorY' : 'anchorY';
    const mxKey = isHubTgt ? 'hubMarginX' : 'marginX';
    const myKey = isHubTgt ? 'hubMarginY' : 'marginY';
    const defM = isHubTgt ? 18 : 24;

    const ax = ['left', 'center', 'right'].includes(n[axKey]) ? n[axKey] : 'right';
    const ay = ['top', 'bottom'].includes(n[ayKey]) ? n[ayKey] : 'bottom';
    const mx = Number.isFinite(Number(n[mxKey])) ? Math.max(0, Math.min(400, Math.round(Number(n[mxKey])))) : defM;
    const my = Number.isFinite(Number(n[myKey])) ? Math.max(0, Math.min(500, Math.round(Number(n[myKey])))) : defM;

    $$('#notifPosTargetSwitch button').forEach(b => b.classList.toggle('active', b.dataset.postarget === (isHubTgt ? 'hub' : 'desktop')));
    if ($('#lblNotifPosDesc')) {
      $('#lblNotifPosDesc').textContent = isHubTgt
        ? L('Regola dove appaiono i toast interni dentro la finestra di InfaHub-AHK.', 'Choose where in-app toasts appear inside the InfaHub-AHK window.')
        : L('Regola dove appaiono le notifiche desktop e i toast AHK sullo schermo di Windows.', 'Choose where desktop notifications and AHK toasts appear on your Windows screen.');
    }
    const posNames = {
      'top-left': L('↖ Alto-Sinistra', '↖ Top-Left'),
      'top-center': L('↑ Alto-Centro', '↑ Top-Center'),
      'top-right': L('↗ Alto-Destra', '↗ Top-Right'),
      'bottom-left': L('↙ Basso-Sinistra', '↙ Bottom-Left'),
      'bottom-center': L('↓ Basso-Centro', '↓ Bottom-Center'),
      'bottom-right': L('↘ Basso-Destra', '↘ Bottom-Right')
    };
    if ($('#lblNotifPosBadge')) $('#lblNotifPosBadge').textContent = posNames[`${ay}-${ax}`] || '';

    $$('#notifAnchorGrid .anchor-cell').forEach(c => {
      c.classList.toggle('active', c.dataset.ax === ax && c.dataset.ay === ay);
    });
    if ($('#rngNotifMarginX')) $('#rngNotifMarginX').value = mx;
    if ($('#lblNotifMarginXVal')) $('#lblNotifMarginXVal').textContent = ax === 'center' ? L('Centrato', 'Centered') : `${mx} px`;
    $('#rowNotifMarginX')?.classList.toggle('disabled', ax === 'center');

    if ($('#rngNotifMarginY')) $('#rngNotifMarginY').value = my;
    if ($('#lblNotifMarginYVal')) $('#lblNotifMarginYVal').textContent = `${my} px`;
    if ($('#lblNotifMarginYTitle')) {
      $('#lblNotifMarginYTitle').textContent = ay === 'top'
        ? T('ns.marginYTop', '↕️ Distance from top edge')
        : T('ns.marginYBottom', '↕️ Distance from bottom edge');
    }

    if ($('#btnPosTestDesktopNotify')) $('#btnPosTestDesktopNotify').style.display = isHubTgt ? 'none' : 'inline-flex';
    if ($('#btnPosTestDesktopToast'))  $('#btnPosTestDesktopToast').style.display  = isHubTgt ? 'none' : 'inline-flex';
    if ($('#btnPosTestHubToast'))      $('#btnPosTestHubToast').style.display      = isHubTgt ? 'inline-flex' : 'none';
    if ($('#btnPosCopyFromDesktop'))   $('#btnPosCopyFromDesktop').style.display   = isHubTgt ? 'inline-flex' : 'none';
    const toastDur = Number.isFinite(Number(n.toastDurationSec)) ? Math.max(1, Math.min(15, Number(n.toastDurationSec))) : 3;
    const notifyDur = Number.isFinite(Number(n.notifyDurationSec)) ? Math.max(3, Math.min(30, Math.round(Number(n.notifyDurationSec)))) : 8;
    if ($('#rngToastDur')) $('#rngToastDur').value = toastDur;
    if ($('#lblToastDurVal')) $('#lblToastDurVal').textContent = `${toastDur} s`;
    if ($('#rngNotifyDur')) $('#rngNotifyDur').value = notifyDur;
    if ($('#lblNotifyDurVal')) $('#lblNotifyDurVal').textContent = `${notifyDur} s`;
    applyHubToastPosition();

    const volPct = Math.round((typeof s.volume === 'number' ? s.volume : 0.7) * 100);
    if ($('#setSoundVolRange')) $('#setSoundVolRange').value = volPct;
    if ($('#lblSetSoundVol')) $('#lblSetSoundVol').innerHTML = volPct > 100 ? `${volPct}%<span class="vol-boost-badge">⚡ Boost</span>` : `${volPct}%`;
    $('#nsSoundCard')?.classList.toggle('is-muted', s.enabled === false);

    const presets = [
      { v: 'default', l: L('🎵 Default (Armonico)', '🎵 Default (Harmonic)') },
      { v: 'bell',    l: L('🔔 Campana Morbida', '🔔 Soft Bell') },
      { v: 'digital', l: L('✨ Ding Digitale', '✨ Digital Chime') },
      { v: 'zen',     l: L('🧘 Gong Zen', '🧘 Zen Singing Bowl') },
      { v: 'retro',   l: '👾 Retro 8-bit' }
    ];
    const customFiles = appState.customSounds || [];

    const listEl = $('#soundEventsList');
    if (listEl) {
      listEl.innerHTML = SOUND_EVENTS_META.map(meta => {
        const cfg = evMap[meta.key] || { enabled: true, preset: 'default', customFile: '' };
        const curVal = (cfg.preset === 'custom' && cfg.customFile) ? `custom:${cfg.customFile}` : (cfg.preset || 'default');
        const customOpts = customFiles.map(f =>
          `<option value="custom:${esc(f.filename)}" ${curVal === `custom:${f.filename}` ? 'selected' : ''}>🎧 ${esc(f.filename)}</option>`
        ).join('');
        return `
          <div class="sound-event-row">
            <input type="checkbox" ${cfg.enabled !== false ? 'checked' : ''} data-sev-chk="${meta.key}" />
            <span style="font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(isIt() ? meta.it : meta.en)}</span>
            <select class="select" data-sev-sel="${meta.key}" style="padding:4px 7px; font-size:12px;">
              ${presets.map(p => `<option value="${p.v}" ${curVal === p.v ? 'selected' : ''}>${esc(p.l)}</option>`).join('')}
              ${customOpts}
            </select>
            <button type="button" class="btn btn-ghost btn-sm" data-sev-play="${meta.key}" title="${L('Prova suono', 'Test sound')}">▶</button>
          </div>
        `;
      }).join('');

      listEl.querySelectorAll('[data-sev-chk]').forEach(chk => chk.addEventListener('change', () => {
        const k = chk.dataset.sevChk;
        if (!appState.settings.sounds.events[k]) appState.settings.sounds.events[k] = { enabled: true, preset: 'default', customFile: '' };
        appState.settings.sounds.events[k].enabled = chk.checked;
        saveNotifSoundsSettings(true);
      }));
      listEl.querySelectorAll('[data-sev-sel]').forEach(sel => sel.addEventListener('change', () => {
        const k = sel.dataset.sevSel;
        const val = sel.value;
        if (!appState.settings.sounds.events[k]) appState.settings.sounds.events[k] = { enabled: true, preset: 'default', customFile: '' };
        if (val.startsWith('custom:')) {
          appState.settings.sounds.events[k].preset = 'custom';
          appState.settings.sounds.events[k].customFile = val.slice(7);
        } else {
          appState.settings.sounds.events[k].preset = val;
          appState.settings.sounds.events[k].customFile = '';
        }
        playFocusSound(k, true, appState.settings.sounds.events[k]);
        saveNotifSoundsSettings(true);
      }));
      listEl.querySelectorAll('[data-sev-play]').forEach(btn => btn.addEventListener('click', () => {
        const k = btn.dataset.sevPlay;
        playFocusSound(k, true);
      }));
    }

    const bar = $('#customSoundsBar');
    if (bar) {
      if (customFiles.length === 0) {
        bar.style.display = 'none';
      } else {
        bar.style.display = 'flex';
        bar.innerHTML = `<span style="font-size:11.5px; color:var(--muted);">${L('Audio caricati:', 'Uploaded audio:')}</span>`
          + customFiles.map(f => `<span class="sound-file-chip">🎧 ${esc(f.filename)} <button type="button" data-del-snd="${esc(f.filename)}" title="${L('Elimina file audio', 'Delete audio file')}">✕</button></span>`).join('');
        bar.querySelectorAll('[data-del-snd]').forEach(b => b.addEventListener('click', async () => {
          const fn = b.dataset.delSnd;
          if (!confirm(L(`Eliminare il file audio "${fn}"?`, `Delete audio file "${fn}"?`))) return;
          const res = await api(`/api/sounds/${encodeURIComponent(fn)}`, { method: 'DELETE' });
          if (res && res.ok) {
            appState.customSounds = res.files || [];
            if (res.settings) appState.settings = res.settings;
            renderNotifSoundsPanel();
            toast(L('🗑️ File audio rimosso', '🗑️ Audio file deleted'));
          }
        }));
      }
    }
  }

  function collectNotifSoundsFromUI() {
    const curN = appState.settings.notifications || {};
    const isHubTgt = appState.posEditTarget === 'hub';
    const curMx = $('#rngNotifMarginX') ? Number($('#rngNotifMarginX').value) : null;
    const curMy = $('#rngNotifMarginY') ? Number($('#rngNotifMarginY').value) : null;
    const notifications = {
      enabled: $('#chkNotifMaster') ? $('#chkNotifMaster').checked : true,
      focusComplete: $('#chkNotifFocus') ? $('#chkNotifFocus').checked : true,
      breakComplete: $('#chkNotifBreak') ? $('#chkNotifBreak').checked : true,
      backup: $('#chkNotifBackup') ? $('#chkNotifBackup').checked : true,
      updates: $('#chkNotifUpdates') ? $('#chkNotifUpdates').checked : true,
      ahkToasts: $('#chkNotifAhkToasts') ? $('#chkNotifAhkToasts').checked : true,
      anchorX: curN.anchorX || 'right',
      anchorY: curN.anchorY || 'bottom',
      marginX: (!isHubTgt && curMx !== null) ? curMx : (curN.marginX ?? 24),
      marginY: (!isHubTgt && curMy !== null) ? curMy : (curN.marginY ?? 24),
      hubAnchorX: curN.hubAnchorX || 'right',
      hubAnchorY: curN.hubAnchorY || 'bottom',
      hubMarginX: (isHubTgt && curMx !== null) ? curMx : (curN.hubMarginX ?? 18),
      hubMarginY: (isHubTgt && curMy !== null) ? curMy : (curN.hubMarginY ?? 18),
      toastDurationSec: $('#rngToastDur') ? Number($('#rngToastDur').value) : (curN.toastDurationSec ?? 3),
      notifyDurationSec: $('#rngNotifyDur') ? Number($('#rngNotifyDur').value) : (curN.notifyDurationSec ?? 8)
    };
    const sounds = {
      enabled: $('#chkSoundMaster') ? $('#chkSoundMaster').checked : true,
      volume: $('#setSoundVolRange') ? (Number($('#setSoundVolRange').value) || 70) / 100 : 0.7,
      events: (appState.settings.sounds && appState.settings.sounds.events) || {}
    };
    return { notifications, sounds };
  }

  async function saveNotifSoundsSettings(silent = false) {
    const { notifications, sounds } = collectNotifSoundsFromUI();
    appState.settings.notifications = notifications;
    appState.settings.sounds = sounds;
    appState.focus.data.soundEnabled = sounds.enabled;
    appState.focus.data.soundVolume = sounds.volume;
    $('#nsNotifCard')?.classList.toggle('is-muted', !notifications.enabled);
    $('#nsSoundCard')?.classList.toggle('is-muted', !sounds.enabled);
    try { updateFocusClockUI(); } catch {}

    const res = await api('/api/settings', {
      method: 'PUT',
      body: { ...appState.settings, notifications, sounds }
    });
    if (res && res.ok) {
      appState.settings = res.settings;
      if (!silent) toast(L('✅ Impostazioni Notifiche & Suoni salvate!', '✅ Notifications & Sounds settings saved!'));
    }
  }

  ['#chkNotifMaster', '#chkNotifFocus', '#chkNotifBreak', '#chkNotifBackup', '#chkNotifUpdates', '#chkNotifAhkToasts', '#chkSoundMaster'].forEach(sel => {
    $(sel)?.addEventListener('change', () => saveNotifSoundsSettings(true));
  });
  $('#setSoundVolRange')?.addEventListener('input', e => {
    const pct = Number(e.target.value) || 70;
    $('#lblSetSoundVol').innerHTML = pct > 100 ? `${pct}%<span class="vol-boost-badge">⚡ Boost</span>` : `${pct}%`;
    if (appState.settings.sounds) appState.settings.sounds.volume = pct / 100;
    appState.focus.data.soundVolume = pct / 100;
  });

  // Positioning target switch (Desktop vs In-Hub WebUI) + anchor grid + sliders + live tests
  $$('#notifPosTargetSwitch button').forEach(btn => btn.addEventListener('click', () => {
    appState.posEditTarget = btn.dataset.postarget === 'hub' ? 'hub' : 'desktop';
    renderNotifSoundsPanel();
  }));

  $$('#notifAnchorGrid .anchor-cell').forEach(cell => cell.addEventListener('click', async () => {
    if (!appState.settings.notifications) appState.settings.notifications = {};
    const isHubTgt = appState.posEditTarget === 'hub';
    appState.settings.notifications[isHubTgt ? 'hubAnchorX' : 'anchorX'] = cell.dataset.ax;
    appState.settings.notifications[isHubTgt ? 'hubAnchorY' : 'anchorY'] = cell.dataset.ay;
    renderNotifSoundsPanel();
    await saveNotifSoundsSettings(true);
    if (isHubTgt) {
      toast(L('💬 Anteprima posizione Toast dentro Hub!', '💬 In-Hub Toast position preview!'));
    }
  }));

  $('#rngNotifMarginX')?.addEventListener('input', e => {
    const v = Number(e.target.value) || 0;
    const isHubTgt = appState.posEditTarget === 'hub';
    if (appState.settings.notifications) appState.settings.notifications[isHubTgt ? 'hubMarginX' : 'marginX'] = v;
    if ($('#lblNotifMarginXVal')) $('#lblNotifMarginXVal').textContent = `${v} px`;
    if (isHubTgt) applyHubToastPosition();
  });
  $('#rngNotifMarginX')?.addEventListener('change', async () => {
    await saveNotifSoundsSettings(true);
    if (appState.posEditTarget === 'hub') toast(L('💬 Margine laterale Hub aggiornato!', '💬 In-Hub side margin updated!'));
  });

  $('#rngNotifMarginY')?.addEventListener('input', e => {
    const v = Number(e.target.value) || 0;
    const isHubTgt = appState.posEditTarget === 'hub';
    if (appState.settings.notifications) appState.settings.notifications[isHubTgt ? 'hubMarginY' : 'marginY'] = v;
    if ($('#lblNotifMarginYVal')) $('#lblNotifMarginYVal').textContent = `${v} px`;
    if (isHubTgt) applyHubToastPosition();
  });
  $('#rngNotifMarginY')?.addEventListener('change', async () => {
    await saveNotifSoundsSettings(true);
    if (appState.posEditTarget === 'hub') toast(L('💬 Distanza verticale Hub aggiornata!', '💬 In-Hub vertical distance updated!'));
  });

  $('#btnResetNotifPos')?.addEventListener('click', async () => {
    if (!appState.settings.notifications) appState.settings.notifications = {};
    const isHubTgt = appState.posEditTarget === 'hub';
    if (isHubTgt) {
      appState.settings.notifications.hubAnchorX = 'right';
      appState.settings.notifications.hubAnchorY = 'bottom';
      appState.settings.notifications.hubMarginX = 18;
      appState.settings.notifications.hubMarginY = 18;
    } else {
      appState.settings.notifications.anchorX = 'right';
      appState.settings.notifications.anchorY = 'bottom';
      appState.settings.notifications.marginX = 24;
      appState.settings.notifications.marginY = 24;
    }
    renderNotifSoundsPanel();
    await saveNotifSoundsSettings(true);
    toast(isHubTgt
      ? L('↺ Posizione Hub ripristinata (Basso a destra, 18 px)', '↺ Hub position reset (Bottom-Right, 18 px)')
      : L('↺ Posizione Desktop ripristinata (Basso a destra, 24 px)', '↺ Desktop position reset (Bottom-Right, 24 px)'));
  });

  $('#btnPosCopyFromDesktop')?.addEventListener('click', async () => {
    const n = appState.settings.notifications || {};
    n.hubAnchorX = n.anchorX || 'right';
    n.hubAnchorY = n.anchorY || 'bottom';
    n.hubMarginX = n.marginX ?? 24;
    n.hubMarginY = n.marginY ?? 24;
    renderNotifSoundsPanel();
    await saveNotifSoundsSettings(true);
    toast(L('📋 Posizione Desktop copiata dentro l\'Hub!', '📋 Desktop position copied to Hub!'));
  });

  async function fireDesktopTestToast() {
    await saveNotifSoundsSettings(true);
    await api('/api/hub/test-toast', {
      method: 'POST',
      body: { message: L('⚡ Anteprima Toast InfaHub-AHK — nessun testo tagliato!', '⚡ InfaHub-AHK Toast Preview — crisp & unclipped!') }
    });
  }
  async function fireDesktopTestNotify() {
    await saveNotifSoundsSettings(true);
    playFocusSound('update', true);
    await api('/api/hub/notify', {
      method: 'POST',
      body: {
        title: L('🔔 Notifica di Prova — InfaHub-AHK', '🔔 Test Notification — InfaHub-AHK'),
        body: L('Clicca qui per tornare subito alle Impostazioni!', 'Click here to jump straight to Settings!'),
        app: 'settings',
        category: 'general',
        force: true
      }
    });
  }

  $('#rngToastDur')?.addEventListener('input', e => {
    const v = Number(e.target.value) || 3;
    if (appState.settings.notifications) appState.settings.notifications.toastDurationSec = v;
    if ($('#lblToastDurVal')) $('#lblToastDurVal').textContent = `${v} s`;
  });
  $('#rngToastDur')?.addEventListener('change', () => saveNotifSoundsSettings(true));
  $('#rngNotifyDur')?.addEventListener('input', e => {
    const v = Math.round(Number(e.target.value) || 8);
    if (appState.settings.notifications) appState.settings.notifications.notifyDurationSec = v;
    if ($('#lblNotifyDurVal')) $('#lblNotifyDurVal').textContent = `${v} s`;
  });
  $('#rngNotifyDur')?.addEventListener('change', () => saveNotifSoundsSettings(true));

  $('#btnTestHubToast')?.addEventListener('click', fireDesktopTestToast);
  $('#btnPosTestDesktopToast')?.addEventListener('click', fireDesktopTestToast);
  $('#btnPosTestDesktopNotify')?.addEventListener('click', fireDesktopTestNotify);
  $('#btnPosTestHubToast')?.addEventListener('click', async () => {
    await saveNotifSoundsSettings(true);
    toast(L('💬 Anteprima Toast interno Hub — posizionato e leggibile!', '💬 In-Hub Toast Preview — positioned & crisp!'));
  });
  $('#setSoundVolRange')?.addEventListener('change', () => {
    playFocusSound('start_focus', true);
    saveNotifSoundsSettings(true);
  });
  $('#btnSaveNotifSound')?.addEventListener('click', () => saveNotifSoundsSettings(false));
  $('#btnTestHubNotify')?.addEventListener('click', fireDesktopTestNotify);
  $('#inpUploadSoundFile')?.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      e.target.value = '';
      return toast(L('⚠️ File audio troppo grande (max 5 MB)', '⚠️ Audio file too large (max 5 MB)'));
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const res = await api('/api/sounds/upload', {
        method: 'POST',
        body: { filename: file.name, dataBase64: String(reader.result || '') }
      });
      e.target.value = '';
      if (res && res.ok) {
        appState.customSounds = res.files || [];
        renderNotifSoundsPanel();
        toast(L(`🎧 Audio caricato: ${res.filename}! Ora puoi selezionarlo per qualsiasi evento.`, `🎧 Audio uploaded: ${res.filename}! You can now assign it to any event.`));
      } else {
        toast(`⚠️ ${(res && res.error) || L('Errore caricamento audio', 'Audio upload error')}`);
      }
    };
    reader.readAsDataURL(file);
  });


  // --- GitHub Release Checker & Safe Auto-Updater ---
  async function loadUpdaterStatus(force = false) {
    try {
      if (force && $('#lblUpdaterSummary')) {
        $('#lblUpdaterSummary').textContent = L('Controllo ultima release su GitHub...', 'Checking latest release on GitHub...');
      }
      const res = force
        ? await api('/api/updater/check', { method: 'POST' })
        : await api('/api/updater/status');
      if (res) {
        appState.updater = res;
        renderUpdaterBox();
      }
    } catch {}
  }

  function renderUpdaterBox() {
    const u = appState.updater;
    const box = $('#hubUpdaterBox');
    const pill = $('#lblUpdaterStatus');
    const sum = $('#lblUpdaterSummary');
    const det = $('#updaterDetailsArea');
    const tabBadge = $('#tabCntUpdate');
    if (!box || !pill || !sum || !det) return;

    if (!u) {
      pill.className = 'pill';
      pill.textContent = `v${appState.version || '4.2.0'}`;
      sum.textContent = L('Premi "Controlla Update" per verificare nuove release su GitHub.', 'Click "Check for Updates" to check GitHub for new releases.');
      det.style.display = 'none';
      return;
    }

    if (!u.ok) {
      box.classList.remove('has-update');
      pill.className = 'pill pill-medium';
      pill.textContent = L('Offline', 'Offline');
      sum.textContent = u.error || L('Impossibile verificare aggiornamenti.', 'Could not check for updates.');
      det.style.display = 'none';
      if (tabBadge) tabBadge.style.display = 'none';
      return;
    }

    const openBtn = $('#btnOpenReleasePage');
    if (openBtn) openBtn.style.display = u.htmlUrl ? 'inline-flex' : 'none';

    if (!u.updateAvailable) {
      box.classList.remove('has-update');
      pill.className = 'pill pill-low';
      pill.textContent = L(`✅ Aggiornato (v${u.currentVersion})`, `✅ Up to date (v${u.currentVersion})`);
      const chkTime = u.lastCheckedAt ? ` • ${L('Controllato:', 'Checked:')} ${new Date(u.lastCheckedAt).toLocaleTimeString()}` : '';
      sum.textContent = L(`Stai usando l'ultima versione disponibile su GitHub (v${u.latestVersion})${chkTime}.`, `You are running the latest GitHub release (v${u.latestVersion})${chkTime}.`);
      det.style.display = 'none';
      if (tabBadge) tabBadge.style.display = 'none';
      return;
    }

    // New update available!
    box.classList.add('has-update');
    pill.className = 'pill pill-accent';
    pill.textContent = `🆕 v${u.currentVersion} → v${u.latestVersion}`;
    sum.innerHTML = L(
      `È disponibile <strong>${esc(u.releaseName || `v${u.latestVersion}`)}</strong>! Le cartelle <code>config/</code>, <code>private/</code> e <code>backups/</code> non vengono mai sovrascritte.`,
      `<strong>${esc(u.releaseName || `v${u.latestVersion}`)}</strong> is available! Your <code>config/</code>, <code>private/</code>, and <code>backups/</code> folders are never overwritten.`
    );
    if (tabBadge) tabBadge.style.display = 'inline-block';

    det.style.display = 'flex';
    const notesEl = $('#lblUpdaterNotes');
    if (notesEl) {
      notesEl.textContent = u.notes || L('Nessuna nota di rilascio aggiuntiva.', 'No additional release notes.');
    }

    const safety = u.safety || {};
    const modFiles = Array.isArray(safety.modifiedFiles) ? safety.modifiedFiles : [];
    const safeBox = $('#lblUpdaterSafetyInfo');
    const modeRow = $('#updaterModeRow');

    if (safety.isGitRepo) {
      if (safeBox) {
        safeBox.innerHTML = L(
          '⚠️ <strong>Repository Git rilevata:</strong> questa cartella contiene <code>.git</code>. Se sviluppi localmente, ti consigliamo <code>git pull</code>; puoi comunque aggiornare i file con backup preventivo.',
          '⚠️ <strong>Git repository detected:</strong> this folder contains <code>.git</code>. If you develop locally, <code>git pull</code> is recommended; you can still update with a backup.'
        );
      }
      if (modeRow) modeRow.style.display = modFiles.length > 0 ? 'flex' : 'none';
    } else if (modFiles.length > 0) {
      if (safeBox) {
        safeBox.innerHTML = L(
          `🛡️ <strong>Rilevati ${modFiles.length} file modificati localmente</strong> (es. hotkey cambiate): <code>${esc(modFiles.slice(0, 4).join(', '))}${modFiles.length > 4 ? '...' : ''}</code>. Usa <b>Aggiornamento Sicuro</b> per non perderli e fai sempre prima un backup.`,
          `🛡️ <strong>Detected ${modFiles.length} locally modified file(s)</strong> (e.g. rebound hotkeys): <code>${esc(modFiles.slice(0, 4).join(', '))}${modFiles.length > 4 ? '...' : ''}</code>. Use <b>Safe Update</b> to preserve them and back up first.`
        );
      }
      if (modeRow) modeRow.style.display = 'flex';
    } else {
      if (safeBox) {
        safeBox.innerHTML = L(
          '💡 <strong>Consiglio:</strong> lascia attivo il backup automatico pre-aggiornamento qui sotto. I tuoi script personalizzati aggiunti in <code>Main.ahk</code> vengono preservati automaticamente.',
          '💡 <strong>Tip:</strong> keep the pre-update backup option enabled below. Custom modules added to <code>Main.ahk</code> are automatically preserved.'
        );
      }
      if (modeRow) modeRow.style.display = 'none';
    }
  }

  $('#btnCheckUpdate')?.addEventListener('click', () => loadUpdaterStatus(true));
  $('#btnOpenReleasePage')?.addEventListener('click', () => {
    const url = (appState.updater && appState.updater.htmlUrl) || 'https://github.com/Infamousmick/InfaHub-AHK/releases';
    api('/api/open', { method: 'POST', body: { url } });
  });
  $('#btnApplyUpdate')?.addEventListener('click', async () => {
    const u = appState.updater;
    if (!u || !u.updateAvailable) return;
    const createBackup = $('#chkUpdateBackupFirst') ? $('#chkUpdateBackupFirst').checked : true;
    const mode = ($('#selUpdaterMode') && $('#updaterModeRow')?.style.display !== 'none') ? $('#selUpdaterMode').value : 'safe';

    const confirmMsg = L(
      `Aggiornare InfaHub-AHK dalla v${u.currentVersion} alla v${u.latestVersion}?

• Cartelle config/, private/ e backups/ protette
• Backup preventivo: ${createBackup ? 'SÌ (consigliato)' : 'NO'}

L'Hub si riavvierà automaticamente al termine.`,
      `Update InfaHub-AHK from v${u.currentVersion} to v${u.latestVersion}?

• config/, private/ & backups/ folders are protected
• Pre-update backup: ${createBackup ? 'YES (recommended)' : 'NO'}

The Hub will restart automatically once applied.`
    );
    if (!confirm(confirmMsg)) return;

    const btn = $('#btnApplyUpdate');
    if (btn) { btn.disabled = true; btn.textContent = L('⏳ Aggiornamento in corso...', '⏳ Updating...'); }
    toast(createBackup
      ? L('💾 Creo backup preventivo e scarico la nuova release...', '💾 Creating backup & downloading release...')
      : L('⬇️ Scarico la nuova release da GitHub...', '⬇️ Downloading release from GitHub...'));

    const res = await api('/api/updater/apply', { method: 'POST', body: { mode, createBackup } });
    if (res && res.ok) {
      toast(L(`🚀 Aggiornamento a v${res.latestVersion} avviato! Riavvio dell'Hub in corso...`, `🚀 Updating to v${res.latestVersion}! Restarting Hub...`));
      setTimeout(() => { try { window.close(); } catch {} }, 1200);
    } else {
      if (btn) { btn.disabled = false; btn.textContent = T('upd.installBtn', '⬇️ Download & Update Now'); }
      toast(`⚠️ ${(res && res.error) || L('Errore durante l\x27aggiornamento', 'Update failed')}`);
    }
  });

  // ==========================================================================
  // RELIABLE EVENT DISPATCHER (SSE + /api/pending-event fallback)
  // ==========================================================================
  function handleHubEvent(evt) {
    if (!evt) return;
    if (evt.seq && evt.seq <= appState.lastEventSeq) return;
    if (evt.seq) appState.lastEventSeq = evt.seq;

    if (evt.app) switchApp(evt.app);

    if (evt.action === 'quick_task') {
      switchApp('tasks');
      openQuickTaskModal(evt.prefill || {});
    } else if (evt.action === 'quick_watch') {
      switchApp('watchlist');
      openWatchModal(null, evt.prefill || {});
    } else if (evt.action === 'smart_capture') {
      switchApp('media');
      openPlaylistModal(null, evt.prefill || {});
    } else if (evt.action === 'focus_onegui') {
      switchApp('onegui');
      setTimeout(() => { try { $('#ogSearch').focus(); $('#ogSearch').select(); } catch {} }, 50);
    }
  }

  try {
    const es = new EventSource('/api/events');
    es.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'connected') {
          if (msg.seq && appState.lastEventSeq === 0) appState.lastEventSeq = msg.seq;
          return;
        }
        if (msg.type === 'focus_update' && msg.data) {
          applyFocusServerData(msg.data, { sound: msg.sound || '', toast: msg.toast || '' });
          return;
        }
        if (msg.type === 'play_sound' && msg.sound) {
          playFocusSound(msg.sound);
          return;
        }
        if (msg.type === 'ahk_status') {
          appState.ahkStatus = { running: Boolean(msg.running), suspended: Boolean(msg.suspended) };
          renderAhkStatusPill();
          return;
        }
        handleHubEvent(msg);
      } catch {}
    };
  } catch {}

  // Fallback check on window focus (catches any trigger fired while SSE was reconnecting)
  window.addEventListener('focus', async () => {
    try {
      const res = await api(`/api/pending-event?since=${appState.lastEventSeq}`);
      if (res && res.event) handleHubEvent(res.event);
      loadFocusData();
      refreshAhkStatus();
    } catch {}
  });


  $$('#prodSubSwitch button').forEach(b => b.addEventListener('click', () => switchApp(b.dataset.psub)));

  function updateBackupFilenamePreview() {
    const pre = ($('#inpBackupPrefix')?.value || 'InfaHub-AHK_backup').trim() || 'InfaHub-AHK_backup';
    const incVer = $('#chkBackupVersion') ? $('#chkBackupVersion').checked : true;
    const verPart = incVer ? `_v${appState.version || '4.2.0'}` : '';
    const df = $('#selBackupDateFmt')?.value || 'YYYY-MM-DD_HH-mm-ss';
    const d = new Date(), pad = n => String(n).padStart(2, '0');
    const Y = d.getFullYear(), Mo = pad(d.getMonth()+1), D = pad(d.getDate()), H = pad(d.getHours()), Mi = pad(d.getMinutes()), S = pad(d.getSeconds());
    const ts = df === 'YYYY-MM-DD' ? `${Y}-${Mo}-${D}` : (df === 'DD-MM-YYYY_HH-mm' ? `${D}-${Mo}-${Y}_${H}-${Mi}` : (df === 'YYYYMMDD_HHmmss' ? `${Y}${Mo}${D}_${H}${Mi}${S}` : `${Y}-${Mo}-${D}_${H}-${Mi}-${S}`));
    if ($('#lblBackupPreview')) $('#lblBackupPreview').textContent = `${pre}${verPart}_${ts}.zip`;
  }
  $('#inpBackupPrefix')?.addEventListener('input', updateBackupFilenamePreview);
  $('#selBackupDateFmt')?.addEventListener('change', updateBackupFilenamePreview);
  $('#chkBackupVersion')?.addEventListener('change', updateBackupFilenamePreview);

  let obsSnippetsCache = [];
  function syncObsidianAdvForm() {
    const s = appState.settings || {};
    if ($('#obsAdvVault')) $('#obsAdvVault').value = s.obsidianVault || '';
    if ($('#obsAdvRoot')) $('#obsAdvRoot').value = s.obsidianRoot || '';
    if ($('#obsAdvInbox')) $('#obsAdvInbox').value = s.obsidianInboxSub || '00 - Inbox';
    if ($('#obsAdvJournal')) $('#obsAdvJournal').value = s.obsidianJournalSub || '05 - Journal\\Day Notes';
    if ($('#obsAdvStudy')) $('#obsAdvStudy').value = s.obsidianStudySub || '02 - Study';
    if ($('#obsAdvSnips')) $('#obsAdvSnips').value = s.obsidianSnippetsFile || 'Snippets.md';
    if ($('#obsAdvFocusTarget')) $('#obsAdvFocusTarget').value = s.obsidianFocusTarget || 'journal';
    if ($('#obsAdvFocusHeading')) $('#obsAdvFocusHeading').value = s.obsidianFocusHeading || '## ⏱️ Focus Log';
    if ($('#obsAdvFocusAuto')) $('#obsAdvFocusAuto').checked = Boolean(s.obsidianFocusAutoExport);
    if ($('#obsAdvFocusFile')) $('#obsAdvFocusFile').value = s.obsidianFocusFile || 'Focus_Tracker_Log.md';
    if ($('#obsAdvFocusFmt')) $('#obsAdvFocusFmt').value = s.obsidianFocusFormat || 'bullet';
    if ($('#obsAdvFocusNotes')) $('#obsAdvFocusNotes').checked = s.obsidianFocusIncludeNotes !== false;
  }
  function renderObsidianSnippets() {
    const box = $('#obsSnipsList');
    if (!box) return;
    const q = ($('#obsSnipSearch')?.value || '').trim().toLowerCase();
    const list = obsSnippetsCache.filter(s => !q || `${s.title} ${s.lang} ${s.code}`.toLowerCase().includes(q));
    if (!list.length) {
      box.innerHTML = `<div style="color:var(--muted); font-size:12px; text-align:center; padding:16px;">${isIt() ? 'Nessuno snippet trovato in Snippets.md.' : 'No snippets found in Snippets.md.'}</div>`;
      return;
    }
    box.innerHTML = list.map((s, idx) => `
      <div class="obs-snip-card">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
          <strong style="font-size:13px;">${esc(s.title)}</strong>
          <div style="display:flex; gap:5px; align-items:center;">
            ${s.lang ? `<span class="pill">${esc(s.lang)}</span>` : ''}
            <button class="btn btn-sm" data-copy-obsnip="${idx}">📋</button>
          </div>
        </div>
        <pre style="margin:0; font-size:11.5px; max-height:80px; overflow:auto; font-family:Consolas,monospace; color:var(--text-2);">${esc(s.code)}</pre>
      </div>
    `).join('');
    box.querySelectorAll('[data-copy-obsnip]').forEach(b => b.addEventListener('click', () => {
      const item = list[Number(b.dataset.copyObsnip)];
      if (item) { navigator.clipboard?.writeText(item.code).catch(() => {}); toast(L(`📋 Copiato: ${item.title}`, `📋 Copied: ${item.title}`)); }
    }));
  }
  async function loadObsidianSnippets() {
    try {
      const res = await api('/api/obsidian/snippets');
      obsSnippetsCache = (res && res.snippets) || [];
      renderObsidianSnippets();
    } catch {}
  }
  $('#obsSnipSearch')?.addEventListener('input', renderObsidianSnippets);
  $('#btnObsRefreshSnips')?.addEventListener('click', loadObsidianSnippets);
  $('#btnObsCaptureSend')?.addEventListener('click', async () => {
    const text = $('#obsCapText').value.trim();
    if (!text) return toast(L('⚠️ Scrivi prima una nota', '⚠️ Write a note first'));
    const res = await api('/api/obsidian/capture', { method: 'POST', body: { text, tags: $('#obsCapTags').value.trim() } });
    if (res.ok) { $('#obsCapText').value = ''; $('#obsCapTags').value = ''; toast(L('📥 Salvato in Obsidian Inbox!', '📥 Saved to Obsidian Inbox!')); }
    else toast(`⚠️ ${res.error}`);
  });
  $('#btnObsDailySend')?.addEventListener('click', async () => {
    const entry = $('#obsDailyText').value.trim();
    if (!entry) return toast(L('⚠️ Inserisci un messaggio', '⚠️ Enter a log message'));
    const res = await api('/api/obsidian/daily-log', { method: 'POST', body: { entry, category: $('#obsDailyCat').value } });
    if (res.ok) { $('#obsDailyText').value = ''; toast(L('📓 Aggiunto al Daily Journal!', '📓 Appended to Daily Journal!')); }
    else toast(`⚠️ ${res.error}`);
  });
  $('#btnObsStudyCreate')?.addEventListener('click', async () => {
    const topic = $('#obsStudyTopic').value.trim();
    if (!topic) return toast(L('⚠️ Inserisci il titolo dell\x27argomento', '⚠️ Enter a topic title'));
    const res = await api('/api/obsidian/study-note', { method: 'POST', body: { topic, body: $('#obsStudyBody').value.trim(), open: $('#obsStudyOpen').checked } });
    if (res.ok) { $('#obsStudyTopic').value = ''; $('#obsStudyBody').value = ''; toast(L('📚 Nota di studio creata!', '📚 Study Note created!')); }
    else toast(`⚠️ ${res.error}`);
  });
  $('#btnObsDetectAdv')?.addEventListener('click', async () => {
    const res = await api('/api/settings/detect-obsidian', { method: 'POST' });
    if (res && res.ok && res.root) {
      $('#obsAdvVault').value = res.vault || '';
      $('#obsAdvRoot').value = res.root || '';
      toast(L(`✅ Vault trovato: ${res.vault}`, `✅ Found vault: ${res.vault}`));
    } else toast(L('ℹ️ Nessun vault rilevato in Documenti\\Obsidian', 'ℹ️ No vault detected in Documents\\Obsidian'));
  });
  $('#btnObsSaveAdv')?.addEventListener('click', async () => {
    const body = {
      ...appState.settings,
      obsidianVault: $('#obsAdvVault').value.trim(),
      obsidianRoot: $('#obsAdvRoot').value.trim(),
      obsidianInboxSub: $('#obsAdvInbox').value.trim() || '00 - Inbox',
      obsidianJournalSub: $('#obsAdvJournal').value.trim() || '05 - Journal\\Day Notes',
      obsidianStudySub: $('#obsAdvStudy').value.trim() || '02 - Study',
      obsidianSnippetsFile: $('#obsAdvSnips').value.trim() || 'Snippets.md',
      obsidianFocusTarget: $('#obsAdvFocusTarget').value,
      obsidianFocusHeading: $('#obsAdvFocusHeading').value.trim() || '## ⏱️ Focus Log',
      obsidianFocusAutoExport: $('#obsAdvFocusAuto').checked,
      obsidianFocusFile: $('#obsAdvFocusFile')?.value.trim() || 'Focus_Tracker_Log.md',
      obsidianFocusFormat: $('#obsAdvFocusFmt')?.value || 'bullet',
      obsidianFocusIncludeNotes: $('#obsAdvFocusNotes') ? $('#obsAdvFocusNotes').checked : true
    };
    const res = await api('/api/settings', { method: 'PUT', body });
    if (res && res.ok) { appState.settings = res.settings; applySettingsForm(); loadObsidianSnippets(); toast(L('✅ Setup Obsidian salvato!', '✅ Obsidian setup saved!')); }
  });

  // --- Boot ---
  const qs = new URLSearchParams(window.location.search);
  const bootApp = qs.get('app') || 'onegui';
  const bootAction = qs.get('action') || '';

  // Switch immediately on Frame 0 so Ctrl+Win+Alt+A NEVER flashes Tasks while slow loaders run!
  switchApp(bootApp, true);

  loadAppSettings().then(() => Promise.allSettled([
    loadOneGuiData(),
    loadProdData(),
    loadMediaData(),
    loadFocusData(),
    loadUpdaterStatus(false),
    loadCustomSoundsList(),
    loadDevPorts(),
    loadDevServices(),
    loadBackupStatus(),
    loadPsProfile(),
    loadPcStatus(false)
  ])).then(async () => {
    // Sync event sequence so we don't replay stale events
    try {
      const p = await api('/api/ping');
      if (p && p.seq) appState.lastEventSeq = p.seq;
    } catch {}

    if (window.HubI18n) window.HubI18n.applyDomI18n();
    if (bootAction === 'quick_task') {
      switchApp('tasks');
      openQuickTaskModal({});
    } else if (bootAction === 'quick_watch') {
      switchApp('watchlist');
      openWatchModal(null, { title: qs.get('title') || '', url: qs.get('url') || '', category: qs.get('category') || 'Studio' });
    } else if (bootAction === 'smart_capture') {
      switchApp('media');
      openPlaylistModal(null, { url: qs.get('url') || '', name: qs.get('title') || '' });
    }
  });

  pollMediaState();
  setInterval(() => {
    if (appState.activeApp === 'media') pollMediaState();
  }, 3000);
})();
