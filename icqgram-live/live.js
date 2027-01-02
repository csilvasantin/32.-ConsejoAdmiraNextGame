'use strict';
// Telegram credentials and sessions never enter browser storage. Only the personal web session authorizes these requests.
(() => {
  const q = s => document.querySelector(s), api = '/api/win95/icqgram-live/';
  let en = new URLSearchParams(location.search).get('lang') === 'en';
  try { if (window.parent !== window && window.parent.AdmiraIdioma) en = window.parent.AdmiraIdioma.lang() === 'en'; } catch (_) {}
  const text = (es, english) => { if (window.IcqgramIdioma) window.IcqgramIdioma.registrar(es, english); return en ? english : es; };
  document.documentElement.lang = en ? 'en' : 'es';
  const ui = {
    back: text('‹ Chats', '‹ Chats'), refresh: text('Actualizar', 'Refresh'), logout: text('Desconectar', 'Disconnect'),
    loginIntro: text('Conecta tu Telegram personal. La sesión se conserva en la nube.', 'Connect your personal Telegram. Your session is kept in the cloud.'),
    loginSubmit: text('Continuar', 'Continue'), loginReset: text('Empezar de nuevo', 'Start again'), legacy: text('Usar Legacy', 'Use Legacy'),
    retry: text('Reintentar', 'Retry'), submit: text('Enviar', 'Send'), cancel: text('Cancelar', 'Cancel'), confirm: text('Confirmar envío', 'Confirm send'), draftLabel: text('Respuesta', 'Reply'),
  };
  const uiOriginal = {"back": ["‹ Chats", "‹ Chats"], "refresh": ["Actualizar", "Refresh"], "logout": ["Desconectar", "Disconnect"], "loginIntro": ["Conecta tu Telegram personal. La sesión se conserva en la nube.", "Connect your personal Telegram. Your session is kept in the cloud."], "loginSubmit": ["Continuar", "Continue"], "loginReset": ["Empezar de nuevo", "Start again"], "legacy": ["Usar Legacy", "Use Legacy"], "retry": ["Reintentar", "Retry"], "submit": ["Enviar", "Send"], "cancel": ["Cancelar", "Cancel"], "confirm": ["Confirmar envío", "Confirm send"], "draftLabel": ["Respuesta", "Reply"]};
  [["Actualizar", "Refresh"], ["Buscando…", "Searching…"], ["Buscar por nombre o usuario", "Search by name or username"], ["Cancelar", "Cancel"], ["Cargando…", "Loading…"], ["Comprueba el teléfono con prefijo internacional.", "Check the phone number and country code."], ["Conecta tu Telegram personal. La sesión se conserva en la nube.", "Connect your personal Telegram. Your session is kept in the cloud."], ["Conecta tu cuenta de Telegram para continuar.", "Connect your Telegram account to continue."], ["Conectando…", "Connecting…"], ["Confirmar envío", "Confirm send"], ["Continuar", "Continue"], ["Contraseña de verificación en dos pasos", "Two-step verification password"], ["Contraseña incorrecta.", "Incorrect password."], ["Código recibido en Telegram", "Code received in Telegram"], ["Desconectar", "Disconnect"], ["El código ha caducado. Empieza de nuevo.", "That code expired. Start again."], ["El código no es válido. Compruébalo.", "That code is invalid. Check it and try again."], ["Empezar de nuevo", "Start again"], ["Enviado", "Sent"], ["Enviando…", "Sending…"], ["Enviar", "Send"], ["Enviar a ", "Send to "], ["Escribe una respuesta…", "Write a reply…"], ["Esta conversación no está disponible.", "This conversation is unavailable."], ["Inicia sesión con tu cuenta personal de admira.live.", "Sign in with your personal admira.live account."], ["Introduce tu contraseña de verificación en dos pasos.", "Enter your two-step verification password."], ["La conexión ha caducado. Empieza de nuevo.", "The connection expired. Start again."], ["La operación ya está en curso. Revisa el hilo.", "The operation is already in progress. Check the conversation."], ["La sesión de Telegram ha caducado. Conecta de nuevo.", "Your Telegram session expired. Connect again."], ["Limpiar búsqueda", "Clear search"], ["Live aún no está configurado. Puedes usar Legacy.", "Live is not configured yet. You can use Legacy."], ["Live necesita tu sesión personal autorizada.", "Live requires your authorized personal session."], ["Live no está disponible ahora. Reintenta o usa Legacy.", "Live is unavailable right now. Retry or use Legacy."], ["No se ha confirmado la desconexión.", "Disconnect was not confirmed."], ["No se han encontrado usuarios ni chats", "No users or chats found"], ["Otros usuarios y chats", "Other users and chats"], ["Quitar cita", "Remove reply"], ["Reintentar", "Retry"], ["Responder", "Reply"], ["Respuesta", "Reply"], ["Se cerrará la sesión de Telegram en la nube para todos tus dispositivos.", "This will close your cloud Telegram session on all your devices."], ["Sin confirmar. Revisa el hilo antes de repetir.", "Not confirmed. Check the conversation before retrying."], ["Sin conversaciones", "No conversations"], ["Sin mensajes", "No messages"], ["Sin nombre", "Unnamed"], ["Solo se ha buscado en los chats cargados", "Only loaded chats were searched"], ["Telegram desconectado.", "Telegram disconnected."], ["Telegram pide esperar antes de reintentar.", "Telegram requires a wait before trying again."], ["Teléfono con prefijo internacional", "Phone number with country code"], ["Tú", "You"], ["Usar Legacy", "Use Legacy"], ["¿Desconectar Telegram de Live?", "Disconnect Telegram from Live?"], ["Último mensaje: ", "Last message: "], ["‹ Chats", "‹ Chats"]].forEach(([es, english]) => { if (window.IcqgramIdioma) window.IcqgramIdioma.registrar(es, english); });
  Object.entries(ui).forEach(([id, value]) => { if (id === 'refresh') q('#' + id).title = value; else q('#' + id).textContent = value; });
  q('#draft').placeholder = text('Escribe una respuesta…', 'Write a reply…');
  q('#quote').title = text('Quitar cita', 'Remove reply');
  const S = { chat: null, stage: 'phone', timer: null, request: null, generation: 0, sending: false, loggingIn: false, reply: null, pending: null, confirmation: null, authorized: false, disposed: false };
  const items = q('#items'), modal = q('#confirmDialog'), draft = q('#draft'), credential = q('#credential');
  const make = (tag, value) => { const n = document.createElement(tag); n.textContent = value; return n; };
  const status = (value, error = false) => { q('#status').textContent = value; q('#status').classList.toggle('error', error); };
  function clearDraft() {
    draft.value = ''; S.reply = null; S.pending = null; S.confirmation = null;
    q('#quote').hidden = true; q('#quote').textContent = ''; q('#feedback').textContent = '';
    if (modal.open) modal.close(); q('#preview').textContent = ''; q('#recipient').textContent = '';
  }
  const ERROR = {
    PHONE_NUMBER_INVALID: ['Comprueba el teléfono con prefijo internacional.', 'Check the phone number and country code.'],
    PHONE_CODE_INVALID: ['El código no es válido. Compruébalo.', 'That code is invalid. Check it and try again.'],
    PHONE_CODE_EXPIRED: ['El código ha caducado. Empieza de nuevo.', 'That code expired. Start again.'],
    PASSWORD_HASH_INVALID: ['Contraseña incorrecta.', 'Incorrect password.'],
    FLOOD_WAIT: ['Telegram pide esperar antes de reintentar.', 'Telegram requires a wait before trying again.'],
    SESSION_PASSWORD_NEEDED: ['Introduce tu contraseña de verificación en dos pasos.', 'Enter your two-step verification password.'],
    AUTH_KEY_UNREGISTERED: ['Conecta tu cuenta de Telegram para continuar.', 'Connect your Telegram account to continue.'],
    configured: ['Live aún no está configurado. Puedes usar Legacy.', 'Live is not configured yet. You can use Legacy.'],
    session: ['Inicia sesión con tu cuenta personal de admira.live.', 'Sign in with your personal admira.live account.'],
    forbidden: ['Live necesita tu sesión personal autorizada.', 'Live requires your authorized personal session.'],
    unavailable: ['Live no está disponible ahora. Reintenta o usa Legacy.', 'Live is unavailable right now. Retry or use Legacy.'],
    invalid_chat: ['Esta conversación no está disponible.', 'This conversation is unavailable.'],
    session_expired: ['La sesión de Telegram ha caducado. Conecta de nuevo.', 'Your Telegram session expired. Connect again.'],
    login_expired: ['La conexión ha caducado. Empieza de nuevo.', 'The connection expired. Start again.'],
    send_unknown: ['Sin confirmar. Revisa el hilo antes de repetir.', 'Not confirmed. Check the conversation before retrying.'],
    conflict: ['La operación ya está en curso. Revisa el hilo.', 'The operation is already in progress. Check the conversation.'],
  };
  for (const [alias, key] of Object.entries({ phone_invalid: 'PHONE_NUMBER_INVALID', code_invalid: 'PHONE_CODE_INVALID', code_expired: 'PHONE_CODE_EXPIRED', password_invalid: 'PASSWORD_HASH_INVALID', password_required: 'SESSION_PASSWORD_NEEDED', flood_wait: 'FLOOD_WAIT', rate_limited: 'FLOOD_WAIT', configuration_required: 'configured', login_required: 'session', not_authorized: 'forbidden', cloud_unavailable: 'unavailable', telegram_unavailable: 'unavailable' })) ERROR[alias] = ERROR[key];
  function errorText(error) {
    const code = error && error.code || 'unavailable';
    const known = ERROR[code] || (/FLOOD|RATE_LIMIT|429/.test(code) ? ERROR.FLOOD_WAIT : ERROR.unavailable);
    return known[en ? 1 : 0];
  }
  async function call(path, body, signal) {
    const options = { method: body === undefined ? 'GET' : 'POST', credentials: 'same-origin', cache: 'no-store', referrerPolicy: 'no-referrer', headers: { Accept: 'application/json' }, signal: signal || AbortSignal.timeout(30000) };
    if (body !== undefined) { options.headers['Content-Type'] = 'application/json'; options.headers['X-ICQGram-Live'] = '1'; options.body = JSON.stringify(body); }
    const response = await fetch(api + path, options);
    let data; try { data = await response.json(); } catch (_) { throw { code: 'unavailable' }; }
    if (!response.ok || !data || data.ok !== true) {
      const code = String(data && (data.error || data.code) || '');
      if (Object.hasOwn(ERROR, code)) throw { code };
      if (response.status === 401) throw { code: 'session' };
      if (response.status === 403) throw { code: 'forbidden' };
      throw { code: 'unavailable' };
    }
    return data;
  }
  function stage(value) {
    S.stage = value === 'code' || value === 'password' ? value : 'phone';
    credential.value = ''; credential.type = S.stage === 'password' ? 'password' : S.stage === 'phone' ? 'tel' : 'text';
    credential.inputMode = S.stage === 'phone' ? 'tel' : S.stage === 'code' ? 'numeric' : 'text';
    credential.maxLength = S.stage === 'phone' ? 32 : S.stage === 'code' ? 16 : 256;
    q('#loginLabel').textContent = S.stage === 'phone' ? text('Teléfono con prefijo internacional', 'Phone number with country code') : S.stage === 'code' ? text('Código recibido en Telegram', 'Code received in Telegram') : text('Contraseña de verificación en dos pasos', 'Two-step verification password');
    q('#loginReset').hidden = S.stage === 'phone';
  }
  const searchBox = q('#chatSearch'), searchInput = q('#chatSearchInput'), searchClear = q('#chatSearchClear');
  let searchEnglish = en;
  const searchText = (es, english) => { if (window.IcqgramIdioma) window.IcqgramIdioma.registrar(es, english); return searchEnglish ? english : es; };
  let chats = [], inList = false, remoteSearch = false, remoteTerm = '', remoteRows = [], remoteState = '';
  let searchTimer = null, searchRequest = null, searchGeneration = 0;
  const knownDates = new Map();
  const normal = value => String(value ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
  function timeOf(value) {
    if (value == null || value === '') return -Infinity;
    const t = typeof value === 'number' && value < 1e12 ? value * 1000 : new Date(value).getTime();
    return Number.isFinite(t) ? t : -Infinity;
  }
  function chatTime(row) {
    return Math.max(timeOf(row.date), timeOf(row.lastMessage && typeof row.lastMessage === 'object' ? row.lastMessage.date : null),
      knownDates.has(String(row.id)) ? knownDates.get(String(row.id)) : -Infinity);
  }
  function sortedChats(rows) {
    return rows.map((row, index) => ({ row, index })).sort((a, b) => {
      const x = chatTime(a.row), y = chatTime(b.row);
      return x === y ? a.index - b.index : x > y ? -1 : 1;
    }).map(item => item.row);
  }
  function matchesChat(row, query) {
    const term = normal(query).replace(/^@+/, '').trim();
    if (!term) return true;
    const fields = [row.title, row.name, row.username, ...(Array.isArray(row.usernames) ? row.usernames : []),
      ...(row.self ? ['Mensajes guardados', 'Saved Messages'] : [])].filter(Boolean).map(normal);
    return term.split(/\s+/).every(word => {
      const w = word.replace(/^@+/, '') || word;
      return fields.some(field => field.includes(w));
    });
  }
  function cancelSearch() {
    clearTimeout(searchTimer); searchTimer = null;
    searchRequest?.abort(); searchRequest = null; searchGeneration++;
  }
  function translateSearch() {
    const label = searchText('Buscar por nombre o usuario', 'Search by name or username');
    searchInput.placeholder = label; searchInput.setAttribute('aria-label', label);
    const clear = searchText('Limpiar búsqueda', 'Clear search');
    searchClear.title = clear; searchClear.setAttribute('aria-label', clear);
  }
  function setSearchLanguage(lang) {
    const next = lang === 'en';
    if (next === searchEnglish && next === en) return;
    en = next; document.documentElement.lang = next ? 'en' : 'es';
    Object.keys(ui).forEach(id => { ui[id] = text(uiOriginal[id][0], uiOriginal[id][1]); if (id === 'refresh') q('#' + id).title = ui[id]; else q('#' + id).textContent = ui[id]; });
    q('#draft').placeholder = text('Escribe una respuesta…', 'Write a reply…');
    q('#quote').title = text('Quitar cita', 'Remove reply');
    searchEnglish = next; translateSearch();
    if (inList && S.authorized) renderChats();
  }
  function rememberMessages(chat, messages) {
    let latest = -Infinity;
    for (const m of messages) latest = Math.max(latest, timeOf(m.date));
    if (Number.isFinite(latest)) {
      const id = String(chat.id);
      knownDates.set(id, Math.max(latest, knownDates.has(id) ? knownDates.get(id) : -Infinity));
    }
    return latest;
  }
  function chatButton(row) {
    const button = make('button', (row.title || row.name || text('Sin nombre', 'Unnamed')) + (row.unread ? ' (' + row.unread + ')' : ''));
    if (row.username) button.append(make('span', ' @' + row.username));
    if (row.username) button.lastChild.className = 'chat-user';
    const t = chatTime(row);
    if (Number.isFinite(t)) {
      const date = new Date(t);
      button.title = searchText('Último mensaje: ', 'Last message: ') + date.toLocaleString(searchEnglish ? 'en-GB' : 'es-ES', { dateStyle: 'short', timeStyle: 'short' });
      button.dataset.date = date.toISOString();
    }
    button.type = 'button'; button.className = 'chat'; button.dataset.chatId = String(row.id);
    button.onclick = () => load(row);
    return button;
  }
  let renderedList = '';
  function renderChats(force = false) {
    if (!inList || !S.authorized || S.disposed) return;
    const raw = searchInput.value.trim(), query = normal(raw).replace(/^@+/, '').trim();
    searchBox.hidden = false;
    searchClear.disabled = !searchInput.value;
    const local = sortedChats(chats.filter(row => matchesChat(row, query)));
    const ids = new Set(chats.map(row => String(row.id)));
    const extra = query && remoteTerm === raw ? sortedChats(remoteRows.filter(row => {
      const id = String(row.id);
      if (ids.has(id) || !matchesChat(row, query)) return false;
      ids.add(id); return true;
    })) : [];
    const signature = JSON.stringify([local.map(row => [row, chatTime(row) === -Infinity ? null : chatTime(row)]),
      extra.map(row => [row, chatTime(row) === -Infinity ? null : chatTime(row)]), query, remoteState, searchEnglish, chats.length]);
    if (!force && signature === renderedList) return;
    renderedList = signature;
    const focused = items.contains(document.activeElement) ? document.activeElement.dataset?.chatId : null;
    const scroll = items.scrollTop;
    const nodes = local.map(chatButton);
    if (extra.length) {
      const label = make('div', searchText('Otros usuarios y chats', 'Other users and chats'));
      label.className = 'chat-section'; nodes.push(label, ...extra.map(chatButton));
    }
    let note = '';
    if (query) {
      if (remoteState === 'searching' && !local.length && !extra.length) note = searchText('Buscando…', 'Searching…');
      else if (!local.length && !extra.length) note = searchText('No se han encontrado usuarios ni chats', 'No users or chats found');
      if (remoteState === 'unavailable') note += (note ? ' · ' : '') + searchText('Solo se ha buscado en los chats cargados', 'Only loaded chats were searched');
    }
    if (note) { const n = make('div', note); n.className = 'chat-empty'; n.setAttribute('role', 'status'); nodes.push(n); }
    items.replaceChildren(...nodes);
    items.scrollTop = scroll;
    if (focused != null) {
      const again = [...items.querySelectorAll('.chat')].find(n => n.dataset.chatId === focused);
      again?.focus({ preventScroll: true });
    }
  }
  async function runRemoteSearch(force = false) {
    cancelSearch();
    const raw = searchInput.value.trim();
    const term = normal(raw).replace(/^@+/, '').trim();
    if (!inList || !S.authorized || S.disposed || !remoteSearch || term.length < 2) {
      remoteState = ''; renderChats(); return;
    }
    if (!force && remoteTerm === raw && remoteState === 'done') return;
    const gen = searchGeneration, controller = new AbortController();
    searchRequest = controller;
    const timeout = setTimeout(() => controller.abort(), 30000);
    if (remoteTerm !== raw) { remoteRows = []; remoteTerm = raw; }
    remoteState = 'searching'; renderChats();
    try {
      const result = await call('search', { q: raw }, controller.signal);
      if (gen !== searchGeneration || S.disposed || !S.authorized) return;
      if (!Array.isArray(result.dialogs)) throw { code: 'unavailable' };
      remoteRows = result.dialogs; remoteState = 'done';
    } catch (error) {
      if (gen !== searchGeneration || S.disposed) return;
      if (['session', 'forbidden', 'login_required', 'not_authorized', 'session_expired', 'AUTH_KEY_UNREGISTERED'].includes(error.code)) {
        showLogin(); stage('phone'); status(errorText(error), true); return;
      }
      remoteState = 'unavailable';
    } finally { clearTimeout(timeout); }
    if (gen === searchGeneration && inList) renderChats();
  }
  // Compatibilidad con el Worker anterior: obtiene las fechas mediante la lectura
  // de conversaciones ya autorizada. Solo conserva las fechas, en memoria.
  let fallbackRequest = null, fallbackFinished = 0;
  function stopFallback() {
    fallbackRequest?.abort(); fallbackRequest = null;
  }
  async function startFallback(force) {
    stopFallback();
    clearTimeout(S.timer);
    const interval = Math.max(45000, chats.length * 1000);
    const elapsed = Date.now() - fallbackFinished;
    if (!force && fallbackFinished && elapsed < interval) {
      S.timer = setTimeout(() => load(null, true), interval - elapsed);
      return;
    }
    const controller = fallbackRequest = new AbortController();
    const snapshot = chats.slice();
    let paused = false;
    for (const row of snapshot) {
      if (controller.signal.aborted || !inList || !S.authorized || S.disposed) return;
      try {
        const timeout = setTimeout(() => controller.abort(), 30000);
        let result;
        try { result = await call('messages?chatId=' + encodeURIComponent(row.id), undefined, controller.signal); }
        finally { clearTimeout(timeout); }
        if (controller.signal.aborted || !inList || !S.authorized || S.disposed) return;
        if (Array.isArray(result.messages)) rememberMessages(row, result.messages);
        renderChats();
      } catch (_) {
        // The current controller may have timed out; stop and retry on the next cycle.
        paused = true;
        break;
      }
    }
    if (fallbackRequest !== controller || !inList || !S.authorized || S.disposed) return;
    fallbackRequest = null;
    fallbackFinished = Date.now();
    S.timer = setTimeout(() => load(null, true), paused ? Math.max(interval, 120000) : interval);
  }
  function hideSearch() {
    stopFallback();
    cancelSearch(); inList = false; searchBox.hidden = true; renderedList = '';
  }
  translateSearch();
  searchInput.addEventListener('input', () => {
    cancelSearch(); remoteRows = []; remoteTerm = ''; remoteState = '';
    items.scrollTop = 0;
    renderChats();
    if (normal(searchInput.value).replace(/^@+/, '').trim().length >= 2 && remoteSearch) {
      searchTimer = setTimeout(() => runRemoteSearch(), 350);
    }
  });
  function clearSearch() {
    cancelSearch(); searchInput.value = ''; remoteRows = []; remoteTerm = ''; remoteState = '';
    items.scrollTop = 0; renderChats(); searchInput.focus();
  }
  searchClear.onclick = clearSearch;
  searchInput.addEventListener('keydown', event => {
    if (event.key === 'Escape' && searchInput.value) { event.preventDefault(); event.stopPropagation(); clearSearch(); }
    else if (event.key === 'Enter') {
      event.preventDefault();
      const first = items.querySelector('.chat');
      if (first) first.click();
    } else if (event.key === 'ArrowDown') {
      const first = items.querySelector('.chat');
      if (first) { event.preventDefault(); first.focus(); }
    }
  });
  window.addEventListener('message', event => {
    if (parent === window || event.origin !== location.origin || event.source !== parent) return;
    if (event.data?.type === 'icqgram-live:language' && ['es', 'en'].includes(event.data.lang)) { setSearchLanguage(event.data.lang); if (window.IcqgramIdioma) window.IcqgramIdioma.actualizar(); }
  });

  function showLogin() {
    hideSearch(); fallbackFinished = 0; chats = []; remoteRows = []; remoteTerm = ''; remoteState = ''; remoteSearch = false;
    knownDates.clear(); searchInput.value = '';
    S.authorized = false; S.chat = null; clearTimeout(S.timer); S.request?.abort(); clearDraft(); items.replaceChildren();
    q('#login').hidden = false; q('#composer').hidden = true; q('#logout').hidden = true; q('#back').hidden = true; q('#heading').textContent = 'ICQGram Live';
  }
  async function connect() {
    if (S.disposed || S.sending || S.loggingIn) return;
    const generation = ++S.generation; clearTimeout(S.timer); S.request?.abort();
    q('#retry').hidden = true; status(text('Conectando…', 'Connecting…'));
    try {
      const state = await call('status'); if (generation !== S.generation || S.disposed) return;
      if (state.cloud !== true || state.configured !== true) throw { code: 'configured' };
      if (!state.authorized) { showLogin(); stage(state.stage); status(''); return; }
      S.authorized = true; q('#login').hidden = true; q('#logout').hidden = false;
      await load(null);
    } catch (error) {
      if (generation !== S.generation || S.disposed) return;
      showLogin(); q('#login').hidden = true; q('#retry').hidden = false; status(errorText(error), true);
    }
  }
  async function load(target, auto = false) {
    if (S.disposed || S.sending || !S.authorized) return;
    if (String(target?.id ?? '') !== String(S.chat?.id ?? '')) { clearDraft(); q('#composer').hidden = true; }
    clearTimeout(S.timer); S.request?.abort();
    const controller = S.request = new AbortController(), generation = ++S.generation;
    const timeout = setTimeout(() => controller.abort(), 30000);
    const wasList = inList;
    S.chat = target;
    stopFallback();
    if (target) hideSearch();
    if (target) document.body.dataset.chatId = String(target.id); else delete document.body.dataset.chatId;
    document.body.dataset.replyTo = '';
    const preserveList = !target && wasList;
    if (!auto) {
      if (!preserveList) items.replaceChildren();
      status(text('Cargando…', 'Loading…'));
    }
    try {
      const result = await call(target ? 'messages?chatId=' + encodeURIComponent(target.id) : 'dialogs', undefined, controller.signal);
      if (generation !== S.generation || controller.signal.aborted || S.disposed) return;
      const rows = target ? result.messages : result.dialogs;
      if (!Array.isArray(rows)) throw { code: 'unavailable' };
      q('#login').hidden = true; q('#composer').hidden = !target; q('#back').hidden = !target;
      q('#heading').textContent = target ? target.title || target.name || 'Telegram' : 'ICQGram Live';
      status(rows.length ? '' : target ? text('Sin mensajes', 'No messages') : text('Sin conversaciones', 'No conversations'));
      const follow = target && (!auto || items.scrollHeight - items.scrollTop - items.clientHeight < 18);
      if (!target) {
        const firstList = !inList;
        chats = rows; inList = true; remoteSearch = result.search === true;
        renderChats(firstList || !preserveList && !auto);
        if ((!auto || firstList) && searchInput.value.trim()) runRemoteSearch(true);
        else if (remoteTerm && remoteState === '' && searchInput.value.trim() && !searchTimer) runRemoteSearch();
        if (!remoteSearch && chats.length && !chats.some(row => row.date != null || row.lastMessage && typeof row.lastMessage === 'object' && row.lastMessage.date != null)) {
          startFallback(!auto && wasList);
        } else {
          S.timer = setTimeout(() => load(null, true), 15000);
        }
        return;
      }
      rememberMessages(target, rows);
      const nodes = rows.map(row => {
        const article = make('article', String(row.text ?? '')); article.classList.toggle('out', !!row.out);
        article.dataset.mid = String(row.id); if (row.replyTo != null) article.dataset.replyTo = String(row.replyTo);
        try { const fd = new Date(typeof row.date === 'number' && row.date < 1e12 ? row.date * 1000 : row.date); if (Number.isFinite(fd.getTime())) article.dataset.fecha = fd.toISOString(); } catch (_) {}
        let when = ''; try { const date = new Date(typeof row.date === 'number' && row.date < 1e12 ? row.date * 1000 : row.date); if (Number.isFinite(date.getTime())) when = ' · ' + date.toLocaleString(en ? 'en-GB' : 'es-ES', { dateStyle: 'short', timeStyle: 'short' }); } catch (_) {}
        const senderBc = typeof row.sender === 'string' ? row.sender : row.sender?.name || target.title || target.name || 'Telegram';
        if (!row.out && window.AdmiraBocadillos && window.AdmiraBocadillos.esConsejero(senderBc)) article.classList.add('bocadillo-consejero');
        article.prepend(make('b', (row.out ? text('Tú', 'You') : senderBc) + when));
        const answer = make('button', text('Responder', 'Reply')); answer.type = 'button';
        answer.onclick = () => { S.reply = row.id; document.body.dataset.replyTo = String(row.id); q('#quote').textContent = '× ' + String(row.text ?? '').slice(0, 55); q('#quote').hidden = false; draft.focus(); };
        article.append(answer); return article;
      });
      items.replaceChildren(...nodes); if (follow) items.scrollTop = items.scrollHeight;
      if (target && window.IcqgramLiveAdjuntos) try { window.IcqgramLiveAdjuntos.decorar(rows); } catch (_) {}
      S.timer = setTimeout(() => load(target, true), 30000);
    } catch (error) {
      if (generation !== S.generation || S.disposed) return;
      if (['session', 'forbidden', 'login_required', 'not_authorized', 'session_expired', 'AUTH_KEY_UNREGISTERED'].includes(error.code)) { showLogin(); stage('phone'); }
      status(errorText(error), true); q('#retry').hidden = false;
    } finally { clearTimeout(timeout); }
  }
  q('#loginForm').onsubmit = async event => {
    event.preventDefault(); if (S.loggingIn || !credential.value.trim()) return;
    S.loggingIn = true; q('#loginSubmit').disabled = true; q('#loginReset').disabled = true;
    const body = { [S.stage]: credential.value }; credential.value = ''; status(text('Conectando…', 'Connecting…'));
    try {
      const result = await call('login', body); if (S.disposed) return;
      if (result.authorized === true || result.stage === 'ready') {
        S.authorized = true; q('#login').hidden = true; q('#logout').hidden = false; await load(null);
      } else if (result.stage === 'code' || result.stage === 'password') { stage(result.stage); status(''); credential.focus(); }
      else throw { code: 'unavailable' };
    } catch (error) {
      if (S.disposed) return;
      if (error.code === 'SESSION_PASSWORD_NEEDED' || error.code === 'password_required') stage('password');
      status(errorText(error), true);
    } finally { delete body.phone; delete body.code; delete body.password; S.loggingIn = false; q('#loginSubmit').disabled = false; q('#loginReset').disabled = false; }
  };
  q('#loginReset').onclick = () => { if (!S.loggingIn) { stage('phone'); status(''); } };
  q('#back').onclick = () => load(null); q('#refresh').onclick = () => S.authorized ? load(S.chat) : connect(); q('#retry').onclick = connect;
  q('#legacy').onclick = () => { if (parent !== window) parent.postMessage({ type: 'icqgram-live:legacy' }, location.origin); };
  q('#quote').onclick = () => { S.reply = null; document.body.dataset.replyTo = ''; q('#quote').hidden = true; q('#quote').textContent = ''; draft.focus(); };
  q('#cancel').onclick = () => { S.confirmation = null; modal.close(); };
  q('#submit').onclick = () => {
    if (!S.chat || S.sending || !draft.value.trim()) return;
    const candidate = { chatId: String(S.chat.id), text: draft.value, replyTo: S.reply ?? null };
    if (!S.pending || S.pending.chatId !== candidate.chatId || S.pending.text !== candidate.text || S.pending.replyTo !== candidate.replyTo) S.pending = { ...candidate, idempotencyKey: crypto.randomUUID() };
    S.confirmation = { type: 'send', body: { ...S.pending } };
    q('#recipient').textContent = text('Enviar a ', 'Send to ') + (S.chat.title || S.chat.name || 'Telegram');
    q('#preview').textContent = candidate.text; q('#confirm').textContent = ui.confirm; modal.showModal(); q('#cancel').focus();
  };
  q('#logout').onclick = () => {
    if (S.sending || S.loggingIn) return;
    S.confirmation = { type: 'logout' };
    q('#recipient').textContent = text('¿Desconectar Telegram de Live?', 'Disconnect Telegram from Live?');
    q('#preview').textContent = text('Se cerrará la sesión de Telegram en la nube para todos tus dispositivos.', 'This will close your cloud Telegram session on all your devices.');
    q('#confirm').textContent = ui.logout; modal.showModal(); q('#cancel').focus();
  };
  q('#confirm').onclick = async () => {
    if (!modal.open || !S.confirmation || S.sending) return;
    const action = S.confirmation; S.confirmation = null; S.sending = true; modal.close(); clearTimeout(S.timer); S.request?.abort();
    const controls = [...document.querySelectorAll('button,input,textarea')]; controls.forEach(n => { n.disabled = true; });
    q('#feedback').textContent = text('Enviando…', 'Sending…');
    let sent = false, disconnected = false;
    try {
      if (action.type === 'logout') { await call('logout', {}); disconnected = true; }
      else { const result = await call('send', action.body); sent = result.sent === true; if (!sent) throw { code: 'unavailable' }; }
    } catch (_) {
      q('#feedback').textContent = action.type === 'logout' ? text('No se ha confirmado la desconexión.', 'Disconnect was not confirmed.') : text('Sin confirmar. Revisa el hilo antes de repetir.', 'Not confirmed. Check the conversation before retrying.');
      if (action.type === 'logout') status(q('#feedback').textContent, true);
    } finally {
      S.sending = false; controls.forEach(n => { n.disabled = false; });
      if (S.disposed) return;
      if (disconnected) { showLogin(); stage('phone'); status(text('Telegram desconectado.', 'Telegram disconnected.')); }
      else if (action.type === 'send') {
        if (sent) { clearDraft(); q('#feedback').textContent = text('Enviado', 'Sent'); }
        await load(S.chat, true);
      }
    }
  };
  modal.addEventListener('cancel', () => { S.confirmation = null; });
  window.addEventListener('pagehide', () => { stopFallback(); cancelSearch(); S.disposed = true; S.generation++; clearTimeout(S.timer); S.request?.abort(); credential.value = ''; clearDraft(); items.replaceChildren(); });
  window.IcqgramLiveEstado = { recargar: () => { if (S.chat && !S.sending) load(S.chat, true); }, limpiarRespuesta: () => { S.reply = null; document.body.dataset.replyTo = ''; q('#quote').hidden = true; q('#quote').textContent = ''; } };
  connect();
})();
