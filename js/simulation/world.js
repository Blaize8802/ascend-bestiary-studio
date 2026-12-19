/* Deterministic 2.5D terrain generation and non-destructive manual edit overlays. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.ASCEND_SIM_WORLD = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const PRESETS = Object.freeze({
    "temperate-forest": { temperature: 15, moisture: 0.08, fertility: 0.12, style: "forest" },
    "volcanic": { temperature: 28, moisture: -0.2, fertility: -0.12, style: "volcanic" },
    "swamp": { temperature: 21, moisture: 0.3, fertility: 0.08, style: "swamp" },
    "arid-desert": { temperature: 31, moisture: -0.38, fertility: -0.2, style: "desert" },
    "highlands": { temperature: 7, moisture: 0.02, fertility: -0.04, style: "highlands" }
  });
  const EDITABLE_FIELDS = new Set(["elevation", "biome", "terrain", "moisture", "temperature_c", "fertility", "water", "resource_nodes"]);
  const PRESET_STYLES = new Set(["forest", "volcanic", "swamp", "desert", "highlands"]);
  function normalizePreset(definition) {
    if (!definition || typeof definition !== "object") throw new TypeError("A preset definition is required.");
    const style = String(definition.style || "forest");
    if (!PRESET_STYLES.has(style)) throw new TypeError("Unsupported world preset style: " + style);
    const number = (key, fallback, min, max) => {
      const value = Number(definition[key] == null ? fallback : definition[key]);
      if (!Number.isFinite(value) || value < min || value > max) throw new RangeError("Preset " + key + " must be between " + min + " and " + max + ".");
      return value;
    };
    return { temperature: number("temperature", 15, -50, 60), moisture: number("moisture", 0, -1, 1), fertility: number("fertility", 0, -1, 1), style };
  }
  function createPresetLibrary() { return { built_in: clone(PRESETS), custom: {} }; }
  function savePreset(library, id, definition) {
    if (!library || typeof library !== "object") throw new TypeError("A preset library is required.");
    const key = String(id || "").trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "");
    if (!key || key.length > 48 || Object.prototype.hasOwnProperty.call(PRESETS, key)) throw new Error("Choose a unique custom preset ID (built-in IDs are reserved).");
    const normalized = normalizePreset(definition);
    library.custom = library.custom || {};
    library.custom[key] = Object.assign({ name: String(definition.name || key).trim().slice(0, 64) }, normalized);
    return key;
  }
  function deletePreset(library, id) {
    if (!library || !library.custom || !Object.prototype.hasOwnProperty.call(library.custom, id)) return false;
    delete library.custom[id]; return true;
  }
  function getPreset(id, library) {
    if (library && library.custom && library.custom[id]) return normalizePreset(library.custom[id]);
    return PRESETS[id] ? clone(PRESETS[id]) : clone(PRESETS["temperate-forest"]);
  }

  function clone(value) { return value == null ? value : JSON.parse(JSON.stringify(value)); }
  function clamp(n, min, max) { return Math.max(min, Math.min(max, n)); }
  function hash(value) {
    let h = 2166136261;
    const s = String(value);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function smooth(t) { return t * t * (3 - 2 * t); }
  function lattice(seed, x, y, channel) { return hash(seed + "|" + x + "|" + y + "|" + channel) / 4294967295; }
  function valueNoise(x, y, scale, seed, channel) {
    const gx = x / scale, gy = y / scale;
    const x0 = Math.floor(gx), y0 = Math.floor(gy), tx = smooth(gx - x0), ty = smooth(gy - y0);
    const a = lattice(seed, x0, y0, channel), b = lattice(seed, x0 + 1, y0, channel);
    const c = lattice(seed, x0, y0 + 1, channel), d = lattice(seed, x0 + 1, y0 + 1, channel);
    const top = a + (b - a) * tx, bottom = c + (d - c) * tx;
    return top + (bottom - top) * ty;
  }
  function field(x, y, seed, channel) {
    return valueNoise(x, y, 13, seed, channel) * 0.7 + valueNoise(x, y, 5, seed, channel + "-detail") * 0.3;
  }
  function classify(style, elevation, maxElevation, moisture, temperature, water) {
    if (water) return "lake";
    const high = elevation >= maxElevation * 0.72;
    if (style === "volcanic") return high ? "volcanic-ridge" : moisture > 0.55 ? "charred-wetland" : "ashlands";
    if (style === "swamp") return moisture > 0.62 ? "swamp" : moisture > 0.42 ? "marsh" : "wet-forest";
    if (style === "desert") return moisture > 0.58 ? "oasis" : high ? "badlands" : "desert";
    if (style === "highlands") return high ? "alpine" : moisture > 0.55 ? "cloud-forest" : "highland-meadow";
    if (temperature < 0) return "cold-forest";
    if (moisture > 0.72) return "wet-forest";
    if (moisture < 0.28) return "grassland";
    return "temperate-forest";
  }
  function terrainFor(biome, elevation, water) {
    if (water) return "water";
    if (biome.includes("volcanic") || biome === "ashlands") return "ash";
    if (biome === "desert" || biome === "badlands") return "sand";
    if (biome === "swamp" || biome === "marsh") return "mud";
    if (elevation >= 6) return "rock";
    return biome === "grassland" || biome === "highland-meadow" ? "grass" : "soil";
  }
  function resourcesFor(biome, elevation, moisture, fertility, seed, x, y) {
    const nodes = [];
    const roll = lattice(seed, x, y, "resources");
    if (fertility > 0.48 && moisture > 0.32 && roll > 0.24) {
      const quantity = 2 + Math.floor(roll * 5);
      nodes.push({ type: "vegetation", quantity, max_quantity: quantity, renewable: true, regeneration_per_day: 0.45 });
    }
    if (elevation >= 5 && roll > 0.38) {
      const quantity = 1 + Math.floor(roll * 4);
      nodes.push({ type: "stone", quantity, renewable: false });
    }
    if (["swamp", "marsh", "wet-forest", "oasis"].includes(biome) && roll > 0.68) {
      const quantity = 1 + Math.floor(roll * 3);
      nodes.push({ type: "herbs", quantity, max_quantity: quantity, renewable: true, regeneration_per_day: 0.16 });
    }
    if (["volcanic-ridge", "ashlands"].includes(biome) && roll > 0.72) {
      const quantity = 1 + Math.floor(roll * 3);
      nodes.push({ type: "sulfur", quantity, renewable: false });
    }
    return nodes;
  }
  function generateTerrain(world, options = {}) {
    if (!world || !world.map || !Number.isInteger(world.map.width) || !Number.isInteger(world.map.height)) throw new TypeError("A world with integer map dimensions is required.");
    const width = world.map.width, height = world.map.height;
    if (width < 1 || height < 1 || width * height > 262144) throw new RangeError("World dimensions exceed terrain generation limits.");
    const presetId = String(options.preset_id || world.generation?.preset_id || "temperate-forest");
    const preset = options.preset_definition ? normalizePreset(options.preset_definition) : (world.generation?.preset_definition ? normalizePreset(world.generation.preset_definition) : getPreset(presetId, options.preset_library));
    const seed = options.seed == null ? (world.generation?.seed ?? world.seed ?? 1) : options.seed;
    const minElevation = Number.isFinite(world.map.elevation_min) ? world.map.elevation_min : 0;
    const maxElevation = Number.isFinite(world.map.elevation_max) ? world.map.elevation_max : 8;
    const elevationSpan = Math.max(1, maxElevation - minElevation);
    const tiles = [];
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const elevationNoise = field(x, y, seed, "elevation");
        const moistureNoise = field(x, y, seed, "moisture");
        const temperatureNoise = field(x, y, seed, "temperature");
        const waterNoise = lattice(seed, Math.floor(x / 3), Math.floor(y / 3), "water");
        const elevation = clamp(Math.round(minElevation + elevationNoise * elevationSpan), minElevation, maxElevation);
        const moisture = clamp(moistureNoise + preset.moisture + (0.5 - elevationNoise) * 0.12, 0, 1);
        const temperature = preset.temperature - elevation * 1.65 + (temperatureNoise - 0.5) * 12;
        const water = elevation <= minElevation + 1 && moisture > 0.72 && waterNoise > 0.62;
        const fertility = clamp(0.42 + (moisture - 0.5) * 0.48 + preset.fertility - Math.max(0, elevation - 4) * 0.045, 0, 1);
        const biome = classify(preset.style, elevation, maxElevation, moisture, temperature, water);
        tiles.push({
          x, y, elevation, biome,
          terrain: terrainFor(biome, elevation, water),
          moisture: Number(moisture.toFixed(3)),
          temperature_c: Number(temperature.toFixed(1)),
          fertility: Number(fertility.toFixed(3)),
          water,
          resource_nodes: resourcesFor(biome, elevation, moisture, fertility, seed, x, y)
        });
      }
    }
    return tiles;
  }
  function tileIndex(world, x, y) { return y * world.map.width + x; }
  function applyPatch(tile, patch, world) {
    Object.entries(patch || {}).forEach(([key, value]) => {
      if (!EDITABLE_FIELDS.has(key)) throw new Error("Terrain field cannot be edited: " + key);
      if (key === "elevation") tile.elevation = clamp(Math.round(Number(value) || 0), world.map.elevation_min, world.map.elevation_max);
      else if (key === "moisture" || key === "fertility") tile[key] = Number(clamp(Number(value) || 0, 0, 1).toFixed(3));
      else if (key === "temperature_c") tile.temperature_c = Number(clamp(Number(value) || 0, -100, 100).toFixed(1));
      else if (key === "water") tile.water = Boolean(value);
      else if (key === "biome" || key === "terrain") {
        if (typeof value !== "string" || !value.trim()) throw new TypeError(key + " must be a non-empty string.");
        tile[key] = value.trim().slice(0, 64);
      } else if (key === "resource_nodes") {
        if (!Array.isArray(value)) throw new TypeError("resource_nodes must be an array.");
        tile.resource_nodes = clone(value);
      }
    });
    if (tile.water) tile.terrain = "water";
    return tile;
  }
  function regenerateTerrain(world, options = {}) {
    if (!world || !world.map || !world.generation) throw new TypeError("A complete world state is required.");
    const generated = generateTerrain(world, options);
    world.map.generated_tiles = generated;
    world.map.tiles = clone(generated);
    (world.generation.manual_edits || []).forEach(edit => {
      if (edit.x < 0 || edit.y < 0 || edit.x >= world.map.width || edit.y >= world.map.height) return;
      const index = tileIndex(world, edit.x, edit.y);
      const nextTile = clone(world.map.tiles[index]);
      applyPatch(nextTile, edit.patch, world);
      world.map.tiles[index] = nextTile;
    });
    return world.map.tiles;
  }
  function applyTerrainEdit(world, edit) {
    if (!world || !world.map || !Array.isArray(world.map.tiles) || world.map.tiles.length !== world.map.width * world.map.height) {
      throw new Error("Generate terrain before applying manual edits.");
    }
    const x = Number(edit && edit.x), y = Number(edit && edit.y);
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= world.map.width || y >= world.map.height) {
      throw new RangeError("Terrain edit coordinates are outside the world bounds.");
    }
    if (!edit.patch || typeof edit.patch !== "object" || Array.isArray(edit.patch) || !Object.keys(edit.patch).length) {
      throw new TypeError("Terrain edit requires a non-empty patch object.");
    }
    const record = {
      edit_id: String(edit.edit_id || "terrain-edit-" + ((world.generation.manual_edits || []).length + 1)),
      x, y, patch: clone(edit.patch),
      created_at_tick: Math.max(0, Number(world.tick) || 0)
    };
    const index = tileIndex(world, x, y);
    const tile = clone(world.map.tiles[index]);
    applyPatch(tile, record.patch, world);
    world.map.tiles[index] = tile;
    world.generation.manual_edits = world.generation.manual_edits || [];
    world.generation.manual_edits.push(record);
    return tile;
  }
  function validateTerrain(world) {
    const errors = [];
    if (!world || !world.map) return { valid: false, errors: ["World map is missing."] };
    const expected = world.map.width * world.map.height;
    if (!Array.isArray(world.map.tiles) || world.map.tiles.length !== expected) errors.push("Generated tile count does not match world dimensions.");
    const coords = new Set();
    (world.map.tiles || []).forEach(tile => {
      const key = tile.x + "," + tile.y;
      if (coords.has(key)) errors.push("Duplicate terrain coordinate: " + key);
      coords.add(key);
      if (tile.x < 0 || tile.y < 0 || tile.x >= world.map.width || tile.y >= world.map.height) errors.push("Terrain tile outside map bounds: " + key);
      if (tile.elevation < world.map.elevation_min || tile.elevation > world.map.elevation_max) errors.push("Terrain elevation outside configured bounds: " + key);
      if (tile.moisture < 0 || tile.moisture > 1 || tile.fertility < 0 || tile.fertility > 1) errors.push("Terrain climate value outside 0..1: " + key);
    });
    return { valid: errors.length === 0, errors };
  }

  return Object.freeze({ PRESETS: clone(PRESETS), createPresetLibrary, savePreset, deletePreset, getPreset, generateTerrain, regenerateTerrain, applyTerrainEdit, validateTerrain });
});
