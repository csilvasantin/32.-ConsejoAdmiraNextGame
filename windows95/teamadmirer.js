(function () {
  'use strict';
  if (window.TeamAdmirer) return;
  var win = document.getElementById('rcw'), panel = document.getElementById('taPanel');
  if (!win || !panel) return;
  var state = { data: null, filter: 'signage', tab: 'state', device: '', deviceName: '', opened: win.style.display !== 'none', pending: false, unauthorized: false, failed: false, timer: null, controller: null, generation: 0 };
  var ES = {
    inventory: 'Estado e inventario', all: 'Todos', signage: 'Cartelería digital', fleet: 'Equipos AdmiraNeXT', iot: 'IoT',
    state: 'Estado', energy: 'Energía', orders: 'Órdenes', contentTab: 'Contenidos', refresh: 'Actualizar', legacy: 'Abrir /control antiguo ↗',
    eyebrow: 'CONTROL DE LA RED', heading: 'Cada pantalla. Una misma vista.', subtitle: 'Cartelería, equipos e IoT en tiempo real.', poll: 'Cada 15 s',
    total: 'Inventario', active: 'Con señal', attention: 'Revisar', sync: 'Última consulta', sections: 'Secciones', language: 'Idioma', filters: 'Filtrar dispositivos', summary: 'Resumen',
    loading: 'Consultando la red…', empty: 'No hay dispositivos en este grupo.', error: 'No se pudo consultar la red. Puedes volver a intentarlo con Actualizar.',
    previous: 'La consulta ha fallado. Se muestra la última lectura; puede haber cambiado.', degraded: 'Algunas fuentes no responden. Los estados sin confirmar aparecen como «Sin señal».',
    login: 'Inicia sesión para consultar el estado de los dispositivos.', loginButton: 'Iniciar sesión', locked: 'Sesión caducada · inicia sesión',
    playing: 'Reproduciendo', paused: 'En pausa', stalled: 'Atascado', standby: 'En espera', offline: 'Sin conexión', online: 'En línea', unknown: 'Sin señal',
    content: 'Contenido', playlist: 'Playlist', player: 'Player', noContent: 'Sin contenido confirmado', noPlaylist: 'Sin playlist confirmada', noPlayer: 'Sin player confirmado',
    signal: 'Última señal', noSignal: 'Sin señal confirmada', now: 'ahora', ago: 'hace ', second: 's', minute: 'min', hour: 'h', day: 'd', devices: 'dispositivos', shown: 'visibles', phase: 'Fase ',
    energyFuture: 'Los controles de energía se incorporarán en la fase 2. Mientras tanto, puedes usar el control antiguo.',
    ordersFuture: 'Las órdenes a equipos se incorporarán en la fase 3. Mientras tanto, puedes usar el control antiguo.',
    contentFuture: 'La gestión de contenidos se incorporará en la fase 4. Aquí ya puedes consultar el contenido y la playlist de cada player en Estado.',
    source_unavailable: 'Fuente no disponible', signal_stale: 'Señal antigua', playback_stalled: 'Reproducción atascada', player_stopped: 'Player detenido', physical_unconfirmed: 'Estado físico sin confirmar', executor_stale: 'Ejecutor sin latido reciente', playback_unconfirmed: 'Reproducción sin confirmar', configured_no_signal: 'Configurada · sin señal', alert: 'Requiere revisión'
  };
  var EN = {
    inventory: 'Status and inventory', all: 'All', signage: 'Digital signage', fleet: 'AdmiraNeXT computers', iot: 'IoT',
    state: 'Status', energy: 'Power', orders: 'Commands', contentTab: 'Content', refresh: 'Refresh', legacy: 'Open legacy /control ↗',
    eyebrow: 'NETWORK CONTROL', heading: 'Every screen. One shared view.', subtitle: 'Live status for signage, computers and IoT.', poll: 'Every 15 s',
    total: 'Inventory', active: 'Reporting', attention: 'Review', sync: 'Last checked', sections: 'Sections', language: 'Language', filters: 'Filter devices', summary: 'Summary',
    loading: 'Checking the network…', empty: 'No devices in this group.', error: 'The network could not be checked. Try again with Refresh.',
    previous: 'The check failed. The last reading is shown; its status may have changed.', degraded: 'Some sources are unavailable. Unconfirmed states are shown as “No signal”.',
    login: 'Sign in to view device status.', loginButton: 'Sign in', locked: 'Session expired · sign in',
    playing: 'Playing', paused: 'Paused', stalled: 'Stalled', standby: 'Standby', offline: 'Offline', online: 'Online', unknown: 'No signal',
    content: 'Content', playlist: 'Playlist', player: 'Player', noContent: 'No confirmed content', noPlaylist: 'No confirmed playlist', noPlayer: 'No confirmed player',
    signal: 'Last signal', noSignal: 'No confirmed signal', now: 'now', ago: '', second: 's ago', minute: 'min ago', hour: 'h ago', day: 'd ago', devices: 'devices', shown: 'visible', phase: 'Phase ',
    energyFuture: 'Power controls will be added in phase 2. You can continue using the legacy control in the meantime.',
    ordersFuture: 'Device commands will be added in phase 3. You can continue using the legacy control in the meantime.',
    contentFuture: 'Content management will be added in phase 4. You can already view each player’s content and playlist in Status.',
    source_unavailable: 'Source unavailable', signal_stale: 'Old signal', playback_stalled: 'Playback stalled', player_stopped: 'Player stopped', physical_unconfirmed: 'Physical status unconfirmed', executor_stale: 'No recent executor heartbeat', playback_unconfirmed: 'Playback unconfirmed', configured_no_signal: 'Configured · no signal', alert: 'Needs review'
  };
  function lang() {
    try { if (window.AdmiraIdioma && window.AdmiraIdioma.lang) return window.AdmiraIdioma.lang() === 'en' ? 'en' : 'es'; } catch (_) {}
    var value = new URLSearchParams(location.search).get('lang');
    try { value = value || localStorage.getItem('admira-idioma') || localStorage.getItem('admiranext_expert_lang'); } catch (_) {}
    return String(value || document.documentElement.lang).indexOf('en') === 0 ? 'en' : 'es';
  }
  function words() { return lang() === 'en' ? EN : ES; }
  function get(id) { return document.getElementById(id); }
  function put(id, value) { var e = get(id); if (e) e.textContent = value; }
  function nodes(selector) { return Array.prototype.slice.call(panel.querySelectorAll(selector)); }
  function visible() { return state.opened && win.style.display !== 'none' && !document.hidden; }
  function safeText(value, fallback) {
    if (value && typeof value === 'object') value = value.title || value.name || '';
    return typeof value === 'string' && value.trim() ? value.slice(0,200) : (fallback || '');
  }
  function clock(value) {
    var d = new Date(value); if (!value || !isFinite(d.getTime())) return '—';
    return d.toLocaleTimeString(lang() === 'en' ? 'en-GB' : 'es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }
  function lastSignal(value, w) {
    var d = new Date(value); if (!value || !isFinite(d.getTime())) return w.noSignal;
    var age = Math.max(0,Math.floor((Date.now() - d.getTime()) / 1000));
    if (age < 5) return w.signal + ': ' + w.now;
    var amount = age, unit = w.second;
    if (age >= 86400) { amount = Math.floor(age/86400); unit = w.day; }
    else if (age >= 3600) { amount = Math.floor(age/3600); unit = w.hour; }
    else if (age >= 60) { amount = Math.floor(age/60); unit = w.minute; }
    return w.signal + ': ' + w.ago + amount + ' ' + unit;
  }
  function element(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function icon(category) {
    var e = element('span','ta-device-icon'); e.setAttribute('aria-hidden','true');
    var svg = document.createElementNS('http://www.w3.org/2000/svg','svg'); svg.setAttribute('viewBox','0 0 24 24');
    var path = document.createElementNS('http://www.w3.org/2000/svg','path');
    path.setAttribute('d',category === 'iot' ? 'M8 3h8v18H8zM10 6h4M11 18h2M4 8H2m2 4H1m3 4H2m18-8h2m-2 4h3m-3 4h2' : category === 'fleet' ? 'M4 4h16v13H4zM8 21h8M12 17v4M7 7h10' : 'M3 4h18v13H3zM8 21h8M12 17v4M7 8v5l5-2.5z');
    svg.appendChild(path); e.appendChild(svg); return e;
  }
  function detail(card,label,value) {
    var dl = element('dl','ta-detail'), dd = element('dd','',value);
    dd.title = value; dl.appendChild(element('dt','',label)); dl.appendChild(dd); card.appendChild(dl);
  }
  function card(device,w) {
    var s = Object.prototype.hasOwnProperty.call(ES,device.state) && /^(playing|paused|stalled|standby|offline|online|unknown)$/.test(device.state) ? device.state : 'unknown';
    var alerts = Array.isArray(device.alerts) ? device.alerts.slice(0,3) : [];
    var box = element('article','ta-card' + (alerts.length ? ' has-alert' : ''));
    box.dataset.state = s; box.dataset.category = device.category; box.dataset.device = safeText(device.id);
    if (state.device && (device.id === state.device || device.id === 'fleet:'+state.device || device.id === 'fleet-'+state.device || (state.deviceName && safeText(device.name).toLowerCase() === state.deviceName.toLowerCase()))) box.classList.add('is-selected');
    var head = element('div','ta-card-head'); head.appendChild(icon(device.category)); head.appendChild(element('h3','ta-card-name',safeText(device.name,'Device'))); box.appendChild(head);
    box.appendChild(element('div','ta-category',w[device.category] || w.iot));
    box.appendChild(element('div','ta-device-state',w[s]));
    detail(box,w.content,safeText(device.content,w.noContent));
    detail(box,w.playlist,safeText(device.playlist,w.noPlaylist));
    detail(box,w.player,safeText(device.player,w.noPlayer));
    if (alerts.length) { var ul = element('ul','ta-alerts'); alerts.forEach(function (a) { ul.appendChild(element('li','',w[a] || w.alert)); }); box.appendChild(ul); }
    var signal = element('p','ta-last-seen',lastSignal(device.lastSeen,w));
    if (device.lastSeen) signal.title = new Date(device.lastSeen).toLocaleString(lang() === 'en' ? 'en-GB' : 'es-ES');
    box.appendChild(signal); return box;
  }
  function render() {
    var w = words(), data = state.data, devices = data && Array.isArray(data.devices) ? data.devices : [];
    put('rcEq',state.deviceName || w.inventory); put('rcEquipos',w.all); put('rcRefresh',w.refresh); put('rcExt',w.legacy);
    put('taTabState',w.state); put('taTabEnergy',w.energy); put('taTabOrders',w.orders); put('taTabContent',w.contentTab);
    panel.querySelector('[role=tablist]').setAttribute('aria-label',w.sections); panel.querySelector('.ta-languages').setAttribute('aria-label',w.language);
    panel.querySelector('.ta-filters').setAttribute('aria-label',w.filters); panel.querySelector('.ta-summary').setAttribute('aria-label',w.summary);
    put('taEyebrow',w.eyebrow); put('taHeading',w.heading); put('taSubtitle',w.subtitle); put('taPoll',w.poll);
    put('taTotalLabel',w.total); put('taActiveLabel',w.active); put('taAttentionLabel',w.attention); put('taSyncLabel',w.sync);
    put('taTotal',data ? devices.length : '—');
    put('taActive',data ? devices.filter(function (d) { return /^(playing|online|paused|standby|stalled)$/.test(d.state); }).length : '—');
    put('taAttention',data ? devices.filter(function (d) { return /^(stalled|offline|unknown)$/.test(d.state) || (d.alerts && d.alerts.length); }).length : '—');
    put('taSync',data ? clock(data.updatedAt) : '—');
    nodes('[data-ta-filter]').forEach(function (b) { var id = b.dataset.taFilter; b.textContent = w[id]; b.setAttribute('aria-pressed',String(state.filter === id)); });
    nodes('[data-ta-lang]').forEach(function (b) { b.setAttribute('aria-pressed',String(lang() === b.dataset.taLang)); });
    nodes('[data-ta-tab]').forEach(function (b) { b.setAttribute('aria-selected',String(state.tab === b.dataset.taTab)); b.tabIndex = state.tab === b.dataset.taTab ? 0 : -1; });
    get('taState').hidden = state.tab !== 'state'; get('taFuture').hidden = state.tab === 'state';
    var phase = {energy:2,orders:3,content:4}[state.tab] || 2;
    put('taFuturePhase',w.phase + phase); put('taFutureTitle',state.tab === 'content' ? w.contentTab : w[state.tab]);
    put('taFutureText',w[(state.tab === 'state' ? 'energy' : state.tab)+'Future']); put('taFutureLink',w.legacy);
    get('taFuture').setAttribute('aria-labelledby', {energy:'taTabEnergy',orders:'taTabOrders',content:'taTabContent'}[state.tab] || 'taTabEnergy');
    put('taLoginText',w.login); put('taLoginButton',w.loginButton); get('taLogin').hidden = !state.unauthorized;
    var filtered = devices.filter(function (d) { return state.filter === 'all' || d.category === state.filter; });
    var grid = get('taGrid'); grid.textContent = ''; filtered.forEach(function (d) { grid.appendChild(card(d,w)); });
    var degraded = data && Array.isArray(data.sources) && data.sources.some(function (s) { return s.status !== 'ok'; });
    var source = get('taSources'); source.hidden = !degraded || state.unauthorized; source.textContent = w.degraded;
    var message = get('taMessage'); message.classList.toggle('is-error',state.failed);
    message.textContent = state.unauthorized ? '' : state.failed ? (data ? w.previous : w.error) : !data ? w.loading : !filtered.length ? w.empty : '';
    message.hidden = !message.textContent;
    put('rcSt',state.unauthorized ? w.locked : 'TeamAdmirer · ' + (data ? filtered.length + ' ' + w.shown + ' / ' + devices.length + ' ' + w.devices : w.loading));
  }
  function stop() {
    clearTimeout(state.timer); state.timer = null; state.generation++;
    if (state.controller) state.controller.abort(); state.controller = null; state.pending = false;
  }
  function schedule() { clearTimeout(state.timer); if (visible() && !state.unauthorized) state.timer = setTimeout(refresh,15000); }
  async function refresh() {
    if (!visible() || state.pending) return;
    clearTimeout(state.timer); state.pending = true;
    var generation = ++state.generation, controller = new AbortController(); state.controller = controller;
    var timeout = setTimeout(function () { controller.abort(); },12000);
    try {
      var r = await fetch('/api/win95/teamadmirer/estado',{credentials:'same-origin',cache:'no-store',signal:controller.signal,headers:{Accept:'application/json'}});
      if (generation !== state.generation) return;
      if (r.status === 401) { state.data = null; state.unauthorized = true; state.failed = false; render(); return; }
      if (!r.ok) throw new Error('network');
      var d = await r.json(); if (!d || d.ok !== true || !Array.isArray(d.devices)) throw new Error('shape');
      if (generation !== state.generation || !visible()) return;
      state.data = d; state.unauthorized = false; state.failed = false; render();
    } catch (_) { if (generation === state.generation && visible()) { state.failed = true; render(); } }
    finally { clearTimeout(timeout); if (generation === state.generation) { state.pending = false; state.controller = null; schedule(); } }
  }
  function filter(value) { if (!/^(all|signage|fleet|iot)$/.test(value)) return; state.filter = value; state.device = ''; state.deviceName = ''; state.tab = 'state'; render(); }
  function setLanguage(value) {
    try { localStorage.setItem('admira-idioma',value); } catch (_) {}
    if (window.AdmiraIdioma && window.AdmiraIdioma.set) window.AdmiraIdioma.set(value);
    else { document.documentElement.lang = value; render(); }
  }
  panel.addEventListener('click',function (e) {
    var b = e.target.closest('button'); if (!b || !panel.contains(b)) return;
    if (b.hasAttribute('data-ta-filter')) filter(b.dataset.taFilter);
    else if (b.hasAttribute('data-ta-tab')) { state.tab = b.dataset.taTab; render(); }
    else if (b.hasAttribute('data-ta-lang')) setLanguage(b.dataset.taLang);
    else if (b.id === 'taLoginButton') { if (window.admiraGateLogin) window.admiraGateLogin(); else location.reload(); }
  });
  panel.querySelector('[role=tablist]').addEventListener('keydown',function (e) {
    if (!/^(ArrowLeft|ArrowRight|Home|End)$/.test(e.key) || !e.target.hasAttribute('data-ta-tab')) return;
    var tabs = nodes('[data-ta-tab]'), idx = tabs.indexOf(e.target);
    idx = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length-1 : (idx+(e.key === 'ArrowRight' ? 1 : -1)+tabs.length)%tabs.length;
    e.preventDefault(); state.tab = tabs[idx].dataset.taTab; render(); tabs[idx].focus();
  });
  window.addEventListener('admira:languagechange',render);
  window.addEventListener('admiranext:lang',render);
  window.addEventListener('storage',function (e) { if (/^(admira-idioma|admiranext_expert_lang|xtanco_lang)$/.test(e.key || '')) render(); });
  window.addEventListener('admira:sesion',function () { state.unauthorized = false; if (visible()) refresh(); });
  document.addEventListener('visibilitychange',function () { if (!visible()) stop(); else refresh(); });
  var wasVisible = visible();
  new MutationObserver(function () { var v = visible(); if (v === wasVisible) return; wasVisible = v; if (v) { state.opened = true; refresh(); } else stop(); }).observe(win,{attributes:true,attributeFilter:['style','hidden','class']});
  window.TeamAdmirer = {
    open:function (options) { state.opened = true; state.tab = 'state'; state.device = options && safeText(options.device) || ''; state.deviceName = options && safeText(options.name) || ''; if (state.device) state.filter = 'fleet'; state.unauthorized = false; render(); refresh(); },
    close:function () { state.opened = false; stop(); state.data = null; state.device = ''; state.deviceName = ''; state.unauthorized = false; render(); },
    refresh:refresh, filter:filter
  };
  render(); if (state.opened) refresh();
})();
