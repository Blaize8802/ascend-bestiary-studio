"use strict";
const assert = require("assert");
const SIM = require("../js/simulation/core.js");
const NAV = require("../js/simulation/navigation.js");
const PERCEPTION = require("../js/simulation/perception.js");
const RUNTIME = require("../js/simulation/runtime.js");

const SKILLS = [
  {
    skill_id: "shadow_stalker", name: "Shadow Stalker", tags: ["Survival", "Passive"],
    effect: "Dampens footsteps and aura, making ambushes nearly undetectable."
  },
  {
    skill_id: "keen_senses", name: "Keen Senses", tags: ["Perception", "Passive"],
    effect: "Improves awareness and detection of hidden creatures."
  }
];

function makeWorld(options = {}) {
  const world = SIM.createWorld({
    seed: "perception-test", world_id: "perception-test-world",
    width: 12, height: 12
  });
  const species = Object.assign({
    species: "Perception Test Beast",
    tier: 1,
    sapience: "sapient",
    base_stats: { STR: 5, DEX: 5, AGI: 5, END: 5, PER: 5, MaxHealth: 30, MaxStamina: 30 },
    sensory_profile: { vision: { range: 10, field_of_view_degrees: 180, low_light_sensitivity: 0 } }
  }, options.species || {});
  SIM.addSpeciesToWorld(world, species, {
    max_population: 10,
    sensory_profile: options.roster_sensory_profile || {},
    camouflage_profile: options.roster_camouflage_profile || {}
  });
  const observer = SIM.spawnOrganism(world, species, {
    individual_id: "observer",
    name: "Observer",
    position: { x: 1.5, y: 2.5, z: 0 },
    sensory_profile: options.observer_sensory_profile || {}
  });
  const target = SIM.spawnOrganism(world, species, {
    individual_id: "target",
    name: "Target",
    position: { x: 5.5, y: 2.5, z: 0 },
    sensory_profile: options.target_sensory_profile || {},
    camouflage_profile: options.target_camouflage_profile || {},
    ...options.target_options
  });
  world.map.tiles = [];
  for (let y = 0; y < world.map.height; y++) for (let x = 0; x < world.map.width; x++) {
    world.map.tiles.push({
      x, y, elevation: 0, biome: "plain", terrain: "soil",
      moisture: 0.5, fertility: 0.5, water: false, resource_nodes: []
    });
  }
  world.settings.paused = false;
  world.calendar.time_of_day = "afternoon";
  return { world, observer, target, species };
}
function tile(world, x, y) {
  return world.map.tiles.find(item => item.x === x && item.y === y);
}
function test(name, fn) {
  try { fn(); console.log("ok:", name); }
  catch (error) { console.error("FAIL:", name, error.stack || error); process.exitCode = 1; }
}

test("species sensory settings, world overrides, and individual overrides merge without template mutation", () => {
  const { world, observer, species } = makeWorld({
    species: { sensory_profile: { vision: { range: 9, field_of_view_degrees: 100, low_light_sensitivity: 0.2 }, smell: { range: 7 } } },
    roster_sensory_profile: { vision: { field_of_view_degrees: 140 }, hearing: { range: 12 } },
    observer_sensory_profile: { vision: { range: 15 } }
  });
  const profile = PERCEPTION.normalizeSensoryProfile(observer);
  assert.strictEqual(profile.vision.range, 15);
  assert.strictEqual(profile.vision.field_of_view_degrees, 140);
  assert.strictEqual(profile.vision.low_light_sensitivity, 0.2);
  assert.strictEqual(profile.smell.range, 7);
  assert.strictEqual(profile.hearing.range, 12);
  assert.strictEqual(species.sensory_profile.vision.field_of_view_degrees, 100);
  assert.strictEqual(world.species_roster[0].sensory_profile.vision.field_of_view_degrees, 140);
});

test("field of view respects the individual's facing direction", () => {
  const { world, observer, target } = makeWorld({
    observer_sensory_profile: { vision: { field_of_view_degrees: 90, range: 10 } }
  });
  target.position = { x: 1.5, y: 5.5, z: 0 };
  assert.strictEqual(PERCEPTION.detectBySight(world, observer, target).reason, "outside_field_of_view");
  target.position = { x: 5.5, y: 2.5, z: 0 };
  assert.strictEqual(PERCEPTION.detectBySight(world, observer, target).detected, true);
  observer.facing = { x: 0, y: 1 };
  assert.strictEqual(PERCEPTION.detectBySight(world, observer, target).reason, "outside_field_of_view");
});

test("line of sight uses terrain and blocks fully opaque obstacles", () => {
  const { world, observer, target } = makeWorld();
  tile(world, 3, 2).obstacles = [{ kind: "stone_wall", blocks_sight: true, blocks_movement: true }];
  const result = PERCEPTION.traceLineOfSight(world, observer, target);
  assert.strictEqual(result.visible, false);
  assert.strictEqual(result.blocked_reason, "line_of_sight_blocked");
  assert(result.obstruction_tiles.some(item => item.reason === "opaque_obstacle"));
});

test("partial opacity reduces clarity without automatically hiding the target", () => {
  const { world, observer, target } = makeWorld();
  tile(world, 3, 2).sight_opacity = 0.4;
  const result = PERCEPTION.traceLineOfSight(world, observer, target);
  assert.strictEqual(result.visible, true);
  assert(result.clarity > 0 && result.clarity < 1);
  const detection = PERCEPTION.detectBySight(world, observer, target);
  assert.strictEqual(detection.detected, true);
  assert(detection.line_of_sight.clarity < 1);
});

test("elevated terrain can occlude a target beyond the observer's sight line", () => {
  const { world, observer, target } = makeWorld();
  tile(world, 3, 2).elevation = 6;
  const result = PERCEPTION.traceLineOfSight(world, observer, target);
  assert.strictEqual(result.visible, false);
});

test("darkness shortens ordinary vision while night vision preserves useful range", () => {
  const ordinary = makeWorld({
    observer_sensory_profile: { vision: { range: 10, low_light_sensitivity: 0 } }
  });
  ordinary.world.calendar.time_of_day = "night";
  assert.strictEqual(PERCEPTION.detectBySight(ordinary.world, ordinary.observer, ordinary.target).reason, "out_of_range");
  const nightSight = makeWorld({
    observer_sensory_profile: { vision: { range: 10, low_light_sensitivity: 0, special_senses: ["night_vision"] } }
  });
  nightSight.world.calendar.time_of_day = "night";
  assert.strictEqual(PERCEPTION.detectBySight(nightSight.world, nightSight.observer, nightSight.target).detected, true);
});

test("weather reduces sight range and species-specific resistance mitigates it", () => {
  const ordinary = makeWorld({ observer_sensory_profile: { vision: { range: 10 } } });
  ordinary.target.position = { x: 7.5, y: 2.5, z: 0 };
  ordinary.world.environment = { weather: { type: "fog", intensity: 1 }, light_level: 1 };
  assert.strictEqual(PERCEPTION.detectBySight(ordinary.world, ordinary.observer, ordinary.target).reason, "out_of_range");
  const resistant = makeWorld({
    observer_sensory_profile: { vision: { range: 10, weather_resistance: { fog: 0.95 } } }
  });
  resistant.target.position = { x: 7.5, y: 2.5, z: 0 };
  resistant.world.environment = { weather: { type: "fog", intensity: 1 }, light_level: 1 };
  assert.strictEqual(PERCEPTION.detectBySight(resistant.world, resistant.observer, resistant.target).detected, true);
});

test("camouflage, stealth stats, and stealth skills reduce visual detection", () => {
  const ordinary = makeWorld();
  const base = PERCEPTION.detectBySight(ordinary.world, ordinary.observer, ordinary.target, { skill_catalog: SKILLS });
  const concealed = makeWorld({
    target_camouflage_profile: { rating: 10, terrain_affinity: ["plain"], movement_signature: 0.2 },
    target_options: { base_stats: { STEALTH: 80, AGI: 10, DEX: 10, MaxHealth: 30 }, species_skills: [{ skill_id: "shadow_stalker", level: 2 }] }
  });
  concealed.target.stats.STEALTH = 80;
  concealed.target.skills = [{ skill_id: "shadow_stalker", level: 2 }];
  const hidden = PERCEPTION.detectBySight(concealed.world, concealed.observer, concealed.target, { skill_catalog: SKILLS, detection_threshold: 0.02 });
  assert(hidden.score < base.score);
  assert(hidden.factors.concealment.stealth_skill_bonus > 0);
  assert(hidden.factors.concealment.stealth_stat > 0);
});

test("perception stats and perception skills improve detection scores", () => {
  const ordinary = makeWorld();
  const baseline = PERCEPTION.detectBySight(ordinary.world, ordinary.observer, ordinary.target, { skill_catalog: SKILLS });
  const keen = makeWorld();
  keen.observer.stats.PER = 100;
  keen.observer.skills = [{ skill_id: "keen_senses", level: 2 }];
  const improved = PERCEPTION.detectBySight(keen.world, keen.observer, keen.target, { skill_catalog: SKILLS });
  assert(improved.score > baseline.score);
  assert(improved.factors.acuity > baseline.factors.acuity);
});

test("sightings store last-known position and repeated distinct-tick encounters identify individuals", () => {
  const { world, observer, target } = makeWorld({
    observer_sensory_profile: { recognition: { encounters_to_recognize: 2 } }
  });
  world.tick = 1;
  const first = PERCEPTION.observeOrganisms(world, observer.individual_id);
  assert.strictEqual(first.detections.length, 1);
  assert.deepStrictEqual(observer.knowledge.targets[0].last_known_position, target.position);
  assert.strictEqual(observer.knowledge.targets[0].recognition.recognized, false);
  PERCEPTION.observeOrganisms(world, observer.individual_id);
  assert.strictEqual(observer.knowledge.targets[0].recognition.encounters, 1);
  world.tick = 2;
  const second = PERCEPTION.observeOrganisms(world, observer.individual_id);
  assert.deepStrictEqual(second.recognized, ["target"]);
  assert.strictEqual(observer.knowledge.targets[0].recognition.recognized, true);
  assert.strictEqual(observer.knowledge.targets[0].recognition.known_name, "Target");
  assert(world.events.some(event => event.type === "organism_recognized"));
});

test("knowledge confidence decays over elapsed time while memories remain available", () => {
  const { world, observer } = makeWorld();
  PERCEPTION.observeOrganisms(world, observer.individual_id);
  const before = observer.knowledge.targets[0].confidence;
  const result = PERCEPTION.advanceKnowledge(world, { days: 1, memory_decay_per_day: 0.2 });
  assert.strictEqual(result.decayed_entries, 1);
  assert(observer.knowledge.targets[0].confidence < before);
  assert(observer.knowledge.targets.length === 1);
});

test("specialized sensory modes and normalized smell/hearing profiles remain configurable", () => {
  const { observer } = makeWorld({
    observer_sensory_profile: {
      vision: { special_senses: ["thermal_vision", "magical_sight", "echolocation", "vibration_sense"] },
      smell: { range: 18, sensitivity: 0.9, wind_tracking: true },
      hearing: { range: 16, sensitivity: 0.85, directional: true }
    }
  });
  const profile = PERCEPTION.normalizeSensoryProfile(observer);
  assert(profile.vision.special_senses.includes("thermal_vision"));
  assert(profile.vision.special_senses.includes("magical_sight"));
  assert.strictEqual(profile.smell.range, 18);
  assert.strictEqual(profile.smell.wind_tracking, true);
  assert.strictEqual(profile.hearing.range, 16);
  assert.strictEqual(profile.hearing.directional, true);
});

test("runtime advances perception and repeats the same world seed deterministically", () => {
  function simulate() {
    const { world, observer, target } = makeWorld();
    world.environment = { light_level: 1 };
    const result = RUNTIME.advanceWorld(world, { ticks: 2, ticks_per_day: 24, skill_catalog: SKILLS });
    return {
      result: result.perception,
      observer_knowledge: observer.knowledge,
      events: world.events,
      target_position: target.position
    };
  }
  assert.deepStrictEqual(simulate(), simulate());
  const output = simulate();
  assert(output.result.detections >= 2);
  assert.strictEqual(output.observer_knowledge.targets.length, 1);
});

if (!process.exitCode) console.log("Simulation perception tests passed.");
