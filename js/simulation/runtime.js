/* Deterministic needs, aging, and lifecycle updates; no timers or rendering dependencies. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./ecology.js"), require("./navigation.js"), require("./perception.js"), require("./behavior.js"), require("./environment.js"), require("./resources.js"), require("./operations.js"));
  else root.ASCEND_SIM_RUNTIME = factory(root.ASCEND_SIM_ECOLOGY, root.ASCEND_SIM_NAVIGATION, root.ASCEND_SIM_PERCEPTION, root.ASCEND_SIM_BEHAVIOR, root.ASCEND_SIM_ENVIRONMENT, root.ASCEND_SIM_RESOURCES, root.ASCEND_SIM_OPERATIONS);
})(typeof self !== "undefined" ? self : this, function (ECOLOGY, NAVIGATION, PERCEPTION, BEHAVIOR, ENVIRONMENT, RESOURCES, OPERATIONS) {
  "use strict";
  if (!ECOLOGY) throw new Error("ASCEND simulation ecology must load before the runtime.");
  if (!NAVIGATION) throw new Error("ASCEND simulation navigation must load before the runtime.");
  if (!PERCEPTION) throw new Error("ASCEND simulation perception must load before the runtime.");
  if (!BEHAVIOR) throw new Error("ASCEND simulation behavior must load before the runtime.");
  if (!ENVIRONMENT) throw new Error("ASCEND simulation environment must load before the runtime.");
  if (!RESOURCES) throw new Error("ASCEND simulation resources must load before the runtime.");
  if (!OPERATIONS) throw new Error("ASCEND simulation operations must load before the runtime.");

  const DEFAULT_RATES = Object.freeze({
    hunger_per_day: 18,
    thirst_per_day: 24,
    fatigue_per_day: 12,
    social_per_day: 5,
    starvation_damage_per_day: 2,
    dehydration_damage_per_day: 3
  });
  const NEED_KEYS = ["hunger", "thirst", "fatigue", "social"];

  function finite(value, fallback) {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }
  function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
  function ratesWith(overrides) {
    const rates = Object.assign({}, DEFAULT_RATES, overrides || {});
    Object.keys(DEFAULT_RATES).forEach(key => {
      rates[key] = finite(rates[key], DEFAULT_RATES[key]);
      if (rates[key] < 0) throw new RangeError(key + " cannot be negative.");
    });
    return rates;
  }
  function eventId(world, organism, tick, kind) {
    let hash = 2166136261;
    const source = [world.world_id, organism.individual_id, tick, kind].join("|");
    for (let i = 0; i < source.length; i++) { hash ^= source.charCodeAt(i); hash = Math.imul(hash, 16777619); }
    return "sim-" + (hash >>> 0).toString(36);
  }
  function applyNeeds(organism, days, rates) {
    organism.needs = organism.needs || {};
    NEED_KEYS.forEach(key => {
      const current = finite(organism.needs[key], 0);
      organism.needs[key] = Number(clamp(current + rates[key + "_per_day"] * days, 0, 100).toFixed(4));
    });
    const health = organism.resources && organism.resources.health;
    if (!health) return 0;
    const damage = (organism.needs.hunger >= 100 ? rates.starvation_damage_per_day : 0) * days
      + (organism.needs.thirst >= 100 ? rates.dehydration_damage_per_day : 0) * days;
    if (damage > 0) health.current = Number(clamp(finite(health.current, 0) - damage, 0, health.max).toFixed(4));
    return damage;
  }
  function advanceWorld(world, options = {}) {
    if (!world || !Array.isArray(world.organisms) || !Array.isArray(world.events)) {
      throw new TypeError("A valid simulation world is required.");
    }
    if (world.settings && world.settings.paused && options.force !== true) {
      return { advanced: 0, skipped: true, tick: world.tick, aged: 0, deaths: [] };
    }
    const ticks = Math.floor(finite(options.ticks, 1));
    if (ticks < 1 || ticks > 10000) throw new RangeError("ticks must be between 1 and 10000.");
    const ticksPerDay = Math.floor(finite(options.ticks_per_day, 24));
    if (ticksPerDay < 1 || ticksPerDay > 1440) throw new RangeError("ticks_per_day must be between 1 and 1440.");
    const rates = ratesWith(options.rates);
    const daysPerTick = 1 / ticksPerDay;
    const deaths = [];
    const resourceRegeneration = { regenerated: 0, by_type: {}, updated_nodes: 0 };
    const worldResources = { plants_grown: 0, plants_damaged: 0, aquatic_growth: 0, seeded_plants: 0 };
    const movement = { moved_organisms: 0, arrived: 0, blocked: 0, distance: 0, stamina_spent: 0 };
    let perception = {
      observers: 0, detections: 0, recognized: 0, decayed_entries: 0,
      by_modality: { sight: 0, smell: 0, hearing: 0, thermal: 0, magical: 0, echolocation: 0, vibration: 0 },
      scent_trails: 0, scent_emitted: 0, sounds_emitted: 0
    };
    const behavior = { decisions: 0, urgent_decisions: 0, actions_started: 0, actions_completed: 0, actions_failed: 0, travelling: 0, waiting: 0 };
    const environmental = { exposed_organisms: 0, damage: 0, injuries_sustained: 0, injuries_recovered: 0, adaptation_gained: 0, habitat_stress: 0 };
    const operations = { claimed: 0, progressed: 0, completed: 0, blocked: 0, failed: 0, traps_checked: 0, traps_triggered: 0, flight_moved: 0, flight_arrived: 0, flight_exhausted: 0 };
    let aged = 0;

    for (let step = 0; step < ticks; step++) {
      world.tick = Math.max(0, Math.floor(finite(world.tick, 0))) + 1;
      const ecologyStep = ECOLOGY.advanceResourceEcology(world, { days: daysPerTick });
      resourceRegeneration.regenerated = Number((resourceRegeneration.regenerated + ecologyStep.regenerated).toFixed(4));
      resourceRegeneration.updated_nodes += ecologyStep.updated_nodes;
      Object.entries(ecologyStep.by_type).forEach(([type, amount]) => {
        resourceRegeneration.by_type[type] = Number(((resourceRegeneration.by_type[type] || 0) + amount).toFixed(4));
      });
      const contentStep = RESOURCES.advanceWorldResources(world, { days: daysPerTick });
      Object.keys(worldResources).forEach(key => { worldResources[key] += finite(contentStep[key], 0); });
      world.organisms.forEach(organism => {
        if (!organism || !organism.lifecycle || organism.lifecycle.state !== "alive") return;
        const exactAge = finite(organism.lifecycle.age_days, 0) + finite(organism.lifecycle.age_remainder_days, 0) + daysPerTick;
        organism.lifecycle.age_days = Number(exactAge.toFixed(6));
        organism.lifecycle.age_remainder_days = Number((exactAge - organism.lifecycle.age_days).toFixed(12));
        aged++;
        applyNeeds(organism, daysPerTick, rates);
        const health = organism.resources && organism.resources.health;
        if (health && health.current <= 0) {
          organism.lifecycle.state = "dead";
          organism.lifecycle.death = { tick: world.tick, cause: organism.needs.thirst >= 100 ? "dehydration" : "starvation" };
          const event = {
            event_id: eventId(world, organism, world.tick, "death"),
            type: "organism_death",
            tick: world.tick,
            organism_id: organism.individual_id,
            species_key: organism.species_key,
            cause: organism.lifecycle.death.cause
          };
          world.events.push(event);
          deaths.push(event);
        }
      });
      const movementStep = NAVIGATION.advanceWorldMovement(world, { elapsed_hours: 24 / ticksPerDay, stamina_per_tile: options.stamina_per_tile });
      movement.moved_organisms += movementStep.moved_organisms;
      movement.arrived += movementStep.arrived;
      movement.blocked += movementStep.blocked;
      movement.distance = Number((movement.distance + movementStep.distance).toFixed(6));
      movement.stamina_spent = Number((movement.stamina_spent + movementStep.stamina_spent).toFixed(4));
      const environmentStep = ENVIRONMENT.advanceWorldEnvironment(world, { days: daysPerTick });
      Object.keys(environmental).forEach(key => {
        environmental[key] = key === "damage" || key === "adaptation_gained" || key === "habitat_stress"
          ? Number((environmental[key] + finite(environmentStep[key], 0)).toFixed(4))
          : environmental[key] + finite(environmentStep[key], 0);
      });
      world.organisms.forEach(organism => {
        if (!organism || !organism.lifecycle || organism.lifecycle.state !== "alive") return;
        const health = organism.resources && organism.resources.health;
        if (!health || finite(health.current, 1) > 0) return;
        organism.lifecycle.state = "dead";
        organism.lifecycle.death = { tick: world.tick, cause: "environmental_hazard" };
        const event = {
          event_id: eventId(world, organism, world.tick, "environmental_death"),
          type: "organism_death", tick: world.tick, organism_id: organism.individual_id,
          species_key: organism.species_key, cause: "environmental_hazard"
        };
        world.events.push(event);
        deaths.push(event);
      });
      if (world.calendar) {
        world.calendar.day = Math.floor((world.tick - 1) / ticksPerDay) + 1;
        // Tick 1 starts at the world's declared morning, then advances through the day.
        const hour = (6 + Math.floor(((world.tick - 1) % ticksPerDay) * 24 / ticksPerDay)) % 24;
        world.calendar.time_of_day = hour < 6 ? "night" : hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
      }
      const perceptionStep = PERCEPTION.advanceWorldPerception(world, { days: daysPerTick, skill_catalog: options.skill_catalog, environment: options.environment });
      perception = {
        observers: perception.observers + perceptionStep.observers,
        detections: perception.detections + perceptionStep.detections,
        recognized: perception.recognized + perceptionStep.recognized,
        decayed_entries: perception.decayed_entries + perceptionStep.decayed_entries,
        by_modality: Object.fromEntries(Object.keys(perception.by_modality).map(channel => [
          channel, perception.by_modality[channel] + (perceptionStep.by_modality && perceptionStep.by_modality[channel] || 0)
        ])),
        scent_trails: perceptionStep.scent_trails,
        scent_emitted: perception.scent_emitted + perceptionStep.scent_emitted,
        sounds_emitted: perception.sounds_emitted + perceptionStep.sounds_emitted
      };
      // Run autonomy after movement and perception so decisions use updated positions and sensory memory.
      const behaviorStep = BEHAVIOR.advanceWorldBehavior(world, {
        ticks_per_day: ticksPerDay, elapsed_hours: 24 / ticksPerDay,
        skill_catalog: options.skill_catalog, environment: options.environment
      });
      Object.keys(behavior).forEach(key => { behavior[key] += finite(behaviorStep[key], 0); });
      const operationsStep = OPERATIONS.advanceOperations(world);
      Object.keys(operationsStep.work_orders).forEach(key => { operations[key] += finite(operationsStep.work_orders[key], 0); });
      operations.traps_checked += finite(operationsStep.trap_checks, 0);
      operations.traps_triggered += finite(operationsStep.traps_triggered, 0);
      operations.flight_moved += finite(operationsStep.flight.moved, 0);
      operations.flight_arrived += finite(operationsStep.flight.arrived, 0);
      operations.flight_exhausted += finite(operationsStep.flight.exhausted, 0);
    }
    return { advanced: ticks, skipped: false, tick: world.tick, aged, deaths, resource_regeneration: resourceRegeneration, world_resources: worldResources, movement, perception, behavior, environmental, operations };
  }

  return Object.freeze({ DEFAULT_RATES: Object.assign({}, DEFAULT_RATES), advanceWorld });
});
