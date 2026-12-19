/* Persistent deterministic world resources: ore deposits, plants, and aquatic populations. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.ASCEND_SIM_RESOURCES = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const VERSION = 1;
  const ORES = Object.freeze([
    { type: "copper", host: ["rock", "soil"], rarity: 0.30, depth: [0, 4], products: ["copper_ore"] },
    { type: "tin", host: ["rock"], rarity: 0.22, depth: [0, 5], products: ["tin_ore"] },
    { type: "iron", host: ["rock", "ash"], rarity: 0.28, depth: [1, 7], products: ["iron_ore"] },
    { type: "silver", host: ["rock"], rarity: 0.12, depth: [2, 8], products: ["silver_ore"] },
    { type: "gold", host: ["rock", "sand"], rarity: 0.08, depth: [1, 7], products: ["gold_ore"] },
    { type: "sulfur", host: ["ash", "rock"], rarity: 0.18, depth: [0, 5], products: ["sulfur"] },
    { type: "mithril", host: ["rock"], rarity: 0.035, depth: [4, 12], products: ["mithril_ore"] },
    { type: "adamantine", host: ["rock"], rarity: 0.018, depth: [6, 18], products: ["adamantine_ore"] },
    { type: "mana_crystal", host: ["rock", "ash"], rarity: 0.045, depth: [2, 14], products: ["mana_crystal"] }
  ]);
  const PLANT_TYPES = Object.freeze({
    tree: { stages: ["seed", "seedling", "sapling", "mature", "old_growth", "dead"], products: ["wood", "leaves", "seeds"], growth: 0.12 },
    shrub: { stages: ["seed", "seedling", "young", "mature", "old", "dead"], products: ["berries", "branches", "leaves"], growth: 0.24 },
    herb: { stages: ["seed", "germinating", "young", "mature", "flowering", "dead"], products: ["herbs", "leaves", "seeds"], growth: 0.42 },
    grass: { stages: ["seed", "sprout", "growing", "mature", "dormant", "dead"], products: ["fiber", "seeds"], growth: 0.6 },
    fungus: { stages: ["spore", "mycelium", "fruiting", "mature", "dormant", "dead"], products: ["fungi", "spores"], growth: 0.34 }
  });
  function finite(value, fallback) { const n = Number(value); return Number.isFinite(n) ? n : fallback; }
  function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
  function round(value) { return Number(value.toFixed(4)); }
  function hash(value) {
    let h = 2166136261; const s = String(value);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function roll(seed, key) { return hash(String(seed) + "|" + key) / 4294967295; }
  function event(world, type, data) {
    world.events = Array.isArray(world.events) ? world.events : [];
    const record = Object.assign({
      event_id: "resource-" + hash([world.world_id, world.tick, type, world.events.length].join("|")).toString(36),
      type, tick: Math.max(0, Math.floor(finite(world.tick, 0)))
    }, data || {});
    world.events.push(record); return record;
  }
  function tileAt(world, x, y) {
    if (!world || !world.map || !Array.isArray(world.map.tiles)) return null;
    const tx = Math.floor(Number(x)), ty = Math.floor(Number(y));
    if (!Number.isInteger(tx) || !Number.isInteger(ty) || tx < 0 || ty < 0 || tx >= world.map.width || ty >= world.map.height) return null;
    return world.map.tiles.find(tile => tile && tile.x === tx && tile.y === ty) || null;
  }
  function createResourceState() {
    return { version: VERSION, initialized: false, ore_deposits: [], plants: [], aquatic_populations: [], inventories: {}, discoveries: {} };
  }
  function plantForm(tile, seed, x, y) {
    const biome = String(tile.biome || "").toLowerCase(), r = roll(seed, "plant-form:" + x + ":" + y);
    if (/forest|grove|woodland|jungle/.test(biome)) return r < 0.58 ? "tree" : r < 0.82 ? "shrub" : "herb";
    if (/swamp|marsh|wetland/.test(biome)) return r < 0.25 ? "tree" : r < 0.62 ? "herb" : "fungus";
    if (/volcanic|ash/.test(biome)) return r < 0.18 ? "tree" : r < 0.62 ? "herb" : "fungus";
    if (/desert|badland/.test(biome)) return r < 0.18 ? "tree" : r < 0.7 ? "shrub" : "herb";
    return r < 0.15 ? "tree" : r < 0.42 ? "shrub" : r < 0.82 ? "grass" : "herb";
  }
  function oreForTile(tile, seed, x, y, catalog) {
    const host = String(tile.terrain || "soil").toLowerCase();
    const candidates = catalog.filter(ore => (ore.host || ["rock"]).includes(host) || (host === "soil" && ore.type === "copper"));
    if (!candidates.length) return null;
    const depth = Math.max(0, Math.floor(finite(tile.elevation, 0) * 0.8 + roll(seed, "depth:" + x + ":" + y) * 5));
    const eligible = candidates.filter(ore => depth >= ore.depth[0] && depth <= ore.depth[1]);
    if (!eligible.length) return null;
    const total = eligible.reduce((sum, ore) => sum + ore.rarity, 0);
    let pick = roll(seed, "ore:" + x + ":" + y) * total;
    for (const ore of eligible) { pick -= ore.rarity; if (pick <= 0) return { ore, depth }; }
    return { ore: eligible[eligible.length - 1], depth };
  }
  function initializeWorldResources(world, options = {}) {
    if (!world || !world.map || !Array.isArray(world.map.tiles)) throw new TypeError("Generated world terrain is required.");
    if (world.resources && world.resources.initialized && options.force !== true) return world.resources;
    const seed = options.seed == null ? (world.generation && world.generation.seed != null ? world.generation.seed : world.seed) : options.seed;
    const catalog = Array.isArray(options.ore_catalog) && options.ore_catalog.length ? options.ore_catalog : ORES;
    const state = world.resources && options.force !== true ? world.resources : createResourceState();
    if (!Array.isArray(state.ore_deposits)) state.ore_deposits = [];
    if (!Array.isArray(state.plants)) state.plants = [];
    if (!Array.isArray(state.aquatic_populations)) state.aquatic_populations = [];
    state.inventories = state.inventories || {};
    state.discoveries = state.discoveries || {};
    let plantCount = 0, depositCount = 0, aquaticCount = 0;
    const tiles = world.map.tiles;
    const byCoord = new Map(tiles.map(tile => [tile.x + "," + tile.y, tile]));
    tiles.forEach(tile => {
      const x = tile.x, y = tile.y, key = x + "," + y;
      const geology = roll(seed, "geology:" + Math.floor(x / 6) + ":" + Math.floor(y / 6));
      const veinChance = roll(seed, "vein-presence:" + Math.floor(x / 6) + ":" + Math.floor(y / 6));
      const host = String(tile.terrain || "").toLowerCase();
      if (!tile.water && ["rock", "ash", "sand"].includes(host) && veinChance > 0.55 && roll(seed, "vein-tile:" + key) > 0.76) {
        const selected = oreForTile(tile, seed, x, y, catalog);
        if (selected) {
          const veinId = "vein-" + hash([seed, Math.floor(x / 6), Math.floor(y / 6), selected.ore.type].join("|")).toString(36);
          const grade = round(clamp(0.35 + geology * 0.55 + selected.depth * 0.008, 0.1, 1));
          const amount = Math.max(8, Math.floor((12 + roll(seed, "ore-amount:" + key) * 90) * grade));
          state.ore_deposits.push({
            deposit_id: "deposit-" + hash([seed, key, selected.ore.type].join("|")).toString(36),
            vein_id: veinId, ore_type: selected.ore.type, host_rock: host, x, y,
            depth: selected.depth, grade, quality: round(clamp(grade * (0.85 + roll(seed, "ore-quality:" + key) * 0.3), 0.05, 1)),
            initial_quantity: amount, remaining_quantity: amount, work_required: Math.max(2, Math.round(8 / grade)),
            exhausted: false, discovered_by: [], products: (selected.ore.products || [selected.ore.type + "_ore"]).slice()
          });
          depositCount++;
        }
      }
      if (tile.water) {
        if (roll(seed, "aquatic:" + key) > 0.68) {
          const species = /ocean|sea|coast/.test(String(tile.biome || "")) ? "coastal-fish" : "freshwater-fish";
          const population = 12 + Math.floor(roll(seed, "school-size:" + key) * 65);
          state.aquatic_populations.push({
            population_id: "school-" + hash([seed, key, species].join("|")).toString(36),
            species_key: species, x, y, population, carrying_capacity: population + 25,
            reproduction_rate_per_day: 0.08, migration_group: "shoal-" + hash([seed, key].join("|")).toString(36),
            last_catch_tick: null, catch_history: []
          });
          aquaticCount++;
        }
        return;
      }
      const biome = String(tile.biome || "").toLowerCase();
      const density = /forest|grove|woodland|jungle/.test(biome) ? 0.58 : /swamp|marsh|wetland/.test(biome) ? 0.48 : /desert|badland/.test(biome) ? 0.12 : 0.28;
      if (roll(seed, "plant-density:" + key) > density || finite(tile.fertility, 0.5) < 0.08) return;
      const form = plantForm(tile, seed, x, y), definition = PLANT_TYPES[form];
      const stages = definition.stages;
      const mature = roll(seed, "plant-age:" + key) > 0.48;
      const stageIndex = mature ? Math.min(stages.length - 2, 2 + Math.floor(roll(seed, "plant-stage:" + key) * Math.max(1, stages.length - 3))) : 1;
      const plantId = "plant-" + hash([seed, key, form].join("|")).toString(36);
      const age = Math.floor(roll(seed, "plant-age-days:" + key) * (mature ? 1200 : 90));
      state.plants.push({
        plant_id: plantId, species_key: "wild-" + form, form, x, y, z: finite(tile.elevation, 0),
        stage: stages[stageIndex], stage_index: stageIndex, age_days: age, growth_progress: roll(seed, "growth:" + key),
        health: 0.75 + roll(seed, "plant-health:" + key) * 0.25, source: "natural",
        footprint: form === "tree" ? { width: 2, height: 2, canopy_radius: 1, root_radius: 1 } : { width: 1, height: 1 },
        products: definition.products.slice(), harvest_count: 0, seed_bank: 1 + Math.floor(roll(seed, "seed-bank:" + key) * 4)
      });
      plantCount++;
    });
    state.initialized = true;
    state.seed = seed;
    state.generated_counts = { plants: plantCount, ore_deposits: depositCount, aquatic_populations: aquaticCount };
    world.resources = state;
    return state;
  }
  function advanceWorldResources(world, options = {}) {
    if (!world || !world.map || !Array.isArray(world.map.tiles)) throw new TypeError("A world with generated terrain is required.");
    if (!world.resources || !world.resources.initialized) initializeWorldResources(world);
    const days = finite(options.days, 1);
    if (days < 0 || days > 10000) throw new RangeError("Resource ecology days must be between 0 and 10000.");
    const totals = { plants_grown: 0, plants_damaged: 0, aquatic_growth: 0, seeded_plants: 0 };
    if (!days) return totals;
    const tiles = new Map(world.map.tiles.map(tile => [tile.x + "," + tile.y, tile]));
    const plants = world.resources.plants;
    plants.forEach(plant => {
      if (!plant || plant.stage === "dead") return;
      const tile = tiles.get(plant.x + "," + plant.y);
      if (!tile) return;
      const moisture = clamp(finite(tile.moisture, 0.5), 0, 1), fertility = clamp(finite(tile.fertility, 0.5), 0, 1);
      const temperature = finite(tile.temperature_c, 15);
      const tempFactor = clamp(1 - Math.abs(temperature - 18) / 55, 0.08, 1);
      const healthFactor = clamp(finite(plant.health, 1), 0, 1);
      const growth = PLANT_TYPES[plant.form] || PLANT_TYPES.herb;
      const environment = (0.2 + moisture * 0.8) * (0.2 + fertility * 0.8) * tempFactor * healthFactor;
      plant.growth_progress = round(finite(plant.growth_progress, 0) + growth.growth * environment * days);
      plant.age_days = round(finite(plant.age_days, 0) + days);
      while (plant.growth_progress >= 1 && plant.stage_index < growth.stages.length - 2) {
        plant.growth_progress = round(plant.growth_progress - 1);
        plant.stage_index++;
        plant.stage = growth.stages[plant.stage_index];
        totals.plants_grown++;
      }
      if (environment < 0.12) {
        plant.health = round(clamp(healthFactor - 0.015 * days, 0, 1));
        if (plant.health <= 0) { plant.stage = "dead"; plant.stage_index = growth.stages.length - 1; totals.plants_damaged++; }
      }
    });
    world.resources.aquatic_populations.forEach(school => {
      const before = Math.max(0, finite(school.population, 0));
      const cap = Math.max(before, finite(school.carrying_capacity, before));
      const rate = Math.max(0, finite(school.reproduction_rate_per_day, 0.08));
      const after = Math.min(cap, before + before * rate * days);
      school.population = Math.floor(after);
      totals.aquatic_growth += school.population - before;
    });
    // Seed spread is local, deterministic, and bounded; new plants are not added while iterating.
    const newborns = [];
    plants.forEach(plant => {
      if (!plant || plant.stage === "dead" || plant.stage_index < 2 || finite(plant.seed_bank, 0) <= 0) return;
      const chance = Math.min(0.35, 0.015 * days * finite(plant.seed_bank, 1));
      if (roll(world.seed + "|" + world.tick, "spread:" + plant.plant_id) >= chance) return;
      const offsets = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1]];
      const offset = offsets[hash(plant.plant_id + "|" + world.tick) % offsets.length];
      const tile = tiles.get((plant.x + offset[0]) + "," + (plant.y + offset[1]));
      if (!tile || tile.water || finite(tile.fertility, 0) < 0.12 || plants.length + newborns.length >= 50000) return;
      if (plants.some(existing => existing.x === tile.x && existing.y === tile.y && existing.stage !== "dead")) return;
      const form = plant.form, def = PLANT_TYPES[form];
      const id = "plant-" + hash([world.seed, plant.plant_id, world.tick, tile.x, tile.y].join("|")).toString(36);
      newborns.push({
        plant_id: id, species_key: plant.species_key, form, x: tile.x, y: tile.y, z: finite(tile.elevation, 0),
        stage: def.stages[1], stage_index: 1, age_days: 0, growth_progress: 0,
        health: 1, source: "natural_seed", footprint: form === "tree" ? { width: 2, height: 2, canopy_radius: 1, root_radius: 1 } : { width: 1, height: 1 },
        products: plant.products.slice(), harvest_count: 0, seed_bank: 0
      });
      plant.seed_bank = Math.max(0, plant.seed_bank - 1);
    });
    if (newborns.length) { plants.push(...newborns); totals.seeded_plants = newborns.length; }
    return totals;
  }

  function validateWorldResources(world) {
    const errors = [], state = world && world.resources;
    if (!state) return { valid: true, errors };
    if (!state || typeof state !== "object" || Array.isArray(state)) return { valid: false, errors: ["resources must be an object."] };
    if (state.version !== VERSION) errors.push("resources.version is unsupported.");
    if (!world.map || !Number.isInteger(world.map.width) || !Number.isInteger(world.map.height)) return { valid: false, errors: errors.concat("Resource validation requires valid world map dimensions.") };
    ["ore_deposits", "plants", "aquatic_populations"].forEach(key => {
      if (!Array.isArray(state[key])) errors.push("resources." + key + " must be an array.");
    });
    const uniqueIds = (items, field, label) => {
      const seen = new Set();
      (Array.isArray(items) ? items : []).forEach(item => {
        const id = item && String(item[field] || "");
        if (!id) errors.push(label + " entries require " + field + ".");
        else if (seen.has(id)) errors.push(label + " contains duplicate " + field + ": " + id);
        else seen.add(id);
      });
    };
    uniqueIds(state.ore_deposits, "deposit_id", "ore deposits");
    uniqueIds(state.plants, "plant_id", "plants");
    uniqueIds(state.aquatic_populations, "population_id", "aquatic populations");
    const inBounds = item => Number.isInteger(item.x) && Number.isInteger(item.y) && item.x >= 0 && item.y >= 0 &&
      item.x < world.map.width && item.y < world.map.height;
    (Array.isArray(state.ore_deposits) ? state.ore_deposits : []).forEach(deposit => {
      if (!inBounds(deposit)) errors.push("Ore deposit is outside world bounds.");
      const initial = finite(deposit.initial_quantity, -1), remaining = finite(deposit.remaining_quantity, -1);
      if (initial < 0 || remaining < 0 || remaining > initial) errors.push("Ore deposit quantity is invalid.");
      if (!(finite(deposit.quality, -1) >= 0 && finite(deposit.quality, 2) <= 1)) errors.push("Ore deposit quality must be between 0 and 1.");
    });
    (Array.isArray(state.plants) ? state.plants : []).forEach(plant => {
      if (!inBounds(plant)) errors.push("Plant is outside world bounds.");
      if (!PLANT_TYPES[plant.form] || !PLANT_TYPES[plant.form].stages.includes(plant.stage)) errors.push("Plant form or life stage is invalid.");
      if (finite(plant.health, -1) < 0 || finite(plant.health, 2) > 1) errors.push("Plant health must be between 0 and 1.");
    });
    (Array.isArray(state.aquatic_populations) ? state.aquatic_populations : []).forEach(school => {
      if (!inBounds(school)) errors.push("Aquatic population is outside world bounds.");
      if (finite(school.population, -1) < 0 || finite(school.carrying_capacity, -1) < school.population) errors.push("Aquatic population count is invalid.");
    });
    if (!state.inventories || typeof state.inventories !== "object" || Array.isArray(state.inventories)) errors.push("Resource inventories must be an object.");
    return { valid: errors.length === 0, errors };
  }

  function inventoryFor(world, ownerId) {
    const key = String(ownerId || "world");
    world.resources.inventories[key] = world.resources.inventories[key] || {};
    return world.resources.inventories[key];
  }
  function addInventory(world, ownerId, item, quantity, quality) {
    const inventory = inventoryFor(world, ownerId), key = String(item);
    inventory[key] = inventory[key] || { quantity: 0, quality: finite(quality, 1), provenance: [] };
    inventory[key].quantity = round(inventory[key].quantity + quantity);
    inventory[key].quality = Math.min(inventory[key].quality, finite(quality, 1));
    return inventory[key];
  }
  function prospectOre(world, x, y, options = {}) {
    if (!world || !world.resources || !world.resources.initialized) throw new Error("World resources have not been initialized.");
    const observer = String(options.observer_id || "player");
    const radius = clamp(Math.floor(finite(options.radius, 1)), 0, 12);
    const skill = clamp(finite(options.skill, 0), 0, 100), tool = clamp(finite(options.tool_quality, 0), 0, 1);
    const sense = clamp(finite(options.species_sense, 0), 0, 1);
    const confidence = round(clamp(0.2 + skill / 180 + tool * 0.25 + sense * 0.25, 0.1, 0.98));
    const found = [];
    world.resources.ore_deposits.forEach(deposit => {
      if (Math.abs(deposit.x - x) + Math.abs(deposit.y - y) > radius) return;
      if (!Array.isArray(deposit.discovered_by)) deposit.discovered_by = [];
      const known = deposit.discovered_by.find(entry => entry.observer_id === observer);
      if (known) known.confidence = Math.max(known.confidence, confidence);
      else deposit.discovered_by.push({ observer_id: observer, confidence, tick: world.tick || 0 });
      found.push({ deposit_id: deposit.deposit_id, ore_type: deposit.ore_type, confidence, depth_estimate: confidence >= 0.65 ? deposit.depth : null, grade_estimate: confidence >= 0.8 ? deposit.grade : null });
    });
    world.resources.discoveries[observer] = world.resources.discoveries[observer] || [];
    found.forEach(item => { if (!world.resources.discoveries[observer].includes(item.deposit_id)) world.resources.discoveries[observer].push(item.deposit_id); });
    if (found.length) event(world, "ore_prospected", { observer_id: observer, x, y, deposits: found.map(item => item.deposit_id) });
    return { observer_id: observer, confidence, found };
  }
  function extractOre(world, depositId, options = {}) {
    const state = world && world.resources, deposit = state && state.ore_deposits.find(item => item.deposit_id === depositId);
    if (!deposit) throw new Error("Ore deposit not found.");
    const actor = String(options.actor_id || "player");
    if (!(deposit.discovered_by || []).some(entry => entry.observer_id === actor)) throw new Error("Ore deposit must be prospected by this actor before mining.");
    if (deposit.remaining_quantity <= 0) { deposit.exhausted = true; return { extracted: 0, exhausted: true }; }
    const work = finite(options.work, 1), stamina = finite(options.stamina_available, Infinity);
    const toolQuality = clamp(finite(options.tool_quality, 0.5), 0, 1);
    const durability = finite(options.tool_durability_available, Infinity);
    const durabilityCost = work * (0.01 + (1 - toolQuality) * 0.03);
    if (durability < durabilityCost) return { extracted: 0, reason: "tool_worn", work_spent: 0, tool_durability_spent: 0 };
    if (!(work > 0) || !Number.isFinite(work)) throw new RangeError("Mining work must be a positive finite number.");
    if (stamina < work) return { extracted: 0, reason: "insufficient_stamina", work_spent: 0 };
    const progress = work * (0.5 + toolQuality) / deposit.work_required;
    const quantity = Math.min(deposit.remaining_quantity, Math.max(0, Math.floor(progress * (2 + deposit.grade * 5))));
    deposit.remaining_quantity -= quantity;
    if (deposit.remaining_quantity <= 0) deposit.exhausted = true;
    const products = {};
    if (quantity > 0) {
      const output = round(quantity * deposit.quality);
      (deposit.products || [deposit.ore_type + "_ore"]).forEach(item => { products[item] = output; addInventory(world, actor, item, output, deposit.quality); });
      event(world, "ore_mined", { actor_id: actor, deposit_id: depositId, quantity, remaining: deposit.remaining_quantity, products });
    }
    return { extracted: quantity, remaining: deposit.remaining_quantity, exhausted: deposit.exhausted, products, work_spent: work, stamina_spent: work, tool_durability_spent: durabilityCost };
  }
  function plantPropagule(world, options = {}) {
    if (!world || !world.resources || !world.resources.initialized) throw new Error("World resources have not been initialized.");
    const tile = tileAt(world, options.x, options.y);
    if (!tile || tile.water) return { planted: false, reason: "unsuitable_tile" };
    const form = PLANT_TYPES[options.form] ? options.form : "herb";
    if (finite(tile.fertility, 0) < finite(options.minimum_fertility, 0.08)) return { planted: false, reason: "poor_soil" };
    const occupied = world.resources.plants.some(plant => plant.x === tile.x && plant.y === tile.y && plant.stage !== "dead");
    if (occupied) return { planted: false, reason: "occupied" };
    const def = PLANT_TYPES[form], id = String(options.plant_id || "planted-" + hash([world.world_id, tile.x, tile.y, world.tick, world.resources.plants.length].join("|")).toString(36));
    const plant = {
      plant_id: id, species_key: String(options.species_key || "cultivated-" + form), form, x: tile.x, y: tile.y,
      z: finite(tile.elevation, 0), stage: def.stages[1], stage_index: 1, age_days: 0, growth_progress: 0,
      health: 1, source: "planted", footprint: form === "tree" ? { width: 2, height: 2, canopy_radius: 1, root_radius: 1 } : { width: 1, height: 1 },
      products: Array.isArray(options.products) ? options.products.map(String) : def.products.slice(), harvest_count: 0, seed_bank: 0
    };
    world.resources.plants.push(plant);
    event(world, "plant_planted", { plant_id: id, x: tile.x, y: tile.y, form, species_key: plant.species_key });
    return { planted: true, plant };
  }
  function harvestPlant(world, plantId, options = {}) {
    const state = world && world.resources, plant = state && state.plants.find(item => item.plant_id === plantId);
    if (!plant || plant.stage === "dead") return { harvested: false, reason: "plant_unavailable", products: {} };
    const method = String(options.method || "gather"), actor = String(options.actor_id || "world");
    const mature = plant.stage_index >= 3, factor = mature ? 1 : 0.35;
    const quantity = Math.max(0.1, finite(options.amount, 1) * factor * clamp(plant.health, 0, 1));
    const products = {};
    const selected = method === "chop" ? ["wood", ...plant.products.filter(item => item !== "wood")] : plant.products;
    selected.forEach(item => { products[item] = round(quantity); addInventory(world, actor, item, quantity, plant.health); });
    plant.harvest_count = finite(plant.harvest_count, 0) + 1;
    if (method === "chop" || method === "uproot") { plant.stage = "dead"; plant.health = 0; }
    else if (method === "prune" || method === "strip_bark") plant.health = round(clamp(plant.health - 0.08, 0.1, 1));
    else plant.health = round(clamp(plant.health - 0.025, 0.2, 1));
    event(world, "plant_harvested", { actor_id: actor, plant_id: plantId, method, products, remaining_health: plant.health });
    return { harvested: true, plant_id: plantId, method, products, plant_state: plant.stage, health: plant.health };
  }
  function catchAquaticLife(world, x, y, options = {}) {
    const state = world && world.resources, school = state && state.aquatic_populations.find(item => item.x === Math.floor(x) && item.y === Math.floor(y));
    if (!school) return { caught: false, reason: "no_aquatic_population", catch: {} };
    const method = String(options.method || "hand"), actor = String(options.actor_id || "player");
    const gear = clamp(finite(options.gear_quality, 0.25), 0, 1), skill = clamp(finite(options.skill, 0), 0, 100);
    const base = { hand: 1, rod: 2, net: 8, spear: 2, trap: 5, species_ability: 3 }[method] || 1;
    const quantity = Math.min(school.population, Math.max(1, Math.floor(base * (0.5 + gear) * (0.5 + skill / 100))));
    if (quantity <= 0) return { caught: false, reason: "no_catch", catch: {} };
    school.population -= quantity;
    school.last_catch_tick = world.tick || 0;
    const bycatch = method === "net" ? Math.max(0, Math.floor(quantity * (0.08 + (1 - gear) * 0.2))) : 0;
    const waterTile = tileAt(world, x, y);
    const products = {};
    if (method === "hand" && /swamp|marsh|coast|shore/.test(String(waterTile && waterTile.biome || ""))) products.shellfish = Math.max(1, Math.floor(quantity * 0.25));
    else if (method === "species_ability") products.aquatic_material = Math.max(1, Math.floor(quantity * 0.15));
    else products.fish = quantity;
    if (bycatch) products.aquatic_bycatch = bycatch;
    Object.entries(products).forEach(([item, amount]) => addInventory(world, actor, item, amount, 0.5 + gear * 0.5));
    school.catch_history = Array.isArray(school.catch_history) ? school.catch_history : [];
    school.catch_history.push({ tick: world.tick || 0, actor_id: actor, method, quantity, bycatch });
    event(world, "aquatic_harvested", { actor_id: actor, population_id: school.population_id, method, quantity, bycatch, remaining: school.population });
    return { caught: true, method, quantity, bycatch, remaining_population: school.population, products };
  }
  return Object.freeze({
    VERSION, ORES, PLANT_TYPES, createResourceState, initializeWorldResources, advanceWorldResources,
    prospectOre, extractOre, plantPropagule, harvestPlant, catchAquaticLife, validateWorldResources
  });
});
