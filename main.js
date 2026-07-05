/* ==============================
   Self-assessment Portal for Proposed Structures - main.js (Coordinates Format: QND95/WGS84; PIN assessment commented for future use)
   ============================== */

'use strict';

/* ---------- Small utils ---------- */
function _escapeHtml(s){ return String(s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function round3(n){ n=Number(n); return isFinite(n)?Math.round(n*1000)/1000:n; }
function csvCell(v){ if(typeof v==='number') return String(v); const s=String(v).replace(/"/g,'""'); return `"${s}"`; }

/* Compact DMS (DDMMSS.SSSS + N/E). Lat deg=2; Lon deg=3 (leading zero). */
function toCompactDMS(value, isLat){
  const hem = isLat ? (value>=0?'N':'S') : (value>=0?'E':'W');
  const abs = Math.abs(value);
  const deg = Math.floor(abs);
  const minFloat = (abs - deg)*60;
  const min = Math.floor(minFloat);
  const sec = (minFloat - min)*60;
  const degStr = String(deg).padStart(isLat?2:3,'0');
  const minStr = String(min).padStart(2,'0');
  const secStr = sec.toFixed(4).padStart(7,'0');
  return degStr + minStr + secStr + hem;
}

/* ---------- Map ---------- */
var map = L.map("map", {center:[25.276987, 51.520008], zoom:9, minZoom:9, maxZoom:19});

/* Keep Leaflet sized correctly */
(function(){
  function invalidate(){ try{ map.invalidateSize(); }catch(_){ } }
  window.addEventListener('load', invalidate);
  window.addEventListener('resize', (function(){ let t; return ()=>{ clearTimeout(t); t=setTimeout(invalidate,150); }; })());
  map.whenReady(()=>setTimeout(invalidate, 0));
})();

/* Title + logo */
var MAP_TITLE ='Self-assessment Portal for Proposed Structures';
var LOGO_URL = 'qcaa_logo.jpg'; // ensure path exists relative to index.html
(function(){
  const titleDiv = L.DomUtil.create('div','map-title map-title-center', map.getContainer());
  titleDiv.innerHTML = `<img class="map-logo" src="${LOGO_URL}" alt="logo"><span>${MAP_TITLE}</span>`;
  L.DomEvent.disableClickPropagation(titleDiv);

  // Attribution (empty for now)
  const attrDiv = L.DomUtil.create('div','map-attribution', map.getContainer());
  attrDiv.innerHTML = ' ';
})();

/* ---------- Mouse tracker ---------- */
(function(){
  function toDMSCompact(val,isLat){
    const hem = isLat ? (val>=0?'N':'S') : (val>=0?'E':'W');
    const abs = Math.abs(val);
    const deg = Math.floor(abs);
    const minFloat = (abs-deg)*60;
    const min = Math.floor(minFloat);
    const sec = (minFloat-min)*60;
    const degStr = String(deg).padStart(isLat?2:3,'0');
    const minStr = String(min).padStart(2,'0');
    let secStr = sec.toFixed(4); if(sec<10) secStr='0'+secStr;
    return `${degStr}${minStr}${secStr}${hem}`;
  }
  let lastLatLng=null;
  const MouseCtl = L.Control.extend({
    options:{position:'bottomleft'},
    onAdd:function(){
      const d=L.DomUtil.create('div','leaflet-control mouse-coords');
      d.innerHTML = '<div><b>WGS84:</b> <code>&mdash;</code></div><div><b>QND95:</b> <code>&mdash;</code></div><div><b>Zoom:</b> <code>'+map.getZoom()+'</code></div>';
      this._el=d; return d;
    },
    setText:function(latlng){
      if(!this._el||!latlng) return;
      const dmsLat=toDMSCompact(latlng.lat,true);
      const dmsLon=toDMSCompact(latlng.lng,false);
      let en=[NaN,NaN];
      try{ en=proj4('EPSG:4326','EPSG:2932',[latlng.lng,latlng.lat]); }catch(_){}
      const eStr=isFinite(en[0])?en[0].toFixed(3):'NaN';
      const nStr=isFinite(en[1])?en[1].toFixed(3):'NaN';
      const zoom=map.getZoom();
      this._el.innerHTML = `<div><b>WGS84:</b> <code>${dmsLat} ${dmsLon}</code></div><div><b>QND95:</b> <code>E ${eStr} / N ${nStr}</code></div><div><b>Zoom:</b> <code>${zoom}</code></div>`;
    }
  });
  const mouseCtl=new MouseCtl(); map.addControl(mouseCtl);
  map.on('mousemove',e=>{ lastLatLng=e.latlng; mouseCtl.setText(e.latlng); });
  map.on('zoomend',()=>{ if(lastLatLng) mouseCtl.setText(lastLatLng); });
  mouseCtl.setText(map.getCenter());
})();

/* ---------- Basemaps & switcher (hide outputs/imported) ---------- */
const osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:13,attribution:'Â© OpenStreetMap contributors'}).addTo(map);
const esri = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{minZoom:14,maxZoom:19,attribution:'Tiles Â© Esri'});
const baseLayers = {"OpenStreetMap":osm,"ESRI Satellite":esri};
function autoBasemap(){ const z=map.getZoom(); if(z<=13){ if(map.hasLayer(esri)) map.removeLayer(esri); if(!map.hasLayer(osm)) osm.addTo(map); } else { if(map.hasLayer(osm)) map.removeLayer(osm); if(!map.hasLayer(esri)) esri.addTo(map); } }
map.whenReady(autoBasemap); map.on('zoomend', autoBasemap);

/* ---------- ANSI grid layers ---------- */
function makeGeoJsonLayer(color){
  return L.geoJSON(null,{
    style:{color,weight:2},
    onEachFeature:function(f,l){
      const nm = f?.properties?.Name || f?.properties?.name;
      if(nm){
        l.bindPopup(`<div class="popup-header">Grid Cell</div>Name: ${_escapeHtml(nm)}`);
        l.bindTooltip(nm,{direction:'top',className:'feature-label'});
      }
    }
  });
}
const grid0=makeGeoJsonLayer('#d81231'),
      grid5=makeGeoJsonLayer('#1c16ec'),  
      grid10=makeGeoJsonLayer('#1d8a0e'),
      grid15=makeGeoJsonLayer('#dd5625'), 
      grid20=makeGeoJsonLayer('#0ce5e8'),
      grid30=makeGeoJsonLayer('#d921c0'),
      grid45=makeGeoJsonLayer('#77ff00'),
      grid50=makeGeoJsonLayer('#204385'),
      grid60=makeGeoJsonLayer('#800080'),
      grid75=makeGeoJsonLayer('#51606d'),
      grid80=makeGeoJsonLayer('#0080ff'),
      grid90=makeGeoJsonLayer('#ffff00'), 
      grid100=makeGeoJsonLayer('#7e0e0e');

let _searchLayers=[];
function registerSearchLayers(){
  const pairs=[{name:'Grid 0 m',group:grid0},
               {name:'Grid 5 m',group:grid5},
               {name:'Grid 10 m',group:grid10},
               {name:'Grid 15 m',group:grid15},
               {name:'Grid 20 m',group:grid20},
               {name:'Grid 30 m',group:grid30},
               {name:'Grid 45 m',group:grid45},
               {name:'Grid 50 m',group:grid50},
               {name:'Grid 60 m',group:grid60},
               {name:'Grid 75 m',group:grid75},
               {name:'Grid 80 m',group:grid80},
               {name:'Grid 90 m',group:grid90},
               {name:'Grid 100 m',group:grid100}
              ];
  pairs.forEach(p=> p.group && p.group.eachLayer(l=>_searchLayers.push({layerName:p.name,layer:l})));
}

Promise.all([
  fetch('data/Grid-0.geojson').then(r=>r.json()),
  fetch('data/Grid-5.geojson').then(r=>r.json()),
  fetch('data/Grid-10.geojson').then(r=>r.json()),
  fetch('data/Grid-15.geo.json').then(r=>r.json()).catch(()=>fetch('data/Grid-15.geojson').then(r=>r.json())), // tolerate filename
  fetch('data/Grid-20.geojson').then(r=>r.json()),
  fetch('data/Grid-30.geojson').then(r=>r.json()),
  fetch('data/Grid-45.geojson').then(r=>r.json()),
  fetch('data/Grid-50.geojson').then(r=>r.json()),
  fetch('data/Grid-60.geojson').then(r=>r.json()),
  fetch('data/Grid-75.geojson').then(r=>r.json()),
  fetch('data/Grid-80.geojson').then(r=>r.json()),
  fetch('data/Grid-90.geojson').then(r=>r.json()),
  fetch('data/Grid-100.geojson').then(r=>r.json())
]).then(([d0,d5,d10,d15,d20,d30,d45,d50,d60,d75,d80,d90,d100])=>{
  grid0.addData(d0).addTo(map);
  grid5.addData(d5).addTo(map); 
  grid10.addData(d10).addTo(map);
  grid15.addData(d15).addTo(map);
  grid20.addData(d20).addTo(map);
  grid30.addData(d30).addTo(map);
  grid45.addData(d45).addTo(map);
  grid50.addData(d50).addTo(map); 
  grid60.addData(d60).addTo(map); 
  grid75.addData(d75).addTo(map);
  grid80.addData(d80).addTo(map); 
  grid90.addData(d90).addTo(map); 
  grid100.addData(d100).addTo(map);
  registerSearchLayers();
}).catch(()=>console.error('Failed to load one or more GeoJSON files.'));

/* Outputs & Imported layers (kept on map, hidden in switcher) */
const outputsGJ = L.geoJSON(null,{style:f=>{ const c=f?.properties?.color || '#0080ff'; return {color:c,fillColor:c,weight:2}; },pointToLayer:(f,latlng)=>L.circleMarker(latlng,{radius:6,weight:2})}).addTo(map);
const importedGJ= L.geoJSON(null,{style:f=>{ const c=f?.properties?.color || '#0080ff'; return {color:c,fillColor:c,weight:2}; },pointToLayer:(f,latlng)=>L.circleMarker(latlng,{radius:6,weight:2})}).addTo(map);

/* Layer switcher: basemaps + collapsible Grid Tiles */
const groupedOverlays={
  "Grid Tiles": {
    "Grid 0 m": grid0,
    "Grid 5 m": grid5,
    "Grid 10 m": grid10,
    "Grid 15 m": grid15,
    "Grid 20 m": grid20,
    "Grid 30 m": grid30,
    "Grid 45 m": grid45,
    "Grid 50 m": grid50,
    "Grid 60 m": grid60,
    "Grid 75 m": grid75,
    "Grid 80 m": grid80,
    "Grid 90 m": grid90,
    "Grid 100 m": grid100
  }
};

// Keep basemap selection available, while Grid Tiles use a dedicated collapsible tree.
L.control.layers(baseLayers, null, {collapsed:true}).addTo(map);

L.Control.GridTileTree = L.Control.extend({
  options:{ position:'topright' },
  onAdd:function(){
    const container = L.DomUtil.create('div', 'leaflet-control grid-tile-tree');
    container.innerHTML = `
      <div class="gtt-header" role="button" tabindex="0" aria-expanded="false">Grid Tiles <span class="gtt-toggle">+</span></div>
      <div class="gtt-body" style="display:none"></div>
    `;
    const header = container.querySelector('.gtt-header');
    const body = container.querySelector('.gtt-body');
    const toggleIcon = container.querySelector('.gtt-toggle');

    function setExpanded(exp){
      body.style.display = exp ? '' : 'none';
      header.setAttribute('aria-expanded', String(exp));
      toggleIcon.textContent = exp ? '-' : '+';
    }
    header.addEventListener('click', ()=> setExpanded(body.style.display==='none'));
    header.addEventListener('keydown', (e)=>{ if(e.key==='Enter' || e.key===' '){ e.preventDefault(); setExpanded(body.style.display==='none'); } });

    const ul = document.createElement('ul');
    ul.className = 'gtt-root';
    const liG = document.createElement('li');
    liG.className = 'gtt-group';
    const row = document.createElement('div');
    row.className = 'gtt-folder-row';

    const caret = document.createElement('button');
    caret.type = 'button';
    caret.className = 'gtt-caret';
    caret.textContent = '▾';
    caret.title = 'Expand / collapse Grid Tiles';
    caret.setAttribute('aria-expanded', 'true');

    const groupCb = document.createElement('input');
    groupCb.type = 'checkbox';
    groupCb.id = 'gtt_group_grid_tiles';

    const groupLbl = document.createElement('label');
    groupLbl.htmlFor = groupCb.id;
    groupLbl.textContent = 'Grid Tiles';
    groupLbl.className = 'gtt-group-label';

    const layerUl = document.createElement('ul');
    layerUl.className = 'gtt-layers';

    let folderExpanded = true;
    function applyFolderState(){
      layerUl.style.display = folderExpanded ? '' : 'none';
      caret.textContent = folderExpanded ? '▾' : '▸';
      caret.setAttribute('aria-expanded', String(folderExpanded));
    }
    caret.addEventListener('click', (e)=>{ e.preventDefault(); e.stopPropagation(); folderExpanded = !folderExpanded; applyFolderState(); });
    groupLbl.addEventListener('dblclick', (e)=>{ e.preventDefault(); folderExpanded = !folderExpanded; applyFolderState(); });

    const gridEntries = [
      ['Grid 0 m', grid0], ['Grid 5 m', grid5], ['Grid 10 m', grid10], ['Grid 15 m', grid15],
      ['Grid 20 m', grid20], ['Grid 30 m', grid30], ['Grid 45 m', grid45], ['Grid 50 m', grid50],
      ['Grid 60 m', grid60], ['Grid 75 m', grid75], ['Grid 80 m', grid80], ['Grid 90 m', grid90], ['Grid 100 m', grid100]
    ];
    const checks = [];

    function syncGroupState(){
      const vals = checks.map(cb => cb.checked);
      const allOn = vals.length > 0 && vals.every(Boolean);
      const anyOn = vals.some(Boolean);
      groupCb.checked = allOn;
      groupCb.indeterminate = (!allOn && anyOn);
    }

    gridEntries.forEach(([name, layer], idx)=>{
      const li = document.createElement('li');
      li.className = 'gtt-layer';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.id = 'gtt_layer_' + idx;
      cb.checked = map.hasLayer(layer);
      const lbl = document.createElement('label');
      lbl.htmlFor = cb.id;
      lbl.textContent = name;
      cb.addEventListener('change', ()=>{
        if(cb.checked){ if(!map.hasLayer(layer)) layer.addTo(map); }
        else { if(map.hasLayer(layer)) map.removeLayer(layer); }
        syncGroupState();
      });
      checks.push(cb);
      li.appendChild(cb);
      li.appendChild(lbl);
      layerUl.appendChild(li);
    });

    groupCb.addEventListener('change', ()=>{
      checks.forEach((cb, i)=>{
        cb.checked = groupCb.checked;
        const layer = gridEntries[i][1];
        if(cb.checked){ if(!map.hasLayer(layer)) layer.addTo(map); }
        else { if(map.hasLayer(layer)) map.removeLayer(layer); }
      });
      syncGroupState();
    });

    row.appendChild(caret);
    row.appendChild(groupCb);
    row.appendChild(groupLbl);
    liG.appendChild(row);
    liG.appendChild(layerUl);
    ul.appendChild(liG);
    body.appendChild(ul);

    applyFolderState();
    syncGroupState();
    L.DomEvent.disableClickPropagation(container);
    L.DomEvent.disableScrollPropagation(container);
    return container;
  }
});
map.addControl(new L.Control.GridTileTree());

(function(){
  const style = document.createElement('style');
  style.textContent = `
    .grid-tile-tree{
      background: rgba(255,255,255,0.95);
      border: 1px solid #d9d9d9;
      border-radius: 8px;
      padding: 6px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.12);
      font: 12px/1.3 system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif;
      max-width: 220px;
    }
    .grid-tile-tree .gtt-header{ cursor:pointer; user-select:none; font-weight:700; display:flex; justify-content:space-between; align-items:center; gap:10px; padding:4px 6px; }
    .grid-tile-tree ul{ list-style:none; margin:4px 0 0 0; padding-left:14px; }
    .grid-tile-tree li{ margin:2px 0; }
    .grid-tile-tree label{ margin-left:6px; }
    .grid-tile-tree .gtt-folder-row{ display:flex; align-items:center; gap:4px; white-space:nowrap; }
    .grid-tile-tree .gtt-caret{ width:18px; height:18px; line-height:16px; padding:0; border:0; background:transparent; cursor:pointer; font-weight:700; color:#244b6b; }
    .grid-tile-tree .gtt-caret:hover{ background:#eef7fc; border-radius:3px; }
    .grid-tile-tree .gtt-group-label{ font-weight:600; }
    .grid-tile-tree .gtt-body{ max-height:55vh; overflow-y:auto; padding-right:4px; }
  `;
  document.head.appendChild(style);
})();

/* ===================== Reference Layers (VIEW ONLY; not used for analysis) =====================
   Tree depth: 3 levels (Root -> Group -> Layer)
   - OFF by default
   - NOT added to _searchLayers, so excluded from computations
   NOTE: Update REF_DATA_DIR and file naming if your GeoJSON filenames differ.
*/

const REF_DATA_DIR = 'data/reference'; // <-- change if your files are elsewhere

function _sanitizeId(s){
  return String(s||'').toLowerCase().trim().replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'');
}

function _refFilePath(groupName, layerName){
  // Default convention: data/reference/<group>__<layer>.geojson
  // Example: data/reference/obstacle_limitation_surface_otbd__approach_15.geojson
  // If you use a different naming scheme, adjust this function only.
  const g = _sanitizeId(groupName);
  const l = _sanitizeId(layerName);
  return `${REF_DATA_DIR}/${g}__${l}.geojson`;
}

function _refStyleFromDef(styleDef){
  const st = styleDef || {};
  return {
    color: st.color || '#0080ff',
    fillColor: st.fillColor || st.color || '#0080ff',
    weight: st.weight == null ? 2 : st.weight,
    opacity: st.opacity == null ? 1 : st.opacity,
    fillOpacity: st.fillOpacity == null ? 0.10 : st.fillOpacity,
    dashArray: st.dashArray || null,
    fill: st.fill == null ? true : st.fill
  };
}

function _refPaneName(zIndex){
  const z = Number(zIndex);
  if(!isFinite(z)) return null;
  const paneName = 'refPane_' + String(Math.round(z));
  try{
    if(!map.getPane(paneName)){
      map.createPane(paneName);
      map.getPane(paneName).style.zIndex = String(Math.round(z));
    }
    return paneName;
  }catch(_){ return null; }
}

function makeReferenceLayer(styleDef){
  const st = styleDef || {};
  const paneName = _refPaneName(st.zIndex);
  const gjOptions = {
    style: function(){ return _refStyleFromDef(st); },
    pointToLayer: function(f, latlng){
      const base = _refStyleFromDef(st);
      return L.circleMarker(latlng, { pane: paneName || undefined, radius: st.radius || 6, color: base.color, fillColor: base.fillColor, weight: base.weight, opacity: base.opacity, fillOpacity: base.fillOpacity });
    },
    onEachFeature: function(f, lyr){
      const nm = f?.properties?.Name || f?.properties?.name || f?.properties?.ID || f?.properties?.id || '';
      if(nm){ lyr.bindTooltip(String(nm), { direction:'top', className:'feature-label' }); }
    }
  };
  if(paneName) gjOptions.pane = paneName;
  return L.geoJSON(null, gjOptions);
}

// Reference layer tree definition (3-level)
// Reference layer tree definition extracted from QGIS WEBMAP Layers.xml
const REFERENCE_LAYER_TREE = {
  "title": "Reference Layer",
  "groups": [
    {
      "name": "CNS",
      "subgroups": [
        {
          "name": "Communications",
          "layers": [
            {
              "name": "HIA VHF Tx Sec",
              "file": "data/reference/CNS/Communications/HIA VHF Tx Sec.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#173bf2",
                "fillColor": "#1c16ec",
                "opacity": 1.0,
                "fillOpacity": 0.106,
                "weight": 1.3,
                "fill": true,
                "zIndex": 851
              }
            },
            {
              "name": "HIA VHF Tx Pri",
              "file": "data/reference/CNS/Communications/HIA VHF Tx Pri.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#173bf2",
                "fillColor": "#1c16ec",
                "opacity": 1.0,
                "fillOpacity": 0.106,
                "weight": 1.3,
                "fill": true,
                "zIndex": 850
              }
            },
            {
              "name": "HIA VHF Rx Sec",
              "file": "data/reference/CNS/Communications/HIA VHF Rx Sec.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#173bf2",
                "fillColor": "#1c16ec",
                "opacity": 1.0,
                "fillOpacity": 0.106,
                "weight": 1.3,
                "fill": true,
                "zIndex": 849
              }
            },
            {
              "name": "HIA VHF Rx Pri",
              "file": "data/reference/CNS/Communications/HIA VHF Rx Pri.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#173bf2",
                "fillColor": "#1c16ec",
                "opacity": 1.0,
                "fillOpacity": 0.106,
                "weight": 1.3,
                "fill": true,
                "zIndex": 848
              }
            },
            {
              "name": "HIA TWR VHF Tx Rx Back-up",
              "file": "data/reference/CNS/Communications/HIA TWR VHF Tx Rx Back-up.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#173bf2",
                "fillColor": "#1c16ec",
                "opacity": 1.0,
                "fillOpacity": 0.106,
                "weight": 1.3,
                "fill": true,
                "zIndex": 847
              }
            },
            {
              "name": "HIA APP VHF Tx IP Back-up",
              "file": "data/reference/CNS/Communications/HIA APP VHF Tx IP Back-up.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#173bf2",
                "fillColor": "#1c16ec",
                "opacity": 1.0,
                "fillOpacity": 0.106,
                "weight": 1.3,
                "fill": true,
                "zIndex": 846
              }
            },
            {
              "name": "HIA APP VHF Rx IP Back-up",
              "file": "data/reference/CNS/Communications/HIA APP VHF Rx IP Back-up.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#173bf2",
                "fillColor": "#1c16ec",
                "opacity": 1.0,
                "fillOpacity": 0.106,
                "weight": 1.3,
                "fill": true,
                "zIndex": 845
              }
            },
            {
              "name": "DIA VHF Rx",
              "file": "data/reference/CNS/Communications/DIA VHF Rx.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#173bf2",
                "fillColor": "#1c16ec",
                "opacity": 1.0,
                "fillOpacity": 0.106,
                "weight": 1.3,
                "fill": true,
                "zIndex": 844
              }
            }
          ]
        },
        {
          "name": "Navigation",
          "layers": [
            {
              "name": "AMD LOC 15",
              "file": "data/reference/CNS/Navigation/AMD LOC 15.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#1ee53e",
                "fillColor": "#1ee53e",
                "opacity": 1.0,
                "fillOpacity": 0.102,
                "weight": 1.3,
                "fill": true,
                "zIndex": 843
              }
            },
            {
              "name": "AMD DME 15",
              "file": "data/reference/CNS/Navigation/AMD DME 15.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#1ee53e",
                "fillColor": "#1ee53e",
                "opacity": 1.0,
                "fillOpacity": 0.102,
                "weight": 1.3,
                "fill": true,
                "zIndex": 842
              }
            },
            {
              "name": "GP 15",
              "file": "data/reference/CNS/Navigation/GP 15.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#1ee53e",
                "fillColor": "#1ee53e",
                "opacity": 1.0,
                "fillOpacity": 0.102,
                "weight": 1.3,
                "fill": true,
                "zIndex": 841
              }
            },
            {
              "name": "IBD LOC 33",
              "file": "data/reference/CNS/Navigation/IBD LOC 33.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#1ee53e",
                "fillColor": "#1ee53e",
                "opacity": 1.0,
                "fillOpacity": 0.102,
                "weight": 1.3,
                "fill": true,
                "zIndex": 840
              }
            },
            {
              "name": "IBD DME 33",
              "file": "data/reference/CNS/Navigation/IBD DME 33.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#1ee53e",
                "fillColor": "#1ee53e",
                "opacity": 1.0,
                "fillOpacity": 0.102,
                "weight": 1.3,
                "fill": true,
                "zIndex": 839
              }
            },
            {
              "name": "GP 33",
              "file": "data/reference/CNS/Navigation/GP 33.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#1ee53e",
                "fillColor": "#1ee53e",
                "opacity": 1.0,
                "fillOpacity": 0.102,
                "weight": 1.3,
                "fill": true,
                "zIndex": 838
              }
            },
            {
              "name": "IDE LOC 16L",
              "file": "data/reference/CNS/Navigation/IDE LOC 16L.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#1ee53e",
                "fillColor": "#1ee53e",
                "opacity": 1.0,
                "fillOpacity": 0.102,
                "weight": 1.3,
                "fill": true,
                "zIndex": 837
              }
            },
            {
              "name": "IDE DME 16L",
              "file": "data/reference/CNS/Navigation/IDE DME 16L.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#1ee53e",
                "fillColor": "#1ee53e",
                "opacity": 1.0,
                "fillOpacity": 0.102,
                "weight": 1.3,
                "fill": true,
                "zIndex": 836
              }
            },
            {
              "name": "GP 16L",
              "file": "data/reference/CNS/Navigation/GP 16L.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#1ee53e",
                "fillColor": "#1ee53e",
                "opacity": 1.0,
                "fillOpacity": 0.102,
                "weight": 1.3,
                "fill": true,
                "zIndex": 835
              }
            },
            {
              "name": "AZM LOC 34R",
              "file": "data/reference/CNS/Navigation/AZM LOC 34R.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#1ee53e",
                "fillColor": "#1ee53e",
                "opacity": 1.0,
                "fillOpacity": 0.102,
                "weight": 1.3,
                "fill": true,
                "zIndex": 834
              }
            },
            {
              "name": "AZM DME 34R",
              "file": "data/reference/CNS/Navigation/AZM DME 34R.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#1ee53e",
                "fillColor": "#1ee53e",
                "opacity": 1.0,
                "fillOpacity": 0.102,
                "weight": 1.3,
                "fill": true,
                "zIndex": 833
              }
            },
            {
              "name": "GP 34R",
              "file": "data/reference/CNS/Navigation/GP 34R.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#1ee53e",
                "fillColor": "#1ee53e",
                "opacity": 1.0,
                "fillOpacity": 0.102,
                "weight": 1.3,
                "fill": true,
                "zIndex": 832
              }
            },
            {
              "name": "QAT LOC 16R",
              "file": "data/reference/CNS/Navigation/QAT LOC 16R.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#1ee53e",
                "fillColor": "#1ee53e",
                "opacity": 1.0,
                "fillOpacity": 0.102,
                "weight": 1.3,
                "fill": true,
                "zIndex": 831
              }
            },
            {
              "name": "QAT DME 16R",
              "file": "data/reference/CNS/Navigation/QAT DME 16R.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#1ee53e",
                "fillColor": "#1ee53e",
                "opacity": 1.0,
                "fillOpacity": 0.102,
                "weight": 1.3,
                "fill": true,
                "zIndex": 830
              }
            },
            {
              "name": "GP 16R",
              "file": "data/reference/CNS/Navigation/GP 16R.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#1ee53e",
                "fillColor": "#1ee53e",
                "opacity": 1.0,
                "fillOpacity": 0.102,
                "weight": 1.3,
                "fill": true,
                "zIndex": 829
              }
            },
            {
              "name": "HJJ LOC 34L",
              "file": "data/reference/CNS/Navigation/HJJ LOC 34L.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#1ee53e",
                "fillColor": "#1ee53e",
                "opacity": 1.0,
                "fillOpacity": 0.102,
                "weight": 1.3,
                "fill": true,
                "zIndex": 828
              }
            },
            {
              "name": "HJJ DME 34L",
              "file": "data/reference/CNS/Navigation/HJJ DME 34L.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#1ee53e",
                "fillColor": "#1ee53e",
                "opacity": 1.0,
                "fillOpacity": 0.102,
                "weight": 1.3,
                "fill": true,
                "zIndex": 827
              }
            },
            {
              "name": "GP 34L",
              "file": "data/reference/CNS/Navigation/GP 34L.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#1ee53e",
                "fillColor": "#1ee53e",
                "opacity": 1.0,
                "fillOpacity": 0.102,
                "weight": 1.3,
                "fill": true,
                "zIndex": 826
              }
            },
            {
              "name": "DIA DVOR",
              "file": "data/reference/CNS/Navigation/DIA DVOR.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#1ee53e",
                "fillColor": "#1ee53e",
                "opacity": 1.0,
                "fillOpacity": 0.102,
                "weight": 1.3,
                "fill": true,
                "zIndex": 825
              }
            },
            {
              "name": "DIA DME",
              "file": "data/reference/CNS/Navigation/DIA DME.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#1ee53e",
                "fillColor": "#1ee53e",
                "opacity": 1.0,
                "fillOpacity": 0.102,
                "weight": 1.3,
                "fill": true,
                "zIndex": 824
              }
            },
            {
              "name": "DOH DVOR",
              "file": "data/reference/CNS/Navigation/DOH DVOR.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#1ee53e",
                "fillColor": "#1ee53e",
                "opacity": 1.0,
                "fillOpacity": 0.102,
                "weight": 1.3,
                "fill": true,
                "zIndex": 823
              }
            },
            {
              "name": "DOH DME",
              "file": "data/reference/CNS/Navigation/DOH DME.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#1ee53e",
                "fillColor": "#1ee53e",
                "opacity": 1.0,
                "fillOpacity": 0.102,
                "weight": 1.3,
                "fill": true,
                "zIndex": 822
              }
            }
          ]
        },
        {
          "name": "Surveillance",
          "layers": [
            {
              "name": "DIA SIR-S",
              "file": "data/reference/CNS/Surveillance/DIA SIR-S.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#ee0cc2",
                "fillColor": "#ee0cc2",
                "opacity": 1.0,
                "fillOpacity": 0.102,
                "weight": 1.3,
                "fill": true,
                "zIndex": 821
              }
            },
            {
              "name": "ASR South",
              "file": "data/reference/CNS/Surveillance/ASR South.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#ee0cc2",
                "fillColor": "#ee0cc2",
                "opacity": 1.0,
                "fillOpacity": 0.102,
                "weight": 1.3,
                "fill": true,
                "zIndex": 820
              }
            }
          ]
        }
      ]
    },
    {
      "name": "PANS-OPS Surface",
      "layers": [
        {
          "name": "PANS-OPS Surface",
          "file": "data/reference/PANS-OPS Surface/PANS-OPS Surface.geojson",
          "style": {
            "geometry": "Polygon",
            "layerOpacity": 1.0,
            "symbolType": "fill",
            "qgisSymbolClass": "SimpleFill",
            "color": "#237023",
            "fillColor": "#237023",
            "opacity": 1.0,
            "fillOpacity": 0.102,
            "weight": 1.3,
            "fill": true,
            "zIndex": 819
          }
        }
      ]
    },
    {
      "name": "Obstacle Limitation Surface",
      "layers": [
        {
          "name": "Hamad OLS",
          "file": "data/reference/Obstacle Limitation Surface/Hamad OLS.geojson",
          "style": {
            "geometry": "Polygon",
            "layerOpacity": 1.0,
            "symbolType": "fill",
            "qgisSymbolClass": "SimpleFill",
            "color": "#d90f0f",
            "fillColor": "#d90f0f",
            "opacity": 1.0,
            "fillOpacity": 0.102,
            "weight": 1.3,
            "fill": true,
            "zIndex": 818
          }
        },
        {
          "name": "Doha OLS",
          "file": "data/reference/Obstacle Limitation Surface/Doha OLS.geojson",
          "style": {
            "geometry": "Polygon",
            "layerOpacity": 1.0,
            "symbolType": "fill",
            "qgisSymbolClass": "SimpleFill",
            "color": "#232392",
            "fillColor": "#232392",
            "opacity": 1.0,
            "fillOpacity": 0.102,
            "weight": 1.3,
            "fill": true,
            "zIndex": 817
          }
        }
      ]
    },
    {
      "name": "Other Assessment Surfaces",
      "layers": [
        {
          "name": "13km Bird Attractive_Development",
          "file": "data/reference/Other Assessment Surfaces/13km Bird Attractive_Development.geojson",
          "style": {
            "geometry": "Polygon",
            "layerOpacity": 1.0,
            "symbolType": "fill",
            "qgisSymbolClass": "SimpleFill",
            "color": "#eb14cf",
            "fillColor": "#a47158",
            "opacity": 1.0,
            "fillOpacity": 0.0,
            "weight": 1.3,
            "dashArray": "6,4",
            "fill": true,
            "zIndex": 816
          }
        },
        {
          "name": "30Km Wind Turbine Area",
          "file": "data/reference/Other Assessment Surfaces/30Km Wind Turbine Area.geojson",
          "style": {
            "geometry": "Polygon",
            "layerOpacity": 1.0,
            "symbolType": "fill",
            "qgisSymbolClass": "SimpleFill",
            "color": "#237023",
            "fillColor": "#e8718d",
            "opacity": 1.0,
            "fillOpacity": 0.0,
            "weight": 1.3,
            "dashArray": "6,4",
            "fill": true,
            "zIndex": 815
          }
        },
        {
          "name": "CNS Bldg Alteration Area",
          "file": "data/reference/Other Assessment Surfaces/CNS Bldg Alteration Area.geojson",
          "style": {
            "geometry": "Polygon",
            "layerOpacity": 1.0,
            "symbolType": "fill",
            "qgisSymbolClass": "SimpleFill",
            "color": "#f26e14",
            "fillColor": "#e15989",
            "opacity": 1.0,
            "fillOpacity": 0.0,
            "weight": 1.3,
            "fill": true,
            "zIndex": 814
          }
        },
        {
          "name": "Wind Shear Assessment Triggering Area",
          "file": "data/reference/Other Assessment Surfaces/Wind Shear Assessment Triggering Area.geojson",
          "style": {
            "geometry": "Polygon",
            "layerOpacity": 1.0,
            "symbolType": "fill",
            "qgisSymbolClass": "SimpleFill",
            "color": "#17aee3",
            "fillColor": "#17aee3",
            "opacity": 1.0,
            "fillOpacity": 0.102,
            "weight": 1.3,
            "fill": true,
            "zIndex": 807
          }
        }
      ],
      "subgroups": [
        {
          "name": "Laser Beam Protected Flight Zones",
          "layers": [
            {
              "name": "Laser-beam free flight zone",
              "file": "data/reference/Other Assessment Surfaces/Laser Beam Protected Flight Zones/Laser-beam free flight zone.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#e57810",
                "fillColor": "#e57810",
                "opacity": 1.0,
                "fillOpacity": 0.102,
                "weight": 1.3,
                "fill": true,
                "zIndex": 813
              }
            },
            {
              "name": "Laser-beam critical flight zone",
              "file": "data/reference/Other Assessment Surfaces/Laser Beam Protected Flight Zones/Laser-beam critical flight zone.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#35691e",
                "fillColor": "#35691e",
                "opacity": 1.0,
                "fillOpacity": 0.102,
                "weight": 1.3,
                "fill": true,
                "zIndex": 812
              }
            },
            {
              "name": "Laser-beam sensitive flight zone",
              "file": "data/reference/Other Assessment Surfaces/Laser Beam Protected Flight Zones/Laser-beam sensitive flight zone.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#cd1212",
                "fillColor": "#cd1212",
                "opacity": 1.0,
                "fillOpacity": 0.102,
                "weight": 1.3,
                "fill": true,
                "zIndex": 811
              }
            }
          ]
        },
        {
          "name": "Light and Fireworks Display Application Area",
          "layers": [
            {
              "name": "Light and Fireworks Display Final Segment",
              "file": "data/reference/Other Assessment Surfaces/Light and Fireworks Display Application Area/Light and Fireworks Display Final Segment.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#e94c15",
                "fillColor": "#e94c15",
                "opacity": 1.0,
                "fillOpacity": 0.102,
                "weight": 1.3,
                "fill": true,
                "zIndex": 810
              }
            },
            {
              "name": "Lighting Protection 6KM from ARP",
              "file": "data/reference/Other Assessment Surfaces/Light and Fireworks Display Application Area/Lighting Protection 6KM from ARP.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#e8d919",
                "fillColor": "#e8d919",
                "opacity": 1.0,
                "fillOpacity": 0.102,
                "weight": 1.3,
                "fill": true,
                "zIndex": 809
              }
            },
            {
              "name": "Lighting Protection Box",
              "file": "data/reference/Other Assessment Surfaces/Light and Fireworks Display Application Area/Lighting Protection Box.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#1c33f4",
                "fillColor": "#1c33f4",
                "opacity": 1.0,
                "fillOpacity": 0.102,
                "weight": 1.3,
                "fill": true,
                "zIndex": 808
              }
            }
          ]
        },
        {
          "name": "PAPI Surfaces",
          "layers": [
            {
              "name": "PAPI 15",
              "file": "data/reference/Other Assessment Surfaces/PAPI Surfaces/PAPI 15.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#6b18f0",
                "fillColor": "#6b18f0",
                "opacity": 1.0,
                "fillOpacity": 0.102,
                "weight": 1.3,
                "fill": true,
                "zIndex": 806
              }
            },
            {
              "name": "PAPI 33",
              "file": "data/reference/Other Assessment Surfaces/PAPI Surfaces/PAPI 33.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#6b18f0",
                "fillColor": "#6b18f0",
                "opacity": 1.0,
                "fillOpacity": 0.102,
                "weight": 1.3,
                "fill": true,
                "zIndex": 805
              }
            },
            {
              "name": "PAPI 16L",
              "file": "data/reference/Other Assessment Surfaces/PAPI Surfaces/PAPI 16L.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#6b18f0",
                "fillColor": "#6b18f0",
                "opacity": 1.0,
                "fillOpacity": 0.102,
                "weight": 1.3,
                "fill": true,
                "zIndex": 804
              }
            },
            {
              "name": "PAPI 34R",
              "file": "data/reference/Other Assessment Surfaces/PAPI Surfaces/PAPI 34R.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#6b18f0",
                "fillColor": "#6b18f0",
                "opacity": 1.0,
                "fillOpacity": 0.102,
                "weight": 1.3,
                "fill": true,
                "zIndex": 803
              }
            },
            {
              "name": "PAPI 16R",
              "file": "data/reference/Other Assessment Surfaces/PAPI Surfaces/PAPI 16R.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#6b18f0",
                "fillColor": "#6b18f0",
                "opacity": 1.0,
                "fillOpacity": 0.102,
                "weight": 1.3,
                "fill": true,
                "zIndex": 802
              }
            },
            {
              "name": "PAPI 34L",
              "file": "data/reference/Other Assessment Surfaces/PAPI Surfaces/PAPI 34L.geojson",
              "style": {
                "geometry": "Polygon",
                "layerOpacity": 1.0,
                "symbolType": "fill",
                "qgisSymbolClass": "SimpleFill",
                "color": "#6b18f0",
                "fillColor": "#6b18f0",
                "opacity": 1.0,
                "fillOpacity": 0.102,
                "weight": 1.3,
                "fill": true,
                "zIndex": 801
              }
            }
          ]
        }
      ]
    }
  ]
};

// Registry: id -> { layer, url, loaded }
const _refRegistry = {};

function _ensureRefRegistered(groupName, layerName, styleDef, filePath){
  const id = _sanitizeId(groupName) + '__' + _sanitizeId(layerName);
  if(_refRegistry[id]) return id;
  _refRegistry[id] = { id, group: groupName, name: layerName, url: filePath || _refFilePath(groupName, layerName), style: styleDef || {}, layer: makeReferenceLayer(styleDef || {}), loaded: false };
  return id;
}

function _loadRefLayer(id){
  const rec = _refRegistry[id];
  if(!rec) return Promise.reject(new Error('Unknown reference layer id: ' + id));
  if(rec.loaded) return Promise.resolve(rec.layer);
  return fetch(rec.url)
    .then(r => {
      if(!r.ok) throw new Error(`Failed to load ${rec.url} (${r.status})`);
      return r.json();
    })
    .then(gj => {
      rec.layer.addData(gj);
      rec.loaded = true;
      return rec.layer;
    })
    .catch(err => {
      console.error('Reference layer load error:', rec.url, err);
      throw err;
    });
}

function _setRefLayerVisible(id, on){
  const rec = _refRegistry[id];
  if(!rec) return;
  if(on){
    _loadRefLayer(id).then(layer => {
      if(!map.hasLayer(layer)) layer.addTo(map);
    }).catch(_=>{});
  } else {
    try{ if(map.hasLayer(rec.layer)) map.removeLayer(rec.layer); }catch(_){ }
  }
}

// Custom reference layer tree control (supports nested QGIS groups with expand/collapse folders)
L.Control.ReferenceLayerTree = L.Control.extend({
  options: { position: 'topright' },
  onAdd: function(){
    const container = L.DomUtil.create('div', 'leaflet-control reference-layer-tree');
    container.innerHTML = `<div class="rlt-header" role="button" tabindex="0" aria-expanded="false">${_escapeHtml(REFERENCE_LAYER_TREE.title)} <span class="rlt-toggle">+</span></div><div class="rlt-body" style="display:none"></div>`;
    const header = container.querySelector('.rlt-header'), body = container.querySelector('.rlt-body'), toggleIcon = container.querySelector('.rlt-toggle');
    function setExpanded(exp){ body.style.display = exp ? '' : 'none'; header.setAttribute('aria-expanded', String(exp)); toggleIcon.textContent = exp ? '-' : '+'; }
    header.addEventListener('click', ()=> setExpanded(body.style.display==='none'));
    header.addEventListener('keydown', (e)=>{ if(e.key==='Enter' || e.key===' '){ e.preventDefault(); setExpanded(body.style.display==='none'); } });
    function addLayerItem(parentUl, layerDef, groupPath, ids, syncGroupState){
      const layerName = layerDef && layerDef.name; if(!layerName) return;
      const id = _ensureRefRegistered(groupPath.join(' / '), layerName, layerDef.style || {}, layerDef.file || null); ids.push(id);
      const liL = document.createElement('li'); liL.className = 'rlt-layer';
      const cb = document.createElement('input'); cb.type = 'checkbox'; cb.id = 'rlt_l_' + id; cb.dataset.refId = id;
      const lbl = document.createElement('label'); lbl.htmlFor = cb.id; lbl.textContent = layerName;
      cb.addEventListener('change', ()=>{ _setRefLayerVisible(id, cb.checked); syncGroupState(); });
      liL.appendChild(cb); liL.appendChild(lbl); parentUl.appendChild(liL);
    }
    function buildGroup(parentUl, group, groupPath, depth){
      const ids = [], liG = document.createElement('li'); liG.className = depth === 0 ? 'rlt-group' : 'rlt-subgroup';
      const folderPath = groupPath.concat(group.name), gId = 'rlt_g_' + _sanitizeId(folderPath.join('__'));
      const row = document.createElement('div'); row.className = depth === 0 ? 'rlt-folder-row rlt-folder-root' : 'rlt-folder-row rlt-folder-sub';
      const caret = document.createElement('button'); caret.type = 'button'; caret.className = 'rlt-caret'; caret.title = 'Expand / collapse ' + group.name; caret.setAttribute('aria-label', 'Expand / collapse ' + group.name);
      const gCb = document.createElement('input'); gCb.type = 'checkbox'; gCb.id = gId;
      const gLbl = document.createElement('label'); gLbl.htmlFor = gCb.id; gLbl.textContent = group.name; gLbl.className = depth === 0 ? 'rlt-group-label' : 'rlt-subgroup-label';
      const ulL = document.createElement('ul'); ulL.className = depth === 0 ? 'rlt-layers' : 'rlt-subgroup-layers';
      let folderExpanded = (depth === 0);
      function applyFolderState(){ ulL.style.display = folderExpanded ? '' : 'none'; caret.textContent = folderExpanded ? '▾' : '▸'; caret.setAttribute('aria-expanded', String(folderExpanded)); }
      function toggleFolder(e){ if(e){ e.preventDefault(); e.stopPropagation(); } folderExpanded = !folderExpanded; applyFolderState(); }
      caret.addEventListener('click', toggleFolder); gLbl.addEventListener('dblclick', toggleFolder);
      function syncGroupState(){ const checks = ids.map(id => !!(container.querySelector('#rlt_l_' + id)?.checked)); const allOn = checks.length > 0 && checks.every(Boolean); const anyOn = checks.some(Boolean); gCb.checked = allOn; gCb.indeterminate = (!allOn && anyOn); }
      (group.layers || []).forEach(layerDef => addLayerItem(ulL, layerDef, folderPath, ids, syncGroupState));
      (group.subgroups || []).forEach(subgroup => { const childInfo = buildGroup(ulL, subgroup, folderPath, depth + 1); childInfo.ids.forEach(id => ids.push(id)); });
      gCb.addEventListener('change', ()=>{ ids.forEach(id => { const cb = container.querySelector('#rlt_l_' + id); if(cb){ cb.checked = gCb.checked; _setRefLayerVisible(id, cb.checked); } }); syncGroupState(); });
      row.appendChild(caret); row.appendChild(gCb); row.appendChild(gLbl); liG.appendChild(row); liG.appendChild(ulL); parentUl.appendChild(liG);
      applyFolderState(); syncGroupState(); return { ids, syncGroupState };
    }
    const ul = document.createElement('ul'); ul.className = 'rlt-root';
    (REFERENCE_LAYER_TREE.groups || []).forEach(group => buildGroup(ul, group, [], 0)); body.appendChild(ul);
    L.DomEvent.disableClickPropagation(container); L.DomEvent.disableScrollPropagation(container); return container;
  }
});
map.addControl(new L.Control.ReferenceLayerTree());


// Minimal CSS for the reference layer tree (kept inline for portability)
(function(){
  const style = document.createElement('style');
  style.textContent = `
    .reference-layer-tree{
      background: rgba(255,255,255,0.95);
      border: 1px solid #d9d9d9;
      border-radius: 8px;
      padding: 6px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.12);
      font: 12px/1.3 system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif;
      max-width: 320px;
    }
    .reference-layer-tree .rlt-header{
      cursor: pointer;
      user-select: none;
      font-weight: 700;
      display:flex;
      justify-content: space-between;
      align-items:center;
      gap: 10px;
      padding: 4px 6px;
    }
    .reference-layer-tree ul{ list-style:none; margin: 4px 0 0 0; padding-left: 14px; }
    .reference-layer-tree li{ margin: 2px 0; }
    .reference-layer-tree label{ margin-left: 6px; }
    .reference-layer-tree .rlt-group-label{ font-weight: 600; } .reference-layer-tree .rlt-subgroup-label{ font-weight:600; color:#244b6b; } .reference-layer-tree .rlt-folder-row{ display:flex; align-items:center; gap:4px; white-space:nowrap; } .reference-layer-tree .rlt-caret{ width:18px; height:18px; line-height:16px; padding:0; border:0; background:transparent; cursor:pointer; font-weight:700; color:#244b6b; } .reference-layer-tree .rlt-caret:hover{ background:#eef7fc; border-radius:3px; } .reference-layer-tree .rlt-subgroup{ margin-top:3px; } .reference-layer-tree .rlt-subgroup-layers{ margin-top:2px; padding-left:18px; } .reference-layer-tree .rlt-body{ max-height:70vh; overflow-y:auto; padding-right:4px; }
  `;
  document.head.appendChild(style);
})();

(function(){
  const style = document.createElement('style');
  style.textContent = `
    .result-required{ color:#c62828 !important; font-weight:700 !important; }
    .result-not-required{ color:#2e7d32 !important; font-weight:700 !important; }
  `;
  document.head.appendChild(style);
})();

/* ---------- Intersections ---------- */
function getMaxHeight(props){
  if(!props) return undefined;
  const keys=['Max Allowable Height(M)','Max Allowable Height (M)','Max Allowable Height (AMSL)','Max Allowable Height(AMSL)','Max_Allowable_Height_AMSL','max_allowable_height_amsl','Max_Allowable_Height_M','max_allowable_height_m','MaxHeight','HeightLimit'];
  for(let k of keys){ if(props[k]!=null && props[k]!==''){ const n=Number(props[k]); if(!isNaN(n)) return n; } }
  return undefined;
}


// --- Vertical conversion constant (QND95 -> EGM96) ---
const GEOID_QND95_TO_EGM96 = 0.226;

// Grid tile property name is exactly: "Max ground level"
function getMaxGroundLevel(props){
  if(!props) return undefined;
  const v = props['Max ground level'];
  const n = Number(v);
  return (v!=null && v!=='' && !isNaN(n)) ? n : undefined;
}

// Grid tile / surface descriptive name. Primary expected field: "Surface Name".
function getSurfaceName(props){
  if(!props) return '';
  const keys = ['Surface Name','Surface_Name','surface_name','SurfaceName','surfaceName','Surface'];
  for(const k of keys){
    const v = props[k];
    if(v!=null && String(v).trim() !== '') return String(v).trim();
  }
  return '';
}

function computeRequestedAMSL(reqHeightM, groundLevel){
  const h = Number(reqHeightM);
  const g = Number(groundLevel);
  if(!isFinite(h) || !isFinite(g)) return NaN;
  return h + g + GEOID_QND95_TO_EGM96;
}

// Pick ground level: prefer user input; else use max from intersected tiles
function pickGroundLevel(userGroundLevel, intersects){
  // Treat blank/whitespace as not provided (Number('') becomes 0, so we must guard)
  const s = (userGroundLevel==null) ? '' : String(userGroundLevel).trim();
  if(s !== ''){
    const u = Number(s);
    if(isFinite(u)) return { value: u, source: 'User input' };
  }

  let maxGL = -Infinity;
  let fromName = '';
  (intersects||[]).forEach(m=>{
    const gl = m && m.maxGroundLevel;
    if(typeof gl === 'number' && isFinite(gl) && gl > maxGL){
      maxGL = gl;
      fromName = `${m.layerName} – ${m.name}`;
    }
  });

  if(maxGL !== -Infinity) return { value: maxGL, source: `Grid tile max ground level (${fromName})` };
  return { value: 0, source: 'Default 0 (no ground level found in intersected grid tiles)' };
}
function computeIntersectionsTurfGeom(tg){
  if(!tg) return [];
  const out=[]; const seen=new Set();
  for(let i=0;i<_searchLayers.length;i++){
    try{
      const {layer,layerName}= _searchLayers[i];
      if(!layer?.toGeoJSON) continue;

      const gj=layer.toGeoJSON();
      const tg2=(gj.type==='Feature')?gj.geometry:gj;

      let hit=false;
      if(tg.type==='Point' && /Polygon/.test(tg2.type)){
        hit = turf.booleanPointInPolygon(
          {type:'Feature',geometry:tg},
          {type:'Feature',geometry:tg2,properties:gj.properties||{}}
        );
      }else{
        hit = turf.booleanIntersects(
          {type:'Feature',geometry:tg},
          {type:'Feature',geometry:tg2,properties:gj.properties||{}}
        );
      }

      if(hit){
        const props=gj.properties||{};
        const nm=props.Name || props.name || '(unnamed)';
        const surfaceName = getSurfaceName(props);
        const seenKey = nm + '|' + surfaceName;
        if(seen.has(seenKey)) continue;
        seen.add(seenKey);
        out.push({
          layerName,
          name: nm,
          surfaceName,
          maxHeight: getMaxHeight(props),
          maxGroundLevel: getMaxGroundLevel(props)
        });
      }
    }catch(_){}
  }
  return out;
}

function colorForHeight(reqHeightAMSL, intersects){
  for(let m of intersects){ if(typeof m.maxHeight==='number' && reqHeightAMSL >= m.maxHeight) return 'red'; }
  return 'green';
}

function leafletLayerToTurfGeom(layer){
  try{
    if(layer instanceof L.Polygon || layer instanceof L.Polyline) return layer.toGeoJSON().geometry;
    if(layer instanceof L.Circle){
      const ll=layer.getLatLng(), r=layer.getRadius();
      return turf.circle([ll.lng,ll.lat], r, {steps:64, units:'meters'}).geometry;
    }
    if(layer instanceof L.Marker || layer instanceof L.CircleMarker){
      const ll=layer.getLatLng(); return turf.point([ll.lng,ll.lat]).geometry;
    }
  }catch(_){}
  return null;
}

/* ---------- Report (QND95 only; includes Company; radius for Circle; Circle center + hex vertices as compressed JSON array) ---------- */
function annotatePopup(_unusedHeader, reqHeightM, reqHeightAMSL, groundLevelUsed, groundLevelSource, intersects, color){
  const htmlHead = '<div class="popup-header">Assessment Report</div>';
  const company = (document.getElementById('companyName')||{}).value?.trim() || '';
  const project = (document.getElementById('projectName')||{}).value?.trim() || '';

  // Structure type
  let structureType = '';
  const sel = document.getElementById('structureTypeSelect');
  const other = document.getElementById('structureTypeOther');
  if (sel) { structureType = (sel.value==='OTHER' && other) ? other.value.trim() : sel.value; }

  const geomType  = (document.getElementById('geomType')||{}).value || '';
  const coordsRaw = (document.getElementById('coordInput')||{}).value?.trim() || '';
  const radiusVal = (document.getElementById('radiusInput')||{}).value?.trim() || '';

  const head=[];
  if (company)      head.push('<b>Company/Organization:</b> ' + _escapeHtml(company));
  if (project)      head.push('<b>Project:</b> ' + _escapeHtml(project));
  if (structureType)head.push('<b>Type of Structure:</b> ' + _escapeHtml(structureType));
  head.push('<b>Proposed Structure Ht-AGL(m):</b> ' + _escapeHtml(String(reqHeightM)) + ' m');
  head.push('<b>Proposed Structure Ht-AMSL(m):</b> ' + _escapeHtml(String(round3(reqHeightAMSL))) + ' m');
  if (geomType === 'circle' && radiusVal) head.push('<b>Requested Radius:</b> ' + _escapeHtml(radiusVal) + ' m');
  if (coordsRaw) head.push('<b>Input Coordinates (' + _escapeHtml(getCoordinateFormatLabel()) + '):</b><br><pre>' + _escapeHtml(coordsRaw) + '</pre>');

  if (geomType === 'circle' && coordsRaw) {
    const firstLine = (coordsRaw.split('\n').map(s=>s.trim()).filter(Boolean)[0]) || '';
    const parts = firstLine.split(/\s+/);
    if (parts.length>=2) {
      const cx = Number(parts[0]), cy = Number(parts[1]);
      if (isFinite(cx)&&isFinite(cy)) {
        const r = Number(radiusVal||'0');
        if (isFinite(r) && r>0) {
          const R = r/Math.cos(Math.PI/6), az = 338.18*Math.PI/180, theta0=(Math.PI/2)-az;
          const hex=[];
          for(let k=0;k<6;k++){
            const a=theta0+(Math.PI/3)*k;
            const ex=cx+R*Math.cos(a), ny=cy+R*Math.sin(a);
            hex.push([Number(ex.toFixed(3)), Number(ny.toFixed(3))]);
          }
        }
      }
    }
  }

  const has = intersects && intersects.length > 0;
  const items = has ? '<ul style="margin:4px 0 0 16px">' + intersects.map(m=>{
    let row = '<li><b>'+_escapeHtml(m.layerName)+'</b> - '+_escapeHtml(m.name);
    if (typeof m.maxHeight==='number') row += ' (Max '+m.maxHeight+' m)';
    if (m.surfaceName) row += '<br><span style="margin-left:12px"><b>Surface Name:</b> '+_escapeHtml(m.surfaceName)+'</span>';
    return row+'</li>';
  }).join('')+'</ul>' : 'None';

  const result = (color==='red')
    ? '<span style="color:red;font-weight:700">Obstacle Analysis is required</span>'
    : '<span style="color:green;font-weight:700">Obstacle Analysis not required</span>';

  return htmlHead + '<hr>' + head.join('<br>') + '<br><b>Located within:</b> ' + items + '<br><b>Results:</b> ' + result;
}


/* ---------- Print control ---------- */
L.control.browserPrint({
  title:'Print map',
  position:'topleft',
  printModes:[
    L.BrowserPrint.Mode.Portrait('Portrait','A4'),
  ],
  closePopupsOnPrint:true
}).addTo(map);

// USER_GUIDE_POPUP_START
// Place this block immediately after the L.control.browserPrint(...).addTo(map); block.
(function(){
  const USER_GUIDE_HTML = "\n<div class=\"ug-doc\">\n  <header class=\"ug-header\">\n    <h1>Self-assessment Portal for Proposed Structures</h1>\n    <p class=\"ug-subtitle\">Comprehensive User Guide</p>\n  </header>\n\n  <section>\n    <h2>1. Purpose of the Application</h2>\n    <p>\n      The Self-assessment Portal supports preliminary assessment of proposed structures by plotting a point,\n      polygon, or circular/crane area and comparing the proposed structure height against the applicable grid tile\n      allowable height. The result indicates whether an obstacle analysis is required and, where applicable,\n      generates a CSV output for onward processing.\n    </p>\n  </section>\n\n  <section>\n    <h2>2. Accepted Coordinate Formats</h2>\n    <p>The application supports both national grid and WGS84 coordinate inputs.</p>\n    <h3>2.1 QND95 / Qatar National Grid</h3>\n    <p>Use one coordinate pair per line in the following order:</p>\n    <pre><code>Easting Northing\n200000 300000\n200100 300020\n200060 300040</code></pre>\n\n    <h3>2.2 WGS84</h3>\n    <p>When WGS84 is selected, choose the correct WGS84 sub-format:</p>\n    <ul>\n      <li><strong>AIP compact DMS</strong> \u2014 example: <code>251637.1234N 0513145.1234E</code></li>\n      <li><strong>Google Earth DMS / decimal</strong> \u2014 example: <code>25 16 37.1234 N, 51 31 45.1234 E</code></li>\n      <li><strong>Decimal Degrees</strong> \u2014 example: <code>25.276987 51.520008</code> or <code>51.520008 25.276987</code></li>\n    </ul>\n    <p>WGS84 inputs are converted internally to QND95 before the Qatar bounding and assessment checks are applied.</p>\n  </section>\n\n  <section>\n    <h2>3. Geometry Types</h2>\n    <h3>3.1 Point</h3>\n    <p>Select <strong>Point</strong> for a single-location structure such as a communication tower or antenna position. Only one coordinate line is allowed.</p>\n    <h3>3.2 Polygon / Work Area</h3>\n    <p>Select <strong>Polygon</strong> for an area. Provide three or more coordinate lines. The coordinates should be logically ordered; clockwise order is recommended.</p>\n    <h3>3.3 Circle / Crane Area</h3>\n    <p>Select <strong>Circle</strong> for a centre point with radius in metres. The system generates a hexagon circumscribing the circle and oriented along 338 degrees.</p>\n  </section>\n\n  <section>\n    <h2>4. Required Project Details</h2>\n    <ul>\n      <li><strong>Company / Organization</strong></li>\n      <li><strong>Project</strong></li>\n      <li><strong>Type of Structure</strong></li>\n      <li><strong>Height AGL</strong> \u2014 proposed structure height above ground level, in metres</li>\n      <li><strong>Ground Level</strong> \u2014 optional; if left blank, the applicable grid tile ground level is used where available</li>\n    </ul>\n  </section>\n\n  <section>\n    <h2>5. Assessment Workflow</h2>\n    <ol>\n      <li>Select <strong>Coordinates Format</strong>: QND95 or WGS84.</li>\n      <li>If WGS84 is selected, choose AIP compact DMS, Google Earth DMS / decimal, or Decimal Degrees.</li>\n      <li>Select the required geometry type: Point, Polygon, or Circle.</li>\n      <li>Enter coordinates in the coordinate input box.</li>\n      <li>For Circle geometry, enter the radius in metres.</li>\n      <li>Enter project metadata and proposed structure height.</li>\n      <li>Click <strong>Assess</strong>.</li>\n      <li>Review the plotted geometry, report pop-up, grid tile, surface name, allowable height, and result.</li>\n    </ol>\n  </section>\n\n  <section>\n    <h2>6. Validation and Spatial Rules</h2>\n    <ul>\n      <li><strong>QND95 bounding rule:</strong> Encoded or converted QND95 coordinates must fall within the Qatar Peninsula bounding limits.</li>\n      <li><strong>Point rule:</strong> Point geometry accepts only one coordinate pair.</li>\n      <li><strong>Polygon rule:</strong> Polygon coordinates must form a valid polygon. Self-intersecting polygons are rejected.</li>\n      <li><strong>Polygon ordering:</strong> Clockwise ordering is recommended.</li>\n      <li><strong>Circle rule:</strong> One centre coordinate and a positive radius are required; the system generates the associated circumscribing hexagon.</li>\n    </ul>\n  </section>\n\n  <section>\n    <h2>7. Assessment Report</h2>\n    <p>The report contains:</p>\n    <ul>\n      <li>Project metadata and structure type</li>\n      <li>Proposed height AGL and calculated height AMSL</li>\n      <li>Selected input coordinate format and entered coordinates</li>\n      <li>Located grid tile or tiles</li>\n      <li>Maximum allowable height for the intersected tile or tiles</li>\n      <li>Surface Name, where available from the grid tile dataset</li>\n      <li>Result: obstacle analysis required or obstacle analysis not required</li>\n    </ul>\n  </section>\n\n  <section>\n    <h2>8. CSV Generation</h2>\n    <p>\n      The system automatically generates CSV output after point, polygon, or circle/hexagon geometry is plotted with the project details.\n      For Point and Polygon, the CSV represents the assessed geometry. For Circle, the CSV represents the generated hexagon.\n    </p>\n    <p>\n      If the proposed structure height exceeds the allowable height of the corresponding grid tile or tiles, the result will indicate that obstacle analysis is required.\n      The generated CSV may be used for onward assessment or sharing with the next intended user.\n    </p>\n  </section>\n\n  <section>\n    <h2>9. Troubleshooting</h2>\n    <table>\n      <thead><tr><th>Message / Situation</th><th>Meaning</th><th>Recommended Action</th></tr></thead>\n      <tbody>\n        <tr><td>Coordinate out of bounds</td><td>The QND95 coordinate, or WGS84 coordinate converted to QND95, is outside the defined Qatar bounding limits.</td><td>Check coordinate format, order, and values.</td></tr>\n        <tr><td>Point requires exactly one coordinate line</td><td>More than one coordinate pair was entered for Point geometry.</td><td>Keep only one pair or switch to Polygon.</td></tr>\n        <tr><td>Polygon is invalid / self-intersects</td><td>The polygon vertices do not form a valid polygon.</td><td>Reorder vertices logically, preferably clockwise.</td></tr>\n        <tr><td>Invalid centre or radius</td><td>The circle centre coordinate or radius is missing or invalid.</td><td>Enter one valid centre coordinate and a positive radius.</td></tr>\n      </tbody>\n    </table>\n  </section>\n\n  <section>\n    <h2>10. Recommended Good Practice</h2>\n    <ul>\n      <li>Confirm the coordinate format before clicking <strong>Assess</strong>.</li>\n      <li>For WGS84 decimal degrees, verify coordinate order if copied from another system.</li>\n      <li>For polygons, confirm that the vertex order does not create crossing segments.</li>\n      <li>Review the report and generated CSV before sharing onward.</li>\n    </ul>\n  </section>\n</div>\n";

  function ensureUserGuideModal(){
    let modal = document.getElementById('userGuideModal');
    if(modal) return modal;

    const style = document.createElement('style');
    style.id = 'userGuideModalStyle';
    style.textContent = `
      .user-guide-control a{width:30px;height:30px;line-height:30px;text-align:center;text-decoration:none;display:block;background:#fff;color:#0f3d5e;font-size:17px;font-weight:700;}
      .user-guide-control a:hover{background:#eef7fc;color:#08324d;}
      .ug-modal{position:fixed;inset:0;z-index:1000000;display:none;background:rgba(15,23,42,.45);}
      .ug-modal.ug-open{display:block;}
      .ug-dialog{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(980px,92vw);max-height:88vh;background:#fff;border-radius:12px;box-shadow:0 14px 38px rgba(0,0,0,.28);overflow:hidden;border:1px solid #d8e2ee;}
      .ug-titlebar{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 16px;background:#0f3d5e;color:#fff;}
      .ug-titlebar h2{margin:0;font-size:16px;color:#fff;border:0;padding:0;}
      .ug-close{border:0;border-radius:6px;background:#fff;color:#0f3d5e;font-size:20px;line-height:1;padding:4px 9px;cursor:pointer;font-weight:700;}
      .ug-close:hover{background:#eef7fc;}
      .ug-body{max-height:calc(88vh - 52px);overflow:auto;padding:20px 24px;font:13px/1.45 Arial,Helvetica,sans-serif;color:#1f2937;}
      .ug-body .ug-header h1{margin:0;font-size:22px;color:#0f3d5e;}
      .ug-body .ug-subtitle{margin:4px 0 14px;color:#5b6b7d;font-weight:600;}
      .ug-body h2{margin-top:22px;color:#0f3d5e;border-bottom:1px solid #e5edf5;padding-bottom:5px;font-size:18px;}
      .ug-body h3{color:#244b6b;font-size:15px;}
      .ug-body code,.ug-body pre{background:#f1f5f9;border:1px solid #dbe7f3;border-radius:6px;}
      .ug-body code{padding:1px 4px;}
      .ug-body pre{padding:10px 12px;overflow:auto;}
      .ug-body table{width:100%;border-collapse:collapse;margin-top:8px;}
      .ug-body th,.ug-body td{border:1px solid #dbe7f3;padding:8px;vertical-align:top;}
      .ug-body th{background:#eef6fc;color:#0f3d5e;}
      @media print{.ug-modal,.user-guide-control{display:none!important;}}
    `;
    document.head.appendChild(style);

    modal = document.createElement('div');
    modal.id = 'userGuideModal';
    modal.className = 'ug-modal';
    modal.setAttribute('role','dialog');
    modal.setAttribute('aria-modal','true');
    modal.setAttribute('aria-labelledby','userGuideModalTitle');
    modal.innerHTML = '<div class="ug-dialog">' +
      '<div class="ug-titlebar"><h2 id="userGuideModalTitle">Self-assessment Portal User Guide</h2><button type="button" class="ug-close" title="Close user guide" aria-label="Close user guide">&times;</button></div>' +
      '<div class="ug-body">' + USER_GUIDE_HTML + '</div>' +
      '</div>';
    document.body.appendChild(modal);

    modal.querySelector('.ug-close').addEventListener('click', function(){ modal.classList.remove('ug-open'); });
    modal.addEventListener('click', function(e){ if(e.target === modal) modal.classList.remove('ug-open'); });
    document.addEventListener('keydown', function(e){ if(e.key === 'Escape') modal.classList.remove('ug-open'); });
    return modal;
  }

  window.openSelfAssessmentUserGuide = function(){
    const modal = ensureUserGuideModal();
    modal.classList.add('ug-open');
  };

  L.Control.UserGuideKey = L.Control.extend({
    options: { position: 'topleft' },
    onAdd: function(){
      const container = L.DomUtil.create('div', 'leaflet-bar leaflet-control user-guide-control');
      const link = L.DomUtil.create('a', '', container);
      link.href = '#';
      link.innerHTML = '&#128273;';
      link.title = 'Open User Guide';
      link.setAttribute('aria-label', 'Open User Guide');
      L.DomEvent.disableClickPropagation(container);
      L.DomEvent.disableScrollPropagation(container);
      L.DomEvent.on(link, 'click', function(e){
        L.DomEvent.preventDefault(e);
        window.openSelfAssessmentUserGuide();
      });
      return container;
    }
  });

  map.addControl(new L.Control.UserGuideKey());
})();
// USER_GUIDE_POPUP_END


/* --- Print stability: map on top, report at bottom (centered) --- */
(function(){
  function activeBaseName(){ return map.hasLayer(esri) ? 'esri' : 'osm'; }

  function makeBaseFor(baseName, onto){
    if(baseName==='esri'){
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        Object.assign({}, esri.options, { minZoom: 0, maxZoom: 19 })
      ).addTo(onto);
    } else {
      L.tileLayer(
        'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
        Object.assign({}, osm.options, { minZoom: 0, maxZoom: 19 })
      ).addTo(onto);
    }
  }

  // === Proven vector cloning (preserves red/green from Leaflet layer.options) ===
  function cloneVectorsToPrintMap(pm){
    // Clone outputs + imported layers (they already carry per-feature color props)
    [outputsGJ, importedGJ].forEach(g=>{
      try{
        if(!g || !g.toGeoJSON) return;
        const gj = g.toGeoJSON();
        L.geoJSON(gj, {
          style: f => {
            const c = f?.properties?.color || '#0080ff';
            return { color: c, fillColor: c, weight: 2 };
          },
          pointToLayer: (f, latlng) => {
            const c = f?.properties?.color || '#0080ff';
            return L.circleMarker(latlng, { radius: 6, weight: 2, color: c, fillColor: c });
          }
        }).addTo(pm);
      }catch(_){ }
    });

    // Clone plotted features from markers with their ACTUAL styles (red/green)
    function pickStyle(opts){
      opts = opts || {};
      const out = {
        color: opts.color,
        fillColor: opts.fillColor,
        weight: opts.weight,
        opacity: opts.opacity,
        fillOpacity: opts.fillOpacity,
        dashArray: opts.dashArray,
        lineCap: opts.lineCap,
        lineJoin: opts.lineJoin
      };
      // Leaflet may store the stroke color under 'color'; if missing, fall back to blue
      if(!out.color) out.color = '#0080ff';
      if(!out.fillColor) out.fillColor = out.color;
      if(out.weight == null) out.weight = 2;
      return out;
    }

    try{
      markers.eachLayer(layer=>{
        try{
          if(layer instanceof L.CircleMarker){
            const ll = layer.getLatLng();
            const style = pickStyle(layer.options);
            const radius = layer.getRadius ? layer.getRadius() : (layer.options && layer.options.radius) || 6;
            L.circleMarker(ll, Object.assign({}, style, { radius })).addTo(pm);
            return;
          }
          if(layer instanceof L.Circle){
            const ll = layer.getLatLng();
            const r = layer.getRadius();
            const style = pickStyle(layer.options);
            L.circle(ll, Object.assign({}, style, { radius: r })).addTo(pm);
            return;
          }
          if(layer instanceof L.Polygon){
            const latlngs = layer.getLatLngs();
            const style = pickStyle(layer.options);
            L.polygon(latlngs, style).addTo(pm);
            return;
          }
          if(layer instanceof L.Polyline){
            const latlngs = layer.getLatLngs();
            const style = pickStyle(layer.options);
            L.polyline(latlngs, style).addTo(pm);
            return;
          }
          if(layer instanceof L.Marker){
            const ll = layer.getLatLng();
            L.marker(ll).addTo(pm);
            return;
          }
          // Fallback: clone via GeoJSON.
          // L.GeoJSON / FeatureGroup layers, especially PIN assessment parcels,
          // need explicit style cloning; otherwise Leaflet prints them in default blue.
          if(layer && layer.toGeoJSON){
            const gj = layer.toGeoJSON();
            const savedStyle = layer._printStyle || layer.options || {};
            L.geoJSON(gj, {
              style: function(f){
                const c = savedStyle.color || f?.properties?.color || '#0080ff';
                return {
                  color: c,
                  fillColor: savedStyle.fillColor || f?.properties?.fillColor || c,
                  weight: savedStyle.weight || 2,
                  opacity: savedStyle.opacity == null ? 1 : savedStyle.opacity,
                  fillOpacity: savedStyle.fillOpacity == null ? 0.25 : savedStyle.fillOpacity,
                  dashArray: savedStyle.dashArray
                };
              },
              pointToLayer: function(f, latlng){
                const c = savedStyle.color || f?.properties?.color || '#0080ff';
                return L.circleMarker(latlng, {
                  radius: savedStyle.radius || 6,
                  weight: savedStyle.weight || 2,
                  color: c,
                  fillColor: savedStyle.fillColor || f?.properties?.fillColor || c,
                  fillOpacity: savedStyle.fillOpacity == null ? 0.25 : savedStyle.fillOpacity
                });
              }
            }).addTo(pm);
          }
        }catch(_){ }
      });
    }catch(_){ }
  }

  // Return true if the print DOM was injected successfully
  function injectHeaderAndReport(pm){
    try{
      const doc = pm.getContainer().ownerDocument;
      const mapContainer = pm.getContainer();
      const parent = mapContainer && mapContainer.parentNode;
      if(!parent) return false;

      // Avoid duplicating wrapper if print plugin calls start multiple times
      try{
        const old = parent.querySelector('.print-page');
        if(old) old.remove();
      }catch(_){}

      // Page wrapper: Header -> Map -> Report (separate DIVs, no overlay)
      const page = doc.createElement('div');
      page.className = 'print-page';
      parent.insertBefore(page, mapContainer);

      // Header
      const header = doc.createElement('div');
      header.className = 'print-header';
      header.innerHTML = `
        <div class="brand">
          <img class="brand-logo" src="${LOGO_URL}" alt="Logo">
          <div class="brand-title">${MAP_TITLE}</div>
        </div>
      `;
      page.appendChild(header);

      // Map wrap (reduced by ~20% relative to prior 55% -> 44%)
      const mapWrap = doc.createElement('div');
      mapWrap.className = 'print-map-wrap';
      page.appendChild(mapWrap);
      mapWrap.appendChild(mapContainer);

      // Report wrap
      const reportWrap = doc.createElement('div');
      reportWrap.className = 'print-report-wrap';
      const baseHtml = (window._activeLayer && window._activeLayer._printMeta && window._activeLayer._printMeta.baseHtml)
        ? window._activeLayer._printMeta.baseHtml
        : '<b>Proposed Structure Assessment Report</b><br>No report selected.';
      reportWrap.innerHTML = baseHtml;
      page.appendChild(reportWrap);

      const style = doc.createElement('style');
      style.textContent = `
        @media print {
          @page { size: A4; margin: 10mm; }
          html, body { height: 100%; background:#fff !important; }
        }
        .print-page{
          min-height: 100vh;
          display: flex;
          flex-direction: column;
          gap: 10px;
          box-sizing: border-box;
        }
        .print-header{
          flex: 0 0 auto;
          width: 100%;
          box-sizing: border-box;
          background: rgba(255,255,255,0.95);
          border: 1px solid #d9d9d9;
          border-radius: 8px;
          box-shadow: 0 2px 8px rgba(0,0,0,0.12);
          padding: 10px 12px;
          font: 12px/1.35 system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif;
          text-align: center;
        }
        .brand{ display:flex; align-items:center; justify-content:center; gap:10px; }
        .brand-logo{ height: 28px; width: auto; }
        .brand-title{ font-weight:700; font-size:16px; }

        /* Map area reduced to give the report more space */
        .print-map-wrap{ flex: 0 0 44%; min-height: 0; border-radius: 8px; overflow: hidden; }
        .print-map-wrap .leaflet-container{ height: 100% !important; width: 100% !important; }

        /* Report fills remaining space */
        .print-report-wrap{
          flex: 1 1 auto;
          min-height: 0;
          overflow: auto;
          width: 100%;
          box-sizing: border-box;
          background: rgba(255,255,255,0.95);
          border: 1px solid #d9d9d9;
          border-radius: 8px;
          box-shadow: 0 2px 8px rgba(0,0,0,0.12);
          padding: 10px 12px;
          font: 12px/1.35 system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif;
        }
        .print-report-wrap .popup-header, .print-report-wrap h1, .print-report-wrap h2, .print-report-wrap h3{ text-align: center; }

        /* Hide interactive Leaflet UI in print */
        .leaflet-control-container{ display:none !important; }

        /* Ensure long reports are not clipped in print preview/PDF */
        @media print {
          .print-report-wrap{ overflow: visible !important; font-size: 11px; line-height: 1.25; }
          .print-map-wrap{ flex: 0 0 44% !important; }
        }
      `;
      doc.head.appendChild(style);

      setTimeout(()=>{ try{ pm.invalidateSize(); }catch(_){} }, 80);
      return true;
    }catch(_){
      return false;
    }
  }

  function waitForTilesToLoad(pm, timeout=1800){
    return new Promise(resolve=>{
      let done=false;
      const t=setTimeout(()=>{ if(!done){ done=true; resolve(); } }, timeout);
      let pending=0;
      const check=()=>{
        if(done) return;
        if(pending<=0){ done=true; clearTimeout(t); resolve(); }
      };
      pm.eachLayer(l=>{
        if(l instanceof L.TileLayer){
          pending += (l._loading || 0);
          l.on('load', ()=>{ pending = 0; check(); });
        }
      });
      check();
    });
  }

  map.on('browser-print-start', async function(e){
    try{
      const pm = e.printMap;
      const base = activeBaseName();

      // Remove ANY layers auto-added by the plugin (tiles and vectors)
      pm.eachLayer(l=>{ try{ pm.removeLayer(l); }catch(_){} });

      makeBaseFor(base, pm);
      cloneVectorsToPrintMap(pm);

      // Inject header+report; retry briefly if container not attached yet
      let ok = injectHeaderAndReport(pm);
      if(!ok){
        let tries = 0;
        const timer = setInterval(()=>{
          tries++;
          if(injectHeaderAndReport(pm) || tries>=12) clearInterval(timer);
        }, 80);
      }

      // Wait for basemap to load for stable rendering
      await waitForTilesToLoad(pm, 1800);

      // Lock zoom to 18 and keep center on the active geometry
      try{
        await new Promise(r => setTimeout(r, 160));
        try{ pm.invalidateSize(); }catch(_){}

        let center = null;
        try{
          const al = window._activeLayer;
          if(al){
            if(al.getBounds) center = al.getBounds().getCenter();
            else if(al.getLatLng) center = al.getLatLng();
          }
        }catch(_){}
        if(!center){
          try{
            if(markers && markers.getBounds){
              const b = markers.getBounds();
              if(b && b.isValid && b.isValid()) center = b.getCenter();
            }
          }catch(_){}
        }
        if(center) pm.setView(center, 18, { animate: false });
        else pm.setZoom(18);
      }catch(_){}

    }catch(_){ }
  });
})();
/* ---------- Output group for drawn features ---------- */
const markers = L.featureGroup().addTo(map);
markers.on('popupopen', function(ev){
  try{
    const layer = ev.popup?._source; if(!layer) return;
    window._activeLayer = layer;
    const html = ev.popup.getContent();
    layer._printMeta = layer._printMeta || {};
    layer._printMeta.baseHtml = (typeof html==='string') ? html : (html?.innerHTML)||'';
    layer._printMeta.reqHeightM = Number((document.getElementById('reqHeight')||{}).value || 0);
    try { layer._printMeta.reqHeightAMSL = Number(layer._heightMeta && layer._heightMeta.reqHeightAMSL); } catch(_) { layer._printMeta.reqHeightAMSL = NaN; }
  }catch(_){}
});

/* ---------- Input Panel (expanded by default; - / + toggle) ---------- */
var inputPanel = L.control({ position: "bottomright" });
inputPanel.onAdd = function(){
  const div=L.DomUtil.create('div','coords-input'); // expanded initially
  div.id='input-panel';
  div.innerHTML =
    '<div class="panel-header" id="panelHeader">' +
      '<span class="panel-title">Parameters Input</span>' +
      '<button id="panelToggle" class="panel-toggle" type="button" aria-expanded="true" aria-controls="panelBody">-</button>' +
    '</div>' +
    '<div class="panel-body" id="panelBody"></div>';

  const body=div.querySelector('#panelBody');
  const h=[];

  /* PIN_ASSESSMENT_DISABLED_ACTIVE_UI
     Current management decision: PIN assessment is not enabled.
     Active workflow is Draw Area / Manual Coordinates only.
     To restore PIN assessment later, uncomment the original Assessment Option
     and PIN input h.push blocks below, and remove/hide this manual-only h.push.
  */
  h.push(
    '<label><b>Coordinates Format:</b></label><br>' +
    '<label><input type="radio" name="coordFormat" value="qnd95" checked> QND95 / Qatar National Grid (E N)</label><br>' +
    '<label><input type="radio" name="coordFormat" value="wgs84"> WGS84</label><br>' +
    '<div id="wgs84FormatSection" style="display:none; margin:6px 0 0 18px;">' +
      '<label for="wgs84Format">WGS84 input format:</label><br>' +
      '<select id="wgs84Format">' +
        '<option value="aip" selected>AIP compact DMS e.g. 251637.1234N 0513145.1234E</option>' +
        '<option value="google">Google Earth DMS / decimal e.g. 25 16 37.1234 N, 51 31 45.1234 E</option>' +
        '<option value="decimal">Decimal Degrees e.g. 25.276987 51.520008</option>' +
      '</select>' +
    '</div><br>'
  );

  /* PIN_ASSESSMENT_DISABLED_ORIGINAL_UI_START
//   h.push(
//     '<label><b>Assessment Option:</b></label><br>' +
//     '<select id="geomOption">' +
//       '<option value="pin" selected>PIN assessment</option>' +
//       '<option value="draw">Draw Area / Manual Coordinates</option>' +
//     '</select><br><br>'
//   );
// 
//   h.push(
//     '<div id="pinSection">' +
//       '<label><b>Parcel ID No / PIN:</b></label><br>' +
//       '<input id="pinInput" type="text" placeholder="Enter PIN"><br><br>' +
//     '</div>'
//   );
  PIN_ASSESSMENT_DISABLED_ORIGINAL_UI_END */

  h.push(
    '<div id="drawSection">' +
      '<b>Enter Coordinates</b><br><br>' +
      '<label>Geometry Type:</label>' +
      '<select id="geomType">' +
        '<option value="polygon" selected>Polygon (Work area)</option>' +
        '<option value="circle">Circle (Crane area)</option>' +
        '<option value="point">Point (Com Tower/Antenna position)</option>' +
      '</select><br>' +
      '<small>Each line is one coordinate pair. Format follows the selected Coordinates Format above.</small><br>' +
      '<textarea id="coordInput" rows="5" placeholder="QND95 example:&#10;200000 300000&#10;200100 300020&#10;200060 300040"></textarea>' +
      '<div id="circleInputs" style="display:none; margin-top:4px;">Radius (m):<br><input id="radiusInput" type="number" min="0" step="0.001" placeholder="e.g. 150" /></div>' +
    '</div>'
  );

  h.push('<div style="margin-top:6px;"><b>Metadata</b></div>');
  h.push('Company/Organization: <br><input id="companyName" type="text" placeholder="e.g. Company / Org" />');
  h.push('Project:<br><input id="projectName" type="text" placeholder="e.g. Project name/Location" />');

  h.push('<label for="structureTypeSelect">Type of Structure: <i>(Use OTHER if not in the list)</i></label>');
  h.push('<select id="structureTypeSelect">\
<option value="ANTENNA">ANTENNA</option>\
<option value="BUILDING" selected>BUILDING</option>\
<option value="COOLING_TOWER">COOLING_TOWER</option>\
<option value="CRANE">CRANE</option>\
<option value="DOME">DOME</option>\
<option value="ELECTRICAL_EXIT_LIGHT">ELECTRICAL_EXIT_LIGHT</option>\
<option value="ELECTRICAL_SYSTEM">ELECTRICAL_SYSTEM</option>\
<option value="ELEVATOR">ELEVATOR</option>\
<option value="FENCE">FENCE</option>\
<option value="FUEL_SYSTEM">FUEL_SYSTEM</option>\
<option value="HEAT_COOL_SYSTEM">HEAT_COOL_SYSTEM</option>\
<option value="INDUSTRIAL_SYSTEM">INDUSTRIAL_SYSTEM</option>\
<option value="NATURAL_GAS_SYSTEM">NATURAL_GAS_SYSTEM</option>\
<option value="NAVAID">NAVAID</option>\
<option value="POLE">POLE</option>\
<option value="POWER_PLANT">POWER_PLANT</option>\
<option value="REFINERY">REFINERY</option>\
<option value="RIG">RIG</option>\
<option value="SIGN">SIGN</option>\
<option value="SPIRE">SPIRE</option>\
<option value="STACK">STACK</option>\
<option value="STADIUM">STADIUM</option>\
<option value="TANK">TANK</option>\
<option value="TETHERED_BALLOON">TETHERED_BALLOON</option>\
<option value="TOWER">TOWER</option>\
<option value="TRANSMISSION_LINE">TRANSMISSION_LINE</option>\
<option value="WATER_TOWER">WATER_TOWER</option>\
<option value="WINDMILL">WINDMILL</option>\
<option value="WINDMILL_FARMS">WINDMILL_FARMS</option>\
<option value="OTHER">OTHER</option></select>');
  h.push('<input id="structureTypeOther" type="text" placeholder="Enter other type" style="display:none; margin-top:4px;" />');

  h.push('<div style="display:flex; gap:10px; align-items:flex-end;">' +
           '<div style="flex:1;">Height-AGL(m):<br><input id="reqHeight" type="number" step="0.01" placeholder="e.g. 45" /></div>' +
           '<div style="flex:1;">Ground Level(m):<br><input id="groundLevel" type="number" step="0.01" placeholder="when available" /></div>' +
         '</div>');
  h.push('<div id="statusBanner" style="margin-top:6px;"></div>');

  h.push('<button id="plotBtn" class="param-btn" onclick="plotGeometry()">Assess</button> ');
  h.push('<button id="resetBtn" class="param-btn" onclick="resetInputs()">Reset</button> ');
  h.push('<button id="reloadBtn" class="param-btn" onclick="reloadPage()">Reload</button>');

  body.innerHTML=h.join('');

  // Live validation for coordinate textarea. Supports QND95 and WGS84 formats.
  const coordEl = div.querySelector('#coordInput');
  if (coordEl) {
    const liveCheck = () => validateCurrentCoordinateInput({ silent: true });
    coordEl.addEventListener('input', _debounce(liveCheck, 200));
    coordEl.addEventListener('blur', liveCheck);
  }

  L.DomEvent.disableClickPropagation(div);
  L.DomEvent.disableScrollPropagation(div);

  setTimeout(function(){
    /* Coordinates format UI logic: QND95 or WGS84, with AIP / Google Earth / Decimal Degrees sub-format. */
    const coordFormatRadios = div.querySelectorAll('input[name="coordFormat"]');
    const wgs84FormatSection = div.querySelector('#wgs84FormatSection');
    const wgs84FormatSelect = div.querySelector('#wgs84Format');
    const coordInputBox = div.querySelector('#coordInput');

    function getSelectedCoordFormatLocal(){
      const checked = div.querySelector('input[name="coordFormat"]:checked');
      return checked ? checked.value : 'qnd95';
    }

    function updateCoordFormatUI(){
      const fmt = getSelectedCoordFormatLocal();
      if(wgs84FormatSection) wgs84FormatSection.style.display = (fmt === 'wgs84') ? 'block' : 'none';
      if(coordInputBox){
        if(fmt === 'qnd95'){
          coordInputBox.placeholder = 'QND95 example:\n200000 300000\n200100 300020\n200060 300040';
          coordInputBox.title = 'QND95 format: Easting Northing, one pair per line';
        } else {
          const sub = wgs84FormatSelect ? wgs84FormatSelect.value : 'aip';
          if(sub === 'aip'){
            coordInputBox.placeholder = '251637.1234N 0513145.1234E';
            coordInputBox.title = 'AIP compact DMS: DDMMSS.ssssN DDDMMSS.ssssE, one pair per line';
          } else if(sub === 'google'){
            coordInputBox.placeholder = '25 16 37.1234 N, 51 31 45.1234 E';
            coordInputBox.title = 'Google Earth WGS84 DMS or decimal, one pair per line';
          } else {
            coordInputBox.placeholder = '25.276987 51.520008';
            coordInputBox.title = 'WGS84 Decimal Degrees: latitude longitude, one pair per line';
          }
        }
      }
      validateCurrentCoordinateInput({ silent: true });
    }

    coordFormatRadios.forEach(r => r.addEventListener('change', updateCoordFormatUI));
    if(wgs84FormatSelect) wgs84FormatSelect.addEventListener('change', updateCoordFormatUI);
    updateCoordFormatUI();

    // PIN_ASSESSMENT_DISABLED_UI_TOGGLE_ORIGINAL_PRESERVED_START
    //
    // /* PIN_ASSESSMENT_DISABLED_UI_TOGGLE
    // The PIN/draw section switching logic is preserved below as comments.
    // With PIN disabled, Draw Area / Manual Coordinates is always visible.
    // */
    // // const geomOption = div.querySelector('#geomOption');
    // // const pinSection = div.querySelector('#pinSection');
    // // const drawSection = div.querySelector('#drawSection');
    // // const geomType = div.querySelector('#geomType');
    // // const circle = div.querySelector('#circleInputs');
    // //
    // // function updateOptionUI(){
    // // if(!geomOption || !pinSection || !drawSection) return;
    // // const isPin = geomOption.value === 'pin';
    // // pinSection.style.display = isPin ? 'block' : 'none';
    // // drawSection.style.display = isPin ? 'none' : 'block';
    // // }
    // //
    // // if(geomOption){
    // // geomOption.addEventListener('change', updateOptionUI);
    // // updateOptionUI();
    // // }
    // PIN_ASSESSMENT_DISABLED_UI_TOGGLE_ORIGINAL_PRESERVED_END


    const geomType = div.querySelector('#geomType');

    const circle = div.querySelector('#circleInputs');

    function updateGeomTypeUI(){
      if(!geomType || !circle) return;
      circle.style.display = (geomType.value === 'circle') ? 'block' : 'none';
    }

    if(geomType){
      geomType.addEventListener('change', updateGeomTypeUI);
      updateGeomTypeUI();
    }

    const structSel=div.querySelector('#structureTypeSelect');
    const structOther=div.querySelector('#structureTypeOther');
    function updateStruct(){
      if(!structSel || !structOther) return;
      if(structSel.value==='OTHER'){
        structOther.style.display='block';
      } else {
        structOther.style.display='none';
        structOther.value='';
      }
    }
    if(structSel){
      structSel.addEventListener('change', updateStruct);
      updateStruct();
    }
  },0);

  const btn=div.querySelector('#panelToggle'), bodyEl=div.querySelector('#panelBody');
  function applyState(){
    const collapsed = div.classList.contains('collapsed');
    bodyEl.style.display = collapsed ? 'none' : '';
    btn.textContent = collapsed ? '+' : '-';
    btn.setAttribute('aria-expanded', String(!collapsed));
  }
  function togglePanel(){ div.classList.toggle('collapsed'); applyState(); setTimeout(()=>{ try{ map.invalidateSize(); }catch(_){ } },150); }
  btn.addEventListener('click',e=>{ e.stopPropagation(); togglePanel(); });

  applyState(); return div;
};

inputPanel.addTo(map);

/* ---------- Return to Main Menu button (hard-reset reload; preserves full webmap UI) ---------- */
(function(){
  const btn = document.createElement('button');
  btn.id = 'returnMainMenuBtn';
  btn.type = 'button';
  btn.className = 'return-main-menu-btn';
  btn.textContent = 'Return to Main Menu';
  btn.title = 'Return to the initial webmap input screen';
  document.body.appendChild(btn);

  window.showReturnMainMenuButton = function(){ btn.style.display = 'block'; };
  window.hideReturnMainMenuButton = function(){ btn.style.display = 'none'; };

  // Robust reset: perform the same reliable action as browser reload, but from an in-app button.
  // This avoids partial DOM cleanup issues where Leaflet controls/map elements can disappear.
  window.returnToMainMenu = function(){
    try{ btn.disabled = true; btn.textContent = 'Returning...'; }catch(_){}
    window.location.reload();
  };

  btn.addEventListener('click', function(e){
    e.preventDefault();
    e.stopPropagation();
    window.returnToMainMenu();
  });

  const style = document.createElement('style');
  style.textContent = `
    .return-main-menu-btn{
      position:fixed;
      left:50%;
      bottom:18px;
      transform:translateX(-50%);
      z-index:100000;
      display:none;
      background:#ffffff;
      color:#0f3d5e;
      border:1px solid #9fb8c9;
      border-radius:999px;
      padding:9px 18px;
      font:600 13px/1.2 system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif;
      box-shadow:0 3px 10px rgba(0,0,0,0.20);
      cursor:pointer;
      white-space:nowrap;
    }
    .return-main-menu-btn:hover{ background:#eef7fc; border-color:#5d98bc; }
    .return-main-menu-btn:active{ transform:translateX(-50%) translateY(1px); }
    .return-main-menu-btn:disabled{ opacity:0.7; cursor:wait; }
    @media print{ .return-main-menu-btn{ display:none !important; } }
  `;
  document.head.appendChild(style);
})();


function resetInputs(){
  ['coordInput','reqHeight','groundLevel','radiusInput','projectName','companyName','structureTypeOther' /* PIN disabled: ,'pinInput' */].forEach(id=>{ const el=document.getElementById(id); if(el) el.value=''; });
  const sel=document.getElementById('structureTypeSelect'); if(sel) sel.value='BUILDING';
  const muni=document.getElementById('municipalitySelect'); if(muni) muni.value='';
  const geomOption=document.getElementById('geomOption');
  if(geomOption){
    geomOption.value='draw';
    try{ geomOption.dispatchEvent(new Event('change')); }catch(_){ }
  }
  const qndRadio = document.querySelector('input[name="coordFormat"][value="qnd95"]');
  if(qndRadio){
    qndRadio.checked = true;
    try{ qndRadio.dispatchEvent(new Event('change')); }catch(_){ }
  }
  const wgs84Fmt = document.getElementById('wgs84Format');
  if(wgs84Fmt) wgs84Fmt.value = 'aip';
 try{ if(typeof hideReturnMainMenuButton === 'function') hideReturnMainMenuButton(); }catch(_){}}

// Debounce helper
function _debounce(fn, wait){ let t; return function(){ clearTimeout(t); t=setTimeout(()=>fn.apply(this, arguments), wait); }; }


/* ---------- Coordinate input format helpers: QND95 + WGS84 ---------- */
function getSelectedCoordinateFormat(){
  const checked = document.querySelector('input[name="coordFormat"]:checked');
  return checked ? checked.value : 'qnd95';
}

function getSelectedWgs84Format(){
  const el = document.getElementById('wgs84Format');
  return el ? el.value : 'aip';
}

function getCoordinateFormatLabel(){
  const fmt = getSelectedCoordinateFormat();
  if(fmt === 'qnd95') return 'QND95 / Qatar National Grid (E N)';
  const sub = getSelectedWgs84Format();
  if(sub === 'aip') return 'WGS84 AIP compact DMS';
  if(sub === 'google') return 'WGS84 Google Earth DMS / decimal';
  return 'WGS84 Decimal Degrees';
}

function _numberTokens(s){
  const re = new RegExp('[-+]?\\d+(?:\\.\\d+)?', 'g');
  return String(s || '').match(re) || [];
}

function _splitWhite(s){
  return String(s || '').trim().split(new RegExp('\\s+')).filter(Boolean);
}

function _splitCoordTokens(s){
  return String(s || '').trim().split(new RegExp('[\\s,;]+')).filter(Boolean);
}

function _isQatarLat(v){ return isFinite(v) && v >= 24.0 && v <= 27.5; }
function _isQatarLon(v){ return isFinite(v) && v >= 50.0 && v <= 53.5; }

function _dmsPartsToDecimal(deg, min, sec, hem){
  let v = Math.abs(Number(deg)) + Math.abs(Number(min || 0)) / 60 + Math.abs(Number(sec || 0)) / 3600;
  hem = String(hem || '').toUpperCase();
  if(hem === 'S' || hem === 'W') v *= -1;
  return v;
}

function _parseAipToken(token, isLat){
  const t = String(token || '').trim().toUpperCase();
  if(t.length < 8) return NaN;
  const hem = t.slice(-1);
  if(isLat && !(hem === 'N' || hem === 'S')) return NaN;
  if(!isLat && !(hem === 'E' || hem === 'W')) return NaN;
  const body = t.slice(0, -1);
  const degDigits = isLat ? 2 : 3;
  const deg = body.slice(0, degDigits);
  const min = body.slice(degDigits, degDigits + 2);
  const sec = body.slice(degDigits + 2);
  if(!isFinite(Number(deg)) || !isFinite(Number(min)) || !isFinite(Number(sec))) return NaN;
  return _dmsPartsToDecimal(deg, min, sec, hem);
}

function parseAipWgs84Line(line){
  const parts = _splitCoordTokens(line);
  let lat = NaN, lon = NaN;
  for(const p of parts){
    const h = p.trim().slice(-1).toUpperCase();
    if(h === 'N' || h === 'S') lat = _parseAipToken(p, true);
    if(h === 'E' || h === 'W') lon = _parseAipToken(p, false);
  }
  if(!isFinite(lat) || !isFinite(lon)) throw new Error('Invalid AIP compact DMS. Example: 251637.1234N 0513145.1234E');
  return { lat, lon };
}

function parseDecimalWgs84Line(line){
  const nums = _numberTokens(line);
  if(nums.length < 2) throw new Error('Decimal Degrees format requires: latitude longitude or longitude latitude');
  const a = Number(nums[0]);
  const b = Number(nums[1]);
  if(!isFinite(a) || !isFinite(b)) throw new Error('Invalid decimal degree numbers.');

  let lat, lon;
  // Qatar-aware order detection:
  //   25.x 51.x => latitude longitude
  //   51.x 25.x => longitude latitude
  if(_isQatarLat(a) && _isQatarLon(b)){
    lat = a; lon = b;
  }else if(_isQatarLon(a) && _isQatarLat(b)){
    lon = a; lat = b;
  }else{
    // Generic fallback: preferred order is latitude longitude.
    lat = a; lon = b;
    if(Math.abs(a) > 90 && Math.abs(b) <= 90){ lon = a; lat = b; }
  }

  if(Math.abs(lat) > 90 || Math.abs(lon) > 180) throw new Error('WGS84 decimal degrees are outside valid latitude/longitude range.');
  return { lat, lon };
}

function parseGoogleEarthWgs84Line(line){
  const s = String(line || '').trim();
  const upper = s.toUpperCase();
  if(!(upper.includes('N') || upper.includes('S') || upper.includes('E') || upper.includes('W'))) return parseDecimalWgs84Line(s);
  const latHem = upper.includes('S') ? 'S' : (upper.includes('N') ? 'N' : '');
  const lonHem = upper.includes('W') ? 'W' : (upper.includes('E') ? 'E' : '');
  const nums = _numberTokens(s);
  if(!latHem || !lonHem || nums.length < 6) throw new Error('Invalid Google Earth WGS84 format. Example: 25 16 37.1234 N, 51 31 45.1234 E');
  const lat = _dmsPartsToDecimal(nums[0], nums[1], nums[2], latHem);
  const lon = _dmsPartsToDecimal(nums[3], nums[4], nums[5], lonHem);
  return { lat, lon };
}

function parseWgs84Line(line){
  const sub = getSelectedWgs84Format();
  if(sub === 'aip') return parseAipWgs84Line(line);
  if(sub === 'google') return parseGoogleEarthWgs84Line(line);
  return parseDecimalWgs84Line(line);
}

function parseInputCoordinates(coordsText){
  const fmt = getSelectedCoordinateFormat();
  const inputEl = document.getElementById('coordInput');
  if(inputEl) inputEl.classList.remove('error');
  const linesRaw = String(coordsText || '').split('\n').map(l => l.trim()).filter(Boolean);
  const qndPairs = [];
  const latlngs = [];
  const errors = [];
  for(let i=0; i<linesRaw.length; i++){
    const line = linesRaw[i];
    try{
      if(fmt === 'qnd95'){
        const parts = _splitWhite(line);
        if(parts.length < 2) throw new Error('QND95 format requires: Easting Northing');
        const e = parseFloat(parts[0]);
        const n = parseFloat(parts[1]);
        if(!isFinite(e) || !isFinite(n)) throw new Error('Invalid QND95 Easting/Northing numbers.');
        const wgs = proj4('EPSG:2932','EPSG:4326',[e,n]);
        if(!wgs || !isFinite(wgs[0]) || !isFinite(wgs[1])) throw new Error('QND95 to WGS84 projection failed.');
        qndPairs.push([e,n]);
        latlngs.push([wgs[1], wgs[0]]);
      } else {
        const ll = parseWgs84Line(line);
        const qnd = proj4('EPSG:4326','EPSG:2932',[ll.lon,ll.lat]);
        if(!qnd || !isFinite(qnd[0]) || !isFinite(qnd[1])) throw new Error('WGS84 to QND95 projection failed.');
        qndPairs.push([qnd[0], qnd[1]]);
        latlngs.push([ll.lat, ll.lon]);
      }
    }catch(err){
      errors.push(`Line ${i+1}: ${err && err.message ? err.message : err}`);
    }
  }
  if(errors.length){
    if(inputEl) inputEl.classList.add('error');
    return { ok:false, errors, linesRaw, qndPairs, latlngs, format:fmt };
  }
  return { ok:true, errors:[], linesRaw, qndPairs, latlngs, format:fmt };
}

function validateCurrentCoordinateInput(opts){
  const silent = !!(opts && opts.silent);
  const inputEl = document.getElementById('coordInput');
  const raw = (inputEl && inputEl.value ? inputEl.value : '').trim();
  if(!raw){ if(inputEl) inputEl.classList.remove('error'); return true; }
  const parsed = parseInputCoordinates(raw);
  if(!parsed.ok){
    if(!silent) alert('Invalid coordinate input:\n\n' + parsed.errors.join('\n'));
    return false;
  }
  const qndText = parsed.qndPairs.map(p => p[0] + ' ' + p[1]).join('\n');
  return validateCoordinatesWithinExtent(qndText, opts);
}

function validateWgs84PolygonNotSelfIntersecting(latlngs, opts){
  const silent = !!(opts && opts.silent);
  const inputEl = document.getElementById('coordInput');
  if(inputEl) inputEl.classList.remove('error');
  if(!Array.isArray(latlngs) || latlngs.length < 3) return true;
  const ringLonLat = latlngs.map(ll => [ll[1], ll[0]]);
  const f = ringLonLat[0], l = ringLonLat[ringLonLat.length-1];
  if(f[0] !== l[0] || f[1] !== l[1]) ringLonLat.push([f[0], f[1]]);
  let poly;
  try{ poly = turf.polygon([ringLonLat]); }catch(_){ poly = null; }
  if(!poly){
    if(inputEl) inputEl.classList.add('error');
    if(!silent) alert('Could not construct polygon from inputs.');
    return false;
  }
  let kinkPts;
  try{ kinkPts = turf.kinks(poly); }catch(_){ kinkPts = { features: [] }; }
  const hasKinks = Array.isArray(kinkPts?.features) && kinkPts.features.length > 0;
  if(hasKinks){
    if(inputEl) inputEl.classList.add('error');
    if(!silent) alert(`Polygon is invalid: it self-intersects at ${kinkPts.features.length} location(s). Please adjust the coordinates.`);
    return false;
  }
  return true;
}

/* Validate all E N lines against QND95 extent. Adds red border via .error class. */
function validateCoordinatesWithinExtent(coordsText, opts){
  const silent = !!(opts && opts.silent);
  const minX = 153136.1913419282, maxX = 320607.3341041164;
  const minY = 302270.2973103991, maxY = 504000.8278717886;
  const inputEl = document.getElementById('coordInput');
  if (inputEl) inputEl.classList.remove('error');
  const text = (coordsText||'').trim();
  if (!text){ return true; }
  const lines = text.split(/\n+/).map(l => l.trim()).filter(Boolean);
  for (let i = 0; i < lines.length; i++) {
    const parts = lines[i].split(/\s+/);
    if (parts.length < 2) continue;
    const e = parseFloat(parts[0]);
    const n = parseFloat(parts[1]);
    if (isNaN(e) || isNaN(n)) {
      if (inputEl) inputEl.classList.add('error');
      if (!silent) alert(`Invalid coordinate format at line ${i+1}: "${lines[i]}"`);
      return false;
    }
    if (e < minX || e > maxX || n < minY || n > maxY) {
      if (inputEl) inputEl.classList.add('error');
      if (!silent) {
        alert(
          `Coordinate out of bounds at line ${i+1}: ${e} ${n}\n` +
          `Extent is:\nE ${minX} â†’ ${maxX}\nN ${minY} â†’ ${maxY}`
        );
      }
      return false;
    }
  }
  if (inputEl) inputEl.classList.remove('error');
  return true;
}

/* Validate polygon is NOT self-intersecting (Turf kinks) */
function validatePolygonNotSelfIntersecting(coordsText, opts){
  const silent = !!(opts && opts.silent);
  const inputEl = document.getElementById('coordInput');
  if (inputEl) inputEl.classList.remove('error');
  const lines = (coordsText || '').trim().split(/\n+/).map(s=>s.trim()).filter(Boolean);
  if (lines.length < 3) return true;
  const ringLonLat = [];
  for (let i=0;i<lines.length;i++){
    const parts = lines[i].split(/\s+/);
    if (parts.length < 2) continue;
    const e = parseFloat(parts[0]);
    const n = parseFloat(parts[1]);
    if (!isFinite(e) || !isFinite(n)) {
      if (inputEl) inputEl.classList.add('error');
      if (!silent) alert(`Invalid coordinate at line ${i+1}: "${lines[i]}"`);
      return false;
    }
    let wgs; 
    try { wgs = proj4('EPSG:2932','EPSG:4326',[e,n]); } catch(_){}
    if (!wgs || !isFinite(wgs[0]) || !isFinite(wgs[1])) {
      if (inputEl) inputEl.classList.add('error');
      if (!silent) alert(`Projection failed at line ${i+1}: ${e} ${n}`);
      return false;
    }
    ringLonLat.push([wgs[0], wgs[1]]);
  }
  if (ringLonLat.length >= 3) {
    const f = ringLonLat[0], l = ringLonLat[ringLonLat.length-1];
    if (f[0] !== l[0] || f[1] !== l[1]) ringLonLat.push([f[0], f[1]]);
  }
  let poly;
  try { poly = turf.polygon([ringLonLat]); } catch (_){ poly = null; }
  if (!poly) {
    if (inputEl) inputEl.classList.add('error');
    if (!silent) alert('Could not construct polygon from inputs.');
    return false;
  }
  let kinkPts;
  try { kinkPts = turf.kinks(poly); } catch(_){ kinkPts = { features: [] }; }
  const hasKinks = Array.isArray(kinkPts?.features) && kinkPts.features.length > 0;
  if (hasKinks) {
    if (inputEl) inputEl.classList.add('error');
    if (!silent) alert(`Polygon is invalid: it self-intersects at ${kinkPts.features.length} location(s). Please adjust the coordinates.`);
    return false;
  }
  if (inputEl) inputEl.classList.remove('error');
  return true;
}


// --- helper: open popup slightly above the feature without touching the geometry ---
function openReportPopup(layer, html){
  // Create a popup with a small upward offset
  const popup = L.popup({
    autoPan: true,
    keepInView: true,
    closeButton: true,
    offset: L.point(0, -30),   // nudge popup ~30px upward
    className: 'report-popup'
  }).setContent(html);

  // Bind + open on this layer
  layer.bindPopup(popup).openPopup();

  // For polygons/circles: move the popup anchor ~40px further up from the featureâ€™s visual center
  try{
    const anchorLatLng = (layer.getBounds && layer.getBounds().getCenter)
      ? layer.getBounds().getCenter()
      : (layer.getLatLng ? layer.getLatLng() : null);
    if (anchorLatLng && map){
      // convert to pixel space, lift, convert back
      const p  = map.latLngToLayerPoint(anchorLatLng);
      const p2 = L.point(p.x, p.y - 40);        // extra lift (tweak if you want higher/lower)
      const ll = map.layerPointToLatLng(p2);
      layer.getPopup().setLatLng(ll);
    }
  }catch(_){}
}

// Lift an already-bound popup slightly above the feature's visual center
function liftPopup(layer, liftPx = 100, offsetPx = 10){
  try{
    const pop = layer.getPopup && layer.getPopup();
    if(!pop) return;

    // Nudge the popup pointer upward a bit
    pop.options.offset = L.point(0, -offsetPx);

    // When the popup opens, move its anchor ~liftPx pixels upward from feature center
    layer.off('popupopen._lift'); // ensure no duplicate handlers
    layer.on('popupopen._lift', function(e){
      try{
        const center = (layer.getBounds && layer.getBounds().getCenter)
          ? layer.getBounds().getCenter()
          : (layer.getLatLng ? layer.getLatLng() : null);
        if(!center) return;

        const p  = map.latLngToLayerPoint(center);
        const p2 = L.point(p.x, p.y - liftPx);
        const ll = map.layerPointToLatLng(p2);
        pop.setLatLng(ll);
      }catch(_){}
    });

    // If it is already open, trigger the adjust once
    if (pop.isOpen && pop.isOpen()) {
      layer.fire('popupopen', { popup: pop });
    }
  }catch(_){}
}

// Rebind a layer's popup with an upward offset and a shifted anchor, then reopen it
function liftAndReopenPopup(layer, liftPx = 60, offsetPx = 30){
  try{
    const pop = layer.getPopup && layer.getPopup();
    if(!pop) return;

    // Choose a visual center for the layer
    const center = (layer.getBounds && layer.getBounds().getCenter)
      ? layer.getBounds().getCenter()
      : (layer.getLatLng ? layer.getLatLng() : null);
    if(!center) return;

    // Shift anchor up by liftPx in screen pixels
    const p  = map.latLngToContainerPoint(center);
    const p2 = L.point(p.x, p.y - liftPx);
    const liftedLatLng = map.containerPointToLatLng(p2);

    // Keep same HTML, rebind with offset, set new latlng, reopen
    const html = pop.getContent();

    layer.closePopup();            // ensure a clean rebind
    layer.unbindPopup();

    layer.bindPopup(html, {
      autoPan: true,
      keepInView: true,
      closeButton: true,
      offset: L.point(0, -offsetPx),  // nudge the bubble tip upward
      className: 'report-popup'
    });

    const newPop = layer.getPopup();
    if (newPop) newPop.setLatLng(liftedLatLng);

    layer.openPopup();
  }catch(_){}
}



/* ---------- Plot & always auto-export (CSV only) ---------- */
function plotGeometry(){
  const geomOption = document.getElementById('geomOption')?.value;

  /* PIN_ASSESSMENT_DISABLED_PLOT_BRANCH
     PIN assessment entry point preserved for future use.
     To re-enable: uncomment this branch and uncomment the PIN functions block
     near the end of this file.

  if(geomOption === 'pin'){
      assessPIN();
      return;
  }
  */

  const geomType = (document.getElementById('geomType')||{}).value;
  const raw = (document.getElementById('coordInput')||{}).value?.trim() || '';
  const reqHeightM = parseFloat((document.getElementById('reqHeight')||{}).value || '0');
  const groundLevelRaw = ((document.getElementById('groundLevel')||{}).value||'').trim();
  if(!raw){ alert('Enter coordinates.'); return; }

  const parsedCoords = parseInputCoordinates(raw);
  if(!parsedCoords.ok){
    alert('Invalid coordinate input:\n\n' + parsedCoords.errors.join('\n'));
    return;
  }

  const resolvedQndText = parsedCoords.qndPairs.map(p => p[0] + ' ' + p[1]).join('\n');
  if (!validateCoordinatesWithinExtent(resolvedQndText, { silent: false })) return;

  const lines = parsedCoords.qndPairs;
  const latlngsInput = parsedCoords.latlngs;

  if(geomType==='point'){
    if(lines.length!==1){ alert('Point requires exactly one coordinate line.'); return; }
    const latlng = latlngsInput[0];
    if(!latlng || !isFinite(latlng[0]) || !isFinite(latlng[1])){ alert('Invalid coordinate.'); return; }
    const point=L.circleMarker(latlng,{radius:6,weight:2}).addTo(markers);
    markers.bringToFront();
    const ints=computeIntersectionsTurfGeom(leafletLayerToTurfGeom(point));
    const glPick=pickGroundLevel(groundLevelRaw, ints);
    const reqHeightAMSL=computeRequestedAMSL(reqHeightM, glPick.value);
    const color=colorForHeight(reqHeightAMSL, ints);
    point.setStyle?.({color,fillColor:color,weight:2});
    const content=annotatePopup('', reqHeightM, reqHeightAMSL, glPick.value, glPick.source, ints, color);
    point._heightMeta={reqHeightM, reqHeightAMSL, groundLevelUsed: glPick.value, groundLevelSource: glPick.source};
    point._printMeta={baseHtml:content, reqHeightM, reqHeightAMSL};
    point.bindPopup(content).openPopup();
    liftAndReopenPopup(point, 60, 30);
    window._activeLayer=point; try{ if(typeof showReturnMainMenuButton === 'function') showReturnMainMenuButton(); }catch(_){}
    try{ exportLayerToCSV(point, reqHeightM, 'Point'); }catch(_){}
    return;
  }

  if (geomType==='polygon'){
    if(lines.length<3){ alert('Polygon requires at least 3 coordinate lines.'); return; }
    if (!validateWgs84PolygonNotSelfIntersecting(latlngsInput, { silent:false })) return;
    const poly=L.polygon(latlngsInput,{weight:2}).addTo(markers);
    markers.bringToFront();
    const ints=computeIntersectionsTurfGeom(leafletLayerToTurfGeom(poly));
    const glPick=pickGroundLevel(groundLevelRaw, ints);
    const reqHeightAMSL=computeRequestedAMSL(reqHeightM, glPick.value);
    const color=colorForHeight(reqHeightAMSL, ints);
    poly.setStyle?.({color,fillColor:color,weight:2});
    const content=annotatePopup('', reqHeightM, reqHeightAMSL, glPick.value, glPick.source, ints, color);
    poly._heightMeta={reqHeightM, reqHeightAMSL, groundLevelUsed: glPick.value, groundLevelSource: glPick.source};
    poly._printMeta={baseHtml:content, reqHeightM, reqHeightAMSL};
    poly.bindPopup(content).openPopup();
    liftAndReopenPopup(poly, 60, 30);
    window._activeLayer=poly; try{ if(typeof showReturnMainMenuButton === 'function') showReturnMainMenuButton(); }catch(_){}
    try{ exportLayerToCSV(poly, reqHeightM, 'Polygon'); }catch(_){}
    try{ map.fitBounds(poly.getBounds()); }catch(_){}
    return;
  }

  if(geomType==='circle'){
    if(lines.length!==1){ alert('Circle requires one center coordinate line.'); return; }
    const cx=lines[0][0], cy=lines[0][1];
    const r=parseFloat((document.getElementById('radiusInput')||{}).value||'0');
    if(!isFinite(cx)||!isFinite(cy)||!isFinite(r)||r<=0){ alert('Invalid center or radius.'); return; }
    const centerWgs=proj4('EPSG:2932','EPSG:4326',[cx,cy]);
    L.circle([centerWgs[1],centerWgs[0]],{ radius:r,color:'#1629f5',dashArray:'6,4',weight:1,fill:false,interactive:false }).addTo(markers);
    const R=r/Math.cos(Math.PI/6), az=338.18*Math.PI/180, theta0=(Math.PI/2)-az, hexLatLngs=[];
    for(let k=0;k<6;k++){
      const a=theta0+(Math.PI/3)*k;
      const ex=cx+R*Math.cos(a), ny=cy+R*Math.sin(a);
      const w=proj4('EPSG:2932','EPSG:4326',[ex,ny]);
      hexLatLngs.push([w[1],w[0]]);
    }
    const hex=L.polygon(hexLatLngs,{weight:2}).addTo(markers);
    markers.bringToFront();
    const ints=computeIntersectionsTurfGeom(leafletLayerToTurfGeom(hex));
    const glPick=pickGroundLevel(groundLevelRaw, ints);
    const reqHeightAMSL=computeRequestedAMSL(reqHeightM, glPick.value);
    const color=colorForHeight(reqHeightAMSL, ints);
    hex.setStyle?.({color,fillColor:color,weight:2});
    const content=annotatePopup('', reqHeightM, reqHeightAMSL, glPick.value, glPick.source, ints, color);
    hex._heightMeta={reqHeightM, reqHeightAMSL, groundLevelUsed: glPick.value, groundLevelSource: glPick.source};
    hex._printMeta={baseHtml:content, reqHeightM, reqHeightAMSL};
    hex.bindPopup(content).openPopup();
    liftAndReopenPopup(hex, 60, 30);
    window._activeLayer=hex; try{ if(typeof showReturnMainMenuButton === 'function') showReturnMainMenuButton(); }catch(_){}
    try{ exportLayerToCSV(hex, reqHeightM, 'Polygon'); }catch(_){}
    try{ map.fitBounds(hex.getBounds()); }catch(_){}
    return;
  }
  alert('Unknown geometry type.');
}

/* ---------- Exports ---------- */
function kmlEscape(s){
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
function ensureRingClosed(coords){ if(!coords?.length) return coords; const f=coords[0], l=coords[coords.length-1]; if(f[0]!==l[0]||f[1]!==l[1]) coords.push(f.slice()); return coords; }
function latlngsToKmlCoords(latlngs, alt){
  const a=Array.isArray(latlngs)&&Array.isArray(latlngs[0])?latlngs:[latlngs];
  const out=[]; for(let ll of a){ out.push(ll[1]+','+ll[0]+','+alt); } return out.join(' ');
}
function buildKmlPlacemarkFromLayer(layer, alt, name){
  name=name||'Feature'; const nm=kmlEscape(name);
  if(layer instanceof L.Circle || layer instanceof L.CircleMarker){
    const ll=layer.getLatLng();
    if(layer instanceof L.Circle){
      const r=layer.getRadius();
      const poly=turf.circle([ll.lng,ll.lat], r, {steps:64,units:'meters'}).geometry;
      const ring=ensureRingClosed(poly.coordinates[0].map(c=>[c[1],c[0]]));
      const coords=latlngsToKmlCoords(ring,alt);
      return `<Placemark><name>${nm}</name><Polygon><altitudeMode>relativeToGround</altitudeMode><extrude>1</extrude><tessellate>1</tessellate><outerBoundaryIs><LinearRing><coordinates>${coords}</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>`;
    }
    return `<Placemark><name>${nm}</name><Point><altitudeMode>relativeToGround</altitudeMode><coordinates>${ll.lng},${ll.lat},${alt}</coordinates></Point></Placemark>`;
  }
  if(layer instanceof L.Marker){
    const llm=layer.getLatLng();
    return `<Placemark><name>${nm}</name><Point><altitudeMode>relativeToGround</altitudeMode><coordinates>${llm.lng},${llm.lat},${alt}</coordinates></Point></Placemark>`;
  }
  if(layer instanceof L.Polygon){
    const gj=layer.toGeoJSON(); const coords0=(gj.geometry.type==='Polygon')?gj.geometry.coordinates[0]:null;
    if(coords0){
      const ring2=ensureRingClosed(coords0.map(c=>[c[1],c[0]]));
      const coordStr=latlngsToKmlCoords(ring2,alt);
      return `<Placemark><name>${nm}</name><Polygon><altitudeMode>relativeToGround</altitudeMode><extrude>1</extrude><tessellate>1</tessellate><outerBoundaryIs><LinearRing><coordinates>${coordStr}</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>`;
    }
  }
  try{ const c=layer.getBounds().getCenter(); return `<Placemark><name>${nm}</name><Point><altitudeMode>relativeToGround</altitudeMode><coordinates>${c.lng},${c.lat},${alt}</coordinates></Point></Placemark>`; }catch(_){ return ''; }
}

function exportLayerToKMZ(layer, reqHeight, type){
  try{
    const alt=isFinite(reqHeight)?reqHeight:0;
    const company=(document.getElementById('companyName')||{}).value||'';
    const proj=(document.getElementById('projectName')||{}).value||'';
    const structSel=document.getElementById('structureTypeSelect'); const structOther=document.getElementById('structureTypeOther');
    const structT = structSel ? (structSel.value==='OTHER' && structOther ? structOther.value.trim() : structSel.value) : '';
    const name=(company?company+' - ':'') + (proj?proj+' - ':'') + (type||'Feature') + (structT?(' - '+structT):'') + ' (alt '+alt+' m)';
    const placemark=buildKmlPlacemarkFromLayer(layer,alt,name); if(!placemark) return;
    const kml=`<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2">\n<Document><name>${kmlEscape(name)}</name>${placemark}</Document></kml>`;
    const zip=new JSZip(); zip.file('doc.kml', kml);
    zip.generateAsync({type:'blob'}).then(blob=>{
      const ts=new Date().toISOString().replace(/[:.]/g,'-');
      const fname=(company?company+'_':'') + (proj?proj+'_':'') + (type||'feature') + (structT?('_'+structT):'') + '_' + ts + '.kmz';
      saveAs(blob,fname);
    });
  }catch(e){ console.error('KMZ export failed',e); }
}

/* CSV export (includes circle center + hex JSON for circles) */
function exportLayerToCSV(layer, reqHeight, type){
  try{
    let latlngs=[];
    if (layer instanceof L.Polygon){ const rings=layer.getLatLngs(); latlngs=Array.isArray(rings)?(rings[0]||[]):[]; }
    else if (layer instanceof L.Marker || layer instanceof L.CircleMarker){ latlngs=[layer.getLatLng()]; }
    else { alert('CSV export: unsupported layer type.'); return; }
    if (!latlngs.length){ alert('No points to export for this shape.'); return; }

    const company = (document.getElementById('companyName')||{}).value || '';
    const proj    = (document.getElementById('projectName')||{}).value || '';
    const structSel=document.getElementById('structureTypeSelect'); 
    const structOther=document.getElementById('structureTypeOther');
    const structT = structSel ? (structSel.value==='OTHER' && structOther ? structOther.value.trim() : structSel.value) : '';

    const hm = layer._heightMeta || {};
    const reqM = isFinite(hm.reqHeightM) ? hm.reqHeightM : Number(reqHeight);
    const glUsed = isFinite(hm.groundLevelUsed) ? hm.groundLevelUsed : '';
    const reqAMSL = isFinite(hm.reqHeightAMSL) ? hm.reqHeightAMSL : '';


    const geomType = (document.getElementById('geomType')||{}).value || '';
    const coordsRaw = (document.getElementById('coordInput')||{}).value?.trim() || '';
    const radiusVal = (document.getElementById('radiusInput')||{}).value?.trim() || '';

    let centerE = '', centerN = '', hexJSON = '';
    if (geomType === 'circle') {
      const parsedCircleCoords = parseInputCoordinates(coordsRaw);
      if (parsedCircleCoords.ok && parsedCircleCoords.qndPairs.length) {
        const eVal = Number(parsedCircleCoords.qndPairs[0][0]);
        const nVal = Number(parsedCircleCoords.qndPairs[0][1]);
        if (isFinite(eVal) && isFinite(nVal)) {
          centerE = eVal.toFixed(3);
          centerN = nVal.toFixed(3);
          const r = Number(radiusVal||'0');
          if (isFinite(r) && r>0) {
            const R = r/Math.cos(Math.PI/6);
            const az = 338.18 * Math.PI/180;
            const theta0 = (Math.PI/2) - az;
            const hex = [];
            for (let k=0;k<6;k++){
              const a = theta0 + (Math.PI/3)*k;
              const ex = eVal + R*Math.cos(a);
              const ny = nVal + R*Math.sin(a);
              hex.push([Number(ex.toFixed(3)), Number(ny.toFixed(3))]);
            }
            hexJSON = JSON.stringify(hex);
          }
        }
      }
    }

    const rows=[[
      'Company/Organization','Project','PointID','TypeOfStructure','RequestedHeight(m)','GroundLevelUsed(m AMSL)','GeoidOffset(m)','RequestedHeight(AMSL)',
      'Easting','Northing','WGS84_Lat_DMS','WGS84_Lon_DMS',
      'CircleCenterE','CircleCenterN','CircleHexVerticesEN'
    ]];

    for (let i=0;i<latlngs.length;i++){
      const ll=latlngs[i]; const lat=Number(ll.lat), lng=Number(ll.lng);
      let en=[NaN,NaN]; try{ en=proj4('EPSG:4326','EPSG:2932',[lng,lat]); }catch(_){}
      const eStr=isFinite(en[0])?round3(en[0]).toFixed(3):'NaN';
      const nStr=isFinite(en[1])?round3(en[1]).toFixed(3):'NaN';
      const latDMS=toCompactDMS(lat,true);
      const lonDMS=toCompactDMS(lng,false);

      rows.push([ company, proj, i + 1, structT, reqM, glUsed, GEOID_QND95_TO_EGM96, reqAMSL,
        eStr, nStr, latDMS, lonDMS,
        centerE, centerN, hexJSON
      ]);
    }

    const csv = rows.map(r=>r.map(csvCell).join(',')).join('\r\n');
    const ts=new Date().toISOString().replace(/[:.]/g,'-');
    const fname=(company?company+'_':'') + (proj?proj+'_':'') + (type||'feature') + '_points_' + ts + '.csv';
    const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});
    if (typeof saveAs==='function') saveAs(blob,fname);
    else {
      const url=URL.createObjectURL(blob);
      const a=document.createElement('a'); a.href=url; a.download=fname; document.body.appendChild(a);
      a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),2000);
    }
  }catch(e){
    console.error('CSV export failed',e);
    alert('CSV export failed: '+(e?.message||e));
  }
}

/* Optional manual export accessors */
function exportActiveToCSV(){
  const layer = window._activeLayer;
  if(!layer){ alert('Select or create a polygon or point first (open its popup).'); return; }
  const reqHeight=(document.getElementById('reqHeight')||{}).value||'';
  const type=(document.getElementById('geomType')||{}).value||'';
  exportLayerToCSV(layer, reqHeight, type);
}

/* ---------- Reload function & shortcut ---------- */
function reloadPage(){ window.location.reload(); }
window.reloadPage = reloadPage;
document.addEventListener('keydown', function(e){
  if ((e.ctrlKey && e.key.toLowerCase() === 'r') || (e.altKey && e.key.toLowerCase() === 'r')) {
    e.preventDefault();
    reloadPage();
  }
});

/* Expose */
window.plotGeometry=plotGeometry;
window.resetInputs=resetInputs;
window.exportActiveToCSV=exportActiveToCSV;
// PIN_ASSESSMENT_DISABLED_EXPOSE_START
// window.searchPIN=searchPIN;
// window.assessPIN=assessPIN;
// PIN_ASSESSMENT_DISABLED_EXPOSE_END



// ============================================================================
// PIN_ASSESSMENT_DISABLED_BLOCK_START
// The complete PIN / parcel assessment implementation is intentionally commented
// out based on the current decision to use only Draw Area / Manual Coordinates.
// If PIN assessment is approved later, uncomment this block plus the matching
// UI, plotGeometry branch, and window exposure sections marked above.
// ============================================================================
// // ================= PIN / PARCEL ASSESS FEATURE =================
// // PIN-first workflow: user enters only PIN. The app resolves municipality/file from
// // data/pin_index.json and loads the corresponding parcel GeoJSON from data/municipality.
//
// const PIN_INDEX_URL = 'data/pin_index.json';
// const municipalityFileAliases = {
//   'Umm Slal Municipality':'data/municipality/Umm Slal Municipality.geojson','Umm Slal':'data/municipality/Umm Slal Municipality.geojson','umm_slal':'data/municipality/Umm Slal Municipality.geojson','UMM_SLAL':'data/municipality/Umm Slal Municipality.geojson',
//   'Al Khor and Al Thakhira Municipality':'data/municipality/Al Khor and Al Thakhira Municipality.geojson','Al Khor and Al Thakhira':'data/municipality/Al Khor and Al Thakhira Municipality.geojson','al_khor_and_al_thakhira':'data/municipality/Al Khor and Al Thakhira Municipality.geojson','AL_KHOR_AND_AL_THAKHIRA':'data/municipality/Al Khor and Al Thakhira Municipality.geojson',
//   'Doha Municipality':'data/municipality/Doha Municipality.geojson','Doha':'data/municipality/Doha Municipality.geojson','doha':'data/municipality/Doha Municipality.geojson','DOHA':'data/municipality/Doha Municipality.geojson',
//   'Al Daayen Municipality':'data/municipality/Al Daayen Municipality.geojson','Al Daayen':'data/municipality/Al Daayen Municipality.geojson','al_daayen':'data/municipality/Al Daayen Municipality.geojson','AL_DAAYEN':'data/municipality/Al Daayen Municipality.geojson',
//   'Al Rayyan Municipality':'data/municipality/Al Rayyan Municipality.geojson','Al Rayyan':'data/municipality/Al Rayyan Municipality.geojson','al_rayyan':'data/municipality/Al Rayyan Municipality.geojson','AL_RAYYAN':'data/municipality/Al Rayyan Municipality.geojson',
//   'Al Wakra Municipality':'data/municipality/Al Wakra Municipality.geojson','Al Wakra':'data/municipality/Al Wakra Municipality.geojson','al_wakra':'data/municipality/Al Wakra Municipality.geojson','AL_WAKRA':'data/municipality/Al Wakra Municipality.geojson',
//   'Al Sheehaniya Municipality':'data/municipality/Al Sheehaniya Municipality.geojson','Al Sheehaniya':'data/municipality/Al Sheehaniya Municipality.geojson','al_sheehaniya':'data/municipality/Al Sheehaniya Municipality.geojson','AL_SHEEHANIYA':'data/municipality/Al Sheehaniya Municipality.geojson',
//   'Al Shamal Municipality':'data/municipality/Al Shamal Municipality.geojson','Al Shamal':'data/municipality/Al Shamal Municipality.geojson','al_shamal':'data/municipality/Al Shamal Municipality.geojson','AL_SHAMAL':'data/municipality/Al Shamal Municipality.geojson'
// };
// let pinIndexPromise=null, parcelGeojsonCache={}, pinSearchLayer=null;
// function normalizePIN(v){ return String(v==null?'':v).trim(); }
// function normalizePINKey(v){ return normalizePIN(v).replace(/[^0-9A-Za-z]/g,'').toUpperCase(); }
// function setStatus(message, kind){ try{ const el=document.getElementById('statusBanner'); if(!el) return; const color=kind==='error'?'#c62828':(kind==='ok'?'#2e7d32':'#37474f'); el.innerHTML=message?`<div style="color:${color}; font-weight:600;">${_escapeHtml(message)}</div>`:''; }catch(_){} }
// function loadPinIndex(){ if(!pinIndexPromise){ pinIndexPromise=fetch(PIN_INDEX_URL).then(r=>{ if(!r.ok) throw new Error(`Failed to load ${PIN_INDEX_URL} (${r.status})`); return r.json(); }); } return pinIndexPromise; }
// function looksLikeGeoJSONPath(v){ const t=String(v||'').trim(); return /\.geojson(?:$|[?#])/i.test(t)||t.indexOf('/')>=0||t.indexOf('\\')>=0; }
// function municipalityToCanonicalFile(m){ m=String(m||'').trim(); if(!m) return ''; if(municipalityFileAliases[m]) return municipalityFileAliases[m]; const compact=m.toLowerCase().replace(/municipality/gi,'').trim().replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,''); return municipalityFileAliases[compact]||''; }
// function resolveMunicipalityName(rec){ if(!rec) return ''; if(typeof rec==='string') return looksLikeGeoJSONPath(rec)?'':rec; return rec.municipalityName||rec.municipality||rec.muni||rec.admin||rec.sourceMunicipality||''; }
// function parcelFileCandidates(rec){ const out=[]; const add=v=>{ v=String(v||'').trim(); if(v&&!out.includes(v)) out.push(v); }; if(typeof rec==='string'){ if(looksLikeGeoJSONPath(rec)) add(rec); else{ add(municipalityToCanonicalFile(rec)); add(`data/municipality/${rec}.geojson`); if(!/Municipality$/i.test(rec)) add(`data/municipality/${rec} Municipality.geojson`); } return out; } if(!rec) return out; const f=rec.file||rec.path||rec.url||rec.geojson||rec.source||rec.sourceFile||rec.filename||rec.fileName; if(f) add(f); const m=rec.municipality||rec.muni||rec.municipalityName||rec.admin||rec.sourceMunicipality; if(m){ add(municipalityToCanonicalFile(m)); add(`data/municipality/${m}.geojson`); if(!/Municipality$/i.test(String(m).trim())) add(`data/municipality/${m} Municipality.geojson`); } return out; }
// function findPinRecord(index,pin){ const raw=normalizePIN(pin), key=normalizePINKey(pin); if(!index||!raw) return null; if(!Array.isArray(index)){ if(index[raw]) return Array.isArray(index[raw])?index[raw][0]:index[raw]; if(index[key]) return Array.isArray(index[key])?index[key][0]:index[key]; for(const k of Object.keys(index)){ const arr=Array.isArray(index[k])?index[k]:[index[k]]; for(const c of arr){ const rp=c&&(c.PIN??c.pin??c.parcel_id??c.parcelId??c.ParcelID??c.Parcel_ID); if(normalizePINKey(rp||k)===key) return c; } } } for(const c of (Array.isArray(index)?index:[])){ const rp=c&&(c.PIN??c.pin??c.parcel_id??c.parcelId??c.ParcelID??c.Parcel_ID); if(normalizePINKey(rp)===key) return c; } return null; }
// function loadParcelGeoJSON(candidates){ const clean=(Array.isArray(candidates)?candidates:[candidates]).map(x=>String(x||'').trim()).filter(Boolean); if(!clean.length) return Promise.reject(new Error('No parcel GeoJSON file was resolved for this PIN.')); function tryAt(i,errs){ if(i>=clean.length) return Promise.reject(new Error(`Unable to load parcel GeoJSON. Tried: ${clean.join(', ')}. Last error: ${(errs&&errs[errs.length-1])||'not available'}`)); const file=clean[i]; if(!parcelGeojsonCache[file]) parcelGeojsonCache[file]=fetch(file).then(r=>{ if(!r.ok) throw new Error(`${file} (${r.status})`); return r.json(); }).catch(e=>{ delete parcelGeojsonCache[file]; throw e; }); return parcelGeojsonCache[file].then(gj=>({gj,file})).catch(e=>tryAt(i+1,(errs||[]).concat(e?.message||String(e)))); } return tryAt(0,[]); }
// function featurePinValue(f){ const p=f?.properties||{}; return p.PIN??p.pin??p.ParcelID??p.PARCEL_ID??p.parcel_id??p.ParcelId??p.Parcel_ID??p.id??p.ID; }
// function findParcelFeature(gj,pin,rec){ const feats=Array.isArray(gj?.features)?gj.features:[], key=normalizePINKey(pin); const fid=rec&&typeof rec==='object'?(rec.featureId??rec.id??rec.objectid??rec.OBJECTID):null; if(fid!=null){ const byId=feats.find(f=>String(f?.id??f?.properties?.OBJECTID??f?.properties?.objectid??'').trim()===String(fid).trim()); if(byId) return byId; } return feats.find(f=>normalizePINKey(featurePinValue(f))===key); }
// function setLayerStyleRecursive(layer,style){ if(!layer) return; try{ if(layer.setStyle) layer.setStyle(style); }catch(_){} try{ if(layer.eachLayer) layer.eachLayer(ch=>setLayerStyleRecursive(ch,style)); }catch(_){} }
// function exportPinGeometryToCSV(feature,municipality,pin){ try{ if(!feature||!feature.geometry) return; const geom=feature.geometry; let polys=[]; if(geom.type==='Polygon') polys=[geom.coordinates||[]]; else if(geom.type==='MultiPolygon') polys=geom.coordinates||[]; else return; const rows=[['Municipality','PIN','PolygonIndex','RingIndex','VertexIndex','Easting','Northing','WGS84_Lat_DMS','WGS84_Lon_DMS']]; for(let p=0;p<polys.length;p++){ for(let r=0;r<(polys[p]||[]).length;r++){ for(let i=0;i<((polys[p]||[])[r]||[]).length;i++){ const lon=Number(polys[p][r][i][0]), lat=Number(polys[p][r][i][1]); let en=[NaN,NaN]; try{ en=proj4('EPSG:4326','EPSG:2932',[lon,lat]); }catch(_){} rows.push([municipality||'',pin||'',p+1,r+1,i+1,isFinite(en[0])?Number(en[0].toFixed(3)):'',isFinite(en[1])?Number(en[1].toFixed(3)):'',isFinite(lat)?toCompactDMS(lat,true):'',isFinite(lon)?toCompactDMS(lon,false):'']); } } } const csv=rows.map(r=>r.map(csvCell).join(',')).join('\r\n'); const ts=new Date().toISOString().replace(/[:.]/g,'-'); const fname=`${String(municipality||'Municipality').replace(/[^a-z0-9]+/gi,'_')}_${String(pin||'PIN').replace(/[^a-z0-9]+/gi,'_')}_vertices_QND95_${ts}.csv`; const blob=new Blob([csv],{type:'text/csv;charset=utf-8'}); if(typeof saveAs==='function') saveAs(blob,fname); else{ const url=URL.createObjectURL(blob), a=document.createElement('a'); a.href=url; a.download=fname; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),2000); } }catch(e){ console.error('PIN geometry CSV export failed',e); } }
// function assessParcelFeature(feature, municipality, pin){
//   // PIN assessment uses the same analysis logic as Draw Area / Manual Coordinates:
//   // parcel geometry is used as the assessment footprint; height/ground data comes
//   // from intersected ANSI grid tiles, not from pre-calculated parcel/PIN attributes.
//   if(pinSearchLayer){
//     try{ markers.removeLayer(pinSearchLayer); }catch(_){}
//     try{ map.removeLayer(pinSearchLayer); }catch(_){}
//   }
//
//   const reqHeightM = parseFloat((document.getElementById('reqHeight')||{}).value || '0');
//   const groundLevelRaw = ((document.getElementById('groundLevel')||{}).value || '').trim();
//
//   if(!isFinite(reqHeightM)){
//     alert('Enter a valid Proposed Height AGL value.');
//     setStatus('PIN assessment stopped: invalid Proposed Height AGL.', 'error');
//     return;
//   }
//
//   pinSearchLayer = L.geoJSON(feature, { style:{ weight:2 } }).addTo(markers);
//   markers.bringToFront();
//
//   const intersects = computeIntersectionsTurfGeom(feature.geometry) || [];
//
//   if(!intersects.length){
//     const noHitStyle = { color:'#808080', fillColor:'#808080', weight:2, fillOpacity:0.20 };
//     setLayerStyleRecursive(pinSearchLayer, noHitStyle);
//     pinSearchLayer._printStyle = noHitStyle;
//     const msg = 'PIN geometry was found, but it does not intersect any loaded ANSI grid tile. Assessment cannot be completed.';
//     setStatus(msg, 'error');
//     alert(msg + '\n\nPlease confirm that the ANSI grid GeoJSON layers are loaded and that the parcel geometry is within the grid coverage.');
//     try{ map.fitBounds(pinSearchLayer.getBounds(), { padding:[20,20] }); }catch(_){}
//     window._activeLayer = pinSearchLayer;
//     try{ if(typeof showReturnMainMenuButton === 'function') showReturnMainMenuButton(); }catch(_){}
//     return;
//   }
//
//   const heightValues = intersects
//     .map(m => (m && typeof m.maxHeight === 'number' && isFinite(m.maxHeight)) ? m.maxHeight : NaN)
//     .filter(isFinite);
//
//   if(!heightValues.length){
//     const noHeightStyle = { color:'#808080', fillColor:'#808080', weight:2, fillOpacity:0.20 };
//     setLayerStyleRecursive(pinSearchLayer, noHeightStyle);
//     pinSearchLayer._printStyle = noHeightStyle;
//     const msg = 'PIN geometry intersects grid tile(s), but no numeric Max Allowable Height AMSL was found in the intersected tile attributes.';
//     setStatus(msg, 'error');
//     alert(msg + '\n\nPlease check the grid GeoJSON attribute names/values.');
//     try{ map.fitBounds(pinSearchLayer.getBounds(), { padding:[20,20] }); }catch(_){}
//     window._activeLayer = pinSearchLayer;
//     try{ if(typeof showReturnMainMenuButton === 'function') showReturnMainMenuButton(); }catch(_){}
//     return;
//   }
//
//   const glPick = pickGroundLevel(groundLevelRaw, intersects);
//   const reqHeightAMSL = computeRequestedAMSL(reqHeightM, glPick.value);
//   const criticalMaxAMSL = Math.min.apply(null, heightValues);
//
//   // GREEN = Obstacle Analysis not required; RED = Obstacle Analysis is required.
//   const color = (reqHeightAMSL >= criticalMaxAMSL) ? 'red' : 'green';
//   const resultStyle = { color, fillColor:color, weight:2, fillOpacity:0.25 };
//
//   // Apply and preserve the color for normal map rendering and BrowserPrint cloning.
//   setLayerStyleRecursive(pinSearchLayer, resultStyle);
//   pinSearchLayer._printStyle = resultStyle;
//   try{
//     pinSearchLayer.eachLayer(function(ch){
//       try{ if(ch.setStyle) ch.setStyle(resultStyle); }catch(_){}
//       if(ch && ch.feature){
//         ch.feature.properties = ch.feature.properties || {};
//         ch.feature.properties.color = color;
//         ch.feature.properties.fillColor = color;
//       }
//     });
//   }catch(_){}
//
//   let content = annotatePopup('', reqHeightM, reqHeightAMSL, glPick.value, glPick.source, intersects, color);
//
//   // Clean PIN-specific report header only.
//   const pinHead = `<div><b>Municipality:</b> ${_escapeHtml(municipality || 'Resolved from index')}<br><b>Parcel ID No:</b> ${_escapeHtml(pin)}</div>`;
//   content = content.replace('</div>', '</div>' + pinHead);
//
//   pinSearchLayer._heightMeta = {
//     reqHeightM,
//     reqHeightAMSL,
//     groundLevelUsed: glPick.value,
//     groundLevelSource: glPick.source,
//     criticalMaxAMSL,
//     analysisBasis: 'Intersected ANSI grid tiles; parcel/PIN height attributes ignored'
//   };
//   pinSearchLayer._printMeta = { baseHtml:content, reqHeightM, reqHeightAMSL };
//   pinSearchLayer.bindPopup(content).openPopup();
//   window._activeLayer = pinSearchLayer;
//   try{ if(typeof showReturnMainMenuButton === 'function') showReturnMainMenuButton(); }catch(_){}
//
//   if(color === 'red') exportPinGeometryToCSV(feature, municipality, pin);
//   try{ map.fitBounds(pinSearchLayer.getBounds(), { padding:[20,20] }); }catch(_){}
//
//   setStatus(
//     color === 'red'
//       ? 'Assessment complete: obstacle analysis is required.'
//       : 'Assessment complete: obstacle analysis is not required.',
//     color === 'red' ? 'error' : 'ok'
//   );
// }
//
// function assessPIN(){ const pin=(document.getElementById('pinInput')?.value||'').trim(); if(!pin){ alert('Enter Parcel ID No.'); return; } setStatus('Searching PIN index...','info'); loadPinIndex().then(index=>{ const rec=findPinRecord(index,pin); if(!rec){ setStatus('PIN not found in data/pin_index.json.','error'); alert('PIN not found in parcel index.'); return null; } const candidates=parcelFileCandidates(rec), municipality=resolveMunicipalityName(rec); if(!candidates.length) throw new Error('PIN found, but no parcel GeoJSON file/path or municipality was specified in the index record.'); setStatus('PIN found. Loading parcel geometry...','info'); return loadParcelGeoJSON(candidates).then(result=>({gj:result.gj,rec,file:result.file,municipality})); }).then(ctx=>{ if(!ctx) return; const feature=findParcelFeature(ctx.gj,pin,ctx.rec); if(!feature){ setStatus('PIN index record was found, but the parcel geometry was not found in the referenced file.','error'); alert('PIN exists in index, but parcel geometry was not found in the referenced GeoJSON file. Check that the parcel GeoJSON has a PIN, pin, ParcelID, PARCEL_ID, or parcel_id property.'); return; } assessParcelFeature(feature,ctx.municipality,pin); }).catch(err=>{ console.error('PIN assess failed',err); setStatus('PIN assessment failed. See browser console for exact file path attempted.','error'); alert('PIN assessment failed: '+(err?.message||err)); }); }
// function searchPIN(){ return assessPIN(); }
// ============================================================================
// PIN_ASSESSMENT_DISABLED_BLOCK_END
// ============================================================================
