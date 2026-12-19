/* Versioned simulation world serialization and explicit schema migrations. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./core.js"));
  else root.ASCEND_SIM_PERSISTENCE = factory(root.ASCEND_SIMULATION);
})(typeof self !== "undefined" ? self : this, function (SIM) {
  "use strict";
  if (!SIM) throw new Error("ASCEND simulation core must load before persistence.");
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
    if (!validation.valid) throw new Error("World save failed validation: " + validation.errors.join(" "));
    return { world, migrated: applied.length > 0, migrations: applied };
  }
  function serializeWorld(world) {
    const validation = SIM.validateWorld(world);
    if (!validation.valid) throw new Error("Cannot save an invalid world: " + validation.errors.join(" "));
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
