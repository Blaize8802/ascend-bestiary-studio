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
  assert.strictEqual(world.schema_version, 3);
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
  assert.strictEqual(Object.prototype.hasOwnProperty.call(organism.resources, "aura"), false);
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

test("exposes the six supported resource pool definitions", () => {
  assert.deepStrictEqual(Object.keys(SIM.RESOURCE_MAP), ["health", "stamina", "mana", "blood", "soul", "aura"]);
});


const POP = require("../js/simulation/population.js");
test("seeds initial populations deterministically into matching habitat tiles", () => {
  const world = SIM.createWorld({ seed: "forest-world", width: 12, height: 12 });
  world.map.tiles = Array.from({ length: 144 }, (_, i) => ({ x: i % 12, y: Math.floor(i / 12), elevation: i % 5, biome: i % 2 ? "temperate-forest" : "grassland", terrain: "soil" }));
  SIM.addSpeciesToWorld(world, species, { initial_population: 4, max_population: 6, habitat_overrides: ["temperate-forest"], stat_variation: 0.15 });
  const report = POP.seedInitialPopulations(world, [species]);
  assert.strictEqual(report.spawned, 4);
  assert.strictEqual(report.by_species[species.species], 4);
  assert(world.organisms.every(o => world.map.tiles.some(t => t.x === Math.floor(o.position.x) && t.y === Math.floor(o.position.y) && t.biome === "temperate-forest")));
  assert.strictEqual(world.events.length, 1);
});
test("initial population seeding is idempotent and summarizes living/dead individuals", () => {
  const world = SIM.createWorld({ seed: 8, width: 8, height: 8 });
  world.map.tiles = Array.from({ length: 64 }, (_, i) => ({ x: i % 8, y: Math.floor(i / 8), elevation: 0, biome: "forest", terrain: "soil" }));
  SIM.addSpeciesToWorld(world, species, { initial_population: 2, max_population: 4 });
  assert.strictEqual(POP.seedInitialPopulations(world, [species]).spawned, 2);
  assert.strictEqual(POP.seedInitialPopulations(world, [species]).spawned, 0);
  world.organisms[0].lifecycle.state = "dead";
  const summary = POP.populationSummary(world);
  assert.deepStrictEqual({ total: summary.total, living: summary.living, dead: summary.dead }, { total: 2, living: 1, dead: 1 });
  assert.strictEqual(summary.by_species[species.species].dead, 1);
});
test("population seeding reports missing templates and uses fallback habitat tiles", () => {
  const world = SIM.createWorld({ seed: 9, width: 8, height: 8 });
  world.map.tiles = Array.from({ length: 64 }, (_, i) => ({ x: i % 8, y: Math.floor(i / 8), elevation: 1, biome: "desert", terrain: "sand" }));
  SIM.addSpeciesToWorld(world, species, { initial_population: 1, max_population: 2, habitat_overrides: ["deep-cave"] });
  const missing = POP.seedInitialPopulations(world, []);
  assert.deepStrictEqual(missing.missing_species, [species.species]);
  const fallback = POP.seedInitialPopulations(world, [species]);
  assert.deepStrictEqual(fallback.fallback_species, [species.species]);
  assert.strictEqual(fallback.spawned, 1);
});
test("population seeding requires generated terrain and respects disabled roster entries", () => {
  const world = SIM.createWorld();
  SIM.addSpeciesToWorld(world, species, { initial_population: 1 });
  assert.throws(() => POP.seedInitialPopulations(world, [species]), /Generate world terrain/);
  world.species_roster[0].enabled = false;
  assert.strictEqual(POP.seedInitialPopulations(world, [species]).spawned, 0);
});

test("registers flexible population, habitat, spawning, and naming policy without template mutation", () => {
  const world = SIM.createWorld();
  const before = JSON.stringify(species);
  const entry = SIM.addSpeciesToWorld(world, species, {
    initial_population: 5, initial_population_min: 3, initial_population_max: 7,
    initial_population_mode: "range", spawn_pattern: "nests",
    preferred_biomes: ["temperate-forest"], tolerated_biomes: ["grassland"],
    sapience: "sapient", stat_variation: 0.05, personality_variation: 8
  });
  assert.strictEqual(entry.initial_population_mode, "range");
  assert.strictEqual(entry.spawn_pattern, "nests");
  assert.deepStrictEqual(entry.preferred_biomes, ["temperate-forest"]);
  assert.strictEqual(entry.auto_replenish, false);
  assert.strictEqual(entry.sapience, "sapient");
  assert.strictEqual(JSON.stringify(species), before);
});

test("world-specific species updates do not mutate the Bestiary template", () => {
  const world = SIM.createWorld();
  SIM.addSpeciesToWorld(world, species);
  const before = JSON.stringify(species);
  SIM.updateSpeciesInWorld(world, species.species, { max_population: 12, preferred_biomes: ["swamp"], sapience: "sapient" });
  assert.strictEqual(world.species_roster[0].max_population, 12);
  assert.deepStrictEqual(world.species_roster[0].preferred_biomes, ["swamp"]);
  assert.strictEqual(JSON.stringify(species), before);
  SIM.setSpeciesEnabled(world, species.species, false);
  assert.strictEqual(world.species_roster[0].enabled, false);
});

test("sapient organisms are named by default; feral organisms are named only when tamed", () => {
  const sapient = SIM.createOrganism(species, { seed: 12, sequence: 4, sapience: "sapient" });
  const feral = SIM.createOrganism(species, { seed: 12, sequence: 5, sapience: "feral" });
  assert(sapient.identity.name);
  assert.strictEqual(feral.identity.name, null);
  assert.strictEqual(feral.identity.naming_state, "unnamed");
  SIM.tameOrganism({ tick: 7, organisms: [feral] }, feral.individual_id, "Ash");
  assert.strictEqual(feral.identity.name, "Ash");
  assert.strictEqual(feral.identity.tamed, true);
});

test("god-mode removal preserves individual records and records removal history", () => {
  const world = SIM.createWorld();
  SIM.addSpeciesToWorld(world, species);
  const organism = SIM.spawnOrganism(world, species);
  const removed = SIM.removeExistingOrganisms(world, species.species);
  assert.deepStrictEqual(removed, [organism.individual_id]);
  assert.strictEqual(organism.lifecycle.state, "removed");
  assert.strictEqual(world.organisms.length, 1);
  assert.strictEqual(world.events[0].type, "species_organisms_removed");
});


test("previews deterministic population ranges and reports species/world cap shortfalls", () => {
  const world = SIM.createWorld({ seed: "phase-three-range", width: 8, height: 8 });
  world.map.tiles = Array.from({ length: 64 }, (_, i) => ({ x: i % 8, y: Math.floor(i / 8), elevation: 0, biome: "forest", terrain: "soil" }));
  SIM.addSpeciesToWorld(world, species, {
    initial_population: 4, initial_population_min: 3, initial_population_max: 7,
    initial_population_mode: "range", max_population: 20
  });
  world.settings.population_limits.world_max_population = 2;
  const preview = POP.previewInitialPopulations(world, [species]);
  assert(preview.requested >= 3 && preview.requested <= 7);
  assert.strictEqual(preview.spawnable, 2);
  assert.strictEqual(preview.unplaced, preview.requested - 2);
  const seeded = POP.seedInitialPopulations(world, [species]);
  assert.strictEqual(seeded.spawned, 2);
  assert.strictEqual(seeded.unplaced, preview.unplaced);
});

test("initial population seeds sapient names and leaves feral organisms unnamed", () => {
  const world = SIM.createWorld({ seed: 77, width: 8, height: 8 });
  world.map.tiles = Array.from({ length: 64 }, (_, i) => ({ x: i % 8, y: Math.floor(i / 8), elevation: 0, biome: "forest", terrain: "soil" }));
  SIM.addSpeciesToWorld(world, species, { initial_population: 1, sapience: "sapient" });
  const sapientReport = POP.seedInitialPopulations(world, [species]);
  assert.strictEqual(sapientReport.spawned, 1);
  assert(world.organisms[0].identity.name);
  const feralWorld = SIM.createWorld({ seed: 78, width: 8, height: 8 });
  feralWorld.map.tiles = world.map.tiles;
  SIM.addSpeciesToWorld(feralWorld, species, { initial_population: 1, sapience: "feral" });
  POP.seedInitialPopulations(feralWorld, [species]);
  assert.strictEqual(feralWorld.organisms[0].identity.name, null);
});

test("population caps support soft species limits and explicit god-mode overrides", () => {
  const softWorld = SIM.createWorld();
  SIM.addSpeciesToWorld(softWorld, species, { max_population: 1, cap_enforcement: "soft" });
  SIM.spawnOrganism(softWorld, species);
  SIM.spawnOrganism(softWorld, species);
  assert.strictEqual(softWorld.organisms.length, 2);
  const godWorld = SIM.createWorld();
  SIM.addSpeciesToWorld(godWorld, species, { max_population: 1 });
  godWorld.settings.population_limits.world_max_population = 1;
  SIM.spawnOrganism(godWorld, species);
  godWorld.settings.population_limits.god_mode_override = "deny";
  assert.throws(() => SIM.spawnOrganism(godWorld, species, { god_mode: true, override_caps: true }), /overrides are disabled/);
  godWorld.settings.population_limits.world_max_population = 2;
  godWorld.settings.population_limits.god_mode_override = "warn";
  SIM.spawnOrganism(godWorld, species, { god_mode: true, override_caps: true });
  assert(godWorld.events.some(event => event.type === "population_cap_override"));
  godWorld.settings.population_limits.god_mode_override = "deny";
  assert.throws(() => SIM.spawnOrganism(godWorld, species, { god_mode: true, override_caps: true }), /overrides are disabled/);
});


test("species movement and terrain capabilities constrain accessible spawn tiles", () => {
  const world = SIM.createWorld({ seed: 91, width: 8, height: 8 });
  world.map.tiles = [
    { x: 1, y: 1, elevation: 0, biome: "forest", terrain: "soil", water: false },
    { x: 2, y: 2, elevation: 0, biome: "lake", terrain: "water", water: true }
  ];
  const groundSpecies = Object.assign({}, species, { habitat: "Forest", tags: ["Monster"] });
  SIM.addSpeciesToWorld(world, groundSpecies, { initial_population: 1, placement_mode: "anywhere" });
  const groundPreview = POP.previewInitialPopulations(world, [groundSpecies]);
  assert.strictEqual(groundPreview.details[0].accessible_tiles, 1);
  const waterSpecies = Object.assign({}, species, { species: "Water Spider", habitat: "Aquatic river", tags: ["Aquatic"], terrain_access: ["water", "lake"] });
  const waterWorld = SIM.createWorld({ seed: 92, width: 8, height: 8 });
  waterWorld.map.tiles = world.map.tiles;
  SIM.addSpeciesToWorld(waterWorld, waterSpecies, { initial_population: 1, preferred_biomes: ["lake"] });
  const waterPreview = POP.previewInitialPopulations(waterWorld, [waterSpecies]);
  assert.strictEqual(waterPreview.details[0].accessible_tiles, 1);
  assert.strictEqual(waterPreview.details[0].preferred_tiles, 1);
});

test("inaccessible species have an explicit zero-placement report instead of an invalid spawn", () => {
  const world = SIM.createWorld({ seed: 93, width: 8, height: 8 });
  world.map.tiles = [{ x: 1, y: 1, elevation: 0, biome: "lake", terrain: "water", water: true }];
  SIM.addSpeciesToWorld(world, species, { initial_population: 2, placement_mode: "anywhere" });
  const preview = POP.previewInitialPopulations(world, [species]);
  assert.strictEqual(preview.spawnable, 0);
  assert.strictEqual(preview.unplaced, 2);
  assert.strictEqual(preview.details[0].accessibility_blocked, true);
  const seeded = POP.seedInitialPopulations(world, [species]);
  assert.strictEqual(seeded.spawned, 0);
  assert.deepStrictEqual(seeded.accessibility_blocked, [species.species]);
});


test("Bestiary sapience and personality tendencies initialize individual identity and variation", () => {
  const sapientSpecies = Object.assign({}, species, {
    tags: ["Sentient"],
    personality_tendencies: { boldness: 90, sociability: 35, curiosity: 75, aggression: 20, independence: 60 }
  });
  const organism = SIM.createOrganism(sapientSpecies, { seed: 121, sequence: 3, personality_variation: 5 });
  assert.strictEqual(organism.identity.sapience, "sapient");
  assert(organism.identity.name);
  assert(organism.personality.boldness >= 85 && organism.personality.boldness <= 95);
  const feral = SIM.createOrganism(species, { seed: 122, sequence: 4, name: "Not before taming" });
  assert.strictEqual(feral.identity.name, null);
});

test("population summaries distinguish removed individuals from natural deaths", () => {
  const world = SIM.createWorld();
  SIM.addSpeciesToWorld(world, species);
  const removed = SIM.spawnOrganism(world, species);
  const dead = SIM.spawnOrganism(world, species);
  dead.lifecycle.state = "dead";
  const removedIds = SIM.removeExistingOrganisms(world, species.species);
  const summary = POP.populationSummary(world);
  assert.deepStrictEqual(removedIds, [removed.individual_id]);
  assert.strictEqual(summary.removed, 1);
  assert.strictEqual(summary.dead, 1);
  assert.strictEqual(summary.by_species[species.species].removed, 1);
});

if (!process.exitCode) console.log("Simulation core and population tests passed.");
