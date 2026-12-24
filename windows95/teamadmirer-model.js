(function (root) {
  'use strict';
  var dimensions = ['project','playlist','tags','location','category','status'];
  function text(value) { return typeof value === 'string' ? value : ''; }
  function locationLabel(d) {
    var l = d.location || {}, parts = [l.name || l.city || l.country || l.id || ''];
    if (l.city && parts.indexOf(l.city) < 0) parts.push(l.city);
    if (l.country && parts.indexOf(l.country) < 0) parts.push(l.country);
    return parts.filter(Boolean).join(' · ');
  }
  function geoKey(d) {
    var l = d.location || {};
    return typeof l.lat === 'number' && typeof l.lng === 'number' && isFinite(l.lat) && isFinite(l.lng) && Math.abs(l.lat) <= 90 && Math.abs(l.lng) <= 180 ? 'geo:' + l.lat.toFixed(5) + ',' + l.lng.toFixed(5) : '';
  }
  function status(d) {
    if (d.state === 'offline' || d.state === 'unknown') return d.state;
    if (d.state === 'paused' || d.state === 'standby') return 'stopped';
    if (d.state === 'stalled' || (d.alerts && d.alerts.length)) return 'alert';
    return d.state === 'playing' ? 'playing' : 'online';
  }
  function values(d, dimension) {
    if (dimension === 'project') return [text(d.project) || text(d.circuit)];
    if (dimension === 'playlist') return [text(d.playlist)];
    if (dimension === 'tags') {
      var tags = Array.isArray(d.tags) ? d.tags.filter(function (t) { return typeof t === 'string' && t.length; }) : [];
      return tags.length ? Array.from(new Set(tags)) : [''];
    }
    if (dimension === 'location') {
      var l = d.location || {};
      return [locationLabel(d) ? JSON.stringify([l.id || '', l.name || '', l.city || '', l.country || '']) : ''];
    }
    if (dimension === 'category') return [text(d.category)];
    if (dimension === 'status') return [status(d)];
    return [''];
  }
  function label(value, dimension, w) {
    if (!value) return w[{project:'noProject',playlist:'noPlaylistGroup',tags:'noTags',location:'noLocation'}[dimension]] || w.unknown;
    if (dimension === 'category' || dimension === 'status') return w[value] || value;
    if (dimension === 'location') {
      try { var a = JSON.parse(value); return locationLabel({location:{id:a[0],name:a[1],city:a[2],country:a[3]}}); } catch (_) { return value; }
    }
    return value;
  }
  function normalized(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase(); }
  function filter(devices, filters, query, pin, w) {
    var needle = normalized(query).trim(), pinIds = pin ? new Set(pin.deviceIds) : null;
    return devices.filter(function (d) {
      if (pinIds && !pinIds.has(d.id)) return false;
      if (!dimensions.every(function (dim) { return !filters[dim] || values(d,dim).some(function (v) { return JSON.stringify(v) === filters[dim]; }); })) return false;
      if (!needle) return true;
      return normalized([d.name,d.id,d.project,d.circuit,d.playlist,d.content,d.player,locationLabel(d),w[d.category],w[d.state],w[status(d)]]
        .concat(Array.isArray(d.tags) ? d.tags : []).join(' ')).indexOf(needle) >= 0;
    });
  }
  function counts(devices) {
    return { total: devices.length,
      active: devices.filter(function (d) { return /^(playing|online|paused|standby|stalled)$/.test(d.state); }).length,
      playing: devices.filter(function (d) { return d.state === 'playing'; }).length,
      alerts: devices.filter(function (d) { return /^(stalled|offline|unknown)$/.test(d.state) || (d.alerts && d.alerts.length); }).length };
  }
  function groups(devices, dimension, w, language) {
    var map = new Map();
    devices.forEach(function (d) { values(d,dimension).forEach(function (value) {
      if (!map.has(value)) map.set(value,{value:value,label:label(value,dimension,w),devices:[]});
      map.get(value).devices.push(d);
    }); });
    return Array.from(map.values()).sort(function (a,b) { return !a.value ? 1 : !b.value ? -1 : a.label.localeCompare(b.label,language,{numeric:true,sensitivity:'base'}); });
  }
  root.TeamAdmirerModel = { dimensions:dimensions, values:values, label:label, locationLabel:locationLabel, geoKey:geoKey, status:status, filter:filter, counts:counts, groups:groups };
})(window);
