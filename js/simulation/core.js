/* Pure simulation foundation — no DOM, renderer, or app-state dependencies. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.ASCEND_SIMULATION = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const SCHEMA_VERSION = 3;
  const RESOURCE_MAP = {
    health: "MaxHealth",
    stamina: "MaxStamina",
    mana: "MaxMana",
    blood: "MaxBlood",
    soul: "MaxSoul",
    aura: "MaxAura"
  };
  const DEFAULTS = Object.freeze({
    worldWidth: 64,
    worldHeight: 64,
    maxWorldDimension: 512,
    maxStatVariation: 0.5,
    maxPopulation: 10000,
    defaultStatVariation: 0.05
  });

  function clone(value) {
    return value == null ? value : JSON.parse(JSON.stringify(value));
  }

  function mergeConfig(base, override) {
    if (!override || typeof override !== "object" || Array.isArray(override)) return override === undefined ? clone(base) : clone(override);
    const result = base && typeof base === "object" && !Array.isArray(base) ? clone(base) : {};
    Object.keys(override).forEach(key => {
      const value = override[key];
      result[key] = value && typeof value === "object" && !Array.isArray(value)
        ? mergeConfig(result[key], value) : clone(value);
    });
    return result;
  }

  function finite(value, fallback = 0) {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }
  function integer(value, fallback, min, max) {
    const n = Math.floor(finite(value, fallback));
    return Math.max(min, Math.min(max, n));
  }
  function hashSeed(value) {
    const s = String(value == null ? 1 : value);
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function slug(value) {
    return String(value || "organism").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "organism";
  }
  function assertSpecies(species) {
    if (!species || typeof species !== "object" || !String(species.species || "").trim()) {
      throw new TypeError("A species template with a non-empty species name is required.");
    }
    if (!species.base_stats || typeof species.base_stats !== "object" || Array.isArray(species.base_stats)) {
      throw new TypeError("Species template must contain base_stats.");
    }
  }
  function snapshotTemplate(species) {
    return {
      species: species.species,
      tier: finite(species.tier, 1),
      tags: clone(species.tags || []),
      behavior: String(species.behavior || ""),
      instincts: clone(species.instincts || species.species_instincts || []),
      behavior_rules: clone(species.behavior_rules || []),
      investigation_rules: clone(species.investigation_rules || null),
      survival_profile: clone(species.survival_profile || null),
      food_preferences: clone(species.food_preferences || null),
      base_stats: clone(species.base_stats || {}),
      defense_stats: clone(species.defense_stats || {}),
      species_skills: clone(species.species_skills || []),
      proficiency_grants: clone(species.proficiency_grants || []),
      resource_rules: clone(species.resource_rules || {}),
      growth_curve: clone(species.growth_curve || null),
      reproduction: clone(species.reproduction || null),
      habitat: species.habitat || "",
      diet: species.diet || "",
      appearance: species.appearance || "",
      size_height: species.size_height || "",
      movement_capabilities: clone(species.movement_capabilities || null),
      terrain_capabilities: clone(species.terrain_capabilities || null),
      mobility: clone(species.mobility || null),
      terrain_access: clone(species.terrain_access || null),
      allowed_terrain: clone(species.allowed_terrain || null),
      allowed_biomes: clone(species.allowed_biomes || null),
      sensory_profile: clone(species.sensory_profile || null),
      sensory_signature: clone(species.sensory_signature || {}),
      camouflage_profile: clone(species.camouflage_profile || null),
      stealth_footprint: finite(species.stealth_footprint, 0),
      weather_affinity: clone(species.weather_affinity || null),
      environmental_tolerance: clone(species.environmental_tolerance || species.climate_tolerance || {}),
      environmental_resistance: clone(species.environmental_resistance || {}),
      sapience: species.sapience || species.sentience || null,
      personality_tendencies: clone(species.personality_tendencies || null)
    };
  }
  function inferSapience(species) {
    if (species && (species.sapience === "sapient" || species.sentience === "sapient")) return "sapient";
    const tags = species && Array.isArray(species.tags) ? species.tags.map(tag => String(tag).toLowerCase()) : [];
    return tags.includes("sapient") || tags.includes("sentient") ? "sapient" : "feral";
  }
  function makeStats(template, variation, random) {
    const out = {};
    Object.entries(template.base_stats || {}).forEach(([key, raw]) => {
      const base = finite(raw, 0);
      const spread = variation > 0 ? (random() * 2 - 1) * variation : 0;
      const min = key.startsWith("Max") ? 0 : 1;
      out[key] = Math.max(min, Math.round(base * (1 + spread)));
    });
    return out;
  }
  function makeResources(stats, resourceRules) {
    const out = {};
    Object.entries(RESOURCE_MAP).forEach(([resource, stat]) => {
      const max = Math.max(0, finite(stats[stat], 0));
      const rule = resourceRules && resourceRules[resource];
      const explicitlyEnabled = rule && typeof rule === "object" && rule.enabled === true;
      const explicitlyDisabled = rule && typeof rule === "object" && rule.enabled === false;
      if (explicitlyDisabled || (max <= 0 && !explicitlyEnabled)) return;
      out[resource] = { current: max, max };
    });
    return out;
  }
  function createOrganism(species, options = {}) {
    assertSpecies(species);
    const variation = Math.max(0, Math.min(DEFAULTS.maxStatVariation, finite(options.stat_variation, 0)));
    const seed = hashSeed(options.seed == null ? species.species : options.seed);
    const random = mulberry32(seed);
    const template = snapshotTemplate(species);
    const stats = makeStats(template, variation, random);
    const sensoryProfile = mergeConfig(template.sensory_profile || {}, options.sensory_profile || {});
    const sensorySignature = mergeConfig(template.sensory_signature || {}, options.sensory_signature || {});
    const camouflageProfile = mergeConfig(template.camouflage_profile || {}, options.camouflage_profile || {});
    const sequence = integer(options.sequence, 1, 1, 2147483647);
    const id = String(options.individual_id || (slug(species.species) + "-" + seed.toString(36) + "-" + sequence));
    const position = options.position || {};
    const age = Math.max(0, finite(options.age_days, 0));
    const sapience = options.sapience === "sapient" || (options.sapience == null && inferSapience(species) === "sapient") ? "sapient" : "feral";
    const namePool = Array.isArray(options.name_pool) ? options.name_pool.map(value => String(value).trim()).filter(Boolean) : [];
    const generatedName = namePool.length ? namePool[Math.floor(random() * namePool.length)] : (species.species + " " + sequence);
    const explicitName = String(options.name || "").trim();
    const individualName = explicitName && (sapience === "sapient" || options.tamed === true) ? explicitName :
      (sapience === "sapient" && options.auto_name_sapient !== false ? generatedName : null);
    const inheritedGenetics = options.inherited_genetics && typeof options.inherited_genetics === "object" ? options.inherited_genetics : {};
    const defaultDecisionVariation = 0.012 + random() * 0.024;
    const decisionVariation = Math.max(0, Math.min(0.08, finite(options.decision_variation,
      finite(inheritedGenetics.decision_variation, defaultDecisionVariation))));
    const personality = {};
    ["boldness", "sociability", "curiosity", "aggression", "independence"].forEach(key => {
      const inherited = (options.inherited_traits && options.inherited_traits.personality && options.inherited_traits.personality[key]) ?? (species.personality_tendencies && species.personality_tendencies[key]);
      const base = Math.max(0, Math.min(100, finite(inherited, 50)));
      const spread = Math.max(0, Math.min(25, finite(options.personality_variation, 10)));
      personality[key] = Math.round(Math.max(0, Math.min(100, base + (random() * 2 - 1) * spread)));
    });
    return {
      individual_id: id,
      species_key: species.species,
      species_revision: String(options.species_revision || "unversioned"),
      identity: { name: individualName, naming_state: individualName ? "named" : "unnamed", sapience, tamed: options.tamed === true },
      template_snapshot: template,
      generation: integer(options.generation, 0, 0, 1000000),
      parent_ids: Array.isArray(options.parent_ids) ? [...new Set(options.parent_ids.map(String))] : [],
      stats,
      defense_stats: clone(template.defense_stats),
      environmental_tolerance: mergeConfig(template.environmental_tolerance || {}, options.environmental_tolerance || {}),
      environmental_resistance: mergeConfig(template.environmental_resistance || {}, options.environmental_resistance || {}),
      injuries: clone(options.injuries || []),
      environmental_adaptation: clone(options.environmental_adaptation || {
        temperature: { heat: 0, cold: 0 }, hazards: {}, biomes: {}
      }),
      resources: makeResources(stats, template.resource_rules),
      skills: clone(template.species_skills),
      proficiency_grants: clone(template.proficiency_grants),
      needs: { hunger: 0, thirst: 0, fatigue: 0, social: 0 },
      position: { x: Math.max(0, finite(position.x, 0)), y: Math.max(0, finite(position.y, 0)), z: finite(position.z, 0) },
      facing: { x: finite(options.facing && options.facing.x, 1), y: finite(options.facing && options.facing.y, 0) },
      sensory_profile: sensoryProfile,
      sensory_signature: sensorySignature,
      camouflage_profile: camouflageProfile,
      genetics: {
        seed,
        stat_variation: variation,
        decision_variation: decisionVariation,
        mutations: clone(options.mutations || []),
        inherited_traits: clone(options.inherited_traits || { personality: template.personality_tendencies || {} }),
        personality_tendencies: clone((options.inherited_traits && options.inherited_traits.personality) || template.personality_tendencies || {})
      },
      personality,
      intelligence: {
        mode: "hybrid",
        instincts: clone(options.instincts || template.instincts || []),
        behavior_rules: clone(options.behavior_rules || template.behavior_rules || []),
        brain_genome: null
      },
      behavior: {
        next_decision_tick: 0, last_decision_tick: null, active_goal: null, plan: [],
        memory: { discovered_tiles: [], resources: [], water: [], hazards: [], rest_sites: [], food_preferences: {}, action_outcomes: {} },
        experience: { points: 0, successful_actions: 0, failed_actions: 0 },
        decision_trace: []
      },
      lifecycle: { state: "alive", age_days: age, age_remainder_days: 0, born_at_tick: Math.max(0, integer(options.born_at_tick, 0, 0, 2147483647)), death: null },
      history: []
    };
  }

  function createWorld(options = {}) {
    const seed = options.seed == null ? 1 : options.seed;
    const width = integer(options.width, DEFAULTS.worldWidth, 8, DEFAULTS.maxWorldDimension);
    const height = integer(options.height, DEFAULTS.worldHeight, 8, DEFAULTS.maxWorldDimension);
    const worldId = String(options.world_id || ("world-" + hashSeed(seed).toString(36)));
    return {
      schema_version: SCHEMA_VERSION,
      world_id: worldId,
      name: String(options.name || "Untitled World"),
      seed,
      tick: 0,
      calendar: { day: 1, season: "spring", time_of_day: "morning" },
      generation: {
        mode: "hybrid",
        preset_id: String(options.preset_id || "temperate-forest"),
        seed,
        manual_edits: []
      },
      settings: {
        paused: true,
        speed: 1,
        player_mode: "god",
        intelligence: "hybrid",
        evolution_mode: "hybrid",
        population_limits: {
          world_max_population: DEFAULTS.maxPopulation,
          regional_max_population: 500,
          regional_caps_enabled: false,
          species_caps_enabled: true,
          cap_mode: "hard",
          god_mode_override: "warn"
        }
      },
      map: {
        projection: "isometric",
        width,
        height,
        elevation_enabled: true,
        elevation_min: 0,
        elevation_max: 8,
        tiles: []
      },
      species_roster: [],
      organisms: [],
      events: [],
      next_organism_sequence: 1
    };
  }

  function addSpeciesToWorld(world, species, options = {}) {
    if (!world || !Array.isArray(world.species_roster)) throw new TypeError("A valid world state is required.");
    assertSpecies(species);
    if (world.species_roster.some(entry => entry.species_key === species.species)) {
      throw new Error("Species is already registered in this world: " + species.species);
    }
    const maxPopulation = integer(options.max_population, 100, 1, DEFAULTS.maxPopulation);
    const initialPopulation = integer(options.initial_population, 0, 0, maxPopulation);
    const initialMin = integer(options.initial_population_min, initialPopulation, 0, maxPopulation);
    const initialMax = integer(options.initial_population_max, initialPopulation, initialMin, maxPopulation);
    const valid = (value, choices, fallback) => choices.includes(value) ? value : fallback;
    const preferred = Array.isArray(options.preferred_biomes) ? options.preferred_biomes.map(String) : [];
    const tolerated = Array.isArray(options.tolerated_biomes) ? options.tolerated_biomes.map(String) : [];
    const entry = {
      species_key: species.species,
      enabled: options.enabled !== false,
      initial_population: initialPopulation,
      initial_population_min: initialMin,
      initial_population_max: initialMax,
      initial_population_mode: valid(options.initial_population_mode, ["fixed", "range", "target_variation"], initialMin === initialMax ? "fixed" : "range"),
      max_population: maxPopulation,
      spawn_policy: valid(options.spawn_policy, ["manual", "natural", "hybrid"], "hybrid"),
      placement_mode: valid(options.placement_mode, ["habitat_random", "selected", "painted", "anywhere"], "habitat_random"),
      spawn_pattern: valid(options.spawn_pattern, ["scattered", "groups", "nests", "colonies", "settlements"], "scattered"),
      spawn_group_size: integer(options.spawn_group_size, 4, 1, 100),
      selected_spawn_tiles: clone(options.selected_spawn_tiles || []),
      spawn_regions: clone(options.spawn_regions || []),
      habitat_defaults: String(species.habitat || ""),
      habitat_profile: {
        source: "bestiary+world",
        bestiary_default: String(species.habitat || ""),
        preferred,
        tolerated,
        strictness: "survival",
        allow_anywhere: options.allow_anywhere !== false
      },
      habitat_overrides: clone(options.habitat_overrides || preferred),
      preferred_biomes: preferred,
      tolerated_biomes: tolerated,
      stat_variation: Math.max(0, Math.min(DEFAULTS.maxStatVariation, finite(options.stat_variation, DEFAULTS.defaultStatVariation))),
      personality_variation: Math.max(0, Math.min(25, finite(options.personality_variation, 10))),
      sensory_profile: clone(options.sensory_profile || {}),
      sensory_signature: clone(options.sensory_signature || {}),
      camouflage_profile: clone(options.camouflage_profile || {}),
      sapience: valid(options.sapience, ["sapient", "feral"], inferSapience(species)),
      inherited_traits: clone(options.inherited_traits || { personality: species.personality_tendencies || {} }),
      auto_name_sapient: options.auto_name_sapient !== false,
      name_pool: Array.isArray(options.name_pool) ? options.name_pool.map(value => String(value).trim()).filter(Boolean) : [],
      auto_replenish: false,
      population_caps: {
        species_max: maxPopulation,
        regional_max: options.regional_max_population == null ? null : integer(options.regional_max_population, 0, 1, DEFAULTS.maxPopulation),
        enforcement: valid(options.cap_enforcement, ["hard", "soft"], "hard")
      },
      initial_population_seeded: false
    };
    world.species_roster.push(entry);
    return entry;
  }

  function updateSpeciesInWorld(world, speciesKey, patch = {}) {
    const entry = world && Array.isArray(world.species_roster) && world.species_roster.find(item => item.species_key === speciesKey);
    if (!entry) throw new Error("Species is not registered in this world: " + speciesKey);
    const allowed = [
      "enabled", "initial_population", "initial_population_min", "initial_population_max",
      "initial_population_mode", "max_population", "spawn_policy", "placement_mode", "spawn_pattern",
      "spawn_group_size", "selected_spawn_tiles", "spawn_regions", "habitat_profile",
      "habitat_overrides", "preferred_biomes", "tolerated_biomes", "stat_variation",
      "personality_variation", "sensory_profile", "sensory_signature", "camouflage_profile", "sapience", "inherited_traits", "auto_name_sapient", "name_pool", "regional_max_population",
      "cap_enforcement"
    ];
    allowed.forEach(key => {
      if (!Object.prototype.hasOwnProperty.call(patch, key)) return;
      if (key === "regional_max_population") entry.population_caps.regional_max = patch[key] == null ? null : integer(patch[key], 0, 1, DEFAULTS.maxPopulation);
      else if (key === "cap_enforcement") entry.population_caps.enforcement = patch[key] === "soft" ? "soft" : "hard";
      else if (key === "max_population") {
        entry.max_population = integer(patch[key], entry.max_population, 1, DEFAULTS.maxPopulation);
        entry.population_caps.species_max = entry.max_population;
        entry.initial_population = Math.min(entry.initial_population, entry.max_population);
        entry.initial_population_min = Math.min(entry.initial_population_min, entry.max_population);
        entry.initial_population_max = Math.min(entry.initial_population_max, entry.max_population);
      } else if (key === "stat_variation") entry[key] = Math.max(0, Math.min(DEFAULTS.maxStatVariation, finite(patch[key], entry[key])));
      else if (key === "personality_variation") entry[key] = Math.max(0, Math.min(25, finite(patch[key], entry[key])));
      else if (key === "initial_population" || key === "initial_population_min" || key === "initial_population_max") entry[key] = integer(patch[key], entry[key], 0, entry.max_population);
      else if (key === "spawn_group_size") entry[key] = integer(patch[key], entry[key], 1, 100);
      else if (key === "sapience") entry[key] = patch[key] === "sapient" ? "sapient" : "feral";
      else if (key === "name_pool") entry[key] = Array.isArray(patch[key]) ? patch[key].map(value => String(value).trim()).filter(Boolean) : [];
      else if (key === "inherited_traits" || key === "sensory_profile" || key === "sensory_signature" || key === "camouflage_profile") entry[key] = clone(patch[key] || {});
      else if (["selected_spawn_tiles", "spawn_regions", "habitat_profile", "habitat_overrides", "preferred_biomes", "tolerated_biomes"].includes(key)) entry[key] = clone(patch[key]);
      else if (key === "initial_population_mode") entry[key] = ["fixed", "range", "target_variation"].includes(patch[key]) ? patch[key] : "fixed";
      else if (key === "spawn_pattern") entry[key] = ["scattered", "groups", "nests", "colonies", "settlements"].includes(patch[key]) ? patch[key] : "scattered";
      else if (key === "placement_mode") entry[key] = ["habitat_random", "selected", "painted", "anywhere"].includes(patch[key]) ? patch[key] : "habitat_random";
      else if (key === "spawn_policy") entry[key] = ["manual", "natural", "hybrid"].includes(patch[key]) ? patch[key] : entry[key];
      else entry[key] = patch[key];
    });
    entry.auto_replenish = false;
    if (Array.isArray(entry.preferred_biomes) || Array.isArray(entry.tolerated_biomes)) {
      entry.habitat_profile = Object.assign({}, entry.habitat_profile, {
        preferred: clone(entry.preferred_biomes || []), tolerated: clone(entry.tolerated_biomes || []), source: "bestiary+world"
      });
    }
    return entry;
  }

  function setSpeciesEnabled(world, speciesKey, enabled) {
    return updateSpeciesInWorld(world, speciesKey, { enabled: Boolean(enabled) });
  }

  function removeExistingOrganisms(world, speciesKey) {
    const removed = [];
    (world.organisms || []).forEach(organism => {
      if (organism.species_key !== speciesKey || !organism.lifecycle || organism.lifecycle.state !== "alive") return;
      organism.lifecycle.state = "removed";
      organism.lifecycle.death = { tick: Math.max(0, integer(world.tick, 0, 0, 2147483647)), cause: "god_mode_removed" };
      removed.push(organism.individual_id);
    });
    if (removed.length && Array.isArray(world.events)) world.events.push({
      event_id: "species-remove-" + hashSeed([world.world_id, speciesKey, world.tick, removed.length].join("|")).toString(36),
      type: "species_organisms_removed", tick: Math.max(0, integer(world.tick, 0, 0, 2147483647)),
      species_key: speciesKey, organism_ids: removed
    });
    return removed;
  }

  function tameOrganism(world, individualId, name) {
    const organism = world && Array.isArray(world.organisms) && world.organisms.find(item => item.individual_id === individualId);
    if (!organism) throw new Error("Organism not found: " + individualId);
    organism.identity = organism.identity || { name: null, naming_state: "unnamed", sapience: "feral", tamed: false };
    organism.identity.tamed = true;
    const chosen = String(name || "").trim();
    const roster = (world.species_roster || []).find(item => item.species_key === organism.species_key);
    const pool = roster && Array.isArray(roster.name_pool) ? roster.name_pool.filter(Boolean) : [];
    if (chosen) organism.identity.name = chosen;
    else if (!organism.identity.name && pool.length) {
      const seed = hashSeed(organism.genetics && organism.genetics.seed || organism.individual_id);
      organism.identity.name = pool[seed % pool.length];
    } else if (!organism.identity.name) organism.identity.name = organism.species_key + " " + organism.individual_id.slice(-4);
    organism.identity.naming_state = "named";
    if (Array.isArray(organism.history)) organism.history.push({ tick: Math.max(0, integer(world.tick, 0, 0, 2147483647)), type: "tamed", name: organism.identity.name });
    return organism;
  }
  function spawnOrganism(world, species, options = {}) {
    if (!world || !Array.isArray(world.organisms) || !world.map) throw new TypeError("A valid world state is required.");
    assertSpecies(species);
    const roster = world.species_roster.find(entry => entry.species_key === species.species);
    if (!roster || !roster.enabled) throw new Error("Species is not enabled in this world: " + species.species);
    const living = world.organisms.filter(o => o.lifecycle && o.lifecycle.state === "alive");
    const count = living.filter(o => o.species_key === species.species).length;
    const limits = world.settings && world.settings.population_limits || {};
    const violations = [];
    if (limits.species_caps_enabled !== false && count >= roster.max_population) violations.push("species");
    if (Number.isFinite(Number(limits.world_max_population)) && living.length >= Number(limits.world_max_population)) violations.push("world");
    const regionId = options.region_id == null ? null : String(options.region_id);
    const regionalCap = roster.population_caps && roster.population_caps.regional_max || (limits.regional_caps_enabled ? limits.regional_max_population : null);
    if (regionId && regionalCap != null) {
      const inRegion = living.filter(o => String(o.region_id || "") === regionId).length;
      if (inRegion >= Number(regionalCap)) violations.push("regional");
    }
    if (violations.length) {
      const overrideRequested = options.god_mode === true && options.override_caps === true;
      const policy = limits.god_mode_override || "warn";
      const soft = limits.cap_mode === "soft" || (roster.population_caps && roster.population_caps.enforcement === "soft" && violations.every(v => v === "species"));
      if (!soft && !overrideRequested) {
        throw new Error("Species population limit reached (" + violations.join(", ") + ") for " + species.species + ".");
      }
      if (overrideRequested && policy === "deny") throw new Error("God-mode population overrides are disabled by world settings.");
      if (Array.isArray(world.events) && (overrideRequested || soft || policy === "warn")) world.events.push({
        event_id: "population-cap-" + hashSeed([world.world_id, species.species, world.tick, world.organisms.length].join("|")).toString(36),
        type: "population_cap_override", tick: Math.max(0, integer(world.tick, 0, 0, 2147483647)),
        species_key: species.species, violations, warning: policy === "warn", override: overrideRequested
      });
    }
    const sequence = world.next_organism_sequence || 1;
    const organism = createOrganism(species, Object.assign({}, options, {
      sequence,
      seed: options.seed == null ? String(world.seed) + ":" + sequence : options.seed,
      position: options.position || { x: world.map.width / 2, y: world.map.height / 2, z: 0 }
    }));
    if (world.organisms.some(o => o.individual_id === organism.individual_id)) {
      throw new Error("Duplicate organism ID: " + organism.individual_id);
    }
    if (organism.position.x > world.map.width || organism.position.y > world.map.height) {
      throw new RangeError("Organism position is outside the world bounds.");
    }
    const rosterEntry = world.species_roster.find(item => item && item.species_key === species.species);
    if (rosterEntry) {
      organism.sensory_profile = mergeConfig(mergeConfig(organism.template_snapshot.sensory_profile || {}, rosterEntry.sensory_profile || {}), options.sensory_profile || {});
      organism.sensory_signature = mergeConfig(mergeConfig(organism.template_snapshot.sensory_signature || {}, rosterEntry.sensory_signature || {}), options.sensory_signature || {});
      organism.camouflage_profile = mergeConfig(mergeConfig(organism.template_snapshot.camouflage_profile || {}, rosterEntry.camouflage_profile || {}), options.camouflage_profile || {});
    }
    if (regionId) organism.region_id = regionId;
    world.organisms.push(organism);
    world.next_organism_sequence = sequence + 1;
    return organism;
  }

  function validateWorld(world) {
    const errors = [];
    if (!world || typeof world !== "object") return { valid: false, errors: ["World must be an object."] };
    if (world.schema_version !== SCHEMA_VERSION) errors.push("Unsupported simulation schema version.");
    if (!world.world_id) errors.push("World ID is required.");
    if (!world.map || !Number.isInteger(world.map.width) || !Number.isInteger(world.map.height) || world.map.width < 8 || world.map.height < 8) errors.push("World map dimensions are invalid.");
    if (!Array.isArray(world.species_roster) || !Array.isArray(world.organisms) || !Array.isArray(world.events)) errors.push("World collections must be arrays.");
    const roster = new Set((world.species_roster || []).map(entry => entry.species_key));
    const ids = new Set();
    (world.organisms || []).forEach(organism => {
      if (!organism.individual_id || ids.has(organism.individual_id)) errors.push("Missing or duplicate organism ID: " + (organism.individual_id || "(empty)"));
      if (!organism.identity || !["feral", "sapient"].includes(organism.identity.sapience) || !["named", "unnamed"].includes(organism.identity.naming_state)) errors.push("Organism identity is invalid: " + organism.individual_id);
      if (organism.identity && organism.identity.sapience === "feral" && !organism.identity.tamed && organism.identity.name) errors.push("An untamed feral organism cannot have a default name: " + organism.individual_id);
      ids.add(organism.individual_id);
      if (!roster.has(organism.species_key)) errors.push("Organism references an unregistered species: " + organism.species_key);
      if (!organism.template_snapshot || organism.template_snapshot.species !== organism.species_key) errors.push("Organism template snapshot does not match its species key: " + organism.individual_id);
      if (!organism.stats || typeof organism.stats !== "object") errors.push("Organism stats are missing: " + organism.individual_id);
      Object.entries(organism.resources || {}).forEach(([key, pool]) => {
        if (!Object.prototype.hasOwnProperty.call(RESOURCE_MAP, key)) errors.push("Unknown " + key + " resource pool on " + organism.individual_id);
        if (!Number.isFinite(pool.current) || !Number.isFinite(pool.max) || pool.current < 0 || pool.max < 0 || pool.current > pool.max) {
          errors.push("Invalid " + key + " resource pool on " + organism.individual_id);
        }
      });
      if (world.map && organism.position && (organism.position.x < 0 || organism.position.y < 0 || organism.position.x > world.map.width || organism.position.y > world.map.height)) {
        errors.push("Organism is outside world bounds: " + organism.individual_id);
      }
    });
    return { valid: errors.length === 0, errors };
  }

  return Object.freeze({
    SCHEMA_VERSION,
    RESOURCE_MAP: clone(RESOURCE_MAP),
    createWorld,
    createOrganism,
    addSpeciesToWorld,
    updateSpeciesInWorld,
    setSpeciesEnabled,
    removeExistingOrganisms,
    tameOrganism,
    spawnOrganism,
    validateWorld
  });
});
