"use strict";
const assert = require("assert");
const SIM = require("../js/simulation/core.js");
const WORLD = require("../js/simulation/world.js");
const RES = require("../js/simulation/resources.js");
const STORE = require("../js/simulation/persistence.js");

function makeWorld(seed = "resource-test", width = 32, height = 24) {
  const world = SIM.createWorld({ seed, width, height });
  WORLD.regenerateTerrain(world);
  RES.initializeWorldResources(world);
  return world;
}
function ensureDeposit(world) {
  if (!world.resources.ore_deposits.length) world.resources.ore_deposits.push({ deposit_id: "test-deposit", vein_id: "test-vein", ore_type: "iron", host_rock: "rock", x: 2, y: 2, depth: 3, grade: 0.8, quality: 0.8, initial_quantity: 50, remaining_quantity: 50, work_required: 4, exhausted: false, discovered_by: [], products: ["iron_ore"] });
  return world.resources.ore_deposits[0];
}
function ensureSchool(world) {
  if (!world.resources.aquatic_populations.length) world.resources.aquatic_populations.push({ population_id: "test-school", species_key: "freshwater-fish", x: 1, y: 1, population: 40, carrying_capacity: 80, reproduction_rate_per_day: 0.08, catch_history: [] });
  return world.resources.aquatic_populations[0];
}
function test(name, fn) {
  try { fn(); console.log("ok:", name); }
  catch (error) { console.error("FAIL:", name, error.stack || error); process.exitCode = 1; }
}

test("resource seeding is deterministic and idempotent", () => {
  const a = makeWorld(), b = makeWorld();
  assert.deepStrictEqual(a.resources, b.resources);
  assert(a.resources.plants.length > 0);
  assert(a.resources.ore_deposits.length > 0);
  assert(Array.isArray(a.resources.aquatic_populations));
  const before = JSON.stringify(a.resources);
  RES.initializeWorldResources(a);
  assert.strictEqual(JSON.stringify(a.resources), before);
  assert(a.resources.ore_deposits.every(d => d.remaining_quantity === d.initial_quantity && d.vein_id && d.depth >= 0));
});

test("ore prospecting reveals only deposits in range to the observer", () => {
  const world = makeWorld(), deposit = ensureDeposit(world);
  assert.strictEqual(deposit.discovered_by.length, 0);
  const result = RES.prospectOre(world, deposit.x, deposit.y, { observer_id: "miner-a", radius: 0, skill: 20 });
  assert(result.found.some(item => item.deposit_id === deposit.deposit_id));
  assert(deposit.discovered_by.some(item => item.observer_id === "miner-a"));
  assert(!deposit.discovered_by.some(item => item.observer_id === "miner-b"));
  assert.throws(() => RES.extractOre(world, deposit.deposit_id, { actor_id: "miner-b", work: 20 }), /prospected/);
});

test("mining is repeated finite work and records material in actor inventory", () => {
  const world = makeWorld(), deposit = world.resources.ore_deposits[0];
  RES.prospectOre(world, deposit.x, deposit.y, { observer_id: "miner", radius: 0, skill: 100 });
  const before = deposit.remaining_quantity;
  const worn = RES.extractOre(world, deposit.deposit_id, { actor_id: "miner", work: 1, tool_durability_available: 0 });
  assert.strictEqual(worn.reason, "tool_worn");
  const result = RES.extractOre(world, deposit.deposit_id, { actor_id: "miner", work: 100, tool_quality: 1 });
  assert(result.extracted > 0);
  assert(result.remaining < before);
  assert(world.resources.inventories.miner);
  assert(world.events.some(item => item.type === "ore_mined"));
  const remaining = deposit.remaining_quantity;
  const next = RES.extractOre(world, deposit.deposit_id, { actor_id: "miner", work: 1000, tool_quality: 1 });
  assert(deposit.remaining_quantity <= remaining);
  assert(next.extracted >= 0);
  if (deposit.exhausted) assert.strictEqual(deposit.remaining_quantity, 0);
});

test("plant entities grow from local climate and deterministic updates match", () => {
  const a = makeWorld(), b = makeWorld();
  const plant = a.resources.plants.find(item => item.stage !== "dead");
  const twin = b.resources.plants.find(item => item.plant_id === plant.plant_id);
  const tileA = a.map.tiles.find(item => item.x === plant.x && item.y === plant.y);
  const tileB = b.map.tiles.find(item => item.x === plant.x && item.y === plant.y);
  tileA.moisture = tileB.moisture = 1;
  tileA.fertility = tileB.fertility = 1;
  tileA.temperature_c = tileB.temperature_c = 18;
  const before = plant.age_days;
  const resultA = RES.advanceWorldResources(a, { days: 100 });
  const resultB = RES.advanceWorldResources(b, { days: 100 });
  assert(plant.age_days > before);
  assert(twin.age_days > 0);
  assert.deepStrictEqual(resultA, resultB);
  assert.deepStrictEqual(a.resources.plants, b.resources.plants);
});

test("planting validates terrain and creates a persistent planted organism", () => {
  const world = makeWorld();
  world.resources.plants = [];
  const tile = world.map.tiles.find(item => !item.water && item.fertility >= 0.1);
  const planted = RES.plantPropagule(world, { x: tile.x, y: tile.y, form: "tree", species_key: "orchard-tree" });
  assert.strictEqual(planted.planted, true);
  assert.strictEqual(planted.plant.source, "planted");
  assert.deepStrictEqual(planted.plant.footprint, { width: 2, height: 2, canopy_radius: 1, root_radius: 1 });
  assert.strictEqual(RES.plantPropagule(world, { x: tile.x, y: tile.y, form: "tree" }).reason, "occupied");
  assert.strictEqual(RES.plantPropagule(world, { x: 0, y: 0, form: "herb", minimum_fertility: 1.1 }).planted, false);
});

test("plant harvesting supports sustainable gathering and destructive chopping", () => {
  const world = makeWorld(), plant = world.resources.plants.find(item => item.stage !== "dead");
  assert(plant);
  plant.stage_index = 3; plant.stage = "mature";
  const health = plant.health;
  const gathered = RES.harvestPlant(world, plant.plant_id, { actor_id: "gatherer", method: "gather" });
  assert(gathered.harvested);
  assert(plant.health < health);
  assert(world.resources.inventories.gatherer);
  const chopped = RES.harvestPlant(world, plant.plant_id, { actor_id: "logger", method: "chop" });
  assert(chopped.harvested);
  assert.strictEqual(plant.stage, "dead");
});

test("aquatic schools support method-dependent catches and population recovery", () => {
  const world = makeWorld(), school = ensureSchool(world);
  const before = school.population;
  const hand = RES.catchAquaticLife(world, school.x, school.y, { actor_id: "angler", method: "hand", skill: 0, gear_quality: 0 });
  assert.strictEqual(hand.caught, true);
  const net = RES.catchAquaticLife(world, school.x, school.y, { actor_id: "netter", method: "net", skill: 100, gear_quality: 1 });
  assert(net.quantity >= hand.quantity);
  assert(school.population < before);
  if (net.bycatch) assert(net.products.aquatic_bycatch > 0);
  const depleted = school.population;
  RES.advanceWorldResources(world, { days: 20 });
  assert(school.population >= depleted);
  assert(world.events.some(item => item.type === "aquatic_harvested"));
});

test("resource entities survive schema-v3 save/load", () => {
  const world = makeWorld();
  const serialized = STORE.serializeWorld(world);
  const loaded = STORE.deserializeWorld(serialized).world;
  assert.deepStrictEqual(loaded.resources, world.resources);
  assert.strictEqual(loaded.schema_version, SIM.SCHEMA_VERSION);
  const invalid = JSON.parse(serialized);
  invalid.world.resources.ore_deposits[0].remaining_quantity = invalid.world.resources.ore_deposits[0].initial_quantity + 1;
  assert.throws(() => STORE.deserializeWorld(invalid), /Ore deposit quantity is invalid/);
});

test("resource ecology rejects invalid inputs and mining work", () => {
  const world = makeWorld(), deposit = world.resources.ore_deposits[0];
  assert.throws(() => RES.advanceWorldResources(world, { days: -1 }), /between 0 and 10000/);
  RES.prospectOre(world, deposit.x, deposit.y, { observer_id: "miner", radius: 0 });
  assert.throws(() => RES.extractOre(world, deposit.deposit_id, { actor_id: "miner", work: 0 }), /positive finite/);
});
if (!process.exitCode) console.log("Simulation resource tests passed.");
