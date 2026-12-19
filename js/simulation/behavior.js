/* Deterministic, renderer-independent survival autonomy and utility decisions. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("./navigation.js"), require("./perception.js"), require("./survival.js"));
  } else {
    root.ASCEND_SIM_BEHAVIOR = factory(root.ASCEND_SIM_NAVIGATION, root.ASCEND_SIM_PERCEPTION, root.ASCEND_SIM_SURVIVAL);
  }
})(typeof self !== "undefined" ? self : this, function (NAVIGATION, PERCEPTION, SURVIVAL) {
  "use strict";
  if (!NAVIGATION || !PERCEPTION || !SURVIVAL) throw new Error("Navigation, perception, and survival modules must load before behavior.");

  const DEFAULTS = Object.freeze({
    urgent_need: 78, routine_min_interval: 2, routine_max_interval: 10,
    memory_retention_days: 4, explore_need_threshold: 42, max_decision_trace: 24
  });
  const DIRECTIONS = [[0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, 1], [-1, -1]];

  function finite(value, fallback = 0) { const number = Number(value); return Number.isFinite(number) ? number : fallback; }
  function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
  function round(value, places = 4) { return Number(value.toFixed(places)); }
  function hash(value) {
    let output = 2166136261;
    const source = String(value);
    for (let i = 0; i < source.length; i++) { output ^= source.charCodeAt(i); output = Math.imul(output, 16777619); }
    return output >>> 0;
  }
  function seededUnit(world, organism, tick, salt) {
    return hash([world.seed, world.world_id, organism.individual_id, tick, salt].join("|")) / 4294967296;
  }
  function eventId(world, organism, type, suffix) {
    return "behavior-" + hash([world.world_id, organism.individual_id, world.tick, type, suffix, world.events.length].join("|")).toString(36);
  }
  function ensureState(organism) {
    organism.behavior = organism.behavior && typeof organism.behavior === "object" ? organism.behavior : {};
    const state = organism.behavior;
    state.next_decision_tick = Math.max(0, Math.floor(finite(state.next_decision_tick, 0)));
    state.last_decision_tick = state.last_decision_tick == null ? null : Math.floor(finite(state.last_decision_tick, 0));
    state.active_goal = state.active_goal && typeof state.active_goal === "object" ? state.active_goal : null;
    state.plan = Array.isArray(state.plan) ? state.plan : [];
    state.memory = state.memory && typeof state.memory === "object" ? state.memory : {};
    ["discovered_tiles", "resources", "water", "hazards", "rest_sites"].forEach(key => {
      state.memory[key] = Array.isArray(state.memory[key]) ? state.memory[key] : [];
    });
    state.memory.food_preferences = state.memory.food_preferences && typeof state.memory.food_preferences === "object" ? state.memory.food_preferences : {};
    state.memory.action_outcomes = state.memory.action_outcomes && typeof state.memory.action_outcomes === "object" ? state.memory.action_outcomes : {};
    state.experience = state.experience && typeof state.experience === "object" ? state.experience : { points: 0, successful_actions: 0, failed_actions: 0 };
    state.experience.points = Math.max(0, finite(state.experience.points, 0));
    state.experience.successful_actions = Math.max(0, Math.floor(finite(state.experience.successful_actions, 0)));
    state.experience.failed_actions = Math.max(0, Math.floor(finite(state.experience.failed_actions, 0)));
    state.decision_trace = Array.isArray(state.decision_trace) ? state.decision_trace : [];
    return state;
  }
  function tileMap(world) {
    const map = new Map();
    (world && world.map && Array.isArray(world.map.tiles) ? world.map.tiles : []).forEach(tile => {
      if (tile && Number.isInteger(tile.x) && Number.isInteger(tile.y)) map.set(tile.y + ":" + tile.x, tile);
    });
    return map;
  }
  function tileAt(map, x, y) { return map.get(Math.floor(y) + ":" + Math.floor(x)) || null; }
  function inFieldOfView(observer, x, y, degrees) {
    if (degrees >= 359.999) return true;
    const dx = x - observer.position.x, dy = y - observer.position.y, length = Math.hypot(dx, dy);
    if (length < 1e-8) return true;
    const facing = observer.facing || { x: 1, y: 0 };
    const fx = finite(facing.x, 1), fy = finite(facing.y, 0), facingLength = Math.hypot(fx, fy) || 1;
    return Math.acos(clamp((fx * dx + fy * dy) / (facingLength * length), -1, 1)) * 180 / Math.PI <= degrees / 2 + 1e-8;
  }
  function visibilityRange(world, profile) {
    const time = String(world.calendar && world.calendar.time_of_day || "afternoon").toLowerCase();
    const light = ({ night: 0.08, midnight: 0.05, morning: 0.62, evening: 0.42, afternoon: 1, day: 1 })[time] ?? 1;
    const nightVision = profile.vision.special_senses.includes("night_vision");
    let factor = nightVision ? 1 : clamp(0.18 + light * 0.82 + profile.vision.low_light_sensitivity * (1 - light) * 0.95, 0.12, 1);
    const rawWeather = world.environment && world.environment.weather;
    const weather = String(typeof rawWeather === "object" ? rawWeather.type || "clear" : rawWeather || "clear").toLowerCase().replace(/[ -]+/g, "_");
    const weatherFactors = { fog: 0.48, dense_fog: 0.24, rain: 0.82, heavy_rain: 0.68, snow: 0.72, blizzard: 0.32, smoke: 0.34, sandstorm: 0.3, ashfall: 0.52 };
    factor *= weatherFactors[weather] || 1;
    const resistance = clamp(finite(profile.vision.weather_resistance[weather], 0), 0, 0.95);
    factor = 1 - (1 - factor) * (1 - resistance);
    return Math.max(1, profile.vision.range * factor);
  }
  function isWaterTile(tile) {
    return Boolean(tile && (tile.water === true || String(tile.terrain || "").toLowerCase() === "water" || String(tile.biome || "").toLowerCase() === "lake"));
  }
  function hasRestSite(tile) {
    if (!tile) return false;
    if (tile.rest_site === true || tile.shelter === true || tile.den === true || tile.nest === true || tile.home === true) return true;
    return (Array.isArray(tile.structures) ? tile.structures : []).some(item => item &&
      (item.rest_site === true || item.shelter === true || item.den === true || item.nest === true));
  }
  function hazardList(tile) {
    if (!tile) return [];
    const hazards = Array.isArray(tile.hazards) ? tile.hazards.slice() : [];
    if (tile.hazard && typeof tile.hazard === "object") hazards.push(tile.hazard);
    if (Number.isFinite(Number(tile.hazard_level)) && Number(tile.hazard_level) > 0) hazards.push({ severity: Number(tile.hazard_level), damage_type: tile.hazard_type || "physical" });
    return hazards.filter(item => item && typeof item === "object");
  }
  function resistanceFor(organism, damageType) {
    const type = String(damageType || "").toLowerCase();
    const aliases = type === "poison" || type === "toxin" ? ["Poison Resist"] :
      type === "curse" ? ["Curse Resist"] : type === "magic" || type === "magical" ? ["Magic DEF"] :
      type === "fire" || type === "flame" || type === "heat" ? ["Flame DEF"] :
      type === "cold" || type === "frost" || type === "ice" ? ["Frost DEF"] :
      type === "lightning" ? ["Lightning DEF"] :
      type === "water" ? ["Water DEF"] : ["Physical DEF"];
    const defenses = organism.defense_stats || {}, equipment = organism.equipment && organism.equipment.defense_stats || {};
    const raw = aliases.reduce((best, key) => Math.max(best, finite(defenses[key], 0), finite(equipment[key], 0)), 0);
    const template = organism.template_snapshot || {};
    const environmental = organism.environmental_resistance || template.environmental_resistance || {};
    const configured = Math.max(finite(environmental[type], 0), finite(environmental[aliases[0]], 0), finite(environmental.default, 0));
    const adaptation = organism.environmental_adaptation || {};
    const learned = Math.max(finite(adaptation.hazards && adaptation.hazards[type], 0),
      finite(adaptation.temperature && adaptation.temperature[type], 0));
    return clamp(Math.max(raw / 100, configured > 1 ? configured / 100 : configured, learned * 0.7), 0, 0.9);
  }
  function tileRisk(organism, tile) {
    let risk = 0;
    hazardList(tile).forEach(hazard => {
      const raw = finite(hazard.severity ?? hazard.danger ?? hazard.damage, 0);
      const severity = clamp(raw / (raw > 1 ? 100 : 1), 0, 1);
      risk = Math.max(risk, severity * (1 - resistanceFor(organism, hazard.damage_type || hazard.type)));
    });
    const rawDanger = finite(tile && (tile.danger_level ?? tile.danger), 0);
    return clamp(Math.max(risk, rawDanger / (rawDanger > 1 ? 100 : 1)), 0, 0.98);
  }
  function inferFoodCategory(node) {
    const type = String(node && node.type || "").toLowerCase();
    if (["vegetation", "herbs", "fruit", "berries", "roots"].includes(type)) return "plant";
    if (["meat", "carcass", "prey"].includes(type)) return "animal";
    if (type === "fish") return "fish";
    if (type === "insects") return "insect";
    if (type === "blood") return "blood";
    return "";
  }
  function upsertMemory(list, value, match) {
    const index = list.findIndex(match);
    if (index >= 0) list[index] = Object.assign({}, list[index], value);
    else list.push(value);
  }
  function discoverTiles(world, organism, state, map, options = {}) {
    if (!world.map || !Number.isFinite(world.map.width) || !Number.isFinite(world.map.height)) return;
    const profile = PERCEPTION.normalizeSensoryProfile(organism);
    const range = visibilityRange(world, profile), radius = Math.ceil(range);
    const centerX = Math.floor(organism.position.x), centerY = Math.floor(organism.position.y);
    const ticksPerDay = Math.max(1, finite(options.ticks_per_day, 24));
    const retentionTicks = Math.max(24, Math.floor(ticksPerDay * DEFAULTS.memory_retention_days *
      clamp(1 + finite(organism.stats && (organism.stats.INT ?? organism.stats.WIS), 0) / 150, 1, 2)));
    const discovered = new Map(state.memory.discovered_tiles.map(item => [item.y + ":" + item.x, item]));
    const seenNow = new Set();
    for (let y = Math.max(0, centerY - radius); y <= Math.min(world.map.height - 1, centerY + radius); y++) {
      for (let x = Math.max(0, centerX - radius); x <= Math.min(world.map.width - 1, centerX + radius); x++) {
        const tile = tileAt(map, x, y);
        if (!tile) continue;
        const tx = x + 0.5, ty = y + 0.5;
        if (Math.hypot(tx - organism.position.x, ty - organism.position.y) > range + 0.5) continue;
        if (!inFieldOfView(organism, tx, ty, profile.vision.field_of_view_degrees)) continue;
        const los = PERCEPTION.traceLineOfSight(world, organism,
          { position: { x: tx, y: ty, z: finite(tile.elevation, 0) + 0.6 } }, { tiles: map });
        if (!los.visible) continue;
        const key = y + ":" + x;
        seenNow.add(key);
        const known = discovered.get(key) || { x, y, first_seen_tick: world.tick };
        known.last_seen_tick = world.tick;
        known.confidence = 1;
        discovered.set(key, known);
      }
    }
    const current = tileAt(map, centerX, centerY);
    if (current) {
      const key = centerY + ":" + centerX;
      seenNow.add(key);
      const known = discovered.get(key) || { x: centerX, y: centerY, first_seen_tick: world.tick };
      known.last_seen_tick = world.tick;
      known.confidence = 1;
      discovered.set(key, known);
    }
    const knownTiles = [...discovered.values()].filter(item => {
      const age = Math.max(0, world.tick - finite(item.last_seen_tick, world.tick));
      item.confidence = round(Math.max(0, Math.exp(-age / retentionTicks)));
      return item.confidence >= 0.08;
    });
    state.memory.discovered_tiles = knownTiles.slice(-4000);
    // Only inspect live resources and hazards on tiles seen this tick. Stale memories never grant map-wide knowledge.
    knownTiles.forEach(known => {
      if (!seenNow.has(known.y + ":" + known.x)) return;
      const tile = tileAt(map, known.x, known.y);
      if (!tile) return;
      (Array.isArray(tile.resource_nodes) ? tile.resource_nodes : []).forEach(node => {
        if (!node || finite(node.quantity, 0) <= 0) return;
        const category = String(node.food_category || inferFoodCategory(node));
        if (!SURVIVAL.dietAllows(organism.template_snapshot && organism.template_snapshot.diet, category)) return;
        upsertMemory(state.memory.resources, {
          x: known.x, y: known.y, type: String(node.type || "vegetation"),
          food_category: category, quantity: finite(node.quantity, 0), confidence: 1, last_seen_tick: world.tick
        }, item => item.x === known.x && item.y === known.y && item.type === String(node.type || "vegetation"));
      });
      if (isWaterTile(tile)) upsertMemory(state.memory.water, {
        x: known.x, y: known.y, confidence: 1, last_seen_tick: world.tick
      }, item => item.x === known.x && item.y === known.y);
      const risks = hazardList(tile);
      if (risks.length || tile.danger_level || tile.danger) upsertMemory(state.memory.hazards, {
        x: known.x, y: known.y, risk: tileRisk(organism, tile), confidence: 1, last_seen_tick: world.tick
      }, item => item.x === known.x && item.y === known.y);
      if (hasRestSite(tile)) upsertMemory(state.memory.rest_sites, {
        x: known.x, y: known.y, confidence: 1, last_seen_tick: world.tick,
        site_quality: clamp(finite(tile.shelter_quality ?? tile.rest_quality, 0.6), 0, 1)
      }, item => item.x === known.x && item.y === known.y);
    });
    const expired = list => list.filter(item => item && world.tick - finite(item.last_seen_tick, world.tick) <= retentionTicks * 2);
    state.memory.resources = expired(state.memory.resources);
    state.memory.water = expired(state.memory.water);
    state.memory.hazards = expired(state.memory.hazards);
    state.memory.rest_sites = expired(state.memory.rest_sites);
  }
  function needValue(organism, key) { return clamp(finite(organism.needs && organism.needs[key], 0) / 100, 0, 1); }
  function isUrgent(organism, state) {
    const needs = organism.needs || {};
    return ["hunger", "thirst", "fatigue"].some(key => finite(needs[key], 0) >= DEFAULTS.urgent_need) ||
      finite(organism.resources && organism.resources.health && organism.resources.health.current, 100) <= 20 ||
      Boolean(state.active_goal && (!organism.navigation || !organism.navigation.goal));
  }
  function decisionInterval(organism, state) {
    const stats = organism.stats || {};
    const intelligence = (finite(stats.INT, 0) + finite(stats.WIS, 0)) / 2;
    const learning = Math.floor(finite(state.experience && state.experience.points, 0) / 4);
    return Math.floor(clamp(9 - intelligence / 28 - learning, DEFAULTS.routine_min_interval, DEFAULTS.routine_max_interval));
  }
  function planHorizon(organism, state) {
    const stats = organism.stats || {};
    const intelligence = (finite(stats.INT, 0) + finite(stats.WIS, 0)) / 2;
    return Math.floor(clamp(1 + intelligence / 50 + finite(state.experience && state.experience.points, 0) / 8, 1, 5));
  }
  function personalityFactor(organism, action) {
    const traits = organism.personality || {};
    const boldness = clamp(finite(traits.boldness, 50) / 100, 0, 1);
    const curiosity = clamp(finite(traits.curiosity, 50) / 100, 0, 1);
    const independence = clamp(finite(traits.independence, 50) / 100, 0, 1);
    const sociability = clamp(finite(traits.sociability, 50) / 100, 0, 1);
    if (action === "rest") return 0.8 + (1 - boldness) * 0.12 + (1 - independence) * 0.08;
    if (action === "explore") return 0.65 + curiosity * 0.25 + independence * 0.1;
    if (action === "drink") return 0.96 + boldness * 0.04;
    return 0.84 + boldness * 0.08 + curiosity * 0.05 + independence * 0.03 + sociability * 0.02;
  }
  function riskFactor(organism, risk) {
    const traits = organism.personality || {};
    const tolerance = clamp(0.18 + finite(traits.boldness, 50) / 100 * 0.5 + finite(traits.aggression, 0) / 100 * 0.18, 0.1, 0.9);
    return clamp(1 - risk * (1.15 - tolerance), 0.04, 1);
  }
  function learningFactor(state, action, category) {
    const key = category ? action + ":" + category : action;
    return clamp(1 + clamp(finite(state.memory.action_outcomes[key], 0), -1, 1) * 0.22, 0.7, 1.25);
  }
  function geneNoise(world, organism, tick, key) {
    const gene = clamp(finite(organism.genetics && organism.genetics.decision_variation, 0.025), 0, 0.08);
    return 1 + (seededUnit(world, organism, tick, key) * 2 - 1) * gene;
  }
  function speciesBehaviorFactor(organism, action, category, resourceType, urgency, risk, world) {
    const intelligence = organism.intelligence || {};
    const template = organism.template_snapshot || {};
    const instincts = [].concat(intelligence.instincts || template.instincts || []);
    const rules = [].concat(intelligence.behavior_rules || template.behavior_rules || []);
    const targets = [action, category, resourceType].filter(Boolean).map(value => String(value).toLowerCase());
    let multiplier = 1, instinctBonus = 1, ruleBonus = 1;
    instincts.forEach(instinct => {
      const name = typeof instinct === "string" ? instinct : [
        instinct && instinct.action, instinct && instinct.behavior, instinct && instinct.type,
        instinct && instinct.name, instinct && instinct.tag
      ].filter(Boolean).join(" ").toLowerCase();
      if (!name) return;
      const matched = targets.some(target => name === target || name.includes(target) || target.includes(name));
      if (!matched) return;
      const strength = typeof instinct === "string" ? 0.45 : clamp(finite(instinct.strength ?? instinct.weight ?? (finite(instinct.priority, 5) / 10), 0.5), 0, 1);
      instinctBonus *= 1 + strength * 0.24;
    });
    rules.forEach(rule => {
      if (!rule || rule.enabled === false) return;
      const actionName = String(rule.action || rule.behavior || rule.type || rule.name || "").toLowerCase();
      if (!actionName || !targets.some(target => actionName === target || actionName.includes(target) || target.includes(actionName))) return;
      const conditions = rule.conditions || {};
      if (conditions.min_urgency != null && urgency < finite(conditions.min_urgency, 0)) return;
      if (conditions.max_urgency != null && urgency > finite(conditions.max_urgency, 1)) return;
      if (conditions.max_risk != null && risk > finite(conditions.max_risk, 1)) return;
      if (conditions.time_of_day && String(conditions.time_of_day).toLowerCase() !== String(world.calendar && world.calendar.time_of_day || "").toLowerCase()) return;
      if (conditions.food_category && String(conditions.food_category).toLowerCase() !== String(category || "").toLowerCase()) return;
      const weight = clamp(finite(rule.utility_multiplier ?? rule.multiplier ?? rule.weight, 1), 0.25, 2);
      const priority = clamp(finite(rule.priority, 0), 0, 100);
      ruleBonus *= weight * (1 + priority / 500);
    });
    multiplier = clamp(instinctBonus * ruleBonus, 0.4, 2.5);
    return { multiplier: round(multiplier), instinct_bonus: round(instinctBonus), rule_bonus: round(ruleBonus) };
  }
  function foodQuality(node) {
    const quality = clamp(finite(node.nutritional_value ?? node.food_value ?? node.quality, 0.65), 0, 1.5);
    const freshness = node.freshness == null ? 1 : clamp(finite(node.freshness, 1), 0, 1);
    return clamp(quality * (0.55 + freshness * 0.45), 0.05, 1.5);
  }
  function foodPreference(organism, state, node) {
    const category = String(node.food_category || inferFoodCategory(node) || node.type || "unknown");
    const config = organism.template_snapshot && organism.template_snapshot.food_preferences;
    const configured = Array.isArray(config) ? (config.includes(category) ? 0.12 : 0) : finite(config && config[category], 0);
    return clamp(1 + configured + finite(state.memory.food_preferences[category], 0), 0.6, 1.5);
  }
  function hazardForFood(organism, node, tile) {
    const raw = finite(node.toxicity, 0);
    const toxicity = clamp(raw / (raw > 1 ? 100 : 1), 0, 1);
    return clamp(Math.max(tileRisk(organism, tile), toxicity * (1 - resistanceFor(organism, "poison"))), 0, 0.98);
  }
  function pathTo(world, organism, x, y) {
    if (Math.floor(organism.position.x) === x && Math.floor(organism.position.y) === y) return { found: true, cost: 0, path: [] };
    return NAVIGATION.findPath(world, organism, x, y);
  }
  function findWaterApproach(world, organism, map, waterX, waterY) {
    const adjacent = [[0, 0], [0, -1], [1, 0], [0, 1], [-1, 0]];
    const candidates = [];
    adjacent.forEach(([dx, dy]) => {
      const x = waterX + dx, y = waterY + dy;
      if (!tileAt(map, x, y)) return;
      const route = pathTo(world, organism, x, y);
      if (!route.found) return;
      candidates.push({ x, y, route, interaction: dx === 0 && dy === 0 ? "water_tile" : "adjacent_bank" });
    });
    candidates.sort((a, b) => a.route.cost - b.route.cost || a.y - b.y || a.x - b.x);
    return candidates[0] || null;
  }
  function buildCandidates(world, organism, state, map, options) {
    const candidates = [];
    const hunger = needValue(organism, "hunger"), thirst = needValue(organism, "thirst"), fatigue = needValue(organism, "fatigue");
    const ticksPerDay = Math.max(1, finite(options.ticks_per_day, 24));
    const knownMemory = list => list.map(entry => Object.assign({}, entry, {
      confidence: clamp(finite(entry.confidence, 0) * Math.exp(-Math.max(0, world.tick - finite(entry.last_seen_tick, world.tick)) / (ticksPerDay * DEFAULTS.memory_retention_days)), 0, 1)
    }));
    if (hunger >= 0.22) knownMemory(state.memory.resources).forEach(memory => {
      const tile = tileAt(map, memory.x, memory.y);
      const node = tile && Array.isArray(tile.resource_nodes) && tile.resource_nodes.find(item => item && String(item.type || "vegetation") === memory.type);
      if (!node || finite(node.quantity, 0) <= 0 || !SURVIVAL.dietAllows(organism.template_snapshot && organism.template_snapshot.diet, node.food_category || inferFoodCategory(node))) return;
      const route = pathTo(world, organism, memory.x, memory.y);
      if (!route.found) return;
      const quality = foodQuality(node), preference = foodPreference(organism, state, node);
      const risk = hazardForFood(organism, node, tile);
      const stock = clamp(finite(node.quantity, 0) / Math.max(1, finite(node.max_quantity, node.quantity)), 0, 1);
      const confidence = memory.confidence, distance = 1 / (1 + route.cost * 0.12);
      const opportunity = clamp(stock * quality * preference * confidence * distance, 0.02, 1);
      const category = String(node.food_category || inferFoodCategory(node));
      const speciesModifier = speciesBehaviorFactor(organism, "forage", category, memory.type, hunger, risk, world);
      const score = hunger * opportunity * riskFactor(organism, risk) * personalityFactor(organism, "forage") *
        learningFactor(state, "forage", category) * speciesModifier.multiplier *
        geneNoise(world, organism, world.tick, "forage:" + memory.x + ":" + memory.y + ":" + memory.type);
      candidates.push({ action: "forage", x: memory.x, y: memory.y, resource_type: memory.type, food_category: category, score, risk,
        factors: { urgency: hunger, opportunity, quality, preference, stock, confidence, route_cost: route.cost, risk, species_modifier: speciesModifier } });
    });
    if (thirst >= 0.22) knownMemory(state.memory.water).forEach(memory => {
      const waterTile = tileAt(map, memory.x, memory.y);
      if (!waterTile || !isWaterTile(waterTile)) return;
      const approach = findWaterApproach(world, organism, map, memory.x, memory.y);
      if (!approach) return;
      const risk = tileRisk(organism, waterTile), distance = 1 / (1 + approach.route.cost * 0.12);
      const opportunity = clamp(memory.confidence * distance * (0.6 + Math.min(0.4, finite(waterTile.water_quality, 0.5))), 0.02, 1);
      const speciesModifier = speciesBehaviorFactor(organism, "drink", "water", null, thirst, risk, world);
      const score = thirst * opportunity * riskFactor(organism, risk) * personalityFactor(organism, "drink") *
        learningFactor(state, "drink") * speciesModifier.multiplier *
        geneNoise(world, organism, world.tick, "drink:" + memory.x + ":" + memory.y);
      candidates.push({
        action: "drink", x: approach.x, y: approach.y, water_x: memory.x, water_y: memory.y,
        interaction: approach.interaction, score, risk,
        factors: { urgency: thirst, opportunity, confidence: memory.confidence, route_cost: approach.route.cost,
          risk, interaction: approach.interaction, water_tile: { x: memory.x, y: memory.y }, species_modifier: speciesModifier }
      });
    });
    if (fatigue >= 0.3) {
      const restEntries = [{ x: Math.floor(organism.position.x), y: Math.floor(organism.position.y), confidence: 1, site_quality: 0.5, current: true }]
        .concat(knownMemory(state.memory.rest_sites));
      const strategy = String(organism.template_snapshot && organism.template_snapshot.survival_profile && organism.template_snapshot.survival_profile.rest_strategy || "").toLowerCase();
      const nomadic = strategy === "nomadic" || (Array.isArray(organism.template_snapshot && organism.template_snapshot.tags) &&
        organism.template_snapshot.tags.some(tag => /nomad/i.test(String(tag))));
      restEntries.forEach(site => {
        const tile = tileAt(map, site.x, site.y);
        if (!tile || (!site.current && !hasRestSite(tile))) return;
        const route = pathTo(world, organism, site.x, site.y);
        if (!route.found) return;
        const risk = tileRisk(organism, tile), shelterBonus = site.current ? 0 : site.site_quality * (nomadic ? 0.08 : 0.2);
        const distance = 1 / (1 + route.cost * 0.12);
        const opportunity = clamp((0.55 + shelterBonus) * finite(site.confidence, 1) * distance, 0.02, 1);
        const speciesModifier = speciesBehaviorFactor(organism, "rest", "rest", null, fatigue, risk, world);
        const score = fatigue * opportunity * riskFactor(organism, risk) * personalityFactor(organism, "rest") *
          learningFactor(state, "rest") * speciesModifier.multiplier * geneNoise(world, organism, world.tick, "rest:" + site.x + ":" + site.y);
        candidates.push({ action: "rest", x: site.x, y: site.y, score, risk,
          factors: { urgency: fatigue, opportunity, shelter_bonus: shelterBonus, route_cost: route.cost, risk, nomadic, species_modifier: speciesModifier } });
      });
    }
    return candidates;
  }
  function exploreCandidate(world, organism, state, map, candidates) {
    const need = Math.max(needValue(organism, "hunger"), needValue(organism, "thirst"));
    if (need < DEFAULTS.explore_need_threshold / 100 || candidates.some(item => item.action === "forage" || item.action === "drink")) return null;
    const investigationRules = organism.template_snapshot && organism.template_snapshot.investigation_rules || {};
    if (investigationRules.allow_exploration === false) return null;
    const curiosity = clamp(finite(organism.personality && organism.personality.curiosity, 50) / 100, 0, 1) *
      clamp(finite(investigationRules.curiosity_multiplier, 1), 0, 2);
    const intelligence = clamp((finite(organism.stats && organism.stats.INT, 0) + finite(organism.stats && organism.stats.WIS, 0)) / 200, 0, 1);
    const discovered = new Set(state.memory.discovered_tiles.map(item => item.x + ":" + item.y));
    const x = Math.floor(organism.position.x), y = Math.floor(organism.position.y);
    let best = null;
    DIRECTIONS.forEach(([dx, dy]) => {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= world.map.width || ny >= world.map.height || discovered.has(nx + ":" + ny)) return;
      const tile = tileAt(map, nx, ny);
      if (!tile) return;
      const route = pathTo(world, organism, nx, ny);
      if (!route.found) return;
      const risk = tileRisk(organism, tile);
      const speciesModifier = speciesBehaviorFactor(organism, "explore", "frontier", null, need, risk, world);
      const score = need * (0.3 + curiosity * 0.45 + intelligence * 0.25) * riskFactor(organism, risk) *
        speciesModifier.multiplier * geneNoise(world, organism, world.tick, "explore:" + nx + ":" + ny);
      if (!best || score > best.score) best = { action: "explore", x: nx, y: ny, score,
        factors: { urgency: need, curiosity, intelligence, route_cost: route.cost, risk, species_modifier: speciesModifier } };
    });
    return best;
  }
  function record(world, organism, type, details = {}) {
    const event = Object.assign({
      event_id: eventId(world, organism, type, world.events.length), type,
      tick: Math.max(0, Math.floor(finite(world.tick, 0))),
      organism_id: organism.individual_id, species_key: organism.species_key
    }, details);
    world.events.push(event);
    organism.history = Array.isArray(organism.history) ? organism.history : [];
    organism.history.push({ tick: event.tick, type, details: JSON.parse(JSON.stringify(details)) });
    return event;
  }
  function rememberOutcome(state, action, category, success, quality) {
    const key = category ? action + ":" + category : action;
    const prior = finite(state.memory.action_outcomes[key], 0);
    state.memory.action_outcomes[key] = round(clamp(prior * 0.82 + (success ? 0.18 : -0.3), -1, 1));
    if (category) {
      const old = finite(state.memory.food_preferences[category], 0);
      state.memory.food_preferences[category] = round(clamp(old * 0.9 + (success ? (quality - 0.6) * 0.06 : -0.04), -0.4, 0.4));
    }
    if (success) { state.experience.successful_actions++; state.experience.points = round(state.experience.points + 1); }
    else { state.experience.failed_actions++; state.experience.points = round(state.experience.points + 0.2); }
  }
  function completeAction(world, organism, state, candidate, options) {
    const x = Math.floor(organism.position.x), y = Math.floor(organism.position.y);
    if (x !== candidate.x || y !== candidate.y) return { completed: false, reason: "not_at_destination" };
    let result;
    if (candidate.action === "forage") {
      const node = tileAt(tileMap(world), x, y)?.resource_nodes?.find(item => item && String(item.type || "vegetation") === candidate.resource_type);
      const quality = node ? foodQuality(node) : 0.5;
      result = SURVIVAL.feedOrganism(world, organism.individual_id, x, y, {
        resource_type: candidate.resource_type, amount: Math.min(1, Math.max(0, finite(node && node.quantity, 0))),
        hunger_relief_per_unit: 20 * quality
      });
      rememberOutcome(state, "forage", candidate.food_category || node && (node.food_category || inferFoodCategory(node)), result.fed, quality);
    } else if (candidate.action === "drink") {
      result = SURVIVAL.drinkOrganism(world, organism.individual_id,
        finite(candidate.water_x, x), finite(candidate.water_y, y),
        { thirst_relief: 50, allow_adjacent_access: true });
      rememberOutcome(state, "drink", null, result.drank, 1);
    } else if (candidate.action === "rest") {
      result = SURVIVAL.restOrganism(world, organism.individual_id, { hours: finite(options.elapsed_hours, 1) });
      rememberOutcome(state, "rest", null, result.rested, 1);
    } else return { completed: false, reason: "unsupported_action" };
    if (result.fed || result.drank || result.rested) {
      record(world, organism, "organism_behavior_action_completed", { action: candidate.action, destination: { x, y }, result });
      state.active_goal = null; state.plan = [];
      return { completed: true, action: candidate.action, result };
    }
    record(world, organism, "organism_behavior_action_failed", { action: candidate.action, reason: result.reason || "no_effect" });
    state.active_goal = null; state.plan = [];
    return { completed: false, reason: result.reason || "no_effect", result };
  }
  function dispatchCandidate(world, organism, state, candidate, options) {
    const currentX = Math.floor(organism.position.x), currentY = Math.floor(organism.position.y);
    if (currentX === candidate.x && currentY === candidate.y && candidate.action !== "explore") {
      return completeAction(world, organism, state, candidate, options);
    }
    const navigation = organism.navigation || {};
    const autonomousRoute = Boolean(navigation.goal && navigation.controller === "autonomous_behavior" && state.active_goal);
    if (navigation.goal && !autonomousRoute) return { completed: false, reason: "manual_navigation_in_progress" };
    if (autonomousRoute && navigation.goal.x === candidate.x && navigation.goal.y === candidate.y) {
      return { completed: false, travelling: true, reason: "already_travelling" };
    }
    const previousGoal = autonomousRoute ? { x: navigation.goal.x, y: navigation.goal.y } : null;
    const command = NAVIGATION.setMovementGoal(world, organism.individual_id, candidate.x, candidate.y);
    if (!command.ordered) {
      record(world, organism, "organism_behavior_action_failed", { action: candidate.action, reason: command.reason });
      state.active_goal = null; state.plan = [];
      return { completed: false, reason: command.reason };
    }
    organism.navigation.controller = "autonomous_behavior";
    state.active_goal = {
      action: candidate.action, x: candidate.x, y: candidate.y,
      resource_type: candidate.resource_type || null,
      water_tile: candidate.action === "drink" ? { x: candidate.water_x, y: candidate.water_y } : null,
      command_id: command.command_id, started_tick: world.tick
    };
    state.plan = [
      { action: "move", target: { x: candidate.x, y: candidate.y } },
      { action: candidate.action, resource_type: candidate.resource_type || null,
        water_tile: candidate.action === "drink" ? { x: candidate.water_x, y: candidate.water_y } : null }
    ];
    record(world, organism, "organism_behavior_action_started", {
      action: candidate.action, target: { x: candidate.x, y: candidate.y },
      replaced_goal: previousGoal, command_id: command.command_id
    });
    return { completed: false, travelling: true, command_id: command.command_id };
  }
  function advanceOrganismBehavior(world, organism, options = {}) {
    if (!organism || !organism.lifecycle || organism.lifecycle.state !== "alive") return { decided: false, reason: "organism_unavailable" };
    const state = ensureState(organism);
    const urgent = isUrgent(organism, state);
    if (!urgent && world.tick < state.next_decision_tick) return { decided: false, reason: "scheduled", next_decision_tick: state.next_decision_tick };
    const map = tileMap(world);
    discoverTiles(world, organism, state, map, options);
    const candidates = buildCandidates(world, organism, state, map, options);
    const exploration = exploreCandidate(world, organism, state, map, candidates);
    if (exploration) candidates.push(exploration);
    candidates.sort((a, b) => b.score - a.score || a.action.localeCompare(b.action) || a.y - b.y || a.x - b.x);
    const chosen = candidates[0] || null;
    // Reaching a frontier completes exploration; stale/dry targets are dropped instead of causing a decision loop.
    if (state.active_goal && (!organism.navigation || !organism.navigation.goal)) {
      const reached = Math.floor(organism.position.x) === state.active_goal.x && Math.floor(organism.position.y) === state.active_goal.y;
      if (state.active_goal.action === "explore" && reached) {
        record(world, organism, "organism_exploration_completed", { tile: { x: state.active_goal.x, y: state.active_goal.y } });
        state.active_goal = null; state.plan = [];
      } else if (!chosen || chosen.action !== state.active_goal.action ||
          chosen.x !== state.active_goal.x || chosen.y !== state.active_goal.y) {
        state.active_goal = null; state.plan = [];
      }
    }
    const interval = decisionInterval(organism, state), horizon = planHorizon(organism, state);
    state.last_decision_tick = world.tick;
    state.next_decision_tick = world.tick + interval;
    const trace = {
      tick: world.tick, urgent, interval, planning_horizon: horizon,
      chosen: chosen ? chosen.action : "wait", candidate_count: candidates.length,
      candidates: candidates.slice(0, 8).map(item => ({
        action: item.action, target: { x: item.x, y: item.y }, score: round(item.score),
        risk: round(item.risk || 0), factors: item.factors
      })),
      reason: chosen ? "highest_utility" : "no_known_viable_action"
    };
    state.last_decision = trace;
    state.decision_trace.push(trace);
    if (state.decision_trace.length > DEFAULTS.max_decision_trace) state.decision_trace.splice(0, state.decision_trace.length - DEFAULTS.max_decision_trace);
    if (!chosen) return { decided: true, action: "wait", urgent, interval, candidates: [] };
    const outcome = dispatchCandidate(world, organism, state, chosen, options);
    return { decided: true, action: chosen.action, urgent, interval, score: round(chosen.score), outcome, candidates: trace.candidates };
  }
  function advanceWorldBehavior(world, options = {}) {
    if (!world || !Array.isArray(world.organisms) || !Array.isArray(world.events) || !world.map) {
      throw new TypeError("A valid world with organisms, events, and map is required.");
    }
    const totals = { decisions: 0, urgent_decisions: 0, actions_started: 0, actions_completed: 0, actions_failed: 0, travelling: 0, waiting: 0 };
    world.organisms.forEach(organism => {
      if (!organism || !organism.lifecycle || organism.lifecycle.state !== "alive") return;
      const result = advanceOrganismBehavior(world, organism, options);
      if (!result.decided) return;
      totals.decisions++;
      if (result.urgent) totals.urgent_decisions++;
      if (result.action === "wait") totals.waiting++;
      if (result.outcome && result.outcome.travelling) totals.travelling++;
      if (result.outcome && result.outcome.completed) totals.actions_completed++;
      if (result.outcome && !result.outcome.completed && !result.outcome.travelling) totals.actions_failed++;
      if (result.outcome && result.outcome.command_id) totals.actions_started++;
    });
    return totals;
  }
  return Object.freeze({ DEFAULTS: Object.assign({}, DEFAULTS), ensureState, decisionInterval, planHorizon, advanceOrganismBehavior, advanceWorldBehavior });
});
