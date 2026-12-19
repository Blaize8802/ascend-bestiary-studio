/* Deterministic needs, aging, and lifecycle updates; no timers or rendering dependencies. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.ASCEND_SIM_RUNTIME = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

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
    let aged = 0;

    for (let step = 0; step < ticks; step++) {
      world.tick = Math.max(0, Math.floor(finite(world.tick, 0))) + 1;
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
      if (world.calendar) {
        world.calendar.day = Math.floor((world.tick - 1) / ticksPerDay) + 1;
        const hour = Math.floor(((world.tick - 1) % ticksPerDay) * 24 / ticksPerDay);
        world.calendar.time_of_day = hour < 6 ? "night" : hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
      }
    }
    return { advanced: ticks, skipped: false, tick: world.tick, aged, deaths };
  }

  return Object.freeze({ DEFAULT_RATES: Object.assign({}, DEFAULT_RATES), advanceWorld });
});
