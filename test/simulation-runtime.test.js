"use strict";
const assert = require("assert");
const SIM = require("../js/simulation/core.js");
const RUNTIME = require("../js/simulation/runtime.js");

function makeWorld() {
  const world = SIM.createWorld({ seed: "runtime-test", width: 12, height: 12 });
  const species = { species: "Test Beast", tier: 1, base_stats: { STR: 10, MaxHealth: 20, MaxStamina: 10, MaxMana: 0 } };
  SIM.addSpeciesToWorld(world, species, { max_population: 5 });
  const organism = SIM.spawnOrganism(world, species, { individual_id: "beast-1" });
  world.settings.paused = false;
  return { world, organism };
}
function test(name, fn) {
  try { fn(); console.log("ok:", name); }
  catch (error) { console.error("FAIL:", name, error.stack || error); process.exitCode = 1; }
}

test("paused worlds do not advance unless explicitly forced", () => {
  const { world, organism } = makeWorld();
  world.settings.paused = true;
  const before = JSON.stringify(organism);
  const result = RUNTIME.advanceWorld(world);
  assert.strictEqual(result.skipped, true);
  assert.strictEqual(world.tick, 0);
  assert.strictEqual(JSON.stringify(organism), before);
  assert.strictEqual(RUNTIME.advanceWorld(world, { force: true }).advanced, 1);
});
test("advances deterministic age, needs, tick, and calendar state", () => {
  const { world, organism } = makeWorld();
  const result = RUNTIME.advanceWorld(world, { ticks: 12, ticks_per_day: 24 });
  assert.strictEqual(result.advanced, 12);
  assert.strictEqual(world.tick, 12);
  assert.strictEqual(organism.lifecycle.age_days, 0.5);
  assert.strictEqual(organism.needs.hunger, 9);
  assert.strictEqual(organism.needs.thirst, 12);
  assert.strictEqual(world.calendar.day, 1);
  assert.strictEqual(world.calendar.time_of_day, "afternoon");
});
test("needs are clamped and dead organisms no longer age", () => {
  const { world, organism } = makeWorld();
  organism.needs.hunger = 99;
  organism.lifecycle.state = "dead";
  const age = organism.lifecycle.age_days;
  RUNTIME.advanceWorld(world, { ticks: 2, ticks_per_day: 1 });
  assert.strictEqual(organism.needs.hunger, 99);
  assert.strictEqual(organism.lifecycle.age_days, age);
});
test("hunger and thirst damage health and record a deterministic death event", () => {
  const { world, organism } = makeWorld();
  organism.needs.hunger = 99;
  organism.needs.thirst = 99;
  organism.resources.health.current = 0.1;
  const result = RUNTIME.advanceWorld(world, {
    ticks_per_day: 1,
    rates: { hunger_per_day: 2, thirst_per_day: 2, starvation_damage_per_day: 1, dehydration_damage_per_day: 1 }
  });
  assert.strictEqual(organism.lifecycle.state, "dead");
  assert.strictEqual(organism.lifecycle.death.cause, "dehydration");
  assert.strictEqual(result.deaths.length, 1);
  assert.strictEqual(world.events[0].type, "organism_death");
  const id = world.events[0].event_id;
  const second = makeWorld();
  second.organism.needs.hunger = 99;
  second.organism.needs.thirst = 99;
  second.organism.resources.health.current = 0.1;
  RUNTIME.advanceWorld(second.world, {
    ticks_per_day: 1,
    rates: { hunger_per_day: 2, thirst_per_day: 2, starvation_damage_per_day: 1, dehydration_damage_per_day: 1 }
  });
  assert.strictEqual(second.world.events[0].event_id, id);
});
test("tick advancement regenerates renewable map resources", () => {
  const { world } = makeWorld();
  world.map.tiles = [{
    x: 0, y: 0, fertility: 1, moisture: 1,
    resource_nodes: [{ type: "vegetation", quantity: 0, max_quantity: 5, renewable: true, regeneration_per_day: 2 }]
  }];
  const result = RUNTIME.advanceWorld(world, { ticks: 1, ticks_per_day: 1 });
  assert(result.resource_regeneration.regenerated > 0);
  assert.strictEqual(world.resources.initialized, true);
  assert(result.world_resources && Number.isFinite(result.world_resources.plants_grown));
  assert.strictEqual(world.map.tiles[0].resource_nodes[0].quantity, result.resource_regeneration.regenerated);
});


test("runtime ticks advance issued movement orders and expose movement totals", () => {
  const { world, organism } = makeWorld();
  const NAV = require("../js/simulation/navigation.js");
  world.map.tiles = [];
  for (let y = 0; y < world.map.height; y++) for (let x = 0; x < world.map.width; x++) {
    world.map.tiles.push({ x, y, elevation: 0, biome: "plain", terrain: "soil", water: false, resource_nodes: [] });
  }
  organism.position = { x: 1.5, y: 1.5, z: 0 };
  assert.strictEqual(NAV.setMovementGoal(world, organism.individual_id, 5, 1).ordered, true);
  const result = RUNTIME.advanceWorld(world, { ticks: 1, ticks_per_day: 24 });
  assert(result.movement.distance > 0);
  assert(organism.position.x > 1.5);
});

test("rejects invalid tick counts and negative rates", () => {
  const { world } = makeWorld();
  assert.throws(() => RUNTIME.advanceWorld(world, { ticks: 0 }), /ticks must/);
  assert.throws(() => RUNTIME.advanceWorld(world, { rates: { hunger_per_day: -1 } }), /cannot be negative/);
});

if (!process.exitCode) console.log("Simulation runtime tests passed.");
