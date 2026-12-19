"use strict";
const assert = require("assert");
const SIM = require("../js/simulation/core.js");
const BEHAVIOR = require("../js/simulation/behavior.js");
const RUNTIME = require("../js/simulation/runtime.js");

function test(name, fn) {
  try { fn(); console.log("ok:", name); }
  catch (error) { console.error("FAIL:", name, error.stack || error); process.exitCode = 1; }
}
function makeWorld(diet = "Omnivore", stats = {}) {
  const world = SIM.createWorld({ seed: "behavior-test", world_id: "behavior-test-world", width: 8, height: 8 });
  const species = {
    species: "Behavior Test Beast", tier: 1, diet, tags: [],
    base_stats: Object.assign({ STR: 10, DEX: 10, AGI: 10, END: 10, INT: 15, WIS: 15, PER: 15, MaxHealth: 30, MaxStamina: 20 }, stats),
    survival_profile: { rest_strategy: "nomadic" }
  };
  SIM.addSpeciesToWorld(world, species, { max_population: 5 });
  const organism = SIM.spawnOrganism(world, species, {
    individual_id: "behavior-beast", position: { x: 2.5, y: 2.5, z: 0 }, seed: "behavior-seed"
  });
  world.settings.paused = false;
  world.map.tiles = [];
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    world.map.tiles.push({
      x, y, elevation: 0, biome: "plain", terrain: "soil", water: false,
      fertility: 0.5, moisture: 0.5, resource_nodes: []
    });
  }
  return { world, organism, species };
}
function tile(world, x, y) { return world.map.tiles.find(item => item.x === x && item.y === y); }

test("urgent need decisions bypass the routine interval and forage autonomously", () => {
  const { world, organism } = makeWorld("Herbivore");
  organism.needs.hunger = 94;
  organism.behavior.next_decision_tick = 100;
  tile(world, 2, 2).resource_nodes.push({
    type: "vegetation", quantity: 3, max_quantity: 3, food_category: "plant", nutritional_value: 1
  });
  const result = BEHAVIOR.advanceWorldBehavior(world, { ticks_per_day: 24, elapsed_hours: 1 });
  assert.strictEqual(result.decisions, 1);
  assert.strictEqual(result.urgent_decisions, 1);
  assert.strictEqual(result.actions_completed, 1);
  assert(organism.needs.hunger < 94);
  assert.strictEqual(world.events.some(event => event.type === "organism_behavior_action_completed"), true);
  assert.strictEqual(organism.behavior.experience.successful_actions, 1);
});

test("autonomy routes to visible remote food before feeding", () => {
  const { world, organism } = makeWorld("Herbivore");
  organism.position = { x: 1.5, y: 2.5, z: 0 };
  organism.facing = { x: 1, y: 0 };
  organism.needs.hunger = 80;
  tile(world, 4, 2).resource_nodes.push({
    type: "vegetation", quantity: 3, max_quantity: 3, food_category: "plant"
  });
  const result = BEHAVIOR.advanceWorldBehavior(world, { elapsed_hours: 1 });
  assert.strictEqual(result.travelling, 1);
  assert.strictEqual(organism.navigation.controller, "autonomous_behavior");
  assert.deepStrictEqual(organism.navigation.goal, { x: 4, y: 2 });
  assert.strictEqual(organism.behavior.plan[1].action, "forage");
});

test("urgent survival needs can redirect an organism's own route but not a player route", () => {
  const { world, organism } = makeWorld("Herbivore");
  organism.position = { x: 1.5, y: 1.5, z: 0 };
  organism.facing = { x: 1, y: 0 };
  organism.needs.hunger = 90;
  organism.needs.thirst = 10;
  tile(world, 4, 1).resource_nodes.push({ type: "vegetation", quantity: 3, food_category: "plant" });
  BEHAVIOR.advanceWorldBehavior(world);
  assert.strictEqual(organism.navigation.goal.x, 4);
  // Remove the competing food opportunity so this assertion isolates urgent thirst rerouting.
  organism.needs.hunger = 0;
  tile(world, 4, 1).resource_nodes[0].quantity = 0;
  organism.needs.thirst = 99;
  tile(world, 3, 1).water = true;
  BEHAVIOR.advanceWorldBehavior(world);
  assert.strictEqual(organism.navigation.goal.x, 2);
  assert.strictEqual(organism.navigation.goal.y, 1);
  assert.strictEqual(organism.navigation.controller, "autonomous_behavior");
});

test("autonomous behavior never replaces a player-issued movement order", () => {
  const NAV = require("../js/simulation/navigation.js");
  const { world, organism } = makeWorld("Herbivore");
  organism.position = { x: 1.5, y: 1.5, z: 0 };
  organism.facing = { x: 1, y: 0 };
  organism.needs.thirst = 99;
  tile(world, 3, 1).water = true;
  const manual = NAV.setMovementGoal(world, organism.individual_id, 5, 1);
  assert.strictEqual(manual.ordered, true);
  const existingGoal = Object.assign({}, organism.navigation.goal);
  BEHAVIOR.advanceWorldBehavior(world);
  assert.deepStrictEqual(organism.navigation.goal, existingGoal);
  assert.notStrictEqual(organism.navigation.controller, "autonomous_behavior");
});

test("routine decisions wait until an individual's scheduled tick", () => {
  const { world, organism } = makeWorld();
  organism.needs.hunger = 10;
  organism.needs.thirst = 10;
  organism.behavior.next_decision_tick = 5;
  const result = BEHAVIOR.advanceWorldBehavior(world);
  assert.strictEqual(result.decisions, 0);
  assert.strictEqual(result.waiting, 0);
});

test("terrestrial organisms can drink from an adjacent water bank", () => {
  const SURVIVAL = require("../js/simulation/survival.js");
  const { world, organism } = makeWorld("Herbivore");
  organism.position = { x: 2.5, y: 2.5, z: 0 };
  organism.needs.thirst = 90;
  tile(world, 3, 2).water = true;
  const result = SURVIVAL.drinkOrganism(world, organism.individual_id, 3, 2, {
    allow_adjacent_access: true, thirst_relief: 50
  });
  assert.strictEqual(result.drank, true);
  assert.strictEqual(organism.needs.thirst, 40);
});

test("critical thirst triggers an immediate decision", () => {
  const { world, organism } = makeWorld();
  organism.needs.thirst = 99;
  organism.behavior.next_decision_tick = 500;
  tile(world, 2, 2).water = true;
  const result = BEHAVIOR.advanceWorldBehavior(world);
  assert.strictEqual(result.urgent_decisions, 1);
  assert.strictEqual(organism.needs.thirst < 99, true);
});

test("unknown or unsupported diets are never silently treated as omnivorous", () => {
  const { world, organism } = makeWorld("Unspecified");
  organism.needs.hunger = 95;
  tile(world, 2, 2).resource_nodes.push({ type: "vegetation", quantity: 3, food_category: "plant" });
  const result = BEHAVIOR.advanceWorldBehavior(world);
  assert.strictEqual(organism.needs.hunger, 95);
  assert.strictEqual(result.actions_completed, 0);
  assert.notStrictEqual(organism.behavior.last_decision.chosen, "forage");
});

test("decision variation is deterministic, bounded, and explicitly inheritable", () => {
  const { organism } = makeWorld();
  assert(organism.genetics.decision_variation >= 0);
  assert(organism.genetics.decision_variation <= 0.08);
  const first = makeWorld().organism.genetics.decision_variation;
  const second = makeWorld().organism.genetics.decision_variation;
  assert.strictEqual(first, second);
  const offspring = SIM.createOrganism(organism.template_snapshot, {
    seed: "offspring-seed", inherited_genetics: { decision_variation: 0.031 }
  });
  assert.strictEqual(offspring.genetics.decision_variation, 0.031);
});

test("species instincts and behavior rules influence utility scoring", () => {
  const { world, organism } = makeWorld("Herbivore");
  organism.needs.hunger = 80;
  organism.needs.thirst = 80;
  organism.intelligence.instincts = [{ action: "drink", strength: 1 }];
  organism.intelligence.behavior_rules = [{ action: "drink", utility_multiplier: 2, priority: 10 }];
  tile(world, 2, 2).water = true;
  tile(world, 2, 2).resource_nodes.push({ type: "vegetation", quantity: 3, food_category: "plant" });
  BEHAVIOR.advanceWorldBehavior(world);
  assert.strictEqual(organism.behavior.last_decision.chosen, "drink");
  const drinking = organism.behavior.last_decision.candidates.find(item => item.action === "drink");
  assert(drinking.factors.species_modifier.multiplier > 1);
});

test("individual experience improves routine decision timing", () => {
  const { organism } = makeWorld();
  const state = BEHAVIOR.ensureState(organism);
  const novice = BEHAVIOR.decisionInterval(organism, state);
  state.experience.points = 12;
  const experienced = BEHAVIOR.decisionInterval(organism, state);
  assert(experienced <= novice);
});

test("decision horizon scales with intelligence and learned experience", () => {
  const novice = makeWorld("Omnivore", { INT: 2, WIS: 2 }).organism;
  const advanced = makeWorld("Omnivore", { INT: 60, WIS: 60 }).organism;
  const noviceState = BEHAVIOR.ensureState(novice);
  const advancedState = BEHAVIOR.ensureState(advanced);
  advancedState.experience.points = 12;
  assert(BEHAVIOR.planHorizon(advanced, advancedState) > BEHAVIOR.planHorizon(novice, noviceState));
});

test("runtime integrates behavior after movement and perception", () => {
  const { world, organism } = makeWorld("Herbivore");
  organism.needs.hunger = 94;
  tile(world, 2, 2).resource_nodes.push({
    type: "vegetation", quantity: 3, max_quantity: 3, food_category: "plant"
  });
  const result = RUNTIME.advanceWorld(world);
  assert(result.behavior.decisions > 0);
  assert(organism.needs.hunger < 94);
});

test("resource knowledge respects field of view", () => {
  const { world, organism } = makeWorld("Herbivore");
  organism.position = { x: 2.5, y: 2.5, z: 0 };
  organism.facing = { x: 1, y: 0 };
  organism.needs.hunger = 90;
  tile(world, 0, 2).resource_nodes.push({ type: "vegetation", quantity: 3, food_category: "plant" });
  BEHAVIOR.advanceWorldBehavior(world);
  assert.strictEqual(organism.behavior.memory.resources.some(item => item.x === 0 && item.y === 2), false);
  assert.strictEqual(organism.behavior.memory.discovered_tiles.some(item => item.x === 0 && item.y === 2), false);
});

test("nomadic organisms can rest without requiring a permanent den", () => {
  const { world, organism } = makeWorld();
  organism.needs.fatigue = 70;
  const result = BEHAVIOR.advanceWorldBehavior(world);
  assert.strictEqual(result.actions_completed, 1);
  assert(organism.needs.fatigue < 70);
});

if (!process.exitCode) console.log("Simulation behavior tests passed.");
