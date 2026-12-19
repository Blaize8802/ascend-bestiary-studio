"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");
let failures = 0;
function test(name, fn) {
  try { fn(); console.log("ok:", name); }
  catch (error) { failures++; console.error("FAIL:", name, error.stack || error); }
}
const html = read("simulator.html");
const appHtml = read("index.html");
const editor = read("js/simulation/editor.js");
const manager = read("js/simulation/species-manager.js");
const core = read("js/simulation/core.js");
const persistence = read("js/simulation/persistence.js");
const population = read("js/simulation/population.js");
const ecology = read("js/simulation/ecology.js");
const resources = read("js/simulation/resources.js");
const operations = read("js/simulation/operations.js");
const operationsUI = read("js/simulation/operations-ui.js");
const survival = read("js/simulation/survival.js");
const navigation = read("js/simulation/navigation.js");
const perception = read("js/simulation/perception.js");
const environment = read("js/simulation/environment.js");
const serviceWorker = read("sw.js");
const css = read("css/simulator.css");

test("new-world wizard is present with world generation and multi-species selection controls", () => {
  ["speciesSetupWizard", "wizardWorldName", "wizardWorldWidth", "wizardWorldHeight", "wizardWorldSeed", "wizardWorldPreset", "wizardSpeciesList", "createWorldFromWizard"].forEach(id => {
    assert(html.includes('id="' + id + '"'), "Missing wizard control: " + id);
  });
});
test("main Bestiary page loads ecology before the shared simulation runtime", () => {
  const ecologyIndex = appHtml.indexOf('src="js/simulation/ecology.js"');
  const resourcesIndex = appHtml.indexOf('src="js/simulation/resources.js"');
  const environmentIndex = appHtml.indexOf('src="js/simulation/environment.js"');
  const runtimeIndex = appHtml.indexOf('src="js/simulation/runtime.js"');
  assert(ecologyIndex >= 0 && resourcesIndex > ecologyIndex && environmentIndex > resourcesIndex && runtimeIndex > environmentIndex,
    "The main app must load environmental systems after ecology and before runtime.");
});
test("first-run setup wizard loads the Species Manager after all dependencies", () => {
  const scripts = [
    "js/data/creatures.js", "js/data/skills.js",
    "js/simulation/core.js", "js/simulation/world.js", "js/simulation/ecology.js", "js/simulation/resources.js", "js/simulation/navigation.js", "js/simulation/perception.js", "js/simulation/survival.js", "js/simulation/population.js", "js/simulation/environment.js",
    "js/simulation/runtime.js", "js/simulation/persistence.js",
    "js/simulation/editor.js", "js/simulation/species-manager.js"
  ];
  let previous = -1;
  scripts.forEach(src => {
    const index = html.indexOf('src="' + src + '"');
    assert(index > previous, "Script dependency order is incorrect at " + src);
    previous = index;
  });
  assert(manager.includes("if (!world()) openWizard();"), "First-run wizard should open when no save exists.");
});
test("tile inspector exposes persistent ore, plant, and aquatic entities separately from renewable nodes", () => {
  ["Ore deposits:", "Plants:", "Aquatic populations:", "Renewable nodes:"].forEach(label => assert(editor.includes(label)));
});
test("editor exposes a new-world creation bridge and does not silently create an empty first world", () => {
  assert(editor.includes("createWorld: options =>"));
  assert(editor.includes('if(!world)status("Start the new-world setup wizard'));
  assert(!editor.includes("if(!world)makeWorld()"));
});
test("Species Manager supports roster management, spawn preview, and individual inspection", () => {
  ["addSelectedSpecies", "previewInitialPopulations", "seedInitialPopulations", "setSpeciesEnabled", "removeExistingOrganisms", "tameOrganism"].forEach(api => {
    assert(manager.includes(api), "Missing Species Manager integration: " + api);
  });
  ["organismInspector", "genetics", "personality", "parent_ids", "proficiency_grants", "history"].forEach(field => {
    assert(manager.includes(field), "Missing inspector field: " + field);
  });
});
test("habitat recommendations combine biome overlap and temperature suitability", () => {
  assert(manager.includes("function biomeFit"));
  assert(manager.includes("function climateFit"));
  assert(manager.includes("speciesWorldFit(species)"));
  assert(manager.includes("function bestiaryHabitatDefaults"));
});
test("schema v3 migration and population preview APIs are wired", () => {
  assert(core.includes("const SCHEMA_VERSION = 3"));
  assert(persistence.includes("2(world)"));
  assert(population.includes("previewInitialPopulations"));
  assert(ecology.includes("advanceResourceEcology"));
  assert(ecology.includes("consumeResourceAt"));
  assert(resources.includes("initializeWorldResources"));
  assert(resources.includes("prospectOre"));
  assert(resources.includes("extractOre"));
  assert(resources.includes("plantPropagule"));
  assert(resources.includes("catchAquaticLife"));
  assert(survival.includes("feedOrganism"));
  assert(survival.includes("drinkOrganism"));
  assert(survival.includes("restOrganism"));
  assert(environment.includes("advanceWorldEnvironment"));
  assert(environment.includes("injuryMovementFactor"));
  assert(navigation.includes("findPath"));
  assert(navigation.includes("setMovementGoal"));
  assert(navigation.includes("advanceWorldMovement"));
  ["detectBySight", "detectBySmell", "detectByHearing", "detectByThermal", "detectByMagicalSight", "detectByEcholocation", "detectByVibration", "emitScent", "emitSound", "advanceWorldPerception"].forEach(api => {
    assert(perception.includes(api), "Missing sensory API: " + api);
  });
});
test("new Species Manager assets are styled and cached offline", () => {
  assert(css.includes(".species-wizard-backdrop"));
  assert(serviceWorker.includes("ascend-shell-v19"));
  assert(serviceWorker.includes("./js/simulation/survival.js"));
  assert(serviceWorker.includes("./js/simulation/behavior.js"));
  assert(serviceWorker.includes("./js/simulation/environment.js"));
  assert(serviceWorker.includes("./js/simulation/ecology.js"));
  assert(serviceWorker.includes("./js/simulation/resources.js"));
  assert(serviceWorker.includes("./js/simulation/operations.js"));
  assert(serviceWorker.includes("./js/simulation/operations-ui.js"));
  assert(serviceWorker.includes("./js/simulation/navigation.js"));
  assert(serviceWorker.includes("./js/simulation/perception.js"));
  assert(serviceWorker.includes("./js/simulation/species-manager.js"));
});

test("operations UI, shared module, and runtime dependencies are present in the correct order", () => {
  const simScripts = [
    "js/simulation/resources.js", "js/simulation/operations.js", "js/simulation/navigation.js",
    "js/simulation/runtime.js", "js/simulation/persistence.js", "js/simulation/editor.js",
    "js/simulation/species-manager.js", "js/simulation/operations-ui.js"
  ];
  let previous = -1;
  simScripts.forEach(src => {
    const index = html.indexOf('src="' + src + '"');
    assert(index > previous, "Simulator dependency order is incorrect at " + src);
    previous = index;
  });
  const mainResource = appHtml.indexOf('src="js/simulation/resources.js"');
  const mainOperations = appHtml.indexOf('src="js/simulation/operations.js"');
  const mainRuntime = appHtml.indexOf('src="js/simulation/runtime.js"');
  assert(mainResource >= 0 && mainOperations > mainResource && mainRuntime > mainOperations,
    "Shared operations must load before the shared runtime in the Bestiary app.");
  ["operationsView", "viewOperations", "opsWorkOrders", "opsInventoryRows", "opsCreateWorkshop",
    "opsForge", "opsCustomRecipeSave", "opsCreateStorage", "opsStorageList", "opsCreateFarm", "opsFarmPlant", "opsFarmAutoPlant", "opsFarmAutoTend", "opsFarmAutoHarvest", "opsPlaceTrap", "opsTrapSizeMin", "opsTrapTrigger", "opsTrapInspect", "opsTrapRecover", "opsPlanFlight", "opsFlightWaypoints",
    "quickProspect", "quickGather", "quickFish", "quickPlant"].forEach(id => {
    assert(html.includes('id="' + id + '"'), "Missing operations UI control: " + id);
  });
  ["transferInventory", "createWorkOrder", "assignWorkOrder", "forgeRecipe", "createStorageContainer", "stampProvenance", "createFarm",
    "plantFarm", "tendFarm", "harvestFarm", "placeTrap", "triggerTrap", "recoverTrap",
    "planFlight", "advanceOperations", "scheduleFarmAutomation", "validateWorldOperations"].forEach(api => {
    assert(operations.includes(api), "Missing operations API: " + api);
  });
  assert(!operationsUI.includes("opsRefreshOperations"), "UI must not bind to an absent refresh control.");
});

if (failures) process.exitCode = 1;
else console.log("Simulation UI integration tests passed.");
