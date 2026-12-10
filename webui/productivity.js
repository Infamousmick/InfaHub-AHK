(() => {
  'use strict';

  const state = {
    data: { lists: [], tasks: [], watchlist: [] },
    activeNav: 'all', // 'all' | 'today' | 'week' | 'high' | 'watchlist' | 'stats' | 'list:<id>'
    layout: 'list',   // 'list' | 'kanban' | 'calendar'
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
  };

  // --- Helpers ---
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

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

  function formatDateHuman(iso) {
    if (!iso) return '';
    const today = todayISO();
    const tom = offsetISO(1);
    const yest = offsetISO(-1);
    if (iso === today) return 'Oggi';
    if (iso === tom) return 'Domani';
    if (iso === yest) return 'Ieri';
    const [y, m, d] = iso.split('-');
    const months = ['Gen','Feb','Mar','Apr','Mag','Giu','Lug','Ago','Set','Ott','Nov','Dic'];
    const yr = Number(y) !== new Date().getFullYear() ? ` ${y}` : '';
    return `${Number(d)} ${months[Number(m) - 1] || m}${yr}`;
  }

  function priRank(p) { return p === 'high' ? 1 : (p === 'medium' ? 2 : 3); }
  function priLabel(p) { return p === 'high' ? '🔴 Alta' : (p === 'low' ? '🟢 Bassa' : '🟡 Media'); }
  function recLabel(r) { return r === 'daily' ? '🔁 Ogni giorno' : (r === 'weekly' ? '🔁 Settimanale' : (r === 'monthly' ? '🔁 Mensile' : '')); }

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
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity 0.2s'; setTimeout(() => el.remove(), 220); }, 2400);
  }

  function openModal(id) { $('#' + id).classList.add('open'); }
  function closeModal(id) { $('#' + id).classList.remove('open'); }

  // Parse inline quick syntax: "#tag", "!alta/!media/!bassa", "@oggi/@domani"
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

  // --- Data Load ---
  async function loadData() {
    state.data = await api('/api/productivity');
    renderAll();
  }

  function getListById(id) {
    return state.data.lists.find(l => l.id === id) || state.data.lists[0] || { id: 'generale', name: 'Generale', icon: '⚡', color: '#7c8cff' };
  }

  function getFilteredTasks() {
    const today = todayISO();
    const in7 = offsetISO(7);
    const q = state.search.trim().toLowerCase();

    let arr = state.data.tasks.filter(t => {
      if (state.hideDone && t.status === 'done') return false;
      if (state.activeNav === 'today') {
        if (!t.dueDate || t.dueDate > today) return false;
      } else if (state.activeNav === 'week') {
        if (!t.dueDate || t.dueDate > in7) return false;
      } else if (state.activeNav === 'high') {
        if (t.priority !== 'high') return false;
      } else if (state.activeNav.startsWith('list:')) {
        const lid = state.activeNav.slice(5);
        if (t.listId !== lid) return false;
      }
      if (q) {
        const hay = `${t.title} ${t.notes || ''} ${(t.tags || []).join(' ')} ${(t.subtasks || []).map(s => s.text).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    arr.sort((a, b) => {
      if (state.sortBy === 'title') return a.title.localeCompare(b.title);
      if (state.sortBy === 'priority') {
        const d = priRank(a.priority) - priRank(b.priority);
        return d !== 0 ? d : (a.dueDate || '9999').localeCompare(b.dueDate || '9999');
      }
      if (state.sortBy === 'due') {
        return (a.dueDate || '9999-99-99').localeCompare(b.dueDate || '9999-99-99');
      }
      // smart: active first -> overdue -> dueDate -> priority -> newest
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
      const pd = priRank(a.priority) - priRank(b.priority);
      return pd !== 0 ? pd : (b.order || 0) - (a.order || 0);
    });
    return arr;
  }

  function getFilteredWatchlist() {
    const q = state.search.trim().toLowerCase();
    return state.data.watchlist
      .filter(w => {
        if (state.hideDone && w.done) return false;
        if (state.watchCategory !== 'Tutte' && w.category !== state.watchCategory) return false;
        if (q) {
          const hay = `${w.title} ${w.category} ${w.url || ''} ${w.notes || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.done !== b.done) return a.done ? 1 : -1;
        const pd = priRank(a.priority) - priRank(b.priority);
        return pd !== 0 ? pd : (b.createdAt || '').localeCompare(a.createdAt || '');
      });
  }

  // --- Render Sidebar ---
  function renderSidebar() {
    const today = todayISO();
    const in7 = offsetISO(7);
    const activeTasks = state.data.tasks.filter(t => t.status !== 'done');
    const overdueCount = activeTasks.filter(t => t.dueDate && t.dueDate < today).length;
    const todayCount = activeTasks.filter(t => t.dueDate && t.dueDate <= today).length;
    const weekCount = activeTasks.filter(t => t.dueDate && t.dueDate <= in7).length;
    const highCount = activeTasks.filter(t => t.priority === 'high').length;
    const watchPending = state.data.watchlist.filter(w => !w.done).length;

    const smartItems = [
      { id: 'all', icon: '📥', label: 'Tutti i Task', count: activeTasks.length },
      { id: 'today', icon: '☀️', label: 'Oggi & Scaduti', count: todayCount, warn: overdueCount > 0 },
      { id: 'week', icon: '📅', label: 'Prossimi 7 giorni', count: weekCount },
      { id: 'high', icon: '🔥', label: 'Priorità Alta', count: highCount },
      { id: 'watchlist', icon: '📺', label: 'Watchlist & Ricerche', count: watchPending },
      { id: 'stats', icon: '📊', label: 'Statistiche', count: state.data.tasks.filter(t => t.status === 'done').length }
    ];

    $('#smartNav').innerHTML = smartItems.map(it => `
      <button class="nav-item ${state.activeNav === it.id ? 'active' : ''}" data-nav="${it.id}">
        <span class="nav-item-left"><span>${it.icon}</span><span class="nav-item-label">${it.label}</span></span>
        <span class="nav-badge ${it.warn ? 'overdue' : ''}">${it.count}</span>
      </button>
    `).join('');

    $('#listsNav').innerHTML = state.data.lists.map(l => {
      const cnt = state.data.tasks.filter(t => t.listId === l.id && t.status !== 'done').length;
      const navId = `list:${l.id}`;
      return `
        <div class="list-item-row">
          <button class="nav-item ${state.activeNav === navId ? 'active' : ''}" data-nav="${navId}">
            <span class="nav-item-left">
              <span class="nav-dot" style="background:${esc(l.color)}"></span>
              <span>${esc(l.icon)}</span>
              <span class="nav-item-label">${esc(l.name)}</span>
            </span>
            <span class="nav-badge">${cnt}</span>
          </button>
          <div class="list-item-actions">
            <button class="btn btn-ghost btn-sm" style="padding:1px 5px;" data-edit-list="${l.id}" title="Modifica">✏️</button>
            <button class="btn btn-ghost btn-sm" style="padding:1px 5px;" data-del-list="${l.id}" title="Elimina">🗑️</button>
          </div>
        </div>
      `;
    }).join('');

    $$('[data-nav]').forEach(btn => btn.addEventListener('click', () => {
      state.activeNav = btn.dataset.nav;
      renderAll();
    }));
    $$('[data-edit-list]').forEach(btn => btn.addEventListener('click', (e) => {
      e.stopPropagation();
      openListModal(btn.dataset.editList);
    }));
    $$('[data-del-list]').forEach(btn => btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const l = getListById(btn.dataset.delList);
      if (state.data.lists.length <= 1) return toast('⚠️ Devi mantenere almeno una lista');
      if (!confirm(`Eliminare la lista "${l.name}" e tutti i suoi task?`)) return;
      const res = await api(`/api/lists/${l.id}`, { method: 'DELETE' });
      if (res.ok) {
        state.data = res.data;
        if (state.activeNav === `list:${l.id}`) state.activeNav = 'all';
        renderAll();
        toast(`🗑️ Lista "${l.name}" eliminata`);
      }
    }));
  }

  // --- Render Topbar & Quick Bar ---
  function renderHeaderAndQuickBar() {
    const isWatch = state.activeNav === 'watchlist';
    const isStats = state.activeNav === 'stats';

    const titles = {
      all: '📥 Tutti i Task',
      today: '☀️ Oggi & Scaduti',
      week: '📅 Prossimi 7 giorni',
      high: '🔥 Priorità Alta',
      watchlist: '📺 Watchlist Video & Ricerche',
      stats: '📊 Panoramica & Statistiche'
    };
    if (state.activeNav.startsWith('list:')) {
      const l = getListById(state.activeNav.slice(5));
      $('#viewHeading').innerHTML = `${esc(l.icon)} ${esc(l.name)}`;
    } else {
      $('#viewHeading').textContent = titles[state.activeNav] || 'Tasks';
    }

    $('#layoutSwitch').style.display = (isWatch || isStats) ? 'none' : 'inline-flex';
    $('#sortSelect').style.display = (isWatch || isStats) ? 'none' : 'inline-block';
    $('#progressStrip').style.display = isStats ? 'none' : 'flex';
    $('#quickBar').style.display = isStats ? 'none' : 'flex';

    $$('#layoutSwitch button').forEach(b => b.classList.toggle('active', b.dataset.layout === state.layout));

    if (isWatch) {
      const cats = ['Tutte', 'Studio', 'Video', 'Ricerca', 'Corso', 'Articolo', 'Altro'];
      $('#quickBar').innerHTML = `
        <input type="text" class="input title-in" id="qbWatchTitle" placeholder="Aggiungi titolo video o argomento di ricerca..." />
        <input type="text" class="input" id="qbWatchUrl" style="width:220px;" placeholder="URL opzionale (https://...)" />
        <select class="select" id="qbWatchCat" style="width:120px;">
          ${cats.slice(1).map(c => `<option value="${c}">${c}</option>`).join('')}
        </select>
        <select class="select" id="qbWatchPri" style="width:105px;">
          <option value="high">🔴 Alta</option>
          <option value="medium" selected>🟡 Media</option>
          <option value="low">🟢 Bassa</option>
        </select>
        <button class="btn btn-primary" id="btnQbWatchAdd">＋ Salva</button>
        <div class="segmented" style="margin-left:auto;">
          ${cats.map(c => `<button data-wcat="${c}" class="${state.watchCategory === c ? 'active' : ''}">${c}</button>`).join('')}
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
          state.data = res.data;
          renderAll();
          toast('📺 Aggiunto alla Watchlist!');
          $('#qbWatchTitle').focus();
        }
      };
      $('#btnQbWatchAdd').addEventListener('click', addW);
      $('#qbWatchTitle').addEventListener('keydown', e => { if (e.key === 'Enter') addW(); });
      $$('[data-wcat]').forEach(b => b.addEventListener('click', () => { state.watchCategory = b.dataset.wcat; renderAll(); }));
    } else if (!isStats) {
      const activeListId = state.activeNav.startsWith('list:') ? state.activeNav.slice(5) : (state.data.lists[0]?.id || 'generale');
      const defaultDate = state.activeNav === 'today' ? todayISO() : '';
      const defaultPri = state.activeNav === 'high' ? 'high' : 'medium';
      $('#quickBar').innerHTML = `
        <input type="text" class="input title-in" id="qbTaskTitle" placeholder="Nuovo task... (supporta #tag, !alta, @oggi, @domani)" />
        <input type="date" class="input date-in" id="qbTaskDue" value="${defaultDate}" title="Data scadenza" />
        <select class="select" id="qbTaskPri" style="width:108px;">
          <option value="high" ${defaultPri === 'high' ? 'selected' : ''}>🔴 Alta</option>
          <option value="medium" ${defaultPri === 'medium' ? 'selected' : ''}>🟡 Media</option>
          <option value="low">🟢 Bassa</option>
        </select>
        <select class="select" id="qbTaskList" style="width:155px;">
          ${state.data.lists.map(l => `<option value="${l.id}" ${l.id === activeListId ? 'selected' : ''}>${esc(l.icon)} ${esc(l.name)}</option>`).join('')}
        </select>
        <button class="btn btn-primary" id="btnQbTaskAdd">＋ Aggiungi</button>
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
          state.data = res.data;
          renderAll();
          toast('✅ Task aggiunto!');
          $('#qbTaskTitle').focus();
        }
      };
      $('#btnQbTaskAdd').addEventListener('click', addT);
      $('#qbTaskTitle').addEventListener('keydown', e => { if (e.key === 'Enter') addT(); });
    }
  }

  function renderProgress() {
    if (state.activeNav === 'watchlist') {
      const total = state.data.watchlist.length;
      const done = state.data.watchlist.filter(w => w.done).length;
      const pct = total ? Math.round((done / total) * 100) : 0;
      $('#progressFill').style.width = `${pct}%`;
      $('#progressText').textContent = `Da vedere: ${total - done} • Completati: ${done} (${pct}%)`;
      return;
    }
    const base = state.activeNav.startsWith('list:')
      ? state.data.tasks.filter(t => t.listId === state.activeNav.slice(5))
      : state.data.tasks;
    const total = base.length;
    const done = base.filter(t => t.status === 'done').length;
    const pct = total ? Math.round((done / total) * 100) : 0;
    $('#progressFill').style.width = `${pct}%`;
    $('#progressText').textContent = `${done} / ${total} completati (${pct}%)`;
  }

  // --- Task Card HTML ---
  function taskCardHtml(t, compact = false) {
    const today = todayISO();
    const listObj = getListById(t.listId);
    const isDone = t.status === 'done';
    const isOverdue = !isDone && t.dueDate && t.dueDate < today;
    const isToday = !isDone && t.dueDate === today;
    const subTotal = (t.subtasks || []).length;
    const subDone = (t.subtasks || []).filter(s => s.done).length;
    const statusBadge = t.status === 'doing' ? `<span class="pill pill-accent">⚡ In corso</span>` : '';

    return `
      <div class="task-card pri-${t.priority} ${isDone ? 'done' : ''} ${state.editingTaskId === t.id ? 'selected' : ''}"
           data-task-id="${t.id}" draggable="${compact ? 'true' : 'false'}">
        <div class="check-circle ${isDone ? 'checked' : ''}" data-toggle-task="${t.id}" title="Segna completato">${isDone ? '✓' : ''}</div>
        <div class="task-body">
          <div class="task-title">${esc(t.title)}</div>
          <div class="task-meta">
            ${!state.activeNav.startsWith('list:') ? `<span class="pill"><span class="nav-dot" style="background:${esc(listObj.color)}"></span>${esc(listObj.name)}</span>` : ''}
            ${statusBadge}
            <span class="pill pill-${t.priority}">${priLabel(t.priority)}</span>
            ${t.dueDate ? `<span class="pill due-pill ${isOverdue ? 'overdue' : (isToday ? 'today' : '')}">📅 ${formatDateHuman(t.dueDate)}${isOverdue ? ' (Scaduto)' : ''}</span>` : ''}
            ${t.recurrence && t.recurrence !== 'none' ? `<span class="pill pill-purple">${recLabel(t.recurrence)}</span>` : ''}
            ${subTotal > 0 ? `<span class="pill">☑️ ${subDone}/${subTotal}</span>` : ''}
            ${t.notes ? `<span class="pill" title="Contiene note">📝</span>` : ''}
            ${(t.tags || []).map(tg => `<span class="pill">#${esc(tg)}</span>`).join('')}
          </div>
        </div>
        <div class="task-actions">
          ${t.url ? `<button class="btn btn-ghost btn-icon" data-open-url="${esc(t.url)}" title="Apri link">↗️</button>` : ''}
          ${!isDone && !compact ? `<button class="btn btn-ghost btn-icon" data-doing-task="${t.id}" title="Segna In Corso / Da Fare">${t.status === 'doing' ? '⏸' : '⚡'}</button>` : ''}
          <button class="btn btn-ghost btn-icon" data-del-task="${t.id}" title="Elimina">🗑️</button>
        </div>
      </div>
    `;
  }

  function bindTaskCardEvents(container) {
    container.querySelectorAll('[data-task-id]').forEach(card => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('button') || e.target.closest('[data-toggle-task]')) return;
        openTaskDrawer(card.dataset.taskId);
      });
      card.addEventListener('dragstart', () => { state.dragTaskId = card.dataset.taskId; });
    });

    container.querySelectorAll('[data-toggle-task]').forEach(el => {
      el.addEventListener('click', async (e) => {
        e.stopPropagation();
        const t = state.data.tasks.find(x => x.id === el.dataset.toggleTask);
        if (!t) return;
        const newStatus = t.status === 'done' ? 'todo' : 'done';
        const res = await api(`/api/tasks/${t.id}`, { method: 'PUT', body: { status: newStatus } });
        if (res.ok) {
          state.data = res.data;
          renderAll();
          if (res.spawned) toast(`🔁 Completato! Creata prossima scadenza (${formatDateHuman(res.spawned.dueDate)})`);
        }
      });
    });

    container.querySelectorAll('[data-doing-task]').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const t = state.data.tasks.find(x => x.id === btn.dataset.doingTask);
        if (!t) return;
        const nextSt = t.status === 'doing' ? 'todo' : 'doing';
        const res = await api(`/api/tasks/${t.id}`, { method: 'PUT', body: { status: nextSt } });
        if (res.ok) { state.data = res.data; renderAll(); }
      });
    });

    container.querySelectorAll('[data-del-task]').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const res = await api(`/api/tasks/${btn.dataset.delTask}`, { method: 'DELETE' });
        if (res.ok) {
          state.data = res.data;
          if (state.editingTaskId === btn.dataset.delTask) closeTaskDrawer();
          renderAll();
          toast('🗑️ Task eliminato');
        }
      });
    });

    container.querySelectorAll('[data-open-url]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        api('/api/open', { method: 'POST', body: { url: btn.dataset.openUrl } });
      });
    });
  }

  // --- Render Main Content ---
  function renderContent() {
    const area = $('#contentArea');

    if (state.activeNav === 'watchlist') return renderWatchlist(area);
    if (state.activeNav === 'stats') return renderStats(area);
    if (state.layout === 'kanban') return renderKanban(area);
    if (state.layout === 'calendar') return renderCalendar(area);

    // List view
    const tasks = getFilteredTasks();
    if (tasks.length === 0) {
      area.innerHTML = `<div class="empty-state"><div class="big-ico">✨</div><div>Nessun task in questa vista.<br/>Usa la barra in alto o <b>Win + Alt + N</b> per aggiungerne uno.</div></div>`;
      return;
    }
    area.innerHTML = `<div class="task-list">${tasks.map(t => taskCardHtml(t, false)).join('')}</div>`;
    bindTaskCardEvents(area);
  }

  function renderKanban(area) {
    const tasks = getFilteredTasks();
    const cols = [
      { key: 'todo', title: '📋 Da Fare', items: tasks.filter(t => t.status === 'todo') },
      { key: 'doing', title: '⚡ In Corso', items: tasks.filter(t => t.status === 'doing') },
      { key: 'done', title: '✅ Completati', items: tasks.filter(t => t.status === 'done') }
    ];
    area.innerHTML = `
      <div class="kanban-grid">
        ${cols.map(c => `
          <div class="kanban-col" data-drop-status="${c.key}">
            <div class="kanban-head">
              <span>${c.title}</span>
              <span class="nav-badge">${c.items.length}</span>
            </div>
            <div class="kanban-cards">
              ${c.items.length ? c.items.map(t => taskCardHtml(t, true)).join('') : '<div style="color:var(--muted); font-size:12px; padding:12px; text-align:center;">Trascina qui un task</div>'}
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
        if (!state.dragTaskId) return;
        const newSt = col.dataset.dropStatus;
        const res = await api(`/api/tasks/${state.dragTaskId}`, { method: 'PUT', body: { status: newSt } });
        state.dragTaskId = null;
        if (res.ok) { state.data = res.data; renderAll(); }
      });
    });
  }

  function renderCalendar(area) {
    const monthNames = ['Gennaio','Febbraio','Marzo','Aprile','Maggio','Giugno','Luglio','Agosto','Settembre','Ottobre','Novembre','Dicembre'];
    const dows = ['Lun','Mar','Mer','Gio','Ven','Sab','Dom'];
    const first = new Date(state.calYear, state.calMonth, 1);
    const startOffset = (first.getDay() + 6) % 7; // Lunedi = 0
    const startDate = new Date(state.calYear, state.calMonth, 1 - startOffset);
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
      const isCurMonth = d.getMonth() === state.calMonth;
      const items = byDate[iso] || [];
      cells += `
        <div class="cal-cell ${isCurMonth ? '' : 'other-month'} ${iso === today ? 'is-today' : ''}" data-cal-date="${iso}">
          <div class="cal-day-num">
            <span>${d.getDate()}</span>
            ${items.length ? `<span style="font-size:10px; color:var(--muted);">${items.length}</span>` : ''}
          </div>
          ${items.slice(0, 3).map(t => `<div class="cal-chip pri-${t.priority} ${t.status === 'done' ? 'done' : ''}" data-cal-task="${t.id}">${esc(t.title)}</div>`).join('')}
          ${items.length > 3 ? `<div style="font-size:10.5px; color:var(--muted);">+${items.length - 3} altri</div>` : ''}
        </div>
      `;
    }

    area.innerHTML = `
      <div class="cal-header">
        <div style="display:flex; align-items:center; gap:8px;">
          <button class="btn btn-sm" id="btnCalPrev">◀</button>
          <strong style="font-size:15px; min-width:150px; text-align:center;">${monthNames[state.calMonth]} ${state.calYear}</strong>
          <button class="btn btn-sm" id="btnCalNext">▶</button>
          <button class="btn btn-ghost btn-sm" id="btnCalToday">Oggi</button>
        </div>
        <span style="font-size:12px; color:var(--muted);">Clicca un giorno per creare un task in quella data</span>
      </div>
      <div class="cal-grid">
        ${dows.map(d => `<div class="cal-dow">${d}</div>`).join('')}
        ${cells}
      </div>
    `;

    $('#btnCalPrev').addEventListener('click', () => {
      state.calMonth--; if (state.calMonth < 0) { state.calMonth = 11; state.calYear--; } renderContent();
    });
    $('#btnCalNext').addEventListener('click', () => {
      state.calMonth++; if (state.calMonth > 11) { state.calMonth = 0; state.calYear++; } renderContent();
    });
    $('#btnCalToday').addEventListener('click', () => {
      const n = new Date(); state.calMonth = n.getMonth(); state.calYear = n.getFullYear(); renderContent();
    });
    area.querySelectorAll('[data-cal-task]').forEach(el => {
      el.addEventListener('click', (e) => { e.stopPropagation(); openTaskDrawer(el.dataset.calTask); });
    });
    area.querySelectorAll('[data-cal-date]').forEach(el => {
      el.addEventListener('click', () => openQuickTaskModal({ dueDate: el.dataset.calDate }));
    });
  }

  function renderWatchlist(area) {
    const items = getFilteredWatchlist();
    if (items.length === 0) {
      area.innerHTML = `<div class="empty-state"><div class="big-ico">📺</div><div>Watchlist vuota.<br/>Premi <b>Win + Alt + E</b> mentre guardi un video o un articolo su Chrome per salvarlo al volo!</div></div>`;
      return;
    }

    const getSourceIcon = (url, cat) => {
      if (/youtube\.com|youtu\.be/i.test(url)) return '▶️ YouTube';
      if (/github\.com/i.test(url)) return '🐙 GitHub';
      if (/developer\.mozilla\.org/i.test(url)) return '📘 MDN';
      if (url) return '🌐 Web';
      return `🔍 ${cat}`;
    };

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
              <span class="pill pill-accent">${esc(getSourceIcon(w.url, w.category))}</span>
              <span class="pill">${esc(w.category)}</span>
              <span class="pill pill-${w.priority}">${priLabel(w.priority)}</span>
              ${w.dueDate ? `<span class="pill">📅 ${formatDateHuman(w.dueDate)}</span>` : ''}
            </div>
            ${w.notes ? `<div style="font-size:12px; color:var(--text-2);">${esc(w.notes)}</div>` : ''}
            <div class="watch-footer">
              <div style="display:flex; gap:5px; flex-wrap:wrap;">
                ${/^https?:\/\//i.test(w.url || '')
                  ? `<button class="btn btn-primary btn-sm" data-w-open="${esc(w.url)}">▶️ Apri</button>`
                  : `<button class="btn btn-sm" data-w-search="google" data-w-q="${esc(w.title)}">Google</button>
                     <button class="btn btn-sm" data-w-search="yt" data-w-q="${esc(w.title)}">YouTube</button>
                     <button class="btn btn-sm" data-w-search="mdn" data-w-q="${esc(w.title)}">MDN</button>`
                }
                <button class="btn btn-sm" data-w-totask="${w.id}" title="Converti in Task">➡️ Task</button>
              </div>
              <div style="display:flex; gap:3px;">
                <button class="btn btn-ghost btn-icon" data-w-edit="${w.id}" title="Modifica">✏️</button>
                <button class="btn btn-ghost btn-icon" data-w-del="${w.id}" title="Elimina">🗑️</button>
              </div>
            </div>
          </div>
        `).join('')}
      </div>
    `;

    area.querySelectorAll('[data-toggle-watch]').forEach(el => el.addEventListener('click', async () => {
      const w = state.data.watchlist.find(x => x.id === el.dataset.toggleWatch);
      if (!w) return;
      const res = await api(`/api/watchlist/${w.id}`, { method: 'PUT', body: { done: !w.done } });
      if (res.ok) { state.data = res.data; renderAll(); }
    }));
    area.querySelectorAll('[data-w-open]').forEach(b => b.addEventListener('click', () => api('/api/open', { method: 'POST', body: { url: b.dataset.wOpen } })));
    area.querySelectorAll('[data-w-search]').forEach(b => b.addEventListener('click', () => {
      const q = encodeURIComponent(b.dataset.wQ);
      const u = b.dataset.wSearch === 'yt' ? `https://www.youtube.com/results?search_query=${q}`
              : b.dataset.wSearch === 'mdn' ? `https://developer.mozilla.org/it/search?q=${q}`
              : `https://www.google.com/search?q=${q}`;
      api('/api/open', { method: 'POST', body: { url: u } });
    }));
    area.querySelectorAll('[data-w-totask]').forEach(b => b.addEventListener('click', async () => {
      const w = state.data.watchlist.find(x => x.id === b.dataset.wTotask);
      if (!w) return;
      const studioList = state.data.lists.find(l => l.name.toLowerCase().includes('studio')) || state.data.lists[0];
      const res = await api('/api/tasks', {
        method: 'POST',
        body: { title: w.title, url: w.url, notes: w.notes, priority: w.priority, dueDate: w.dueDate || todayISO(), listId: studioList.id, tags: [w.category.toLowerCase()] }
      });
      if (res.ok) { state.data = res.data; renderSidebar(); toast(`✅ Convertito in Task in "${studioList.name}"!`); }
    }));
    area.querySelectorAll('[data-w-edit]').forEach(b => b.addEventListener('click', () => {
      const w = state.data.watchlist.find(x => x.id === b.dataset.wEdit);
      if (w) openWatchModal(w);
    }));
    area.querySelectorAll('[data-w-del]').forEach(b => b.addEventListener('click', async () => {
      const res = await api(`/api/watchlist/${b.dataset.wDel}`, { method: 'DELETE' });
      if (res.ok) { state.data = res.data; renderAll(); toast('🗑️ Voce rimossa'); }
    }));
  }

  function renderStats(area) {
    const today = todayISO();
    const total = state.data.tasks.length;
    const done = state.data.tasks.filter(t => t.status === 'done').length;
    const doing = state.data.tasks.filter(t => t.status === 'doing').length;
    const overdue = state.data.tasks.filter(t => t.status !== 'done' && t.dueDate && t.dueDate < today).length;
    const watchDone = state.data.watchlist.filter(w => w.done).length;
    const pct = total ? Math.round((done / total) * 100) : 0;

    area.innerHTML = `
      <div class="stats-grid">
        <div class="stat-card"><div class="stat-lbl">Task Completati</div><div class="stat-num" style="color:var(--green)">${done} <span style="font-size:14px; color:var(--muted)">/ ${total} (${pct}%)</span></div></div>
        <div class="stat-card"><div class="stat-lbl">In Corso</div><div class="stat-num" style="color:var(--accent)">${doing}</div></div>
        <div class="stat-card"><div class="stat-lbl">Scaduti</div><div class="stat-num" style="color:var(--red)">${overdue}</div></div>
        <div class="stat-card"><div class="stat-lbl">Watchlist Completati</div><div class="stat-num" style="color:var(--purple)">${watchDone} / ${state.data.watchlist.length}</div></div>
      </div>
      <div style="background:var(--surface); border:1px solid var(--border); border-radius:var(--radius); padding:16px;">
        <div style="font-weight:600; margin-bottom:12px;">Avanzamento per Lista</div>
        ${state.data.lists.map(l => {
          const lt = state.data.tasks.filter(t => t.listId === l.id);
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

  function renderAll() {
    renderSidebar();
    renderHeaderAndQuickBar();
    renderProgress();
    renderContent();
  }

  // --- Task Detail Drawer ---
  function openTaskDrawer(taskId) {
    const t = state.data.tasks.find(x => x.id === taskId);
    if (!t) return;
    state.editingTaskId = taskId;
    state.drawerSubtasks = JSON.parse(JSON.stringify(t.subtasks || []));

    $('#dTitle').value = t.title;
    $('#dList').innerHTML = state.data.lists.map(l => `<option value="${l.id}">${esc(l.icon)} ${esc(l.name)}</option>`).join('');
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
    state.editingTaskId = null;
    $('#taskDrawerBackdrop').classList.remove('open');
    renderContent();
  }

  function renderDrawerSubtasks() {
    const box = $('#dSubtasksList');
    if (state.drawerSubtasks.length === 0) {
      box.innerHTML = `<div style="font-size:12px; color:var(--muted); padding:4px 0;">Nessuna sotto-attività</div>`;
      return;
    }
    box.innerHTML = state.drawerSubtasks.map((st, idx) => `
      <div class="subtask-row ${st.done ? 'done' : ''}">
        <input type="checkbox" ${st.done ? 'checked' : ''} data-st-chk="${idx}" />
        <span style="flex:1; font-size:13px;">${esc(st.text)}</span>
        <button class="btn btn-ghost btn-sm" style="padding:1px 6px;" data-st-del="${idx}">✕</button>
      </div>
    `).join('');

    box.querySelectorAll('[data-st-chk]').forEach(c => c.addEventListener('change', () => {
      state.drawerSubtasks[Number(c.dataset.stChk)].done = c.checked;
      renderDrawerSubtasks();
    }));
    box.querySelectorAll('[data-st-del]').forEach(b => b.addEventListener('click', () => {
      state.drawerSubtasks.splice(Number(b.dataset.stDel), 1);
      renderDrawerSubtasks();
    }));
  }

  $('#btnAddSubtask').addEventListener('click', () => {
    const v = $('#dNewSubtask').value.trim();
    if (!v) return;
    state.drawerSubtasks.push({ id: String(Date.now()), text: v, done: false });
    $('#dNewSubtask').value = '';
    renderDrawerSubtasks();
  });
  $('#dNewSubtask').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#btnAddSubtask').click(); } });

  $$('[data-qdate]').forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.qdate;
    $('#dDueDate').value = k === 'today' ? todayISO() : (k === 'tomorrow' ? offsetISO(1) : (k === 'week' ? offsetISO(7) : ''));
  }));

  $('#btnOpenTaskUrl').addEventListener('click', () => {
    const u = $('#dUrl').value.trim();
    if (u) api('/api/open', { method: 'POST', body: { url: u } });
  });

  $('#btnSaveDrawer').addEventListener('click', async () => {
    if (!state.editingTaskId) return;
    const title = $('#dTitle').value.trim();
    if (!title) return toast('⚠️ Il titolo è obbligatorio');
    const tags = $('#dTags').value.split(',').map(s => s.trim().replace(/^#/, '')).filter(Boolean);
    const res = await api(`/api/tasks/${state.editingTaskId}`, {
      method: 'PUT',
      body: {
        title,
        listId: $('#dList').value,
        status: $('#dStatus').value,
        priority: $('#dPriority').value,
        recurrence: $('#dRecurrence').value,
        dueDate: $('#dDueDate').value,
        tags,
        url: $('#dUrl').value.trim(),
        notes: $('#dNotes').value,
        subtasks: state.drawerSubtasks
      }
    });
    if (res.ok) {
      state.data = res.data;
      closeTaskDrawer();
      renderAll();
      toast('💾 Task salvato!');
    }
  });

  $('#btnDeleteTask').addEventListener('click', async () => {
    if (!state.editingTaskId) return;
    const res = await api(`/api/tasks/${state.editingTaskId}`, { method: 'DELETE' });
    if (res.ok) { state.data = res.data; closeTaskDrawer(); renderAll(); toast('🗑️ Task eliminato'); }
  });
  $('#btnCloseDrawer').addEventListener('click', closeTaskDrawer);
  $('#btnCancelDrawer').addEventListener('click', closeTaskDrawer);
  $('#taskDrawerBackdrop').addEventListener('click', (e) => { if (e.target.id === 'taskDrawerBackdrop') closeTaskDrawer(); });

  // --- List Modal ---
  function openListModal(editId = null) {
    state.editingListId = editId;
    const l = editId ? getListById(editId) : null;
    $('#listModalTitle').textContent = l ? 'Modifica Lista' : 'Nuova Lista';
    $('#lmName').value = l ? l.name : '';
    $('#lmIcon').value = l ? l.icon : '📋';
    $('#lmColor').value = l ? l.color : '#7c8cff';
    openModal('listModal');
    setTimeout(() => $('#lmName').focus(), 40);
  }

  $('#btnAddList').addEventListener('click', () => openListModal(null));
  $('#btnSaveList').addEventListener('click', async () => {
    const name = $('#lmName').value.trim();
    if (!name) return toast('⚠️ Inserisci un nome per la lista');
    const body = { name, icon: $('#lmIcon').value.trim() || '📋', color: $('#lmColor').value };
    const res = state.editingListId
      ? await api(`/api/lists/${state.editingListId}`, { method: 'PUT', body })
      : await api('/api/lists', { method: 'POST', body });
    if (res.ok) {
      state.data = res.data;
      if (!state.editingListId && res.list) state.activeNav = `list:${res.list.id}`;
      closeModal('listModal');
      renderAll();
      toast(`✅ Lista "${name}" salvata!`);
    }
  });

  // --- Watchlist Modal (also triggered by AHK Win+Alt+E!) ---
  function openWatchModal(item = null, prefill = null) {
    state.editingWatchId = item ? item.id : null;
    $('#watchModalTitle').textContent = item ? 'Modifica Voce Watchlist' : '📺 Salva Video / Ricerca';
    $('#wmTitle').value = item ? item.title : (prefill?.title || '');
    $('#wmUrl').value = item ? (item.url || '') : (prefill?.url || '');
    $('#wmCategory').value = item ? item.category : (prefill?.category || 'Studio');
    $('#wmPriority').value = item ? item.priority : (prefill?.priority || 'medium');
    $('#wmDue').value = item ? (item.dueDate || '') : '';
    $('#wmNotes').value = item ? (item.notes || '') : '';
    openModal('watchModal');
    setTimeout(() => { ($('#wmTitle').value ? $('#btnSaveWatch') : $('#wmTitle')).focus(); }, 50);
  }

  $('#btnSaveWatch').addEventListener('click', async () => {
    const title = $('#wmTitle').value.trim();
    if (!title) return toast('⚠️ Inserisci un titolo');
    const body = {
      title,
      url: $('#wmUrl').value.trim(),
      category: $('#wmCategory').value,
      priority: $('#wmPriority').value,
      dueDate: $('#wmDue').value,
      notes: $('#wmNotes').value
    };
    const res = state.editingWatchId
      ? await api(`/api/watchlist/${state.editingWatchId}`, { method: 'PUT', body })
      : await api('/api/watchlist', { method: 'POST', body });
    if (res.ok) {
      state.data = res.data;
      closeModal('watchModal');
      renderAll();
      toast('📺 Watchlist salvata!');
    }
  });

  // --- Quick Task Modal (triggered by AHK Win+Alt+N or Calendar click!) ---
  function openQuickTaskModal(prefill = {}) {
    $('#qtList').innerHTML = state.data.lists.map(l => `<option value="${l.id}">${esc(l.icon)} ${esc(l.name)}</option>`).join('');
    if (state.activeNav.startsWith('list:')) $('#qtList').value = state.activeNav.slice(5);
    $('#qtTitle').value = prefill.title || '';
    $('#qtPriority').value = prefill.priority || 'medium';
    $('#qtDue').value = prefill.dueDate || '';
    $('#qtTags').value = prefill.tags || '';
    openModal('quickTaskModal');
    setTimeout(() => $('#qtTitle').focus(), 40);
  }

  $('#btnSaveQuickTask').addEventListener('click', async () => {
    const raw = $('#qtTitle').value;
    if (!raw.trim()) return toast('⚠️ Scrivi cosa devi fare');
    const parsed = parseQuickText(raw);
    const manualTags = $('#qtTags').value.split(',').map(s => s.trim().replace(/^#/, '')).filter(Boolean);
    const res = await api('/api/tasks', {
      method: 'POST',
      body: {
        title: parsed.title || raw.trim(),
        listId: $('#qtList').value,
        priority: parsed.priority || $('#qtPriority').value,
        dueDate: parsed.dueDate || $('#qtDue').value,
        tags: [...new Set([...parsed.tags, ...manualTags])]
      }
    });
    if (res.ok) {
      state.data = res.data;
      closeModal('quickTaskModal');
      renderAll();
      toast('✅ Task aggiunto!');
    }
  });
  $('#qtTitle').addEventListener('keydown', e => { if (e.key === 'Enter') $('#btnSaveQuickTask').click(); });

  // --- Global Controls ---
  $$('[data-close]').forEach(b => b.addEventListener('click', () => closeModal(b.dataset.close)));
  $$('.modal-backdrop').forEach(mb => mb.addEventListener('click', (e) => { if (e.target === mb) mb.classList.remove('open'); }));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      $$('.modal-backdrop.open').forEach(m => m.classList.remove('open'));
      closeTaskDrawer();
    }
  });

  $('#searchInput').addEventListener('input', (e) => { state.search = e.target.value; renderContent(); });
  $('#sortSelect').addEventListener('change', (e) => { state.sortBy = e.target.value; renderContent(); });
  $('#chkHideDone').addEventListener('change', (e) => { state.hideDone = e.target.checked; renderContent(); });
  $$('#layoutSwitch button').forEach(b => b.addEventListener('click', () => { state.layout = b.dataset.layout; renderAll(); }));

  $('#btnCleanDone').addEventListener('click', async () => {
    if (state.activeNav === 'watchlist') {
      const res = await api('/api/watchlist/clean-done', { method: 'POST' });
      if (res.ok) { state.data = res.data; renderAll(); toast(`🧹 Rimossi ${res.removed} completati`); }
    } else {
      const listId = state.activeNav.startsWith('list:') ? state.activeNav.slice(5) : '';
      const res = await api('/api/tasks/clean-done', { method: 'POST', body: { listId } });
      if (res.ok) { state.data = res.data; renderAll(); toast(`🧹 Rimossi ${res.removed} task completati`); }
    }
  });

  $('#btnExportObs').addEventListener('click', async () => {
    const kind = state.activeNav === 'watchlist' ? 'watchlist' : 'tasks';
    const listId = state.activeNav.startsWith('list:') ? state.activeNav.slice(5) : '';
    const res = await api('/api/export/obsidian', { method: 'POST', body: { kind, listId } });
    if (res.ok) toast('📥 Esportato in Obsidian (00 - Inbox)!');
  });

  $('#btnOpenMediaHub').addEventListener('click', () => {
    api('/api/open', { method: 'POST', body: { url: 'http://127.0.0.1:47891/media.html', mode: 'app-window' } });
  });

  // --- Integrated Mini Pomodoro Timer ---
  let pomoSec = 1500;
  let pomoTimer = null;
  function updatePomoUI() {
    const m = String(Math.floor(pomoSec / 60)).padStart(2, '0');
    const s = String(pomoSec % 60).padStart(2, '0');
    $('#pomoDisplay').textContent = `${m}:${s}`;
    $('#btnPomoToggle').textContent = pomoTimer ? '⏸ Pausa' : '▶ Avvia';
  }
  function playChime() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine'; osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.14, ctx.currentTime + i * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.14 + 0.4);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(ctx.currentTime + i * 0.14); osc.stop(ctx.currentTime + i * 0.14 + 0.42);
      });
    } catch {}
  }
  $('#btnPomoToggle').addEventListener('click', () => {
    if (pomoTimer) {
      clearInterval(pomoTimer); pomoTimer = null;
    } else {
      if (pomoSec <= 0) pomoSec = 1500;
      pomoTimer = setInterval(() => {
        pomoSec--;
        updatePomoUI();
        if (pomoSec <= 0) {
          clearInterval(pomoTimer); pomoTimer = null; updatePomoUI();
          playChime();
          toast('⏰ Focus Timer completato!');
        }
      }, 1000);
    }
    updatePomoUI();
  });
  $$('.pomo-presets button').forEach(b => b.addEventListener('click', () => {
    clearInterval(pomoTimer); pomoTimer = null;
    pomoSec = Number(b.dataset.sec);
    updatePomoUI();
  }));

  // --- SSE Listener for live AHK Hotkey Triggers ---
  function handleIncomingAction(msg) {
    if (!msg || !msg.action) return;
    if (msg.action === 'switch_tab') {
      state.activeNav = msg.tab === 'watchlist' ? 'watchlist' : 'all';
      renderAll();
    } else if (msg.action === 'quick_task') {
      openQuickTaskModal(msg.prefill || {});
    } else if (msg.action === 'quick_watch') {
      state.activeNav = 'watchlist';
      renderAll();
      openWatchModal(null, msg.prefill || {});
    }
  }

  try {
    const es = new EventSource('/api/events');
    es.onmessage = (ev) => {
      try {
        const payload = JSON.parse(ev.data);
        if (payload.target === 'productivity') handleIncomingAction(payload);
      } catch {}
    };
  } catch {}

  // --- Initial Boot from URL Query Params ---
  const qs = new URLSearchParams(window.location.search);
  const initialTab = qs.get('tab');
  if (initialTab === 'watchlist') state.activeNav = 'watchlist';
  else if (initialTab === 'today') state.activeNav = 'today';

  loadData().then(() => {
    const act = qs.get('action');
    if (act === 'quick_task') {
      openQuickTaskModal({});
    } else if (act === 'quick_watch') {
      state.activeNav = 'watchlist';
      renderAll();
      openWatchModal(null, {
        title: qs.get('title') || '',
        url: qs.get('url') || '',
        category: qs.get('category') || 'Studio'
      });
    }
  });
})();
