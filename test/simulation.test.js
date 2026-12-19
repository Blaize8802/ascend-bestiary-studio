"use strict";
const assert = require("assert");
const SIM = require("../js/simulation/core.js");

const species = {
  species: "Test Vampire Spider",
  tier: 3,
  tags: ["Arachnid", "Vampiric"],
  base_stats: { STR: 12, AGI: 18, MaxHealth: 90, MaxStamina: 70, MaxMana: 20, MaxBlood: 60, MaxSoul: 10, MaxAura: 0 },
  defense_stats: { "Physical DEF": 20 },
  species_skills: [{ skill_id: "paralytic_bite", level: 2 }],
  proficiency_grants: [{ tag: "Paralytic", levels: 2 }],
  resource_rules: { blood: { enabled: true, passive_drain_per_day: 2 } },
  habitat: "Forest",
  diet: "Carnivore"
};

function test(name, fn) {
  try { fn(); console.log("ok:", name); }
  catch (error) { console.error("FAIL:", name, error.stack || error); process.exitCode = 1; }
}

test("creates a paused hybrid RPG world with 2.5D map settings", () => {
  const world = SIM.createWorld({ seed: 42, width: 32, height: 24 });
  assert.strictEqual(world.schema_version, 1);
  assert.strictEqual(world.settings.player_mode, "god");
  assert.strictEqual(world.settings.intelligence, "hybrid");
  assert.strictEqual(world.settings.evolution_mode, "hybrid");
  assert.strictEqual(world.generation.mode, "hybrid");
  assert.strictEqual(world.map.projection, "isometric");
  assert.strictEqual(world.map.elevation_enabled, true);
  assert.strictEqual(world.map.width, 32);
  assert.strictEqual(world.map.height, 24);
  assert.strictEqual(world.settings.paused, true);
});

test("clamps invalid world dimensions to safe limits", () => {
  const world = SIM.createWorld({ width: 9999, height: -5 });
  assert.strictEqual(world.map.width, 512);
  assert.strictEqual(world.map.height, 8);
});

test("registers species without mutating the species template", () => {
  const world = SIM.createWorld();
  const before = JSON.stringify(species);
  const entry = SIM.addSpeciesToWorld(world, species, { initial_population: 3, max_population: 8 });
  assert.strictEqual(entry.initial_population, 3);
  assert.strictEqual(entry.max_population, 8);
  assert.strictEqual(entry.spawn_policy, "hybrid");
  assert.strictEqual(JSON.stringify(species), before);
});

test("rejects duplicate species registrations", () => {
  const world = SIM.createWorld();
  SIM.addSpeciesToWorld(world, species);
  assert.throws(() => SIM.addSpeciesToWorld(world, species), /already registered/);
});

test("creates an individual with isolated stats, skills, and template snapshot", () => {
  const organism = SIM.createOrganism(species, { individual_id: "spider-1" });
  assert.strictEqual(organism.individual_id, "spider-1");
  assert.strictEqual(organism.species_key, species.species);
  assert.strictEqual(organism.stats.STR, 12);
  assert.strictEqual(organism.resources.blood.max, 60);
  assert.strictEqual(organism.resources.soul.current, 10);
  assert.strictEqual(organism.resources.aura.max, 0);
  organism.stats.STR = 99;
  organism.skills[0].level = 9;
  organism.template_snapshot.base_stats.STR = 1;
  assert.strictEqual(species.base_stats.STR, 12);
  assert.strictEqual(species.species_skills[0].level, 2);
});

test("creates deterministic genetic stat variation for the same seed", () => {
  const a = SIM.createOrganism(species, { seed: "family-7", stat_variation: 0.2, individual_id: "a" });
  const b = SIM.createOrganism(species, { seed: "family-7", stat_variation: 0.2, individual_id: "b" });
  assert.deepStrictEqual(a.stats, b.stats);
  assert.notStrictEqual(a.stats.STR, undefined);
  assert(a.stats.MaxAura >= 0);
});

test("does not vary stats unless variation is explicitly requested", () => {
  const organism = SIM.createOrganism(species, { seed: 2 });
  assert.strictEqual(organism.stats.AGI, 18);
  assert.strictEqual(organism.stats.MaxBlood, 60);
});

test("spawns organisms only for enabled registered species", () => {
  const world = SIM.createWorld({ seed: 10, width: 20, height: 20 });
  assert.throws(() => SIM.spawnOrganism(world, species), /not enabled/);
  SIM.addSpeciesToWorld(world, species);
  const organism = SIM.spawnOrganism(world, species);
  assert.strictEqual(world.organisms.length, 1);
  assert.strictEqual(organism.position.x, 10);
  assert.strictEqual(organism.position.y, 10);
  assert.strictEqual(world.next_organism_sequence, 2);
});

test("enforces species population caps", () => {
  const world = SIM.createWorld();
  SIM.addSpeciesToWorld(world, species, { max_population: 1 });
  SIM.spawnOrganism(world, species);
  assert.throws(() => SIM.spawnOrganism(world, species), /population limit/);
});

test("rejects out-of-bounds spawn positions without adding organisms", () => {
  const world = SIM.createWorld({ width: 16, height: 16 });
  SIM.addSpeciesToWorld(world, species);
  assert.throws(() => SIM.spawnOrganism(world, species, { position: { x: 17, y: 2 } }), /outside/);
  assert.strictEqual(world.organisms.length, 0);
});

test("rejects duplicate individual IDs", () => {
  const world = SIM.createWorld();
  SIM.addSpeciesToWorld(world, species);
  SIM.spawnOrganism(world, species, { individual_id: "fixed-id" });
  assert.throws(() => SIM.spawnOrganism(world, species, { individual_id: "fixed-id" }), /Duplicate organism ID/);
});

test("validates world integrity and catches duplicate IDs and invalid pools", () => {
  const world = SIM.createWorld();
  SIM.addSpeciesToWorld(world, species);
  const organism = SIM.spawnOrganism(world, species);
  assert.strictEqual(SIM.validateWorld(world).valid, true);
  organism.resources.blood.current = organism.resources.blood.max + 1;
  const result = SIM.validateWorld(world);
  assert.strictEqual(result.valid, false);
  assert(result.errors.some(error => error.includes("blood resource pool")));
});

test("requires a valid species template", () => {
  assert.throws(() => SIM.createOrganism(null), /species template/);
  assert.throws(() => SIM.createOrganism({ species: "Broken" }), /base_stats/);
});

test("exposes a stable resource map for all six pools", () => {
  assert.deepStrictEqual(Object.keys(SIM.RESOURCE_MAP), ["health", "stamina", "mana", "blood", "soul", "aura"]);
});

if (!process.exitCode) console.log("Simulation core tests passed.");
