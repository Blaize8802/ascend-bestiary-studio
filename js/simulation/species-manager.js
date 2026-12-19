/* Player-facing Phase 3 species roster, population setup, and individual inspector. */
(function () {
  "use strict";
  const SIM = window.ASCEND_SIMULATION;
  const POP = window.ASCEND_SIM_POPULATION;
  const EDITOR = window.ASCEND_SIM_EDITOR;
  const $ = id => document.getElementById(id);
  const state = { selectedCatalog: new Set(), wizardSelection: new Set(), activeSpeciesKey: null, selectedOrganismId: null, rosterView: "table" };
  const catalog = () => window.ASCEND_DATA && Array.isArray(window.ASCEND_DATA.creatures) ? window.ASCEND_DATA.creatures : [];
  const world = () => window.ASCEND_SIM_EDITOR && window.ASCEND_SIM_EDITOR.getWorld();
  const esc = value => String(value == null ? "" : value).replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[char]));
  const findSpecies = key => catalog().find(item => item.species === key);
  const findRoster = key => {
    const current = world();
    return current && current.species_roster.find(item => item.species_key === key);
  };
  const labelName = species => species && species.names && species.names.en || species && species.species || "Unknown species";
  const values = select => Array.from(select && select.selectedOptions || []).map(option => option.value);
  const splitLines = value => String(value || "").split(/[\n,;]+/).map(item => item.trim()).filter(Boolean);
  const setReport = html => { $("speciesReport").innerHTML = html; };
  function currentClimate() {
    const current = world(), tiles = current && current.map && current.map.tiles || [];
    if (!tiles.length) return null;
    const temps = tiles.map(tile => Number(tile.temperature_c)).filter(Number.isFinite);
    return temps.length ? { min: Math.min(...temps), max: Math.max(...temps), mean: temps.reduce((a, b) => a + b, 0) / temps.length } : null;
  }
  function bestiaryHabitatDefaults(species) {
    const habitat = String(species && species.habitat || "").toLowerCase();
    const defaults = [
      { keys: ["forest", "wood", "woodland", "grove", "tree"], biomes: ["temperate-forest", "cold-forest", "wet-forest", "cloud-forest"] },
      { keys: ["grassland", "grass", "meadow", "plain", "field", "savanna"], biomes: ["grassland", "highland-meadow"] },
      { keys: ["desert", "arid", "dune", "sand"], biomes: ["desert", "badlands", "oasis"] },
      { keys: ["swamp", "marsh", "wetland", "bog", "fen"], biomes: ["swamp", "marsh", "wet-forest", "charred-wetland"] },
      { keys: ["mountain", "highland", "alpine", "ridge", "cliff"], biomes: ["alpine", "highland-meadow", "volcanic-ridge"] },
      { keys: ["volcanic", "lava", "ash"], biomes: ["volcanic-ridge", "ashlands"] },
      { keys: ["aquatic", "water", "lake", "river", "ocean", "sea"], biomes: ["lake"] }
    ];
    return [...new Set(defaults.filter(entry => entry.keys.some(key => habitat.includes(key))).flatMap(entry => entry.biomes))];
  }
  function climateFit(species) {
    const climate = currentClimate(), range = species && species.climate;
    if (!climate || !range || !Number.isFinite(Number(range.temp_min_c)) || !Number.isFinite(Number(range.temp_max_c))) return 0.5;
    const overlap = Math.max(0, Math.min(climate.max, Number(range.temp_max_c)) - Math.max(climate.min, Number(range.temp_min_c)));
    const worldSpan = Math.max(1, climate.max - climate.min), speciesSpan = Math.max(1, Number(range.temp_max_c) - Number(range.temp_min_c));
    return Math.max(0, Math.min(1, overlap / Math.min(worldSpan, speciesSpan)));
  }
  function biomeFit(species) {
    const current = world(), tiles = current && current.map && current.map.tiles || [];
    if (!tiles.length) return 0.5;
    const habitat = String(species && species.habitat || "").toLowerCase();
    const aliases = [
      { keys: ["forest", "wood", "woodland", "grove", "tree"], match: /forest|grove|wood/ },
      { keys: ["grassland", "grass", "meadow", "plain", "field", "savanna"], match: /grassland|meadow|savanna/ },
      { keys: ["desert", "arid", "dune", "sand"], match: /desert|badlands|sand|oasis/ },
      { keys: ["swamp", "marsh", "wetland", "bog", "fen"], match: /swamp|marsh|wet|bog/ },
      { keys: ["mountain", "highland", "alpine", "ridge", "cliff"], match: /highland|alpine|ridge|rock/ },
      { keys: ["volcanic", "lava", "ash"], match: /volcanic|ash/ },
      { keys: ["aquatic", "water", "lake", "river", "ocean", "sea"], match: /lake|water|river|ocean|sea/ },
      { keys: ["cave", "underground", "subterranean"], match: /cave|underground/ }
    ];
    const relevant = aliases.filter(alias => alias.keys.some(key => habitat.includes(key)));
    if (!relevant.length) return 0.5;
    const tileBiomes = tiles.map(tile => String(tile.biome || "") + " " + String(tile.terrain || ""));
    const matched = relevant.filter(alias => tileBiomes.some(value => alias.match.test(value))).length;
    return matched / relevant.length;
  }
  function speciesWorldFit(species) {
    const climate = climateFit(species), biome = biomeFit(species);
    return Math.max(0, Math.min(1, climate * 0.45 + biome * 0.55));
  }
  function dimensions(species, selected) {
    return selected.map(key => {
      if (key === "classification") return "Classification: " + ((species.tags || []).join(", ") || "Unclassified");
      if (key === "role") return "Ecological role: " + [species.diet, species.behavior].filter(Boolean).join(" · ") || "Ecological role: Unknown";
      if (key === "biome") return "Habitat: " + (species.habitat || (species.climate && species.climate.zone) || "Unspecified");
      if (key === "tier") return "Tier " + (species.tier || "?");
      return "All species";
    });
  }
  function grouping(items, selected) {
    const buckets = new Map();
    items.forEach(item => {
      const path = dimensions(item, selected).join(" / ") || "All species";
      if (!buckets.has(path)) buckets.set(path, []);
      buckets.get(path).push(item);
    });
    return [...buckets.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }
  function renderCatalog() {
    const current = world();
    if (!current) return;
    const query = $("speciesSearch").value.trim().toLowerCase();
    const fitOnly = $("speciesFitFilter").checked;
    const groupBy = values($("catalogGroupBy"));
    let entries = catalog().filter(species => {
      const haystack = [species.species, species.diet, species.habitat, species.behavior, ...(species.tags || []), ...(species.region_ids || [])].join(" ").toLowerCase();
      return (!query || haystack.includes(query)) && (!fitOnly || speciesWorldFit(species) >= 0.35);
    });
    if (fitOnly) entries.sort((a, b) => speciesWorldFit(b) - speciesWorldFit(a) || labelName(a).localeCompare(labelName(b)));
    const rosterKeys = new Set(current.species_roster.map(entry => entry.species_key));
    const buckets = grouping(entries, groupBy);
    $("speciesCatalogList").innerHTML = buckets.map(([heading, rows]) =>
      '<section class="species-catalog-group"><h4>' + esc(heading) + '</h4>' + rows.map(species => {
        const key = species.species, exists = rosterKeys.has(key), fit = Math.round(speciesWorldFit(species) * 100);
        return '<label class="species-catalog-item' + (exists ? ' in-roster' : '') + '">' +
          '<input type="checkbox" data-catalog-species="' + esc(key) + '"' + (state.selectedCatalog.has(key) ? ' checked' : '') + (exists ? ' disabled' : '') + '>' +
          '<span><strong>' + esc(labelName(species)) + '</strong><small>Tier ' + esc(species.tier || "?") + ' · ' + esc(species.diet || "Diet unknown") + ' · ' + esc(species.habitat || "Habitat unspecified") + '</small></span>' +
          '<em>' + (exists ? 'Added' : (fit >= 35 ? fit + '% climate fit' : 'Available')) + '</em></label>';
      }).join("") + '</section>'
    ).join("") || '<p class="sim-empty">No Bestiary species match this search.</p>';
    $("catalogSelectionCount").textContent = state.selectedCatalog.size + " selected";
  }
  function populationFor(key, summary) {
    return summary.by_species[key] || { living: 0, dead: 0, total: 0 };
  }
  function rosterCard(entry, summary) {
    const species = findSpecies(entry.species_key) || { species: entry.species_key };
    const count = populationFor(entry.species_key, summary);
    const target = entry.initial_population_mode === "range" ? entry.initial_population_min + "–" + entry.initial_population_max :
      entry.initial_population_mode === "target_variation" ? "Target " + entry.initial_population + " ±10%" : String(entry.initial_population);
    return '<article class="species-roster-card">' +
      '<div class="species-roster-main"><strong>' + esc(labelName(species)) + '</strong><span>Tier ' + esc(species.tier || "?") + ' · ' + esc(species.diet || "Diet not set") + '</span><small>' + esc(species.habitat || "Bestiary habitat not specified") + '</small></div>' +
      '<div class="species-roster-stats"><span><b>' + count.living + '</b> living</span><span>Start: ' + esc(target) + '</span><span>Cap: ' + entry.max_population + '</span></div>' +
      '<div class="species-roster-actions"><button type="button" data-configure="' + esc(entry.species_key) + '">Configure</button><button type="button" data-toggle-species="' + esc(entry.species_key) + '">' + (entry.enabled ? 'Pause spawning' : 'Resume spawning') + '</button><button type="button" data-remove-existing="' + esc(entry.species_key) + '">Remove existing</button></div>' +
      '<small class="species-status">' + (entry.enabled ? 'Spawning enabled' : 'Spawning paused') + (entry.initial_population_seeded ? ' · Initial population created' : ' · Not seeded') + '</small></article>';
  }
  function renderRoster() {
    const current = world();
    if (!current) return;
    const summary = POP.populationSummary(current);
    const groupBy = values($("rosterGroupBy"));
    const entries = current.species_roster.slice();
    const speciesItems = entries.map(entry => findSpecies(entry.species_key) || { species: entry.species_key, tier: 0, tags: [], diet: "Unknown", habitat: "" });
    const byKey = new Map(entries.map(entry => [entry.species_key, entry]));
    const view = $("speciesRosterList");
    if (!entries.length) {
      view.innerHTML = '<p class="sim-empty">No species have been added to this world yet. Select species from the Bestiary catalogue to begin.</p>';
      return;
    }
    view.innerHTML = grouping(speciesItems, groupBy).map(([heading, group]) => {
      const rows = group.map(species => rosterCard(byKey.get(species.species), summary));
      return '<section class="species-roster-group"><h4>' + esc(heading) + '</h4>' +
        (state.rosterView === "table" ? '<div class="species-roster-table">' + rows.join("") + '</div>' : '<div class="species-roster-cards">' + rows.join("") + '</div>') +
        '</section>';
    }).join("");
    const limits = current.settings.population_limits || {};
    $("worldPopulationMax").value = limits.world_max_population || 10000;
    $("regionalPopulationMax").value = limits.regional_max_population || 500;
    $("regionalCapsEnabled").checked = limits.regional_caps_enabled === true;
    $("populationCapMode").value = limits.cap_mode || "hard";
    $("godModeOverride").value = limits.god_mode_override || "warn";
  }
  function configMarkup(entry, species) {
    const selected = (entry.preferred_biomes || []).join(", ");
    const tolerated = (entry.tolerated_biomes || []).join(", ");
    const pool = (entry.name_pool || []).join("\n");
    return '<label>Initial population mode<select id="cfgPopulationMode"><option value="fixed">Fixed number</option><option value="range">Random within a range</option><option value="target_variation">Target with variation</option></select></label>' +
      '<div class="sim-two"><label>Target / fixed count<input id="cfgInitialPopulation" type="number" min="0" value="' + entry.initial_population + '"></label><label>Maximum species population<input id="cfgMaxPopulation" type="number" min="1" max="10000" value="' + entry.max_population + '"></label></div>' +
      '<div class="sim-two"><label>Starting minimum<input id="cfgPopulationMin" type="number" min="0" value="' + entry.initial_population_min + '"></label><label>Starting maximum<input id="cfgPopulationMax" type="number" min="0" value="' + entry.initial_population_max + '"></label></div>' +
      '<div class="sim-two"><label>Stat variation · small by default<input id="cfgStatVariation" type="range" min="0" max="0.5" step="0.01" value="' + entry.stat_variation + '"><output id="cfgStatVariationValue">' + Math.round(entry.stat_variation * 100) + '%</output></label><label>Personality variation<input id="cfgPersonalityVariation" type="range" min="0" max="25" step="1" value="' + entry.personality_variation + '"><output id="cfgPersonalityVariationValue">' + entry.personality_variation + '</output></label></div>' +
      '<div class="sim-two"><label>Spawn pattern<select id="cfgSpawnPattern"><option value="scattered">Scattered</option><option value="groups">Groups / packs</option><option value="nests">Nests</option><option value="colonies">Colonies</option><option value="settlements">Settlements</option></select></label><label>Placement method<select id="cfgPlacementMode"><option value="habitat_random">Best habitat first</option><option value="selected">Selected map tile(s)</option><option value="painted">Painted spawn region</option><option value="anywhere">Anywhere</option></select></label></div>' +
      '<div class="sim-two"><label>Group size<input id="cfgGroupSize" type="number" min="1" max="100" value="' + entry.spawn_group_size + '"></label><label>Species cap enforcement<select id="cfgCapEnforcement"><option value="hard">Hard cap</option><option value="soft">Soft cap</option></select></label></div>' +
      '<div class="sim-two"><label>Sapience<select id="cfgSapience"><option value="feral">Feral / non-sapient</option><option value="sapient">Sapient</option></select></label><label>Reproduction / spawn policy<select id="cfgSpawnPolicy"><option value="hybrid">Hybrid</option><option value="manual">Manual only</option><option value="natural">Natural</option></select></label></div>' +
      '<label>Preferred biomes or terrain<input id="cfgPreferredBiomes" value="' + esc(selected) + '" placeholder="temperate-forest, grassland"></label>' +
      '<label>Tolerated biomes or terrain<input id="cfgToleratedBiomes" value="' + esc(tolerated) + '" placeholder="marsh, wet-forest"></label>' +
      '<label>Individual name pool <textarea id="cfgNamePool" rows="2" placeholder="Used for sapient names and feral creatures after taming">' + esc(pool) + '</textarea></label>' +
      '<p class="sim-help">Bestiary habitat: ' + esc(species.habitat || "Not specified") + '. World overrides take priority for spawn preference. This species can be placed outside preferred habitat, with survival consequences to be applied by later ecology systems. Automatic replenishment is off.</p>';
  }
  function openConfig(key) {
    const entry = findRoster(key);
    if (!entry) return;
    const species = findSpecies(key) || { species: key };
    state.activeSpeciesKey = key;
    $("speciesConfigTitle").textContent = labelName(species) + " · World settings";
    $("speciesConfigFields").innerHTML = configMarkup(entry, species);
    $("cfgPopulationMode").value = entry.initial_population_mode || "fixed";
    $("cfgSpawnPattern").value = entry.spawn_pattern || "scattered";
    $("cfgPlacementMode").value = entry.placement_mode || "habitat_random";
    $("cfgCapEnforcement").value = entry.population_caps && entry.population_caps.enforcement || "hard";
    $("cfgSapience").value = entry.sapience || "feral";
    $("cfgSpawnPolicy").value = entry.spawn_policy || "hybrid";
    $("speciesConfigPanel").hidden = false;
    $("cfgStatVariation").addEventListener("input", () => $("cfgStatVariationValue").textContent = Math.round(Number($("cfgStatVariation").value) * 100) + "%");
    $("cfgPersonalityVariation").addEventListener("input", () => $("cfgPersonalityVariationValue").textContent = $("cfgPersonalityVariation").value);
  }
  function saveConfig() {
    const key = state.activeSpeciesKey, entry = findRoster(key);
    if (!entry) return;
    const preferred = splitLines($("cfgPreferredBiomes").value);
    const tolerated = splitLines($("cfgToleratedBiomes").value);
    const patch = {
      initial_population_mode: $("cfgPopulationMode").value,
      initial_population: Number($("cfgInitialPopulation").value),
      initial_population_min: Number($("cfgPopulationMin").value),
      initial_population_max: Number($("cfgPopulationMax").value),
      max_population: Number($("cfgMaxPopulation").value),
      stat_variation: Number($("cfgStatVariation").value),
      personality_variation: Number($("cfgPersonalityVariation").value),
      spawn_pattern: $("cfgSpawnPattern").value,
      placement_mode: $("cfgPlacementMode").value,
      spawn_group_size: Number($("cfgGroupSize").value),
      cap_enforcement: $("cfgCapEnforcement").value,
      sapience: $("cfgSapience").value,
      spawn_policy: $("cfgSpawnPolicy").value,
      preferred_biomes: preferred,
      tolerated_biomes: tolerated,
      habitat_overrides: preferred,
      name_pool: splitLines($("cfgNamePool").value)
    };
    if (patch.initial_population_min > patch.initial_population_max) {
      setReport('<strong>Configuration not saved.</strong> Starting minimum cannot exceed starting maximum.');
      return;
    }
    SIM.updateSpeciesInWorld(world(), key, patch);
    EDITOR.markUnsaved("Species settings updated · unsaved world");
    $("speciesConfigPanel").hidden = true;
    renderAll();
    setReport('<strong>' + esc(key) + '</strong> world-specific settings saved. The Bestiary template was not changed.');
  }
  function saveWorldLimits() {
    const current = world();
    if (!current) return;
    current.settings.population_limits = Object.assign({}, current.settings.population_limits || {}, {
      world_max_population: Math.max(1, Math.min(10000, Number($("worldPopulationMax").value) || 10000)),
      regional_max_population: Math.max(1, Math.min(10000, Number($("regionalPopulationMax").value) || 500)),
      regional_caps_enabled: $("regionalCapsEnabled").checked,
      cap_mode: $("populationCapMode").value,
      god_mode_override: $("godModeOverride").value
    });
    EDITOR.markUnsaved("Population limits updated · unsaved world");
  }
  function addSelectedSpecies() {
    const current = world();
    if (!current) return;
    const added = [], errors = [];
    state.selectedCatalog.forEach(key => {
      const species = findSpecies(key);
      if (!species) return;
      try {
        const tags = (species.tags || []).map(tag => String(tag).toLowerCase());
        const sapience = species.sapience === "sapient" || species.sentience === "sapient" || tags.some(tag => tag === "sapient" || tag === "sentient") ? "sapient" : "feral";
        SIM.addSpeciesToWorld(current, species, {
          initial_population: 3, initial_population_min: 1, initial_population_max: 5,
          initial_population_mode: "target_variation", max_population: 100,
          stat_variation: 0.05, personality_variation: 10,
          preferred_biomes: bestiaryHabitatDefaults(species), tolerated_biomes: [], sapience,
          auto_name_sapient: true, spawn_pattern: "scattered", placement_mode: "habitat_random"
        });
        added.push(key);
      } catch (error) { errors.push(error.message); }
    });
    state.selectedCatalog.clear();
    EDITOR.markUnsaved("Species added to world roster · unsaved");
    renderAll();
    setReport('<strong>Added ' + added.length + ' species.</strong> Starting populations default to a seeded target with modest variation. ' + (errors.length ? esc(errors.join(" · ")) : "Configure habitat, naming, and placement before creating individuals."));
  }
  function previewPopulations() {
    const current = world();
    if (!current) return;
    try {
      const preview = POP.previewInitialPopulations(current, catalog());
      const details = preview.details.map(row => '<li><strong>' + esc(row.species_key) + ':</strong> ' + row.spawnable + ' / ' + row.requested + ' planned' +
        (row.habitat_fallback ? ' · no preferred habitat match' : '') +
        (row.accessibility_blocked ? ' · no terrain accessible to this species' : '') +
        (row.explicit_fallback ? ' · selected spawn tiles unavailable; using other accessible tiles' : '') +
        (row.unplaced ? ' · ' + row.unplaced + ' unplaced by limits or terrain constraints' : '') +
        (row.missing ? ' · missing from Bestiary catalogue' : '') + '</li>').join("");
      setReport('<strong>Spawn preview:</strong> ' + preview.spawnable + ' organisms can be created from ' + preview.requested + ' requested. ' + preview.unplaced + ' would remain unplaced.<ul>' + details + '</ul>');
    } catch (error) { setReport('<strong>Preview unavailable:</strong> ' + esc(error.message)); }
  }
  function seedPopulations() {
    const current = world();
    if (!current) return;
    try {
      const preview = POP.previewInitialPopulations(current, catalog());
      if (!preview.requested) {
        setReport("No unseeded starting populations are configured. Configure a starting population first.");
        return;
      }
      const result = POP.seedInitialPopulations(current, catalog());
      EDITOR.markUnsaved("Initial populations created · unsaved world");
      renderAll();
      setReport('<strong>Initial populations created:</strong> ' + result.spawned + ' of ' + result.requested + ' requested. ' + result.unplaced + ' were not placed because of population limits. ' +
        (result.fallback_species.length ? 'No preferred habitat tiles were found for: ' + esc(result.fallback_species.join(", ")) + '. ' : '') +
        (result.mismatched_species.length ? 'Some individuals were placed outside preferred habitat for: ' + esc(result.mismatched_species.join(", ")) + '. ' : '') +
        (result.accessibility_blocked.length ? 'No accessible terrain was found for: ' + esc(result.accessibility_blocked.join(", ")) + '. ' : '') +
        'Initial seeding is one-time; automatic replenishment is disabled.');
    } catch (error) { setReport('<strong>Population creation failed:</strong> ' + esc(error.message)); }
  }
  function renderOrganisms() {
    const current = world();
    if (!current) return;
    const organisms = current.organisms || [];
    $("organismCount").textContent = organisms.length + " individuals · " + organisms.filter(item => item.lifecycle.state === "alive").length + " alive";
    $("organismList").innerHTML = organisms.map(item => {
      const name = item.identity && item.identity.name;
      const status = item.lifecycle && item.lifecycle.state || "unknown";
      const title = name || ("Unnamed " + item.species_key);
      return '<button type="button" class="species-organism-row' + (state.selectedOrganismId === item.individual_id ? ' selected' : '') + '" data-organism-id="' + esc(item.individual_id) + '">' +
        '<strong>' + esc(title) + '</strong><span>' + esc(item.species_key) + ' · ' + esc(status) + '</span><small>' + esc(item.individual_id) + '</small></button>';
    }).join("") || '<p class="sim-empty">No individual organisms have been created yet.</p>';
    if (state.selectedOrganismId && !organisms.some(item => item.individual_id === state.selectedOrganismId)) state.selectedOrganismId = null;
  }
  function jsonBlock(value) { return '<pre>' + esc(JSON.stringify(value == null ? {} : value, null, 2)) + '</pre>'; }
  function inspectOrganism(id) {
    const current = world(), organism = current && current.organisms.find(item => item.individual_id === id);
    if (!organism) return;
    state.selectedOrganismId = id;
    const identity = organism.identity || {};
    $("organismInspector").innerHTML =
      '<div class="species-inspector-heading"><div><h4>' + esc(identity.name || ("Unnamed " + organism.species_key)) + '</h4><p>' + esc(organism.species_key) + ' · ' + esc(organism.individual_id) + '</p></div>' +
      (identity.sapience === "feral" && !identity.tamed ? '<button type="button" data-tame-organism="' + esc(id) + '">Tame &amp; name</button>' : '') + '</div>' +
      '<p><strong>Identity:</strong> ' + esc(identity.sapience || "feral") + ' · ' + esc(identity.tamed ? "Tamed" : "Untamed") + ' · ' + esc(organism.lifecycle.state) + '</p>' +
      '<details open><summary>Stats and defenses</summary>' + jsonBlock({ stats: organism.stats, defense_stats: organism.defense_stats }) + '</details>' +
      '<details><summary>Genetics and ancestry</summary>' + jsonBlock({ genetics: organism.genetics, generation: organism.generation, parent_ids: organism.parent_ids, species_revision: organism.species_revision }) + '</details>' +
      '<details><summary>Resources and skills</summary>' + jsonBlock({ resources: organism.resources, skills: organism.skills, proficiency_grants: organism.proficiency_grants }) + '</details>' +
      '<details><summary>Needs and personality</summary>' + jsonBlock({ needs: organism.needs, personality: organism.personality, position: organism.position }) + '</details>' +
      '<details><summary>Instincts and behavior</summary>' + jsonBlock(organism.intelligence) + '</details>' +
      '<details><summary>Lifecycle and history</summary>' + jsonBlock({ lifecycle: organism.lifecycle, history: organism.history }) + '</details>';
    renderOrganisms();
  }
  function handleTame(id) {
    const current = world();
    const name = window.prompt("Name this tamed creature (leave blank to use its species name pool):", "");
    if (name === null) return;
    try {
      SIM.tameOrganism(current, id, name);
      state.selectedOrganismId = id;
      EDITOR.markUnsaved("Organism tamed and named · unsaved");
      inspectOrganism(id);
    } catch (error) { setReport('<strong>Could not tame organism:</strong> ' + esc(error.message)); }
  }
  function configureWorldTabs() {
    const isSpecies = $("speciesManagerView").hidden === false;
    $("worldMapView").hidden = isSpecies;
    $("speciesManagerView").hidden = !isSpecies;
    $("viewMap").classList.toggle("active", !isSpecies);
    $("viewSpecies").classList.toggle("active", isSpecies);
  }
  function showSpecies() {
    $("worldMapView").hidden = true;
    $("speciesManagerView").hidden = false;
    $("viewMap").classList.remove("active");
    $("viewSpecies").classList.add("active");
    renderAll();
  }
  function showMap() {
    $("worldMapView").hidden = false;
    $("speciesManagerView").hidden = true;
    $("viewMap").classList.add("active");
    $("viewSpecies").classList.remove("active");
    if (EDITOR) EDITOR.render();
  }
  function markSpawnTile(tile) {
    const key = state.activeSpeciesKey, entry = findRoster(key);
    if (!entry || !tile) {
      setReport("Open a species configuration before painting spawn tiles.");
      return false;
    }
    entry.placement_mode = "painted";
    entry.spawn_regions = Array.isArray(entry.spawn_regions) ? entry.spawn_regions : [];
    if (!entry.spawn_regions.some(item => Number(item.x) === Number(tile.x) && Number(item.y) === Number(tile.y))) {
      entry.spawn_regions.push({ x: Number(tile.x), y: Number(tile.y) });
    }
    EDITOR.markUnsaved("Spawn region updated · unsaved world");
    setReport('<strong>Spawn region updated for ' + esc(key) + '.</strong> ' + entry.spawn_regions.length + ' tile(s) marked. Continue clicking tiles or return to the Species Manager.');
    return true;
  }
  function renderWizardList() {
    const query = $("wizardSpeciesSearch").value.trim().toLowerCase();
    const entries = catalog().filter(species => {
      const haystack = [species.species, species.diet, species.habitat, ...(species.tags || [])].join(" ").toLowerCase();
      return !query || haystack.includes(query);
    }).sort((a, b) => labelName(a).localeCompare(labelName(b)));
    $("wizardSpeciesList").innerHTML = entries.map(species =>
      '<label class="species-wizard-item"><input type="checkbox" data-wizard-species="' + esc(species.species) + '"' +
      (state.wizardSelection.has(species.species) ? " checked" : "") + '><span><strong>' + esc(labelName(species)) +
      '</strong><small>Tier ' + esc(species.tier || "?") + " · " + esc(species.habitat || "Habitat not specified") +
      '</small></span></label>'
    ).join("");
    $("wizardSpeciesCount").textContent = state.wizardSelection.size + " species selected";
  }
  function openWizard() {
    const current = world();
    state.wizardSelection = new Set(current ? current.species_roster.map(entry => entry.species_key) : []);
    $("wizardWorldName").value = current ? current.name + " — New" : $("worldName").value || "Untitled World";
    $("wizardWorldWidth").value = current ? current.map.width : $("worldWidth").value || 32;
    $("wizardWorldHeight").value = current ? current.map.height : $("worldHeight").value || 32;
    $("wizardWorldSeed").value = current ? String(current.seed) + "-new" : $("worldSeed").value || "ascend-forest";
    $("wizardWorldPreset").value = current ? current.generation.preset_id : $("presetSelect").value || "temperate-forest";
    $("wizardSpeciesSearch").value = "";
    renderWizardList();
    $("speciesSetupWizard").hidden = false;
  }
  function closeWizard() {
    if (!world()) {
      setReport("Create a world with the setup wizard before leaving the initial setup.");
      return;
    }
    $("speciesSetupWizard").hidden = true;
  }
  function createWorldFromWizard() {
    const current = world();
    if (current && !window.confirm("Create a new world? The currently loaded world will be replaced in memory. Save or export it first to keep it.")) return;
    const options = {
      name: $("wizardWorldName").value.trim() || "Untitled World",
      width: Number($("wizardWorldWidth").value) || 32,
      height: Number($("wizardWorldHeight").value) || 32,
      seed: $("wizardWorldSeed").value.trim() || "1",
      preset_id: $("wizardWorldPreset").value || "temperate-forest"
    };
    let created;
    try {
      created = EDITOR.createWorld(options);
      const added = [];
      state.wizardSelection.forEach(key => {
        const species = findSpecies(key);
        if (!species) return;
        const tags = (species.tags || []).map(tag => String(tag).toLowerCase());
        const sapience = species.sapience === "sapient" || species.sentience === "sapient" || tags.some(tag => tag === "sapient" || tag === "sentient") ? "sapient" : "feral";
        SIM.addSpeciesToWorld(created, species, {
          initial_population: 3, initial_population_min: 1, initial_population_max: 5,
          initial_population_mode: "range", max_population: 100,
          stat_variation: 0.05, personality_variation: 10,
          preferred_biomes: bestiaryHabitatDefaults(species), tolerated_biomes: [],
          sapience, auto_name_sapient: true, spawn_pattern: "scattered", placement_mode: "habitat_random"
        });
        added.push(key);
      });
      $("speciesSetupWizard").hidden = true;
      EDITOR.markUnsaved("New world created · unsaved");
      showSpecies();
      renderAll();
      setReport('<strong>World created.</strong> ' + esc(options.name) + ' · ' + options.width + '×' + options.height +
        ' · ' + added.length + ' species added. Review the roster and preview starting populations before creating individuals.');
    } catch (error) {
      setReport('<strong>World setup failed:</strong> ' + esc(error.message));
    }
  }
  function bindEvents() {
    $("viewMap").addEventListener("click", showMap);
    $("viewSpecies").addEventListener("click", showSpecies);
    $("openSpeciesWizard").addEventListener("click", openWizard);
    $("wizardSpeciesSearch").addEventListener("input", renderWizardList);
    $("wizardSpeciesList").addEventListener("change", event => {
      const key = event.target && event.target.dataset && event.target.dataset.wizardSpecies;
      if (!key) return;
      if (event.target.checked) state.wizardSelection.add(key); else state.wizardSelection.delete(key);
      $("wizardSpeciesCount").textContent = state.wizardSelection.size + " species selected";
    });
    $("createWorldFromWizard").addEventListener("click", createWorldFromWizard);
    $("closeSpeciesWizard").addEventListener("click", closeWizard);
    $("cancelSpeciesWizard").addEventListener("click", closeWizard);
    $("speciesSearch").addEventListener("input", renderCatalog);
    $("speciesFitFilter").addEventListener("change", renderCatalog);
    $("catalogGroupBy").addEventListener("change", renderCatalog);
    $("rosterGroupBy").addEventListener("change", renderRoster);
    $("speciesCatalogList").addEventListener("change", event => {
      const key = event.target && event.target.dataset && event.target.dataset.catalogSpecies;
      if (!key) return;
      if (event.target.checked) state.selectedCatalog.add(key); else state.selectedCatalog.delete(key);
      $("catalogSelectionCount").textContent = state.selectedCatalog.size + " selected";
    });
    $("addSelectedSpecies").addEventListener("click", addSelectedSpecies);
    $("rosterTableView").addEventListener("click", () => { state.rosterView = "table"; $("rosterTableView").classList.add("active"); $("rosterCardView").classList.remove("active"); renderRoster(); });
    $("rosterCardView").addEventListener("click", () => { state.rosterView = "cards"; $("rosterCardView").classList.add("active"); $("rosterTableView").classList.remove("active"); renderRoster(); });
    $("speciesRosterList").addEventListener("click", event => {
      const target = event.target;
      if (!target || !target.dataset) return;
      if (target.dataset.configure) openConfig(target.dataset.configure);
      if (target.dataset.toggleSpecies) {
        const entry = findRoster(target.dataset.toggleSpecies);
        if (entry) { SIM.setSpeciesEnabled(world(), entry.species_key, !entry.enabled); EDITOR.markUnsaved("Species spawning state changed · unsaved world"); renderAll(); }
      }
      if (target.dataset.removeExisting) {
        const removed = SIM.removeExistingOrganisms(world(), target.dataset.removeExisting);
        EDITOR.markUnsaved("Existing organisms marked removed · unsaved world");
        renderAll();
        setReport('<strong>' + removed.length + ' existing organism(s) marked removed.</strong> The species remains in the roster; future spawning was not changed.');
      }
    });
    $("saveSpeciesConfig").addEventListener("click", saveConfig);
    $("closeSpeciesConfig").addEventListener("click", () => { $("speciesConfigPanel").hidden = true; state.activeSpeciesKey = null; });
    $("previewPopulations").addEventListener("click", previewPopulations);
    $("seedPopulations").addEventListener("click", seedPopulations);
    ["worldPopulationMax", "regionalPopulationMax", "regionalCapsEnabled", "populationCapMode", "godModeOverride"].forEach(id => $(id).addEventListener("change", saveWorldLimits));
    $("paintSpawnRegion").addEventListener("click", () => {
      if (!state.activeSpeciesKey) return;
      const entry = findRoster(state.activeSpeciesKey);
      SIM.updateSpeciesInWorld(world(), state.activeSpeciesKey, { placement_mode: "painted" });
      $("terrainTool").value = "spawn-region";
      showMap();
      setReport('<strong>Painting spawn region for ' + esc(state.activeSpeciesKey) + '.</strong> Click the map tiles to mark the allowed initial population area.');
      EDITOR.markUnsaved("Spawn region painting enabled");
    });
    $("useSelectedSpawnTile").addEventListener("click", () => {
      const tile = EDITOR.getSelectedTile(), key = state.activeSpeciesKey;
      if (!tile || !key) { setReport("Select a tile on the World Map first, then return to this species configuration."); return; }
      const entry = findRoster(key);
      const selectedTiles = Array.isArray(entry.selected_spawn_tiles) ? entry.selected_spawn_tiles.slice() : [];
      const exists = selectedTiles.some(item => Number(item.x) === Number(tile.x) && Number(item.y) === Number(tile.y));
      if (exists) {
        setReport("That tile is already in this species' selected spawn locations.");
        return;
      }
      selectedTiles.push({ x: tile.x, y: tile.y });
      SIM.updateSpeciesInWorld(world(), key, { placement_mode: "selected", selected_spawn_tiles: selectedTiles });
      EDITOR.markUnsaved("Selected spawn locations updated · unsaved world");
      setReport('<strong>Spawn location added for ' + esc(key) + '.</strong> ' + selectedTiles.length + ' selected tile(s) will be used.');
    });
    $("organismList").addEventListener("click", event => {
      const id = event.target && event.target.closest("[data-organism-id]")?.dataset.organismId;
      if (id) inspectOrganism(id);
    });
    $("organismInspector").addEventListener("click", event => {
      const id = event.target && event.target.closest("[data-tame-organism]")?.dataset.tameOrganism;
      if (id) handleTame(id);
    });
  }
  function renderAll() {
    if (!world()) return;
    renderCatalog();
    renderRoster();
    renderOrganisms();
    if (state.selectedOrganismId) {
      const current = world(), organism = current.organisms.find(item => item.individual_id === state.selectedOrganismId);
      if (organism) inspectOrganism(state.selectedOrganismId);
    }
  }
  window.ASCEND_SIM_SPECIES = Object.freeze({ markSpawnTile, refresh: renderAll, preview: previewPopulations });
  bindEvents();
  if (!world()) openWizard();
  else renderAll();
})();