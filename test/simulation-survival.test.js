"use strict";
const assert = require("assert");
const SIM = require("../js/simulation/core.js");
const SURVIVAL = require("../js/simulation/survival.js");

function test(name, fn) {
  try { fn(); console.log("ok:", name); }
  catch (error) { console.error("FAIL:", name, error.stack || error); process.exitCode = 1; }
}
function makeWorld(diet) {
  const world = SIM.createWorld({ seed: "survival-test", width: 8, height: 8 });
  const species = {
    species: "Survival Test Beast",
    diet,
    base_stats: { STR: 10, MaxHealth: 30, MaxStamina: 20 }
  };
  SIM.addSpeciesToWorld(world, species, { max_population: 5 });
  const organism = SIM.spawnOrganism(world, species, { individual_id: "survival-beast", position: { x: 2.5, y: 3.5, z: 0 } });
  organism.needs.hunger = 80;
  organism.needs.thirst = 80;
  organism.needs.fatigue = 80;
  organism.resources.stamina.current = 0;
  world.map.tiles = [{
    x: 2, y: 3, fertility: 1, moisture: 1, water: false, terrain: "grass",
    resource_nodes: [
      { type: "vegetation", quantity: 4, max_quantity: 4, renewable: true, regeneration_per_day: 0.5, food_category: "plant" },
      { type: "meat", quantity: 2, renewable: false, food_category: "animal" }
    ]
  }];
  return { world, organism };
}

test("herbivores and omnivores can forage plants and recover hunger", () => {
  for (const diet of ["Herbivore", "Omnivore"]) {
    const { world, organism } = makeWorld(diet);
    const result = SURVIVAL.feedOrganism(world, organism.individual_id, 2, 3, { amount: 2 });
    assert.strictEqual(result.fed, true);
    assert.strictEqual(result.consumed, 2);
    assert.strictEqual(result.hunger_relief, 40);
    assert.strictEqual(organism.needs.hunger, 40);
    assert.strictEqual(world.map.tiles[0].resource_nodes[0].quantity, 2);
    assert.strictEqual(world.events[0].type, "organism_fed");
    assert.strictEqual(organism.history[0].type, "organism_fed");
  }
});

test("carnivores cannot consume plants but can consume animal food nodes", () => {
  const { world, organism } = makeWorld("Carnivore");
  const plants = SURVIVAL.feedOrganism(world, organism.individual_id, 2, 3, { resource_type: "vegetation" });
  assert.deepStrictEqual(plants, { fed: false, reason: "diet_mismatch", consumed: 0, hunger_relief: 0 });
  assert.strictEqual(world.map.tiles[0].resource_nodes[0].quantity, 4);
  const meat = SURVIVAL.feedOrganism(world, organism.individual_id, 2, 3, { resource_type: "meat", amount: 1 });
  assert.strictEqual(meat.fed, true);
  assert.strictEqual(meat.consumed, 1);
  assert.strictEqual(organism.needs.hunger, 60);
});

test("organisms cannot feed or drink from a remote tile", () => {
  const { world, organism } = makeWorld("Omnivore");
  organism.position.x = 4.5;
  organism.position.y = 4.5;
  const result = SURVIVAL.feedOrganism(world, organism.individual_id, 2, 3, { amount: 1 });
  assert.strictEqual(result.reason, "not_at_tile");
  assert.strictEqual(world.map.tiles[0].resource_nodes[0].quantity, 4);
  world.map.tiles[0].water = true;
  assert.strictEqual(SURVIVAL.drinkOrganism(world, organism.individual_id, 2, 3).reason, "not_at_tile");
  assert.strictEqual(organism.needs.thirst, 80);
});

test("drinking requires a water tile and reduces thirst without inventing water stock", () => {
  const { world, organism } = makeWorld("Omnivore");
  const dry = SURVIVAL.drinkOrganism(world, organism.individual_id, 2, 3);
  assert.strictEqual(dry.drank, false);
  assert.strictEqual(dry.reason, "no_water");
  assert.strictEqual(organism.needs.thirst, 80);
  world.map.tiles[0].water = true;
  world.map.tiles[0].terrain = "water";
  const wet = SURVIVAL.drinkOrganism(world, organism.individual_id, 2, 3, { thirst_relief: 35 });
  assert.strictEqual(wet.drank, true);
  assert.strictEqual(wet.thirst_relief, 35);
  assert.strictEqual(organism.needs.thirst, 45);
  assert.strictEqual(world.events[0].type, "organism_drank");
});

test("rest reduces fatigue and restores stamina without exceeding its maximum", () => {
  const { world, organism } = makeWorld("Omnivore");
  const result = SURVIVAL.restOrganism(world, organism.individual_id, { hours: 4 });
  assert.strictEqual(result.fatigue_recovery, 20);
  assert.strictEqual(organism.needs.fatigue, 60);
  assert.strictEqual(result.stamina_recovery, 20);
  assert.strictEqual(organism.resources.stamina.current, organism.resources.stamina.max);
  const second = SURVIVAL.restOrganism(world, organism.individual_id, { hours: 4 });
  assert.strictEqual(second.stamina_recovery, 0);
  assert.strictEqual(organism.resources.stamina.current, organism.resources.stamina.max);
});

test("survival actions reject invalid amounts and dead organisms", () => {
  const { world, organism } = makeWorld("Herbivore");
  assert.throws(() => SURVIVAL.feedOrganism(world, organism.individual_id, 2, 3, { amount: 0 }), /positive/);
  assert.throws(() => SURVIVAL.drinkOrganism(world, organism.individual_id, 2, 3, { thirst_relief: -1 }), /negative/);
  assert.throws(() => SURVIVAL.restOrganism(world, organism.individual_id, { hours: 25 }), /at most 24/);
  organism.lifecycle.state = "dead";
  assert.throws(() => SURVIVAL.restOrganism(world, organism.individual_id), /living organisms/);
});

test("drinking may explicitly use an orthogonally adjacent bank tile", () => {
  const { world, organism } = makeWorld("Omnivore");
  organism.position = { x: 2.5, y: 3.5, z: 0 };
  organism.needs.thirst = 80;
  world.map.tiles.push({ x: 3, y: 3, water: true, terrain: "water", biome: "lake", resource_nodes: [] });
  const denied = SURVIVAL.drinkOrganism(world, organism.individual_id, 3, 3);
  assert.strictEqual(denied.drank, false);
  const allowed = SURVIVAL.drinkOrganism(world, organism.individual_id, 3, 3, { allow_adjacent_access: true });
  assert.strictEqual(allowed.drank, true);
});

test("multiple same-tick survival actions write unique deterministic events", () => {
  const { world, organism } = makeWorld("Omnivore");
  world.map.tiles[0].water = true;
  SURVIVAL.feedOrganism(world, organism.individual_id, 2, 3, { amount: 1 });
  SURVIVAL.drinkOrganism(world, organism.individual_id, 2, 3);
  SURVIVAL.restOrganism(world, organism.individual_id, { hours: 1 });
  const ids = world.events.map(event => event.event_id);
  assert.strictEqual(new Set(ids).size, 3);
  assert.deepStrictEqual(world.events.map(event => event.type), [
    "organism_fed", "organism_drank", "organism_rested"
  ]);
});

if (!process.exitCode) console.log("Simulation survival tests passed.");
