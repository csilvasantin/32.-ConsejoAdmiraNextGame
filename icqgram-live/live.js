'use strict';
// Telegram credentials and sessions never enter browser storage. Only the personal web session authorizes these requests.
(() => {
  const q = s => document.querySelector(s), api = '/api/win95/icqgram-live/';
  const en = new URLSearchParams(location.search).get('lang') === 'en';
  const text = (es, english) => en ? english : es;
  document.documentElement.lang = en ? 'en' : 'es';
  const ui = {
    back: text('‹ Chats', '‹ Chats'), refresh: text('Actualizar', 'Refresh'), logout: text('Desconectar', 'Disconnect'),
    loginIntro: text('Conecta tu Telegram personal. La sesión se conserva en la nube.', 'Connect your personal Telegram. Your session is kept in the cloud.'),
    loginSubmit: text('Continuar', 'Continue'), loginReset: text('Empezar de nuevo', 'Start again'), legacy: text('Usar Legacy', 'Use Legacy'),
    retry: text('Reintentar', 'Retry'), submit: text('Enviar', 'Send'), cancel: text('Cancelar', 'Cancel'), confirm: text('Confirmar envío', 'Confirm send'), draftLabel: text('Respuesta', 'Reply'),
  };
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
  function showLogin() {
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
    S.chat = target;
    if (target) document.body.dataset.chatId = String(target.id); else delete document.body.dataset.chatId;
    document.body.dataset.replyTo = '';
    if (!auto) { items.replaceChildren(); status(text('Cargando…', 'Loading…')); }
    try {
      const result = await call(target ? 'messages?chatId=' + encodeURIComponent(target.id) : 'dialogs', undefined, controller.signal);
      if (generation !== S.generation || controller.signal.aborted || S.disposed) return;
      const rows = target ? result.messages : result.dialogs;
      if (!Array.isArray(rows)) throw { code: 'unavailable' };
      q('#login').hidden = true; q('#composer').hidden = !target; q('#back').hidden = !target;
      q('#heading').textContent = target ? target.title || target.name || 'Telegram' : 'ICQGram Live';
      status(rows.length ? '' : target ? text('Sin mensajes', 'No messages') : text('Sin conversaciones', 'No conversations'));
      const follow = target && (!auto || items.scrollHeight - items.scrollTop - items.clientHeight < 18);
      const nodes = rows.map(row => {
        if (!target) {
          const button = make('button', (row.title || row.name || text('Sin nombre', 'Unnamed')) + (row.unread ? ' (' + row.unread + ')' : ''));
          button.type = 'button'; button.className = 'chat'; button.onclick = () => load(row); return button;
        }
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
  window.addEventListener('pagehide', () => { S.disposed = true; S.generation++; clearTimeout(S.timer); S.request?.abort(); credential.value = ''; clearDraft(); items.replaceChildren(); });
  window.IcqgramLiveEstado = { recargar: () => { if (S.chat && !S.sending) load(S.chat, true); }, limpiarRespuesta: () => { S.reply = null; document.body.dataset.replyTo = ''; q('#quote').hidden = true; q('#quote').textContent = ''; } };
  connect();
})();
