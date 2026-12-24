(function () {
  'use strict';
  if (window.TeamAdmirer) return;
  var win = document.getElementById('rcw'), panel = document.getElementById('taPanel');
  if (!win || !panel) return;
  var model = window.TeamAdmirerModel;
  var state = { view: 'globe', groupBy: 'project', filters: {}, query: '', pin: null, selected: new Set(), folds: new Map(), expanded: false, globe: null, globeStatus: null, data: null, filter: 'all', tab: 'state', device: '', deviceName: '', opened: win.style.display !== 'none', pending: false, unauthorized: false, failed: false, timer: null, controller: null, generation: 0 };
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
  Object.assign(ES, {
    noProject:'Sin proyecto', noPlaylistGroup:'Sin playlist', noTags:'Sin tags', noLocation:'Sin ubicación',
    alert:'Alerta', project:'Proyecto / Circuito', tags:'Tags / Etiquetas', location:'Ubicación', category:'Tipo', status:'Estado', stopped:'Parado',
    globeView:'Bola del mundo + grupos', listView:'Lista completa', view:'Vista', overviewTitle:'Proyectos / Circuitos', globeTitle:'Tu red en el mundo', globeSubtitle:'Pulsa una ubicación para ver sus equipos.',
    searchLabel:'Buscar en la red', searchPlaceholder:'Equipo, proyecto, playlist o tag…', clearFilters:'Limpiar filtros',
    groupBy:'Agrupar por', collapseAll:'Plegar todo', expandAll:'Desplegar todo', activeCount:'activos', playingCount:'reproduciendo', alertCount:'alertas',
    showing:'Mostrando', of:'de', groupsCount:'grupos', selectGroup:'Seleccionar grupo', selectedCount:'seleccionados', viewGroup:'Ver grupo',
    clearPin:'Quitar ubicación', located:'con ubicación', unlocated:'sin coordenadas', globeLoading:'Cargando la bola del mundo…',
    globeFailed:'El mapa no está disponible. Puedes seguir usando los grupos y filtros.', globeEmpty:'No hay coordenadas confirmadas para esta selección.',
    globeLegend:'● En línea · ● Alertas · ● Offline / Sin señal', metadataNote:'Los equipos sin metadatos conservan su grupo «Sin…».',
    groupSelectionHint:'Selección preparada para las próximas acciones en lote.'
  });
  Object.assign(EN, {
    noProject:'No project', noPlaylistGroup:'No playlist', noTags:'No tags', noLocation:'No location',
    alert:'Alert', project:'Project / Circuit', tags:'Tags / Labels', location:'Location', category:'Type', status:'Status', stopped:'Stopped',
    globeView:'World globe + groups', listView:'Full list', view:'View', overviewTitle:'Projects / Circuits', globeTitle:'Your network around the world', globeSubtitle:'Select a location to see its devices.',
    searchLabel:'Search the network', searchPlaceholder:'Device, project, playlist or tag…', clearFilters:'Clear filters',
    groupBy:'Group by', collapseAll:'Collapse all', expandAll:'Expand all', activeCount:'active', playingCount:'playing', alertCount:'alerts',
    showing:'Showing', of:'of', groupsCount:'groups', selectGroup:'Select group', selectedCount:'selected', viewGroup:'View group',
    clearPin:'Clear location', located:'located', unlocated:'without coordinates', globeLoading:'Loading the world globe…',
    globeFailed:'The map is unavailable. You can continue using groups and filters.', globeEmpty:'No confirmed coordinates for this selection.',
    globeLegend:'● Online · ● Alerts · ● Offline / No signal', metadataNote:'Devices without metadata stay in their “No…” group.',
    groupSelectionHint:'Selection ready for future batch actions.'
  });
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
    detail(box,w.project,safeText(device.project || device.circuit,w.noProject));
    detail(box,w.playlist,safeText(device.playlist,w.noPlaylistGroup));
    detail(box,w.location,model.locationLabel(device) || w.noLocation);
    var tags = element('div','ta-device-tags');
    (Array.isArray(device.tags) && device.tags.length ? device.tags : ['']).forEach(function (tag) { tags.appendChild(element('span','ta-tag',tag || w.noTags)); });
    box.appendChild(tags);
    detail(box,w.player,safeText(device.player,w.noPlayer));
    if (alerts.length) { var ul = element('ul','ta-alerts'); alerts.forEach(function (a) { ul.appendChild(element('li','',w[a] || w.alert)); }); box.appendChild(ul); }
    var signal = element('p','ta-last-seen',lastSignal(device.lastSeen,w));
    if (device.lastSeen) signal.title = new Date(device.lastSeen).toLocaleString(lang() === 'en' ? 'en-GB' : 'es-ES');
    box.appendChild(signal); return box;
  }
  function setOptions(select, options, selected) {
    var signature = JSON.stringify(options);
    if (select.dataset.options !== signature) {
      select.textContent = '';
      options.forEach(function (o) { var option = element('option','',o.label); option.value = o.value; select.appendChild(option); });
      select.dataset.options = signature;
    }
    select.value = selected;
  }
  function countsText(devices,w) {
    var n = model.counts(devices);
    return n.total + ' ' + w.devices + ' · ' + n.active + ' ' + w.activeCount + ' · ' + n.playing + ' ' + w.playingCount + ' · ' + n.alerts + ' ' + w.alertCount;
  }
  function updateGlobeStatus() {
    var w = words(), s = state.globeStatus;
    put('taGlobeStatus', s && s.failed ? w.globeFailed : !s || !s.ready ? w.globeLoading :
      (s.located ? s.located + ' ' + w.located + ' · ' + s.unlocated + ' ' + w.unlocated : w.globeEmpty + ' ' + s.unlocated + ' ' + w.unlocated));
  }
  function clearGlobe() {
    if (state.globe) state.globe.destroy();
    state.globe = null; state.globeStatus = null;
  }
  function updateGlobe(devices) {
    if (!state.data || state.unauthorized || !visible() || state.view !== 'globe' || state.tab !== 'state') {
      if (state.globe) state.globe.pause();
      return;
    }
    if (!state.globe && window.TeamAdmirerGlobe) {
      state.globe = window.TeamAdmirerGlobe.create({container:get('taGlobeMap'),onSelect:function (pin) {
        state.pin = pin; state.expanded = true; state.folds.clear(); render();
        get('taResultCount').scrollIntoView({block:'nearest'});
      },onStatus:function (status) { state.globeStatus = status; updateGlobeStatus(); }});
    }
    if (state.globe) {
      state.globe.update({devices:devices,language:lang(),selectedKey:state.pin && state.pin.key});
      state.globe.resize();
    }
    updateGlobeStatus();
  }
  function renderInventory(devices,w) {
    var facetIds = {project:'taProjectFilter',playlist:'taPlaylistFilter',tags:'taTagFilter',location:'taLocationFilter',category:'taTypeFilter',status:'taStatusFilter'};
    model.dimensions.forEach(function (dimension) {
      var options = [{value:'',label:w.all}].concat(model.groups(devices,dimension,w,lang()).map(function (g) {
        return {value:JSON.stringify(g.value),label:g.label + ' (' + g.devices.length + ')'};
      }));
      setOptions(get(facetIds[dimension]),options,state.filters[dimension] || '');
    });
    setOptions(get('taGroupBy'),model.dimensions.map(function (d) { return {value:d,label:w[d] || w.playlist}; }),state.groupBy);
    if (get('taSearch').value !== state.query) get('taSearch').value = state.query;
    get('taSearch').placeholder = w.searchPlaceholder;
    put('taSearchLabel',w.searchLabel); put('taClearFilters',w.clearFilters); put('taGroupByLabel',w.groupBy);
    ['Project','Playlist','Tag','Location','Type','Status'].forEach(function (key,i) { put('ta'+key+'Label',w[['project','playlist','tags','location','category','status'][i]]); });
    put('taViewGlobe',w.globeView); put('taViewList',w.listView);
    get('taViewGlobe').setAttribute('aria-pressed',String(state.view === 'globe'));
    get('taViewList').setAttribute('aria-pressed',String(state.view === 'list'));
    panel.querySelector('.ta-view-switch').setAttribute('aria-label',w.view);
    put('taGlobeTitle',w.globeTitle); put('taGlobeSubtitle',w.globeSubtitle); put('taGlobeLegend',w.globeLegend);
    get('taDiscovery').hidden = state.view !== 'globe' || state.unauthorized;
    put('taOverviewTitle',w.overviewTitle);
    var overview = get('taProjectOverview'); overview.textContent = '';
    model.groups(devices,'project',w,lang()).sort(function (a,b) { return b.devices.length - a.devices.length; }).forEach(function (g) {
      var b = element('button','ta-project-overview'); b.type = 'button'; b.dataset.taProjectOverview = JSON.stringify(g.value);
      b.setAttribute('aria-pressed',String(state.filters.project === JSON.stringify(g.value)));
      b.appendChild(element('span','ta-overview-name',g.label));
      b.appendChild(element('strong','',String(g.devices.length)));
      var n = model.counts(g.devices); b.appendChild(element('small','',n.active + ' ' + w.activeCount + ' · ' + n.alerts + ' ' + w.alertCount)); overview.appendChild(b);
    });
    put('taCollapseAll',w.collapseAll); put('taExpandAll',w.expandAll); put('taClearPin',w.clearPin);
    get('taGroupControls').hidden = state.view === 'list';
    get('taPinFilter').hidden = !state.pin; put('taPinLabel',state.pin ? state.pin.label : '');
    put('taSelectionCount',state.selected.size ? state.selected.size + ' ' + w.selectedCount : '');
    get('taSelectionCount').title = w.groupSelectionHint;
    var filtered = model.filter(devices,state.filters,state.query,state.pin,w);
    var groups = model.groups(filtered,state.groupBy,w,lang());
    put('taResultCount',w.showing + ' ' + filtered.length + ' ' + w.of + ' ' + devices.length + ' · ' + groups.length + ' ' + w.groupsCount);
    var grid = get('taGrid'); grid.textContent = ''; grid.className = state.view === 'list' ? 'ta-grid' : 'ta-groups';
    if (state.view === 'list') filtered.forEach(function (d) { grid.appendChild(card(d,w)); });
    else groups.forEach(function (g,i) {
      var key = JSON.stringify([state.groupBy,g.value]), section = element('details','ta-group');
      section.dataset.group = g.value; section.dataset.dimension = state.groupBy;
      section.open = state.folds.has(key) ? state.folds.get(key) : state.expanded;
      var summary = element('summary','ta-group-toggle'), label = element('span','ta-group-title',g.label);
      var text = element('span','ta-group-counts',countsText(g.devices,w));
      var title = element('span','ta-group-description'); title.appendChild(label); title.appendChild(text); summary.appendChild(title);
      var focus = element('button','ta-group-focus',w.viewGroup); focus.type = 'button'; focus.dataset.taGroupFilter = JSON.stringify(g.value); focus.dataset.dimension = state.groupBy;
      focus.setAttribute('aria-label',w.viewGroup + ': ' + g.label); summary.appendChild(focus);
      var selection = element('label','ta-group-selection'), checkbox = element('input','ta-group-select'); checkbox.type = 'checkbox';
      checkbox.setAttribute('aria-label',w.selectGroup + ': ' + g.label); checkbox.dataset.devices = JSON.stringify(g.devices.map(function (d) { return d.id; }));
      var selected = g.devices.filter(function (d) { return state.selected.has(d.id); }).length;
      checkbox.checked = selected === g.devices.length; checkbox.indeterminate = selected > 0 && selected < g.devices.length;
      selection.appendChild(checkbox); selection.appendChild(element('span','',w.selectGroup)); summary.appendChild(selection); section.appendChild(summary);
      var inner = element('div','ta-grid ta-group-grid');
      g.devices.forEach(function (d) { inner.appendChild(card(d,w)); }); section.appendChild(inner);
      section.addEventListener('toggle',function () { if (section.isConnected) state.folds.set(key,section.open); });
      grid.appendChild(section);
    });
    updateGlobe(model.filter(devices,state.filters,state.query,null,w));
    return filtered;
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
    nodes('[data-ta-filter]').forEach(function (b) { var id = b.dataset.taFilter; b.textContent = w[id]; b.setAttribute('aria-pressed',String(id === 'all' ? !state.filters.category : state.filters.category === JSON.stringify(id))); });
    nodes('[data-ta-lang]').forEach(function (b) { b.setAttribute('aria-pressed',String(lang() === b.dataset.taLang)); });
    nodes('[data-ta-tab]').forEach(function (b) { b.setAttribute('aria-selected',String(state.tab === b.dataset.taTab)); b.tabIndex = state.tab === b.dataset.taTab ? 0 : -1; });
    get('taState').hidden = state.tab !== 'state'; get('taFuture').hidden = state.tab === 'state';
    var phase = {energy:2,orders:3,content:4}[state.tab] || 2;
    put('taFuturePhase',w.phase + phase); put('taFutureTitle',state.tab === 'content' ? w.contentTab : w[state.tab]);
    put('taFutureText',w[(state.tab === 'state' ? 'energy' : state.tab)+'Future']); put('taFutureLink',w.legacy);
    get('taFuture').setAttribute('aria-labelledby', {energy:'taTabEnergy',orders:'taTabOrders',content:'taTabContent'}[state.tab] || 'taTabEnergy');
    put('taLoginText',w.login); put('taLoginButton',w.loginButton); get('taLogin').hidden = !state.unauthorized;
    var filtered = renderInventory(devices,w);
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
    if (state.globe) state.globe.pause();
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
      if (r.status === 401) { state.data = null; state.pin = null; state.selected.clear(); clearGlobe(); state.unauthorized = true; state.failed = false; render(); return; }
      if (!r.ok) throw new Error('network');
      var d = await r.json(); if (!d || d.ok !== true || !Array.isArray(d.devices)) throw new Error('shape');
      if (generation !== state.generation || !visible()) return;
      if (state.pin) {
        var located = d.devices.filter(function (device) { return model.geoKey(device) === state.pin.key; });
        if (located.length) state.pin.deviceIds = located.map(function (device) { return device.id; }); else state.pin = null;
      }
      state.data = d; state.selected = new Set(Array.from(state.selected).filter(function (id) { return d.devices.some(function (device) { return device.id === id; }); })); state.unauthorized = false; state.failed = false; render();
    } catch (_) { if (generation === state.generation && visible()) { state.failed = true; render(); } }
    finally { clearTimeout(timeout); if (generation === state.generation) { state.pending = false; state.controller = null; schedule(); } }
  }
  function filter(value) { if (!/^(all|signage|fleet|iot)$/.test(value)) return; state.filter = value; state.filters.category = value === 'all' ? '' : JSON.stringify(value); state.device = ''; state.deviceName = ''; state.tab = 'state'; state.expanded = true; state.folds.clear(); render(); }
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
    else if (b.id === 'taViewGlobe' || b.id === 'taViewList') { state.view = b.id === 'taViewGlobe' ? 'globe' : 'list'; render(); }
    else if (b.id === 'taClearFilters') { state.filters = {}; state.query = ''; state.pin = null; state.filter = 'all'; state.expanded = false; state.folds.clear(); render(); }
    else if (b.hasAttribute('data-ta-project-overview')) { state.filters.project = b.dataset.taProjectOverview; state.pin = null; state.expanded = true; state.folds.clear(); render(); get('taResultCount').scrollIntoView({block:'nearest'}); }
    else if (b.id === 'taClearPin') { state.pin = null; render(); }
    else if (b.id === 'taCollapseAll' || b.id === 'taExpandAll') { state.expanded = b.id === 'taExpandAll'; state.folds.clear(); render(); }
    else if (b.hasAttribute('data-ta-group-filter')) { e.preventDefault(); state.filters[b.dataset.dimension] = b.dataset.taGroupFilter; state.expanded = true; state.folds.clear(); render(); }
    else if (b.id === 'taLoginButton') { if (window.admiraGateLogin) window.admiraGateLogin(); else location.reload(); }
  });
  get('taSearch').addEventListener('input',function () { state.query = this.value; state.expanded = true; state.folds.clear(); render(); });
  panel.addEventListener('change',function (e) {
    var target = e.target;
    if (target.hasAttribute('data-ta-dimension')) {
      state.filters[target.dataset.taDimension] = target.value; state.device = ''; state.deviceName = '';
      state.expanded = true; state.folds.clear(); render();
    } else if (target.id === 'taGroupBy') {
      state.groupBy = target.value; state.folds.clear(); render();
    } else if (target.classList.contains('ta-group-select')) {
      var checked = target.checked;
      JSON.parse(target.dataset.devices).forEach(function (id) { if (checked) state.selected.add(id); else state.selected.delete(id); }); render();
    }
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
    open:function (options) { state.opened = true; state.tab = 'state'; state.device = options && safeText(options.device) || ''; state.deviceName = options && safeText(options.name) || ''; if (state.device) { state.filters = {}; state.query = ''; state.pin = null; state.folds.clear(); state.filter = 'fleet'; state.filters.category = JSON.stringify('fleet'); state.expanded = true; } state.unauthorized = false; render(); refresh(); },
    close:function () { state.opened = false; stop(); clearGlobe(); state.data = null; state.pin = null; state.selected.clear(); state.device = ''; state.deviceName = ''; state.unauthorized = false; render(); },
    refresh:refresh, filter:filter
  };
  render(); if (state.opened) refresh();
})();
