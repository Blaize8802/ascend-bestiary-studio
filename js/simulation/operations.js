/* Persistent player operations: work orders, inventories, forging, farms, traps, and flight. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./resources.js"));
  else root.ASCEND_SIM_OPERATIONS = factory(root.ASCEND_SIM_RESOURCES);
})(typeof self !== "undefined" ? self : this, function (RESOURCES) {
  "use strict";
  if (!RESOURCES) throw new Error("ASCEND simulation resources must load before operations.");

  const VERSION = 1;
  const WORK_KINDS = new Set([
    "prospect_ore", "mine_ore", "plant", "harvest_plant", "catch_aquatic",
    "farm_plant", "farm_tend", "farm_harvest", "forge_recipe", "place_trap", "flight_plan"
  ]);
  const RECIPES = Object.freeze([
    { id: "smelt_copper", name: "Smelt copper ingot", facility: "smelter", stages: ["prepare", "heat", "smelt", "refine"], inputs: { copper_ore: 3, charcoal: 1 }, outputs: { copper_ingot: 1 }, temperature: 1085 },
    { id: "smelt_iron", name: "Smelt iron ingot", facility: "smelter", stages: ["prepare", "heat", "smelt", "refine"], inputs: { iron_ore: 3, charcoal: 2 }, outputs: { iron_ingot: 1 }, temperature: 1538 },
    { id: "smelt_tin", name: "Smelt tin ingot", facility: "smelter", stages: ["prepare", "heat", "smelt", "refine"], inputs: { tin_ore: 3, charcoal: 1 }, outputs: { tin_ingot: 1 }, temperature: 232 },
    { id: "alloy_bronze", name: "Cast bronze", facility: "smelter", stages: ["prepare", "heat", "alloy", "cast", "finish"], inputs: { copper_ingot: 2, tin_ingot: 1, charcoal: 1 }, outputs: { bronze_ingot: 2 }, temperature: 950 },
    { id: "forge_iron_blade", name: "Forge iron blade", facility: "forge", stages: ["heat", "forge", "quench", "finish"], inputs: { iron_ingot: 2, charcoal: 1 }, outputs: { iron_blade: 1 }, temperature: 1000 },
    { id: "forge_iron_tools", name: "Forge iron tools", facility: "forge", stages: ["heat", "forge", "finish"], inputs: { iron_ingot: 1, wood: 1, charcoal: 1 }, outputs: { iron_tools: 1 }, temperature: 950 }
  ]);
  const TRAP_COSTS = Object.freeze({
    snare: { fiber: 2 }, pit: { wood: 1 }, deadfall: { wood: 3, stone: 1 },
    cage: { wood: 3, iron_ingot: 1 }, net: { fiber: 3 }, aquatic_net: { fiber: 3 },
    magical: { mana_crystal: 1, fiber: 1 }
  });

  function finite(value, fallback) { const n = Number(value); return Number.isFinite(n) ? n : fallback; }
  function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
  function round(value) { return Number(value.toFixed(4)); }
  function hash(value) {
    let h = 2166136261;
    for (const char of String(value)) { h ^= char.charCodeAt(0); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function event(world, type, data) {
    world.events = Array.isArray(world.events) ? world.events : [];
    const record = Object.assign({
      event_id: "ops-" + hash([world.world_id, world.tick, type, world.events.length].join("|")).toString(36),
      type, tick: Math.max(0, Math.floor(finite(world.tick, 0)))
    }, data || {});
    world.events.push(record);
    return record;
  }
  function ensureWorld(world) {
    if (!world || !Array.isArray(world.organisms) || !world.map || !Array.isArray(world.map.tiles)) {
      throw new TypeError("A generated simulation world is required.");
    }
    if (!world.resources || !world.resources.initialized) RESOURCES.initializeWorldResources(world);
    if (!world.operations || world.operations.version !== VERSION) {
      world.operations = Object.assign({
        version: VERSION, next_sequence: 1, work_orders: [], farms: [], storage_containers: [],
        workshops: [], traps: [], flight_plans: [], custom_recipes: []
      }, world.operations || {});
      world.operations.version = VERSION;
    }
    ["work_orders", "farms", "storage_containers", "workshops", "traps", "flight_plans", "custom_recipes"].forEach(key => {
      if (!Array.isArray(world.operations[key])) world.operations[key] = [];
    });
    world.resources.inventories = world.resources.inventories || {};
    return world.operations;
  }
  function makeId(world, prefix) {
    const state = ensureWorld(world), seq = state.next_sequence++;
    return prefix + "-" + hash([world.world_id, world.tick, seq].join("|")).toString(36);
  }
  function inventoryFor(world, ownerId) {
    ensureWorld(world);
    const owner = String(ownerId || "world");
    world.resources.inventories[owner] = world.resources.inventories[owner] || {};
    return world.resources.inventories[owner];
  }
  function inventoryRows(world, ownerId) {
    return Object.entries(inventoryFor(world, ownerId)).map(([item, entry]) => ({
      item, quantity: round(Math.max(0, finite(entry && entry.quantity, 0))),
      quality: round(clamp(finite(entry && entry.quality, 1), 0, 1)),
      provenance: Array.isArray(entry && entry.provenance) ? entry.provenance.slice() : []
    })).filter(row => row.quantity > 0).sort((a, b) => a.item.localeCompare(b.item));
  }
  function storageCapacity(world, ownerId) {
    const container = (world.operations && world.operations.storage_containers || []).find(item => item.container_id === String(ownerId));
    if (!container || !(container.capacity > 0)) return { limited: false, capacity: 0, used: 0 };
    const inventory = inventoryFor(world, ownerId);
    const used = Object.values(inventory).reduce((sum, entry) => sum + Math.max(0, finite(entry && entry.quantity, 0)), 0);
    return { limited: true, capacity: container.capacity, used };
  }
  function addInventory(world, ownerId, item, quantity, quality, provenance) {
    const amount = finite(quantity, 0);
    if (!String(item || "").trim() || amount <= 0) throw new RangeError("Inventory additions require an item and positive quantity.");
    const inventory = inventoryFor(world, ownerId), key = String(item);
    const capacity = storageCapacity(world, ownerId);
    if (capacity.limited && capacity.used + amount > capacity.capacity + 1e-8) throw new RangeError("Storage container capacity would be exceeded.");
    inventory[key] = inventory[key] || { quantity: 0, quality: clamp(finite(quality, 1), 0, 1), provenance: [] };
    const entry = inventory[key], oldAmount = Math.max(0, finite(entry.quantity, 0));
    entry.quality = oldAmount ? round((entry.quality * oldAmount + clamp(finite(quality, 1), 0, 1) * amount) / (oldAmount + amount)) : round(clamp(finite(quality, 1), 0, 1));
    entry.quantity = round(oldAmount + amount);
    if (!Array.isArray(entry.provenance)) entry.provenance = [];
    if (provenance) entry.provenance.push(Object.assign({ tick: finite(world.tick, 0) }, provenance));
    return entry;
  }
  function removeInventory(world, ownerId, item, quantity) {
    const entry = inventoryFor(world, ownerId)[String(item)], amount = finite(quantity, 0);
    if (!entry || amount <= 0 || finite(entry.quantity, 0) + 1e-8 < amount) {
      return { removed: false, reason: "insufficient_stock", available: finite(entry && entry.quantity, 0) };
    }
    entry.quantity = round(Math.max(0, entry.quantity - amount));
    if (entry.quantity <= 0) delete inventoryFor(world, ownerId)[String(item)];
    return { removed: true, quantity: amount, quality: finite(entry.quality, 1) };
  }
  function stampProvenance(world, ownerId, products, metadata) {
    const inventory = inventoryFor(world, ownerId);
    Object.entries(products || {}).forEach(([item, quantity]) => {
      if (!(finite(quantity, 0) > 0) || !inventory[item]) return;
      if (!Array.isArray(inventory[item].provenance)) inventory[item].provenance = [];
      inventory[item].provenance.push(Object.assign({ tick: finite(world.tick, 0), item, quantity }, metadata || {}));
      if (inventory[item].provenance.length > 100) inventory[item].provenance.splice(0, inventory[item].provenance.length - 100);
    });
  }
  function transferInventory(world, fromOwner, toOwner, item, quantity) {
    if (String(fromOwner) === String(toOwner)) throw new Error("Choose two different inventory owners.");
    const amount = finite(quantity, 0), destination = storageCapacity(world, toOwner);
    if (destination.limited && destination.used + amount > destination.capacity + 1e-8) {
      return { transferred: false, reason: "container_capacity", capacity: destination.capacity, used: destination.used };
    }
    const removed = removeInventory(world, fromOwner, item, amount);
    if (!removed.removed) return removed;
    addInventory(world, toOwner, item, quantity, removed.quality, { type: "transfer", from: String(fromOwner), to: String(toOwner) });
    event(world, "inventory_transferred", { item, quantity, from_owner: String(fromOwner), to_owner: String(toOwner) });
    return { transferred: true, item, quantity: round(quantity), quality: removed.quality };
  }
  function findOrganism(world, id) {
    return world.organisms.find(item => item && item.individual_id === String(id) && item.lifecycle && item.lifecycle.state === "alive") || null;
  }
  function tileAt(world, x, y) {
    const tx = Math.floor(finite(x, -1)), ty = Math.floor(finite(y, -1));
    return world.map.tiles.find(tile => tile.x === tx && tile.y === ty) || null;
  }

  function createWorkOrder(world, spec = {}) {
    const state = ensureWorld(world), kind = String(spec.kind || "");
    if (!WORK_KINDS.has(kind)) throw new Error("Unsupported work order: " + kind);
    const target = Object.assign({}, spec.target || {});
    if (["prospect_ore", "catch_aquatic", "plant", "place_trap"].includes(kind) && !tileAt(world, target.x, target.y)) {
      throw new Error("Work order target must be a valid world tile.");
    }
    const order = {
      order_id: makeId(world, "work"), kind, target,
      settings: Object.assign({}, spec.settings || {}),
      priority: clamp(Math.floor(finite(spec.priority, 50)), 0, 100),
      assignment_mode: spec.assignment_mode === "manual" ? "manual" : "autonomous",
      assigned_actor_id: spec.actor_id ? String(spec.actor_id) : null,
      status: "queued", progress: 0, created_tick: finite(world.tick, 0),
      started_tick: null, completed_tick: null, attempts: 0, result: null, error: null
    };
    state.work_orders.push(order);
    event(world, "work_order_created", { order_id: order.order_id, kind, priority: order.priority, assigned_actor_id: order.assigned_actor_id });
    return order;
  }
  function assignWorkOrder(world, orderId, actorId) {
    const order = ensureWorld(world).work_orders.find(item => item.order_id === orderId);
    if (!order) throw new Error("Work order not found.");
    if (order.status === "completed" || order.status === "cancelled") throw new Error("A finished work order cannot be reassigned.");
    if (actorId && actorId !== "player" && !findOrganism(world, actorId)) throw new Error("Assigned organism is not alive in this world.");
    order.assigned_actor_id = actorId ? String(actorId) : null;
    order.assignment_mode = actorId ? "manual" : "autonomous";
    if (order.status === "blocked") order.status = "queued";
    return order;
  }
  function cancelWorkOrder(world, orderId) {
    const order = ensureWorld(world).work_orders.find(item => item.order_id === orderId);
    if (!order) return false;
    if (["completed", "cancelled"].includes(order.status)) return false;
    order.status = "cancelled";
    event(world, "work_order_cancelled", { order_id: orderId });
    return true;
  }

  function createStorageContainer(world, spec = {}) {
    const state = ensureWorld(world), type = String(spec.type || "chest");
    if (!["chest", "barrel", "stockpile", "warehouse", "cart", "vault"].includes(type)) throw new Error("Unknown storage container type.");
    const location = spec.x == null && spec.y == null ? null : tileAt(world, spec.x, spec.y);
    if ((spec.x != null || spec.y != null) && !location) throw new Error("Storage location must be a valid map tile.");
    const container = {
      container_id: makeId(world, "storage"), name: String(spec.name || type.replace(/_/g, " ")).slice(0, 80),
      type, owner_id: String(spec.owner_id || "world"), x: location ? location.x : null,
      y: location ? location.y : null, z: location ? finite(location.elevation, 0) : null,
      capacity: Math.max(0, finite(spec.capacity, 0)), created_tick: finite(world.tick, 0)
    };
    state.storage_containers.push(container);
    inventoryFor(world, container.container_id);
    event(world, "storage_container_created", { container_id: container.container_id, type, x: container.x, y: container.y });
    return container;
  }
  function createWorkshop(world, spec = {}) {
    const state = ensureWorld(world), type = String(spec.type || "forge");
    if (!["smelter", "forge", "alloy_furnace", "magical_forge", "general"].includes(type)) throw new Error("Unknown workshop type.");
    const location = spec.x == null && spec.y == null ? null : tileAt(world, spec.x, spec.y);
    if ((spec.x != null || spec.y != null) && !location) throw new Error("Workshop location must be a valid map tile.");
    const workshop = {
      workshop_id: makeId(world, "workshop"), name: String(spec.name || (type.replace(/_/g, " ") + " workshop")).slice(0, 80),
      type, owner_id: String(spec.owner_id || "world"),
      x: location ? location.x : null, y: location ? location.y : null, z: location ? finite(location.elevation, 0) : null,
      quality: clamp(finite(spec.quality, 0.5), 0, 1),
      temperature: clamp(finite(spec.temperature, type === "smelter" ? 1200 : 1000), 0, 4000),
      fuel_type: String(spec.fuel_type || "charcoal"),
      active: spec.active !== false, created_tick: finite(world.tick, 0)
    };
    state.workshops.push(workshop);
    event(world, "workshop_created", { workshop_id: workshop.workshop_id, type, owner_id: workshop.owner_id });
    return workshop;
  }
  function recipeFor(world, recipeId) {
    const state = ensureWorld(world);
    return state.custom_recipes.find(item => item.id === recipeId) || RECIPES.find(item => item.id === recipeId) || null;
  }
  function saveCustomRecipe(world, recipe) {
    const state = ensureWorld(world);
    if (!recipe || !/^[a-z0-9_-]{3,48}$/i.test(String(recipe.id || ""))) throw new Error("Custom recipe ID must be 3–48 letters, numbers, underscores, or hyphens.");
    if (!recipe.inputs || !recipe.outputs || !Object.keys(recipe.inputs).length || !Object.keys(recipe.outputs).length) throw new Error("A custom recipe needs input and output materials.");
    const normalized = {
      id: String(recipe.id), name: String(recipe.name || recipe.id).slice(0, 80),
      facility: String(recipe.facility || "general"),
      stages: Array.isArray(recipe.stages) && recipe.stages.length ? recipe.stages.map(String) : ["prepare", "process", "finish"],
      inputs: Object.fromEntries(Object.entries(recipe.inputs).map(([key, value]) => [String(key), Math.max(0.001, finite(value, 1))])),
      outputs: Object.fromEntries(Object.entries(recipe.outputs).map(([key, value]) => [String(key), Math.max(0.001, finite(value, 1))])),
      temperature: clamp(finite(recipe.temperature, 900), 0, 4000)
    };
    const existing = state.custom_recipes.findIndex(item => item.id === normalized.id);
    if (existing >= 0) state.custom_recipes[existing] = normalized;
    else state.custom_recipes.push(normalized);
    return normalized;
  }
  function forgeRecipe(world, recipeId, options = {}) {
    const state = ensureWorld(world), recipe = recipeFor(world, recipeId);
    if (!recipe) throw new Error("Forging recipe was not found.");
    const source = String(options.source_owner_id || "world"), outputOwner = String(options.output_owner_id || source);
    const workshop = state.workshops.find(item => item.workshop_id === options.workshop_id && item.active);
    if (!workshop) return { forged: false, reason: "workshop_required", required_facility: recipe.facility };
    if (workshop.type !== recipe.facility && workshop.type !== "general" && workshop.type !== "magical_forge" && !(recipe.facility === "smelter" && workshop.type === "alloy_furnace")) {
      return { forged: false, reason: "wrong_facility", required_facility: recipe.facility, workshop_type: workshop.type };
    }
    const sourceInventory = inventoryFor(world, source);
    const destinationCapacity = storageCapacity(world, outputOwner);
    const outputQuantity = Object.values(recipe.outputs).reduce((sum, quantity) => sum + quantity, 0);
    if (destinationCapacity.limited && destinationCapacity.used + outputQuantity > destinationCapacity.capacity + 1e-8) {
      return { forged: false, reason: "container_capacity", capacity: destinationCapacity.capacity, used: destinationCapacity.used };
    }
    for (const [item, quantity] of Object.entries(recipe.inputs)) {
      if (finite(sourceInventory[item] && sourceInventory[item].quantity, 0) + 1e-8 < quantity) {
        return { forged: false, reason: "missing_materials", item, required: quantity, available: finite(sourceInventory[item] && sourceInventory[item].quantity, 0) };
      }
    }
    const temperature = finite(options.temperature, workshop.temperature);
    const skill = clamp(finite(options.skill, 0), 0, 100), technique = clamp(finite(options.technique, 0.5), 0, 1);
    const low = finite(recipe.temperature, 0) * 0.82, high = Math.max(low, finite(recipe.temperature, 0) * 1.18);
    const heatFit = recipe.temperature > 0 ? clamp(1 - Math.abs(temperature - recipe.temperature) / Math.max(100, recipe.temperature * 0.6), 0.35, 1) : 1;
    const inputQuality = Object.entries(recipe.inputs).reduce((sum, [item, quantity]) =>
      sum + finite(sourceInventory[item].quality, 1) * quantity, 0) /
      Object.values(recipe.inputs).reduce((sum, quantity) => sum + quantity, 0);
    const quality = round(clamp(inputQuality * (0.65 + skill / 200) * (0.7 + workshop.quality * 0.3) *
      (0.75 + technique * 0.25) * heatFit, 0.05, 1));
    const consumed = [];
    Object.entries(recipe.inputs).forEach(([item, quantity]) => {
      const removed = removeInventory(world, source, item, quantity);
      consumed.push({ item, quantity, quality: removed.quality });
    });
    const outputs = {};
    Object.entries(recipe.outputs).forEach(([item, quantity]) => {
      outputs[item] = round(quantity);
      addInventory(world, outputOwner, item, quantity, quality, {
        type: "crafted", recipe_id: recipe.id, workshop_id: workshop.workshop_id, inputs: consumed
      });
    });
    const result = {
      forged: true, recipe_id: recipe.id, stages: recipe.stages.slice(), temperature,
      target_temperature: recipe.temperature, temperature_in_range: temperature >= low && temperature <= high,
      quality, consumed, outputs, workshop_id: workshop.workshop_id
    };
    event(world, "recipe_completed", { actor_id: options.actor_id || null, recipe_id: recipe.id, workshop_id: workshop.workshop_id, quality, outputs });
    return result;
  }

  function createFarm(world, spec = {}) {
    const state = ensureWorld(world), coords = Array.isArray(spec.tiles) ? spec.tiles : [];
    const unique = new Map();
    coords.forEach(item => {
      const tile = tileAt(world, item.x, item.y);
      if (tile && !tile.water) unique.set(tile.x + "," + tile.y, { x: tile.x, y: tile.y });
    });
    if (!unique.size) throw new Error("A farm needs at least one dry world tile.");
    const farm = {
      farm_id: makeId(world, "farm"), name: String(spec.name || "Unnamed farm").slice(0, 80),
      type: ["field", "garden", "orchard", "greenhouse", "terrace", "hydroponic", "magical"].includes(spec.type) ? spec.type : "field",
      tiles: Array.from(unique.values()), crop_form: ["tree", "shrub", "herb", "grass", "fungus"].includes(spec.crop_form) ? spec.crop_form : "herb",
      crop_species_key: String(spec.crop_species_key || "cultivated-" + (spec.crop_form || "herb")),
      owner_id: String(spec.owner_id || "world"), priority: clamp(Math.floor(finite(spec.priority, 50)), 0, 100),
      automation: Object.assign({ planting: false, watering: false, tending: false, harvesting: false }, spec.automation || {}),
      crop_preferences: Array.isArray(spec.crop_preferences) ? spec.crop_preferences.map(String) : [],
      irrigation: clamp(finite(spec.irrigation, 0), 0, 1),
      created_tick: finite(world.tick, 0), plant_ids: [], status: "active"
    };
    state.farms.push(farm);
    event(world, "farm_created", { farm_id: farm.farm_id, type: farm.type, tiles: farm.tiles.length });
    return farm;
  }
  function plantFarm(world, farmId, options = {}) {
    const farm = ensureWorld(world).farms.find(item => item.farm_id === farmId && item.status === "active");
    if (!farm) throw new Error("Farm plot not found.");
    const planted = [], skipped = [];
    farm.tiles.forEach(tile => {
      const result = RESOURCES.plantPropagule(world, {
        x: tile.x, y: tile.y, form: options.form || farm.crop_form,
        species_key: options.species_key || farm.crop_species_key,
        products: options.products, minimum_fertility: options.minimum_fertility
      });
      if (result.planted) { result.plant.farm_id = farm.farm_id; planted.push(result.plant.plant_id); }
      else skipped.push({ x: tile.x, y: tile.y, reason: result.reason });
    });
    farm.plant_ids = Array.from(new Set(farm.plant_ids.concat(planted)));
    farm.last_plant_attempt_tick = finite(world.tick, 0);
    return { planted: planted.length, plant_ids: planted, skipped };
  }
  function tendFarm(world, farmId, options = {}) {
    const farm = ensureWorld(world).farms.find(item => item.farm_id === farmId && item.status === "active");
    if (!farm) throw new Error("Farm plot not found.");
    const water = clamp(finite(options.water, 0.12), 0, 1), nutrients = clamp(finite(options.nutrients, 0.03), 0, 1);
    let tended = 0;
    farm.tiles.forEach(coords => {
      const tile = tileAt(world, coords.x, coords.y);
      if (!tile) return;
      tile.moisture = round(clamp(finite(tile.moisture, 0.5) + water * (0.5 + farm.irrigation), 0, 1));
      tile.fertility = round(clamp(finite(tile.fertility, 0.5) + nutrients, 0, 1));
      tended++;
    });
    farm.last_tended_tick = finite(world.tick, 0);
    event(world, "farm_tended", { farm_id: farmId, tiles: tended, water, nutrients });
    return { tended, water_added: water, nutrients_added: nutrients };
  }
  function harvestFarm(world, farmId, options = {}) {
    const farm = ensureWorld(world).farms.find(item => item.farm_id === farmId && item.status === "active");
    if (!farm) throw new Error("Farm plot not found.");
    const ids = new Set(farm.plant_ids);
    const plants = world.resources.plants.filter(item => item.farm_id === farmId || ids.has(item.plant_id));
    const harvested = [], immature = [];
    plants.forEach(plant => {
      if (plant.stage === "dead") return;
      if (plant.stage_index < 3) { immature.push(plant.plant_id); return; }
      const result = RESOURCES.harvestPlant(world, plant.plant_id, {
        actor_id: options.actor_id || farm.owner_id, method: options.method || "gather", amount: options.amount || 1
      });
      if (result.harvested) { plant.last_harvest_tick = finite(world.tick, 0); stampProvenance(world, options.actor_id || farm.owner_id, result.products, { type: "farm_harvest", farm_id: farmId, plant_id: plant.plant_id, method: options.method || "gather" }); harvested.push({ plant_id: plant.plant_id, products: result.products }); }
    });
    return { harvested: harvested.length, results: harvested, immature };
  }

  function placeTrap(world, spec = {}) {
    const state = ensureWorld(world), tile = tileAt(world, spec.x, spec.y), type = String(spec.type || "snare");
    if (!tile) throw new Error("Trap placement requires a valid map tile.");
    if (!TRAP_COSTS[type]) throw new Error("Unsupported trap type.");
    const owner = String(spec.owner_id || "world"), costs = TRAP_COSTS[type];
    if (!spec.free_construction) {
      for (const [item, quantity] of Object.entries(costs)) {
        const stock = inventoryFor(world, owner)[item];
        if (finite(stock && stock.quantity, 0) < quantity) return { placed: false, reason: "missing_materials", item, required: quantity };
      }
      Object.entries(costs).forEach(([item, quantity]) => removeInventory(world, owner, item, quantity));
    }
    const trap = {
      trap_id: makeId(world, "trap"), type, x: tile.x, y: tile.y, z: finite(tile.elevation, 0),
      owner_id: owner, bait: String(spec.bait || ""), bait_strength: clamp(finite(spec.bait_strength, spec.bait ? 0.5 : 0), 0, 1),
      concealment: clamp(finite(spec.concealment, 0.5), 0, 1),
      trigger: String(spec.trigger || "pressure"), target_size_min: Math.max(0, finite(spec.target_size_min, 0)),
      target_size_max: Math.max(0.1, finite(spec.target_size_max, 100)),
      durability: clamp(finite(spec.durability, 1), 0, 1), quality: clamp(finite(spec.quality, 0.5), 0, 1),
      state: "armed", captured_organism_id: null, created_tick: finite(world.tick, 0),
      last_trigger_tick: null, outcomes: []
    };
    state.traps.push(trap);
    event(world, "trap_placed", { trap_id: trap.trap_id, type, x: tile.x, y: tile.y });
    return { placed: true, trap };
  }
  function organismAlertness(organism) {
    const senses = organism && organism.sensory_profile || {};
    const senseValues = Object.values(senses).filter(value => typeof value === "number" && Number.isFinite(value));
    const sensory = senseValues.length ? senseValues.reduce((sum, value) => sum + value, 0) / senseValues.length : 0;
    const personality = organism && organism.personality || {};
    return clamp((sensory / 100) * 0.45 + finite(personality.curiosity, 50) / 100 * 0.15 +
      finite(personality.boldness, 50) / 100 * 0.1, 0, 1);
  }
  function triggerTrap(world, trapId, organismId, options = {}) {
    const trap = ensureWorld(world).traps.find(item => item.trap_id === trapId);
    const organism = findOrganism(world, organismId);
    if (!trap || trap.state !== "armed") return { triggered: false, reason: "trap_not_armed" };
    if (!organism) return { triggered: false, reason: "organism_unavailable" };
    const position = organism.position || {}, tile = tileAt(world, position.x, position.y);
    if (Math.floor(finite(position.x, -1)) !== trap.x || Math.floor(finite(position.y, -1)) !== trap.y) return { triggered: false, reason: "not_on_trap_tile" };
    if (finite(position.z, 0) > finite(tile && tile.elevation, 0) + 1 && ["snare", "pit", "deadfall"].includes(trap.type)) return { triggered: false, reason: "above_ground_trap" };
    const size = finite(organism.template_snapshot && organism.template_snapshot.size_height, 1);
    if (size > 0 && (size < trap.target_size_min || size > trap.target_size_max)) return { triggered: false, reason: "target_size_mismatch" };
    const alertness = organismAlertness(organism);
    const effective = clamp(0.3 + trap.concealment * 0.25 + trap.bait_strength * 0.2 + trap.quality * 0.15 - alertness * 0.28, 0.03, 0.94);
    const roll = hash([world.seed, world.tick, trap.trap_id, organism.individual_id].join("|")) / 4294967295;
    if (roll > effective) {
      trap.outcomes.push({ tick: finite(world.tick, 0), organism_id: organism.individual_id, outcome: "avoided" });
      trap.state = trap.durability < 0.2 ? "spent" : "armed";
      return { triggered: false, reason: "detected_or_avoided", alertness, effective_chance: effective };
    }
    const captureCapable = ["cage", "net", "aquatic_net", "magical", "snare"].includes(trap.type);
    const outcomeRoll = hash([trap.trap_id, organism.individual_id, world.tick, "outcome"].join("|")) / 4294967295;
    const outcome = captureCapable && outcomeRoll < 0.72 ? "captured" : outcomeRoll < 0.82 ? "injured" : "escaped";
    trap.last_trigger_tick = finite(world.tick, 0);
    trap.durability = round(clamp(trap.durability - 0.12, 0, 1));
    trap.outcomes.push({ tick: finite(world.tick, 0), organism_id: organism.individual_id, outcome });
    if (outcome === "captured") {
      trap.state = "occupied";
      trap.captured_organism_id = organism.individual_id;
      organism.capture_state = { trap_id: trap.trap_id, since_tick: finite(world.tick, 0), status: "captured" };
      organism.movement_goal = null;
    } else if (outcome === "injured") {
      const health = organism.resources && organism.resources.health;
      if (health) health.current = round(clamp(health.current - 2, 0, health.max));
      trap.state = trap.durability > 0.1 ? "armed" : "spent";
    } else trap.state = trap.durability > 0.1 ? "armed" : "spent";
    event(world, "trap_triggered", { trap_id: trap.trap_id, organism_id: organism.individual_id, outcome });
    return { triggered: true, outcome, trap_id: trap.trap_id, organism_id: organism.individual_id };
  }
  function recoverTrap(world, trapId, options = {}) {
    const trap = ensureWorld(world).traps.find(item => item.trap_id === trapId);
    if (!trap) throw new Error("Trap not found.");
    const captured = trap.captured_organism_id && world.organisms.find(item => item.individual_id === trap.captured_organism_id);
    if (captured) {
      captured.capture_state = Object.assign({}, captured.capture_state, { status: options.release ? "released" : "recovered", resolved_tick: finite(world.tick, 0) });
      trap.captured_organism_id = null;
    }
    trap.state = options.reset ? "armed" : "spent";
    event(world, "trap_recovered", { trap_id: trapId, organism_id: captured && captured.individual_id || null, released: Boolean(options.release), reset: Boolean(options.reset) });
    return { recovered: true, organism_id: captured && captured.individual_id || null, state: trap.state };
  }
  function checkTrapTriggers(world) {
    const state = ensureWorld(world), outcomes = [];
    state.traps.filter(trap => trap.state === "armed").forEach(trap => {
      const target = world.organisms.find(organism => organism && organism.lifecycle && organism.lifecycle.state === "alive" &&
        !organism.capture_state && Math.floor(finite(organism.position && organism.position.x, -1)) === trap.x &&
        Math.floor(finite(organism.position && organism.position.y, -1)) === trap.y);
      if (target) outcomes.push(triggerTrap(world, trap.trap_id, target.individual_id));
    });
    return outcomes;
  }

  function canFly(organism, override) {
    if (override) return true;
    const snapshot = organism && organism.template_snapshot || {}, mobility = snapshot.movement_capabilities || snapshot.terrain_capabilities || snapshot.mobility;
    if (mobility === true) return true;
    if (Array.isArray(mobility) && mobility.some(value => /flight|flying|aerial|glide/i.test(String(value)))) return true;
    if (mobility && typeof mobility === "object" && Object.entries(mobility).some(([key, value]) => value === true && /flight|flying|aerial|glide/i.test(key))) return true;
    const text = [snapshot.habitat, snapshot.behavior, ...(snapshot.tags || [])].join(" ").toLowerCase();
    return /\b(flying|flight|winged|aerial|gliding|soaring)\b/.test(text);
  }
  function planFlight(world, spec = {}) {
    const organism = findOrganism(world, spec.organism_id);
    if (!organism) throw new Error("A living organism must be selected for a flight plan.");
    if (!canFly(organism, spec.god_mode_override === true)) throw new Error("This organism has no known flight capability. God-mode override is available for testing.");
    const points = Array.isArray(spec.waypoints) ? spec.waypoints : [];
    if (!points.length) throw new Error("A flight plan needs at least one destination.");
    const route = points.map(point => {
      const x = finite(point.x, -1), y = finite(point.y, -1), z = clamp(finite(point.z, spec.altitude == null ? 2 : spec.altitude), 0, 1000);
      if (!tileAt(world, x, y)) throw new Error("Flight waypoint is outside the world.");
      return { x: x + 0.5, y: y + 0.5, z };
    });
    const mode = ["powered", "glide", "soar", "hover"].includes(spec.mode) ? spec.mode : "powered";
    const plan = {
      plan_id: makeId(world, "flight"), organism_id: organism.individual_id, mode,
      waypoints: route, waypoint_index: 0, speed: clamp(finite(spec.speed, mode === "hover" ? 0.5 : mode === "glide" ? 1.5 : 2), 0.1, 12),
      stamina_cost: clamp(finite(spec.stamina_cost, mode === "soar" ? 0.1 : mode === "glide" ? 0.25 : 0.5), 0, 20),
      load: Math.max(0, finite(spec.load, 0)), active: true, status: "flying",
      created_tick: finite(world.tick, 0), completed_tick: null
    };
    stateFlight(world).push(plan);
    organism.flight_state = { plan_id: plan.plan_id, mode, altitude: finite(organism.position && organism.position.z, 0) };
    event(world, "flight_plan_created", { plan_id: plan.plan_id, organism_id: organism.individual_id, mode, waypoints: route.length });
    return plan;
  }
  function stateFlight(world) { return ensureWorld(world).flight_plans; }
  function advanceFlight(world) {
    const state = ensureWorld(world), result = { active: 0, moved: 0, arrived: 0, exhausted: 0 };
    state.flight_plans.filter(plan => plan.active).forEach(plan => {
      const organism = findOrganism(world, plan.organism_id);
      if (!organism) { plan.active = false; plan.status = "cancelled"; return; }
      const target = plan.waypoints[plan.waypoint_index];
      if (!target) { plan.active = false; plan.status = "landed"; plan.completed_tick = finite(world.tick, 0); result.arrived++; return; }
      const position = organism.position || (organism.position = { x: 0, y: 0, z: 0 });
      const stamina = organism.resources && organism.resources.stamina;
      const available = stamina ? finite(stamina.current, 0) : Infinity;
      const cost = plan.stamina_cost * (1 + plan.load * 0.05);
      if (available < cost) { plan.active = false; plan.status = "exhausted"; result.exhausted++; return; }
      const dx = target.x - finite(position.x, 0), dy = target.y - finite(position.y, 0);
      const distance = Math.hypot(dx, dy), travel = Math.min(distance, plan.speed);
      if (distance > 0) { position.x = round(position.x + dx / distance * travel); position.y = round(position.y + dy / distance * travel); }
      position.z = round(finite(position.z, 0) + (target.z - finite(position.z, 0)) * Math.min(1, plan.speed / Math.max(1, distance)));
      if (stamina) stamina.current = round(clamp(stamina.current - cost, 0, stamina.max));
      result.moved++;
      if (distance <= plan.speed + 1e-8) {
        position.x = target.x; position.y = target.y; position.z = target.z;
        plan.waypoint_index++;
        if (plan.waypoint_index >= plan.waypoints.length) {
          plan.active = false; plan.status = "landed"; plan.completed_tick = finite(world.tick, 0);
          organism.flight_state = { plan_id: plan.plan_id, mode: plan.mode, altitude: target.z, status: "landed" };
          result.arrived++;
          event(world, "flight_route_completed", { plan_id: plan.plan_id, organism_id: organism.individual_id });
        }
      }
      result.active += plan.active ? 1 : 0;
    });
    return result;
  }

  function executeAction(world, kind, target = {}, settings = {}, actorId = "player") {
    ensureWorld(world);
    const actor = String(actorId || "player");
    switch (kind) {
      case "prospect_ore": return RESOURCES.prospectOre(world, target.x, target.y, Object.assign({}, settings, { observer_id: actor }));
      case "mine_ore": {
        const result = RESOURCES.extractOre(world, target.deposit_id, Object.assign({}, settings, { actor_id: actor }));
        stampProvenance(world, actor, result.products, { type: "mined", deposit_id: target.deposit_id });
        return result;
      }
      case "plant": return RESOURCES.plantPropagule(world, Object.assign({}, settings, target, { actor_id: actor }));
      case "harvest_plant": {
        const result = RESOURCES.harvestPlant(world, target.plant_id, Object.assign({}, settings, { actor_id: actor }));
        stampProvenance(world, actor, result.products, { type: "plant_harvest", plant_id: target.plant_id, method: settings.method || "gather" });
        return result;
      }
      case "catch_aquatic": {
        const result = RESOURCES.catchAquaticLife(world, target.x, target.y, Object.assign({}, settings, { actor_id: actor }));
        stampProvenance(world, actor, result.products, { type: "aquatic_harvest", x: target.x, y: target.y, method: settings.method || "hand" });
        return result;
      }
      case "farm_plant": return plantFarm(world, target.farm_id, settings);
      case "farm_tend": return tendFarm(world, target.farm_id, settings);
      case "farm_harvest": return harvestFarm(world, target.farm_id, Object.assign({}, settings, { actor_id: actor }));
      case "forge_recipe": return forgeRecipe(world, settings.recipe_id, Object.assign({}, settings, { actor_id: actor, source_owner_id: settings.source_owner_id || actor }));
      case "place_trap": return placeTrap(world, Object.assign({}, settings, target, { owner_id: settings.owner_id || actor }));
      case "flight_plan": return planFlight(world, Object.assign({}, settings, { organism_id: settings.organism_id || actor }));
      default: throw new Error("Unsupported operation: " + kind);
    }
  }
  function assignActor(world, order, busy) {
    if (order.assigned_actor_id === "player") return "player";
    if (order.assigned_actor_id) {
      if (findOrganism(world, order.assigned_actor_id)) return order.assigned_actor_id;
      if (order.assignment_mode === "manual") return null;
      order.assigned_actor_id = null;
    }
    if (order.assignment_mode !== "autonomous") return null;
    const x = finite(order.target.x, 0), y = finite(order.target.y, 0);
    const candidates = world.organisms.filter(item => item && item.lifecycle && item.lifecycle.state === "alive" &&
      !busy.has(item.individual_id) && !item.capture_state);
    candidates.sort((a, b) => {
      const pa = a.position || {}, pb = b.position || {};
      const da = Math.abs(finite(pa.x, x) - x) + Math.abs(finite(pa.y, y) - y);
      const db = Math.abs(finite(pb.x, x) - x) + Math.abs(finite(pb.y, y) - y);
      return da - db || String(a.individual_id).localeCompare(String(b.individual_id));
    });
    return candidates[0] ? candidates[0].individual_id : null;
  }
  function advanceWorkOrders(world) {
    const state = ensureWorld(world), summary = { claimed: 0, progressed: 0, completed: 0, blocked: 0, failed: 0 };
    const busy = new Set(state.work_orders.filter(order => order.status === "in_progress" && order.assigned_actor_id && order.assigned_actor_id !== "player").map(order => order.assigned_actor_id));
    const queue = state.work_orders.filter(order =>
      ["queued", "in_progress", "blocked"].includes(order.status) &&
      (order.assignment_mode !== "manual" || Boolean(order.assigned_actor_id)));
    queue.sort((a, b) => b.priority - a.priority || a.created_tick - b.created_tick || a.order_id.localeCompare(b.order_id));
    queue.forEach(order => {
      if (order.status === "blocked" && order.assignment_mode !== "autonomous") return;
      if (!order.assigned_actor_id || (order.assigned_actor_id !== "player" && !findOrganism(world, order.assigned_actor_id))) {
        order.assigned_actor_id = assignActor(world, order, busy);
        if (!order.assigned_actor_id) { order.status = "blocked"; order.error = "No available living worker."; summary.blocked++; return; }
        if (order.assigned_actor_id !== "player") busy.add(order.assigned_actor_id);
        summary.claimed++;
      }
      const actor = order.assigned_actor_id;
      if (order.status !== "in_progress") { order.status = "in_progress"; order.started_tick = finite(world.tick, 0); }
      order.attempts++;
      try {
        if (order.kind === "forge_recipe") {
          const recipe = recipeFor(world, order.settings.recipe_id);
          if (!recipe) throw new Error("Forging recipe was not found.");
          const stages = Array.isArray(recipe.stages) && recipe.stages.length ? recipe.stages : ["prepare", "process", "finish"];
          const stageIndex = clamp(Math.floor(finite(order.stage_index, 0)), 0, stages.length - 1);
          order.current_stage = stages[stageIndex];
          order.progress = stageIndex + 1;
          if (stageIndex < stages.length - 1) {
            order.stage_index = stageIndex + 1;
            summary.progressed++;
            return;
          }
        }
        if (order.kind === "mine_ore") {
          const deposit = world.resources.ore_deposits.find(item => item.deposit_id === order.target.deposit_id);
          if (!deposit) throw new Error("Ore deposit no longer exists.");
          order.progress = finite(order.progress, 0) + Math.max(0.1, finite(order.settings.work_per_tick, 1));
          if (order.progress < Math.max(1, finite(deposit.work_required, 1))) { summary.progressed++; return; }
          const worker = actor === "player" ? null : findOrganism(world, actor);
          const staminaPool = worker && worker.resources && worker.resources.stamina;
          const miningSettings = Object.assign({}, order.settings, {
            work: order.progress,
            stamina_available: staminaPool ? finite(staminaPool.current, 0) : finite(order.settings.stamina_available, Infinity)
          });
          order.result = executeAction(world, order.kind, order.target, miningSettings, actor);
          if (order.result.reason === "insufficient_stamina" || order.result.reason === "tool_worn") throw new Error(order.result.reason);
          if (staminaPool && finite(order.result.stamina_spent, 0) > 0) {
            staminaPool.current = round(clamp(staminaPool.current - order.result.stamina_spent, 0, staminaPool.max));
          }
        } else {
          order.result = executeAction(world, order.kind, order.target, order.settings, actor);
        }
        if (order.result && (order.result.planted === false || order.result.harvested === false || order.result.caught === false ||
          order.result.placed === false || order.result.forged === false)) {
          order.status = "blocked";
          order.error = order.result.reason || "Action requirements are not met.";
          summary.blocked++;
          return;
        }
        order.status = "completed";
        order.completed_tick = finite(world.tick, 0);
        order.error = null;
        event(world, "work_order_completed", { order_id: order.order_id, kind: order.kind, actor_id: actor });
        summary.completed++;
        summary.progressed++;
      } catch (error) {
        order.status = "blocked";
        order.error = String(error && error.message || error);
        summary.blocked++;
      }
    });
    return summary;
  }
  function scheduleFarmAutomation(world) {
    const state = ensureWorld(world), scheduled = [];
    state.farms.filter(farm => farm.status === "active").forEach(farm => {
      const activeFor = kind => state.work_orders.some(order => order.target && order.target.farm_id === farm.farm_id &&
        order.kind === kind && ["queued", "in_progress", "blocked"].includes(order.status));
      const make = (kind, settings) => {
        const order = createWorkOrder(world, { kind, target: { farm_id: farm.farm_id }, settings: settings || {},
          priority: kind === "farm_plant" ? farm.priority : Math.max(0, farm.priority - 1), assignment_mode: "autonomous" });
        scheduled.push(order.order_id);
      };
      const livingPlants = world.resources.plants.filter(plant => plant.farm_id === farm.farm_id && plant.stage !== "dead");
      const automation = farm.automation || {};
      if (automation.planting && livingPlants.length < farm.tiles.length && finite(world.tick, 0) - finite(farm.last_plant_attempt_tick, -24) >= 24 && !activeFor("farm_plant")) make("farm_plant");
      if (automation.tending && finite(world.tick, 0) - finite(farm.last_tended_tick, -24) >= 24 && !activeFor("farm_tend")) {
        make("farm_tend", { water: 0.12, nutrients: 0.03 });
      }
      if (automation.harvesting && livingPlants.some(plant => plant.stage_index >= 3 && finite(world.tick, 0) - finite(plant.last_harvest_tick, -24) >= 24) && !activeFor("farm_harvest")) make("farm_harvest");
    });
    return scheduled;
  }
  function advanceOperations(world) {
    ensureWorld(world);
    const scheduled_farm_orders = scheduleFarmAutomation(world);
    const work_orders = advanceWorkOrders(world);
    const traps = checkTrapTriggers(world);
    const flight = advanceFlight(world);
    return { work_orders, scheduled_farm_orders, trap_checks: traps.length, traps_triggered: traps.filter(item => item.triggered).length, flight };
  }
  function validateWorldOperations(world) {
    const errors = [], state = world && world.operations;
    if (!state) return { valid: true, errors };
    if (typeof state !== "object" || Array.isArray(state)) return { valid: false, errors: ["operations must be an object."] };
    if (state.version !== VERSION) errors.push("operations.version is unsupported.");
    const collections = ["work_orders", "farms", "storage_containers", "workshops", "traps", "flight_plans", "custom_recipes"];
    collections.forEach(key => { if (!Array.isArray(state[key])) errors.push("operations." + key + " must be an array."); });
    const unique = (items, field, label) => {
      const seen = new Set();
      (Array.isArray(items) ? items : []).forEach(item => {
        const id = String(item && item[field] || "");
        if (!id) errors.push(label + " entries require " + field + ".");
        else if (seen.has(id)) errors.push(label + " contains duplicate " + field + ": " + id);
        else seen.add(id);
      });
    };
    unique(state.work_orders, "order_id", "work orders");
    unique(state.farms, "farm_id", "farms");
    unique(state.storage_containers, "container_id", "storage containers");
    unique(state.workshops, "workshop_id", "workshops");
    unique(state.traps, "trap_id", "traps");
    unique(state.flight_plans, "plan_id", "flight plans");
    (Array.isArray(state.traps) ? state.traps : []).forEach(trap => {
      if (!tileAt(world, trap.x, trap.y)) errors.push("Trap is outside world bounds.");
      if (!["armed", "occupied", "spent"].includes(trap.state)) errors.push("Trap state is invalid.");
    });
    (Array.isArray(state.storage_containers) ? state.storage_containers : []).forEach(container => {
      if ((container.x != null || container.y != null) && !tileAt(world, container.x, container.y)) errors.push("Storage container is outside world bounds.");
      if (finite(container.capacity, 0) < 0) errors.push("Storage container capacity is invalid.");
    });
    (Array.isArray(state.farms) ? state.farms : []).forEach(farm => {
      if (!Array.isArray(farm.tiles) || !farm.tiles.length || farm.tiles.some(coords => !tileAt(world, coords.x, coords.y))) errors.push("Farm tile list is invalid.");
    });
    (Array.isArray(state.flight_plans) ? state.flight_plans : []).forEach(plan => {
      if (!Array.isArray(plan.waypoints) || plan.waypoints.some(point => !tileAt(world, point.x - 0.5, point.y - 0.5))) errors.push("Flight plan waypoint is invalid.");
      if (!world.organisms.some(item => item.individual_id === plan.organism_id)) errors.push("Flight plan references an unknown organism.");
    });
    return { valid: errors.length === 0, errors };
  }

  return Object.freeze({
    VERSION, RECIPES, TRAP_COSTS, WORK_KINDS, ensureWorld, inventoryFor, inventoryRows,
    addInventory, removeInventory, transferInventory, storageCapacity, stampProvenance, createStorageContainer, createWorkOrder, assignWorkOrder,
    cancelWorkOrder, createWorkshop, saveCustomRecipe, forgeRecipe, createFarm, plantFarm,
    tendFarm, harvestFarm, placeTrap, triggerTrap, recoverTrap, planFlight, advanceFlight,
    executeAction, advanceWorkOrders, scheduleFarmAutomation, advanceOperations, validateWorldOperations
  });
});
