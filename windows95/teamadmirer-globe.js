/* TeamAdmirer globe. MapLibre/Esri camera and atmosphere follow admira.biz
 * (csilvasantin/clearchannel-tv, app.js STYLE_TIERRA / applySky).
 * Only measured coordinates from the authenticated inventory are plotted.
 */
(function () {
  'use strict';
  if (window.TeamAdmirerGlobe) return;
  var library, serial = 0;
  var ES = { map: 'Bola del mundo de los dispositivos', home: 'Ver el mundo', pause: 'Pausar giro', resume: 'Reanudar giro', zoomIn: 'Acercar', zoomOut: 'Alejar', attribution: 'Información del mapa', hint: 'Arrastra para girar · acerca los grupos · pulsa una ubicación para filtrar', devices: 'dispositivos', locations: 'ubicaciones', expand: 'Acercar para separar ubicaciones', online: 'en línea', alert: 'con alertas', offline: 'sin conexión o señal', unavailable: 'El globo no está disponible. Los grupos y la lista siguen funcionando.', unknown: 'Ubicación' };
  var EN = { map: 'Device globe', home: 'World view', pause: 'Pause rotation', resume: 'Resume rotation', zoomIn: 'Zoom in', zoomOut: 'Zoom out', attribution: 'Map attribution', hint: 'Drag to rotate · zoom into groups · select a location to filter', devices: 'devices', locations: 'locations', expand: 'Zoom in to separate locations', online: 'online', alert: 'with alerts', offline: 'offline or no signal', unavailable: 'The globe is unavailable. Groups and the list remain available.', unknown: 'Location' };

  function node(tag, name, text) { var e = document.createElement(tag); if (name) e.className = name; if (text !== undefined) e.textContent = text; return e; }
  function text(value) { return typeof value === 'string' ? value.trim().slice(0, 200) : ''; }
  function number(value, limit) {
    if (value === null || value === undefined || value === '' || typeof value === 'boolean' || (typeof value !== 'number' && typeof value !== 'string')) return null;
    if (typeof value === 'string' && !value.trim()) return null;
    var n = Number(value); return isFinite(n) && Math.abs(n) <= limit ? n : null;
  }
  function groupDevices(devices) {
    var groups = new Map(), located = 0, unlocated = 0, seen = new Set();
    (Array.isArray(devices) ? devices : []).forEach(function (device) {
      if (!device || !text(device.id) || seen.has(device.id)) return;
      seen.add(device.id);
      var location = device.location || {}, lat = number(location.lat, 90), lng = number(location.lng, 180);
      if (lat === null || lng === null) { unlocated++; return; }
      located++;
      var key = 'geo:' + lat.toFixed(5) + ',' + lng.toFixed(5), g = groups.get(key);
      if (!g) {
        g = { key: key, lat: lat, lng: lng, location: location, name: text(location.city) || text(location.name) || text(location.country), ids: [], projects: new Set(), online: 0, alert: 0, offline: 0 };
        groups.set(key, g);
      }
      g.ids.push(device.id);
      g.projects.add(text(device.project) || text(device.circuit));
      if (/^(offline|unknown)$/.test(device.state) || !/^(online|playing|paused|standby|stalled)$/.test(device.state)) g.offline++;
      else if ((Array.isArray(device.alerts) && device.alerts.length) || /^(paused|standby|stalled)$/.test(device.state)) g.alert++;
      else g.online++;
    });
    groups.forEach(function (g) {
      g.project = g.projects.size === 1 ? Array.from(g.projects)[0] || null : null;
      g.status = g.offline ? 'offline' : g.alert ? 'alert' : 'online';
    });
    return { groups: groups, located: located, unlocated: unlocated };
  }

  function styles() {
    if (document.getElementById('ta-globe-styles')) return;
    var style = node('style'); style.id = 'ta-globe-styles';
    style.textContent = '.ta-globe-view{position:relative;height:100%;min-height:260px;overflow:hidden;background:radial-gradient(ellipse at 30% 50%,#132b38 0%,#080d1a 55%,#05070e 100%);color:#e8f4f7}.ta-globe-view>.ta-globe-map{position:absolute;inset:0;width:100%;height:100%;overflow:hidden}.ta-globe-toolbar{position:absolute;left:8px;top:8px;display:flex;gap:4px;z-index:2}.ta-globe-toolbar button{font:10px Tahoma,sans-serif!important;padding:5px 7px;background:#102534;color:#e8f4f7;border:1px solid #6b9ba8;border-radius:0;cursor:pointer}.ta-globe-hint{position:absolute;bottom:27px;left:9px;right:9px;font:9px/1.35 Tahoma,sans-serif;color:#c5dbe5;text-align:center;pointer-events:none;text-shadow:0 1px 3px #000}.ta-globe-pin,.ta-globe-cluster{display:block;min-width:28px;min-height:28px;border:2px solid #fff;border-radius:50%;padding:4px 6px;background:#267e4c;color:#fff;font:bold 11px Tahoma,sans-serif;box-shadow:0 0 0 4px #75e3b52b,0 1px 8px #000;cursor:pointer}.ta-globe-pin[data-status=alert],.ta-globe-cluster[data-status=alert]{background:#ae6a06}.ta-globe-pin[data-status=offline],.ta-globe-cluster[data-status=offline]{background:#af4939}.ta-globe-pin[aria-pressed=true]{outline:3px solid #7be3ff!important;outline-offset:3px}.ta-globe-pin:focus-visible,.ta-globe-cluster:focus-visible,.ta-globe-toolbar button:focus-visible{outline:3px solid #7be3ff!important;outline-offset:3px}#taPanel .ta-globe-cluster{min-width:36px;min-height:36px;border-radius:50%;border-style:double;border-width:3px}.ta-globe-error{position:absolute;inset:0;display:grid;place-items:center;padding:35px;font:12px/1.6 Tahoma,sans-serif;text-align:center;background:#10202d}.ta-globe-view .maplibregl-ctrl-attrib{font:9px/1.35 Tahoma,sans-serif;color:#17272d;max-width:95%}.ta-globe-view .maplibregl-canvas{outline-offset:-3px;image-rendering:auto!important}.ta-globe-view .maplibregl-ctrl-top-right{top:3px;right:3px}';
    document.head.appendChild(style);
  }

  function loadLibrary() {
    if (!document.getElementById('ta-maplibre-css')) {
      var css = node('link'); css.id = 'ta-maplibre-css'; css.rel = 'stylesheet'; css.href = '/windows95/vendor/maplibre-gl-5.6.0.css'; document.head.appendChild(css);
    }
    if (window.maplibregl && window.maplibregl.Map) return Promise.resolve(window.maplibregl);
    if (library) return library;
    library = new Promise(function (resolve, reject) {
      var script = node('script'); script.src = '/windows95/vendor/maplibre-gl-5.6.0.js'; script.async = true;
      var loadingTimer = setTimeout(function () { library = null; script.remove(); reject(new Error('Map renderer unavailable')); }, 15000);
      script.onload = function () { clearTimeout(loadingTimer); if (window.maplibregl && window.maplibregl.Map) resolve(window.maplibregl); else { library = null; script.remove(); reject(new Error('Map renderer unavailable')); } };
      script.onerror = function () { clearTimeout(loadingTimer); library = null; script.remove(); reject(new Error('Map renderer unavailable')); };
      document.head.appendChild(script);
    });
    return library;
  }

  function create(options) {
    options = options || {};
    var container = options.container;
    if (!container || !container.appendChild) throw new Error('A globe container is required');
    styles();
    var view = node('div', 'ta-globe-view'), surface = node('div', 'ta-globe-map'), controls = node('div', 'ta-globe-toolbar'), hint = node('div', 'ta-globe-hint');
    var home = node('button'), toggle = node('button'); home.type = toggle.type = 'button';
    controls.appendChild(home); controls.appendChild(toggle); view.appendChild(surface); view.appendChild(controls); view.appendChild(hint); container.appendChild(view);
    surface.id = 'ta-globe-surface-' + (++serial);
    var sourceId = 'ta-devices', sourceSignature = '', lastSourceZoom = -1;
    var map = null, markers = new Map(), snapshot = groupDevices([]), language = 'es', selectedKey = '', ready = false, failed = false, destroyed = false, lastStatus = '';
    var active = true, inView = true, manualPause = false, gesturePause = false, frame = null, previous = null, resumeTimer = null, timeout = null;
    var motion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false }, observer = null, sizeObserver = null;
    var motionOptIn = false; manualPause = motion.matches;
    function words() { return language === 'en' ? EN : ES; }
    function report() {
      var value = { ready: ready, failed: failed, located: snapshot.located, unlocated: snapshot.unlocated, locations: snapshot.groups.size }, signature = JSON.stringify(value);
      if (signature === lastStatus) return; lastStatus = signature;
      if (typeof options.onStatus === 'function') options.onStatus(value);
    }
    function controlsText() {
      var w = words(); home.textContent = w.home; toggle.textContent = manualPause ? w.resume : w.pause;
      toggle.setAttribute('aria-pressed', String(manualPause)); hint.textContent = w.hint;
      if (map) {
        map.getCanvas().setAttribute('aria-label', w.map);
        [['.maplibregl-ctrl-zoom-in', w.zoomIn], ['.maplibregl-ctrl-zoom-out', w.zoomOut], ['.maplibregl-ctrl-attrib-button', w.attribution]].forEach(function (item) { var b = view.querySelector(item[0]); if (b) { b.title = item[1]; b.setAttribute('aria-label', item[1]); } });
      }
      if (failed) { var message = view.querySelector('.ta-globe-error'); if (message) message.textContent = w.unavailable; }
    }
    function homeZoom() {
      // admira.biz starts at 2.15 for a full-page globe. Fit that same sphere
      // into TeamAdmirer's smaller window, leaving room for its controls.
      var size = Math.max(180, Math.min(container.clientWidth || 500, container.clientHeight || 300));
      return Math.max(.15, 2.15 + Math.log2(size / 900));
    }
    function canRotate() { return !destroyed && !failed && ready && active && inView && !document.hidden && !manualPause && !gesturePause && (!motion.matches || motionOptIn) && map && map.getZoom() < 6; }
    function rotate(time) {
      frame = null;
      if (!canRotate()) { previous = null; return; }
      if (previous !== null) {
        var elapsed = Math.min(Math.max(time - previous, 0), 64), center = map.getCenter();
        map.jumpTo({ center: [((center.lng + elapsed * .005 + 180) % 360 + 360) % 360 - 180, center.lat] });
      }
      previous = time; frame = requestAnimationFrame(rotate);
    }
    function animate() {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null; previous = null;
      if (canRotate()) frame = requestAnimationFrame(rotate);
    }
    function gesture() {
      gesturePause = true; clearTimeout(resumeTimer); animate();
      resumeTimer = setTimeout(function () { gesturePause = false; animate(); }, 5000);
    }
    function disposeMap() {
      clearTimeout(timeout); clearTimeout(resumeTimer);
      if (frame !== null) cancelAnimationFrame(frame); frame = null;
      markers.forEach(function (entry) { entry.marker.remove(); }); markers.clear();
      if (map) { map.remove(); map = null; }
    }
    function fail() {
      if (destroyed || failed) return;
      failed = true; ready = false; disposeMap(); controls.hidden = true; hint.hidden = true;
      var error = node('div', 'ta-globe-error', words().unavailable); error.setAttribute('role', 'status'); view.appendChild(error); report();
    }
    function markerLabel(g) {
      var name = g.name || words().unknown;
      if (g.project && name.toLocaleLowerCase() !== g.project.toLocaleLowerCase()) name += ' · ' + g.project;
      return name;
    }
    function select(g) {
      if (destroyed || !snapshot.groups.has(g.key)) return;
      gesture(); selectedKey = g.key;
      markers.forEach(function (entry, key) { entry.button.setAttribute('aria-pressed', String(key === selectedKey)); });
      if (map) map.flyTo({ center: [g.lng, g.lat], zoom: Math.max(map.getZoom(), 5), duration: motion.matches ? 0 : 1000, essential: false });
      if (typeof options.onSelect === 'function') options.onSelect({ key: g.key, label: markerLabel(g), deviceIds: g.ids.slice(), project: g.project, location: g.location });
    }
    function sourceData() {
      var features = [];
      snapshot.groups.forEach(function (g) { features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [g.lng, g.lat] }, properties: { key: g.key, device_count: g.ids.length, online_count: g.online, alert_count: g.alert, offline_count: g.offline } }); });
      return { type: 'FeatureCollection', features: features };
    }
    function updateSource() {
      if (!map || !map.getSource(sourceId)) return;
      var data = sourceData(), signature = JSON.stringify(data);
      if (signature !== sourceSignature) { sourceSignature = signature; map.getSource(sourceId).setData(data); }
    }
    function installSource() {
      if (map.getSource(sourceId)) return;
      var data = sourceData(); sourceSignature = JSON.stringify(data);
      map.addSource(sourceId, { type: 'geojson', data: data, cluster: true, clusterRadius: 45, clusterMaxZoom: 10,
        clusterProperties: { device_count: ['+', ['get', 'device_count']], online_count: ['+', ['get', 'online_count']], alert_count: ['+', ['get', 'alert_count']], offline_count: ['+', ['get', 'offline_count']] } });
      // The invisible layer keeps the GeoJSON source active. The interactive
      // presentation uses keyboard-accessible DOM buttons, without web fonts.
      map.addLayer({ id: 'ta-device-source', type: 'circle', source: sourceId, paint: { 'circle-radius': 1, 'circle-opacity': 0 } });
    }
    function expandCluster(entry) {
      if (!map || !entry.cluster) return;
      gesture();
      var source = map.getSource(sourceId), mapAtRequest = map;
      if (!source) return;
      var move = function (zoom) { if (!destroyed && map === mapAtRequest && isFinite(zoom)) map.easeTo({ center: entry.coords, zoom: zoom, duration: motion.matches ? 0 : 800, essential: false }); };
      try {
        var result = source.getClusterExpansionZoom(entry.clusterId, function (error, zoom) { if (!error) move(zoom); });
        if (result && typeof result.then === 'function') result.then(move).catch(function () {});
      } catch (_) {}
    }
    function syncMarkers() {
      if (!map || !ready || destroyed || !map.getSource(sourceId) || !map.isSourceLoaded(sourceId)) return;
      var w = words(), desired = new Map(), features;
      try { features = map.querySourceFeatures(sourceId); } catch (_) { return; }
      lastSourceZoom = Math.floor(map.getZoom());
      features.forEach(function (feature) {
        var p = feature.properties || {}, cluster = Boolean(p.cluster), key = cluster ? 'cluster:' + p.cluster_id : p.key;
        if (!key || (!cluster && !snapshot.groups.has(key))) return;
        desired.set(key, { cluster: cluster, clusterId: p.cluster_id, coords: feature.geometry.coordinates, count: Number(p.device_count) || 0, online: Number(p.online_count) || 0, alert: Number(p.alert_count) || 0, offline: Number(p.offline_count) || 0, locations: Number(p.point_count) || 1 });
      });
      markers.forEach(function (entry, key) { if (!desired.has(key)) { entry.marker.remove(); markers.delete(key); } });
      desired.forEach(function (point, key) {
        var g = point.cluster ? null : snapshot.groups.get(key);
        var entry = markers.get(key);
        if (!entry) {
          var button = node('button', point.cluster ? 'ta-globe-cluster' : 'ta-globe-pin'); button.type = 'button';
          if (point.cluster) button.dataset.clusterId = String(point.clusterId); else button.dataset.locationKey = key;
          button.addEventListener('click', function (event) { event.stopPropagation(); var current = markers.get(key); if (current && current.cluster) expandCluster(current); else { var group = snapshot.groups.get(key); if (group) select(group); } });
          button.addEventListener('pointerdown', function (event) { event.stopPropagation(); gesture(); });
          button.addEventListener('keydown', function (event) { event.stopPropagation(); });
          var marker = new window.maplibregl.Marker({ element: button, anchor: 'center', opacityWhenCovered: '0' }).setLngLat(point.coords).addTo(map);
          entry = { marker: marker, button: button }; markers.set(key, entry);
        }
        entry.cluster = point.cluster; entry.clusterId = point.clusterId; entry.coords = point.coords; entry.marker.setLngLat(point.coords);
        var count = g ? g.ids.length : point.count, online = g ? g.online : point.online, alert = g ? g.alert : point.alert, offline = g ? g.offline : point.offline;
        var label = (g ? markerLabel(g) : point.locations + ' ' + w.locations) + ' · ' + count + ' ' + w.devices + ' · ' + online + ' ' + w.online + ' · ' + alert + ' ' + w.alert + ' · ' + offline + ' ' + w.offline + (point.cluster ? ' · ' + w.expand : '');
        entry.button.textContent = String(count); entry.button.title = label; entry.button.setAttribute('aria-label', label);
        entry.button.dataset.deviceCount = String(count); entry.button.dataset.status = offline ? 'offline' : alert ? 'alert' : 'online'; entry.button.setAttribute('aria-pressed', String(!point.cluster && key === selectedKey));
      });
    }
    home.addEventListener('click', function () {
      if (!map) return; gesture();
      map.flyTo({ center: [-28, 16], zoom: homeZoom(), pitch: 0, bearing: 0, duration: motion.matches ? 0 : 1200, essential: false });
    });
    toggle.addEventListener('click', function () { manualPause = !manualPause; motionOptIn = !manualPause; gesturePause = false; clearTimeout(resumeTimer); controlsText(); animate(); });
    function visibility() { animate(); }
    function reduced() { if (motion.matches) { manualPause = true; motionOptIn = false; } controlsText(); animate(); }
    document.addEventListener('visibilitychange', visibility);
    if (motion.addEventListener) motion.addEventListener('change', reduced);
    if (window.IntersectionObserver) { observer = new IntersectionObserver(function (entries) { inView = entries[0].isIntersecting; animate(); }); observer.observe(container); }
    function resize() {
      if (destroyed) return; active = true;
      if (map) map.resize();
      animate();
    }
    if (window.ResizeObserver) { sizeObserver = new ResizeObserver(function () { if (map) map.resize(); }); sizeObserver.observe(container); }
    controlsText();
    loadLibrary().then(function (lib) {
      if (destroyed) return;
      if (lib.supported && !lib.supported()) { fail(); return; }
      try {
        map = new lib.Map({
          container: surface,
          style: { version: 8, projection: { type: 'globe' }, sources: { esri: { type: 'raster', tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 19, attribution: '© Esri · Maxar · Earthstar Geographics · OpenStreetMap' } }, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': 'rgba(0,0,0,0)' } }, { id: 'esri', type: 'raster', source: 'esri' }] },
          center: [-28, 16], zoom: homeZoom(), minZoom: .1, maxZoom: 16,
          pitch: 0, bearing: 0, attributionControl: { compact: true }, renderWorldCopies: false,
          maxTileCacheSize: 128, pixelRatio: 1, cancelPendingTileRequestsWhileZooming: false,
          dragRotate: false, touchPitch: false
        });
        map.touchZoomRotate.disableRotation();
        map.addControl(new lib.NavigationControl({ showCompass: false }), 'top-right');
        map.getCanvas().setAttribute('aria-label', words().map);
        map.on('style.load', function () {
          if (!map) return;
          try {
            map.setProjection({ type: 'globe' });
            map.setSky({ 'sky-color': '#0a1c3a', 'sky-horizon-blend': .5, 'horizon-color': '#7be3ff', 'horizon-fog-blend': .7, 'fog-color': '#0a1620', 'fog-ground-blend': .5, 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, 1, 8, 0] });
            installSource();
          } catch (_) { fail(); }
        });
        map.once('load', function () { if (destroyed || failed) return; clearTimeout(timeout); ready = true; controlsText(); syncMarkers(); report(); animate(); });
        map.on('sourcedata', function (event) { if (event.sourceId === sourceId && event.isSourceLoaded) syncMarkers(); });
        map.on('moveend', function () { if (map && Math.floor(map.getZoom()) !== lastSourceZoom) syncMarkers(); });
        map.on('render', function () {
          // MapLibre fades markers behind the globe; those invisible markers
          // must not intercept clicks or remain in the keyboard tab order.
          markers.forEach(function (entry) { var opacity = Number(entry.button.style.opacity); var covered = entry.button.style.opacity !== '' && opacity < .05; entry.button.style.pointerEvents = covered ? 'none' : ''; entry.button.tabIndex = covered ? -1 : 0; });
        });
        ['dragstart', 'zoomstart', 'rotatestart'].forEach(function (event) { map.on(event, function (e) { if (e.originalEvent) gesture(); }); });
        ['pointerdown', 'wheel', 'keydown'].forEach(function (event) { surface.addEventListener(event, gesture, { passive: true }); });
        map.getCanvas().addEventListener('webglcontextlost', fail);
        map.on('error', function (event) { if (!ready && event.error && /webgl|context|shader/i.test(event.error.message || '')) fail(); });
        timeout = setTimeout(function () { if (!ready) fail(); }, 20000);
      } catch (_) { fail(); }
    }).catch(fail);
    return {
      update: function (value) {
        if (destroyed) return;
        value = value || {}; snapshot = groupDevices(value.devices); language = value.language === 'en' ? 'en' : 'es'; selectedKey = text(value.selectedKey);
        controlsText(); updateSource(); syncMarkers(); report();
      },
      resize: resize,
      pause: function () { active = false; animate(); },
      destroy: function () {
        if (destroyed) return; destroyed = true; disposeMap();
        if (observer) observer.disconnect(); if (sizeObserver) sizeObserver.disconnect();
        if (motion.removeEventListener) motion.removeEventListener('change', reduced);
        document.removeEventListener('visibilitychange', visibility); view.remove();
      }
    };
  }
  window.TeamAdmirerGlobe = { create: create };
})();
