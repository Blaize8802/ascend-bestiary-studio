/* Multi-factor visual perception and decaying individual awareness, independent of rendering. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory([]);
  else root.ASCEND_SIM_PERCEPTION = factory(root.ASCEND_DATA && Array.isArray(root.ASCEND_DATA.skills) ? root.ASCEND_DATA.skills : []);
})(typeof self !== "undefined" ? self : this, function (DEFAULT_SKILL_CATALOG) {
  "use strict";

  const WEATHER_VISIBILITY = Object.freeze({
    clear: 1, cloudy: 0.96, wind: 0.98, rain: 0.82, heavy_rain: 0.68,
    fog: 0.48, dense_fog: 0.24, snow: 0.72, blizzard: 0.32,
    smoke: 0.34, sandstorm: 0.3, ashfall: 0.52
  });
  const TERRAIN_OPACITY = Object.freeze({
    "dense-forest": 0.24, forest: 0.14, "wet-forest": 0.16,
    "cloud-forest": 0.18, swamp: 0.1, marsh: 0.08, "charred-wetland": 0.1,
    "temperate-forest": 0.14, "cold-forest": 0.16, "oasis": 0.06
  });
  const STEALTH_TERMS = /stealth|sneak|shadow|camouflage|conceal|hide|undetect|dampen|silent|footstep/i;
  const PERCEPTION_TERMS = /perception|keen eye|keen sight|detect|awareness|tracking|senses|watchful|acute vision/i;

  function finite(value, fallback = 0) {
    const number = Number(value);
    return Number.isFinite(number) ? number : fallback;
  }
  function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
  function round(value, places = 4) { return Number(value.toFixed(places)); }
  function hash(value) {
    let result = 2166136261;
    const source = String(value);
    for (let i = 0; i < source.length; i++) {
      result ^= source.charCodeAt(i);
      result = Math.imul(result, 16777619);
    }
    return (result >>> 0).toString(36);
  }
  function merge(base, extra) {
    const result = base && typeof base === "object" && !Array.isArray(base) ? JSON.parse(JSON.stringify(base)) : {};
    if (!extra || typeof extra !== "object" || Array.isArray(extra)) return result;
    Object.keys(extra).forEach(key => {
      const value = extra[key];
      result[key] = value && typeof value === "object" && !Array.isArray(value)
        ? merge(result[key], value) : Array.isArray(value) ? value.slice() : value;
    });
    return result;
  }
  function speciesText(organism) {
    const template = organism && organism.template_snapshot || {};
    return [
      ...(Array.isArray(template.tags) ? template.tags : []),
      template.habitat || "", template.appearance || "", template.behavior || "",
      ...(Array.isArray(template.anatomy) ? template.anatomy : [])
    ].join(" ").toLowerCase();
  }
  function inferSpecialSenses(organism, configured) {
    const modes = new Set(Array.isArray(configured) ? configured.map(value => String(value).toLowerCase()) : []);
    const text = speciesText(organism);
    if (/nocturnal|night[- ]vision|dark vision|cave[- ]dweller|underground/i.test(text)) modes.add("night_vision");
    if (/thermal vision|heat vision|infrared/i.test(text)) modes.add("thermal_vision");
    if (/echolocation|sonar/i.test(text)) modes.add("echolocation");
    if (/vibration sense|vibration detection|tremor sense/i.test(text)) modes.add("vibration_sense");
    if (/magical sight|aura sight|mana sight/i.test(text)) modes.add("magical_sight");
    return [...modes].sort();
  }
  function normalizeSensoryProfile(organism) {
    const template = organism && organism.template_snapshot || {};
    const profile = merge(template.sensory_profile || {}, organism && organism.sensory_profile || {});
    const vision = profile.vision || {};
    const smell = profile.smell || {};
    const hearing = profile.hearing || {};
    const stats = organism && organism.stats || {};
    const tags = speciesText(organism);
    const lowLightDefault = /nocturnal|night|cave|underground|dark/i.test(tags) ? 0.7 : 0.18;
    return {
      vision: {
        range: clamp(finite(vision.range, 8 + Math.max(0, finite(stats.PER, 0)) * 0.08), 1, 80),
        field_of_view_degrees: clamp(finite(vision.field_of_view_degrees ?? vision.field_of_view, 180), 1, 360),
        low_light_sensitivity: clamp(finite(vision.low_light_sensitivity, lowLightDefault), 0, 1),
        contrast_sensitivity: clamp(finite(vision.contrast_sensitivity, 0.55), 0, 1),
        special_senses: inferSpecialSenses(organism, vision.special_senses || profile.special_senses),
        weather_resistance: merge({}, vision.weather_resistance || profile.weather_resistance || {}),
        eye_height: clamp(finite(vision.eye_height, 1.55), 0.2, 8),
        target_height_factor: clamp(finite(vision.target_height_factor, 0.55), 0.1, 1)
      },
      smell: {
        range: clamp(finite(smell.range, 5), 0, 80),
        sensitivity: clamp(finite(smell.sensitivity, 0.5), 0, 1),
        wind_tracking: smell.wind_tracking === true
      },
      hearing: {
        range: clamp(finite(hearing.range, 6), 0, 80),
        sensitivity: clamp(finite(hearing.sensitivity, 0.5), 0, 1),
        directional: hearing.directional !== false
      },
      recognition: {
        encounters_to_recognize: clamp(Math.floor(finite(profile.recognition && profile.recognition.encounters_to_recognize, 3)), 1, 100),
        memory_retention: clamp(finite(profile.recognition && profile.recognition.memory_retention, 1), 0.1, 3)
      }
    };
  }
  function tileMap(world) {
    const map = new Map();
    (world && world.map && Array.isArray(world.map.tiles) ? world.map.tiles : []).forEach(tile => {
      if (tile && Number.isInteger(tile.x) && Number.isInteger(tile.y)) map.set(tile.y + ":" + tile.x, tile);
    });
    return map;
  }
  function getTile(world, x, y, tiles) {
    if (!world || !world.map || x < 0 || y < 0 || x >= world.map.width || y >= world.map.height) return null;
    return (tiles || tileMap(world)).get(y + ":" + x) || null;
  }
  function lineCells(x0, y0, x1, y1) {
    const cells = [];
    let x = x0, y = y0;
    const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
    const dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
    let error = dx + dy;
    while (x !== x1 || y !== y1) {
      const twice = 2 * error;
      if (twice >= dy) { error += dy; x += sx; }
      if (twice <= dx) { error += dx; y += sy; }
      cells.push({ x, y });
    }
    return cells;
  }
  function objectOpacity(item, rayHeight, groundHeight) {
    if (!item || typeof item !== "object") return 0;
    const height = Math.max(0, finite(item.height, 2));
    if (rayHeight > groundHeight + height) return 0;
    if (item.blocks_sight === true) return 1;
    return clamp(finite(item.sight_opacity ?? item.opacity, 0), 0, 1);
  }
  function tileOpacity(tile, rayHeight) {
    if (!tile) return 1;
    const ground = finite(tile.elevation, 0);
    const clearance = rayHeight - ground;
    if (clearance < 0.12) return 1;
    let opacity = clamp(finite(tile.sight_opacity ?? tile.visibility_opacity, TERRAIN_OPACITY[String(tile.biome || "").toLowerCase()] || 0), 0, 1);
    if (clearance < 0.7) opacity = Math.max(opacity, 0.35);
    const objects = []
      .concat(Array.isArray(tile.obstacles) ? tile.obstacles : [])
      .concat(Array.isArray(tile.structures) ? tile.structures : []);
    objects.forEach(item => {
      const amount = objectOpacity(item, rayHeight, ground);
      opacity = 1 - (1 - opacity) * (1 - amount);
    });
    if (tile.blocks_sight === true) opacity = 1;
    return clamp(opacity, 0, 1);
  }
  function traceLineOfSight(world, observer, target, options = {}) {
    if (!observer || !observer.position || !target || !target.position || !world || !world.map) {
      return { visible: false, clarity: 0, blocked_reason: "invalid_observer_or_target", obstruction_tiles: [] };
    }
    const x0 = Math.floor(observer.position.x), y0 = Math.floor(observer.position.y);
    const x1 = Math.floor(target.position.x), y1 = Math.floor(target.position.y);
    const tiles = options.tiles || tileMap(world);
    const eyeHeight = finite(options.eye_height, 1.55);
    const observerZ = finite(observer.position.z, finite(getTile(world, x0, y0, tiles)?.elevation, 0)) + eyeHeight;
    const targetSize = String(target.template_snapshot && target.template_snapshot.size_height || "");
    const parsedHeight = Number((targetSize.match(/[0-9]+(?:\.[0-9]+)?/) || [])[0]);
    const targetHeight = Number.isFinite(parsedHeight) ? parsedHeight : 1.4;
    const targetZ = finite(target.position.z, finite(getTile(world, x1, y1, tiles)?.elevation, 0)) + targetHeight * finite(options.target_height_factor, 0.55);
    const cells = lineCells(x0, y0, x1, y1);
    if (cells.length <= 1) return { visible: true, clarity: 1, blocked_reason: null, obstruction_tiles: [] };
    let transmission = 1;
    const obstructions = [];
    const intermediates = cells.slice(0, -1);
    intermediates.forEach((cell, index) => {
      if (index === 0 && cell.x === x0 && cell.y === y0) return;
      const tile = getTile(world, cell.x, cell.y, tiles);
      if (!tile) {
        transmission = 0;
        obstructions.push({ x: cell.x, y: cell.y, reason: "missing_tile", opacity: 1 });
        return;
      }
      const progress = (index + 1) / (cells.length - 1);
      const rayHeight = observerZ + (targetZ - observerZ) * progress;
      const opacity = tileOpacity(tile, rayHeight);
      if (opacity > 0) {
        transmission *= 1 - opacity;
        obstructions.push({ x: cell.x, y: cell.y, reason: opacity >= 0.98 ? "opaque_obstacle" : "partial_obstruction", opacity: round(opacity) });
      }
    });
    const clarity = round(clamp(transmission, 0, 1));
    const minimum = clamp(finite(options.minimum_clarity, 0.12), 0, 1);
    return {
      visible: clarity >= minimum,
      clarity,
      blocked_reason: clarity < minimum ? "line_of_sight_blocked" : null,
      obstruction_tiles: obstructions
    };
  }
  function facingVector(observer) {
    const facing = observer && observer.facing || {};
    const x = finite(facing.x, 1), y = finite(facing.y, 0);
    const length = Math.hypot(x, y);
    return length > 1e-8 ? { x: x / length, y: y / length } : { x: 1, y: 0 };
  }
  function inFieldOfView(observer, target, degrees) {
    if (degrees >= 359.999) return true;
    const dx = target.position.x - observer.position.x;
    const dy = target.position.y - observer.position.y;
    const length = Math.hypot(dx, dy);
    if (length < 1e-8) return true;
    const facing = facingVector(observer);
    const cosine = clamp((facing.x * dx + facing.y * dy) / length, -1, 1);
    return Math.acos(cosine) * 180 / Math.PI <= degrees / 2 + 1e-8;
  }
  function environmentFor(world, options) {
    const worldEnvironment = world && world.environment || {};
    const overrides = options && options.environment || {};
    return merge(worldEnvironment, overrides);
  }
  function lightFor(world, observerTile, environment) {
    const explicit = environment.light_level ?? environment.ambient_light ?? (observerTile && observerTile.light_level);
    if (explicit != null) return clamp(finite(explicit, 1), 0, 1);
    const time = String(world && world.calendar && world.calendar.time_of_day || "afternoon").toLowerCase();
    return ({ night: 0.08, midnight: 0.05, morning: 0.62, evening: 0.42, afternoon: 1, day: 1 })[time] ?? 1;
  }
  function weatherFor(environment, observerTile, targetTile) {
    const raw = environment.weather ?? (targetTile && targetTile.weather) ?? (observerTile && observerTile.weather) ?? "clear";
    const type = typeof raw === "string" ? raw.toLowerCase().replace(/[ -]+/g, "_") : String(raw.type || "clear").toLowerCase().replace(/[ -]+/g, "_");
    const intensity = typeof raw === "object" ? clamp(finite(raw.intensity, 1), 0, 1) : 1;
    const visibility = WEATHER_VISIBILITY[type] ?? 0.9;
    return { type, intensity, factor: 1 - (1 - visibility) * intensity };
  }
  function environmentFactors(world, observer, target, profile, options = {}) {
    const tiles = options.tiles || tileMap(world);
    const observerTile = getTile(world, Math.floor(observer.position.x), Math.floor(observer.position.y), tiles);
    const targetTile = getTile(world, Math.floor(target.position.x), Math.floor(target.position.y), tiles);
    const environment = environmentFor(world, options);
    const light = lightFor(world, observerTile, environment);
    const modes = profile.vision.special_senses;
    const thermal = modes.includes("thermal_vision") || modes.includes("infrared");
    const darknessFactor = thermal ? 0.92 : modes.includes("night_vision")
      ? clamp(0.72 + profile.vision.low_light_sensitivity * 0.3, 0.72, 1)
      : clamp(0.18 + light * 0.82 + profile.vision.low_light_sensitivity * (1 - light) * 0.95, 0.12, 1);
    const weather = weatherFor(environment, observerTile, targetTile);
    const resistance = clamp(finite(profile.vision.weather_resistance[weather.type], 0), 0, 0.95);
    const weatherFactor = 1 - (1 - weather.factor) * (1 - resistance);
    const localVisibility = clamp(finite(targetTile && targetTile.visibility_factor, 1), 0.1, 1.5);
    return {
      light_level: light, weather: weather.type,
      darkness_factor: round(darknessFactor),
      weather_factor: round(weatherFactor),
      range_factor: round(clamp(darknessFactor * weatherFactor * localVisibility, 0.05, 1.5)),
      observer_tile: observerTile, target_tile: targetTile,
      environment
    };
  }
  function skillEntries(organism, catalog) {
    const known = new Map((Array.isArray(catalog) ? catalog : []).filter(skill => skill && skill.skill_id).map(skill => [skill.skill_id, skill]));
    const references = Array.isArray(organism && organism.skills) ? organism.skills :
      Array.isArray(organism && organism.template_snapshot && organism.template_snapshot.species_skills)
        ? organism.template_snapshot.species_skills : [];
    return references.map(reference => {
      const id = typeof reference === "string" ? reference : reference && reference.skill_id;
      const skill = known.get(id);
      return skill ? { skill, level: Math.max(1, finite(reference && reference.level, 1)) } : null;
    }).filter(Boolean);
  }
  function skillModifier(organism, catalog, terms, perLevel) {
    let score = 0;
    skillEntries(organism, catalog).forEach(({ skill, level }) => {
      const text = [skill.name, skill.skill_id, ...(skill.tags || []), skill.effect || ""].join(" ");
      if (terms.test(text)) score += perLevel * Math.min(level, 10);
    });
    return clamp(score, 0, 0.8);
  }
  function numericStat(stats, names) {
    for (const name of names) if (stats && Number.isFinite(Number(stats[name]))) return Math.max(0, Number(stats[name]));
    return null;
  }
  function targetConcealment(target, tile, catalog) {
    const stats = target.stats || {};
    const explicitStealth = numericStat(stats, ["STEALTH", "Stealth", "STL", "STE", "SNE"]);
    const stealthStat = explicitStealth == null
      ? clamp((finite(stats.AGI, 0) * 0.55 + finite(stats.DEX, 0) * 0.45) / 100, 0, 0.35)
      : clamp(explicitStealth / 100, 0, 1);
    const camouflageProfile = target.camouflage_profile || target.template_snapshot && target.template_snapshot.camouflage_profile || {};
    const rawRating = finite(camouflageProfile.rating, 0);
    const camouflageRating = clamp(rawRating <= 1 ? rawRating : rawRating / 10, 0, 1);
    const skills = skillModifier(target, catalog, STEALTH_TERMS, 0.13);
    const movementSignature = clamp(finite(camouflageProfile.movement_signature, 0.5), 0, 1);
    const moving = target.navigation && target.navigation.moving === true;
    const terrainAffinity = [].concat(camouflageProfile.terrain_affinity || []).map(value => String(value).toLowerCase());
    const terrain = String(tile && (tile.biome || tile.terrain) || "").toLowerCase();
    const matched = terrainAffinity.includes(terrain);
    const habitatText = String(target.template_snapshot && target.template_snapshot.habitat || "").toLowerCase();
    const habitatMatch = !terrainAffinity.length && terrain && habitatText.includes(terrain);
    const coverBonus = matched || habitatMatch ? 0.12 : 0;
    const postureBonus = target.stealth_state === "crouching" || target.stealth_state === "hidden" ? 0.12 : 0;
    const movementPenalty = moving ? movementSignature * 0.08 : 0;
    const total = clamp(camouflageRating * 0.32 + stealthStat * 0.3 + skills + coverBonus + postureBonus - movementPenalty, 0, 0.88);
    return {
      total: round(total), camouflage: round(camouflageRating), stealth_stat: round(stealthStat),
      stealth_skill_bonus: round(skills), terrain_match: matched || habitatMatch,
      movement_penalty: round(movementPenalty), posture_bonus: round(postureBonus)
    };
  }
  function detectBySight(world, observer, target, options = {}) {
    if (!world || !observer || !target || observer.individual_id === target.individual_id ||
        !observer.position || !target.position) return { detected: false, reason: "invalid_pair", score: 0 };
    if (target.lifecycle && target.lifecycle.state !== "alive") return { detected: false, reason: "target_not_alive", score: 0 };
    const distance = Math.hypot(target.position.x - observer.position.x, target.position.y - observer.position.y);
    const profile = normalizeSensoryProfile(observer);
    const factors = environmentFactors(world, observer, target, profile, options);
    const maxRange = profile.vision.range * factors.range_factor;
    if (distance > maxRange + 1e-8) return {
      detected: false, reason: "out_of_range", score: 0, distance: round(distance),
      range: round(maxRange), factors: { light: factors.darkness_factor, weather: factors.weather_factor }
    };
    if (!inFieldOfView(observer, target, profile.vision.field_of_view_degrees)) {
      return { detected: false, reason: "outside_field_of_view", score: 0, distance: round(distance), range: round(maxRange) };
    }
    const sight = traceLineOfSight(world, observer, target, {
      eye_height: profile.vision.eye_height,
      target_height_factor: profile.vision.target_height_factor,
      minimum_clarity: options.minimum_clarity,
      tiles: options.tiles
    });
    if (!sight.visible) return {
      detected: false, reason: sight.blocked_reason, score: 0, distance: round(distance),
      range: round(maxRange), line_of_sight: sight
    };
    const observerStats = observer.stats || {};
    const perceptionStat = numericStat(observerStats, ["PER", "PERCEPTION", "WIS", "SEN"]);
    const observerSkill = skillModifier(observer, options.skill_catalog || DEFAULT_SKILL_CATALOG, PERCEPTION_TERMS, 0.1);
    const acuity = clamp(0.72 + (perceptionStat == null ? 0 : perceptionStat / 180) + observerSkill, 0.55, 1.45);
    const concealment = targetConcealment(target, factors.target_tile, options.skill_catalog || DEFAULT_SKILL_CATALOG);
    const distanceFactor = clamp(1 - (distance / Math.max(0.001, maxRange)) * 0.38, 0.3, 1);
    const contrast = profile.vision.contrast_sensitivity;
    const score = clamp(sight.clarity * distanceFactor * acuity * (0.72 + contrast * 0.28) * (1 - concealment.total), 0, 1);
    const threshold = clamp(finite(options.detection_threshold, 0.2), 0.02, 0.98);
    const modes = profile.vision.special_senses;
    const thermal = modes.includes("thermal_vision") || modes.includes("infrared");
    const magical = modes.includes("magical_sight");
    const targetHeat = target.sensory_signature && target.sensory_signature.heat === false ? 0 : 1;
    const magicalSignature = Boolean(target.sensory_signature && target.sensory_signature.magical) ||
      Boolean(target.resources && ((target.resources.aura && target.resources.aura.current > 0) || (target.resources.mana && target.resources.mana.current > 0)));
    const specialBonus = (thermal && targetHeat > 0 ? 0.08 : 0) + (magical && magicalSignature ? 0.08 : 0);
    const finalScore = round(clamp(score + specialBonus, 0, 1));
    const detected = finalScore >= threshold;
    return {
      detected, reason: detected ? null : "concealment_exceeds_sight",
      score: finalScore, threshold, distance: round(distance), range: round(maxRange),
      line_of_sight: sight,
      factors: {
        light: factors.darkness_factor, weather: factors.weather_factor,
        acuity: round(acuity), distance: round(distanceFactor),
        special_senses_bonus: round(specialBonus), concealment
      }
    };
  }
  function recordKnowledge(observer, target, detection, world, options = {}) {
    observer.knowledge = observer.knowledge && typeof observer.knowledge === "object" ? observer.knowledge : {};
    observer.knowledge.targets = Array.isArray(observer.knowledge.targets) ? observer.knowledge.targets : [];
    const tick = Math.max(0, Math.floor(finite(world.tick, 0)));
    let entry = observer.knowledge.targets.find(item => item && item.target_id === target.individual_id);
    if (!entry) {
      entry = {
        target_id: target.individual_id, species_key: target.species_key,
        last_known_position: null, confidence: 0, last_seen_tick: null,
        sources: [], recognition: { encounters: 0, familiarity: 0, recognized: false, known_name: null }
      };
      observer.knowledge.targets.push(entry);
    }
    const recognition = entry.recognition || (entry.recognition = { encounters: 0, familiarity: 0, recognized: false, known_name: null });
    if (entry.last_seen_tick !== tick) {
      recognition.encounters = Math.max(0, Math.floor(finite(recognition.encounters, 0))) + 1;
      recognition.familiarity = round(clamp(recognition.encounters / normalizeSensoryProfile(observer).recognition.encounters_to_recognize, 0, 1));
    }
    entry.species_key = target.species_key;
    entry.last_known_position = { x: target.position.x, y: target.position.y, z: finite(target.position.z, 0) };
    entry.confidence = round(Math.max(detection.score, finite(entry.confidence, 0) * 0.65));
    entry.last_seen_tick = tick;
    entry.last_seen_day = Math.max(1, Math.floor(finite(world.calendar && world.calendar.day, 1)));
    entry.sources = Array.isArray(entry.sources) ? entry.sources : [];
    if (!entry.sources.includes("sight")) entry.sources.push("sight");
    const threshold = normalizeSensoryProfile(observer).recognition.encounters_to_recognize;
    const newlyRecognized = !recognition.recognized && recognition.encounters >= threshold;
    if (newlyRecognized) {
      recognition.recognized = true;
      recognition.known_name = target.identity && target.identity.name || null;
      const event = {
        event_id: "perception-" + hash([world.world_id, observer.individual_id, target.individual_id, tick, "recognized"].join("|")),
        type: "organism_recognized",
        tick,
        observer_id: observer.individual_id,
        target_id: target.individual_id,
        species_key: target.species_key,
        known_name: recognition.known_name,
        channel: "sight",
        encounters: recognition.encounters
      };
      world.events.push(event);
      observer.history = Array.isArray(observer.history) ? observer.history : [];
      observer.history.push({ tick, type: event.type, target_id: target.individual_id, details: { channel: "sight", encounters: recognition.encounters } });
    }
    return { target_id: target.individual_id, confidence: entry.confidence, recognized: recognition.recognized, newly_recognized: newlyRecognized };
  }
  function observeOrganisms(world, observerId, options = {}) {
    const observer = world && Array.isArray(world.organisms) && world.organisms.find(item => item && item.individual_id === observerId);
    if (!observer || !observer.lifecycle || observer.lifecycle.state !== "alive") {
      return { observer_id: observerId, detections: [], recognized: [], reason: "observer_unavailable" };
    }
    const candidates = Array.isArray(options.candidate_organisms) ? options.candidate_organisms : world.organisms;
    const scanOptions = Object.assign({}, options, { tiles: options.tiles || tileMap(world) });
    const detections = [], recognized = [];
    candidates.forEach(target => {
      if (!target || target.individual_id === observerId) return;
      const detection = detectBySight(world, observer, target, scanOptions);
      if (!detection.detected) return;
      const memory = recordKnowledge(observer, target, detection, world, options);
      detections.push(Object.assign({ target_id: target.individual_id, species_key: target.species_key }, detection));
      if (memory.newly_recognized) recognized.push(target.individual_id);
    });
    return { observer_id: observerId, detections, recognized, reason: null };
  }
  function advanceKnowledge(world, options = {}) {
    const days = finite(options.days, 1);
    if (!Number.isFinite(days) || days < 0 || days > 10000) throw new RangeError("Knowledge decay days must be between 0 and 10000.");
    const baseRate = clamp(finite(options.memory_decay_per_day, 0.06), 0, 1);
    let decayed = 0;
    (world && Array.isArray(world.organisms) ? world.organisms : []).forEach(organism => {
      const entries = organism && organism.knowledge && organism.knowledge.targets;
      if (!Array.isArray(entries)) return;
      const intelligence = finite(organism.stats && (organism.stats.INT ?? organism.stats.WIS), 0);
      const profile = normalizeSensoryProfile(organism);
      const retention = profile.recognition.memory_retention * clamp(1 + intelligence / 150, 1, 2);
      entries.forEach(entry => {
        if (!entry || finite(entry.confidence, 0) <= 0) return;
        entry.confidence = round(clamp(finite(entry.confidence, 0) - baseRate * days / retention, 0, 1));
        decayed++;
      });
    });
    return { decayed_entries: decayed };
  }
  function advanceWorldPerception(world, options = {}) {
    if (!world || !Array.isArray(world.organisms) || !Array.isArray(world.events)) {
      throw new TypeError("A valid simulation world is required.");
    }
    const decay = advanceKnowledge(world, { days: options.days == null ? 1 : options.days, memory_decay_per_day: options.memory_decay_per_day });
    const buckets = new Map();
    world.organisms.forEach(organism => {
      if (!organism || !organism.position || !organism.lifecycle || organism.lifecycle.state !== "alive") return;
      const x = Math.floor(organism.position.x), y = Math.floor(organism.position.y);
      const key = y + ":" + x;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(organism);
    });
    const totals = { observers: 0, detections: 0, recognized: 0, decayed_entries: decay.decayed_entries };
    world.organisms.forEach(observer => {
      if (!observer || !observer.lifecycle || observer.lifecycle.state !== "alive" || !observer.position) return;
      const profile = normalizeSensoryProfile(observer);
      const radius = Math.ceil(profile.vision.range * 1.5);
      const x = Math.floor(observer.position.x), y = Math.floor(observer.position.y);
      const nearby = [];
      for (let row = y - radius; row <= y + radius; row++) {
        for (let column = x - radius; column <= x + radius; column++) {
          const bucket = buckets.get(row + ":" + column);
          if (bucket) nearby.push(...bucket);
        }
      }
      const result = observeOrganisms(world, observer.individual_id, Object.assign({}, options, { candidate_organisms: nearby }));
      totals.observers++;
      totals.detections += result.detections.length;
      totals.recognized += result.recognized.length;
    });
    return totals;
  }

  return Object.freeze({
    normalizeSensoryProfile,
    traceLineOfSight,
    detectBySight,
    observeOrganisms,
    advanceKnowledge,
    advanceWorldPerception
  });
});
