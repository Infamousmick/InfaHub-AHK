(() => {
  'use strict';

  const state = {
    jellyfin: { lanUrl: '', tailscaleUrl: '', apiKey: '', mode: 'auto', openMode: 'app-window' },
    jellyfinStatus: null,
    playlists: [],
    platFilter: 'all',
    search: '',
    sortBy: 'fav',
    editingId: null,
    volDragging: false
  };

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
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

  async function api(url, opts = {}) {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
      ...opts,
      body: opts.body ? JSON.stringify(opts.body) : undefined
    });
    return res.json();
  }

  function toast(msg) {
    const box = $('#toastContainer');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity 0.2s'; setTimeout(() => el.remove(), 220); }, 2600);
  }

  function openModal(id) { $('#' + id).classList.add('open'); }
  function closeModal(id) { $('#' + id).classList.remove('open'); }

  // --- Load Media & Jellyfin ---
  async function loadMedia() {
    const res = await api('/api/media');
    state.jellyfin = res.jellyfin || state.jellyfin;
    state.playlists = res.playlists || [];
    state.jellyfinStatus = res.jellyfinStatus || null;
    renderJellyfin();
    renderPlaylists();
  }

  async function refreshJellyfinStatus() {
    $('#jfActiveRouteText').textContent = 'Verifica LAN e Tailscale in corso...';
    state.jellyfinStatus = await api('/api/jellyfin/status');
    renderJellyfin();
  }

  function renderJellyfin() {
    const st = state.jellyfinStatus;
    const mode = (st && st.mode) || state.jellyfin.mode || 'auto';
    $$('#jfModeSwitch button').forEach(b => b.classList.toggle('active', b.dataset.jfmode === mode));
    if (!st) return;

    const lanBadge = $('#badgeLan');
    const tsBadge = $('#badgeTs');

    const lanActive = st.activeMode.startsWith('lan');
    const tsActive = st.activeMode.startsWith('tailscale');

    lanBadge.className = `net-badge ${st.lanOnline ? 'online' : ''} ${lanActive ? 'active-route' : ''}`;
    lanBadge.innerHTML = `<span class="dot ${st.lanOnline ? 'on' : ''}"></span> 🏠 LAN ${st.lanOnline ? `Online (${st.lanMs}ms)` : 'Offline'}`;

    tsBadge.className = `net-badge ${st.tailscaleOnline ? 'online' : ''} ${tsActive ? 'active-route' : ''}`;
    tsBadge.innerHTML = `<span class="dot ${st.tailscaleOnline ? 'on' : ''}"></span> 🌐 Tailscale ${st.tailscaleOnline ? `Online (${st.tailscaleMs}ms)` : 'Offline'}`;

    const routeLabel = st.activeMode === 'lan' ? `🏠 LAN Locale (${st.activeUrl})`
      : st.activeMode === 'tailscale' ? `🌐 Tailscale VPN (${st.activeUrl})`
      : st.activeMode === 'lan_forced' ? `🏠 LAN Forzata (non raggiungibile: ${st.activeUrl})`
      : st.activeMode === 'tailscale_forced' ? `🌐 Tailscale Forzata (non raggiungibile: ${st.activeUrl})`
      : `⚠️ Nessun server raggiungibile — clicca ⚙️ Config o attiva Tailscale`;
    $('#jfActiveRouteText').textContent = `Rotta attiva: ${routeLabel}`;
  }

  // --- Render Now Playing (SMTC + Core Audio) ---
  async function pollMediaState(action = null, value = 0) {
    try {
      const st = action
        ? await api('/api/media/action', { method: 'POST', body: { action, value } })
        : await api('/api/media/state');
      if (!st || !st.ok) return;

      if (!state.volDragging && typeof st.volume === 'number') {
        $('#volSlider').value = st.volume;
        $('#volPct').textContent = `${st.volume}%`;
      }
      $('#btnMute').textContent = st.muted ? '🔇' : (st.volume < 40 ? '🔉' : '🔊');

      if (st.hasSession && (st.title || st.app)) {
        $('#npTitle').textContent = st.title || 'Media attivo';
        $('#npArtist').textContent = st.artist || 'Riproduzione in corso';
        const cleanApp = String(st.app || '').replace(/\.exe$/i, '').split('!').pop();
        $('#npAppBadge').textContent = `${st.status === 'Playing' ? '▶' : '⏸'} ${cleanApp || 'Media'}`;
        $('#btnPlayPause').textContent = st.status === 'Playing' ? '⏸' : '▶';
        $('#npPos').textContent = fmtSec(st.positionSec);
        $('#npDur').textContent = fmtSec(st.durationSec);
        const pct = st.durationSec > 0 ? Math.min(100, Math.round((st.positionSec / st.durationSec) * 100)) : 0;
        $('#npFill').style.width = `${pct}%`;
      } else {
        $('#npTitle').textContent = 'Nessun media attivo';
        $('#npArtist').textContent = 'Avvia una playlist qui sotto o un video su Chrome / Spotify / Jellyfin';
        $('#npAppBadge').textContent = 'In attesa';
        $('#btnPlayPause').textContent = '▶';
        $('#npPos').textContent = '00:00';
        $('#npDur').textContent = '00:00';
        $('#npFill').style.width = '0%';
      }
    } catch {}
  }

  // --- Render Playlists Grid ---
  function renderPlaylists() {
    const q = state.search.trim().toLowerCase();
    let list = state.playlists.filter(p => {
      if (state.platFilter === 'fav' && !p.favorite) return false;
      if (state.platFilter !== 'all' && state.platFilter !== 'fav' && p.platform !== state.platFilter) return false;
      if (q) {
        const hay = `${p.name} ${p.platform} ${p.category} ${p.notes || ''} ${p.url}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (state.sortBy === 'name') return a.name.localeCompare(b.name);
      if (state.sortBy === 'plays') return (b.plays || 0) - (a.plays || 0);
      if (Boolean(a.favorite) !== Boolean(b.favorite)) return a.favorite ? -1 : 1;
      return (b.plays || 0) - (a.plays || 0) || a.name.localeCompare(b.name);
    });

    const grid = $('#playlistGrid');
    if (list.length === 0) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><div style="font-size:32px; margin-bottom:8px;">🎧</div><div>Nessuna playlist trovata.<br/>Premi <b>Win + Alt + Z</b> mentre sei su Spotify, Jellyfin o YouTube per catturarla al volo!</div></div>`;
      return;
    }

    grid.innerHTML = list.map(p => {
      const cls = p.platform.toLowerCase();
      const platPill = p.platform === 'Spotify' ? 'pill-low'
                     : (p.platform === 'Jellyfin' ? 'pill-purple'
                     : (p.platform === 'YouTube' ? 'pill-high' : ''));
      return `
        <div class="pl-card">
          <div class="pl-top">
            <div class="pl-cover ${cls}">${esc(p.icon || '🎵')}</div>
            <div class="pl-info">
              <div class="pl-name" title="${esc(p.name)}">${esc(p.name)}</div>
              <div class="pl-sub">
                <span class="pill ${platPill}">${esc(p.platform)}</span>
                <span class="pill">${esc(p.category || 'Generale')}</span>
              </div>
            </div>
            <button class="fav-btn ${p.favorite ? 'active' : ''}" data-fav="${p.id}" title="Preferito">${p.favorite ? '⭐' : '☆'}</button>
          </div>
          ${p.notes ? `<div class="pl-notes">${esc(p.notes)}</div>` : ''}
          <div class="pl-url" title="${esc(p.url)}">${esc(p.url)}</div>
          <div class="pl-playbar">
            <button class="btn btn-sm btn-play-card" data-launch="${p.id}" data-act="play" title="Apri e riproduci in ordine (Shuffle OFF)">▶️ Riproduci</button>
            <button class="btn btn-sm btn-shuffle-card" data-launch="${p.id}" data-act="shuffle" title="Apri e riproduci in ordine casuale (Shuffle ON)">🔀 Shuffle</button>
            <button class="btn btn-sm" data-launch="${p.id}" data-act="open" title="Apri soltanto la pagina/playlist">↗️</button>
          </div>
          <div class="pl-card-footer">
            <span>▶ ${p.plays || 0} avvii</span>
            <div style="display:flex; gap:4px;">
              <button class="btn btn-ghost btn-sm" style="padding:2px 6px;" data-copy="${esc(p.url)}" title="Copia URL">📋</button>
              <button class="btn btn-ghost btn-sm" style="padding:2px 6px;" data-edit="${p.id}" title="Modifica">✏️</button>
              <button class="btn btn-ghost btn-sm" style="padding:2px 6px;" data-del="${p.id}" title="Elimina">🗑️</button>
            </div>
          </div>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('[data-launch]').forEach(b => b.addEventListener('click', async () => {
      const id = b.dataset.launch;
      const action = b.dataset.act;
      const pl = state.playlists.find(x => x.id === id);
      const actLabel = action === 'shuffle' ? '🔀 Riproduzione Shuffle' : (action === 'play' ? '▶️ Riproduzione' : '↗️ Apertura');
      toast(`${actLabel}: ${pl ? pl.name : ''}...`);
      const res = await api('/api/playlists/launch', { method: 'POST', body: { id, action } });
      if (res.ok) {
        state.playlists = res.playlists;
        renderPlaylists();
        if (res.note) toast(`✅ Avviato via ${res.note}`);
        setTimeout(() => pollMediaState(), 2500);
      }
    }));

    grid.querySelectorAll('[data-fav]').forEach(b => b.addEventListener('click', async () => {
      const pl = state.playlists.find(x => x.id === b.dataset.fav);
      if (!pl) return;
      const res = await api(`/api/playlists/${pl.id}`, { method: 'PUT', body: { favorite: !pl.favorite } });
      if (res.ok) { state.playlists = res.playlists; renderPlaylists(); }
    }));

    grid.querySelectorAll('[data-copy]').forEach(b => b.addEventListener('click', () => {
      navigator.clipboard?.writeText(b.dataset.copy).catch(() => {});
      toast('📋 Link copiato!');
    }));

    grid.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => {
      const pl = state.playlists.find(x => x.id === b.dataset.edit);
      if (pl) openPlaylistModal(pl);
    }));

    grid.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', async () => {
      const pl = state.playlists.find(x => x.id === b.dataset.del);
      if (!pl || !confirm(`Eliminare "${pl.name}"?`)) return;
      const res = await api(`/api/playlists/${pl.id}`, { method: 'DELETE' });
      if (res.ok) { state.playlists = res.playlists; renderPlaylists(); toast('🗑️ Playlist eliminata'); }
    }));
  }

  // --- Playlist Modal + Smart Metadata Auto-Detect ---
  async function resolveAndFillMeta(rawUrl, fallbackTitle = '') {
    const u = (rawUrl || '').trim();
    if (!u) return;
    const meta = await api('/api/playlists/resolve-meta', { method: 'POST', body: { url: u, title: fallbackTitle } });
    if (meta && meta.ok) {
      $('#pmUrl').value = meta.url || u;
      $('#pmPlat').value = meta.platform || 'Altro';
      $('#pmMode').value = meta.mode || 'browser';
      $('#pmIcon').value = meta.icon || '🎵';
      if (meta.name && !$('#pmName').value.trim()) $('#pmName').value = meta.name;
    }
  }

  function openPlaylistModal(item = null, prefill = null) {
    state.editingId = item ? item.id : null;
    $('#plModalTitle').textContent = item ? '✏️ Modifica Playlist' : '✨ Nuova Playlist';
    $('#pmUrl').value = item ? item.url : (prefill?.url || '');
    $('#pmName').value = item ? item.name : (prefill?.name || '');
    $('#pmCat').value = item ? (item.category || 'Coding') : (prefill?.category || 'Coding');
    $('#pmPlat').value = item ? item.platform : (prefill?.platform || 'Spotify');
    $('#pmMode').value = item ? (item.mode || 'app') : (prefill?.mode || 'app');
    $('#pmIcon').value = item ? (item.icon || '🎧') : (prefill?.icon || '🎧');
    $('#pmFav').checked = item ? Boolean(item.favorite) : false;
    $('#pmNotes').value = item ? (item.notes || '') : '';
    openModal('playlistModal');

    if (!item && prefill && prefill.url) {
      resolveAndFillMeta(prefill.url, prefill.name || '');
    }
    setTimeout(() => ($('#pmUrl').value ? $('#pmName') : $('#pmUrl')).focus(), 60);
  }

  $('#btnResolveMeta').addEventListener('click', async () => {
    const u = $('#pmUrl').value.trim();
    if (!u) return toast('⚠️ Incolla prima un URL');
    toast('✨ Rilevo titolo e piattaforma...');
    await resolveAndFillMeta(u, $('#pmName').value);
    toast('✅ Metadati rilevati!');
  });

  $('#btnSmartCapture').addEventListener('click', async () => {
    try {
      const clip = (await navigator.clipboard.readText()).trim();
      if (!clip) { openPlaylistModal(null); return; }
      openPlaylistModal(null, { url: clip });
    } catch {
      openPlaylistModal(null);
    }
  });

  $('#btnAddPlaylist').addEventListener('click', () => openPlaylistModal(null));

  $('#btnSavePlaylist').addEventListener('click', async () => {
    const name = $('#pmName').value.trim();
    const url = $('#pmUrl').value.trim();
    if (!name || !url) return toast('⚠️ Inserisci sia Nome che URL');
    const body = {
      name,
      url,
      category: $('#pmCat').value.trim() || 'Generale',
      platform: $('#pmPlat').value,
      mode: $('#pmMode').value,
      icon: $('#pmIcon').value.trim() || '🎵',
      favorite: $('#pmFav').checked,
      notes: $('#pmNotes').value.trim()
    };
    const res = state.editingId
      ? await api(`/api/playlists/${state.editingId}`, { method: 'PUT', body })
      : await api('/api/playlists', { method: 'POST', body });
    if (res.ok) {
      state.playlists = res.playlists;
      closeModal('playlistModal');
      renderPlaylists();
      toast('💾 Playlist salvata!');
    }
  });

  // --- Jellyfin Config & Actions ---
  $('#btnConfigJf').addEventListener('click', () => {
    $('#jfLanIn').value = state.jellyfin.lanUrl || '';
    $('#jfTsIn').value = state.jellyfin.tailscaleUrl || '';
    $('#jfModeIn').value = state.jellyfin.mode || 'auto';
    $('#jfOpenModeIn').value = state.jellyfin.openMode || 'app-window';
    $('#jfApiKeyIn').value = state.jellyfin.apiKey || '';
    openModal('jfConfigModal');
  });

  $('#btnSaveJfConfig').addEventListener('click', async () => {
    const res = await api('/api/jellyfin/config', {
      method: 'PUT',
      body: {
        lanUrl: $('#jfLanIn').value.trim(),
        tailscaleUrl: $('#jfTsIn').value.trim(),
        mode: $('#jfModeIn').value,
        openMode: $('#jfOpenModeIn').value,
        apiKey: $('#jfApiKeyIn').value.trim()
      }
    });
    if (res.ok) {
      state.jellyfin = res.jellyfin;
      state.jellyfinStatus = res.jellyfinStatus;
      closeModal('jfConfigModal');
      renderJellyfin();
      toast('✅ Configurazione Jellyfin salvata!');
    }
  });

  $$('#jfModeSwitch button').forEach(b => b.addEventListener('click', async () => {
    const res = await api('/api/jellyfin/config', { method: 'PUT', body: { mode: b.dataset.jfmode } });
    if (res.ok) {
      state.jellyfin = res.jellyfin;
      state.jellyfinStatus = res.jellyfinStatus;
      renderJellyfin();
      toast(`🎬 Rotta Jellyfin: ${b.dataset.jfmode.toUpperCase()}`);
    }
  }));

  $('#btnOpenJellyfin').addEventListener('click', async () => {
    const res = await api('/api/jellyfin/open', { method: 'POST', body: {} });
    if (res.ok) toast(`🎬 Apro Jellyfin (${res.activeMode.toUpperCase()})`);
    else toast(`⚠️ ${res.error || 'Errore apertura Jellyfin'}`);
  });

  $('#btnSyncJellyfin').addEventListener('click', async () => {
    toast('📥 Sincronizzo playlist dal server Jellyfin...');
    const res = await api('/api/jellyfin/sync-playlists', { method: 'POST' });
    if (res.ok) {
      state.playlists = res.playlists;
      renderPlaylists();
      toast(`✅ Sync completato: ${res.added} nuove, ${res.updated} aggiornate!`);
    } else {
      toast(`⚠️ ${res.error}`);
      if (res.error && res.error.includes('API Key')) $('#btnConfigJf').click();
    }
  });

  $('#btnToggleTailscale').addEventListener('click', async () => {
    toast('🛡️ Cambio stato Tailscale...');
    const res = await api('/api/tailscale/toggle', { method: 'POST' });
    toast(res.connected ? '🟢 Tailscale connesso!' : '🔴 Tailscale disconnesso');
    setTimeout(refreshJellyfinStatus, 1400);
  });

  $('#btnPingJf').addEventListener('click', refreshJellyfinStatus);
  $('#btnOpenSpotify').addEventListener('click', async () => {
    await api('/api/spotify/open', { method: 'POST' });
    toast('🎵 Avvio Spotify...');
  });
  $('#btnOpenProdHub').addEventListener('click', () => {
    api('/api/open', { method: 'POST', body: { url: 'http://127.0.0.1:47891/productivity.html', mode: 'app-window' } });
  });

  // --- Transport & Volume Controls ---
  $('#btnPrev').addEventListener('click', () => pollMediaState('prev'));
  $('#btnPlayPause').addEventListener('click', () => pollMediaState('play_pause'));
  $('#btnNext').addEventListener('click', () => pollMediaState('next'));
  $('#btnSeekBack').addEventListener('click', () => pollMediaState('seek', -10));
  $('#btnSeekFwd').addEventListener('click', () => pollMediaState('seek', 10));
  $('#btnMute').addEventListener('click', () => pollMediaState('vol_mute'));

  const slider = $('#volSlider');
  slider.addEventListener('mousedown', () => { state.volDragging = true; });
  slider.addEventListener('input', () => { $('#volPct').textContent = `${slider.value}%`; });
  slider.addEventListener('change', async () => {
    state.volDragging = false;
    await pollMediaState('vol_set', Number(slider.value));
  });

  // --- Filters & Modals ---
  $$('#platFilter button').forEach(b => b.addEventListener('click', () => {
    state.platFilter = b.dataset.plat;
    $$('#platFilter button').forEach(x => x.classList.toggle('active', x === b));
    renderPlaylists();
  }));
  $('#searchInput').addEventListener('input', e => { state.search = e.target.value; renderPlaylists(); });
  $('#sortSelect').addEventListener('change', e => { state.sortBy = e.target.value; renderPlaylists(); });
  $$('[data-close]').forEach(b => b.addEventListener('click', () => closeModal(b.dataset.close)));
  $$('.modal-backdrop').forEach(mb => mb.addEventListener('click', e => { if (e.target === mb) mb.classList.remove('open'); }));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') $$('.modal-backdrop.open').forEach(m => m.classList.remove('open'));
  });

  // --- SSE Listener for AHK Win+Alt+Z Smart Playlist Capture ---
  try {
    const es = new EventSource('/api/events');
    es.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.target === 'media' && msg.action === 'smart_capture') {
          openPlaylistModal(null, msg.prefill || {});
        }
      } catch {}
    };
  } catch {}

  // --- Boot ---
  const qs = new URLSearchParams(window.location.search);
  loadMedia().then(() => {
    if (qs.get('action') === 'smart_capture') {
      openPlaylistModal(null, { url: qs.get('url') || '', name: qs.get('title') || '' });
    }
  });
  pollMediaState();
  setInterval(() => pollMediaState(), 3000);
})();
