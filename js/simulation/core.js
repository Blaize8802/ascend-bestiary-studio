/* Pure simulation foundation — no DOM, renderer, or app-state dependencies. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.ASCEND_SIMULATION = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const SCHEMA_VERSION = 2;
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
    maxPopulation: 10000
  });

  function clone(value) {
    return value == null ? value : JSON.parse(JSON.stringify(value));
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
      base_stats: clone(species.base_stats || {}),
      defense_stats: clone(species.defense_stats || {}),
      species_skills: clone(species.species_skills || []),
      proficiency_grants: clone(species.proficiency_grants || []),
      resource_rules: clone(species.resource_rules || {}),
      growth_curve: clone(species.growth_curve || null),
      reproduction: clone(species.reproduction || null),
      habitat: species.habitat || "",
      diet: species.diet || "",
      appearance: species.appearance || ""
    };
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
    const id = String(options.individual_id || (slug(species.species) + "-" + seed.toString(36) + "-" + integer(options.sequence, 1, 1, 2147483647)));
    const position = options.position || {};
    const age = Math.max(0, finite(options.age_days, 0));
    return {
      individual_id: id,
      species_key: species.species,
      species_revision: String(options.species_revision || "unversioned"),
      template_snapshot: template,
      generation: integer(options.generation, 0, 0, 1000000),
      parent_ids: Array.isArray(options.parent_ids) ? [...new Set(options.parent_ids.map(String))] : [],
      stats,
      defense_stats: clone(template.defense_stats),
      resources: makeResources(stats, template.resource_rules),
      skills: clone(template.species_skills),
      proficiency_grants: clone(template.proficiency_grants),
      needs: { hunger: 0, thirst: 0, fatigue: 0, social: 0 },
      position: { x: Math.max(0, finite(position.x, 0)), y: Math.max(0, finite(position.y, 0)), z: finite(position.z, 0) },
      genetics: {
        seed,
        stat_variation: variation,
        mutations: clone(options.mutations || []),
        inherited_traits: clone(options.inherited_traits || {})
      },
      intelligence: {
        mode: "hybrid",
        instincts: clone(options.instincts || []),
        behavior_rules: clone(options.behavior_rules || []),
        brain_genome: null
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
        evolution_mode: "hybrid"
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
    const entry = {
      species_key: species.species,
      enabled: options.enabled !== false,
      initial_population: initialPopulation,
      max_population: maxPopulation,
      spawn_policy: ["manual", "natural", "hybrid"].includes(options.spawn_policy) ? options.spawn_policy : "hybrid",
      habitat_overrides: clone(options.habitat_overrides || []),
      stat_variation: Math.max(0, Math.min(DEFAULTS.maxStatVariation, finite(options.stat_variation, 0))),
      initial_population_seeded: false
    };
    world.species_roster.push(entry);
    return entry;
  }

  function spawnOrganism(world, species, options = {}) {
    if (!world || !Array.isArray(world.organisms) || !world.map) throw new TypeError("A valid world state is required.");
    assertSpecies(species);
    const roster = world.species_roster.find(entry => entry.species_key === species.species);
    if (!roster || !roster.enabled) throw new Error("Species is not enabled in this world: " + species.species);
    const count = world.organisms.filter(o => o.species_key === species.species && o.lifecycle.state === "alive").length;
    if (count >= roster.max_population) throw new Error("Species population limit reached: " + species.species);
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
    spawnOrganism,
    validateWorld
  });
});
