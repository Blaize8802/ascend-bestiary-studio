/* Versioned simulation world serialization and explicit schema migrations. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./core.js"), require("./resources.js"), require("./operations.js"));
  else root.ASCEND_SIM_PERSISTENCE = factory(root.ASCEND_SIMULATION, root.ASCEND_SIM_RESOURCES, root.ASCEND_SIM_OPERATIONS);
})(typeof self !== "undefined" ? self : this, function (SIM, RESOURCES, OPERATIONS) {
  "use strict";
  if (!SIM) throw new Error("ASCEND simulation core must load before persistence.");
  if (!RESOURCES) throw new Error("ASCEND simulation resources must load before persistence.");
  if (!OPERATIONS) throw new Error("ASCEND simulation operations must load before persistence.");
  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  const MIGRATIONS = Object.freeze({
    1(world) {
      const next = clone(world);
      (next.organisms || []).forEach(organism => {
        if (organism.lifecycle && !Number.isFinite(organism.lifecycle.age_remainder_days)) organism.lifecycle.age_remainder_days = 0;
        const pools = organism.resources || {};
        Object.keys(pools).forEach(key => {
          if (pools[key] && Number(pools[key].max) <= 0) delete pools[key];
        });
      });
      next.schema_version = 2;
      return next;
    },
    2(world) {
      const next = clone(world);
      next.settings = next.settings || {};
      next.settings.population_limits = Object.assign({
        world_max_population: 10000,
        regional_max_population: 500,
        regional_caps_enabled: false,
        species_caps_enabled: true,
        cap_mode: "hard",
        god_mode_override: "warn"
      }, next.settings.population_limits || {});
      (next.species_roster || []).forEach(entry => {
        entry.initial_population_min = Number.isFinite(entry.initial_population_min) ? entry.initial_population_min : Number(entry.initial_population) || 0;
        entry.initial_population_max = Number.isFinite(entry.initial_population_max) ? entry.initial_population_max : Number(entry.initial_population) || 0;
        entry.initial_population_mode = entry.initial_population_mode || "fixed";
        entry.placement_mode = entry.placement_mode || "habitat_random";
        entry.spawn_pattern = entry.spawn_pattern || "scattered";
        entry.spawn_group_size = entry.spawn_group_size || 4;
        entry.habitat_defaults = entry.habitat_defaults || "";
        entry.preferred_biomes = entry.preferred_biomes || entry.habitat_overrides || [];
        entry.tolerated_biomes = entry.tolerated_biomes || [];
        entry.habitat_profile = entry.habitat_profile || {
          source: "bestiary+world", bestiary_default: entry.habitat_defaults,
          preferred: entry.preferred_biomes, tolerated: entry.tolerated_biomes,
          strictness: "survival", allow_anywhere: true
        };
        entry.stat_variation = Number.isFinite(entry.stat_variation) ? entry.stat_variation : 0.05;
        entry.personality_variation = Number.isFinite(entry.personality_variation) ? entry.personality_variation : 10;
        entry.sapience = entry.sapience === "sapient" ? "sapient" : "feral";
        entry.auto_name_sapient = entry.auto_name_sapient !== false;
        entry.name_pool = Array.isArray(entry.name_pool) ? entry.name_pool : [];
        entry.inherited_traits = entry.inherited_traits || {};
        entry.auto_replenish = false;
        entry.population_caps = Object.assign({
          species_max: entry.max_population || 100,
          regional_max: null, enforcement: "hard"
        }, entry.population_caps || {});
        entry.selected_spawn_tiles = entry.selected_spawn_tiles || [];
        entry.spawn_regions = entry.spawn_regions || [];
      });
      (next.organisms || []).forEach(organism => {
        const legacyName = organism.identity && organism.identity.name || organism.name || null;
        organism.identity = organism.identity || {
          name: legacyName,
          naming_state: legacyName ? "named" : "unnamed",
          sapience: "feral",
          tamed: Boolean(organism.tamed || legacyName)
        };
        organism.personality = organism.personality || {
          boldness: 50, sociability: 50, curiosity: 50, aggression: 50, independence: 50
        };
        organism.genetics = organism.genetics || { seed: 1, stat_variation: 0, mutations: [], inherited_traits: {} };
        organism.genetics.personality_tendencies = organism.genetics.personality_tendencies || {};
      });
      next.schema_version = 3;
      return next;
    }
  });
  function migrateWorld(input) {
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("A world save object is required.");
    const world = clone(input);
    let version = Number(world.schema_version);
    if (!Number.isInteger(version) || version < 1) throw new Error("World save has no supported schema version.");
    if (version > SIM.SCHEMA_VERSION) throw new Error("World save was created by a newer ASCEND simulator version.");
    const applied = [];
    while (version < SIM.SCHEMA_VERSION) {
      const migration = MIGRATIONS[version];
      if (!migration) throw new Error("No world-save migration is available from schema version " + version + ".");
      const migrated = migration(world);
      Object.keys(world).forEach(key => {
        if (!(key in migrated)) throw new Error("Migration unexpectedly removed world data: " + key);
      });
      Object.assign(world, migrated);
      version = Number(world.schema_version);
      applied.push(version);
    }
    const validation = SIM.validateWorld(world);
    const resourceValidation = RESOURCES.validateWorldResources(world);
    const operationsValidation = OPERATIONS.validateWorldOperations(world);
    if (!validation.valid || !resourceValidation.valid || !operationsValidation.valid) throw new Error("World save failed validation: " + validation.errors.concat(resourceValidation.errors, operationsValidation.errors).join(" "));
    return { world, migrated: applied.length > 0, migrations: applied };
  }
  function serializeWorld(world) {
    const validation = SIM.validateWorld(world);
    const resourceValidation = RESOURCES.validateWorldResources(world);
    const operationsValidation = OPERATIONS.validateWorldOperations(world);
    if (!validation.valid || !resourceValidation.valid || !operationsValidation.valid) throw new Error("Cannot save an invalid world: " + validation.errors.concat(resourceValidation.errors, operationsValidation.errors).join(" "));
    return JSON.stringify({ format: "ascend-world-save", schema_version: SIM.SCHEMA_VERSION, world: world }, null, 2);
  }
  function deserializeWorld(serialized) {
    let parsed;
    try { parsed = typeof serialized === "string" ? JSON.parse(serialized) : clone(serialized); }
    catch (error) { throw new Error("World save is not valid JSON: " + error.message); }
    if (parsed && parsed.format === "ascend-world-save") {
      if (!parsed.world || parsed.schema_version !== parsed.world.schema_version) throw new Error("World save envelope and world schema versions do not match.");
      parsed = parsed.world;
    }
    return migrateWorld(parsed);
  }
  function saveToStorage(storage, key, world) {
    if (!storage || typeof storage.setItem !== "function") throw new TypeError("A writable storage provider is required.");
    const serialized = serializeWorld(world);
    storage.setItem(String(key || "ascend-world-save"), serialized);
    return { saved: true, bytes: serialized.length };
  }
  function loadFromStorage(storage, key) {
    if (!storage || typeof storage.getItem !== "function") throw new TypeError("A readable storage provider is required.");
    const serialized = storage.getItem(String(key || "ascend-world-save"));
    if (!serialized) return null;
    return deserializeWorld(serialized);
  }
  return Object.freeze({ migrateWorld, serializeWorld, deserializeWorld, saveToStorage, loadFromStorage });
});
