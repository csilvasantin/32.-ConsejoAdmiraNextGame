import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const code = readFileSync(new URL('./windows95/teamadmirer-globe.js', import.meta.url), 'utf8');

function fixture({reduced = false, supported = true, deferred = false} = {}) {
  const nodes = [], timers = new globalThis.Map(), frames = new globalThis.Map(), maps = [], markerNodes = [], status = [], selected = [];
  let next = 0;
  class Element {
    constructor(tag) { this.tagName = tag; this.children = []; this.style = {}; this.dataset = {}; this.attributes = {}; this.handlers = {}; this.clientWidth = 640; this.clientHeight = 320; nodes.push(this); }
    appendChild(child) { this.children.push(child); child.parent = this; return child; }
    remove() { if (this.parent) this.parent.children = this.parent.children.filter(x => x !== this); }
    setAttribute(k,v) { this.attributes[k] = v; }
    addEventListener(k,v) { this.handlers[k] = v; }
    querySelector(selector) { return nodes.find(e => selector[0] === '.' && e.className?.split(' ').includes(selector.slice(1))) || null; }
    click() { this.handlers.click?.({stopPropagation(){}}); }
  }
  const document = {head: new Element('head'), hidden: false, handlers: {}, getElementById: id => nodes.find(x => x.id === id), createElement: tag => new Element(tag), addEventListener(k,v){this.handlers[k]=v;}, removeEventListener(k){delete this.handlers[k];}};
  class Map {
    constructor(options) { this.options = options; this.handlers = {}; this.center = {lng: -28, lat:16}; this.zoom = options.zoom; this.canvas = new Element('canvas'); this.touchZoomRotate = {disableRotation(){}}; this.moves = []; this.removed = false; this.sources = {}; maps.push(this); }
    on(name, fn) { (this.handlers[name] ||= []).push(fn); }
    once(name, fn) { this.on(name, fn); }
    emit(name, event = {}) { for (const fn of this.handlers[name] || []) fn(event); }
    getCanvas() { return this.canvas; }
    getCenter() { return this.center; }
    getZoom() { return this.zoom; }
    addControl() {}
    setProjection() {}
    setSky() {}
    jumpTo(value) { this.moves.push(value); if (value.center) this.center={lng:value.center[0],lat:value.center[1]}; if (value.zoom !== undefined) this.zoom=value.zoom; }
    flyTo(value) { this.jumpTo(value); }
    easeTo(value) { this.jumpTo(value); }
    addSource(id,options) { this.sources[id] = {...options, changes:0, setData(data){this.data=data;this.changes++;},getClusterExpansionZoom:()=>Promise.resolve(8)}; }
    getSource(id) { return this.sources[id]; }
    addLayer() {}
    isSourceLoaded() { return true; }
    querySourceFeatures(id) { return this.clusterFeatures || this.sources[id].data.features; }
    resize() { this.resized = true; }
    remove() { this.removed = true; }
  }
  class Marker {
    constructor(options) { this.element = options.element; this.options = options; markerNodes.push(this); }
    setLngLat(value) { this.position = value; return this; }
    addTo(map) { map.options.container.appendChild(this.element); return this; }
    remove() { this.removed = true; this.element.remove(); }
  }
  const media = {matches:reduced, addEventListener(k,v){this.handler=v;}, removeEventListener(){this.handler=null;}};
  const library = {Map, Marker, NavigationControl: class {}, supported: () => supported};
  const context = {window:{matchMedia:()=>media,...(deferred ? {} : {maplibregl:library})}, document, console,
    setTimeout(fn,ms) {const id=++next;timers.set(id,{fn,ms});return id;}, clearTimeout(id){timers.delete(id);},
    requestAnimationFrame(fn) {const id=++next;frames.set(id,fn);return id;}, cancelAnimationFrame(id){frames.delete(id);}, Map:globalThis.Map, Set, Promise};
  vm.createContext(context); vm.runInContext(code,context);
  const container = new Element('section'), instance = context.window.TeamAdmirerGlobe.create({container,onStatus:value=>status.push(value),onSelect:value=>selected.push(value)});
  return {context,document,nodes,timers,frames,maps,markerNodes,status,selected,container,instance,library,media,
    async ready() { await Promise.resolve(); if (maps[0]) { maps[0].emit('style.load'); maps[0].emit('load'); } },
    pins() {return markerNodes.filter(x=>!x.removed).map(x=>x.element);},
    buttons() {return nodes.filter(x=>x.tagName==='button' && !x.className);}
  };
}
const device = (id,lat,lng,extras={}) => ({id,project:'Alcampo',name:id,state:'online',alerts:[],location:{name:'Tienda Barcelona',city:'Barcelona',lat,lng},...extras});

test('only real finite coordinates are located; null/empty/invalid values do not become 0,0 pins', async () => {
  const f=fixture();
  f.instance.update({devices:[device('real',0,0),device('null',null,null),device('empty','',' '),device('bad',91,1),device('nan','NaN',3),device('boolean',false,2),device('no-location',1,1,{location:null})],language:'es'});
  await f.ready();
  assert.equal(f.pins().length,1); assert.equal(f.pins()[0].dataset.locationKey,'geo:0.00000,0.00000');
  assert.equal(f.status.at(-1).located,1); assert.equal(f.status.at(-1).unlocated,6);
});

test('co-located devices produce one count with maximum severity and exact device IDs on selection', async () => {
  const f=fixture(); const devices=[device('a',41.3,2.1),device('b',41.3,2.1,{state:'playing'}),device('c',41.3,2.1,{state:'stalled',alerts:['playback_stalled']})];
  f.instance.update({devices,language:'es'}); await f.ready();
  const pin=f.pins()[0]; assert.equal(pin.textContent,'3'); assert.equal(pin.dataset.status,'alert'); assert.match(pin.attributes['aria-label'],/Barcelona · Alcampo · 3 dispositivos/);
  pin.click(); assert.deepEqual(Array.from(f.selected[0].deviceIds),['a','b','c']); assert.equal(f.selected[0].project,'Alcampo'); assert.equal(pin.attributes['aria-pressed'],'true');
  devices.push(device('offline',41.3,2.1,{state:'offline'})); f.instance.update({devices,language:'en',selectedKey:pin.dataset.locationKey});
  assert.equal(f.pins()[0],pin); assert.equal(pin.textContent,'4'); assert.equal(pin.dataset.status,'offline'); assert.match(pin.attributes['aria-label'],/4 devices/);
  assert.equal(pin.attributes['aria-pressed'],'true'); assert.equal(f.maps[0].getZoom(),5);
});

test('different projects sharing coordinates keep all IDs and no invented homogeneous project', async () => {
  const f=fixture();f.instance.update({devices:[device('a',41,2),device('b',41,2,{project:'Proyecto B'})]});await f.ready();f.pins()[0].click();
  assert.equal(f.selected[0].project,null);assert.deepEqual(Array.from(f.selected[0].deviceIds),['a','b']);assert.equal(f.selected[0].label,'Barcelona');
});

test('rotation respects reduced motion, explicit pause, visibility and teardown', async () => {
  const f=fixture({reduced:true});f.instance.update({devices:[device('a',41,2)]});await f.ready();
  assert.equal(f.frames.size,0); assert.equal(f.buttons()[1].textContent,'Reanudar giro');
  f.buttons()[1].click(); assert.equal(f.frames.size,1);
  f.instance.pause();assert.equal(f.frames.size,0);f.instance.resize();assert.equal(f.frames.size,1);
  f.document.hidden=true;f.document.handlers.visibilitychange();assert.equal(f.frames.size,0);
  f.instance.destroy();assert.equal(f.maps[0].removed,true);assert.equal(f.frames.size,0);assert.equal(f.timers.size,0);assert.equal(f.pins().length,0);
});

test('markers hidden behind the globe cannot intercept clicks or keyboard focus', async () => {
  const f=fixture();f.instance.update({devices:[device('a',41,2)]});await f.ready();const pin=f.pins()[0];
  pin.style.opacity='0';f.maps[0].emit('render');assert.equal(pin.style.pointerEvents,'none');assert.equal(pin.tabIndex,-1);
  pin.style.opacity='1';f.maps[0].emit('render');assert.equal(pin.style.pointerEvents,'');assert.equal(pin.tabIndex,0);
});

test('WebGL failure reports usable fallback with location counts and no thrown exception', async () => {
  const f=fixture({supported:false});f.instance.update({devices:[device('a',41,2),device('b',null,null)]});await f.ready();
  assert.equal(f.status.at(-1).failed,true);assert.equal(f.status.at(-1).ready,false);assert.equal(f.status.at(-1).located,1);assert.equal(f.status.at(-1).unlocated,1);assert.equal(f.maps.length,0);
  assert.ok(f.nodes.some(x=>x.className==='ta-globe-error'));f.instance.destroy();
});

test('local pinned MapLibre loads lazily and destroyed instances never create a late map', async () => {
  const f=fixture({deferred:true});const scripts=f.nodes.filter(x=>x.tagName==='script');assert.equal(scripts.length,1);assert.equal(scripts[0].src,'/windows95/vendor/maplibre-gl-5.6.0.js');
  f.instance.destroy();f.context.window.maplibregl=f.library;scripts[0].onload();await Promise.resolve();assert.equal(f.maps.length,0);assert.equal(f.timers.size,0);
});

test('real MapLibre cluster properties sum devices and cluster click expands without filtering', async () => {
  const f=fixture();f.instance.update({devices:[device('a',41.3,2.1),device('b',41.3,2.1),device('c',40.4,-3.7,{state:'stalled'})]});await f.ready();
  const map=f.maps[0],source=map.getSource('ta-devices');
  assert.deepEqual(Array.from(source.clusterProperties.device_count[1]),['get','device_count']);
  assert.equal(source.cluster,true);assert.equal(source.data.features.length,2);assert.equal(source.data.features[0].properties.device_count,2);
  map.clusterFeatures=[{type:'Feature',geometry:{type:'Point',coordinates:[-1,41]},properties:{cluster:true,cluster_id:99,point_count:2,device_count:3,online_count:2,alert_count:1,offline_count:0}}];
  map.emit('sourcedata',{sourceId:'ta-devices',isSourceLoaded:true});const cluster=f.pins()[0];
  assert.equal(cluster.className,'ta-globe-cluster');assert.equal(cluster.textContent,'3');assert.equal(cluster.dataset.clusterId,'99');assert.equal(cluster.dataset.status,'alert');
  assert.match(cluster.attributes['aria-label'],/2 ubicaciones · 3 dispositivos/);
  cluster.click();await Promise.resolve();assert.equal(f.selected.length,0);assert.equal(map.moves.at(-1).zoom,8);
  assert.equal(source.changes,0);f.instance.update({devices:[device('a',41.3,2.1),device('b',41.3,2.1),device('c',40.4,-3.7,{state:'stalled'})],language:'en'});assert.equal(source.changes,0);
  const reused=f.markerNodes.find(x=>!x.removed);map.clusterFeatures[0].geometry.coordinates=[3,42];map.emit('sourcedata',{sourceId:'ta-devices',isSourceLoaded:true});
  assert.equal(f.pins()[0],cluster);assert.deepEqual(Array.from(reused.position),[3,42]);
  f.instance.destroy();
});
