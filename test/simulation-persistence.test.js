"use strict";
const assert = require("assert");
const SIM = require("../js/simulation/core.js");
const WORLD = require("../js/simulation/world.js");
const STORE = require("../js/simulation/persistence.js");

function test(name, fn) {
  try { fn(); console.log("ok:", name); }
  catch (error) { console.error("FAIL:", name, error.stack || error); process.exitCode = 1; }
}
function makeWorld() {
  const species = { species: "Save Test", base_stats: { STR: 4, MaxHealth: 50, MaxStamina: 20, MaxBlood: 0, MaxMana: 0, MaxSoul: 0, MaxAura: 0 } };
  const world = SIM.createWorld({ seed: "save-test", width: 8, height: 8 });
  WORLD.regenerateTerrain(world);
  SIM.addSpeciesToWorld(world, species, { initial_population: 1 });
  SIM.spawnOrganism(world, species, { individual_id: "save-test-1" });
  return world;
}

test("serializes and restores a complete world without losing authored data", () => {
  const world = makeWorld();
  WORLD.applyTerrainEdit(world, { x: 2, y: 3, patch: { biome: "moonlit-wood", elevation: 7 } });
  world.organisms[0].needs.hunger = 42;
  const restored = STORE.deserializeWorld(STORE.serializeWorld(world));
  assert.strictEqual(restored.migrated, false);
  assert.deepStrictEqual(restored.world, world);
});
test("migrates schema version 1 saves explicitly and preserves unrelated fields", () => {
  const world = makeWorld();
  world.schema_version = 1;
  world.custom_user_extension = { keep: true };
  world.organisms[0].resources.aura = { current: 0, max: 0 };
  const result = STORE.migrateWorld(world);
  assert.strictEqual(result.migrated, true);
  assert.deepStrictEqual(result.migrations, [2, 3]);
  assert.strictEqual(result.world.schema_version, SIM.SCHEMA_VERSION);
  assert.strictEqual(result.world.custom_user_extension.keep, true);
  assert.strictEqual(Object.prototype.hasOwnProperty.call(result.world.organisms[0].resources, "aura"), false);
});
test("rejects future schemas, malformed JSON, and invalid worlds", () => {
  const future = makeWorld(); future.schema_version = SIM.SCHEMA_VERSION + 1;
  assert.throws(() => STORE.migrateWorld(future), /newer/);
  assert.throws(() => STORE.deserializeWorld("{broken"), /valid JSON/);
  const invalid = makeWorld(); invalid.organisms[0].resources.health.current = -1;
  assert.throws(() => STORE.serializeWorld(invalid), /invalid world/);
});
test("saves and loads through a storage adapter", () => {
  const values = new Map();
  const storage = { setItem(key, value) { values.set(key, value); }, getItem(key) { return values.get(key) || null; } };
  const world = makeWorld();
  assert.strictEqual(STORE.saveToStorage(storage, "slot-a", world).saved, true);
  assert.deepStrictEqual(STORE.loadFromStorage(storage, "slot-a").world, world);
  assert.strictEqual(STORE.loadFromStorage(storage, "missing"), null);
});

test("migrates schema v2 saves into species setup and identity defaults", () => {
  const world = makeWorld();
  world.schema_version = 2;
  delete world.settings.population_limits;
  delete world.species_roster[0].habitat_profile;
  delete world.species_roster[0].population_caps;
  delete world.organisms[0].identity;
  const result = STORE.migrateWorld(world);
  assert.deepStrictEqual(result.migrations, [3]);
  assert.strictEqual(result.world.settings.population_limits.world_max_population, 10000);
  assert.strictEqual(result.world.species_roster[0].auto_replenish, false);
  assert.strictEqual(result.world.organisms[0].identity.sapience, "feral");
});

if (!process.exitCode) console.log("Simulation persistence tests passed.");
