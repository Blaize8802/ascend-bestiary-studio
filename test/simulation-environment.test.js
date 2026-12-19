"use strict";
const assert = require("assert");
const SIM = require("../js/simulation/core.js");
const ENVIRONMENT = require("../js/simulation/environment.js");
const NAVIGATION = require("../js/simulation/navigation.js");
const RUNTIME = require("../js/simulation/runtime.js");

function test(name, fn) {
  try { fn(); console.log("ok:", name); }
  catch (error) { console.error("FAIL:", name, error.stack || error); process.exitCode = 1; }
}
function makeWorld(speciesOptions = {}, rosterOptions = {}) {
  const world = SIM.createWorld({ seed: "environment-test", world_id: "environment-test-world", width: 8, height: 8 });
  const species = Object.assign({
    species: "Environment Test Beast", tier: 1, diet: "Omnivore", tags: [],
    base_stats: { STR: 10, DEX: 10, AGI: 10, END: 10, INT: 15, WIS: 15, PER: 15, MaxHealth: 30, MaxStamina: 20 }
  }, speciesOptions);
  SIM.addSpeciesToWorld(world, species, Object.assign({ max_population: 5 }, rosterOptions));
  const organism = SIM.spawnOrganism(world, species, {
    individual_id: "environment-beast", position: { x: 2.5, y: 2.5, z: 0 }, seed: "environment-seed"
  });
  world.settings.paused = false;
  world.map.tiles = [];
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    world.map.tiles.push({
      x, y, elevation: 0, biome: "temperate-forest", terrain: "soil",
      temperature_c: 20, resource_nodes: [], hazards: []
    });
  }
  return { world, organism, species };
}
function currentTile(world, organism) {
  return world.map.tiles.find(tile => tile.x === Math.floor(organism.position.x) && tile.y === Math.floor(organism.position.y));
}

test("explicit tile hazards apply damage through matching defenses and record exposure", () => {
  const { world, organism } = makeWorld();
  organism.defense_stats["Flame DEF"] = 50;
  currentTile(world, organism).hazards.push({
    id: "fire-vent", type: "fire", damage_type: "fire", severity: 100,
    damage_per_day: 24, injury: true, injury_type: "leg", mobility_impact: 0.2
  });
  const before = organism.resources.health.current;
  const result = ENVIRONMENT.advanceWorldEnvironment(world, { days: 1 / 24 });
  assert.strictEqual(result.exposed_organisms, 1);
  assert.strictEqual(result.damage, 0.5);
  assert.strictEqual(organism.resources.health.current, before - 0.5);
  assert.strictEqual(organism.injuries.length, 1);
  assert(world.events.some(event => event.type === "organism_environmental_exposure"));
  assert(world.events.some(event => event.type === "organism_injury_sustained"));
});

test("species with explicit temperature limits take heat damage and acclimatize", () => {
  const { world, organism } = makeWorld({
    environmental_tolerance: { temperature_c: { min_c: 0, max_c: 20 } }
  });
  currentTile(world, organism).temperature_c = 40;
  const first = ENVIRONMENT.advanceWorldEnvironment(world, { days: 1 });
  const second = ENVIRONMENT.advanceWorldEnvironment(world, { days: 1 });
  assert(first.damage > second.damage);
  assert(organism.environmental_adaptation.temperature.heat > 0);
  assert.strictEqual(ENVIRONMENT.getTemperatureRange(organism).max_c, 20);
});

test("species without temperature limits are not assigned invented climate weaknesses", () => {
  const { world, organism } = makeWorld();
  currentTile(world, organism).temperature_c = 100;
  const result = ENVIRONMENT.advanceWorldEnvironment(world, { days: 1 });
  assert.strictEqual(result.damage, 0);
  assert.deepStrictEqual(organism.environmental_adaptation.temperature, { heat: 0, cold: 0 });
});

test("habitat mismatch adds fatigue and builds biome-specific acclimatization", () => {
  const { world, organism } = makeWorld({}, {
    preferred_biomes: ["forest"], tolerated_biomes: ["woodland"],
    allow_anywhere: false
  });
  currentTile(world, organism).biome = "desert";
  const result = ENVIRONMENT.advanceWorldEnvironment(world, { days: 1 });
  assert(result.habitat_stress > 0);
  assert(organism.needs.fatigue > 0);
  assert(organism.environmental_adaptation.biomes.desert > 0);
});

test("injuries reduce movement speed and can recover over time", () => {
  const { world, organism } = makeWorld();
  const base = NAVIGATION.movementSpeed(organism);
  currentTile(world, organism).hazards.push({
    id: "rockfall", type: "physical", severity: 100, damage_per_day: 48,
    injury: { enabled: true, type: "leg", mobility_impact: 0.25, recovery_per_day: 0.2 }
  });
  ENVIRONMENT.advanceWorldEnvironment(world, { days: 1 / 24 });
  assert(organism.injuries.length > 0);
  assert(NAVIGATION.movementSpeed(organism) < base);
  currentTile(world, organism).hazards = [];
  const recovered = ENVIRONMENT.advanceWorldEnvironment(world, { days: 2 });
  assert.strictEqual(recovered.injuries_recovered, 1);
  assert.strictEqual(organism.injuries.length, 0);
  assert.strictEqual(NAVIGATION.movementSpeed(organism), base);
});

test("runtime integrates environmental exposure and returns environmental totals", () => {
  const { world, organism } = makeWorld();
  currentTile(world, organism).hazards.push({
    id: "toxic-mist", type: "poison", damage_type: "poison", severity: 100, damage_per_day: 24
  });
  const before = organism.resources.health.current;
  const result = RUNTIME.advanceWorld(world, { ticks_per_day: 24 });
  assert(result.environmental.damage > 0);
  assert(organism.resources.health.current < before);
  assert(world.events.some(event => event.type === "organism_environmental_exposure"));
});

test("environmental resistance and acquired hazard adaptation both reduce later exposure", () => {
  const { world, organism } = makeWorld({
    environmental_resistance: { poison: 0.25 }
  });
  currentTile(world, organism).hazards.push({
    id: "toxic-mist", type: "poison", severity: 100, damage_per_day: 24
  });
  const first = ENVIRONMENT.advanceWorldEnvironment(world, { days: 1 });
  const second = ENVIRONMENT.advanceWorldEnvironment(world, { days: 1 });
  assert(first.damage > second.damage);
  assert(organism.environmental_adaptation.hazards.poison > 0);
});

if (!process.exitCode) console.log("Simulation environment tests passed.");
