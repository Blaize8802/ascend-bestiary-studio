"use strict";
const assert = require("assert");
const SIM = require("../js/simulation/core.js");
const WORLD = require("../js/simulation/world.js");
const ECOLOGY = require("../js/simulation/ecology.js");
function test(name, fn) {
  try { fn(); console.log("ok:", name); }
  catch (error) { console.error("FAIL:", name, error.stack || error); process.exitCode = 1; }
}
function makeWorld() {
  const world = SIM.createWorld({ seed: "ecology-test", width: 8, height: 8 });
  WORLD.regenerateTerrain(world);
  return world;
}
test("terrain marks vegetation and herbs as renewable but leaves minerals static", () => {
  const nodes = WORLD.generateTerrain(makeWorld()).flatMap(tile => tile.resource_nodes);
  const plants = nodes.filter(node => node.type === "vegetation" || node.type === "herbs");
  assert(plants.length > 0);
  assert(plants.every(node => node.renewable === true && node.max_quantity === node.quantity && node.regeneration_per_day > 0));
  assert(nodes.filter(node => node.type === "stone" || node.type === "sulfur").every(node => node.renewable === false));
});
test("regenerates depleted renewable resources according to local climate and respects their cap", () => {
  const world = makeWorld();
  world.map.tiles = [
    { x: 0, y: 0, fertility: 1, moisture: 1, resource_nodes: [
      { type: "vegetation", quantity: 0, max_quantity: 4, renewable: true, regeneration_per_day: 2 },
      { type: "stone", quantity: 2, renewable: false }
    ] },
    { x: 1, y: 0, fertility: 0, moisture: 0, resource_nodes: [
      { type: "vegetation", quantity: 0, max_quantity: 4, renewable: true, regeneration_per_day: 2 }
    ] }
  ];
  const result = ECOLOGY.advanceResourceEcology(world, { days: 1 });
  assert.strictEqual(world.map.tiles[0].resource_nodes[0].quantity, 2);
  assert.strictEqual(world.map.tiles[1].resource_nodes[0].quantity, 0.1);
  assert.strictEqual(world.map.tiles[0].resource_nodes[1].quantity, 2);
  assert.strictEqual(result.by_type.vegetation, 2.1);
  world.map.tiles[0].resource_nodes[0].quantity = 3.9;
  ECOLOGY.advanceResourceEcology(world, { days: 10 });
  assert.strictEqual(world.map.tiles[0].resource_nodes[0].quantity, 4);
});
test("harvesting consumes only the requested node and never creates negative stock", () => {
  const world = makeWorld();
  world.map.tiles = [{ x: 2, y: 3, resource_nodes: [
    { type: "vegetation", quantity: 1.25 },
    { type: "stone", quantity: 5 }
  ] }];
  const first = ECOLOGY.consumeResourceAt(world, 2, 3, "vegetation", 1);
  assert.deepStrictEqual(first, { consumed: 1, remaining: 0.25, type: "vegetation", x: 2, y: 3 });
  assert.strictEqual(world.map.tiles[0].resource_nodes[0].max_quantity, 1.25);
  const second = ECOLOGY.consumeResourceAt(world, 2, 3, "vegetation", 1);
  assert.deepStrictEqual(second, { consumed: 0.25, remaining: 0, type: "vegetation", x: 2, y: 3 });
  assert.strictEqual(world.map.tiles[0].resource_nodes[1].quantity, 5);
  assert.strictEqual(ECOLOGY.consumeResourceAt(world, 99, 99, "vegetation", 1).consumed, 0);
  assert.throws(() => ECOLOGY.consumeResourceAt(world, 2, 3, "vegetation", 0), /positive finite/);
});
test("legacy renewable nodes regrow deterministically after harvest", () => {
  const make = () => {
    const world = makeWorld();
    world.map.tiles = [{ x: 0, y: 0, fertility: 0.8, moisture: 0.7, resource_nodes: [{ type: "herbs", quantity: 2 }] }];
    ECOLOGY.consumeResourceAt(world, 0, 0, "herbs", 1);
    return world;
  };
  const a = make(), b = make();
  const first = ECOLOGY.advanceResourceEcology(a, { days: 1 });
  const second = ECOLOGY.advanceResourceEcology(b, { days: 1 });
  assert.deepStrictEqual(a.map.tiles, b.map.tiles);
  assert.deepStrictEqual(first, second);
  assert.strictEqual(a.map.tiles[0].resource_nodes[0].max_quantity, 2);
  assert(a.map.tiles[0].resource_nodes[0].quantity > 1);
});
test("rejects invalid elapsed time and missing terrain", () => {
  assert.throws(() => ECOLOGY.advanceResourceEcology({}, { days: 1 }), /generated terrain/);
  assert.throws(() => ECOLOGY.advanceResourceEcology(makeWorld(), { days: -1 }), /between 0 and 10000/);
  assert.deepStrictEqual(ECOLOGY.advanceResourceEcology(makeWorld(), { days: 0 }), { regenerated: 0, by_type: {}, updated_nodes: 0 });
});
if (!process.exitCode) console.log("Simulation ecology tests passed.");
