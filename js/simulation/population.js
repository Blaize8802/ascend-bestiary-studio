/* Deterministic initial population placement for the standalone world simulator. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./core.js"));
  else root.ASCEND_SIM_POPULATION = factory(root.ASCEND_SIMULATION);
})(typeof self !== "undefined" ? self : this, function (SIM) {
  "use strict";
  if (!SIM) throw new Error("ASCEND_SIMULATION must load before the population engine.");
  function hash(value) {
    let h = 2166136261; const s = String(value);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function catalogMap(catalog) {
    const map = new Map();
    (Array.isArray(catalog) ? catalog : []).forEach(species => {
      if (species && typeof species.species === "string" && species.species.trim()) map.set(species.species, species);
    });
    return map;
  }
  function candidatesFor(world, roster) {
    const tiles = Array.isArray(world.map.tiles) ? world.map.tiles : [];
    if (!tiles.length) throw new Error("Generate world terrain before seeding initial populations.");
    const overrides = Array.isArray(roster.habitat_overrides) ? roster.habitat_overrides.map(v => String(v).toLowerCase()) : [];
    const matches = overrides.length ? tiles.filter(tile =>
      overrides.includes(String(tile.biome).toLowerCase()) || overrides.includes(String(tile.terrain).toLowerCase())
    ) : tiles.slice();
    const usedFallback = overrides.length > 0 && matches.length === 0;
    const pool = usedFallback ? tiles.slice() : matches;
    pool.sort((a, b) => {
      const ah = hash([world.seed, roster.species_key, a.x, a.y].join("|"));
      const bh = hash([world.seed, roster.species_key, b.x, b.y].join("|"));
      return ah - bh || a.y - b.y || a.x - b.x;
    });
    return { tiles: pool, usedFallback };
  }
  function seedInitialPopulations(world, speciesCatalog, options = {}) {
    if (!world || !Array.isArray(world.species_roster) || !Array.isArray(world.organisms)) {
      throw new TypeError("A valid simulation world is required.");
    }
    const catalog = catalogMap(speciesCatalog);
    const report = { spawned: 0, skipped: 0, missing_species: [], fallback_species: [], by_species: {} };
    world.species_roster.forEach(roster => {
      if (!roster.enabled || roster.initial_population_seeded) { report.skipped++; return; }
      const species = catalog.get(roster.species_key);
      if (!species) { report.missing_species.push(roster.species_key); return; }
      const target = Math.max(0, Math.min(roster.max_population, Math.floor(Number(roster.initial_population) || 0)));
      if (target === 0) { roster.initial_population_seeded = true; report.by_species[roster.species_key] = 0; return; }
      const candidates = candidatesFor(world, roster);
      if (candidates.usedFallback) report.fallback_species.push(roster.species_key);
      const start = hash([world.seed, roster.species_key, "population-start"].join("|")) % candidates.tiles.length;
      const placed = [];
      for (let i = 0; i < target; i++) {
        const tile = candidates.tiles[(start + i) % candidates.tiles.length];
        const organism = SIM.spawnOrganism(world, species, {
          stat_variation: roster.stat_variation,
          seed: [world.seed, roster.species_key, "initial", i].join("|"),
          position: { x: tile.x + 0.5, y: tile.y + 0.5, z: tile.elevation }
        });
        placed.push(organism.individual_id);
      }
      roster.initial_population_seeded = true;
      report.spawned += placed.length;
      report.by_species[roster.species_key] = placed.length;
      if (Array.isArray(world.events)) world.events.push({
        event_id: "population-seed-" + hash([world.world_id, roster.species_key, world.tick].join("|")).toString(36),
        type: "initial_population_seeded", tick: Math.max(0, Number(world.tick) || 0),
        species_key: roster.species_key, organism_ids: placed
      });
    });
    if (report.missing_species.length && options.strict) {
      throw new Error("Species missing from the live Bestiary catalogue: " + report.missing_species.join(", "));
    }
    return report;
  }
  function populationSummary(world) {
    const summary = { total: 0, living: 0, dead: 0, by_species: {} };
    (world && Array.isArray(world.organisms) ? world.organisms : []).forEach(organism => {
      summary.total++;
      const alive = organism.lifecycle && organism.lifecycle.state === "alive";
      if (alive) summary.living++; else summary.dead++;
      const row = summary.by_species[organism.species_key] || { living: 0, dead: 0, total: 0 };
      row.total++; if (alive) row.living++; else row.dead++;
      summary.by_species[organism.species_key] = row;
    });
    return summary;
  }
  return Object.freeze({ seedInitialPopulations, populationSummary });
});
