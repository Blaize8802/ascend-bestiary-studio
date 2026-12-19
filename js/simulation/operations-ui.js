/* Player-facing resource and industry controls for the standalone simulator. */
(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  const EDITOR = window.ASCEND_SIM_EDITOR, OPS = window.ASCEND_SIM_OPERATIONS, RES = window.ASCEND_SIM_RESOURCES;
  if (!EDITOR || !OPS || !RES) return;
  let lastMessage = "";
  const world = () => EDITOR.getWorld();
  const selectedTile = () => {
    const point = EDITOR.getSelectedTile();
    return point && world() ? world().map.tiles.find(tile => tile.x === point.x && tile.y === point.y) || null : null;
  };
  function feedback(message, error) {
    lastMessage = String(message || "");
    ["operationsFeedback", "quickActionFeedback"].forEach(id => {
      const node = $(id);
      if (node) { node.textContent = lastMessage; node.classList.toggle("error", Boolean(error)); }
    });
    if (!error && typeof EDITOR.markUnsaved === "function") EDITOR.markUnsaved("World operations changed · unsaved");
  }
  function addOption(select, label, value) {
    if (!select) return;
    select.add(new Option(label, value));
  }
  function resetSelect(id, items, emptyLabel) {
    const select = $(id);
    if (!select) return;
    select.innerHTML = "";
    if (emptyLabel) addOption(select, emptyLabel, "");
    items.forEach(item => addOption(select, item.label, item.value));
  }
  function liveOrganisms() {
    return (world() && world().organisms || []).filter(item => item && item.lifecycle && item.lifecycle.state === "alive");
  }
  function actorLabel(organism) {
    const identity = organism.identity || {};
    return identity.name || organism.individual_id;
  }
  function populateActors() {
    const actors = [{ label: "Player / God mode", value: "player" }].concat(liveOrganisms().map(item => ({
      label: actorLabel(item) + " · " + item.species_key, value: item.individual_id
    })));
    ["quickActor", "opsActor", "opsOrderActor", "opsFlightActor"].forEach(id => {
      const current = $(id) && $(id).value;
      resetSelect(id, actors.filter(item => id !== "opsOrderActor" || item.value !== "player"), id === "opsOrderActor" ? "Autonomous worker assignment" : null);
      if (id === "opsOrderActor") addOption($(id), "Player / God mode", "player");
      if ($(id) && actors.some(item => item.value === current)) $(id).value = current;
    });
    populateOwners();
  }
  function populateOwners() {
    const w = world();
    if (!w) return;
    const owners = [{ label: "World storage", value: "world" }, { label: "Player / God mode", value: "player" }];
    liveOrganisms().forEach(item => owners.push({ label: actorLabel(item) + " inventory", value: item.individual_id }));
    (w.operations && w.operations.storage_containers || []).forEach(item => owners.push({ label: item.name + " · storage", value: item.container_id }));
    (w.operations && w.operations.workshops || []).forEach(item => owners.push({ label: item.name, value: item.workshop_id }));
    (w.operations && w.operations.farms || []).forEach(item => owners.push({ label: item.name, value: item.farm_id }));
    ["opsInventoryOwner", "opsTransferDestination", "opsForgeSource"].forEach(id => {
      const current = $(id) && $(id).value;
      resetSelect(id, owners, null);
      if ($(id) && owners.some(item => item.value === current)) $(id).value = current;
    });
  }
  function tileLabel(tile) { return "Tile " + tile.x + ", " + tile.y + " · " + (tile.biome || tile.terrain); }
  function targetOptions(kind) {
    const w = world(), rows = [], tile = selectedTile();
    if (!w) return rows;
    const addTile = () => { if (tile) rows.push({ label: tileLabel(tile), value: "tile:" + tile.x + "," + tile.y }); };
    if (["prospect_ore", "plant", "catch_aquatic", "place_trap", "flight_plan"].includes(kind)) addTile();
    if (kind === "mine_ore") (w.resources.ore_deposits || []).forEach(item => rows.push({ label: item.ore_type + " · " + item.deposit_id + " · " + item.remaining_quantity + " remaining", value: "deposit:" + item.deposit_id }));
    if (kind === "harvest_plant") (w.resources.plants || []).filter(item => item.stage !== "dead").forEach(item => rows.push({ label: item.form + " · " + item.stage + " · " + item.plant_id, value: "plant:" + item.plant_id }));
    if (kind === "farm_plant" || kind === "farm_tend" || kind === "farm_harvest") (w.operations.farms || []).forEach(item => rows.push({ label: item.name + " · " + item.tiles.length + " tiles", value: "farm:" + item.farm_id }));
    return rows;
  }
  function populateOrderTargets() {
    const kind = $("opsOrderKind").value, rows = targetOptions(kind);
    resetSelect("opsOrderTarget", rows, rows.length ? null : "No eligible target yet");
  }
  function selectedTarget(kind, value) {
    if (kind === "mine_ore") return { deposit_id: value.slice(8) };
    if (kind === "harvest_plant") return { plant_id: value.slice(6) };
    if (kind === "farm_plant" || kind === "farm_tend" || kind === "farm_harvest") return { farm_id: value.slice(5) };
    const match = value.match(/^tile:(-?\d+),(-?\d+)$/);
    if (match) return { x: Number(match[1]), y: Number(match[2]) };
    return {};
  }
  function updateReferenceControls() {
    const w = world();
    if (!w) return;
    const state = OPS.ensureWorld(w);
    const recipes = OPS.RECIPES.concat(state.custom_recipes || []);
    resetSelect("opsOrderRecipe", recipes.map(item => ({ label: item.name, value: item.id })), null);
    resetSelect("opsForgeRecipe", recipes.map(item => ({ label: item.name, value: item.id })), null);
    const workshopOptions = state.workshops.map(item => ({ label: item.name + " · " + item.type, value: item.workshop_id }));
    resetSelect("opsOrderWorkshop", workshopOptions, workshopOptions.length ? null : "Build a workshop first");
    resetSelect("opsForgeWorkshop", workshopOptions, workshopOptions.length ? null : "Build a workshop first");
    resetSelect("opsFarmSelect", state.farms.map(item => ({ label: item.name + " · " + item.type, value: item.farm_id })), state.farms.length ? null : "No farms yet");
    resetSelect("opsTrapSelect", state.traps.map(item => ({ label: item.type + " · " + item.x + "," + item.y + " · " + item.state, value: item.trap_id })), state.traps.length ? null : "No traps yet");
    populateOrderTargets();
  }
  function safeList(id, rows, empty) {
    const host = $(id);
    if (!host) return;
    host.replaceChildren();
    if (!rows.length) { host.textContent = empty; return; }
    rows.forEach(text => {
      const row = document.createElement("div");
      row.className = "ops-row";
      row.textContent = text;
      host.appendChild(row);
    });
  }
  function refresh() {
    const w = world();
    if (!w) return;
    const state = OPS.ensureWorld(w);
    populateActors();
    populateOwners();
    updateReferenceControls();
    const owner = $("opsInventoryOwner").value || "world";
    const stock = OPS.inventoryRows(w, owner);
    safeList("opsInventoryRows", stock.map(row => row.item + " × " + row.quantity + " · quality " + row.quality.toFixed(2)), "No stored materials for this owner.");
    resetSelect("opsTransferItem", stock.map(row => ({ label: row.item + " × " + row.quantity, value: row.item })), stock.length ? null : "No transferable items");
    safeList("opsStorageList", state.storage_containers.map(item => item.name + " · " + item.type + (item.x == null ? "" : " · " + item.x + "," + item.y) + " · " + (item.capacity > 0 ? "capacity " + item.capacity : "unlimited")), "No storage containers yet.");
    safeList("opsWorkOrders", state.work_orders.slice().reverse().map(order =>
      order.kind.replace(/_/g, " ") + " · " + order.status + (order.current_stage ? " · " + order.current_stage + " (" + order.progress + ")" : "") + " · priority " + order.priority +
      (order.assigned_actor_id ? " · " + order.assigned_actor_id : " · unassigned") +
      (order.error ? " · " + order.error : "")), "No work orders yet.");
    safeList("opsWorkshopList", state.workshops.map(item =>
      item.name + " · " + item.type + (item.x == null ? "" : " · " + item.x + "," + item.y) + " · quality " + item.quality.toFixed(2) + " · " + item.temperature + "°"), "No workshops yet.");
    safeList("opsFarmList", state.farms.map(item =>
      item.name + " · " + item.type + " · " + item.tiles.length + " tiles · priority " + item.priority), "No farms yet.");
    safeList("opsTrapList", state.traps.map(item =>
      item.type + " at " + item.x + "," + item.y + " · " + item.state +
      (item.captured_organism_id ? " · holding " + item.captured_organism_id : "")), "No traps placed.");
    safeList("opsFlightList", state.flight_plans.map(item =>
      item.organism_id + " · " + item.mode + " · " + item.status + " · waypoint " + Math.min(item.waypoint_index + 1, item.waypoints.length) + "/" + item.waypoints.length), "No flight plans yet.");
    const tile = selectedTile();
    if ($("quickActionFeedback") && !lastMessage) $("quickActionFeedback").textContent = tile ? "Selected " + tileLabel(tile) + "." : "Choose a tile to enable resource actions.";
  }
  function readFlightRoute() {
    const raw = $("opsFlightWaypoints").value.trim();
    if (!raw) return [{ x: Number($("opsFlightX").value), y: Number($("opsFlightY").value), z: Number($("opsFlightZ").value) }];
    const points = JSON.parse(raw);
    if (!Array.isArray(points) || !points.length) throw new Error("Flight route JSON must be a non-empty waypoint array.");
    return points;
  }
  function runAction(kind, target, settings, actorId) {
    const w = world();
    if (!w) throw new Error("Create or import a world first.");
    const result = OPS.executeAction(w, kind, target, settings || {}, actorId || $("opsActor").value || "player");
    const summary = result && result.found ? result.found.length + " deposits discovered." :
      result && result.products ? JSON.stringify(result.products) :
      result && result.planted != null ? (result.planted ? "Plant placed." : result.reason) :
      result && result.harvested != null ? (result.harvested ? "Harvest completed." : result.reason) :
      result && result.caught != null ? (result.caught ? "Catch completed." : result.reason) :
      result && result.forged != null ? (result.forged ? "Recipe completed · quality " + result.quality : result.reason) :
      result && result.placed != null ? (result.placed ? "Trap placed." : result.reason) :
      result && result.tended != null ? result.tended + " farm tiles tended." :
      "Operation completed.";
    feedback(summary + (result && result.reason ? " (" + result.reason + ")" : ""));
    refresh();
    return result;
  }
  function quickProspect() {
    const tile = selectedTile();
    if (!tile) return feedback("Select a tile first.", true);
    const result = runAction("prospect_ore", { x: tile.x, y: tile.y }, { radius: 2, skill: 50 }, $("quickActor").value);
    feedback(result.found.length ? "Prospecting found " + result.found.map(item => item.ore_type).join(", ") + "." : "No deposits detected within the survey radius.");
  }
  function quickGather() {
    const tile = selectedTile(), w = world();
    if (!tile) return feedback("Select a tile first.", true);
    const plant = (w.resources.plants || []).find(item => item.x === tile.x && item.y === tile.y && item.stage !== "dead");
    if (!plant) return feedback("There is no living plant on this tile.", true);
    const result = runAction("harvest_plant", { plant_id: plant.plant_id }, { method: "gather" }, $("quickActor").value);
    feedback(result.harvested ? "Gathered " + JSON.stringify(result.products) + "." : "Plant could not be gathered.");
  }
  function quickFish() {
    const tile = selectedTile();
    if (!tile) return feedback("Select a water tile first.", true);
    const result = runAction("catch_aquatic", { x: tile.x, y: tile.y }, { method: "hand", skill: 20 }, $("quickActor").value);
    feedback(result.caught ? "Aquatic harvest: " + JSON.stringify(result.products) + "." : "No catch: " + result.reason);
  }
  function quickPlant() {
    const tile = selectedTile();
    if (!tile) return feedback("Select a dry tile first.", true);
    const result = runAction("plant", { x: tile.x, y: tile.y, form: $("quickPlantForm").value }, {}, $("quickActor").value);
    feedback(result.planted ? "Plant established on tile " + tile.x + "," + tile.y + "." : "Planting failed: " + result.reason);
  }
  function makeOrder() {
    const w = world(), kind = $("opsOrderKind").value, value = $("opsOrderTarget").value;
    if (!w || !value) return feedback("Choose an eligible target before creating a work order.", true);
    const target = selectedTarget(kind, value), settings = {};
    if (kind === "plant") target.form = $("opsFarmCrop").value;
    if (kind === "place_trap") Object.assign(settings, { type: $("opsTrapType").value, bait: $("opsTrapBait").value, concealment: Number($("opsTrapConcealment").value), target_size_min: Number($("opsTrapSizeMin").value), target_size_max: Number($("opsTrapSizeMax").value), trigger: $("opsTrapTrigger").value, free_construction: $("opsTrapFree").checked });
    if (kind === "forge_recipe") Object.assign(settings, { recipe_id: $("opsOrderRecipe").value, workshop_id: $("opsOrderWorkshop").value, source_owner_id: $("opsForgeSource").value });
    if (kind === "flight_plan") Object.assign(settings, {
      waypoints: readFlightRoute(),
      mode: $("opsFlightMode").value, organism_id: $("opsFlightActor").value, god_mode_override: $("opsFlightOverride").checked
    });
    if (kind === "catch_aquatic") settings.method = "rod";
    if (kind === "mine_ore") settings.work_per_tick = 1;
    try {
      const order = OPS.createWorkOrder(w, {
        kind, target, settings, priority: Number($("opsPriority").value),
        actor_id: $("opsOrderActor").value || null,
        assignment_mode: $("opsOrderActor").value ? "manual" : "autonomous"
      });
      feedback("Created " + kind.replace(/_/g, " ") + " work order " + order.order_id + ".");
      refresh();
    } catch (error) { feedback(error.message, true); }
  }
  $("viewOperations").addEventListener("click", () => {
    $("worldMapView").hidden = true;
    $("speciesManagerView").hidden = true;
    $("operationsView").hidden = false;
    $("viewMap").classList.remove("active");
    $("viewSpecies").classList.remove("active");
    $("viewOperations").classList.add("active");
    refresh();
  });
  $("viewMap").addEventListener("click", () => {
    $("operationsView").hidden = true;
    $("viewOperations").classList.remove("active");
  });
  $("viewSpecies").addEventListener("click", () => {
    $("operationsView").hidden = true;
    $("viewOperations").classList.remove("active");
  });
  $("quickProspect").addEventListener("click", quickProspect);
  $("quickGather").addEventListener("click", quickGather);
  $("quickFish").addEventListener("click", quickFish);
  $("quickPlant").addEventListener("click", quickPlant);
  $("opsActor").addEventListener("change", refresh);
  $("opsInventoryOwner").addEventListener("change", refresh);
  $("opsOrderKind").addEventListener("change", populateOrderTargets);
  $("opsPriority").addEventListener("input", () => { $("opsPriorityOutput").textContent = $("opsPriority").value; });
  $("opsForgeTechnique").addEventListener("input", () => { $("opsTechniqueOutput").textContent = Number($("opsForgeTechnique").value).toFixed(2); });
  $("opsTrapConcealment").addEventListener("input", () => { $("opsTrapConcealmentOutput").textContent = Number($("opsTrapConcealment").value).toFixed(2); });
  $("refreshOperations").addEventListener("click", refresh);
  $("saveOperations").addEventListener("click", () => { EDITOR.saveWorld(); feedback("World save requested."); });
  $("opsCreateOrder").addEventListener("click", makeOrder);
  $("opsCreateStorage").addEventListener("click", () => {
    try {
      const tile = selectedTile();
      if (!tile) throw new Error("Select a map tile to place the storage container.");
      const container = OPS.createStorageContainer(world(), {
        name: $("opsStorageName").value, type: $("opsStorageType").value,
        capacity: Number($("opsStorageCapacity").value), x: tile && tile.x, y: tile && tile.y
      });
      feedback("Created " + container.name + " storage container.");
      refresh();
      $("opsInventoryOwner").value = container.container_id;
      $("opsTransferDestination").value = container.container_id;
    } catch (error) { feedback(error.message, true); }
  });
  $("opsTransfer").addEventListener("click", () => {
    try {
      const result = OPS.transferInventory(world(), $("opsInventoryOwner").value, $("opsTransferDestination").value,
        $("opsTransferItem").value, Number($("opsTransferQuantity").value));
      feedback(result.transferred ? "Transferred " + result.quantity + " " + result.item + "." : "Transfer failed: " + result.reason, !result.transferred);
      refresh();
    } catch (error) { feedback(error.message, true); }
  });
  $("opsCustomRecipeSave").addEventListener("click", () => {
    try {
      const recipe = OPS.saveCustomRecipe(world(), {
        id: $("opsCustomRecipeId").value.trim(), name: $("opsCustomRecipeName").value,
        facility: $("opsCustomRecipeFacility").value,
        inputs: JSON.parse($("opsCustomRecipeInputs").value),
        outputs: JSON.parse($("opsCustomRecipeOutputs").value),
        temperature: Number($("opsCustomRecipeTemperature").value),
        stages: $("opsCustomRecipeStages").value.split(",").map(value => value.trim()).filter(Boolean)
      });
      feedback("Saved custom recipe " + recipe.name + " with " + Object.keys(recipe.inputs).length + " input materials.");
      refresh();
      $("opsForgeRecipe").value = recipe.id;
      $("opsOrderRecipe").value = recipe.id;
    } catch (error) { feedback("Custom recipe not saved: " + error.message, true); }
  });
  $("opsCreateWorkshop").addEventListener("click", () => {
    try {
      const tile = selectedTile();
      if (!tile) throw new Error("Select a map tile to place the workshop.");
      const item = OPS.createWorkshop(world(), { type: $("opsWorkshopType").value, name: $("opsWorkshopName").value, quality: Number($("opsWorkshopQuality").value), x: tile && tile.x, y: tile && tile.y });
      feedback("Created " + item.name + ".");
      refresh();
    } catch (error) { feedback(error.message, true); }
  });
  $("opsForge").addEventListener("click", () => {
    try {
      const result = OPS.forgeRecipe(world(), $("opsForgeRecipe").value, {
        source_owner_id: $("opsForgeSource").value, output_owner_id: $("opsForgeSource").value,
        workshop_id: $("opsForgeWorkshop").value, temperature: Number($("opsForgeTemperature").value),
        skill: Number($("opsForgeSkill").value), technique: Number($("opsForgeTechnique").value),
        actor_id: $("opsActor").value
      });
      feedback(result.forged ? "Completed " + result.recipe_id + " at quality " + result.quality + "." : "Forging blocked: " + result.reason);
      refresh();
    } catch (error) { feedback(error.message, true); }
  });
  $("opsCreateFarm").addEventListener("click", () => {
    try {
      const tile = selectedTile();
      if (!tile) throw new Error("Select a dry map tile first.");
      const radius = Math.max(0, Math.min(8, Number($("opsFarmRadius").value) || 0)), coords = [];
      for (let y = Math.max(0, tile.y - radius); y <= Math.min(world().map.height - 1, tile.y + radius); y++) {
        for (let x = Math.max(0, tile.x - radius); x <= Math.min(world().map.width - 1, tile.x + radius); x++) {
          if (Math.abs(x - tile.x) + Math.abs(y - tile.y) <= radius) coords.push({ x, y });
        }
      }
      const farm = OPS.createFarm(world(), {
        name: $("opsFarmName").value, type: $("opsFarmType").value, crop_form: $("opsFarmCrop").value,
        tiles: coords, priority: Number($("opsFarmPriority").value), irrigation: Number($("opsFarmIrrigation").value),
        crop_preferences: $("opsFarmPreferences").value.split(",").map(value => value.trim()).filter(Boolean),
        automation: { planting: $("opsFarmAutoPlant").checked, watering: $("opsFarmAutoTend").checked, tending: $("opsFarmAutoTend").checked, harvesting: $("opsFarmAutoHarvest").checked }
      });
      feedback("Designated " + farm.name + " across " + farm.tiles.length + " tiles.");
      refresh();
    } catch (error) { feedback(error.message, true); }
  });
  $("opsFarmPlant").addEventListener("click", () => {
    try { const result = OPS.plantFarm(world(), $("opsFarmSelect").value); feedback("Planted " + result.planted + " tiles; " + result.skipped.length + " unsuitable or occupied."); refresh(); }
    catch (error) { feedback(error.message, true); }
  });
  $("opsFarmTend").addEventListener("click", () => {
    try { const result = OPS.tendFarm(world(), $("opsFarmSelect").value, { water: Number($("opsFarmWater").value), nutrients: Number($("opsFarmNutrients").value) }); feedback("Tended " + result.tended + " farm tiles."); refresh(); }
    catch (error) { feedback(error.message, true); }
  });
  $("opsFarmHarvest").addEventListener("click", () => {
    try { const result = OPS.harvestFarm(world(), $("opsFarmSelect").value, { actor_id: $("opsActor").value }); feedback("Harvested " + result.harvested + " mature plants; " + result.immature.length + " remain immature."); refresh(); }
    catch (error) { feedback(error.message, true); }
  });
  $("opsPlaceTrap").addEventListener("click", () => {
    try {
      const tile = selectedTile();
      if (!tile) throw new Error("Select a trap location on the map first.");
      const result = OPS.placeTrap(world(), { x: tile.x, y: tile.y, type: $("opsTrapType").value, bait: $("opsTrapBait").value,
        concealment: Number($("opsTrapConcealment").value), target_size_min: Number($("opsTrapSizeMin").value), target_size_max: Number($("opsTrapSizeMax").value), trigger: $("opsTrapTrigger").value,
        owner_id: $("opsActor").value, free_construction: $("opsTrapFree").checked });
      feedback(result.placed ? "Placed " + result.trap.type + " at " + tile.x + "," + tile.y + "." : "Trap placement blocked: " + result.reason);
      refresh();
    } catch (error) { feedback(error.message, true); }
  });
  $("opsTrapInspect").addEventListener("click", () => {
    const trap = (world().operations.traps || []).find(item => item.trap_id === $("opsTrapSelect").value);
    if (!trap) return feedback("Select an existing trap to inspect.", true);
    const captured = trap.captured_organism_id && world().organisms.find(item => item.individual_id === trap.captured_organism_id);
    const summary = captured
      ? "Captured: " + actorLabel(captured) + " · " + captured.species_key + " · state " + (captured.lifecycle && captured.lifecycle.state) + " · health " + (captured.resources && captured.resources.health ? captured.resources.health.current + "/" + captured.resources.health.max : "untracked")
      : "No captured organism is currently held by this trap.";
    safeList("opsTrapDetails", [summary, "Type: " + trap.type + " · trigger: " + trap.trigger, "Bait: " + (trap.bait || "none") + " · concealment: " + trap.concealment + " · durability: " + trap.durability, "Outcomes: " + (trap.outcomes || []).map(item => item.outcome + " · " + item.organism_id + " · tick " + item.tick).join("; ")], "No trap details.");
  });
  $("opsTrapRecover").addEventListener("click", () => {
    try { const result = OPS.recoverTrap(world(), $("opsTrapSelect").value, { release: true }); feedback("Recovered trap; " + (result.organism_id || "no organism") + " released."); refresh(); }
    catch (error) { feedback(error.message, true); }
  });
  $("opsTrapReset").addEventListener("click", () => {
    try { const result = OPS.recoverTrap(world(), $("opsTrapSelect").value, { reset: true }); feedback("Trap reset to " + result.state + "."); refresh(); }
    catch (error) { feedback(error.message, true); }
  });
  $("opsPlanFlight").addEventListener("click", () => {
    try {
      const plan = OPS.planFlight(world(), { organism_id: $("opsFlightActor").value, mode: $("opsFlightMode").value,
        waypoints: readFlightRoute(),
        god_mode_override: $("opsFlightOverride").checked });
      feedback("Created " + plan.mode + " route for " + plan.organism_id + ".");
      refresh();
    } catch (error) { feedback(error.message, true); }
  });
  $("createWorldFromWizard").addEventListener("click", () => { refresh(); });
  $("importWorld").addEventListener("change", () => { refresh(); });
  refresh();
})();