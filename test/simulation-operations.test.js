"use strict";
const assert = require("assert");
const SIM = require("../js/simulation/core.js");
const WORLD = require("../js/simulation/world.js");
const RES = require("../js/simulation/resources.js");
const OPS = require("../js/simulation/operations.js");
const STORE = require("../js/simulation/persistence.js");
const RUNTIME = require("../js/simulation/runtime.js");

function makeWorld(seed = "operations-test") {
  const world = SIM.createWorld({ seed, width: 16, height: 16 });
  WORLD.regenerateTerrain(world);
  RES.initializeWorldResources(world);
  return world;
}
function makeActor(world, id = "worker-1", tags = []) {
  const species = {
    species: "Operations Test Creature", tier: 1, tags,
    base_stats: { STR: 12, DEX: 10, AGI: 10, CON: 12, END: 12, MaxHealth: 50, MaxStamina: 50 }
  };
  if (!world.species_roster.some(entry => entry.species_key === species.species)) {
    SIM.addSpeciesToWorld(world, species, { max_population: 20 });
  }
  return SIM.spawnOrganism(world, species, {
    individual_id: id, position: { x: 1.5, y: 1.5, z: 0 }
  });
}
function dryTile(world) { return world.map.tiles.find(tile => !tile.water && tile.fertility >= 0.1 && !world.resources.plants.some(plant => plant.x === tile.x && plant.y === tile.y && plant.stage !== "dead")); }
function test(name, fn) {
  try { fn(); console.log("ok:", name); }
  catch (error) { console.error("FAIL:", name, error.stack || error); process.exitCode = 1; }
}

test("inventory transfer preserves weighted quality and records provenance", () => {
  const world = makeWorld();
  OPS.addInventory(world, "worker-1", "iron_ore", 4, 0.8, { source: "mine" });
  OPS.addInventory(world, "worker-1", "iron_ore", 2, 0.5, { source: "trade" });
  const before = OPS.inventoryRows(world, "worker-1")[0];
  assert.strictEqual(before.quantity, 6);
  assert(Math.abs(before.quality - 0.7) < 0.0001);
  const result = OPS.transferInventory(world, "worker-1", "world", "iron_ore", 2);
  assert.strictEqual(result.transferred, true);
  assert.strictEqual(OPS.inventoryRows(world, "worker-1")[0].quantity, 4);
  assert.strictEqual(OPS.inventoryRows(world, "world")[0].quantity, 2);
  assert(world.resources.inventories.world.iron_ore.provenance.some(item => item.type === "transfer"));
  assert.strictEqual(OPS.transferInventory(world, "worker-1", "world", "iron_ore", 99).reason, "insufficient_stock");
  const tile = dryTile(world);
  const chest = OPS.createStorageContainer(world, { name: "Miner's chest", type: "chest", x: tile.x, y: tile.y, capacity: 25 });
  const stored = OPS.transferInventory(world, "worker-1", chest.container_id, "iron_ore", 1);
  assert.strictEqual(stored.transferred, true);
  assert.strictEqual(OPS.inventoryRows(world, chest.container_id)[0].quantity, 1);
  assert.strictEqual(OPS.transferInventory(world, "worker-1", chest.container_id, "iron_ore", 30).reason, "container_capacity");
  assert.throws(() => OPS.addInventory(world, chest.container_id, "iron_ore", 30, 1), /capacity/);
  assert.strictEqual(chest.x, tile.x);
});

test("manual work orders mine only after discovery and advance in persistent stages", () => {
  const world = makeWorld(), worker = makeActor(world), deposit = {
    deposit_id: "manual-deposit", vein_id: "vein-a", ore_type: "iron", host_rock: "rock",
    x: 4, y: 4, depth: 3, grade: 0.8, quality: 0.8, initial_quantity: 30,
    remaining_quantity: 30, work_required: 2, exhausted: false, discovered_by: [], products: ["iron_ore"]
  };
  world.resources.ore_deposits.push(deposit);
  RES.prospectOre(world, deposit.x, deposit.y, { observer_id: worker.individual_id, radius: 0, skill: 100 });
  const order = OPS.createWorkOrder(world, {
    kind: "mine_ore", target: { deposit_id: deposit.deposit_id },
    settings: { work_per_tick: 1, tool_quality: 1 }, actor_id: worker.individual_id, assignment_mode: "manual"
  });
  const first = OPS.advanceOperations(world);
  assert.strictEqual(order.status, "in_progress");
  assert.strictEqual(order.progress, 1);
  assert.strictEqual(first.work_orders.progressed, 1);
  world.tick++;
  const second = OPS.advanceOperations(world);
  assert.strictEqual(order.status, "completed");
  assert.strictEqual(second.work_orders.completed, 1);
  assert(OPS.inventoryRows(world, worker.individual_id).some(item => item.item === "iron_ore"));
  assert(world.resources.inventories[worker.individual_id].iron_ore.provenance.some(item => item.type === "mined"));
  assert(world.events.some(item => item.type === "work_order_completed"));
});

test("autonomous workers claim nearby jobs and execute a work order", () => {
  const world = makeWorld(), worker = makeActor(world);
  const order = OPS.createWorkOrder(world, {
    kind: "prospect_ore", target: { x: 1, y: 1 }, settings: { radius: 4, skill: 20 }, priority: 70
  });
  const result = OPS.advanceOperations(world);
  assert.strictEqual(order.status, "completed");
  assert.strictEqual(order.assigned_actor_id, worker.individual_id);
  assert.strictEqual(result.work_orders.claimed, 1);
  assert.strictEqual(order.result.observer_id, worker.individual_id);
});


test("runtime advances operations and reports work-order activity", () => {
  const world = makeWorld(), worker = makeActor(world);
  const order = OPS.createWorkOrder(world, {
    kind: "prospect_ore", target: { x: 1, y: 1 }, actor_id: worker.individual_id, assignment_mode: "manual"
  });
  const result = RUNTIME.advanceWorld(world, { ticks: 1, ticks_per_day: 24, force: true });
  assert.strictEqual(order.status, "completed");
  assert.strictEqual(result.operations.completed, 1);
  assert.strictEqual(world.tick, 1);
});

test("forging consumes staged inputs and creates quality/provenance-tracked goods", () => {
  const world = makeWorld();
  OPS.addInventory(world, "world", "iron_ore", 3, 0.85);
  OPS.addInventory(world, "world", "charcoal", 2, 0.9);
  const workshop = OPS.createWorkshop(world, { type: "smelter", quality: 0.8, temperature: 1538 });
  const result = OPS.forgeRecipe(world, "smelt_iron", {
    workshop_id: workshop.workshop_id, source_owner_id: "world", output_owner_id: "world",
    temperature: 1538, skill: 75, technique: 0.9
  });
  assert.strictEqual(result.forged, true);
  assert(result.quality > 0.5);
  assert.strictEqual(OPS.inventoryRows(world, "world").find(item => item.item === "iron_ore"), undefined);
  const ingot = OPS.inventoryRows(world, "world").find(item => item.item === "iron_ingot");
  assert(ingot && ingot.quantity === 1);
  assert(world.resources.inventories.world.iron_ingot.provenance.some(item => item.recipe_id === "smelt_iron"));
  assert.strictEqual(OPS.forgeRecipe(world, "forge_iron_blade", { workshop_id: workshop.workshop_id }).reason, "wrong_facility");
  OPS.addInventory(world, "world", "copper_ingot", 4, 0.9);
  OPS.addInventory(world, "world", "tin_ingot", 2, 0.8);
  const alloyFurnace = OPS.createWorkshop(world, { type: "alloy_furnace", quality: 0.9, temperature: 950 });
  const custom = OPS.saveCustomRecipe(world, {
    id: "custom_bronze", name: "Custom bronze ratio", facility: "smelter",
    inputs: { copper_ingot: 2, tin_ingot: 1 }, outputs: { bronze_ingot: 2 },
    temperature: 950, stages: ["prepare", "alloy", "cast", "finish"]
  });
  const alloy = OPS.forgeRecipe(world, custom.id, { workshop_id: alloyFurnace.workshop_id, temperature: 950, skill: 60, technique: 1 });
  assert.strictEqual(alloy.forged, true);
  assert.strictEqual(OPS.inventoryRows(world, "world").find(item => item.item === "bronze_ingot").quantity, 2);
  assert(world.resources.inventories.world.bronze_ingot.provenance.some(item => item.recipe_id === "custom_bronze"));
});


test("forging work orders expose and advance their ordered production stages", () => {
  const world = makeWorld(), worker = makeActor(world);
  OPS.addInventory(world, "world", "iron_ore", 3, 0.85);
  OPS.addInventory(world, "world", "charcoal", 2, 0.9);
  const workshop = OPS.createWorkshop(world, { type: "smelter", temperature: 1538, quality: 0.7 });
  const order = OPS.createWorkOrder(world, {
    kind: "forge_recipe", target: { x: 1, y: 1 },
    settings: { recipe_id: "smelt_iron", workshop_id: workshop.workshop_id, source_owner_id: "world", temperature: 1538, skill: 40 },
    actor_id: worker.individual_id, assignment_mode: "manual"
  });
  const stages = [];
  for (let i = 0; i < 4; i++) {
    world.tick++;
    OPS.advanceOperations(world);
    stages.push(order.current_stage);
  }
  assert.deepStrictEqual(stages, ["prepare", "heat", "smelt", "refine"]);
  assert.strictEqual(order.status, "completed");
  assert(OPS.inventoryRows(world, "world").some(item => item.item === "iron_ingot"));
});

test("farms designate areas, plant, tend, and harvest mature crops", () => {
  const world = makeWorld(), tile = dryTile(world);
  const farm = OPS.createFarm(world, {
    name: "Test Garden", type: "garden", crop_form: "herb", owner_id: "world",
    tiles: [{ x: tile.x, y: tile.y }], automation: { planting: false, tending: false, harvesting: false }
  });
  const planting = OPS.plantFarm(world, farm.farm_id);
  assert.strictEqual(planting.planted, 1);
  const plant = world.resources.plants.find(item => item.farm_id === farm.farm_id);
  assert(plant);
  const beforeMoisture = tile.moisture;
  const tended = OPS.tendFarm(world, farm.farm_id, { water: 0.2, nutrients: 0.1 });
  assert.strictEqual(tended.tended, 1);
  assert(tile.moisture >= beforeMoisture);
  plant.stage_index = 3; plant.stage = "mature";
  const harvest = OPS.harvestFarm(world, farm.farm_id, { actor_id: "world" });
  assert.strictEqual(harvest.harvested, 1);
  assert(OPS.inventoryRows(world, "world").some(item => ["herbs", "leaves", "seeds"].includes(item.item)));
  const harvestedItem = Object.values(world.resources.inventories.world).find(entry => (entry.provenance || []).some(item => item.type === "farm_harvest"));
  assert(harvestedItem);
});

test("farm automation schedules planting and tending as autonomous work orders", () => {
  const world = makeWorld(), worker = makeActor(world), tile = dryTile(world);
  const farm = OPS.createFarm(world, {
    name: "Automated Plot", tiles: [{ x: tile.x, y: tile.y }], crop_form: "grass",
    automation: { planting: true, tending: true, harvesting: true }, priority: 80
  });
  const result = OPS.advanceOperations(world);
  assert(result.scheduled_farm_orders.length >= 1);
  assert(world.resources.plants.some(item => item.farm_id === farm.farm_id));
  assert(world.operations.work_orders.some(item => item.target.farm_id === farm.farm_id && item.status === "completed"));
  assert(worker);
});

test("aquatic catches record method and source provenance", () => {
  const world = makeWorld(), worker = makeActor(world), tile = dryTile(world);
  world.resources.aquatic_populations.push({
    population_id: "test-school-operations", species_key: "fish", x: tile.x, y: tile.y,
    population: 30, carrying_capacity: 50, reproduction_rate_per_day: 0.05, catch_history: []
  });
  const result = OPS.executeAction(world, "catch_aquatic", { x: tile.x, y: tile.y }, { method: "rod", skill: 100, gear_quality: 1 }, worker.individual_id);
  assert.strictEqual(result.caught, true);
  const inventory = world.resources.inventories[worker.individual_id];
  assert(Object.values(inventory).some(entry => (entry.provenance || []).some(item => item.type === "aquatic_harvest")));
});

test("traps can be placed, triggered by occupants, and recovered with release", () => {
  const world = makeWorld(), worker = makeActor(world), tile = dryTile(world);
  worker.position = { x: tile.x + 0.5, y: tile.y + 0.5, z: tile.elevation };
  const placed = OPS.placeTrap(world, {
    x: tile.x, y: tile.y, type: "cage", owner_id: "world", free_construction: true,
    bait: "fish", bait_strength: 1, concealment: 0.99, quality: 1, durability: 1
  });
  assert.strictEqual(placed.placed, true);
  let triggered = false;
  for (let tick = 0; tick < 40 && !triggered; tick++) {
    world.tick++;
    triggered = OPS.triggerTrap(world, placed.trap.trap_id, worker.individual_id).triggered;
  }
  assert.strictEqual(triggered, true);
  assert(["captured", "injured", "escaped"].includes(placed.trap.outcomes.at(-1).outcome));
  const recovered = OPS.recoverTrap(world, placed.trap.trap_id, { release: true, reset: true });
  assert.strictEqual(recovered.recovered, true);
  assert.strictEqual(placed.trap.state, "armed");
  if (placed.trap.outcomes.at(-1).outcome === "captured") assert.strictEqual(worker.capture_state.status, "released");
});

test("flight supports capability checks, god-mode override, altitude, and landing", () => {
  const world = makeWorld(), flyer = makeActor(world, "flyer-1", ["winged"]);
  flyer.position = { x: 1.5, y: 1.5, z: 0 };
  assert.throws(() => OPS.planFlight(world, { organism_id: "missing", waypoints: [{ x: 4, y: 4, z: 3 }] }), /living organism/);
  const plan = OPS.planFlight(world, {
    organism_id: flyer.individual_id, mode: "glide", waypoints: [{ x: 3, y: 3, z: 4 }, { x: 5, y: 5, z: 7 }]
  });
  for (let i = 0; i < 20 && plan.active; i++) OPS.advanceFlight(world);
  assert.strictEqual(plan.status, "landed");
  assert.deepStrictEqual(flyer.position, { x: 5.5, y: 5.5, z: 7 });
  const nonflyer = makeActor(world, "ground-creature", []);
  assert.throws(() => OPS.planFlight(world, { organism_id: nonflyer.individual_id, waypoints: [{ x: 2, y: 2, z: 3 }] }), /no known flight capability/);
  const overridden = OPS.planFlight(world, { organism_id: nonflyer.individual_id, waypoints: [{ x: 2, y: 2, z: 3 }], god_mode_override: true });
  assert.strictEqual(overridden.active, true);
});

test("operation state persists with world saves and rejects invalid structures", () => {
  const world = makeWorld(), tile = dryTile(world);
  OPS.createFarm(world, { tiles: [{ x: tile.x, y: tile.y }] });
  OPS.createWorkshop(world, { type: "forge" });
  const container = OPS.createStorageContainer(world, { name: "World granary", type: "warehouse", x: tile.x, y: tile.y });
  OPS.addInventory(world, container.container_id, "grain", 12, 0.75);
  OPS.placeTrap(world, { x: tile.x, y: tile.y, type: "snare", free_construction: true });
  const order = OPS.createWorkOrder(world, { kind: "prospect_ore", target: { x: tile.x, y: tile.y } });
  const loaded = STORE.deserializeWorld(STORE.serializeWorld(world)).world;
  assert.deepStrictEqual(loaded.operations, world.operations);
  assert.strictEqual(loaded.schema_version, SIM.SCHEMA_VERSION);
  const invalid = JSON.parse(STORE.serializeWorld(world));
  invalid.world.operations.traps[0].state = "teleported";
  assert.throws(() => STORE.deserializeWorld(invalid), /Trap state is invalid/);
  assert(order);
});

if (!process.exitCode) console.log("Simulation operations tests passed.");
