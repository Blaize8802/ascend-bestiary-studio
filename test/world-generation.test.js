"use strict";
const assert = require("assert");
const SIM = require("../js/simulation/core.js");
const WORLD = require("../js/simulation/world.js");

function test(name, fn) {
  try { fn(); console.log("ok:", name); }
  catch (error) { console.error("FAIL:", name, error.stack || error); process.exitCode = 1; }
}
function makeWorld(seed = 42, width = 24, height = 18) {
  return SIM.createWorld({ seed, width, height, preset_id: "temperate-forest" });
}

test("generates a complete deterministic terrain grid for the same seed", () => {
  const a = WORLD.generateTerrain(makeWorld());
  const b = WORLD.generateTerrain(makeWorld());
  assert.strictEqual(a.length, 24 * 18);
  assert.deepStrictEqual(a, b);
});
test("different seeds produce different terrain", () => {
  assert.notDeepStrictEqual(WORLD.generateTerrain(makeWorld(1)), WORLD.generateTerrain(makeWorld(2)));
});
test("terrain tiles contain bounded elevation, climate, biome, and resource data", () => {
  const world = makeWorld();
  const tiles = WORLD.generateTerrain(world);
  assert(tiles.every(t => t.elevation >= world.map.elevation_min && t.elevation <= world.map.elevation_max));
  assert(tiles.every(t => t.moisture >= 0 && t.moisture <= 1 && t.fertility >= 0 && t.fertility <= 1));
  assert(tiles.every(t => typeof t.biome === "string" && typeof t.terrain === "string" && Array.isArray(t.resource_nodes)));
});
test("supports all configured generation presets", () => {
  for (const preset_id of Object.keys(WORLD.PRESETS)) {
    const tiles = WORLD.generateTerrain(makeWorld(), { preset_id });
    assert(tiles.length > 0);
    assert(tiles.some(t => t.biome));
  }
});
test("unknown presets fall back to the safe temperate preset", () => {
  assert.deepStrictEqual(WORLD.generateTerrain(makeWorld(), { preset_id: "not-a-preset" }), WORLD.generateTerrain(makeWorld(), { preset_id: "temperate-forest" }));
});
test("supports validated custom reusable world presets", () => {
  const library = WORLD.createPresetLibrary();
  const id = WORLD.savePreset(library, "misty-wood", { name: "Misty Wood", temperature: 12, moisture: 0.2, fertility: 0.1, style: "forest" });
  assert.strictEqual(id, "misty-wood");
  assert.deepStrictEqual(WORLD.getPreset(id, library), { temperature: 12, moisture: 0.2, fertility: 0.1, style: "forest" });
  assert.throws(() => WORLD.savePreset(library, "bad", { temperature: 100, style: "forest" }), /temperature/);
  assert.strictEqual(WORLD.deletePreset(library, id), true);
  assert.strictEqual(WORLD.deletePreset(library, id), false);
});
test("regenerates and stores generated terrain separately from manual edits", () => {
  const world = makeWorld();
  WORLD.regenerateTerrain(world);
  const generated = JSON.stringify(world.map.generated_tiles);
  WORLD.applyTerrainEdit(world, { x: 3, y: 4, patch: { biome: "enchanted-grove", elevation: 8 } });
  assert.strictEqual(world.map.tiles[4 * world.map.width + 3].biome, "enchanted-grove");
  assert.strictEqual(JSON.stringify(world.map.generated_tiles), generated);
  WORLD.regenerateTerrain(world);
  assert.strictEqual(world.map.tiles[4 * world.map.width + 3].biome, "enchanted-grove");
  assert.strictEqual(JSON.stringify(world.map.generated_tiles), generated);
});
test("manual edits clamp numeric fields and force water terrain consistently", () => {
  const world = makeWorld();
  WORLD.regenerateTerrain(world);
  const tile = WORLD.applyTerrainEdit(world, { x: 1, y: 1, patch: { moisture: 4, fertility: -2, temperature_c: 500, water: true } });
  assert.strictEqual(tile.moisture, 1);
  assert.strictEqual(tile.fertility, 0);
  assert.strictEqual(tile.temperature_c, 100);
  assert.strictEqual(tile.terrain, "water");
});
test("rejects out-of-bounds terrain edits", () => {
  const world = makeWorld();
  WORLD.regenerateTerrain(world);
  assert.throws(() => WORLD.applyTerrainEdit(world, { x: 24, y: 0, patch: { biome: "forest" } }), /outside/);
});
test("rejects empty and unsupported terrain edits", () => {
  const world = makeWorld();
  WORLD.regenerateTerrain(world);
  assert.throws(() => WORLD.applyTerrainEdit(world, { x: 1, y: 1, patch: {} }), /non-empty/);
  assert.throws(() => WORLD.applyTerrainEdit(world, { x: 1, y: 1, patch: { world_id: "bad" } }), /cannot be edited/);
});
test("failed manual edits do not partially mutate terrain or enter history", () => {
  const world = makeWorld();
  WORLD.regenerateTerrain(world);
  const before = JSON.stringify(world.map.tiles[0]);
  assert.throws(() => WORLD.applyTerrainEdit(world, { x: 0, y: 0, patch: { biome: "should-not-stick", unknown_field: true } }), /cannot be edited/);
  assert.strictEqual(JSON.stringify(world.map.tiles[0]), before);
  assert.strictEqual(world.generation.manual_edits.length, 0);
});
test("requires terrain generation before manual editing", () => {
  const world = makeWorld();
  assert.throws(() => WORLD.applyTerrainEdit(world, { x: 0, y: 0, patch: { biome: "forest" } }), /Generate terrain/);
});
test("validates generated terrain and detects invalid tile state", () => {
  const world = makeWorld();
  WORLD.regenerateTerrain(world);
  assert.strictEqual(WORLD.validateTerrain(world).valid, true);
  world.map.tiles[0].moisture = 2;
  assert.strictEqual(WORLD.validateTerrain(world).valid, false);
});
test("terrain generation enforces a maximum tile count", () => {
  const world = { map: { width: 513, height: 512, elevation_min: 0, elevation_max: 8 }, generation: { seed: 1, preset_id: "temperate-forest" } };
  assert.throws(() => WORLD.generateTerrain(world), /limits/);
});
if (!process.exitCode) console.log("World generation tests passed.");
