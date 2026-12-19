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
  function tileAccessible(species, tile) {
    const raw = species && (species.movement_capabilities || species.terrain_capabilities || species.mobility);
    const explicit = Array.isArray(raw) ? raw.length > 0 : Boolean(raw && typeof raw === "object");
    const declared = Array.isArray(raw) ? raw.map(value => String(value).toLowerCase()) :
      explicit ? Object.keys(raw).filter(key => raw[key] === true).map(key => key.toLowerCase()) : [];
    const tags = (species && Array.isArray(species.tags) ? species.tags : []).map(value => String(value).toLowerCase());
    const habitat = String(species && species.habitat || "").toLowerCase();
    const text = tags.join(" ") + " " + habitat;
    const has = aliases => declared.some(value => aliases.includes(value)) || (!explicit && aliases.some(value => text.includes(value)));
    const flying = has(["flight", "flying", "fly", "can_fly", "aerial"]);
    const swimming = has(["swimming", "swim", "can_swim", "aquatic", "amphibious", "waterborne", "water", "marine"]);
    const climbing = has(["climbing", "climb", "can_climb", "mountaineering"]);
    const waterTile = tile.water === true || String(tile.terrain || "").toLowerCase() === "water" || String(tile.biome || "").toLowerCase() === "lake";
    if (waterTile && !flying && !swimming) return false;
    if (explicit && Number(tile.elevation) >= 7 && !flying && !climbing) return false;
    const access = species && (species.terrain_access || species.allowed_terrain || species.allowed_biomes);
    if (Array.isArray(access) && access.length) {
      const allowed = access.map(value => String(value).toLowerCase());
      if (!allowed.includes(String(tile.terrain || "").toLowerCase()) &&
          !allowed.includes(String(tile.biome || "").toLowerCase())) return false;
    }
    return true;
  }
  function candidatesFor(world, roster, species) {
    const tiles = Array.isArray(world.map.tiles) ? world.map.tiles : [];
    if (!tiles.length) throw new Error("Generate world terrain before seeding initial populations.");
    const preferredSource = Array.isArray(roster.preferred_biomes) && roster.preferred_biomes.length ? roster.preferred_biomes : (roster.habitat_overrides || []);
    const preferred = (roster.placement_mode === "anywhere" ? [] : preferredSource.map(v => String(v).toLowerCase()));
    const tolerated = (roster.placement_mode === "anywhere" ? [] : (roster.tolerated_biomes || []).map(v => String(v).toLowerCase()));
    const matches = (tile, set) => set.includes(String(tile.biome).toLowerCase()) || set.includes(String(tile.terrain).toLowerCase());
    const accessibleTiles = tiles.filter(tile => tileAccessible(species, tile));
    const preferredTiles = preferred.length ? accessibleTiles.filter(tile => matches(tile, preferred)) : [];
    const toleratedTiles = tolerated.length ? accessibleTiles.filter(tile => matches(tile, tolerated) && !preferredTiles.includes(tile)) : [];
    const rank = tile => preferredTiles.includes(tile) ? 0 : toleratedTiles.includes(tile) ? 1 : 2;
    const ordered = accessibleTiles.slice().sort((a, b) => {
      const ar = rank(a), br = rank(b);
      if (ar !== br) return ar - br;
      const ah = hash([world.seed, roster.species_key, a.x, a.y].join("|"));
      const bh = hash([world.seed, roster.species_key, b.x, b.y].join("|"));
      return ah - bh || a.y - b.y || a.x - b.x;
    });
    const selected = (roster.placement_mode === "selected" ? roster.selected_spawn_tiles :
      roster.placement_mode === "painted" ? roster.spawn_regions : null) || [];
    let explicitTiles = [];
    if (Array.isArray(selected) && selected.length) {
      explicitTiles = selected.map(item => {
        const x = Number(item.x), y = Number(item.y);
        const tile = tiles.find(item => item.x === x && item.y === y);
        return tile && tileAccessible(species, tile) ? tile : null;
      }).filter(Boolean);
    }
    const pool = explicitTiles.length ? explicitTiles : ordered;
    const hasHabitatPreference = preferred.length > 0 || tolerated.length > 0;
    const mismatchCount = hasHabitatPreference ? pool.filter(tile => rank(tile) === 2).length : 0;
    return {
      tiles: pool,
      preferred_count: preferredTiles.length,
      tolerated_count: toleratedTiles.length,
      used_explicit_placement: explicitTiles.length > 0,
      explicit_fallback: selected.length > 0 && explicitTiles.length === 0,
      accessibility_blocked: accessibleTiles.length === 0,
      accessible_tile_count: accessibleTiles.length,
      fallback: preferred.length > 0 && preferredTiles.length === 0,
      mismatchCount
    };
  }
  function requestedPopulation(world, roster) {
    const mode = roster.initial_population_mode || "fixed";
    const min = Math.max(0, Number(roster.initial_population_min == null ? roster.initial_population : roster.initial_population_min) || 0);
    const max = Math.max(min, Number(roster.initial_population_max == null ? roster.initial_population : roster.initial_population_max) || 0);
    const target = Math.max(0, Number(roster.initial_population) || 0);
    const seed = hash([world.seed, roster.species_key, "initial-population-count"].join("|"));
    if (mode === "range") return min + (seed % (Math.floor(max) - Math.floor(min) + 1));
    if (mode === "target_variation") {
      const spread = Math.max(1, Math.round(target * 0.1));
      const low = Math.max(0, target - spread), high = target + spread;
      return low + (seed % (high - low + 1));
    }
    return Math.floor(target);
  }
  function placementPlan(roster, tiles, start, count) {
    if (!tiles.length || count <= 0) return [];
    const pattern = roster.spawn_pattern || "scattered";
    if (pattern === "scattered") return Array.from({ length: count }, (_, index) => tiles[(start + index) % tiles.length]);
    const groupSize = pattern === "nests" ? Math.max(2, Number(roster.spawn_group_size) || 4) :
      pattern === "colonies" ? Math.max(5, Number(roster.spawn_group_size) || 8) :
      pattern === "settlements" ? Math.max(8, Number(roster.spawn_group_size) || 12) :
      Math.max(2, Number(roster.spawn_group_size) || 4);
    const remaining = tiles.slice();
    const ordered = [];
    let centerIndex = start % remaining.length;
    while (remaining.length && ordered.length < count) {
      const center = remaining.splice(centerIndex, 1)[0];
      const group = [center];
      while (remaining.length && group.length < groupSize) {
        let nearest = 0, nearestDistance = Infinity;
        remaining.forEach((tile, index) => {
          const distance = Math.abs(tile.x - center.x) + Math.abs(tile.y - center.y);
          if (distance < nearestDistance) { nearest = index; nearestDistance = distance; }
        });
        group.push(remaining.splice(nearest, 1)[0]);
      }
      ordered.push(...group);
      if (remaining.length) {
        let farthest = 0, farthestDistance = -1;
        remaining.forEach((tile, index) => {
          const distance = Math.abs(tile.x - center.x) + Math.abs(tile.y - center.y);
          if (distance > farthestDistance) { farthest = index; farthestDistance = distance; }
        });
        centerIndex = farthest;
      }
    }
    return Array.from({ length: count }, (_, index) => ordered[index % ordered.length]);
  }
  function seedInitialPopulations(world, speciesCatalog, options = {}) {
    if (!world || !Array.isArray(world.species_roster) || !Array.isArray(world.organisms)) {
      throw new TypeError("A valid simulation world is required.");
    }
    const catalog = catalogMap(speciesCatalog);
    const report = {
      spawned: 0, requested: 0, unplaced: 0, skipped: 0,
      missing_species: [], fallback_species: [], mismatched_species: [], accessibility_blocked: [],
      by_species: {}, details: []
    };
    world.species_roster.forEach(roster => {
      if (!roster.enabled || roster.initial_population_seeded) { report.skipped++; return; }
      const species = catalog.get(roster.species_key);
      if (!species) { report.missing_species.push(roster.species_key); return; }
      const requested = Math.max(0, Math.min(roster.max_population, requestedPopulation(world, roster)));
      report.requested += requested;
      if (requested === 0) {
        roster.initial_population_seeded = true;
        report.by_species[roster.species_key] = 0;
        report.details.push({ species_key: roster.species_key, requested: 0, spawned: 0, unplaced: 0 });
        return;
      }
      const candidates = candidatesFor(world, roster, species);
      if (candidates.fallback) report.fallback_species.push(roster.species_key);
      if (candidates.mismatchCount > 0) report.mismatched_species.push(roster.species_key);
      if (!candidates.tiles.length) {
        roster.initial_population_seeded = true;
        report.accessibility_blocked.push(roster.species_key);
        report.unplaced += requested;
        report.by_species[roster.species_key] = 0;
        report.details.push({ species_key: roster.species_key, requested, spawned: 0, unplaced: requested, accessibility_blocked: true });
        return;
      }
      const limits = world.settings && world.settings.population_limits || {};
      const living = world.organisms.filter(item => item.lifecycle && item.lifecycle.state === "alive");
      const speciesLiving = living.filter(item => item.species_key === roster.species_key).length;
      const worldCapacity = limits.cap_mode === "soft" ? requested : Math.max(0, Number(limits.world_max_population == null ? 10000 : limits.world_max_population) - living.length);
      const softSpeciesCap = limits.cap_mode === "soft" || (roster.population_caps && roster.population_caps.enforcement === "soft");
      const speciesCapacity = limits.species_caps_enabled === false || softSpeciesCap ? requested : Math.max(0, Number(roster.max_population) - speciesLiving);
      const spawnCount = Math.min(requested, worldCapacity, speciesCapacity);
      const primaryCount = candidates.used_explicit_placement ? candidates.tiles.length :
        candidates.preferred_count > 0 ? candidates.preferred_count :
        candidates.tolerated_count > 0 ? candidates.preferred_count + candidates.tolerated_count : candidates.tiles.length;
      const offset = hash([world.seed, roster.species_key, "population-start"].join("|")) % Math.max(1, primaryCount);
      const spawnTiles = candidates.tiles.slice(offset, primaryCount).concat(candidates.tiles.slice(0, offset), candidates.tiles.slice(primaryCount));
      const placed = [];
      const spawnPlan = placementPlan(roster, spawnTiles, 0, spawnCount);
      let mismatched = 0;
      for (let i = 0; i < spawnCount; i++) {
        const tile = spawnPlan[i];
        const preferredForCheck = Array.isArray(roster.preferred_biomes) && roster.preferred_biomes.length ? roster.preferred_biomes : (roster.habitat_overrides || []);
        if (candidates.preferred_count + candidates.tolerated_count > 0 &&
            !(preferredForCheck.some(v =>
              String(v).toLowerCase() === String(tile.biome).toLowerCase() || String(v).toLowerCase() === String(tile.terrain).toLowerCase()) ||
              (roster.tolerated_biomes || []).some(v =>
                String(v).toLowerCase() === String(tile.biome).toLowerCase() || String(v).toLowerCase() === String(tile.terrain).toLowerCase()))) mismatched++;
        const organism = SIM.spawnOrganism(world, species, {
          stat_variation: roster.stat_variation,
          personality_variation: roster.personality_variation,
          sapience: roster.sapience,
          auto_name_sapient: roster.auto_name_sapient,
          name_pool: roster.name_pool,
          inherited_traits: roster.inherited_traits,
          seed: [world.seed, roster.species_key, "initial", i].join("|"),
          position: { x: tile.x + 0.5, y: tile.y + 0.5, z: tile.elevation },
          region_id: tile.region_id
        });
        if (roster.spawn_pattern && roster.spawn_pattern !== "scattered") {
          organism.social_group_id = roster.species_key.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-group-" + Math.floor(i / Math.max(2, Number(roster.spawn_group_size) || 4) + 1);
        }
        placed.push(organism.individual_id);
      }
      roster.initial_population_seeded = true;
      report.spawned += placed.length;
      report.by_species[roster.species_key] = placed.length;
      report.unplaced += Math.max(0, requested - placed.length);
      report.details.push({
        species_key: roster.species_key, requested, spawned: placed.length,
        unplaced: Math.max(0, requested - placed.length), mismatched
      });
      if (Array.isArray(world.events)) world.events.push({
        event_id: "population-seed-" + hash([world.world_id, roster.species_key, world.tick].join("|")).toString(36),
        type: "initial_population_seeded", tick: Math.max(0, Number(world.tick) || 0),
        species_key: roster.species_key, organism_ids: placed,
        requested_population: requested, mismatched_habitat_placements: mismatched,
        explicit_placement_fallback: candidates.explicit_fallback,
        spawn_pattern: roster.spawn_pattern || "scattered"
      });
    });
    if (report.missing_species.length && options.strict) {
      throw new Error("Species missing from the live Bestiary catalogue: " + report.missing_species.join(", "));
    }
    return report;
  }
  function previewInitialPopulations(world, speciesCatalog) {
    if (!world || !Array.isArray(world.species_roster)) throw new TypeError("A valid simulation world is required.");
    const catalog = catalogMap(speciesCatalog);
    const limits = world.settings && world.settings.population_limits || {};
    const living = (world.organisms || []).filter(item => item.lifecycle && item.lifecycle.state === "alive");
    const softWorldCap = limits.cap_mode === "soft";
    let worldRemaining = softWorldCap ? Number.MAX_SAFE_INTEGER : Math.max(0, Number(limits.world_max_population == null ? 10000 : limits.world_max_population) - living.length);
    const details = [];
    world.species_roster.forEach(roster => {
      if (!roster.enabled || roster.initial_population_seeded) return;
      const species = catalog.get(roster.species_key);
      const requested = Math.max(0, Math.min(roster.max_population, requestedPopulation(world, roster)));
      if (!species) {
        details.push({ species_key: roster.species_key, requested, spawnable: 0, unplaced: requested, missing: true });
        return;
      }
      const available = candidatesFor(world, roster, species);
      const current = living.filter(item => item.species_key === roster.species_key).length;
      const softSpeciesCap = limits.cap_mode === "soft" || (roster.population_caps && roster.population_caps.enforcement === "soft");
      const speciesRemaining = limits.species_caps_enabled === false || softSpeciesCap ? requested : Math.max(0, Number(roster.max_population) - current);
      const spawnable = available.tiles.length ? Math.min(requested, speciesRemaining, worldRemaining) : 0;
      worldRemaining -= spawnable;
      details.push({
        species_key: roster.species_key,
        requested,
        spawnable,
        unplaced: Math.max(0, requested - spawnable),
        habitat_tiles: available.tiles.length,
        accessible_tiles: available.accessible_tile_count,
        accessibility_blocked: available.accessibility_blocked,
        preferred_tiles: available.preferred_count,
        tolerated_tiles: available.tolerated_count,
        habitat_fallback: available.fallback,
        explicit_fallback: available.explicit_fallback,
        placement_mode: roster.placement_mode || "habitat_random",
        spawn_pattern: roster.spawn_pattern || "scattered"
      });
    });
    return {
      requested: details.reduce((sum, row) => sum + row.requested, 0),
      spawnable: details.reduce((sum, row) => sum + row.spawnable, 0),
      unplaced: details.reduce((sum, row) => sum + row.unplaced, 0),
      details
    };
  }
  function populationSummary(world) {
    const summary = { total: 0, living: 0, dead: 0, removed: 0, by_species: {} };
    (world && Array.isArray(world.organisms) ? world.organisms : []).forEach(organism => {
      summary.total++;
      const state = organism.lifecycle && organism.lifecycle.state || "unknown";
      const alive = state === "alive", removed = state === "removed";
      if (alive) summary.living++; else if (removed) summary.removed++; else summary.dead++;
      const row = summary.by_species[organism.species_key] || { living: 0, dead: 0, removed: 0, total: 0 };
      row.total++; if (alive) row.living++; else if (removed) row.removed++; else row.dead++;
      summary.by_species[organism.species_key] = row;
    });
    return summary;
  }
  return Object.freeze({ seedInitialPopulations, previewInitialPopulations, populationSummary });
});
