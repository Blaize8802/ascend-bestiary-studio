/* Standalone browser UI for the headless simulation world engine. */
(function () {
  "use strict";
  const SIM = window.ASCEND_SIMULATION, WORLD = window.ASCEND_SIM_WORLD, STORE = window.ASCEND_SIM_PERSISTENCE, RESOURCES = window.ASCEND_SIM_RESOURCES;
  const $ = id => document.getElementById(id);
  const PRESET_KEY = "ascend_sim_presets_v1", WORLD_KEY = "ascend_sim_world_v1";
  let presetLibrary = WORLD.createPresetLibrary(), world = null, selected = null, zoom = 1, tileW = 22, tileH = 11, originY = 40;
  const canvas = $("worldCanvas"), ctx = canvas.getContext("2d");
  const colors = {
    "temperate-forest":"#47734b","wet-forest":"#315e4c","cold-forest":"#668276","grassland":"#8a9b54",
    "volcanic-ridge":"#8e4a3e","charred-wetland":"#66514b","ashlands":"#77706b","swamp":"#536e55",
    "marsh":"#71815a","desert":"#c5a15d","badlands":"#a77c50","oasis":"#78935c","alpine":"#a2adb0",
    "cloud-forest":"#668a79","highland-meadow":"#8a9d70","lake":"#477e9c","enchanted-grove":"#5d8d72"
  };
  function status(message, saved) { $("saveStatus").textContent = message; $("saveStatus").style.color = saved ? "#a9c7a9" : "#e6c48d"; }
  function loadPresetLibrary() {
    try { const saved = localStorage.getItem(PRESET_KEY); if (saved) { const parsed = JSON.parse(saved); if (parsed && parsed.custom) presetLibrary = parsed; } } catch (_) {}
  }
  function savePresetLibrary() { try { localStorage.setItem(PRESET_KEY, JSON.stringify(presetLibrary)); } catch (_) { status("Preset storage unavailable", false); } }
  function restoreEmbeddedPreset() {
    if (!world || !world.generation || !world.generation.preset_definition) return;
    const id = world.generation.preset_id;
    if (id && !Object.prototype.hasOwnProperty.call(WORLD.PRESETS, id)) {
      presetLibrary.custom = presetLibrary.custom || {};
      if (!presetLibrary.custom[id]) presetLibrary.custom[id] = Object.assign({ name: id }, world.generation.preset_definition);
      savePresetLibrary();
      populatePresets();
    }
    if (id) $("presetSelect").value = id;
  }
  function populatePresets() {
    const select = $("presetSelect"), current = select.value;
    select.innerHTML = "";
    Object.keys(WORLD.PRESETS).forEach(id => select.add(new Option(id.replace(/-/g, " "), id)));
    Object.entries(presetLibrary.custom || {}).forEach(([id, preset]) => select.add(new Option(preset.name || id, id)));
    if ([...select.options].some(option => option.value === current)) select.value = current;
  }
  function makeWorld(options = {}) {
    if (options.name != null) $("worldName").value = String(options.name);
    if (options.width != null) $("worldWidth").value = String(options.width);
    if (options.height != null) $("worldHeight").value = String(options.height);
    if (options.seed != null) $("worldSeed").value = String(options.seed);
    if (options.preset_id && [...$("presetSelect").options].some(item => item.value === options.preset_id)) $("presetSelect").value = options.preset_id;
    const width = Math.max(8, Math.min(128, Number($("worldWidth").value) || 32));
    const height = Math.max(8, Math.min(128, Number($("worldHeight").value) || 32));
    const seed = $("worldSeed").value || "1", presetId = $("presetSelect").value || "temperate-forest";
    world = SIM.createWorld({ name: $("worldName").value || "Untitled World", seed, width, height, preset_id: presetId });
    world.generation.preset_definition = WORLD.getPreset(presetId, presetLibrary);
    WORLD.regenerateTerrain(world, { preset_id: presetId, preset_definition: world.generation.preset_definition, preset_library: presetLibrary });
    RESOURCES.initializeWorldResources(world, { force: true });
    selected = null; status("New world · unsaved", false); render();
  }
  function resize() {
    const rect = canvas.getBoundingClientRect(), dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    canvas.width = Math.round(rect.width * dpr); canvas.height = Math.round(rect.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); render();
  }
  function tileCenter(tile) {
    return { x: canvas.clientWidth / 2 + (tile.x - tile.y) * tileW / 2, y: originY + (tile.x + tile.y) * tileH / 2 - tile.elevation * 3.5 };
  }
  function diamond(x, y, fill, stroke) {
    ctx.beginPath(); ctx.moveTo(x, y - tileH / 2); ctx.lineTo(x + tileW / 2, y); ctx.lineTo(x, y + tileH / 2); ctx.lineTo(x - tileW / 2, y); ctx.closePath();
    ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = stroke || "rgba(10,18,24,.3)"; ctx.lineWidth = .7; ctx.stroke();
  }
  function render() {
    if (!world || !ctx) return;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    ctx.clearRect(0, 0, w, h);
    const fitW = (w - 36) * 2 / (world.map.width + world.map.height + 2);
    const fitH = (h - 60) * 2 / (world.map.width + world.map.height + 12);
    tileW = Math.max(7, Math.min(34, Math.min(fitW, fitH) * zoom)); tileH = tileW * .5;
    originY = Math.max(28, (h - (world.map.width + world.map.height) * tileH / 2) / 2 + world.map.elevation_max * 3.5);
    const tiles = world.map.tiles.slice().sort((a,b) => (a.x+a.y)-(b.x+b.y) || a.y-b.y);
    tiles.forEach(tile => {
      const p = tileCenter(tile), color = colors[tile.biome] || (tile.water ? "#477e9c" : "#68765d");
      if (tile.elevation > 0) {
        ctx.beginPath(); ctx.moveTo(p.x-tileW/2,p.y); ctx.lineTo(p.x,p.y+tileH/2); ctx.lineTo(p.x,p.y+tileH/2+tile.elevation*3.5); ctx.lineTo(p.x-tileW/2,p.y+tile.elevation*3.5); ctx.closePath(); ctx.fillStyle="#263d36"; ctx.fill();
        ctx.beginPath(); ctx.moveTo(p.x+tileW/2,p.y); ctx.lineTo(p.x,p.y+tileH/2); ctx.lineTo(p.x,p.y+tileH/2+tile.elevation*3.5); ctx.lineTo(p.x+tileW/2,p.y+tile.elevation*3.5); ctx.closePath(); ctx.fillStyle="#1b302e"; ctx.fill();
      }
      diamond(p.x,p.y,color,selected && selected.x===tile.x && selected.y===tile.y ? "#ffe09a" : "rgba(5,12,18,.4)");
      if (selected && selected.x===tile.x && selected.y===tile.y) { ctx.lineWidth=2; diamond(p.x,p.y,"rgba(255,224,154,.12)","#ffe09a"); }
    });
    $("tileCount").textContent = String(world.map.tiles.length);
    $("editCount").textContent = String((world.generation.manual_edits || []).length);
    $("elevationRange").textContent = world.map.elevation_min + "–" + world.map.elevation_max;
  }
  function pickTile(px, py) {
    let best = null, bestScore = Infinity;
    world.map.tiles.forEach(tile => {
      const p = tileCenter(tile), dx = Math.abs(px-p.x)/(tileW/2), dy = Math.abs(py-p.y)/(tileH/2), score = dx+dy;
      if (score <= 1.25 && score < bestScore) { best = tile; bestScore = score; }
    });
    return best;
  }
  function showTile(tile) {
    selected = tile ? { x: tile.x, y: tile.y } : null;
    if (!tile) { $("tileDetails").textContent = "Select a tile to inspect its terrain data."; render(); return; }
    const content = world.resources || {};
    const deposits = (content.ore_deposits || []).filter(item => item.x === tile.x && item.y === tile.y);
    const plants = (content.plants || []).filter(item => item.x === tile.x && item.y === tile.y);
    const schools = (content.aquatic_populations || []).filter(item => item.x === tile.x && item.y === tile.y);
    const lines = [
      "Tile " + tile.x + ", " + tile.y,
      "Biome: " + tile.biome,
      "Terrain: " + tile.terrain,
      "Elevation: " + tile.elevation,
      "Temperature: " + tile.temperature_c + " °C",
      "Moisture: " + tile.moisture + " · Fertility: " + tile.fertility,
      "Water: " + (tile.water ? "Yes" : "No"),
      "Renewable nodes: " + (tile.resource_nodes || []).map(n => n.type + " ×" + n.quantity).join(", "),
      "Ore deposits: " + (deposits.length ? deposits.map(item => item.ore_type + " · depth " + item.depth + " · grade " + item.grade + " · remaining " + item.remaining_quantity).join("; ") : "None discovered/generated here"),
      "Plants: " + (plants.length ? plants.map(item => item.form + " · " + item.stage + " · health " + Math.round(item.health * 100) + "%").join("; ") : "None"),
      "Aquatic populations: " + (schools.length ? schools.map(item => item.species_key + " ×" + item.population).join("; ") : "None")
    ];
    $("tileDetails").textContent = lines.join("\n");
    render();
  }
  function editTile(tile) {
    const tool = $("terrainTool").value;
    if (tool === "inspect") { showTile(tile); return; }
    let patch;
    if (tool === "raise") patch = { elevation: Math.min(world.map.elevation_max, tile.elevation + 1) };
    if (tool === "lower") patch = { elevation: Math.max(world.map.elevation_min, tile.elevation - 1) };
    if (tool === "biome") patch = { biome: $("biomeValue").value.trim() || "temperate-forest" };
    if (tool === "water") patch = tile.water ? { water: false, terrain: "soil", biome: "grassland" } : { water: true };
    try { WORLD.applyTerrainEdit(world, { x: tile.x, y: tile.y, patch }); showTile(world.map.tiles[tile.y * world.map.width + tile.x]); status("Terrain edited · unsaved", false); }
    catch (error) { status(error.message, false); }
  }
  function saveWorld() {
    try { const result = STORE.saveToStorage(localStorage, WORLD_KEY, world); status("Saved · " + result.bytes.toLocaleString() + " characters", true); }
    catch (error) { status("Save failed: " + error.message, false); }
  }
  function exportWorld() {
    try { const blob = new Blob([STORE.serializeWorld(world)], { type: "application/json" }), url = URL.createObjectURL(blob), link = document.createElement("a"); link.href=url; link.download=(world.name || "ascend-world").toLowerCase().replace(/[^a-z0-9]+/g,"-")+".json"; link.click(); URL.revokeObjectURL(url); status("World exported", true); }
    catch (error) { status("Export failed: " + error.message, false); }
  }
  function importWorld(file) {
    const reader = new FileReader();
    reader.onload = () => { try { const result = STORE.deserializeWorld(String(reader.result)); world=result.world; restoreEmbeddedPreset(); $("worldName").value=world.name; $("worldWidth").value=world.map.width; $("worldHeight").value=world.map.height; $("worldSeed").value=world.seed; $("presetSelect").value=world.generation.preset_id; selected=null; status(result.migrated ? "Imported and migrated to current schema" : "World imported · unsaved", false); render(); } catch(error) { status("Import failed: "+error.message,false); } };
    reader.readAsText(file);
  }
  $("generateWorld").addEventListener("click", makeWorld);
  $("saveWorld").addEventListener("click", saveWorld);
  $("exportWorld").addEventListener("click", exportWorld);
  $("importWorld").addEventListener("change", event => { if(event.target.files && event.target.files[0]) importWorld(event.target.files[0]); event.target.value=""; });
  $("deletePreset").addEventListener("click", () => { const id=$("presetSelect").value; if(WORLD.deletePreset(presetLibrary,id)){savePresetLibrary();populatePresets();$("presetSelect").value="temperate-forest";status("Custom preset deleted",true);}else{status("Built-in presets cannot be deleted",false);} });
  $("savePreset").addEventListener("click", () => {
    try {
      const id = WORLD.savePreset(presetLibrary, $("customPresetId").value, { name:$("customPresetName").value, temperature:Number($("presetTemperature").value), moisture:Number($("presetMoisture").value), fertility:Number($("presetFertility").value), style:$("presetStyle").value });
      savePresetLibrary(); populatePresets(); $("presetSelect").value=id; status("Preset saved · available for future worlds", true);
    } catch(error) { status("Preset not saved: "+error.message,false); }
  });
  $("zoomIn").addEventListener("click",()=>{zoom=Math.min(2.5,zoom*1.15);render();});
  $("zoomOut").addEventListener("click",()=>{zoom=Math.max(.45,zoom/1.15);render();});
  $("fitMap").addEventListener("click",()=>{zoom=1;render();});
  canvas.addEventListener("click", event => {
    if (!world) return;
    const rect = canvas.getBoundingClientRect(), tile = pickTile(event.clientX - rect.left, event.clientY - rect.top);
    if (!tile) return;
    if ($("terrainTool").value === "spawn-region") {
      if (window.ASCEND_SIM_SPECIES && typeof window.ASCEND_SIM_SPECIES.markSpawnTile === "function") window.ASCEND_SIM_SPECIES.markSpawnTile(tile);
      else status("Open the Species Manager and select a species before painting a spawn region", false);
      return;
    }
    editTile(tile);
  });
  window.addEventListener("resize",resize);
  window.ASCEND_SIM_EDITOR = Object.freeze({
    getWorld: () => world,
    getSelectedTile: () => selected ? Object.assign({}, selected) : null,
    saveWorld,
    render,
    markUnsaved: message => status(message || "World changed · unsaved", false),
    createWorld: options => { makeWorld(options || {}); return world; }
  });
  loadPresetLibrary(); populatePresets();
  try { const restored=STORE.loadFromStorage(localStorage,WORLD_KEY); if(restored){world=restored.world;$("worldName").value=world.name;$("worldWidth").value=world.map.width;$("worldHeight").value=world.map.height;$("worldSeed").value=world.seed;restoreEmbeddedPreset();$("presetSelect").value=world.generation.preset_id;status(restored.migrated?"Loaded and migrated save":"Loaded saved world",true);} } catch(error){status("Saved world could not load: "+error.message,false);}
  if(!world)status("Start the new-world setup wizard to create your first world.", false);
  resize();
})();
