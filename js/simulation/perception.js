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
        wind_tracking: smell.wind_tracking === true,
        retention_days: clamp(finite(smell.retention_days, 2), 0.05, 30),
        decay_per_day: clamp(finite(smell.decay_per_day, 0.42), 0.01, 10),
        direction_accuracy: clamp(finite(smell.direction_accuracy, 0.8), 0, 1)
      },
      hearing: {
        range: clamp(finite(hearing.range, 6), 0, 80),
        sensitivity: clamp(finite(hearing.sensitivity, 0.5), 0, 1),
        directional: hearing.directional !== false,
        threshold: clamp(finite(hearing.threshold, 0.16), 0.01, 1),
        retention_ticks: clamp(Math.floor(finite(hearing.retention_ticks, 1)), 1, 24)
      },
      thermal: {
        range: clamp(finite(profile.thermal && profile.thermal.range, vision.range || 8), 0, 80),
        sensitivity: clamp(finite(profile.thermal && profile.thermal.sensitivity, 0.6), 0, 1),
        threshold: clamp(finite(profile.thermal && profile.thermal.threshold, 0.16), 0.01, 1)
      },
      magical: {
        range: clamp(finite(profile.magical && profile.magical.range, (vision.range || 8) * 0.8), 0, 80),
        sensitivity: clamp(finite(profile.magical && profile.magical.sensitivity, 0.6), 0, 1),
        threshold: clamp(finite(profile.magical && profile.magical.threshold, 0.16), 0.01, 1),
        detect_mana: !(profile.magical && profile.magical.detect_mana === false),
        detect_aura: !(profile.magical && profile.magical.detect_aura === false),
        detect_soul: profile.magical && profile.magical.detect_soul === true
      },
      echolocation: {
        range: clamp(finite(profile.echolocation && profile.echolocation.range, (vision.range || 8) * 0.8), 0, 80),
        sensitivity: clamp(finite(profile.echolocation && profile.echolocation.sensitivity, 0.6), 0, 1),
        threshold: clamp(finite(profile.echolocation && profile.echolocation.threshold, 0.15), 0.01, 1),
        ping_interval_ticks: clamp(Math.floor(finite(profile.echolocation && profile.echolocation.ping_interval_ticks, 1)), 1, 100),
        directional: !profile.echolocation || profile.echolocation.directional !== false
      },
      vibration: {
        range: clamp(finite(profile.vibration && profile.vibration.range, 6), 0, 80),
        sensitivity: clamp(finite(profile.vibration && profile.vibration.sensitivity, 0.6), 0, 1),
        threshold: clamp(finite(profile.vibration && profile.vibration.threshold, 0.14), 0.01, 1),
        detect_stationary: profile.vibration && profile.vibration.detect_stationary === true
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
    const darknessFactor = modes.includes("night_vision")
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
    const detected = score >= threshold;
    return {
      detected, reason: detected ? null : "concealment_exceeds_sight",
      channel: "sight", score: round(score), threshold, distance: round(distance), range: round(maxRange),
      source_position: { x: target.position.x, y: target.position.y, z: finite(target.position.z, 0) },
      line_of_sight: sight,
      factors: {
        light: factors.darkness_factor, weather: factors.weather_factor,
        acuity: round(acuity), distance: round(distanceFactor), concealment
      }
    };
  }

  function sensoryState(world) {
    world.sensory = world.sensory && typeof world.sensory === "object" ? world.sensory : {};
    world.sensory.scent_trails = Array.isArray(world.sensory.scent_trails) ? world.sensory.scent_trails : [];
    world.sensory.sound_events = Array.isArray(world.sensory.sound_events) ? world.sensory.sound_events : [];
    return world.sensory;
  }
  function windVector(environment) {
    const raw = environment && (environment.wind_direction || environment.wind && environment.wind.direction);
    if (raw && typeof raw === "object") {
      const x = finite(raw.x, 0), y = finite(raw.y, 0), length = Math.hypot(x, y);
      return length > 1e-8 ? { x: x / length, y: y / length } : { x: 0, y: 0 };
    }
    const directions = {
      n: [0, -1], north: [0, -1], ne: [Math.SQRT1_2, -Math.SQRT1_2], northeast: [Math.SQRT1_2, -Math.SQRT1_2],
      e: [1, 0], east: [1, 0], se: [Math.SQRT1_2, Math.SQRT1_2], southeast: [Math.SQRT1_2, Math.SQRT1_2],
      s: [0, 1], south: [0, 1], sw: [-Math.SQRT1_2, Math.SQRT1_2], southwest: [-Math.SQRT1_2, Math.SQRT1_2],
      w: [-1, 0], west: [-1, 0], nw: [-Math.SQRT1_2, -Math.SQRT1_2], northwest: [-Math.SQRT1_2, -Math.SQRT1_2]
    };
    const value = directions[String(raw || "").toLowerCase()];
    return value ? { x: value[0], y: value[1] } : { x: 0, y: 0 };
  }
  function distance2d(a, b) { return Math.hypot(finite(a && a.x, 0) - finite(b && b.x, 0), finite(a && a.y, 0) - finite(b && b.y, 0)); }
  function bearing(from, to) {
    const dx = finite(to && to.x, 0) - finite(from && from.x, 0);
    const dy = finite(to && to.y, 0) - finite(from && from.y, 0);
    const length = Math.hypot(dx, dy);
    return length > 1e-8 ? { x: round(dx / length), y: round(dy / length) } : { x: 0, y: 0 };
  }
  function pathFactor(world, from, to, channel, options = {}) {
    const tiles = options.tiles || tileMap(world);
    const cells = lineCells(Math.floor(from.x), Math.floor(from.y), Math.floor(to.x), Math.floor(to.y));
    let transmission = 1;
    const blocked = [];
    const defaults = {
      scent: { forest: 0.06, "dense-forest": 0.14, swamp: 0.08, water: 0.2 },
      sound: { forest: 0.08, "dense-forest": 0.16, swamp: 0.1, water: 0.05 },
      thermal: {}, magical: {}, echo: { forest: 0.06, "dense-forest": 0.12 }, vibration: {}
    };
    const property = {
      scent: ["scent_absorption", "odor_absorption", "blocks_scent"],
      sound: ["sound_opacity", "acoustic_opacity", "blocks_sound"],
      thermal: ["thermal_opacity", "blocks_thermal"],
      magical: ["magical_opacity", "blocks_magic"],
      echo: ["sound_opacity", "acoustic_opacity", "blocks_sound"],
      vibration: ["vibration_absorption", "vibration_opacity", "blocks_vibration"]
    }[channel];
    cells.slice(0, -1).forEach(cell => {
      const tile = getTile(world, cell.x, cell.y, tiles);
      if (!tile) { transmission = 0; blocked.push({ x: cell.x, y: cell.y, reason: "missing_tile" }); return; }
      const type = String(tile.terrain || tile.biome || "").toLowerCase();
      let opacity;
      if (channel === "vibration") {
        const defaultConductivity = /rock|stone|soil|ground|mud/i.test(type) ? 0.82 : /water|sand|ash/i.test(type) ? 0.28 : 0.55;
        const conductivity = clamp(finite(tile.vibration_conductivity, defaultConductivity), 0, 1);
        opacity = 1 - conductivity;
        opacity = Math.max(opacity, clamp(finite(tile.vibration_absorption, 0), 0, 1));
      } else {
        opacity = clamp(finite(tile[property[0]], defaults[channel][type] || 0), 0, 1);
        const alternate = property[1] ? tile[property[1]] : null;
        if (typeof alternate === "number" && Number.isFinite(alternate)) opacity = Math.max(opacity, clamp(alternate, 0, 1));
      }
      if (tile[property[1]] === true || tile[property[2]] === true) opacity = 1;
      const obstacles = [].concat(Array.isArray(tile.obstacles) ? tile.obstacles : [], Array.isArray(tile.structures) ? tile.structures : []);
      obstacles.forEach(item => {
        if (!item || typeof item !== "object") return;
        const blockedFlag = channel === "scent" ? item.blocks_scent :
          channel === "sound" || channel === "echo" ? item.blocks_sound :
          channel === "thermal" ? item.blocks_thermal :
          channel === "magical" ? item.blocks_magic : item.blocks_vibration;
        const field = channel === "scent" ? (item.scent_absorption == null ? item.odor_absorption : item.scent_absorption) :
          channel === "sound" || channel === "echo" ? (item.sound_opacity == null ? item.acoustic_opacity : item.sound_opacity) :
          channel === "thermal" ? item.thermal_opacity :
          channel === "magical" ? item.magical_opacity : (item.vibration_absorption == null ? item.vibration_opacity : item.vibration_absorption);
        const amount = blockedFlag === true ? 1 : clamp(finite(field, 0), 0, 1);
        opacity = 1 - (1 - opacity) * (1 - amount);
      });
      transmission *= 1 - opacity;
      if (opacity > 0.01) blocked.push({ x: cell.x, y: cell.y, opacity: round(opacity) });
    });
    return { transmission: round(clamp(transmission, 0, 1)), obstructions: blocked };
  }
  function targetSignature(target, key, fallback) {
    const signature = target && target.sensory_signature || {};
    const value = signature[key];
    if (value === false) return 0;
    return clamp(finite(value, fallback), 0, 2);
  }
  function weatherIntensity(environment, names) {
    const raw = environment && environment.weather;
    const type = typeof raw === "string" ? raw.toLowerCase().replace(/[ -]+/g, "_") : String(raw && raw.type || "clear").toLowerCase().replace(/[ -]+/g, "_");
    const intensity = typeof raw === "object" ? clamp(finite(raw.intensity, 1), 0, 1) : 1;
    return names[type] == null ? 0 : names[type] * intensity;
  }
  function emitScent(world, sourceId, options = {}) {
    if (!world || !Array.isArray(world.organisms)) throw new TypeError("A valid world is required to emit scent.");
    const source = world.organisms.find(item => item && item.individual_id === sourceId);
    if (!source || !source.position || !source.lifecycle || source.lifecycle.state !== "alive") return { emitted: false, reason: "source_unavailable" };
    const signature = targetSignature(source, "scent_strength", 0.65);
    const scentMasking = clamp(finite(source.sensory_signature && source.sensory_signature.scent_masking, finite(source.camouflage_profile && source.camouflage_profile.scent_masking, 0)), 0, 0.95);
    if (signature <= 0 || scentMasking >= 0.99) return { emitted: false, reason: "no_scent_signature" };
    const state = sensoryState(world);
    const tick = Math.max(0, Math.floor(finite(options.tick, world.tick)));
    const point = options.position || source.position;
    const trail = {
      trail_id: "scent-" + hash([world.world_id, sourceId, tick, state.scent_trails.length].join("|")),
      source_id: sourceId, species_key: source.species_key,
      x: finite(point.x, source.position.x), y: finite(point.y, source.position.y), z: finite(point.z, source.position.z),
      intensity: round(clamp(finite(options.intensity, signature * (1 - scentMasking)), 0, 2)),
      tick, kind: String(options.kind || "organism")
    };
    state.scent_trails.push(trail);
    return { emitted: true, trail };
  }
  function emitSound(world, sourceId, options = {}) {
    if (!world || !Array.isArray(world.organisms)) throw new TypeError("A valid world is required to emit sound.");
    const source = world.organisms.find(item => item && item.individual_id === sourceId);
    if (!source || !source.position || !source.lifecycle || source.lifecycle.state !== "alive") return { emitted: false, reason: "source_unavailable" };
    const state = sensoryState(world);
    const tick = Math.max(0, Math.floor(finite(options.tick, world.tick)));
    const point = options.position || source.position;
    const strength = clamp(finite(options.strength, 0.5), 0, 2);
    if (strength <= 0) return { emitted: false, reason: "silent" };
    const sound = {
      sound_id: "sound-" + hash([world.world_id, sourceId, tick, state.sound_events.length, options.kind || "sound"].join("|")),
      source_id: sourceId, species_key: source.species_key,
      x: finite(point.x, source.position.x), y: finite(point.y, source.position.y), z: finite(point.z, source.position.z),
      strength: round(strength), kind: String(options.kind || "vocalization"),
      tick, expires_tick: tick + clamp(Math.floor(finite(options.duration_ticks, 1)), 1, 24)
    };
    state.sound_events.push(sound);
    return { emitted: true, sound };
  }
  function advanceScentTrails(world, options = {}) {
    const state = sensoryState(world);
    const tick = Math.max(0, Math.floor(finite(world.tick, 0)));
    let emitted = 0;
    (world.organisms || []).forEach(organism => {
      if (!organism || !organism.lifecycle || organism.lifecycle.state !== "alive" || !organism.position) return;
      const existing = state.scent_trails.some(trail => trail && trail.source_id === organism.individual_id && trail.tick === tick);
      if (!existing && emitScent(world, organism.individual_id, { tick }).emitted) emitted++;
    });
    const daysPerTick = clamp(finite(options.days, 1 / 24), 0, 10);
    const maxAge = Math.max(1, ...((world.organisms || []).map(organism => normalizeSensoryProfile(organism).smell.retention_days)));
    state.scent_trails = state.scent_trails.filter(trail => {
      if (!trail) return false;
      const age = Math.max(0, tick - finite(trail.tick, tick)) * daysPerTick;
      return age <= maxAge && finite(trail.intensity, 0) > 0.01;
    });
    if (state.scent_trails.length > 20000) state.scent_trails.splice(0, state.scent_trails.length - 20000);
    return { emitted, trails: state.scent_trails.length };
  }
  function advanceMovementSounds(world) {
    const state = sensoryState(world);
    let emitted = 0;
    (world.organisms || []).forEach(organism => {
      if (!organism || !organism.navigation || organism.navigation.moving !== true ||
          !organism.lifecycle || organism.lifecycle.state !== "alive") return;
      const strength = targetSignature(organism, "footstep_strength", 0.42) * (1 - clamp(finite(organism.stealth_footprint, 0), 0, 0.9));
      if (strength <= 0.01) return;
      if (!state.sound_events.some(sound => sound && sound.source_id === organism.individual_id && sound.tick === world.tick && sound.kind === "footsteps")) {
        if (emitSound(world, organism.individual_id, { kind: "footsteps", strength }).emitted) emitted++;
      }
    });
    const tick = Math.max(0, Math.floor(finite(world.tick, 0)));
    state.sound_events = state.sound_events.filter(sound => sound && finite(sound.expires_tick, sound.tick) >= tick);
    if (state.sound_events.length > 5000) state.sound_events.splice(0, state.sound_events.length - 5000);
    return { emitted, sounds: state.sound_events.length };
  }
  function detectBySmell(world, observer, target, options = {}) {
    if (!world || !observer || !target || observer.individual_id === target.individual_id || !observer.position || !target.position)
      return { detected: false, reason: "invalid_pair", score: 0, channel: "smell" };
    if (target.lifecycle && target.lifecycle.state !== "alive") return { detected: false, reason: "target_not_alive", score: 0, channel: "smell" };
    const profile = normalizeSensoryProfile(observer), range = profile.smell.range;
    if (range <= 0 || profile.smell.sensitivity <= 0) return { detected: false, reason: "smell_unavailable", score: 0, channel: "smell" };
    const state = sensoryState(world), tick = Math.max(0, Math.floor(finite(world.tick, 0)));
    const daysPerTick = clamp(finite(options.days, 1 / 24), 0, 10);
    const environment = environmentFor(world, options);
    const wind = windVector(environment);
    const windSpeed = clamp(finite(environment.wind_strength ?? (environment.wind && environment.wind.strength), 0), 0, 1);
    const trails = state.scent_trails.filter(trail => trail && trail.source_id === target.individual_id);
    let best = null;
    trails.forEach(trail => {
      const point = { x: trail.x, y: trail.y, z: trail.z };
      const distance = distance2d(observer.position, point);
      const maxRange = range * (0.35 + profile.smell.sensitivity * 0.65);
      if (distance < 1e-8 || distance > maxRange + 1e-8) return;
      const ageDays = Math.max(0, tick - trail.tick) * daysPerTick;
      if (ageDays > profile.smell.retention_days) return;
      const toObserver = bearing(point, observer.position);
      const windAlignment = wind.x || wind.y ? clamp(toObserver.x * wind.x + toObserver.y * wind.y, -1, 1) : 0;
      const windFactor = windSpeed > 0 ? 1 + windAlignment * windSpeed * 0.62 : 1;
      const rain = weatherIntensity(environment, { rain: 0.25, heavy_rain: 0.58, blizzard: 0.22 });
      const rainFactor = 1 - rain;
      const path = pathFactor(world, observer.position, point, "scent", options);
      const trailStrength = finite(trail.intensity, 0.65) * Math.exp(-profile.smell.decay_per_day * ageDays);
      const rangeFactor = clamp(1 - distance / Math.max(0.01, maxRange * 1.3), 0.08, 1);
      const score = clamp(trailStrength * profile.smell.sensitivity * windFactor * rainFactor * path.transmission * rangeFactor, 0, 1);
      if (!best || score > best.score) best = {
        score, distance, point, age_days: ageDays, wind_alignment: windAlignment,
        wind_factor: windFactor, rain_factor: rainFactor, transmission: path.transmission,
        obstructions: path.obstructions
      };
    });
    if (!best) return { detected: false, reason: trails.length ? "scent_out_of_range_or_decayed" : "no_scent_trail", score: 0, channel: "smell" };
    const threshold = clamp(finite(options.smell_threshold, 0.1), 0.01, 1);
    const detected = best.score >= threshold;
    const certainty = profile.smell.wind_tracking ? profile.smell.direction_accuracy : profile.smell.direction_accuracy * 0.5;
    const direction = bearing(observer.position, best.point);
    return {
      detected, reason: detected ? null : "scent_too_weak", channel: "smell",
      score: round(best.score), threshold, distance: round(best.distance), range,
      source_position: best.point,
      direction: { x: round(direction.x * certainty), y: round(direction.y * certainty) },
      factors: {
        trail_age_days: round(best.age_days), wind_alignment: round(best.wind_alignment),
        wind: round(best.wind_factor), rain: round(best.rain_factor),
        terrain_transmission: best.transmission, direction_certainty: round(certainty),
        obstructions: best.obstructions
      }
    };
  }
  function detectByHearing(world, observer, target, options = {}) {
    if (!world || !observer || !target || observer.individual_id === target.individual_id || !observer.position || !target.position)
      return { detected: false, reason: "invalid_pair", score: 0, channel: "hearing" };
    if (target.lifecycle && target.lifecycle.state !== "alive") return { detected: false, reason: "target_not_alive", score: 0, channel: "hearing" };
    const profile = normalizeSensoryProfile(observer), range = profile.hearing.range;
    if (range <= 0 || profile.hearing.sensitivity <= 0) return { detected: false, reason: "hearing_unavailable", score: 0, channel: "hearing" };
    const state = sensoryState(world), tick = Math.max(0, Math.floor(finite(world.tick, 0)));
    const environment = environmentFor(world, options), wind = windVector(environment);
    const windSpeed = clamp(finite(environment.wind_strength ?? (environment.wind && environment.wind.strength), 0), 0, 1);
    const candidates = state.sound_events.filter(sound => sound && sound.source_id === target.individual_id &&
      tick <= finite(sound.expires_tick, sound.tick) && tick - finite(sound.tick, tick) <= profile.hearing.retention_ticks);
    let best = null;
    candidates.forEach(sound => {
      const point = { x: sound.x, y: sound.y, z: sound.z };
      const distance = distance2d(observer.position, point);
      const maxRange = range * (0.35 + profile.hearing.sensitivity * 0.65);
      if (distance > maxRange + 1e-8) return;
      const path = pathFactor(world, observer.position, point, "sound", options);
      if (path.transmission <= 0) return;
      const directionToObserver = bearing(point, observer.position);
      const windAlignment = wind.x || wind.y ? directionToObserver.x * wind.x + directionToObserver.y * wind.y : 0;
      const windFactor = clamp(1 + windAlignment * windSpeed * 0.22, 0.72, 1.22);
      const distanceFactor = 1 / (1 + distance * 0.12 + distance * distance * 0.012);
      const score = clamp(finite(sound.strength, 0.5) * profile.hearing.sensitivity * path.transmission * windFactor * distanceFactor, 0, 1);
      if (!best || score > best.score) best = { score, distance, point, kind: sound.kind, path, windAlignment, windFactor, soundId: sound.sound_id };
    });
    if (!best) return { detected: false, reason: candidates.length ? "sound_out_of_range_or_obstructed" : "no_sound", score: 0, channel: "hearing" };
    const threshold = profile.hearing.threshold;
    const detected = best.score >= threshold;
    const direction = bearing(observer.position, best.point);
    return {
      detected, reason: detected ? null : "sound_too_weak", channel: "hearing",
      score: round(best.score), threshold, distance: round(best.distance), range,
      source_position: best.point,
      direction: profile.hearing.directional ? direction : null,
      sound_kind: best.kind, sound_id: best.soundId,
      factors: {
        wind_alignment: round(best.windAlignment), wind: round(best.windFactor),
        distance: round(1 / (1 + best.distance * 0.12 + best.distance * best.distance * 0.012)),
        terrain_transmission: best.path.transmission, obstructions: best.path.obstructions
      }
    };
  }
  function detectByThermal(world, observer, target, options = {}) {
    if (!world || !observer || !target || observer.individual_id === target.individual_id || !observer.position || !target.position) return { detected: false, reason: "invalid_pair", score: 0, channel: "thermal" };
    if (target.lifecycle && target.lifecycle.state !== "alive") return { detected: false, reason: "target_not_alive", score: 0, channel: "thermal" };
    const modes = normalizeSensoryProfile(observer).vision.special_senses;
    if (!modes.includes("thermal_vision") && !modes.includes("infrared")) return { detected: false, reason: "sense_unavailable", score: 0, channel: "thermal" };
    const profile = normalizeSensoryProfile(observer), config = profile.thermal;
    if (target.sensory_signature && target.sensory_signature.heat === false) return { detected: false, reason: "no_heat_signature", score: 0, channel: "thermal" };
    const distance = distance2d(observer.position, target.position);
    if (distance > config.range + 1e-8) return { detected: false, reason: "out_of_range", score: 0, channel: "thermal" };
    const path = pathFactor(world, observer.position, target.position, "thermal", options);
    const heat = targetSignature(target, "heat_strength", 0.7);
    const tile = getTile(world, Math.floor(target.position.x), Math.floor(target.position.y), options.tiles || tileMap(world));
    const ambient = finite(environmentFor(world, options).temperature_c, finite(tile && tile.temperature_c, 15));
    const body = finite(target.sensory_signature && target.sensory_signature.temperature_c, ambient + 8);
    const contrast = clamp(Math.abs(body - ambient) / 24, 0, 1);
    const concealment = clamp(finite(target.sensory_signature && target.sensory_signature.thermal_concealment, 0), 0, 0.95);
    const score = clamp(heat * config.sensitivity * Math.max(contrast, 0.12) * path.transmission * (1 - concealment) * clamp(1 - distance / Math.max(1, config.range * 1.4), 0.1, 1), 0, 1);
    const detected = score >= config.threshold;
    return {
      detected, reason: detected ? null : path.transmission <= 0 ? "thermal_path_blocked" : "thermal_signature_too_weak",
      channel: "thermal", score: round(score), threshold: config.threshold, distance: round(distance), range: config.range,
      source_position: { x: target.position.x, y: target.position.y, z: finite(target.position.z, 0) },
      factors: { heat: round(heat), contrast: round(contrast), thermal_concealment: round(concealment), transmission: path.transmission, obstructions: path.obstructions }
    };
  }
  function magicalStrength(target, profile) {
    const signature = target && target.sensory_signature || {};
    if (signature.magical === false) return 0;
    let strength = clamp(finite(signature.magical_strength, signature.magical ? 0.8 : 0), 0, 1);
    const resources = target && target.resources || {};
    if (profile.detect_mana && finite(resources.mana && resources.mana.current, 0) > 0) strength = Math.max(strength, 0.55);
    if (profile.detect_aura && finite(resources.aura && resources.aura.current, 0) > 0) strength = Math.max(strength, 0.55);
    if (profile.detect_soul && finite(resources.soul && resources.soul.current, 0) > 0) strength = Math.max(strength, 0.7);
    return strength;
  }
  function detectByMagicalSight(world, observer, target, options = {}) {
    if (!world || !observer || !target || observer.individual_id === target.individual_id || !observer.position || !target.position) return { detected: false, reason: "invalid_pair", score: 0, channel: "magical" };
    if (target.lifecycle && target.lifecycle.state !== "alive") return { detected: false, reason: "target_not_alive", score: 0, channel: "magical" };
    const profile = normalizeSensoryProfile(observer), modes = profile.vision.special_senses;
    if (!modes.includes("magical_sight")) return { detected: false, reason: "sense_unavailable", score: 0, channel: "magical" };
    const config = profile.magical, distance = distance2d(observer.position, target.position);
    if (distance > config.range + 1e-8) return { detected: false, reason: "out_of_range", score: 0, channel: "magical" };
    const strength = magicalStrength(target, config);
    if (strength <= 0) return { detected: false, reason: "no_magical_signature", score: 0, channel: "magical" };
    const path = pathFactor(world, observer.position, target.position, "magical", options);
    const wards = clamp(finite(target.sensory_signature && target.sensory_signature.magical_concealment, 0), 0, 0.95);
    const score = clamp(strength * config.sensitivity * path.transmission * (1 - wards) * clamp(1 - distance / Math.max(1, config.range * 1.5), 0.1, 1), 0, 1);
    const detected = score >= config.threshold;
    return {
      detected, reason: detected ? null : path.transmission <= 0 ? "magical_path_warded" : "magical_signature_too_weak",
      channel: "magical", score: round(score), threshold: config.threshold, distance: round(distance), range: config.range,
      source_position: { x: target.position.x, y: target.position.y, z: finite(target.position.z, 0) },
      factors: { magical_strength: round(strength), warding: round(wards), transmission: path.transmission, obstructions: path.obstructions }
    };
  }
  function detectByEcholocation(world, observer, target, options = {}) {
    if (!world || !observer || !target || observer.individual_id === target.individual_id || !observer.position || !target.position) return { detected: false, reason: "invalid_pair", score: 0, channel: "echolocation" };
    if (target.lifecycle && target.lifecycle.state !== "alive") return { detected: false, reason: "target_not_alive", score: 0, channel: "echolocation" };
    const profile = normalizeSensoryProfile(observer), modes = profile.vision.special_senses;
    if (!modes.includes("echolocation")) return { detected: false, reason: "sense_unavailable", score: 0, channel: "echolocation" };
    const config = profile.echolocation, tick = Math.max(0, Math.floor(finite(world.tick, 0)));
    if (tick % config.ping_interval_ticks !== 0) return { detected: false, reason: "ping_cooldown", score: 0, channel: "echolocation" };
    const distance = distance2d(observer.position, target.position);
    if (distance > config.range + 1e-8) return { detected: false, reason: "out_of_range", score: 0, channel: "echolocation" };
    const path = pathFactor(world, observer.position, target.position, "echo", options);
    const reflectivity = clamp(finite(target.sensory_signature && target.sensory_signature.echo_reflectivity, 0.65), 0, 1);
    const size = String(target.template_snapshot && target.template_snapshot.size_height || "");
    const sizeFactor = clamp(0.55 + (Number((size.match(/[0-9]+(?:\.[0-9]+)?/) || [])[0]) || 1) * 0.08, 0.5, 1.5);
    const score = clamp(reflectivity * sizeFactor * config.sensitivity * path.transmission / (1 + distance * 0.06), 0, 1);
    const detected = score >= config.threshold;
    return {
      detected, reason: detected ? null : path.transmission <= 0 ? "echo_path_blocked" : "echo_too_weak",
      channel: "echolocation", score: round(score), threshold: config.threshold, distance: round(distance), range: config.range,
      source_position: { x: target.position.x, y: target.position.y, z: finite(target.position.z, 0) },
      factors: { reflectivity: round(reflectivity), size: round(sizeFactor), transmission: path.transmission, resolution: round(config.sensitivity * path.transmission), obstructions: path.obstructions }
    };
  }
  function detectByVibration(world, observer, target, options = {}) {
    if (!world || !observer || !target || observer.individual_id === target.individual_id || !observer.position || !target.position) return { detected: false, reason: "invalid_pair", score: 0, channel: "vibration" };
    if (target.lifecycle && target.lifecycle.state !== "alive") return { detected: false, reason: "target_not_alive", score: 0, channel: "vibration" };
    const profile = normalizeSensoryProfile(observer), modes = profile.vision.special_senses;
    if (!modes.includes("vibration_sense")) return { detected: false, reason: "sense_unavailable", score: 0, channel: "vibration" };
    const config = profile.vibration, distance = distance2d(observer.position, target.position);
    if (distance > config.range + 1e-8) return { detected: false, reason: "out_of_range", score: 0, channel: "vibration" };
    const targetTile = getTile(world, Math.floor(target.position.x), Math.floor(target.position.y), options.tiles || tileMap(world));
    const observerTile = getTile(world, Math.floor(observer.position.x), Math.floor(observer.position.y), options.tiles || tileMap(world));
    const signature = targetSignature(target, "vibration_strength", target.navigation && target.navigation.moving ? 0.8 : config.detect_stationary ? 0.3 : 0.08);
    if (signature <= 0.08) return { detected: false, reason: "no_ground_vibration", score: 0, channel: "vibration" };
    const path = pathFactor(world, observer.position, target.position, "vibration", options);
    const targetConductivity = clamp(finite(targetTile && targetTile.vibration_conductivity, /rock|stone|soil|ground|mud/i.test(String(targetTile && (targetTile.terrain || targetTile.biome) || "")) ? 0.85 : 0.18), 0, 1);
    const observerConductivity = clamp(finite(observerTile && observerTile.vibration_conductivity, 0.75), 0, 1);
    const score = clamp(signature * config.sensitivity * targetConductivity * observerConductivity * path.transmission / (1 + distance * 0.16), 0, 1);
    const detected = score >= config.threshold;
    return {
      detected, reason: detected ? null : "vibration_too_weak", channel: "vibration",
      score: round(score), threshold: config.threshold, distance: round(distance), range: config.range,
      source_position: { x: target.position.x, y: target.position.y, z: finite(target.position.z, 0) },
      factors: { signature: round(signature), target_conductivity: round(targetConductivity), observer_conductivity: round(observerConductivity), transmission: path.transmission, obstructions: path.obstructions }
    };
  }
  function detectAllModalities(world, observer, target, options = {}) {
    const detections = [
      detectBySight(world, observer, target, options),
      detectBySmell(world, observer, target, options),
      detectByHearing(world, observer, target, options),
      detectByThermal(world, observer, target, options),
      detectByMagicalSight(world, observer, target, options),
      detectByEcholocation(world, observer, target, options),
      detectByVibration(world, observer, target, options)
    ];
    return detections.filter(detection => detection.detected);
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
    const channel = String(detection.channel || options.channel || "sight");
    const position = detection.source_position || target.position;
    entry.species_key = target.species_key;
    entry.last_known_position = { x: position.x, y: position.y, z: finite(position.z, 0) };
    entry.confidence = round(Math.max(detection.score, finite(entry.confidence, 0) * 0.65));
    entry.last_seen_tick = tick;
    entry.last_seen_day = Math.max(1, Math.floor(finite(world.calendar && world.calendar.day, 1)));
    entry.sources = Array.isArray(entry.sources) ? entry.sources : [];
    if (!entry.sources.includes(channel)) entry.sources.push(channel);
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
        channel,
        encounters: recognition.encounters
      };
      world.events.push(event);
      observer.history = Array.isArray(observer.history) ? observer.history : [];
      observer.history.push({ tick, type: event.type, target_id: target.individual_id, details: { channel, encounters: recognition.encounters } });
    }
    return { target_id: target.individual_id, confidence: entry.confidence, recognized: recognition.recognized, newly_recognized: newlyRecognized, channel };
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
    const scent = advanceScentTrails(world, options);
    const sounds = advanceMovementSounds(world);
    const buckets = new Map();
    world.organisms.forEach(organism => {
      if (!organism || !organism.position || !organism.lifecycle || organism.lifecycle.state !== "alive") return;
      const x = Math.floor(organism.position.x), y = Math.floor(organism.position.y);
      const key = y + ":" + x;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(organism);
    });
    const totals = {
      observers: 0, detections: 0, recognized: 0, decayed_entries: decay.decayed_entries,
      by_modality: { sight: 0, smell: 0, hearing: 0, thermal: 0, magical: 0, echolocation: 0, vibration: 0 },
      scent_trails: scent.trails, scent_emitted: scent.emitted, sounds_emitted: sounds.emitted
    };
    world.organisms.forEach(observer => {
      if (!observer || !observer.lifecycle || observer.lifecycle.state !== "alive" || !observer.position) return;
      const profile = normalizeSensoryProfile(observer);
      const radius = Math.ceil(Math.max(
        profile.vision.range * 1.5, profile.smell.range * 2,
        profile.hearing.range * 1.5, profile.thermal.range,
        profile.magical.range, profile.echolocation.range, profile.vibration.range
      ));
      const x = Math.floor(observer.position.x), y = Math.floor(observer.position.y);
      const nearby = new Map();
      for (let row = y - radius; row <= y + radius; row++) {
        for (let column = x - radius; column <= x + radius; column++) {
          const bucket = buckets.get(row + ":" + column);
          if (bucket) bucket.forEach(organism => nearby.set(organism.individual_id, organism));
        }
      }
      const state = sensoryState(world);
      state.scent_trails.forEach(trail => {
        if (distance2d(observer.position, trail) <= radius && trail.source_id !== observer.individual_id) {
          const source = world.organisms.find(item => item && item.individual_id === trail.source_id);
          if (source) nearby.set(source.individual_id, source);
        }
      });
      state.sound_events.forEach(sound => {
        if (distance2d(observer.position, sound) <= radius && sound.source_id !== observer.individual_id) {
          const source = world.organisms.find(item => item && item.individual_id === sound.source_id);
          if (source) nearby.set(source.individual_id, source);
        }
      });
      nearby.forEach(target => {
        if (!target || target.individual_id === observer.individual_id) return;
        detectAllModalities(world, observer, target, Object.assign({}, options, { tiles: options.tiles || tileMap(world) }))
          .forEach(detection => {
            const memory = recordKnowledge(observer, target, detection, world, options);
            totals.detections++;
            if (Object.prototype.hasOwnProperty.call(totals.by_modality, detection.channel)) totals.by_modality[detection.channel]++;
            if (memory.newly_recognized) totals.recognized++;
          });
      });
      totals.observers++;
    });
    return totals;
  }

  return Object.freeze({
    normalizeSensoryProfile,
    traceLineOfSight,
    detectBySight,
    detectBySmell,
    detectByHearing,
    detectByThermal,
    detectByMagicalSight,
    detectByEcholocation,
    detectByVibration,
    detectAllModalities,
    emitScent,
    emitSound,
    observeOrganisms,
    advanceKnowledge,
    advanceScentTrails,
    advanceWorldPerception
  });
});
