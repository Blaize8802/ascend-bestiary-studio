/* Deterministic survival actions for individual organisms. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./ecology.js"));
  else root.ASCEND_SIM_SURVIVAL = factory(root.ASCEND_SIM_ECOLOGY);
})(typeof self !== "undefined" ? self : this, function (ECOLOGY) {
  "use strict";
  if (!ECOLOGY) throw new Error("ASCEND simulation ecology must load before survival actions.");

  const DEFAULTS = Object.freeze({
    hunger_relief_per_unit: 20,
    thirst_relief_per_drink: 50,
    fatigue_relief_per_hour: 5,
    stamina_recovery_per_hour: 10
  });
  function finite(value, fallback) {
    const number = Number(value);
    return Number.isFinite(number) ? number : fallback;
  }
  function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
  function round(value) { return Number(value.toFixed(4)); }
  function hash(value) {
    let output = 2166136261;
    const source = String(value);
    for (let index = 0; index < source.length; index++) {
      output ^= source.charCodeAt(index);
      output = Math.imul(output, 16777619);
    }
    return (output >>> 0).toString(36);
  }
  function getOrganism(world, individualId) {
    if (!world || !Array.isArray(world.organisms) || !Array.isArray(world.events)) {
      throw new TypeError("A valid simulation world is required.");
    }
    const organism = world.organisms.find(item => item && item.individual_id === individualId);
    if (!organism) throw new Error("Organism not found: " + individualId);
    if (!organism.lifecycle || organism.lifecycle.state !== "alive") {
      throw new Error("Only living organisms can perform survival actions.");
    }
    organism.needs = organism.needs || { hunger: 0, thirst: 0, fatigue: 0, social: 0 };
    return organism;
  }
  function dietAllows(diet, category) {
    const value = String(diet || "").toLowerCase();
    if (!value) return false;
    if (value.includes("omnivore")) return category === "plant" || category === "animal";
    if (category === "plant") return /herbivore|folivore|frugivore|plant[- ]eater/.test(value);
    if (category === "animal") return /carnivore|predator|meat[- ]eater/.test(value);
    if (category === "fish") return /piscivore|fish[- ]eater/.test(value);
    if (category === "insect") return /insectivore|insect[- ]eater/.test(value);
    if (category === "blood") return /sanguivore|hematophage|blood[- ]feeder/.test(value);
    return false;
  }
  function nodeCategory(node) {
    if (node && typeof node.food_category === "string") return node.food_category.toLowerCase();
    const type = String(node && node.type || "").toLowerCase();
    if (type === "vegetation" || type === "herbs" || type === "fruit") return "plant";
    if (type === "meat" || type === "carcass" || type === "prey") return "animal";
    if (type === "fish") return "fish";
    if (type === "insects") return "insect";
    if (type === "blood") return "blood";
    return "";
  }
  function makeEventId(world, organism, type) {
    return "survival-" + hash([
      world.world_id, organism.individual_id, world.tick,
      type, world.events.length, (organism.history || []).length
    ].join("|"));
  }
  function recordAction(world, organism, type, data) {
    const tick = Math.max(0, Math.floor(finite(world.tick, 0)));
    const record = Object.assign({
      event_id: makeEventId(world, organism, type),
      type, tick, organism_id: organism.individual_id,
      species_key: organism.species_key
    }, data || {});
    world.events.push(record);
    organism.history = Array.isArray(organism.history) ? organism.history : [];
    organism.history.push(Object.assign({}, record));
    return record;
  }
  function isAtTile(organism, tile) {
    return Boolean(tile && organism.position && Math.floor(finite(organism.position.x, -1)) === tile.x &&
      Math.floor(finite(organism.position.y, -1)) === tile.y);
  }
  function tileAt(world, x, y) {
    const tileX = Math.floor(Number(x)), tileY = Math.floor(Number(y));
    if (!Number.isInteger(tileX) || !Number.isInteger(tileY) || !world.map ||
        tileX < 0 || tileY < 0 || tileX >= world.map.width || tileY >= world.map.height ||
        !Array.isArray(world.map.tiles)) return null;
    return world.map.tiles.find(tile => tile && tile.x === tileX && tile.y === tileY) || null;
  }
  function feedOrganism(world, individualId, x, y, options = {}) {
    const organism = getOrganism(world, individualId);
    const tile = tileAt(world, x, y);
    const type = String(options.resource_type || "vegetation");
    const amount = finite(options.amount, 1);
    const reliefRate = finite(options.hunger_relief_per_unit, DEFAULTS.hunger_relief_per_unit);
    if (!(amount > 0)) throw new RangeError("Food amount must be positive.");
    if (!(reliefRate >= 0)) throw new RangeError("Hunger relief cannot be negative.");
    if (!tile) return { fed: false, reason: "no_tile_or_resources", consumed: 0, hunger_relief: 0 };
    if (!isAtTile(organism, tile)) return { fed: false, reason: "not_at_tile", consumed: 0, hunger_relief: 0 };
    if (!Array.isArray(tile.resource_nodes)) {
      return { fed: false, reason: "no_tile_or_resources", consumed: 0, hunger_relief: 0 };
    }
    const node = tile.resource_nodes.find(item => item && item.type === type);
    if (!node) return { fed: false, reason: "no_food", consumed: 0, hunger_relief: 0 };
    const category = nodeCategory(node);
    const diet = organism.template_snapshot && organism.template_snapshot.diet;
    if (!dietAllows(diet, category)) {
      return { fed: false, reason: "diet_mismatch", consumed: 0, hunger_relief: 0 };
    }
    const harvested = ECOLOGY.consumeResourceAt(world, tile.x, tile.y, type, amount);
    if (harvested.consumed <= 0) return { fed: false, reason: "depleted", consumed: 0, hunger_relief: 0 };
    const before = clamp(finite(organism.needs.hunger, 0), 0, 100);
    const relief = round(Math.min(before, harvested.consumed * reliefRate));
    organism.needs.hunger = round(Math.max(0, before - relief));
    recordAction(world, organism, "organism_fed", {
      tile: { x: tile.x, y: tile.y }, resource_type: type,
      consumed: harvested.consumed, hunger_relief: relief
    });
    return { fed: true, consumed: harvested.consumed, remaining: harvested.remaining, hunger_relief: relief, hunger: organism.needs.hunger };
  }
  function drinkOrganism(world, individualId, x, y, options = {}) {
    const organism = getOrganism(world, individualId);
    const relief = finite(options.thirst_relief, DEFAULTS.thirst_relief_per_drink);
    if (!(relief >= 0)) throw new RangeError("Thirst relief cannot be negative.");
    const tile = tileAt(world, x, y);
    const adjacentAccess = options.allow_adjacent_access === true && tile && organism.position &&
      Math.abs(Math.floor(finite(organism.position.x, -1)) - tile.x) +
      Math.abs(Math.floor(finite(organism.position.y, -1)) - tile.y) === 1;
    if (tile && !isAtTile(organism, tile) && !adjacentAccess) return { drank: false, reason: "not_at_water_access_tile", thirst_relief: 0 };
    if (!tile || !(tile.water === true || String(tile.terrain || "").toLowerCase() === "water" ||
        String(tile.biome || "").toLowerCase() === "lake")) {
      return { drank: false, reason: "no_water", thirst_relief: 0 };
    }
    const before = clamp(finite(organism.needs.thirst, 0), 0, 100);
    const restored = round(Math.min(before, relief));
    organism.needs.thirst = round(Math.max(0, before - restored));
    if (restored > 0) {
      recordAction(world, organism, "organism_drank", {
        tile: { x: tile.x, y: tile.y }, thirst_relief: restored
      });
    }
    return { drank: restored > 0, thirst_relief: restored, thirst: organism.needs.thirst };
  }
  function restOrganism(world, individualId, options = {}) {
    const organism = getOrganism(world, individualId);
    const hours = finite(options.hours, 1);
    const fatigueRate = finite(options.fatigue_relief_per_hour, DEFAULTS.fatigue_relief_per_hour);
    const staminaRate = finite(options.stamina_recovery_per_hour, DEFAULTS.stamina_recovery_per_hour);
    if (!(hours > 0) || hours > 24) throw new RangeError("Rest duration must be greater than 0 and at most 24 hours.");
    if (!(fatigueRate >= 0) || !(staminaRate >= 0)) throw new RangeError("Rest recovery rates cannot be negative.");
    const fatigueBefore = clamp(finite(organism.needs.fatigue, 0), 0, 100);
    const fatigueRecovery = round(Math.min(fatigueBefore, fatigueRate * hours));
    organism.needs.fatigue = round(Math.max(0, fatigueBefore - fatigueRecovery));
    const stamina = organism.resources && organism.resources.stamina;
    let staminaRecovery = 0;
    if (stamina) {
      const current = clamp(finite(stamina.current, 0), 0, Math.max(0, finite(stamina.max, 0)));
      staminaRecovery = round(Math.min(Math.max(0, stamina.max - current), staminaRate * hours));
      stamina.current = round(Math.min(stamina.max, current + staminaRecovery));
    }
    if (fatigueRecovery > 0 || staminaRecovery > 0) {
      recordAction(world, organism, "organism_rested", {
        hours, fatigue_recovery: fatigueRecovery, stamina_recovery: staminaRecovery
      });
    }
    return {
      rested: fatigueRecovery > 0 || staminaRecovery > 0,
      fatigue_recovery: fatigueRecovery,
      fatigue: organism.needs.fatigue,
      stamina_recovery: staminaRecovery,
      stamina: stamina ? stamina.current : null
    };
  }
  return Object.freeze({
    DEFAULTS: Object.assign({}, DEFAULTS),
    dietAllows,
    feedOrganism,
    drinkOrganism,
    restOrganism
  });
});
