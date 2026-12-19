"use strict";
const assert = require("assert");
const SIM = require("../js/simulation/core.js");
const NAV = require("../js/simulation/navigation.js");
const RUNTIME = require("../js/simulation/runtime.js");

function makeWorld(speciesFields = {}) {
  const world = SIM.createWorld({ seed: "navigation-test", world_id: "navigation-test-world", width: 8, height: 8 });
  const species = Object.assign({
    species: "Navigation Test Beast", tier: 1,
    base_stats: { STR: 5, DEX: 5, AGI: 5, END: 5, MaxHealth: 30, MaxStamina: 60 },
    size_height: "1.7m"
  }, speciesFields);
  SIM.addSpeciesToWorld(world, species, { max_population: 10 });
  const organism = SIM.spawnOrganism(world, species, {
    individual_id: "walker-1", position: { x: 1.5, y: 1.5, z: 0 }
  });
  world.map.tiles = [];
  for (let y = 0; y < world.map.height; y++) for (let x = 0; x < world.map.width; x++) {
    world.map.tiles.push({
      x, y, elevation: 0, biome: "plain", terrain: "soil",
      moisture: 0.5, fertility: 0.5, water: false, resource_nodes: []
    });
  }
  world.settings.paused = false;
  return { world, organism, species };
}
function tile(world, x, y) { return world.map.tiles.find(item => item.x === x && item.y === y); }
function test(name, fn) {
  try { fn(); console.log("ok:", name); }
  catch (error) { console.error("FAIL:", name, error.stack || error); process.exitCode = 1; }
}

test("A* returns a deterministic shortest diagonal route with square-root-of-two cost", () => {
  const { world, organism } = makeWorld();
  const first = NAV.findPath(world, organism, 2, 2);
  const second = NAV.findPath(world, organism, 2, 2);
  assert.strictEqual(first.found, true);
  assert.deepStrictEqual(first.path, second.path);
  assert(Math.abs(first.cost - Math.SQRT2) < 1e-9);
  assert.deepStrictEqual(first.path[0], { x: 2, y: 2, z: 0 });
});

test("diagonal navigation cannot cut through an impassable corner", () => {
  const { world, organism } = makeWorld();
  tile(world, 2, 1).blocked = true;
  const result = NAV.findPath(world, organism, 2, 2);
  assert.strictEqual(result.found, true);
  assert(result.cost > Math.SQRT2);
  assert.notDeepStrictEqual(result.path[0], { x: 2, y: 2, z: 0 });
});

test("elevation limits come from movement capabilities and climbing permits steeper steps", () => {
  const plain = makeWorld();
  tile(plain.world, 2, 1).elevation = 3;
  assert.strictEqual(NAV.findPath(plain.world, plain.organism, 2, 1).found, false);
  const climber = makeWorld({ movement_capabilities: ["climbing"] });
  tile(climber.world, 2, 1).elevation = 3;
  assert.strictEqual(NAV.findPath(climber.world, climber.organism, 2, 1).found, true);
});

test("water traversal requires swimming or flight capability", () => {
  const walker = makeWorld();
  tile(walker.world, 2, 1).water = true;
  tile(walker.world, 2, 1).terrain = "water";
  assert.strictEqual(NAV.findPath(walker.world, walker.organism, 2, 1).reason, "goal_blocked");
  const swimmer = makeWorld({ movement_capabilities: ["swimming"] });
  tile(swimmer.world, 2, 1).water = true;
  tile(swimmer.world, 2, 1).terrain = "water";
  assert.strictEqual(NAV.findPath(swimmer.world, swimmer.organism, 2, 1).found, true);
});

test("occupied organisms and authored obstacles block movement goals", () => {
  const { world, organism, species } = makeWorld();
  SIM.spawnOrganism(world, species, { individual_id: "blocker", position: { x: 2.5, y: 1.5, z: 0 } });
  assert.strictEqual(NAV.findPath(world, organism, 2, 1).reason, "goal_blocked");
  const open = makeWorld();
  tile(open.world, 2, 1).obstacles = [{ kind: "fallen_tree", blocks_movement: true }];
  assert.strictEqual(NAV.findPath(open.world, open.organism, 2, 1).reason, "goal_blocked");
});

test("movement speed derives from individual stats, size, fatigue, and explicit condition modifiers", () => {
  const slow = makeWorld({ base_stats: { AGI: 2, DEX: 2, END: 2, STR: 2, MaxHealth: 30 } });
  const fast = makeWorld({ base_stats: { AGI: 20, DEX: 20, END: 20, STR: 20, MaxHealth: 30 } });
  assert(NAV.movementSpeed(fast.organism) > NAV.movementSpeed(slow.organism));
  const rested = NAV.movementSpeed(fast.organism);
  fast.organism.needs.fatigue = 80;
  assert(NAV.movementSpeed(fast.organism) < rested);
  fast.organism.movement_modifiers = { speed_multiplier: 0.5 };
  assert(NAV.movementSpeed(fast.organism) < rested * 0.7);
});

test("movement orders are recorded as deterministic replay commands", () => {
  const { world, organism } = makeWorld();
  const result = NAV.setMovementGoal(world, organism.individual_id, 5, 1);
  assert.strictEqual(result.ordered, true);
  const event = world.events[0];
  assert.strictEqual(event.type, "organism_movement_ordered");
  assert.strictEqual(event.command.type, "move_organism");
  assert.deepStrictEqual(event.command.args.target, { x: 5, y: 1 });
  assert.strictEqual(organism.navigation.command_id, event.command.command_id);
  assert.strictEqual(organism.history[0].type, "organism_movement_ordered");
});

test("movement is continuous between tile centers and consumes stamina", () => {
  const { world, organism } = makeWorld();
  assert.strictEqual(NAV.setMovementGoal(world, organism.individual_id, 4, 1).ordered, true);
  const before = { x: organism.position.x, y: organism.position.y };
  const result = NAV.advanceOrganismMovement(world, organism, { elapsed_hours: 1 });
  assert.strictEqual(result.moved, true);
  assert(result.distance > 0 && result.distance < 1);
  assert.notDeepStrictEqual(organism.position, before);
  assert(organism.resources.stamina.current < organism.resources.stamina.max);
});

test("terrain and elevation affect stamina cost over the same completed route distance", () => {
  const grass = makeWorld();
  tile(grass.world, 2, 1).terrain = "soil";
  NAV.setMovementGoal(grass.world, grass.organism.individual_id, 2, 1);
  const grassResult = NAV.advanceOrganismMovement(grass.world, grass.organism, { elapsed_hours: 3 });
  const mud = makeWorld();
  tile(mud.world, 2, 1).terrain = "mud";
  NAV.setMovementGoal(mud.world, mud.organism.individual_id, 2, 1);
  const mudResult = NAV.advanceOrganismMovement(mud.world, mud.organism, { elapsed_hours: 3 });
  assert.strictEqual(grassResult.arrived, true);
  assert.strictEqual(mudResult.arrived, true);
  assert(mudResult.stamina_spent > grassResult.stamina_spent);
});

test("movement dynamically reroutes when its planned tile becomes blocked", () => {
  const { world, organism } = makeWorld();
  assert.strictEqual(NAV.setMovementGoal(world, organism.individual_id, 4, 1).ordered, true);
  tile(world, 2, 1).blocked = true;
  const result = NAV.advanceOrganismMovement(world, organism, { elapsed_hours: 1 });
  assert.strictEqual(result.blocked, false);
  assert(result.moved);
  assert(!(Math.floor(organism.position.x) === 2 && Math.floor(organism.position.y) === 1));
  assert(world.organisms[0].navigation.goal);
});

test("runtime ticks advance movement and replay the same command stream deterministically", () => {
  function simulate() {
    const { world, organism } = makeWorld();
    NAV.setMovementGoal(world, organism.individual_id, 5, 1);
    const tick = RUNTIME.advanceWorld(world, { ticks: 1, ticks_per_day: 24 });
    return {
      position: organism.position, stamina: organism.resources.stamina.current,
      events: world.events, movement: tick.movement
    };
  }
  const first = simulate(), second = simulate();
  assert.deepStrictEqual(first, second);
  assert(first.movement.distance > 0);
  assert(first.position.x > 1.5);
  assert.strictEqual(first.events[0].command.type, "move_organism");
});

test("invalid movement orders and invalid elapsed time are handled safely", () => {
  const { world, organism } = makeWorld();
  const before = world.events.length;
  const invalid = NAV.setMovementGoal(world, organism.individual_id, 99, 99);
  assert.strictEqual(invalid.ordered, false);
  assert.strictEqual(invalid.reason, "outside_world");
  assert.strictEqual(world.events.length, before);
  assert.strictEqual(NAV.setMovementGoal(world, organism.individual_id, 4, 1).ordered, true);
  assert.throws(() => NAV.advanceOrganismMovement(world, organism, { elapsed_hours: 25 }), /between 0 and 24/);
});

if (!process.exitCode) console.log("Simulation navigation tests passed.");
