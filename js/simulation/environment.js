/* Deterministic environmental exposure, injury, and acclimatization systems. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.ASCEND_SIM_ENVIRONMENT = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const DEFAULTS = Object.freeze({
    hazard_damage_per_day_per_severity: 0.35,
    temperature_damage_per_degree_day: 0.06,
    max_temperature_damage_per_day: 3,
    hazard_adaptation_per_day: 0.012,
    temperature_adaptation_per_day: 0.012,
    habitat_adaptation_per_day: 0.008,
    max_hazard_adaptation: 0.45,
    max_temperature_adaptation: 0.5,
    max_habitat_adaptation: 0.7,
    habitat_fatigue_per_day: 0.4,
    injury_recovery_per_day: 0.015
  });

  function finite(value, fallback = 0) {
    const number = Number(value);
    return Number.isFinite(number) ? number : fallback;
  }
  function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
  function round(value, places = 4) { return Number(value.toFixed(places)); }
  function hash(value) {
    let result = 2166136261;
    const source = String(value);
    for (let index = 0; index < source.length; index++) {
      result ^= source.charCodeAt(index);
      result = Math.imul(result, 16777619);
    }
    return result >>> 0;
  }
  function normalizedResistance(value) {
    const raw = Math.max(0, finite(value, 0));
    return clamp(raw > 1 ? raw / 100 : raw, 0, 0.95);
  }
  function mapTiles(world) {
    const map = new Map();
    (world && world.map && Array.isArray(world.map.tiles) ? world.map.tiles : []).forEach(tile => {
      if (tile && Number.isInteger(tile.x) && Number.isInteger(tile.y)) map.set(tile.y + ":" + tile.x, tile);
    });
    return map;
  }
  function getTile(world, organism, tiles) {
    if (!organism || !organism.position) return null;
    return (tiles || mapTiles(world)).get(Math.floor(organism.position.y) + ":" + Math.floor(organism.position.x)) || null;
  }
  function getTemperatureRange(organism) {
    const template = organism && organism.template_snapshot || {};
    const configured = organism && organism.environmental_tolerance || template.environmental_tolerance || template.climate_tolerance || {};
    const range = configured.temperature_c || configured.temperature || configured.temperature_range_c || configured.temperature_range || {};
    let min = range && typeof range === "object" && !Array.isArray(range)
      ? range.min_c ?? range.min ?? configured.min_temperature_c ?? template.temperature_min_c ?? template.min_temperature_c
      : Array.isArray(range) ? range[0] : undefined;
    let max = range && typeof range === "object" && !Array.isArray(range)
      ? range.max_c ?? range.max ?? configured.max_temperature_c ?? template.temperature_max_c ?? template.max_temperature_c
      : Array.isArray(range) ? range[1] : undefined;
    min = min == null || !Number.isFinite(Number(min)) ? null : Number(min);
    max = max == null || !Number.isFinite(Number(max)) ? null : Number(max);
    if (min == null && max == null) return null;
    return { min_c: min, max_c: max };
  }
  function ensureAdaptation(organism) {
    organism.environmental_adaptation = organism.environmental_adaptation && typeof organism.environmental_adaptation === "object"
      ? organism.environmental_adaptation : {};
    const state = organism.environmental_adaptation;
    state.temperature = state.temperature && typeof state.temperature === "object" ? state.temperature : {};
    state.temperature.heat = clamp(finite(state.temperature.heat, 0), 0, DEFAULTS.max_temperature_adaptation);
    state.temperature.cold = clamp(finite(state.temperature.cold, 0), 0, DEFAULTS.max_temperature_adaptation);
    state.hazards = state.hazards && typeof state.hazards === "object" ? state.hazards : {};
    state.biomes = state.biomes && typeof state.biomes === "object" ? state.biomes : {};
    Object.keys(state.hazards).forEach(key => { state.hazards[key] = clamp(finite(state.hazards[key], 0), 0, DEFAULTS.max_hazard_adaptation); });
    Object.keys(state.biomes).forEach(key => { state.biomes[key] = clamp(finite(state.biomes[key], 0), 0, DEFAULTS.max_habitat_adaptation); });
    organism.injuries = Array.isArray(organism.injuries) ? organism.injuries : [];
    return state;
  }
  function defenseKey(type) {
    const value = String(type || "physical").toLowerCase();
    if (/fire|flame|heat|burn/.test(value)) return "Flame DEF";
    if (/cold|frost|ice/.test(value)) return "Frost DEF";
    if (/poison|toxin|venom/.test(value)) return "Poison Resist";
    if (/curse/.test(value)) return "Curse Resist";
    if (/magic|magical|arcane/.test(value)) return "Magic DEF";
    if (/lightning|electric/.test(value)) return "Lightning DEF";
    if (/water|drown/.test(value)) return "Water DEF";
    return "Physical DEF";
  }
  function resistanceFor(organism, type) {
    const key = defenseKey(type);
    const equipment = organism && organism.equipment && organism.equipment.defense_stats || {};
    const defense = organism && organism.defense_stats || {};
    const statResistance = Math.max(finite(defense[key], 0), finite(equipment[key], 0)) / 100;
    const template = organism && organism.template_snapshot || {};
    const configured = organism && organism.environmental_resistance || template.environmental_resistance || {};
    const damageType = String(type || "physical").toLowerCase();
    const resistance = Math.max(
      normalizedResistance(configured[damageType]),
      normalizedResistance(configured[key]),
      normalizedResistance(configured.default)
    );
    return clamp(Math.max(statResistance, resistance), 0, 0.95);
  }
  function hazardRecords(tile) {
    if (!tile) return [];
    const hazards = Array.isArray(tile.hazards) ? tile.hazards.filter(item => item && typeof item === "object") : [];
    if (tile.hazard && typeof tile.hazard === "object") hazards.push(tile.hazard);
    if (finite(tile.hazard_level, 0) > 0) {
      hazards.push({ id: "tile-hazard", type: tile.hazard_type || "physical", severity: tile.hazard_level });
    }
    return hazards;
  }
  function rosterFor(world, organism) {
    return (world.species_roster || []).find(entry => entry && entry.species_key === organism.species_key) || null;
  }
  function matchesHabitat(tile, values) {
    const match = new Set((Array.isArray(values) ? values : []).map(value => String(value).toLowerCase()));
    return match.has(String(tile.biome || "").toLowerCase()) || match.has(String(tile.terrain || "").toLowerCase());
  }
  function habitatMismatch(world, organism, tile, adaptation) {
    const roster = rosterFor(world, organism);
    if (!roster || !tile) return 0;
    const profile = roster.habitat_profile || {};
    const preferred = roster.preferred_biomes || profile.preferred || [];
    const tolerated = roster.tolerated_biomes || profile.tolerated || [];
    if (!preferred.length && !tolerated.length) return 0;
    if (matchesHabitat(tile, preferred)) return 0;
    const mismatch = matchesHabitat(tile, tolerated) ? 0.25 : (profile.allow_anywhere === false ? 1 : 0.65);
    const biome = String(tile.biome || tile.terrain || "unknown").toLowerCase();
    return round(mismatch * (1 - clamp(finite(adaptation.biomes[biome], 0), 0, DEFAULTS.max_habitat_adaptation)));
  }
  function makeEvent(world, organism, type, details) {
    const tick = Math.max(0, Math.floor(finite(world.tick, 0)));
    const event = Object.assign({
      event_id: "environment-" + hash([world.world_id, organism.individual_id, tick, type, world.events.length].join("|")).toString(36),
      type, tick, organism_id: organism.individual_id, species_key: organism.species_key
    }, details || {});
    world.events.push(event);
    organism.history = Array.isArray(organism.history) ? organism.history : [];
    organism.history.push({ tick, type, details: JSON.parse(JSON.stringify(details || {})) });
    return event;
  }
  function injuryConfig(hazard) {
    const config = hazard && hazard.injury;
    return config && typeof config === "object" ? config : {};
  }
  function maybeSustainInjury(world, organism, hazard, hazardKey, damage, totals) {
    const config = injuryConfig(hazard);
    const forced = hazard.injury === true || config.enabled === true;
    const threshold = Math.max(0, finite(hazard.injury_threshold, 0.5));
    if (!forced && damage < threshold) return;
    const chance = forced ? 1 : clamp(finite(hazard.injury_chance, damage * 0.18), 0, 0.85);
    const roll = hash([world.seed, world.world_id, organism.individual_id, world.tick, hazardKey, "injury"].join("|")) / 4294967296;
    if (roll >= chance) return;
    const injuryType = String(config.type || hazard.injury_type || hazard.type || "environmental");
    const sourceKey = String(hazardKey);
    const severity = clamp(damage / Math.max(1, finite(hazard.injury_scale, 5)), 0.08, 0.85);
    const mobilityDefault = /leg|limb|wing|fin|joint|fracture|sprain/i.test(injuryType) ? 0.18 : 0.04;
    const mobilityImpact = clamp(finite(config.mobility_impact ?? hazard.mobility_impact, mobilityDefault), 0, 0.75);
    const prior = organism.injuries.find(item => item && item.source_key === sourceKey && item.type === injuryType);
    if (prior) {
      prior.severity = round(clamp(finite(prior.severity, 0) + severity * 0.2, 0, 1));
      prior.last_exposure_tick = world.tick;
      return;
    }
    const injury = {
      injury_id: "injury-" + hash([world.world_id, organism.individual_id, world.tick, sourceKey, injuryType].join("|")).toString(36),
      source_key: sourceKey, type: injuryType,
      damage_type: String(hazard.damage_type || hazard.type || "physical"),
      severity: round(severity), mobility_impact: mobilityImpact,
      recovery_per_day: Math.max(0, finite(config.recovery_per_day ?? hazard.recovery_per_day, DEFAULTS.injury_recovery_per_day)),
      created_tick: world.tick, last_exposure_tick: world.tick
    };
    organism.injuries.push(injury);
    totals.injuries_sustained++;
    makeEvent(world, organism, "organism_injury_sustained", { injury: JSON.parse(JSON.stringify(injury)), source: hazard.id || hazard.type || "environmental_hazard" });
  }
  function recoverInjuries(world, organism, days, totals) {
    if (!organism.injuries.length || days <= 0) return;
    const restFactor = finite(organism.needs && organism.needs.fatigue, 0) <= 30 ? 1.5 : 1;
    const remaining = [];
    organism.injuries.forEach(injury => {
      if (!injury || typeof injury !== "object") return;
      const before = clamp(finite(injury.severity, 0), 0, 1);
      const rate = Math.max(0, finite(injury.recovery_per_day, DEFAULTS.injury_recovery_per_day));
      const after = round(Math.max(0, before - rate * days * restFactor));
      if (after <= 0.02) {
        totals.injuries_recovered++;
        makeEvent(world, organism, "organism_injury_recovered", { injury_id: injury.injury_id, injury_type: injury.type });
      } else {
        injury.severity = after;
        remaining.push(injury);
      }
    });
    organism.injuries = remaining;
  }
  function applyDamage(organism, amount) {
    const health = organism.resources && organism.resources.health;
    if (!health || amount <= 0) return 0;
    const before = clamp(finite(health.current, 0), 0, Math.max(0, finite(health.max, 0)));
    const applied = Math.min(before, amount);
    health.current = round(Math.max(0, before - applied));
    return applied;
  }
  function advanceWorldEnvironment(world, options = {}) {
    if (!world || !Array.isArray(world.organisms) || !Array.isArray(world.events)) {
      throw new TypeError("A valid simulation world is required.");
    }
    const days = Math.max(0, finite(options.days, 1));
    if (days > 10000) throw new RangeError("Environmental elapsed days cannot exceed 10000.");
    const tiles = mapTiles(world);
    const totals = {
      exposed_organisms: 0, damage: 0, injuries_sustained: 0, injuries_recovered: 0,
      adaptation_gained: 0, habitat_stress: 0
    };
    world.organisms.forEach(organism => {
      if (!organism || !organism.lifecycle || organism.lifecycle.state !== "alive") return;
      const adaptation = ensureAdaptation(organism);
      const tile = getTile(world, organism, tiles);
      const components = [];
      let organismDamage = 0, gained = 0, habitatStress = 0;
      const hazards = []
        .concat(world.environment && Array.isArray(world.environment.hazards) ? world.environment.hazards : [])
        .concat(world.environment && world.environment.weather && Array.isArray(world.environment.weather.hazards) ? world.environment.weather.hazards : [])
        .concat(hazardRecords(tile));
      hazards.forEach(hazard => {
        if (!hazard || typeof hazard !== "object" || hazard.enabled === false) return;
        const type = String(hazard.type || hazard.damage_type || "physical").toLowerCase();
        const damageType = String(hazard.damage_type || type).toLowerCase();
        const key = String(hazard.id || hazard.key || type + ":" + damageType + ":" + (tile ? tile.x + ":" + tile.y : "world"));
        const severityRaw = Math.max(0, finite(hazard.severity ?? hazard.intensity, 1));
        const severity = clamp(severityRaw > 1 ? severityRaw / 100 : severityRaw, 0, 1);
        const rate = Math.max(0, finite(hazard.damage_per_day ?? hazard.exposure_damage_per_day,
          severity * DEFAULTS.hazard_damage_per_day_per_severity));
        const adapted = clamp(finite(adaptation.hazards[type], 0), 0, DEFAULTS.max_hazard_adaptation);
        const resistance = resistanceFor(organism, damageType);
        const damage = round(rate * days * (1 - resistance) * (1 - adapted * 0.7));
        if (damage > 0) {
          const applied = applyDamage(organism, damage);
          organismDamage += applied;
          components.push({ kind: "hazard", type, damage_type: damageType, damage: applied, resistance, adaptation: adapted, source: key });
          maybeSustainInjury(world, organism, hazard, key, applied, totals);
        }
        const growth = Math.min(DEFAULTS.max_hazard_adaptation - adapted,
          DEFAULTS.hazard_adaptation_per_day * severity * days);
        if (growth > 0) {
          adaptation.hazards[type] = round(adapted + growth);
          gained += growth;
        }
      });

      const range = getTemperatureRange(organism);
      if (tile && range) {
        const rawTemperature = tile.temperature_c ?? (world.environment && world.environment.temperature_c);
        const temperature = rawTemperature == null || !Number.isFinite(Number(rawTemperature)) ? null : Number(rawTemperature);
        if (temperature != null) {
          const heat = range.max_c != null && temperature > range.max_c;
          const cold = range.min_c != null && temperature < range.min_c;
          if (heat || cold) {
            const kind = heat ? "heat" : "cold";
            const excess = heat ? temperature - range.max_c : range.min_c - temperature;
            const adapted = clamp(finite(adaptation.temperature[kind], 0), 0, DEFAULTS.max_temperature_adaptation);
            const damageRate = Math.min(DEFAULTS.max_temperature_damage_per_day,
              excess * DEFAULTS.temperature_damage_per_degree_day * (1 - adapted * 0.7));
            const damage = applyDamage(organism, damageRate * days);
            organismDamage += damage;
            components.push({ kind: "temperature", type: kind, temperature_c: temperature, excess_c: round(excess), damage });
            const growth = Math.min(DEFAULTS.max_temperature_adaptation - adapted,
              DEFAULTS.temperature_adaptation_per_day * clamp(excess / 10, 0.1, 2) * days);
            if (growth > 0) {
              adaptation.temperature[kind] = round(adapted + growth);
              gained += growth;
            }
          }
        }
      }

      if (tile) {
        const biome = String(tile.biome || tile.terrain || "unknown").toLowerCase();
        const mismatch = habitatMismatch(world, organism, tile, adaptation);
        if (mismatch > 0) {
          habitatStress = round(mismatch * DEFAULTS.habitat_fatigue_per_day * days);
          organism.needs = organism.needs || {};
          organism.needs.fatigue = round(clamp(finite(organism.needs.fatigue, 0) + habitatStress, 0, 100));
          const prior = clamp(finite(adaptation.biomes[biome], 0), 0, DEFAULTS.max_habitat_adaptation);
          const growth = Math.min(DEFAULTS.max_habitat_adaptation - prior,
            DEFAULTS.habitat_adaptation_per_day * mismatch * days);
          if (growth > 0) {
            adaptation.biomes[biome] = round(prior + growth);
            gained += growth;
          }
          components.push({ kind: "habitat_mismatch", biome, stress: habitatStress, adaptation: prior });
        }
      }

      recoverInjuries(world, organism, days, totals);
      if (organismDamage > 0 || habitatStress > 0) {
        totals.exposed_organisms++;
        totals.damage = round(totals.damage + organismDamage);
        totals.habitat_stress = round(totals.habitat_stress + habitatStress);
        makeEvent(world, organism, "organism_environmental_exposure", {
          damage: round(organismDamage), habitat_stress: habitatStress,
          components, adaptation_gained: round(gained)
        });
      }
      totals.adaptation_gained = round(totals.adaptation_gained + gained);
    });
    return totals;
  }

  function injuryMovementFactor(organism) {
    const injuries = Array.isArray(organism && organism.injuries) ? organism.injuries : [];
    let factor = 1;
    injuries.forEach(injury => {
      if (!injury || typeof injury !== "object") return;
      const penalty = clamp(finite(injury.severity, 0) * finite(injury.mobility_impact, 0), 0, 0.75);
      factor *= 1 - penalty;
    });
    return clamp(factor, 0.35, 1);
  }

  return Object.freeze({
    DEFAULTS: Object.assign({}, DEFAULTS),
    getTemperatureRange,
    advanceWorldEnvironment,
    injuryMovementFactor,
    resistanceFor
  });
});
