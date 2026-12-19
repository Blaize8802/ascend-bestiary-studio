const fs = require("fs");
const path = require("path");
const appFile = fs.readFileSync(path.join(__dirname, "../js/app.js"), "utf8");
const { JSDOM } = require("jsdom");

const html = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
const uiCss = fs.readFileSync(path.join(__dirname, "../css/styles.css"), "utf8");
const serviceWorkerSource = fs.readFileSync(path.join(__dirname, "../sw.js"), "utf8");
const shellMatch = serviceWorkerSource.match(/const SHELL = \[([\s\S]*?)\];/);
if (!shellMatch) throw new Error("service worker shell asset list is missing");
const shellAssets = JSON.parse("[" + shellMatch[1] + "]");
const missingShellAssets = shellAssets.filter(asset => !fs.existsSync(path.join(__dirname, "..", asset.replace(/^\.\//, ""))));
if (missingShellAssets.length) throw new Error("service worker precache references missing assets: " + missingShellAssets.join(", "));
const localScripts = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => "./" + m[1]);
const uncachedScripts = localScripts.filter(src => !shellAssets.includes(src));
if (uncachedScripts.length) throw new Error("service worker does not precache app scripts: " + uncachedScripts.join(", "));
const localStyles = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(m => "./" + m[1]);
const uncachedStyles = localStyles.filter(src => !shellAssets.includes(src));
if (uncachedStyles.length) throw new Error("service worker does not precache stylesheets: " + uncachedStyles.join(", "));

const errors = [];
const dom = new JSDOM(html, {
  url: "file://" + path.resolve(__dirname, "..") + "/index.html",
  runScripts: "dangerously",
  resources: "usable",
  pretendToBeVisual: true,
  beforeParse(window) {
    window.HTMLElement.prototype.scrollIntoView = function() {};
    Object.defineProperty(window.URL, "createObjectURL", { configurable: true, value: () => "blob:fake" });
    Object.defineProperty(window.URL, "revokeObjectURL", { configurable: true, value: () => {} });
    window.HTMLAnchorElement.prototype.click = function() {};
    const store = new Map();
    Object.defineProperty(window, "localStorage", { configurable: true, value: {
      getItem: key => store.has(String(key)) ? store.get(String(key)) : null,
      setItem: (key, value) => store.set(String(key), String(value)),
      removeItem: key => store.delete(String(key)),
      clear: () => store.clear(),
      key: index => [...store.keys()][index] || null,
      get length() { return store.size; }
    }});
  },
});
dom.window.addEventListener("error", (e) => errors.push(String(e.error || e.message)));

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

(async () => {
  await sleep(1200);
  const w = dom.window, d = w.document;
  w.HTMLAnchorElement.prototype.click = function() {};
  Object.defineProperty(w.URL, "createObjectURL", { configurable: true, value: () => "blob:fake" });
  Object.defineProperty(w.URL, "revokeObjectURL", { configurable: true, value: () => {} });
  w.HTMLAnchorElement.prototype.click = function() {};
  const fail = (m) => { console.error("FAIL:", m); process.exitCode = 1; };
  const ok = (m) => console.log("ok:", m);
  if (errors.length) fail("page errors: " + errors.join(" | "));

  w.__BOOT_T0__ = Date.now();
  const $ = (id) => d.querySelector("#" + String(id).replace(/^#/, ""));
  if (!$("viewWeb")) return fail("app did not boot (no #viewWeb)");
  ok("app booted");
  if (w.ASCEND_SIMULATION && typeof w.ASCEND_SIMULATION.createWorld === "function") ok("simulation core loaded");
  else fail("simulation core did not load");
  if (w.ASCEND_SIM_WORLD && typeof w.ASCEND_SIM_WORLD.regenerateTerrain === "function") ok("world generation core loaded");
  else fail("world generation core did not load");

  const nodeCount = d.querySelectorAll("#nodesLayer .web-node").length;
  const expectedNodes = w.ASCEND_DATA.creatures.length;
  nodeCount === expectedNodes ? ok(`web rendered ${nodeCount} nodes`) : fail(`expected ${expectedNodes} web nodes, got ${nodeCount}`);
  const edgeCount = d.querySelectorAll("#edgesLayer .evo-edge-group").length;
  edgeCount > 40 ? ok(`web rendered ${edgeCount} edges`) : fail(`expected >40 edges, got ${edgeCount}`);
  // time-gated paths (e.g. Half Blood Lord -> Blood Lord, Midnight) must render by default
  const midnightEdge = [...d.querySelectorAll("#edgesLayer .evo-edge-group")].some(g => {
    const e = w.ASCEND_DATA.evolutions[Number(g.dataset.evoIdx)];
    return e && e.requirements && e.requirements.time_of_day && e.requirements.time_of_day !== "any";
  });
  midnightEdge ? ok("time-gated path (Midnight) renders with time preview off") : fail("time-gated paths missing from default web");

  // header counts
  const expectHeader = `${w.ASCEND_DATA.creatures.length} Species \u00b7 ${w.ASCEND_DATA.evolutions.length} Paths`;
  if ($("headerCounts").textContent.includes(expectHeader)) ok("header counts updated"); else fail("header counts: " + $("headerCounts").textContent);

  // select a node
  const rot = [...d.querySelectorAll(".web-node")].find(n => n.dataset.species === "Rotting Goblin");
  rot.dispatchEvent(new w.MouseEvent("pointerdown", { bubbles: true, button: 0 }));
  rot.dispatchEvent(new w.MouseEvent("pointerup", { bubbles: true }));
  await sleep(50);
  if (!$("inspectorContent").textContent.includes("Rotting Goblin")) fail("clicking node did not select Rotting Goblin");
  else ok("node click selects species + inspector renders");

  // The collapse control must remain available while the inspector is collapsed.
  const inspectorToggle = $("btnCollapseInspector");
  inspectorToggle?.click();
  const collapsedInspector = $("webInspector");
  const collapsedCssStart = uiCss.indexOf("#webInspector.inspector-collapsed {");
  const collapsedCssBlock = collapsedCssStart >= 0 ? uiCss.slice(collapsedCssStart, uiCss.indexOf("}", collapsedCssStart)) : "";
  collapsedInspector?.classList.contains("inspector-collapsed") &&
    collapsedCssBlock.includes("display: block;") &&
    inspectorToggle?.getAttribute("aria-expanded") === "false"
    ? ok("species inspector collapses to a visible, reopenable rail")
    : fail("species inspector collapse hides its only reopen control");
  inspectorToggle?.click();
  !collapsedInspector?.classList.contains("inspector-collapsed") &&
    inspectorToggle?.getAttribute("aria-expanded") === "true" &&
    $("inspectorContent").textContent.includes("Rotting Goblin")
    ? ok("species inspector reopens with the selected species details intact")
    : fail("species inspector could not restore selected species details");

  // Wild-vs-Raised context is lore, not a warning banner competing with the species card.
  const gauntNode = [...d.querySelectorAll(".web-node")].find(n => n.dataset.species === "Gaunt Orc");
  if (gauntNode) {
    gauntNode.dispatchEvent(new w.MouseEvent("pointerdown", { bubbles: true, button: 0 }));
    gauntNode.dispatchEvent(new w.MouseEvent("pointerup", { bubbles: true }));
    await sleep(45);
  }
  const loreNote = $("inspectorContent").querySelector(".species-bio .species-lore-note");
  loreNote && loreNote.textContent.includes("Common in the wild: harsh neglect") &&
    loreNote.querySelector(".species-lore-text") &&
    uiCss.includes(".species-lore-note {") &&
    uiCss.includes(".species-lore-label {") &&
    !loreNote.classList.contains("rounded-lg") &&
    !loreNote.classList.contains("bg-rose-500/10") &&
    !loreNote.classList.contains("bg-amber-500/10")
    ? ok("Wild vs. Raised context appears as a subdued lore note below Species Bio")
    : fail("Wild vs. Raised context still renders as a prominent callout or is missing");
  const rotNodeAgain = [...d.querySelectorAll(".web-node")].find(n => n.dataset.species === "Rotting Goblin");
  if (rotNodeAgain) {
    rotNodeAgain.dispatchEvent(new w.MouseEvent("pointerdown", { bubbles: true, button: 0 }));
    rotNodeAgain.dispatchEvent(new w.MouseEvent("pointerup", { bubbles: true }));
    await sleep(35);
  }

  // breadcrumbs
  if ($("breadcrumbs").textContent.includes("Goblin") && $("breadcrumbs").querySelectorAll(".crumb-btn").length >= 1) ok("breadcrumbs show lineage"); else fail("breadcrumbs: " + $("breadcrumbs").textContent);

  // Three independent Body / Mind / Pools radars across every surface.
  if ($("inspectorContent").querySelector("svg polygon")) ok("radar chart renders"); else fail("no radar svg in inspector");
  const radarGroups = w.__rearrangeTest.radarGroups();
  const radarGroupNames = radarGroups.map(g => g.label);
  const radarKeys = radarGroups.flatMap(g => g.keys);
  const allStatKeys = w.__rearrangeTest.allStatKeys();
  radarGroupNames.join(",") === "Body,Mind,Pools" && new Set(radarKeys).size === radarKeys.length && radarKeys.length === allStatKeys.length && allStatKeys.every(k => radarKeys.includes(k))
    ? ok("Body/Mind/Pools partition every combat stat exactly once") : fail("radar groups overlap or omit stats: " + JSON.stringify(radarGroups));
  const profileCharts = [...$("inspectorContent").querySelectorAll(".radar-profile-set .radar-group-chart")];
  profileCharts.length === 3 && profileCharts.map(x => x.querySelector("div")?.textContent.trim()).join(",") === "Body,Mind,Pools"
    ? ok("inspector renders three independently scaled stat radars") : fail("inspector radar groups incomplete: " + profileCharts.length);
  $("inspectorContent").querySelectorAll(".radar-z-set .radar-group-chart").length === 3
    ? ok("Species Intel tier z-score view renders all three radar groups") : fail("tier z-score radar groups incomplete");
  const printRadar = w.__rearrangeTest.printRadarHtml(w.ASCEND_DATA.creatures.find(c => c.species === "Rotting Goblin"));
  (printRadar.match(/class="radar-print-card"/g) || []).length === 3 && ["Body","Mind","Pools"].every(label => printRadar.includes(label + " stat radar"))
    ? ok("printable field-guide radar contains Body/Mind/Pools") : fail("print radar groups incomplete");
  const primeSchemaOk = w.ASCEND_DATA.creatures.every(c => typeof c.prime_example === "boolean" && c.prime_example === false) && w.ASCEND_DATA.schemas.creatures.items.required.includes("prime_example");
  primeSchemaOk ? ok("all seed records and the schema include the default-false prime flag") : fail("prime_example seed/schema contract missing");
  const primeToggle = $("inspectorContent").querySelector("#btnTogglePrimeExample");
  if (primeToggle) { primeToggle.click(); await sleep(50); ok("inspector Prime Example toggle is interactive"); } else fail("inspector Prime Example toggle missing");
  const primeCreature = w.__rearrangeTest.getCreature("Rotting Goblin");
  primeCreature?.prime_example === true && $("inspectorContent").querySelector(".prime-example-badge") ? ok("inspector marks and badges the selected Prime Example") : fail("inspector Prime Example state/badge missing");
  $("#nodesLayer").querySelector('.web-node[data-species="Rotting Goblin"] .prime-example-badge') ? ok("Evolution Web node displays the Prime badge") : fail("web node Prime badge missing");
  const savedPrime = JSON.parse(w.localStorage.getItem("ascend_bestiary_v4") || "{}");
  savedPrime.creatures?.find(c => c.species === "Rotting Goblin")?.prime_example === true && w.__rearrangeTest.buildSavePayload().creatures.find(c => c.species === "Rotting Goblin").prime_example === true ? ok("Prime Example survives autosave and full save-payload export") : fail("Prime Example was not persisted");
  w.__rearrangeTest.setPrimeExample("Goblin", true);
  const multiplePrimes = w.__rearrangeTest.primeExamples();
  w.__rearrangeTest.setPrimeExample("Goblin", false);
  multiplePrimes.includes("Rotting Goblin") && multiplePrimes.includes("Goblin") ? ok("multiple Prime Examples are supported without a cap") : fail("Prime Example marking appears limited to one species");
  const rebalanceCopy = w.__rearrangeTest.normalizeTinderCreature(JSON.parse(JSON.stringify(primeCreature)));
  rebalanceCopy.prime_example === true ? ok("Tinder rebalance preserves an existing manual Prime mark") : fail("Tinder rebalance cleared the manual Prime mark");
  const assetDraft = JSON.parse(JSON.stringify(primeCreature));
  assetDraft.images = ["data:image/png;base64,kept-image"];
  assetDraft.variants = [{ variant_id:"kept-variant", name:"Kept Variant" }];
  const normalizedAssetDraft = w.__rearrangeTest.normalizeTinderCreature(assetDraft);
  normalizedAssetDraft.images?.[0] === assetDraft.images[0] && normalizedAssetDraft.variants?.[0]?.variant_id === "kept-variant" &&
    appFile.includes("c.defense_stats = Object.assign({}, c.defense_stats || {}, defs)")
    ? ok("Tinder normalization preserves supplied artwork/variants and the creature editor preserves hidden defense keys")
    : fail("AI normalization or editor save can erase existing artwork, variants, or hidden defense data");
  const pinBtn = $("inspectorContent").querySelector("#btnPinCreature");
  if (pinBtn) { pinBtn.click(); await sleep(40); }
  $("#pinnedStrip").querySelector(".prime-example-badge") ? ok("pinned species strip displays the Prime badge") : fail("pinned strip Prime badge missing");
  $("btnViewCodex").click(); await sleep(35);
  $("#codexIndexList").querySelector('.codex-idx-btn[data-species="Rotting Goblin"] .prime-example-badge') ? ok("Codex index displays the Prime badge") : fail("Codex Prime badge missing");
  $("btnViewWeb").click(); await sleep(35);
  w.__rearrangeTest.fieldGuideHtml().includes("PRIME") ? ok("Field Guide export includes the Prime badge") : fail("Field Guide Prime badge missing");
  w.__rearrangeTest.printableCardSvg(primeCreature).includes("PRIME EXAMPLE") ? ok("Card SVG/PNG export includes the Prime marker") : fail("printable card Prime marker missing");
  w.__rearrangeTest.shareSnapshotHtml().includes("PRIME EXAMPLE") ? ok("Read-only snapshot export labels Prime Examples") : fail("snapshot Prime marker missing");
  const primeCsv = w.__rearrangeTest.rosterCsvText();
  primeCsv.split("\n").some(row => row.startsWith("Rotting Goblin,true,")) ? ok("Roster CSV exports the prime_example flag") : fail("CSV Prime Example column/value missing");
  const primePrompt = w.__rearrangeTest.tinderPrompt();
  primePrompt.includes("PRIME EXAMPLE") && primePrompt.includes("Rotting Goblin") ? ok("built-in Tinder prompt uses the curated Prime shape example") : fail("built-in Tinder prompt ignored Prime Examples");
  const primeAttach = w.__rearrangeTest.tinderAutoAttach("creatures");
  primeAttach.includes("PRIME EXAMPLE") && primeAttach.includes("Rotting Goblin") ? ok("Tinder auto-attach uses the curated Prime shape example") : fail("Tinder auto-attach ignored Prime Examples");
  primePrompt.includes('"prime_example":false') && primeAttach.includes('"prime_example":false') ? ok("Tinder never copies the manual Prime flag onto AI drafts") : fail("Tinder shape exemplar leaked its Prime flag");
  const appearanceContract = w.ASCEND_DATA.creatures.every(c => typeof c.appearance === "string" && typeof c.image_prompt === "string" && typeof c.portrait_image_prompt === "string" && typeof c.detailed_image_prompt === "string") && w.ASCEND_DATA.schemas.creatures.items.required.includes("appearance") && ["image_prompt","portrait_image_prompt","detailed_image_prompt"].every(k => w.ASCEND_DATA.schemas.creatures.items.properties[k]?.type === "string");
  appearanceContract ? ok("all seed creatures and schema include factual Appearance and three independent artwork prompt fields") : fail("species visual prompt field contract missing");
  w.ASCEND_DATA.schemas.creatures.items.properties.species_titles?.type === "array" && w.ASCEND_DATA.schemas.creatures.items.properties.species_titles.items?.type === "string"
    ? ok("species epithets have an optional string-array field in the creature schema") : fail("species title field is missing from the creature schema");
  const appearancePrompt = w.__rearrangeTest.appearanceImagePrompt("Rotting Goblin");
  const appearanceKin = w.__rearrangeTest.relatedSpeciesForAppearance("Rotting Goblin");
  appearanceKin.length > 0 ? ok("appearance context includes related evolution kin") : fail("appearance kin comparison context missing");
  const questionPrompt = w.__rearrangeTest.appearanceQuestionsPrompt("Rotting Goblin");
  questionPrompt.includes("related_species") && questionPrompt.includes("anatomy and body structure") ? ok("guided appearance interview uses kin context and prioritized detail order") : fail("guided appearance interview prompt incomplete");
  const profilePrompt = w.__rearrangeTest.appearanceDraftPrompt("Rotting Goblin", [{question:"What differs?",answer:"Short forearms and broad ribcage."}]);
  profilePrompt.includes('"appearance"') && !profilePrompt.includes("image_prompt") && profilePrompt.includes("Short forearms") && profilePrompt.includes("140-190 words") && profilePrompt.includes("closest kin") ? ok("guided Appearance generation returns a detailed kin-aware physical reference only") : fail("appearance profile prompt contract incomplete");
  const appearanceResult = await w.__rearrangeTest.draftAppearanceProfile("Rotting Goblin", [], async () => JSON.stringify({appearance:"A compact goblinoid with a broad ribcage, short forearms, mottled olive hide, asymmetrical ears, a sloped brow, and coarse ridges along the shoulders."}));
  appearanceResult.appearance.includes("broad ribcage") ? ok("Appearance parser validates the physical description only") : fail("appearance profile parser failed");
  const promptSettings = w.__rearrangeTest.getPromptAspectSettings();
  const profileNames = w.__rearrangeTest.getPromptContextProfiles().map(p=>p.name);
  ["Strict Natural History","Fantasy Bestiary","Evolution-Focused","Artistic Interpretation"].every(name=>profileNames.includes(name)) && w.__rearrangeTest.getPromptProfileExport().schema===1
    ? ok("built-in reusable context profiles and separate profile export package are available") : fail("built-in profiles or profile export package missing");
  w.__rearrangeTest.setPromptAspectModeForTest("full","danger_rank","ignore","Rotting Goblin");
  const speciesOverride = w.__rearrangeTest.promptContextDataForTest("Rotting Goblin","full");
  !speciesOverride.explicitly_mention.danger_rank && !speciesOverride.influence_only.danger_rank && !speciesOverride.automatic.danger_rank
    ? ok("species-level context overrides take precedence over shared defaults") : fail("species-specific prompt override failed");
  w.__rearrangeTest.setPromptAspectModeForTest("full","danger_rank","influence","Rotting Goblin");
  const analysisContext = w.__rearrangeTest.promptContextDataForTest("Rotting Goblin","analysis");
  analysisContext.explicitly_mention.base_stats && analysisContext.explicitly_mention.defense_stats
    ? ok("Species Analysis context includes selected stats and defenses") : fail("analysis context defaults missing stats and defense data");
  const customAspect = w.__rearrangeTest.registerPromptCustomAspectForTest("Field Guide Notes","Author notes",["old_field_guide","legacy_notes"]);
  customAspect?.key && w.__rearrangeTest.getPromptAspectSettings().full[customAspect.key]==="ignore" && customAspect.aliases.includes("old_field_guide")
    ? ok("user-defined aspects register with safe Ignore defaults and named aliases") : fail("custom aspect registration or aliases failed");
  w.__rearrangeTest.setPromptAspectModeForTest("analysis",customAspect.key,"mention");
  w.__rearrangeTest.setPromptCustomValueForTest("Rotting Goblin","legacy_notes","The locals call it the Moss-Biter.");
  const aliasContext=w.__rearrangeTest.promptContextDataForTest("Rotting Goblin","analysis");
  aliasContext.explicitly_mention[customAspect.key]==="The locals call it the Moss-Biter."
    ? ok("custom aspect aliases resolve legacy species field names to the canonical context value") : fail("custom aspect alias did not resolve the prior field name");
  w.__rearrangeTest.setSpeciesTitlesForTest("Rotting Goblin",["Moss-Biter","Mire Stalker"]);
  const titleContext=w.__rearrangeTest.promptContextDataForTest("Rotting Goblin","analysis");
  titleContext.influence_only.species_titles?.includes("Moss-Biter")
    ? ok("species epithets are available as context without conflating specimen-earned titles") : fail("species epithets missing from selected prompt context");
  const irrelevantAppearanceContext = w.__rearrangeTest.promptContextDataForTest("Rotting Goblin", "appearance");
  !irrelevantAppearanceContext.explicitly_mention.diet && !irrelevantAppearanceContext.influence_only.diet && !irrelevantAppearanceContext.automatic.diet && !irrelevantAppearanceContext.influence_only.behavior
    ? ok("unconfigured aspects default to Ignore instead of silently entering prompt context") : fail("unconfigured prompt aspects were not safely excluded by default");
  const appearanceContext = w.__rearrangeTest.promptContextDataForTest("Rotting Goblin", "appearance");
  const bioContext = w.__rearrangeTest.promptContextDataForTest("Rotting Goblin", "bio");
  const fullContext = w.__rearrangeTest.promptContextDataForTest("Rotting Goblin", "full");
  promptSettings.appearance.danger_rank === "ignore" && promptSettings.appearance.tier === "ignore" && promptSettings.bio.danger_rank === "influence" && promptSettings.full.danger_rank === "influence" && promptSettings.portrait.danger_rank === "ignore"
    ? ok("prompt aspects use separate, prompt-specific Danger Rank and progression defaults") : fail("prompt context defaults do not preserve rank/tier/rarity distinctions");
  !appearanceContext.explicitly_mention.danger_rank && !appearanceContext.influence_only.danger_rank && !appearanceContext.automatic.danger_rank && bioContext.influence_only.danger_rank && fullContext.influence_only.danger_rank
    ? ok("Appearance excludes Danger Rank while Species Bio and Full Artwork can use it as influence only") : fail("Danger Rank was not filtered into the expected prompt context buckets");

  const rankDiff = w.__rearrangeTest.diffPromptVersionsForTest("line one\nold line","line one\nnew line");
  rankDiff.includes("- old line") && rankDiff.includes("+ new line")
    ? ok("prompt version comparison produces added and removed line markers") : fail("prompt version comparison failed to identify changed lines");
  const defensePrompt = w.__rearrangeTest.defenseStatsEstimatePromptForTest("Rotting Goblin");
  defensePrompt.includes("SELECTED TARGET-SPECIES CONTEXT") && !defensePrompt.includes("CREATURE TO ESTIMATE")
    ? ok("defense estimation uses selected target context rather than re-sending every raw target field") : fail("defense estimator bypasses context selection");
  w.__rearrangeTest.recordPromptHistoryForTest("analysis","Rotting Goblin","rank source prompt","{\"danger_rank\":\"C-Mid\"}",{},"shared","ecPowerEstimate");
  w.__rearrangeTest.buildSavePayload().promptContextHistory?.some(item=>item.type==="analysis"&&item.target_field==="ecPowerEstimate")
    ? ok("Analysis estimator output history preserves its destination panel") : fail("Analysis history target field was not persisted");
  const promptSave = w.__rearrangeTest.buildSavePayload();

  promptSave.promptAspectSettings?.full?.danger_rank === "influence" && promptSave.promptAspectSettings?.appearance?.danger_rank === "ignore"
    ? ok("prompt context preferences are included in workspace backups") : fail("prompt context preferences were omitted from workspace backup payload");
  w.__rearrangeTest.setPromptAspectModeForTest("full", "danger_rank", "ignore");
  const ignoredRankContext = w.__rearrangeTest.promptContextDataForTest("Rotting Goblin", "full");
  !ignoredRankContext.explicitly_mention.danger_rank && !ignoredRankContext.influence_only.danger_rank && !ignoredRankContext.automatic.danger_rank
    ? ok("Ignore removes an aspect from the generated prompt context entirely") : fail("Ignore mode still leaked the selected aspect into prompt context");
  w.__rearrangeTest.setPromptAspectModeForTest("full", "danger_rank", "mention");
  const mentionedRankContext = w.__rearrangeTest.promptContextDataForTest("Rotting Goblin", "full");
  mentionedRankContext.explicitly_mention.danger_rank
    ? ok("Mention mode places the selected aspect in the explicit context bucket") : fail("Mention mode did not create explicit context");
  w.__rearrangeTest.setPromptAspectModeForTest("full", "danger_rank", "influence");
  const unreviewedWarnings=w.__rearrangeTest.promptDataWarningsForTest("Rotting Goblin","full");
  unreviewedWarnings.some(x=>x.includes("has not been marked reviewed"))
    ? ok("prompt data warnings flag species without a source-review date") : fail("unreviewed source freshness warning missing");
  w.__rearrangeTest.setPromptReviewDateForTest("Rotting Goblin",new Date().toISOString());
  !w.__rearrangeTest.promptDataWarningsForTest("Rotting Goblin","full").some(x=>x.includes("has not been marked reviewed"))
    ? ok("marking source data reviewed clears the freshness warning") : fail("source-review date failed to clear the freshness warning");
  const bioPrompt = w.__rearrangeTest.speciesBioPrompt("Rotting Goblin");
  bioPrompt.includes("140-190 words") && bioPrompt.includes("natural-history") && bioPrompt.includes("habitat") ? ok("Species Bio generator requests longer natural history") : fail("Species Bio prompt contract incomplete");
  const fullArtPrompt = w.__rearrangeTest.artworkPromptPrompt("Rotting Goblin","full");
  const portraitPrompt = w.__rearrangeTest.artworkPromptPrompt("Rotting Goblin","portrait");
  const detailedArtPrompt = w.__rearrangeTest.artworkPromptPrompt("Rotting Goblin","detailed");
  fullArtPrompt.includes("full-body") && portraitPrompt.includes("close portrait") && detailedArtPrompt.includes("environmental natural-history scene") ? ok("three artwork prompts use distinct compositions") : fail("artwork prompt roles are insufficiently separated");
  const parsedPortrait = w.__rearrangeTest.parseArtworkPrompt("A close bust portrait emphasizing the Rotting Goblin's sloped brow, asymmetrical ears, coarse shoulder ridges, mottled olive hide, and amber eyes. The framing keeps the head shape visible and uses a softly muted background with no text, labels, or watermark.");
  parsedPortrait.includes("sloped brow") ? ok("artwork prompt parser validates independent prompt text") : fail("artwork prompt parser failed");
  const legacyAppearance = {species:"Legacy",tier:1,base_stats:{},defense_stats:{},appearance:""};
  w.__rearrangeTest.migrateAppearanceForTest(legacyAppearance);
  legacyAppearance.image_prompt === "" && legacyAppearance.portrait_image_prompt === "" && legacyAppearance.detailed_image_prompt === "" ? ok("legacy records migrate all three artwork prompts to empty strings") : fail("legacy artwork prompt migration failed");
  appearancePrompt.includes("Rotting Goblin") && appearancePrompt.includes("Full-body creature reference") && appearancePrompt.includes("no watermark") ? ok("appearance image prompt includes subject and safe composition constraints") : fail("appearance image prompt incomplete");
  let appearanceDraftPrompt = "";
  const appearanceDraft = await w.__rearrangeTest.draftAppearanceText("Rotting Goblin", async p => { appearanceDraftPrompt = p; return "```text\\nA broad-shouldered goblin with moss-green hide and amber eyes.\\n```"; });
  appearanceDraft.includes("broad-shouldered goblin") && appearanceDraftPrompt.includes("silhouette") ? ok("appearance AI draft helper returns clean text with visual guidance") : fail("appearance AI draft helper failed");
  const powerEstimate = w.__rearrangeTest.parsePowerEstimate('```json\\n{"danger_rank":"B-High","rationale":"strong defenses and burst damage","confidence":"high"}\\n```');
  powerEstimate.danger_rank === "B-High" && powerEstimate.confidence === "high" ? ok("AI power estimate parser validates and normalizes rank output") : fail("power estimate parser failed: " + JSON.stringify(powerEstimate));
  let invalidPowerEstimateRejected = false; try { w.__rearrangeTest.parsePowerEstimate({ danger_rank:"Z-God" }); } catch (e) { invalidPowerEstimateRejected = true; }
  invalidPowerEstimateRejected ? ok("AI power estimate rejects unsupported rank values") : fail("AI power estimate accepted an invalid rank");
  const localModelPicks = w.__rearrangeTest.recommendTinderModels(["llama3.2:3b","qwen3:32b","custom-model"], "ollama");
  localModelPicks.length === 2 && localModelPicks[0].name === "qwen3:32b" && localModelPicks.every(x => ["qwen3:32b","llama3.2:3b","custom-model"].includes(x.name)) ? ok("local model recommendations rank only installed models") : fail("local model recommendations incorrect: " + JSON.stringify(localModelPicks));
  const webModelPicks = w.__rearrangeTest.recommendTinderModels(["gpt-4.1","small-fast-model"], "web");
  webModelPicks[0]?.name === "gpt-4.1" ? ok("web model recommendations use provider-aware family heuristics") : fail("web model recommendation incorrect");
  const nearestSkills = w.__rearrangeTest.nearestCatalogRecords("skill", w.ASCEND_DATA.skills[0]);
  nearestSkills.length === 3 ? ok("skill estimate selects the three nearest catalogue peers") : fail("skill estimate did not select three peers");
  const tinderCompanionHtml = w.__rearrangeTest.tinderOtherCardHtml({kind:"skill",rec:w.ASCEND_DATA.skills[0],companionOf:"Goblin"});
  tinderCompanionHtml.includes("btnTinderEstimate") && tinderCompanionHtml.includes("companion record for") ? ok("Tinder companion cards offer the same review-first AI estimate") : fail("Tinder companion estimate action missing");
  $("btnTinder").click(); await sleep(40);
  $("#tinderModelAdvice").textContent.includes("ollama pull qwen3:8b") ? ok("local model advice includes optional Ollama pull hints") : fail("Ollama pull hints missing from Tinder advice");
  $("#tinderProvider").value = "web"; $("#tinderProvider").dispatchEvent(new w.Event("change", { bubbles:true })); await sleep(40);
  !$("#tinderModelAdvice").textContent.includes("ollama pull") ? ok("switching to a web provider removes local-only pull hints") : fail("local pull hints remained on the web provider");
  $("#tinderProvider").value = "ollama"; $("#tinderProvider").dispatchEvent(new w.Event("change", { bubbles:true })); await sleep(40);
  $("btnCloseModal").click(); await sleep(30);

  // family tree jump button works (bindEntryButtons)
  const jump = $("inspectorContent").querySelector(".btn-jump-species");
  if (jump) { jump.click(); await sleep(30); ok("species cross-link jump works"); } else fail("no species jump button");

  // views
  $("btnViewCodex").click(); await sleep(30);
  d.querySelectorAll("#codexIndexList .codex-idx-btn").length > 0 ? ok("codex view renders") : fail("codex list empty");
  $("btnViewSkills").click(); await sleep(30);
  d.querySelectorAll("#skillsIndexList .skill-idx-btn").length === w.ASCEND_DATA.skills.length ? ok(`skills view renders ${w.ASCEND_DATA.skills.length} skills`) : fail("skills list wrong");
  const selectedPrimeSkillId = w.__rearrangeTest.selectedSkillId();
  const skillPrimeToggle = d.getElementById("btnTogglePrimeSkill");
  if (skillPrimeToggle && selectedPrimeSkillId) {
    skillPrimeToggle.click(); await sleep(40);
    w.__rearrangeTest.getSkillRecord(selectedPrimeSkillId)?.prime_example === true
      ? ok("skill detail Prime button marks the selected skill as a curated example")
      : fail("skill Prime button did not update the selected skill");
    const primeCandidates = w.ASCEND_DATA.skills.filter(s => s.skill_id !== selectedPrimeSkillId);
    const primeOtherId = primeCandidates[0]?.skill_id, primeTargetId = primeCandidates[1]?.skill_id;
    w.__rearrangeTest.setPrimeSkillForTest(primeOtherId, true);
    w.__rearrangeTest.setPrimeSkillForTest(primeTargetId, true);
    const primeTarget = w.__rearrangeTest.getSkillRecord(primeTargetId);
    let capturedPrimePrompt = "";
    await w.__rearrangeTest.draftCatalogEstimate("skill", primeTarget, async prompt => {
      capturedPrimePrompt = prompt;
      return JSON.stringify({ record: { ...primeTarget, danger_rank: primeTarget.danger_rank || "F-Low" }, rationale: "curated prompt smoke", confidence: "high" });
    });
    const curatedSection = capturedPrimePrompt.split("CURATED PRIME SKILL EXAMPLES")[1]?.split("THREE NEAREST EXISTING RECORDS")[0] || "";
    curatedSection.includes(w.__rearrangeTest.getSkillRecord(primeOtherId).name) && !curatedSection.includes(primeTarget.name)
      ? ok("skill AI estimate prompt includes curated Prime examples and excludes the skill being estimated")
      : fail("skill AI estimate prompt omitted curated examples or included its own record");
    w.__rearrangeTest.setPrimeSkillForTest(primeOtherId, false);
    w.__rearrangeTest.setPrimeSkillForTest(primeTargetId, false);
    d.getElementById("btnTogglePrimeSkill")?.click(); await sleep(40);
    w.__rearrangeTest.saveStateLocal();
  } else fail("skill detail Prime button is missing");
  $("btnViewEquip").click(); await sleep(30);
  d.querySelectorAll("#equipIndexList .eq-idx-btn").length === w.ASCEND_DATA.equipment.length ? ok(`equipment view renders ${w.ASCEND_DATA.equipment.length} items`) : fail("equipment list wrong");
  $("btnViewFallen").click(); await sleep(30);
  d.querySelectorAll("#fallenGrid .fallen-card").length > 0 ? ok("fallen gallery renders") : fail("fallen gallery empty");
  $("btnViewWeb").click(); await sleep(30);

  // Data Health lint
  $("btnToolsMenu").click(); await sleep(20);
  !$("#toolsMenuPanel").classList.contains("hidden") ? ok("Tools menu opens with tool buttons") : fail("Tools menu did not open");
  $("btnLint").click(); await sleep(30);
  $("#toolsMenuPanel").classList.contains("hidden") ? ok("menu closes after picking a tool") : fail("menu stayed open after tool click");
  const lintTxt = $("modalBody").textContent;
  if (lintTxt.includes("errors") || lintTxt.includes("All clear")) ok("Data Health modal opens"); else fail("lint modal missing");
  $("btnCloseModal").click();

  // Simulator
  $("btnSimulator").click(); await sleep(30);
  if ($("simResults") && $("simResults").children.length > 0) ok("simulator evaluates paths (" + $("simResults").children.length + ")"); else fail("simulator results empty");
  $("btnCloseModal").click();

  // Map is portalled out of the scrolling header so the dropdown cannot be clipped by the web.
  $("btnMapMenu").click(); await sleep(20);
  const mapPanel = $("mapMenuPanel");
  mapPanel?.parentElement === d.documentElement &&
    mapPanel.classList.contains("hdr-menu-portal") &&
    !mapPanel.classList.contains("hidden") &&
    mapPanel.style.position === "fixed" &&
    $("btnMapMenu").getAttribute("aria-expanded") === "true"
    ? ok("Map dropdown opens as a viewport-level overlay")
    : fail("Map dropdown is still trapped inside the scrolling header");
  d.body.dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
  await sleep(20);
  mapPanel?.classList.contains("hidden") &&
    $("btnMapMenu").getAttribute("aria-expanded") === "false"
    ? ok("Map dropdown closes cleanly on outside click")
    : fail("Map dropdown did not close after outside click");

  // search (debounced)
  const si = $("searchInput");
  si.value = "gobln";
  si.dispatchEvent(new w.Event("input", { bubbles: true }));
  await sleep(400);
  const filtered = d.querySelectorAll("#nodesLayer .web-node").length;
  filtered > 0 && filtered < 63 ? ok(`fuzzy search "gobln" matches ${filtered} creatures`) : fail(`fuzzy search unexpected: ${filtered}`);
  si.value = ""; si.dispatchEvent(new w.Event("input", { bubbles: true })); await sleep(300);

  // new creature + undo/redo
  $("btnAddCreature").click(); await sleep(30);
  $("ncName").value = "Test Wyvern";
  $("btnConfirmNewCreature").click(); await sleep(30);
  if ([...d.querySelectorAll(".web-node")].some(n => n.dataset.species === "Test Wyvern")) ok("new creature created"); else fail("creature not created");
  $("btnUndoShift").click(); await sleep(30);
  if (![...d.querySelectorAll(".web-node")].some(n => n.dataset.species === "Test Wyvern")) ok("undo removes creature"); else fail("undo failed");
  $("btnRedoShift").click(); await sleep(30);
  if ([...d.querySelectorAll(".web-node")].some(n => n.dataset.species === "Test Wyvern")) ok("redo restores creature"); else fail("redo failed");
  $("btnUndoShift").click(); await sleep(30);

  // localStorage autosave and visible save-recovery behavior
  let ls = null, lsErr = null;
  try { ls = w.localStorage; } catch (e) { lsErr = e; }
  if (!ls) {
    ok("localStorage unavailable on file: origin in jsdom — storage-specific assertions skipped" + (lsErr ? " (SecurityError)" : ""));
  } else {
    ls.getItem("ascend_bestiary_v4") ? ok("state autosaved to localStorage") : fail("no localStorage save");
    const originalSetItem = ls.setItem;
    ls.setItem = () => { throw new Error("simulated quota exceeded"); };
    w.indexedDB = undefined;
    w.__rearrangeTest.saveStateLocal();
    await sleep(20);
    const failedSave = w.__rearrangeTest.saveStatus();
    failedSave.dirty && failedSave.indicator.includes("Save failed") && !d.getElementById("btnSaveRecovery").hidden
      ? ok("autosave failure stays dirty and exposes a visible recovery action")
      : fail("autosave failure was incorrectly marked saved or recovery action missing: " + JSON.stringify(failedSave));
    d.getElementById("btnSaveRecovery").click(); await sleep(25);
    d.getElementById("modalBody").textContent.includes("latest edits are not fully saved") && d.getElementById("btnSaveRecoveryExport")
      ? ok("save recovery modal explains the failure and offers a JSON export")
      : fail("save recovery modal did not expose actionable guidance");
    Object.defineProperty(w.URL, "createObjectURL", { configurable: true, value: () => "blob:recovery-test" });
    Object.defineProperty(w.URL, "revokeObjectURL", { configurable: true, value: () => {} });
    d.getElementById("btnSaveRecoveryExport").click(); await sleep(20);
    JSON.parse(w.__rearrangeTest.getRecoveryPayload()).creatures.length
      ? ok("recovery export action builds a complete workspace JSON backup")
      : fail("recovery export did not produce a complete JSON backup");
    d.getElementById("btnSaveRecoveryClose").click(); await sleep(20);

    ls.setItem = originalSetItem;
    const fakeDb = {
      objectStoreNames: { contains: () => true },
      transaction: () => {
        const tx = { objectStore: () => ({ put: () => setTimeout(() => tx.oncomplete && tx.oncomplete(), 0) }) };
        return tx;
      },
      close: () => {}
    };
    w.indexedDB = { open: () => { const req = { result: fakeDb }; setTimeout(() => req.onsuccess && req.onsuccess(), 0); return req; } };
    ls.setItem = () => { throw new Error("simulated localStorage disabled"); };
    w.__rearrangeTest.saveStateLocal();
    await sleep(40);
    const databaseSave = w.__rearrangeTest.saveStatus();
    !databaseSave.dirty && databaseSave.indicator.includes("browser database") && !databaseSave.error
      ? ok("IndexedDB fallback is only reported saved after transaction completion")
      : fail("IndexedDB fallback did not confirm its successful transaction: " + JSON.stringify(databaseSave));
    ls.setItem = originalSetItem;
    w.indexedDB = undefined;
    w.__rearrangeTest.saveStateLocal();
    await sleep(30);
    const recoveredSave = w.__rearrangeTest.saveStatus();
    !recoveredSave.dirty && recoveredSave.indicator.includes("Saved locally")
      ? ok("restoring browser storage and retrying clears the save warning")
      : fail("save retry did not clear the prior failure: " + JSON.stringify(recoveredSave));
  }

  // theme toggle
  $("btnThemeToggle").click(); await sleep(30);
  if (d.documentElement.classList.contains("light")) ok("light theme toggles"); else fail("theme toggle failed");
  $("btnThemeToggle").click();

  // prompts modal: usage guide cards, equipment title, rules baked into copies
  $("btnPrompts").click(); await sleep(30);
  const tplBtns = [...d.querySelectorAll(".btn-copy-template")];
  tplBtns.length >= 6 ? ok(`prompt template copy buttons render (${tplBtns.length})`) : fail("prompt template buttons missing");
  const tplDetails = [...d.querySelectorAll("#modalBody details")];
  tplDetails.length >= 7 ? ok(`prompt template cards render (${tplDetails.length})`) : fail("prompt template cards missing: " + tplDetails.length);
  const modalText = $("modalBody").textContent;
  modalText.includes("Give the LLM these files") && modalText.includes("equipment.json") ? ok("prompt usage guide shows makes/files/how per template") : fail("prompt usage guide missing");
  const eqCard = tplDetails.find(dd => dd.textContent.includes("equipment.json") && dd.querySelector(".btn-copy-template"));
  eqCard ? ok("equipment template card shows full title") : fail("equipment template card missing");
  modalText.includes("OUTPUT CONTRACT") && modalText.includes("Salvage a chatty reply") ? ok("prompts carry strict output contract + salvage tool present") : fail("output contract / salvage tool missing");
  modalText.includes("YOUR TASK") && modalText.includes("DO NOT ASK QUESTIONS") && modalText.includes("Do NOT ask clarifying questions") ? ok("every template copy leads with a one-shot task header (no-questions sandwich)") : fail("task header / no-questions clause missing");
  const frIn = d.querySelector("#fixReplyInput");
  if (frIn) {
    frIn.value = "Here is an analysis of your dataset... it is very rich.\n```json\n" + JSON.stringify(w.ASCEND_DATA.creatures[0], null, 1) + "```\nLet me know if you want more patterns!";
    d.querySelector("#btnFixReplyRun").click(); await sleep(20);
    const frOut = d.querySelector("#fixReplyOut").textContent;
    frOut.includes("Valid creature") ? ok("salvage tool extracts + validates JSON from a chatty reply") : fail("salvage tool failed: " + frOut.slice(0, 80));
  } else fail("salvage tool textarea missing");
  $("btnCloseModal").click(); await sleep(30);
  if ($("btnCopyLiveE")) ok("live equipment prompt button exists"); else fail("no live equipment prompt button");
  $("btnCloseModal").click(); await sleep(30);
  $("btnTrainingData").click(); await sleep(30);
  $("tdStrict") && $("tdStrict").checked ? ok("JSON-or-nothing strict toggle present (default on)") : fail("tdStrict toggle missing");
  $("btnCloseModal").click(); await sleep(30);
  w.promptRulesBlockForTest ? (() => {
    const blk = w.promptRulesBlockForTest();
    blk.includes("WORLD-RULE LOCK") && blk.includes("data/creatures.json") && blk.includes("wild vs raised") ? ok("prompt rules block baked (rules + file refs)") : fail("prompt rules block incomplete");
  })() : fail("promptRulesBlock not exposed for test");
  $("btnCloseModal").click(); await sleep(30);

  const openTool = async (btnId, checkFn, tries = 3) => {
    for (let i = 0; i < tries; i++) {
      $(btnId).click(); await sleep(60);
      if (checkFn()) return true;
      $("btnCloseModal").click(); await sleep(30);
    }
    return false;
  };

  // stat analytics modal (coverage matrix, clusters, chains)
  const t0 = Date.now();
  (await openTool("btnAnalytics", () => d.querySelectorAll("#modalBody table tbody tr").length >= 10 && ($("#modalBody") && $("#modalBody").textContent.includes("Near-Duplicate") && $("#modalBody").textContent.includes("Balance Report"))))
    ? ok("stat analytics: coverage matrix + clusters + near-dup render") : fail("stat analytics modal broken");

  // play tools: encounter roll + team analysis
  if (await openTool("btnPlayTools", () => !!$("#btnRollEnc"))) {
    $("#btnRollEnc").click(); await sleep(30);
    if ($("#encResult") && $("#encResult").children.length >= 1) ok("encounter generator rolls " + $("#encResult").children.length + " creatures"); else fail("encounter generator empty");
    if ($("#tbResult") && ($("#tbResult").textContent.includes("Livable") || $("#tbResult").textContent.includes("blind spots"))) ok("team builder analyzes duo"); else fail("team builder: " + ($("#tbResult") ? $("#tbResult").textContent.slice(0, 60) : "no output"));
  } else fail("play tools modal broken");
  $("btnCloseModal").click(); await sleep(30);

  // monster tinder (Ollama direct) with mocked fetch
  const draft = { species: "Tinder Test Wraith", tier: 2, rarity: "Rare", danger_rank: "C", tags: ["spectral"], climate: { temp_min_c: -5, temp_max_c: 25, zone: "Chill fog" }, base_stats: { STR: 10, DEX: 12, AGI: 11, CON: 9, END: 8, INT: 7, WIS: 6, WIL: 9, PER: 10, CHA: 5, LCK: 4, ARC: 14, MaxHealth: 80, MaxStamina: 60, MaxMana: 40 }, defense_stats: {}, species_skills: [], tool_use: { capability: "None", max_complexity: "" }, flavor_bio: "A smoke-thin draft of a wraith." };
  const companionSkill = { skill_id: "wraith_touch", name: "Wraith Touch", activation: "Active", tags: ["Cursed", "Active"], max_level: 5, milestone_evolution: null, effort_trigger: "Land 20 touches on weakened foes", prerequisites: [], effect: "Chills the target's blood on contact.", stat_buffs: { flat: {}, percent: {} }, damage_types: ["Void"], base_power: 28, cost: "12 Stamina", status_buildup: { Curse: 15 } };
  const companionEquip = { equip_id: "wraith_veil", name: "Veil of the Wraith", slot: "Armor", damage_types: [], physical_damage: 0, elemental_damage: {}, status_buildup: {}, defense_bonuses: { "Void DEF": 18, "Holy DEF": -6 }, notes: "Combat armor only — does NOT count toward evolution requirements." };
  let tinderCalls = 0, tinderLastPrompt = "", tinderWebAuth = "";
  w.fetch = async (url, opts) => {
    const u = String(url);
    if (u.includes("/api/tags")) return { ok: true, status: 200, json: async () => ({ models: [{ name: "test-model:latest" }] }) };
    if (u.includes("/models")) return { ok: true, status: 200, json: async () => ({ data: [{ id: "cloud-model-1" }, { id: "cloud-model-2" }] }) };
    if (u.includes("/chat/completions")) {
      tinderCalls++;
      const wbody = opts && opts.body ? JSON.parse(opts.body) : {};
      tinderLastPrompt = wbody.messages ? wbody.messages[0].content : "";
      tinderWebAuth = opts && opts.headers ? (opts.headers.Authorization || "") : "";
      return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: JSON.stringify(Object.assign({}, draft, { species: "Cloud Draft Mantis" })) } }] }) };
    }
    if (u.includes("/api/chat")) {
      tinderCalls++;
      tinderLastPrompt = opts && opts.body ? JSON.parse(opts.body).messages[0].content : "";
      if (tinderLastPrompt.includes("THE 10 CARDS")) {
        return { ok: true, status: 200, json: async () => ({ message: { content: JSON.stringify({ odd_one: "Goblin", reason: "TINDER-ODD-REASON: power sits far outside its danger band.", fix: Object.assign({}, draft, { species: "Tinder Test Wraith" }) }) } }) };
      }
      if (tinderLastPrompt.includes("Enrich or revise")) {
        const pasted = tinderLastPrompt.match(/Input creature JSON to update:\n(\{[\s\S]*?\n\})/);
        const cur = pasted ? JSON.parse(pasted[1]) : draft;
        const upd = JSON.parse(JSON.stringify(cur));
        upd.flavor_bio = "UPD-MERGED-BIO: deepened by the local model.";
        upd.base_stats.STR = (Number(upd.base_stats?.STR) || 0) + 3;
        globalThis.__updSpecies = upd.species;
        return { ok: true, status: 200, json: async () => ({ message: { content: JSON.stringify(upd) } }) };
      }
      if (tinderLastPrompt.includes("Create ONE new evolution path") && tinderLastPrompt.includes("YOUR TASK")) return { ok: true, status: 200, json: async () => ({ message: { content: JSON.stringify({ node_id: "tinder_test_path", source_species: "Goblin", target_species: "Hobgoblin", path_tags: ["Humanoid"], required_quota: 3, priority: 60, dojo_locked: false, requirements: { level: 5, combat_stats: { DEX: ">= 16" }, care_stats: { discipline: ">= 16" }, battles: { battles_won: 8, battles_total: 11, win_rate: 0.5 }, skills: ["archery"], special_conditions: ["survived_100_losses"], environment: "ancient_forest", time_of_day: "any", item_trigger: null, defense_stats: {} }, variant_flags: { is_variant: true, is_class_variant: true, is_bad_evolution: false, is_secret: false, blessing_required: false, blessing_patron: "none", rare_species: false, gender_role: "neutral" }, stat_bonuses: { DEX: 4 }, evolution_lore: "TINDER-TEST-LORE: practiced bowcraft before committing.", alternative_evolutions: ["goblin_to_hobgoblin"] }) } }) };
      if (tinderLastPrompt.includes("data/skills.json") && tinderLastPrompt.includes("YOUR TASK")) return { ok: true, status: 200, json: async () => ({ message: { content: JSON.stringify({ skill_id: "tinder_test_skill", name: "Tinder Test Skill", activation: "Active", base_power: 40, cost: { stamina: 10 }, damage_types: ["slash"], stat_buffs: {}, status_buildup: {}, prerequisites: [] }) } }) };
      if (tinderCalls === 1) return { ok: true, status: 200, json: async () => ({ message: { content: JSON.stringify({ creature: draft, new_skills: [companionSkill], new_equipment: [companionEquip] }) } }) };
      return { ok: true, status: 200, json: async () => ({ message: { content: JSON.stringify(Object.assign({}, draft, { species: "Tinder Test Golem" })) } }) };
    }
    return { ok: false, status: 404, json: async () => ({}) };
  };
  if (await openTool("btnTinder", () => !!$("#tinderStage") && String($("#tinderDot").textContent).includes("connected"))) {
    tinderCalls >= 1 ? ok("tinder connects + auto-generates first suggestion") : fail("tinder did not generate after connect");
    await sleep(120);
    String($("#tinderBacklogLine").textContent).includes("3 ready") ? ok("companion records queue AHEAD of the creature (deck = 3)") : fail("companion records not queued: " + $("#tinderBacklogLine").textContent);
    $("#modalBody").textContent.includes("wraith_touch") && $("#modalBody").textContent.includes("companion record for") ? ok("new skill card comes FIRST with companion tag") : fail("companion skill card missing");
    tinderLastPrompt.includes("SKILLS CATALOGUE") && tinderLastPrompt.includes("SKILL BLUEPRINT") && tinderLastPrompt.includes("EQUIPMENT BLUEPRINTS") ? ok("creature prompt carries skills catalogue + skill/equipment blueprints") : fail("creature prompt missing catalogue/blueprints");
    const tplOpts = d.querySelectorAll("#tinderTpl option").length;
    tplOpts >= 10 ? ok(`tinder template picker lists ${tplOpts - 1} prompt-pack templates + built-in`) : fail("tinder template picker missing");
    $("#btnTinderApprove").click(); await sleep(60);
    $("btnViewSkills").click(); await sleep(30);
    const skAfterCompanion = d.querySelectorAll("#skillsIndexList .skill-idx-btn").length;
    skAfterCompanion === w.ASCEND_DATA.skills.length + 1 ? ok(`companion skill approves into skills.json (${w.ASCEND_DATA.skills.length} → ${skAfterCompanion})`) : fail("companion skill merge failed");
    $("btnCloseModal").click(); await sleep(30);
    (await openTool("btnTinder", () => !!$("#btnTinderApprove")));
    $("#btnTinderApprove").click(); await sleep(60);
    $("btnCloseModal").click(); await sleep(30);
    $("btnViewEquip").click(); await sleep(30);
    const eqAfterCompanion = d.querySelectorAll("#equipIndexList .eq-idx-btn").length;
    eqAfterCompanion === w.ASCEND_DATA.equipment.length + 1 ? ok(`companion equipment approves into equipment.json (${w.ASCEND_DATA.equipment.length} → ${eqAfterCompanion})`) : fail("companion equipment merge failed");
    $("btnCloseModal").click(); await sleep(30);
    (await openTool("btnTinder", () => !!$("#btnTinderApprove")));
    $("#modalBody").textContent.includes("Tinder Test Wraith") ? ok("creature card comes last + renders species draft + radar + stats") : fail("tinder card missing draft");
    $("#modalBody").querySelectorAll(".radar-profile-set .radar-group-chart").length === 3 ? ok("Tinder creature preview retains all three stat radars") : fail("Tinder preview radar groups incomplete");
    $("#modalBody").textContent.includes("Species Intel") && $("#modalBody").textContent.includes("Physical DEF") ? ok("tinder creature card is the full inspector render (entry + species intel incl. defenses)") : fail("tinder card not inspector-parity");
    $("#btnTinderApprove").click(); await sleep(60);
    $("btnViewWeb").click(); await sleep(30);
    [...d.querySelectorAll(".web-node")].some(n => n.dataset.species === "Tinder Test Wraith")
      ? ok("tinder approve adds species to web (undoable)") : fail("tinder approve did not add species");
    const tplSel = $("#tinderTpl");
    const skillTplOpt = [...tplSel.options].find(o => o.textContent.toLowerCase().includes("skill"));
    tplSel.value = skillTplOpt.value;
    tplSel.dispatchEvent(new w.Event("change", { bubbles: true }));
    await sleep(120);
    tinderLastPrompt.includes("YOUR TASK") && tinderLastPrompt.includes("data/skills.json") && tinderLastPrompt.includes("AUTO-ATTACHED LIVE FILES") ? ok("template roll sends full prompt sandwich + live auto-attach") : fail("template prompt sandwich missing");
    $("#btnTinderApprove").click(); await sleep(30);
    $("btnViewSkills").click(); await sleep(30);
    d.querySelectorAll("#skillsIndexList .skill-idx-btn").length === skAfterCompanion + 1 ? ok("tinder template approve merges skill record") : fail("template skill merge failed");
    const evoOpt = [...tplSel.options].find(o => o.textContent.includes("Evolution Path"));
    tplSel.value = evoOpt.value;
    tplSel.dispatchEvent(new w.Event("change", { bubbles: true }));
    await sleep(250);
    const evoStage = $("#tinderStage");
    evoStage.textContent.includes("Evolution path") && evoStage.textContent.includes("Goblin") && evoStage.textContent.includes("Hobgoblin") && evoStage.textContent.includes("Quota: meet") && evoStage.textContent.includes("TINDER-TEST-LORE")
      ? ok("evolution draft renders rich path card (source → target, quota, lore)") : fail("evolution card still raw JSON");
    !evoStage.querySelector("pre") ? ok("non-creature tinder cards no longer show raw JSON") : fail("raw JSON pre still rendered");
    $("#btnTinderReject").click(); await sleep(60);
    const updaterOpt = [...tplSel.options].find(o => o.textContent.includes("Card Updater"));
    tplSel.value = updaterOpt.value;
    tplSel.dispatchEvent(new w.Event("change", { bubbles: true }));
    await sleep(150);
    $("#modalBody").textContent.includes("Update draft") ? ok("duplicate-name draft shows update banner") : fail("update banner missing");
    $("#btnTinderApprove").click(); await sleep(30);
    $("#modalBody").textContent.includes("Merge draft into existing species") && $("#modalBody").textContent.includes("Keep current") && $("#modalBody").textContent.includes("Use new") ? ok("approve opens side-by-side merge menu") : fail("merge menu missing");
    const bioRow = [...d.querySelectorAll("#tinderStage .bg-\\[\\#111726\\]")].find(rw => rw.textContent.includes("flavor_bio"));
    const keepRadio = bioRow && bioRow.querySelector('input[value="keep"]');
    if (keepRadio) { keepRadio.checked = true; keepRadio.dispatchEvent(new w.Event("change", { bubbles: true })); ok("flavor_bio set to Keep current in merge menu"); }
    else fail("merge menu has no keep radio for flavor_bio");
    const webNodesBefore = d.querySelectorAll("#nodesLayer .web-node").length;
    $("#btnTinderMergeApply").click(); await sleep(60);
    $("btnViewWeb").click(); await sleep(30);
    d.querySelectorAll("#nodesLayer .web-node").length === webNodesBefore ? ok("merge updated in place (no species added)") : fail("merge changed species count");
    d.getElementById("inspectorContent").textContent.includes("UPD-MERGED-BIO") ? fail("kept flavor_bio was overwritten by draft") : ok("merge honors Keep current (bio unchanged)");
    d.getElementById("inspectorContent").textContent.includes("STR") ? ok("stat fields present after selective merge (stat rows applied separately)") : fail("inspector missing stats after merge");
    const locBtn = d.getElementById("btnTinderLocate");
    locBtn ? ok("deck line offers show-on-map for the last approved species") : fail("locate link missing");
    if (locBtn) { locBtn.click(); await sleep(60); }
    d.getElementById("modalBackdrop").classList.contains("hidden") ? ok("show-on-map closes the tinder modal") : fail("locate did not close modal");
    d.getElementById("breadcrumbs").textContent.includes(globalThis.__updSpecies) && d.getElementById("webStage").style.transform ? ok("show-on-map selects the species and centers the web") : fail("locate did not select species");

    // balance mode: checkbox targets the selected card, prompt asks for a band-fitting rebalance
    $("btnTinder").click(); await sleep(30);
    $("btnCloseModal").click(); await sleep(30);
    (await openTool("btnTinder", () => !!$("#btnTinderApprove")));
    const balBox = $("#tinderBalance"), rndBox = $("#tinderRandomTarget");
    balBox && rndBox ? ok("tinder has balance mode + random-target checkboxes") : fail("balance checkboxes missing");
    if (balBox) {
      balBox.checked = true; balBox.dispatchEvent(new w.Event("change", { bubbles: true }));
      await sleep(150);
      tinderLastPrompt.includes("Rebalance the ONE existing monster") && tinderLastPrompt.includes("=== TARGET BAND") && tinderLastPrompt.includes("POWER LADDER")
        ? ok("balance prompt carries band target + derived power ladder") : fail("balance prompt malformed: " + tinderLastPrompt.slice(0, 120));
      $("btnTinderReject").click(); await sleep(60);
      rndBox.checked = true; rndBox.dispatchEvent(new w.Event("change", { bubbles: true }));
      await sleep(150);
      tinderLastPrompt.includes("=== CREATURE TO REBALANCE ===") ? ok("random-target balance draft generated") : fail("random target balance draft missing");
      balBox.checked = false; balBox.dispatchEvent(new w.Event("change", { bubbles: true }));
      await sleep(80);
    }
    // odd-one-out system review
    const oddBox = $("#tinderOdd");
    oddBox.checked = true; oddBox.dispatchEvent(new w.Event("change", { bubbles: true }));
    await sleep(250);
    tinderLastPrompt.includes("THE 10 CARDS") && tinderLastPrompt.includes("POWER LADDER") ? ok("odd-one-out prompt carries a 10-card sample + power ladder") : fail("odd prompt malformed: " + tinderLastPrompt.slice(0, 90));
    $("#tinderStage").textContent.includes("Odd one out: Goblin") && $("#tinderStage").textContent.includes("TINDER-ODD-REASON") ? ok("odd-one-out verdict card renders odd pick + reason + fix preview") : fail("odd verdict card missing");
    $("#btnTinderApprove").textContent.includes("Apply fix") ? ok("verdict approve button reads Apply fix") : fail("verdict approve label wrong");
    $("#btnTinderReject").click(); await sleep(80);
    oddBox.checked = false; oddBox.dispatchEvent(new w.Event("change", { bubbles: true }));
    await sleep(120);
    // web AI provider (OpenAI-compatible) switch
    const provSel = $("#tinderProvider");
    provSel.value = "web"; provSel.dispatchEvent(new w.Event("change", { bubbles: true }));
    await sleep(120);
    d.getElementById("tinderOllamaFields").hidden && !d.getElementById("tinderWebFields").hidden ? ok("provider switch shows web fields, hides ollama host") : fail("provider toggle did not swap field groups");
    $("#tinderWebBase").value = "https://api.test/v1";
    $("#tinderWebKey").value = "test-key-123";
    $("#btnTinderRefresh").click();
    await sleep(200);
    String($("#tinderDot").textContent).includes("connected") && $("#tinderModel").value === "cloud-model-1" ? ok("web AI provider connects via /models + fills the model list") : fail("web provider connect failed: " + $("#tinderDot").textContent);
    $("#tinderDeck").value = "5"; $("#tinderDeck").dispatchEvent(new w.Event("change", { bubbles: true }));
    await sleep(400);
    tinderWebAuth === "Bearer test-key-123" ? ok("web AI chat request carries the Bearer key") : fail("web AI request missing Authorization header");
    await sleep(300);
    d.getElementById("tinderBacklogLine").textContent.includes("Cloud Draft Mantis") || d.getElementById("tinderBacklogLine").textContent.includes("ready") ? ok("web AI draft generated through /chat/completions") : fail("web AI draft missing: " + d.getElementById("tinderBacklogLine").textContent);
    provSel.value = "ollama"; provSel.dispatchEvent(new w.Event("change", { bubbles: true }));
    await sleep(120);
    w.fetch = undefined;
    $("btnCloseModal").click(); await sleep(30);

    // danger-rank filter (header bar) hides out-of-rank nodes + their edges everywhere
    const rankSel = $("#filterRank");
    rankSel && rankSel.options.length === 9 && [...rankSel.options].some(o => o.value === "SSS") ? ok(`rank filter offers all 8 ranks + all (${rankSel.options.length} options)`) : fail("rank filter options wrong");
    const nodesAll = d.querySelectorAll(".web-node").length;
    rankSel.value = "F"; rankSel.dispatchEvent(new w.Event("change", { bubbles: true })); await sleep(80);
    d.querySelectorAll(".web-node").length === 0 ? ok("F rank filter empties the web (no F creatures yet)") : fail("F filter did not hide nodes");
    rankSel.value = "C"; rankSel.dispatchEvent(new w.Event("change", { bubbles: true })); await sleep(80);
    const nodesC = d.querySelectorAll(".web-node").length;
    nodesC > 0 && nodesC < nodesAll ? ok(`C rank filter narrows the web (${nodesAll} → ${nodesC})`) : fail("C filter did not narrow: " + nodesC);
    rankSel.value = "all"; rankSel.dispatchEvent(new w.Event("change", { bubbles: true })); await sleep(80);
    d.querySelectorAll(".web-node").length === nodesAll ? ok("clearing rank filter restores the full web") : fail("rank filter did not restore");

    // The same global danger-rank filter scopes both catalogue pages.
    $("btnViewSkills").click(); await sleep(50);
    const allSkillsLabel = $("skillsCountBadge").textContent;
    rankSel.value = "SSS"; rankSel.dispatchEvent(new w.Event("change", { bubbles: true })); await sleep(50);
    $("skillsCountBadge").textContent === "0 skills" ? ok("SSS header filter scopes the skills catalogue") : fail("SSS header filter did not scope skills");
    rankSel.value = "F"; rankSel.dispatchEvent(new w.Event("change", { bubbles: true })); await sleep(50);
    $("skillsCountBadge").textContent === allSkillsLabel ? ok("F header filter restores F-Low skills") : fail("F header filter did not restore skills");
    w.ASCEND_DATA.skills.every(x => x.danger_rank === "F-Low") ? ok("all legacy skills receive the F-Low placeholder rank") : fail("skill danger-rank defaults missing");
    $("btnAddSkill").click(); await sleep(40);
    const skRank = d.getElementById("skDangerRank");
    skRank && skRank.options.length === 24 && skRank.value === "F-Low" ? ok("skill editor offers 24 danger rank bands and defaults to F-Low") : fail("skill danger-rank editor missing or malformed");
    d.getElementById("btnSkillPowerEstimate") && d.querySelector("#skFlat [data-kv-add]") && d.querySelector("#skPct [data-kv-add]") && d.querySelector("#skStatus [data-kv-add]") && !d.querySelector("#skBuffWrap textarea")
      ? ok("skill editor replaces raw buff JSON with grouped stat, percent, and status menus")
      : fail("skill grouped bonus menus missing or raw JSON editor remains");
    w.fetch = async (url, opts) => ({ ok:true, status:200, json:async()=>({ message:{ content:JSON.stringify({ record:{ skill_id:"", name:"", danger_rank:"B-Mid", tags:["Weapon","Active"], max_level:5, milestone_evolution:null, effort_trigger:"Strike after a dodge", effect:"A measured test effect.", damage_types:["Physical - Slash"], base_power:47, cost:"16 Stamina", status_buildup:{ Bleed:12 }, stat_buffs:{flat:{"Physical DEF":4},percent:{AGI:3}} }, rationale:"nearby active weapon skills", confidence:"high" }) } }) });
    d.getElementById("btnSkillPowerEstimate").click(); await sleep(80);
    d.getElementById("skDangerRank").value === "B-Mid" && Number(d.getElementById("skPower").value) === 47 && d.getElementById("skEstimateStatus").textContent.includes("nearby active") && d.querySelector('#skFlat [data-kv-row] [data-kv-key]').value === "Physical DEF" && d.querySelector('#skPct [data-kv-row] [data-kv-key]').value === "AGI" && d.querySelector('#skStatus [data-kv-row] [data-kv-key]').value === "Bleed"
      ? ok("skill AI estimate populates the grouped editors for review")
      : fail("skill AI estimate did not fill grouped editor values");
    // Tags behave like committed Google Docs chips: Enter adds, duplicates collapse, and × removes.
    const tagInput = d.getElementById("skTagInput");
    tagInput.value = "Paralytic"; tagInput.dispatchEvent(new w.Event("input", { bubbles:true }));
    tagInput.dispatchEvent(new w.KeyboardEvent("keydown", { key:"Enter", bubbles:true, cancelable:true }));
    tagInput.value = "Paralytic"; tagInput.dispatchEvent(new w.Event("input", { bubbles:true }));
    tagInput.dispatchEvent(new w.KeyboardEvent("keydown", { key:"Enter", bubbles:true, cancelable:true }));
    d.querySelectorAll("#skTagChips [data-skill-tag]").length === 3 && d.getElementById("skTags").value.split(", ").filter(x=>x==="Paralytic").length === 1
      ? ok("skill tag editor adds chips on Enter and prevents duplicate tags")
      : fail("skill tag chips or duplicate prevention failed: " + d.getElementById("skTags").value);
    d.querySelector('#skTagChips [data-skill-tag="Paralytic"] [data-remove-skill-tag]').click();
    !d.getElementById("skTags").value.includes("Paralytic") ? ok("skill tag chip × removes the selected tag") : fail("removing a skill tag chip did not update the saved value");
    tagInput.value = "SmokeTag"; tagInput.dispatchEvent(new w.KeyboardEvent("keydown", { key:"Enter", bubbles:true, cancelable:true }));
    w.fetch = undefined;
    const clearMenu = rootId => {
      const root = d.getElementById(rootId);
      root.querySelector("[data-kv-rows]").innerHTML = '<div class="kv-empty">No bonuses yet.</div>';
      root.querySelector("[data-kv-error]")?.classList.add("hidden");
    };
    ["skFlat", "skPct", "skStatus"].forEach(clearMenu);
    const setMenuValue = (rootId, key, amount) => {
      const root = d.getElementById(rootId);
      root.querySelector("[data-kv-add]").click();
      const row = root.querySelector("[data-kv-rows] [data-kv-row]:last-child");
      row.querySelector("[data-kv-key]").value = key;
      row.querySelector("[data-kv-value]").value = String(amount);
    };
    d.getElementById("skName").value = "Buff Menu Smoke";
    d.getElementById("skAct").value = "Passive";
    d.getElementById("skAct").dispatchEvent(new w.Event("change", { bubbles:true }));
    setMenuValue("skFlat", "AGI", 2);
    setMenuValue("skFlat", "Physical DEF", 9);
    setMenuValue("skPct", "INT", 7);
    setMenuValue("skStatus", "Bleed", 25);
    d.getElementById("btnSaveSkill").click(); await sleep(80);
    const menuSkill = w.__rearrangeTest.getSkillRecord("buff_menu_smoke");
    menuSkill?.tags?.includes("SmokeTag") && menuSkill?.stat_buffs?.flat?.AGI === 2 && menuSkill?.stat_buffs?.flat?.["Physical DEF"] === 9 && menuSkill?.stat_buffs?.percent?.INT === 7 && menuSkill?.status_buildup?.Bleed === 25
      ? ok("skill menus save exact stat, defense, percent, and buildup values")
      : fail("skill menus did not preserve selected keys and amounts: " + JSON.stringify(menuSkill) + " · toast: " + d.getElementById("toastContainer").textContent + " · modal: " + d.getElementById("modalBody").textContent.slice(0, 220));
    $("btnUndoShift").click(); await sleep(50);
    !w.__rearrangeTest.getSkillRecord("buff_menu_smoke") ? ok("undo removes menu-created skill") : fail("undo did not restore skill catalogue after menu test");
    $("btnCloseModal").click(); await sleep(30);
    $("btnViewEquip").click(); await sleep(50);
    const allEquipLabel = $("equipCountBadge").textContent;
    rankSel.value = "SSS"; rankSel.dispatchEvent(new w.Event("change", { bubbles: true })); await sleep(50);
    $("equipCountBadge").textContent === "0 items" ? ok("SSS header filter scopes the equipment catalogue") : fail("SSS header filter did not scope equipment");
    rankSel.value = "F"; rankSel.dispatchEvent(new w.Event("change", { bubbles: true })); await sleep(50);
    $("equipCountBadge").textContent === allEquipLabel ? ok("F header filter restores F-Low equipment") : fail("F header filter did not restore equipment");
    w.ASCEND_DATA.equipment.every(x => x.danger_rank === "F-Low") ? ok("all legacy equipment receive the F-Low placeholder rank") : fail("equipment danger-rank defaults missing");
    $("btnAddEquip").click(); await sleep(40);
    const eqRank = d.getElementById("eqDangerRank");
    eqRank && eqRank.options.length === 24 && eqRank.value === "F-Low" ? ok("equipment editor offers 24 danger rank bands and defaults to F-Low") : fail("equipment danger-rank editor missing or malformed");
    d.querySelector("#eqDef [data-kv-add]") && d.querySelector("#eqEle [data-kv-add]") && d.querySelector("#eqStatus [data-kv-add]") && !d.querySelector("#eqDef textarea, #eqEle textarea, #eqStatus textarea")
      ? ok("equipment editor uses defense, elemental, and status pickers instead of JSON boxes")
      : fail("equipment grouped bonus menus missing or raw JSON editor remains: " + JSON.stringify({ def: !!d.querySelector("#eqDef"), defAdd: !!d.querySelector("#eqDef [data-kv-add]"), ele: !!d.querySelector("#eqEle"), eleAdd: !!d.querySelector("#eqEle [data-kv-add]"), status: !!d.querySelector("#eqStatus"), statusAdd: !!d.querySelector("#eqStatus [data-kv-add]"), raw: !!d.querySelector("#eqDef textarea, #eqEle textarea, #eqStatus textarea") }));
    w.fetch = async (url, opts) => ({ ok:true, status:200, json:async()=>({ message:{ content:JSON.stringify({ record:{ equip_id:"", name:"", slot:"Weapon", danger_rank:"A-High", damage_types:["Physical - Slash"], physical_damage:39, elemental_damage:{ Fire:8 }, status_buildup:{ Curse:13 }, defense_bonuses:{"VS Slash":5}, notes:"Peer-calibrated test item." }, rationale:"three comparable weapons", confidence:"medium" }) } }) });
    d.getElementById("btnEquipPowerEstimate").click(); await sleep(80);
    d.getElementById("eqDangerRank").value === "A-High" && Number(d.getElementById("eqPhy").value) === 39 && d.getElementById("eqEstimateStatus").textContent.includes("three comparable") && d.querySelector('#eqDef [data-kv-row] [data-kv-key]').value === "VS Slash" && d.querySelector('#eqEle [data-kv-row] [data-kv-key]').value === "Fire" && d.querySelector('#eqStatus [data-kv-row] [data-kv-key]').value === "Curse"
      ? ok("equipment AI estimate populates all grouped editors for review")
      : fail("equipment AI estimate did not fill grouped editor values");
    w.fetch = undefined;
    d.getElementById("eqName").value = "Menu Armor Smoke";
    d.getElementById("eqSlot").value = "Armor";
    ["eqDef", "eqEle", "eqStatus"].forEach(clearMenu);
    const addEquipValue = (rootId, key, amount) => {
      const root = d.getElementById(rootId);
      root.querySelector("[data-kv-add]").click();
      const row = root.querySelector("[data-kv-rows] [data-kv-row]:last-child");
      row.querySelector("[data-kv-key]").value = key;
      row.querySelector("[data-kv-value]").value = String(amount);
    };
    addEquipValue("eqDef", "VS Slash", 22);
    addEquipValue("eqEle", "Fire", 17);
    addEquipValue("eqStatus", "Curse", 31);
    d.getElementById("btnSaveEquip").click(); await sleep(80);
    const menuEquip = w.__rearrangeTest.getEquipmentRecord("menu_armor_smoke");
    menuEquip?.defense_bonuses?.["VS Slash"] === 22 && menuEquip?.elemental_damage?.Fire === 17 && menuEquip?.status_buildup?.Curse === 31
      ? ok("equipment menus save exact defense, element, and buildup values")
      : fail("equipment menus did not preserve selected keys and amounts: " + JSON.stringify(menuEquip) + " · toast: " + d.getElementById("toastContainer").textContent + " · modal: " + d.getElementById("modalBody").textContent.slice(0, 220));
    $("btnUndoShift").click(); await sleep(50);
    !w.__rearrangeTest.getEquipmentRecord("menu_armor_smoke") ? ok("undo removes menu-created equipment") : fail("undo did not restore equipment catalogue after menu test");
    $("btnCloseModal").click(); await sleep(30);

    // Creature defense and evolution requirement JSON fields use task-oriented pickers too.
    w.__rearrangeTest.openEditCreatureModalForTest("Goblin"); await sleep(30);
    const creatureBefore = w.__rearrangeTest.getCreatureRecord("Goblin");
    d.querySelector("#ecDefs [data-kv-add]") && !d.querySelector("#ecDefs textarea")
      ? ok("creature editor uses grouped defense-stat pickers instead of JSON")
      : fail("creature defense picker missing or raw JSON remains");
    const ecRoot = d.getElementById("ecDefs");
    clearMenu("ecDefs");
    ecRoot.querySelector("[data-kv-add]").click();
    const ecRow = ecRoot.querySelector("[data-kv-rows] [data-kv-row]:last-child");
    ecRow.querySelector("[data-kv-key]").value = "Physical DEF";
    ecRow.querySelector("[data-kv-value]").value = "23";
    ecRoot.querySelector("[data-kv-add]").click();
    const ecZeroRow = ecRoot.querySelector("[data-kv-rows] [data-kv-row]:last-child");
    ecZeroRow.querySelector("[data-kv-key]").value = "Magic DEF";
    ecZeroRow.querySelector("[data-kv-value]").value = "0";
    d.getElementById("btnSaveCreature").click(); await sleep(70);
    const creatureAfter = w.__rearrangeTest.getCreatureRecord("Goblin");
    creatureAfter?.defense_stats?.["Physical DEF"] === 23 && creatureAfter?.defense_stats?.["Magic DEF"] === 0
      ? ok("creature defense picker saves selected defense and amount")
      : fail("creature defense picker did not save its selected value: " + JSON.stringify({ before: creatureBefore?.defense_stats, after: creatureAfter?.defense_stats, toast: d.getElementById("toastContainer").textContent }));
    $("btnUndoShift").click(); await sleep(40);
    JSON.stringify(w.__rearrangeTest.getCreatureRecord("Goblin")?.defense_stats) === JSON.stringify(creatureBefore?.defense_stats)
      ? ok("undo restores creature defense values after picker edit")
      : fail("undo did not restore creature defense values");
    w.__rearrangeTest.openEditPathModalForTest(w.__rearrangeTest.firstPathId()); await sleep(30);
    const pathId = w.__rearrangeTest.firstPathId();
    const pathBefore = w.__rearrangeTest.getPathRecord(pathId);
    !d.getElementById("epGrantRows") && !d.getElementById("epGrantAdd") && !("proficiency_grants" in (pathBefore || {}))
      ? ok("evolution paths no longer grant proficiency; skill-tag bonuses belong to species")
      : fail("obsolete evolution-path proficiency controls or data remain");
    d.querySelector("#epCombat [data-kv-add]") && d.querySelector("#epDef [data-kv-add]") && !d.querySelector("#epCombat textarea")
      ? ok("evolution editor uses stat and defense threshold pickers instead of JSON")
      : fail("evolution threshold pickers missing or raw JSON remains");
    clearMenu("epDef");
    const addThreshold = (rootId, key, value) => {
      const root = d.getElementById(rootId);
      root.querySelector("[data-kv-add]").click();
      const row = root.querySelector("[data-kv-rows] [data-kv-row]:last-child");
      row.querySelector("[data-kv-key]").value = key;
      row.querySelector("[data-kv-value]").value = value;
    };
    addThreshold("epCombat", "AGI", ">= 40");
    addThreshold("epDef", "Physical DEF", "20-30");
    d.getElementById("btnSavePath").click(); await sleep(70);
    const pathAfter = w.__rearrangeTest.getPathRecord(pathId);
    !pathAfter?.proficiency_grants ? ok("evolution path save preserves species-only proficiency ownership") : fail("evolution path unexpectedly contains proficiency grants");
        pathAfter?.requirements?.combat_stats?.AGI === ">= 40" && pathAfter?.requirements?.defense_stats?.["Physical DEF"] === "20-30"
      ? ok("evolution threshold pickers save comparator and range expressions")
      : fail("evolution threshold expressions did not round-trip");
    $("btnUndoShift").click(); await sleep(40);
    JSON.stringify(w.__rearrangeTest.getPathRecord(pathId)?.requirements) === JSON.stringify(pathBefore?.requirements)
      ? ok("undo restores evolution requirements after picker edit")
      : fail("undo did not restore evolution requirements");
    $("btnCloseModal").click(); await sleep(30);
    rankSel.value = "all"; rankSel.dispatchEvent(new w.Event("change", { bubbles: true })); await sleep(50);
    $("btnViewWeb").click(); await sleep(50);

    // Skill Map: dependency graph, fan-in, missing-reference ghosts, filters, inspector, drag and camera.
    $("btnViewSkillMap").click(); await sleep(60);
    const sm = w.__skillMapTest;
    const skillNodeCount = d.querySelectorAll(".skill-map-node:not(.skill-map-ghost)").length;
    sm && skillNodeCount === sm.getSkills().length ? ok("Skill Map renders every live skill as a node") : fail("Skill Map node count mismatch: " + skillNodeCount);
    d.querySelectorAll(".skill-map-edge").length > 0 ? ok("Skill Map renders prerequisite and milestone edges") : fail("Skill Map edges missing");
    d.querySelectorAll(".skill-map-join").length > 0 ? ok("multi-prerequisite skills converge through a labeled AND node") : fail("Skill Map convergence node missing");
    d.getElementById("btnSkillMapExport") && d.getElementById("btnSkillMapFit") ? ok("Skill Map exposes Fit and SVG export controls") : fail("Skill Map camera/export controls missing");
    const magicChip = d.querySelector('[data-skill-map-filter="tag"][data-value="Magic"]');
    const mapAllCount = Number(($("skillMapCountBadge").textContent.match(/^[0-9]+/) || [0])[0]);
    if (magicChip) {
      magicChip.click(); await sleep(30);
      const magicCount = Number(($("skillMapCountBadge").textContent.match(/^[0-9]+/) || [0])[0]);
      magicCount > 0 && magicCount < mapAllCount ? ok("Skill Map tag chips filter the graph") : fail("Skill Map tag filter did not narrow the graph");
      const allTag = d.querySelector('[data-skill-map-filter="tag"][data-value="all"]');
      if (allTag) allTag.click();
    } else fail("Skill Map tag filter chips missing");
    const mapSkills = sm.getSkills();
    const ghostProbe = { skill_id: "smoke_ghost_probe", name: "Smoke Ghost Probe", prerequisites: ["missing_prerequisite_probe"], requires: [], activation: "Passive", danger_rank: "F-Low", tags: [], effect: "test" };
    mapSkills.push(ghostProbe); sm.render(); await sleep(20);
    d.querySelector(".skill-map-ghost") ? ok("Skill Map shows ghost nodes for missing prerequisites") : fail("Skill Map missing-prerequisite ghost node missing");
    mapSkills.pop(); sm.render(); await sleep(20);
    const necNode = d.querySelector('.skill-map-node[data-skill-id="necrotic_aura"]');
    if (necNode) {
      necNode.dispatchEvent(new w.MouseEvent("pointerdown", { bubbles: true, button: 0, clientX: 100, clientY: 100 }));
      w.dispatchEvent(new w.MouseEvent("pointerup", { bubbles: true }));
      d.getElementById("inspectorContent").textContent.includes("Necrotic Aura") ? ok("Skill Map selection populates the detail inspector") : fail("Skill Map detail inspector did not update");
      d.querySelector(".skill-map-node.is-selected") ? ok("Skill Map selection highlights the dependency chain") : fail("Skill Map selected-chain highlight missing");
      const dragNode = d.querySelector('.skill-map-node[data-skill-id="necrotic_aura"]');
      const beforePos = { ...sm.getPositions().necrotic_aura };
      dragNode.dispatchEvent(new w.MouseEvent("pointerdown", { bubbles: true, button: 0, clientX: 100, clientY: 100 }));
      w.dispatchEvent(new w.MouseEvent("pointermove", { bubbles: true, clientX: 145, clientY: 130 }));
      w.dispatchEvent(new w.MouseEvent("pointerup", { bubbles: true }));
      const afterPos = sm.getPositions().necrotic_aura;
      afterPos.x !== beforePos.x || afterPos.y !== beforePos.y ? ok("Skill Map nodes support drag positioning") : fail("Skill Map node drag did not move position");
    } else fail("Skill Map Necrotic Aura node missing");
    const zoomBefore = sm.getCamera().zoom;
    $("btnSkillMapZoomIn").click();
    sm.getCamera().zoom > zoomBefore ? ok("Skill Map camera zoom controls work") : fail("Skill Map zoom control did not zoom");
    $("btnViewWeb").click(); await sleep(40);

    // Auto Layout should use one horizontal column per actual tier, with larger tier gaps receiving more space.
    const autoPositions = w.__rearrangeTest.applyAutoLayoutForTest();
    const tierValues = [...new Set(w.ASCEND_DATA.creatures.map(c => Number(c.tier) || 1))].sort((a, b) => a - b);
    const tierColumns = tierValues.map(tier => {
      const species = w.ASCEND_DATA.creatures.filter(c => (Number(c.tier) || 1) === tier);
      const xs = [...new Set(species.map(c => autoPositions[c.species]?.x).filter(Number.isFinite))];
      return { tier, x: xs[0], aligned: xs.length === 1 };
    });
    const tierGaps = tierColumns.slice(1).map((col, i) => ({
      tierDelta: col.tier - tierColumns[i].tier,
      px: col.x - tierColumns[i].x
    }));
    const columnsAligned = tierColumns.length > 2 && tierColumns.every(col => col.aligned && Number.isFinite(col.x));
    const columnsOrdered = tierColumns.every((col, i) => i === 0 || col.x > tierColumns[i - 1].x);
    const minTierGapClearance = tierGaps.length && Math.min(...tierGaps.map(g => g.px)) >= 220;
    const spacingTracksTierGap = tierGaps.length > 1 &&
      tierGaps.reduce((a, b) => a.tierDelta < b.tierDelta ? a : b).px <
      tierGaps.reduce((a, b) => a.tierDelta > b.tierDelta ? a : b).px;
    columnsAligned && columnsOrdered && minTierGapClearance
      ? ok("Auto Layout aligns each species tier into a separate non-overlapping horizontal column")
      : fail("Auto Layout tier columns overlap or split tiers: " + JSON.stringify(tierColumns));
    spacingTracksTierGap
      ? ok("Auto Layout gives wider horizontal gaps to larger numeric tier jumps")
      : fail("Auto Layout spacing does not increase with tier difference: " + JSON.stringify(tierGaps));

    // rank ladder + power axis arrangements
    const laySel = $("#layoutSelect");
    [...laySel.options].some(o => o.value === "rankladder") && [...laySel.options].some(o => o.value === "poweraxis") ? ok("layout picker offers Rank ladder + Power axis") : fail("layout options missing");
    const firstNode = d.querySelector(".web-node");
    const leftBefore = firstNode.style.left;
    laySel.value = "rankladder"; laySel.dispatchEvent(new w.Event("change", { bubbles: true })); await sleep(100);
    d.querySelector(".web-node").style.left !== leftBefore ? ok("rank ladder arrangement repositions nodes") : fail("rank ladder did not move nodes");
    laySel.value = "poweraxis"; laySel.dispatchEvent(new w.Event("change", { bubbles: true })); await sleep(100);
    d.body.textContent.includes("Power axis layout applied") ? ok("power axis arrangement applies") : fail("power axis toast missing");

    // species rename via edit modal
    const goblinNode = [...d.querySelectorAll(".web-node")].find(n => n.dataset.species === "Goblin");
    goblinNode.dispatchEvent(new w.MouseEvent("pointerdown", { bubbles: true, button: 0 }));
    goblinNode.dispatchEvent(new w.MouseEvent("pointerup", { bubbles: true }));
    await sleep(50);
    d.querySelector("#inspectorContent #btnEditCreature").click(); await sleep(30);
    d.getElementById("ecName") ? ok("edit modal has a species name field") : fail("no species name field in edit modal");
    d.getElementById("ecName").value = "Hobgoblin";
    d.getElementById("btnSaveCreature").click(); await sleep(80);
    d.querySelector('.web-node[data-species="Goblin"]') ? ok("rename to an existing species is blocked") : fail("duplicate rename was not blocked");
    d.querySelector("#inspectorContent #btnEditCreature").click(); await sleep(30);
    d.getElementById("ecName").value = "Renamed Goblin";
    d.getElementById("btnSaveCreature").click(); await sleep(80);
    const renamedNode = d.querySelector('.web-node[data-species="Renamed Goblin"]');
    renamedNode && renamedNode.textContent.includes("Renamed Goblin") ? ok("rename updates the map node label + position key") : fail("rename did not update map node");
    d.getElementById("inspectorContent").textContent.includes("Renamed Goblin") ? ok("inspector follows the rename") : fail("inspector stale after rename");
    d.querySelector("#inspectorContent #btnEditCreature").click(); await sleep(30);
    d.getElementById("ecName").value = "Goblin";
    d.getElementById("btnSaveCreature").click(); await sleep(80);
    d.querySelector('.web-node[data-species="Goblin"]') ? ok("renaming back restores the original name everywhere") : fail("second rename failed");

    // XSS fuzz: hostile species name must render as text, never as markup
    d.querySelector("#inspectorContent #btnEditCreature").click(); await sleep(30);
    d.getElementById("ecName").value = '<img src=x onerror="window.__pwned=1"><script>window.__pwned=2</script>';
    d.getElementById("btnSaveCreature").click(); await sleep(80);
    const xssLeak = d.querySelectorAll("#nodesLayer script, #nodesLayer img[src='x']").length > 0 || w.__pwned;
    !xssLeak ? ok("hostile species name is escaped everywhere (no script/img injection)") : fail("XSS: hostile name injected markup");
    d.querySelector("#inspectorContent #btnEditCreature").click(); await sleep(30);
    d.getElementById("ecName").value = "Goblin";
    d.getElementById("btnSaveCreature").click(); await sleep(80);
    !!d.querySelector('.web-node[data-species="Goblin"]') ? ok("name restored after XSS fuzz") : fail("restore after XSS fuzz failed");
  } else fail("tinder modal broken");
  $("btnCloseModal").click(); await sleep(30);

  // training data studio
  (await openTool("btnTrainingData", () => { const b = $("#modalBody"); return !!b && b.textContent.includes("prompt_hash") && b.textContent.includes("held-out eval"); }))
    ? ok("training data studio shows provenance + eval split") : fail("training data studio incomplete");
  $("btnCloseModal").click(); await sleep(30);

  // compare modal: duel estimate + radar overlay
  (await openTool("btnQuickCompare", () => { const a = $("#cmpAnalysis"); return !!a && a.textContent.includes("Duel Estimate"); }))
    ? ok("compare duel estimate + radar overlay render") : fail("compare analysis missing");
  $("#modalBody").querySelectorAll(".radar-compare-set .radar-group-chart").length === 3 ? ok("compare overlay renders Body/Mind/Pools") : fail("compare radar groups incomplete");
  $("#cmpGrid").textContent.includes("Arena Benchmarks") ? ok("compare modal renders physical/elemental/arcane/status benchmarks") : fail("compare arena benchmarks did not render");
  $("btnCloseModal").click(); await sleep(30);

  // simulator extras
  if (await openTool("btnSimulator", () => !!$("#btnSimLifecycle"))) {
    $("#simRadarPreview").querySelectorAll(".radar-profile-set .radar-group-chart").length === 3 ? ok("simulator preview renders Body/Mind/Pools") : fail("simulator radar groups incomplete");
    $("#btnSimLifecycle").click(); await sleep(30);
    if ($("#simResults") && $("#simResults").textContent.includes("Lifecycle Projection")) ok("lifecycle projection renders"); else fail("lifecycle projection missing: " + ($("#simResults") ? $("#simResults").textContent.slice(0, 120) : "no #simResults"));
    $("#btnSimChallenge").click(); await sleep(30);
    if ($("#simResults") && $("#simResults").textContent.includes("Random Evolution Challenge")) ok("random evolution challenge runs"); else fail("random challenge missing: " + ($("#simResults") ? $("#simResults").textContent.slice(0, 120) : "no #simResults"));
  } else fail("simulator modal broken");
  $("btnCloseModal").click(); await sleep(30);

  // inspector: power chip, climate, tools row, radar
  const ins = $("#inspectorContent");
  if (ins && ins.textContent.includes("Power ") && ins.textContent.includes("\u00b0C")) ok("inspector shows power score + climate range"); else fail("inspector chips missing");
  ins && ins.textContent.includes("Tool use") ? ok("inspector shows tool use tile") : fail("tool use tile missing");
  const tu = (w.ASCEND_DATA?.creatures || []).filter(c => c.tool_use && ["None","Crude","Simple","Skilled","Expert","Master"].includes(c.tool_use.capability) && c.tool_use.max_complexity);
  tu.length === (w.ASCEND_DATA?.creatures || []).length && tu.length >= 63 ? ok(`tool_use on all ${tu.length} species with valid capability enum`) : fail(`tool_use incomplete: ${tu.length}/${(w.ASCEND_DATA?.creatures || []).length}`);
  if ($("btnFutureTree") && $("btnQuestLine") && $("btnExportRadar") && $("btnStatHistory") && $("btnVersionSave") && $("btnVersionList")) ok("inspector tools row present (incl. versions)"); else fail("inspector tools row missing");
  $("btnExportCard") ? ok("printable card export button present") : fail("card export button missing");
  $("btnSaveSlots") ? ok("Save Slots menu entry present") : fail("Save Slots menu entry missing");
  $("dropOverlay") ? ok("drag-and-drop import overlay present") : fail("drop overlay missing");
  const dropEl = $("dropOverlay");
  dropEl && dropEl.style.display !== "flex" ? ok("drop overlay hidden on launch (no forced import screen)") : fail("drop overlay visible on launch");
  $("btnDemoMode") ? ok("Demo Mode menu entry present") : fail("Demo Mode menu entry missing");
  if ($("btnDemoMode")) {
    $("btnDemoMode").click(); await sleep(30);
    const demoOn = $("modeLabel") && $("modeLabel").textContent.includes("Demo");
    demoOn ? ok("demo mode enters (modeLabel shows Demo)") : fail("demo mode did not enter");
    const demoLoaded = $("codexCountBadge") && /entries/.test($("codexCountBadge").textContent);
    demoLoaded ? ok("demo mode loads factory dataset") : fail("demo mode dataset mismatch");
    $("btnDemoMode").click(); await sleep(30);
    const confirmOk = $("#btnConfirmOk");
    confirmOk ? ok("demo exit asks for confirmation (demo changes are discarded)") : fail("demo exit confirm missing");
    if (confirmOk) { confirmOk.click(); await sleep(30); }
    (!$("modeLabel").textContent.includes("Demo")) ? ok("demo mode exits cleanly") : fail("demo mode did not exit");
  }
  if (w.ASCEND_I18N) {
    const i = w.ASCEND_I18N;
    i.t("view_skills") === "Skills" ? ok("i18n: en table active by default") : fail("i18n: en default wrong: " + i.t("view_skills"));
    i.setLang("jp"); i.applyChrome($);
    $("btnViewSkills").textContent === "スキル" ? ok("i18n: chrome relabels on language switch (jp)") : fail("i18n: chrome relabel failed");
    i.setLang("en"); i.applyChrome($);
    $("btnViewSkills").textContent === "Skills" ? ok("i18n: relabels back to en") : fail("i18n: en restore failed");
  } else fail("i18n module missing");

  appFile.includes("ascend_save_slot_") && appFile.includes('const SAVE_KEY = "ascend_bestiary_v4"') ? ok("save slots + drag-drop import wired in app bundle") : fail("save slots / drag-drop import missing from bundle");
  appFile.includes("openFieldDiffModal") && appFile.includes("btnFieldDiff") ? ok("import field-diff drill-down wired") : fail("field-diff drill-down missing");
  appFile.includes("tinderBalanceQueueStart") && appFile.includes("btnLintBalanceQueue") ? ok("Data Health → balance queue wired") : fail("balance queue wiring missing");
  appFile.includes("tinderProvider") && appFile.includes("webChatRaw") && appFile.includes("/chat/completions") ? ok("web AI provider (OpenAI-compatible) wired into the tinder") : fail("web AI provider wiring missing");
  appFile.includes("delete t.webApiKey") && appFile.includes("delete inc.webApiKey") ? ok("web AI key stripped from backups, preserved across imports") : fail("web AI key hygiene missing");
  appFile.includes("oddverdict") && appFile.includes("tinderOddLog") ? ok("odd-one-out mode + verdict log wired") : fail("odd-one-out wiring missing");
  appFile.includes("tinderCompanionRejects") && appFile.includes("REJECTED ABILITIES") && appFile.includes("tinderSyncCompanionCreature") ? ok("companion reject→re-draft + approve→re-sync wired") : fail("companion-first wiring missing");
  appFile.includes("layoutRankLadder") && appFile.includes("layoutPowerAxis") ? ok("rank ladder + power axis layouts wired") : fail("layout wiring missing");
  appFile.includes('["F", "D", "C", "B", "A", "S", "SS", "SSS"]') ? ok("SSS rank added above SS in the danger ladder") : fail("SSS rank missing");
  appFile.includes("ascend-updated") ? ok("service-worker update toast wired") : fail("sw update toast missing");
  fs.existsSync(path.join(__dirname, "../sw.js")) && html.includes("serviceWorker") ? ok("service worker present and registered (https/localhost only)") : fail("service worker missing");
  const bundledSchemas = w.ASCEND_DATA && w.ASCEND_DATA.schemas ? Object.keys(w.ASCEND_DATA.schemas) : [];
  ["creatures","evolutions","skills","equipment","regions","trainingDefs","titles"].every(k => bundledSchemas.includes(k)) ? ok(`all 7 schemas bundled (${bundledSchemas.join(", ")})`) : fail("schemas incomplete: " + bundledSchemas.join(","));
  if (w.ASCEND_RULES) {
    const cyc = w.ASCEND_RULES.findEvolutionCycles(w.ASCEND_DATA.evolutions);
    const unreach = w.ASCEND_RULES.findUnreachableSpecies(w.ASCEND_DATA.creatures, w.ASCEND_DATA.evolutions);
    cyc.length === 0 ? ok("no evolution cycles in live data") : fail("cycles in live data: " + cyc.map(c => c.join("->")).join("; "));
    unreach.length === 0 ? ok("all species reachable from Tier 1") : fail("unreachable species: " + unreach.join(", "));
    const rep = w.ASCEND_RULES.balanceReport(w.ASCEND_DATA.creatures, w.ASCEND_DATA.evolutions, () => 0);
    rep.tiers.length >= 1 ? ok(`balance report computes (${rep.tiers.length} tiers, in-degree tracked)`) : fail("balance report empty");
    const pruned = w.ASCEND_RULES.stripForLocal({ historyRing: [1], creatures: w.ASCEND_DATA.creatures });
    !pruned.historyRing && !w.ASCEND_RULES.payloadHasBase64(pruned) ? ok("localStorage save payload pruned (no ring, no base64)") : fail("storage pruning broken");
  } else fail("ASCEND_RULES module not exposed");
  const schemas = w.ASCEND_DATA?.schemas || {};
  schemas.creatures && schemas.skills && schemas.evolutions && schemas.equipment && schemas.titles ? ok("JSON schemas bundled for build/lint/editors, including titles") : fail("schemas missing from bundle");
  schemas.skills?.items?.properties?.prime_example?.type === "boolean" ? ok("skills schema accepts the optional Prime Skill flag") : fail("Prime Skill schema property missing");
  const bundledTitles = w.ASCEND_DATA?.titles || [];
  const titleSchemaValid = bundledTitles.length > 0 && bundledTitles.every(t => w.ASCEND_RULES.validateAgainstSchema(t, schemas.titles?.items, "title").length === 0);
  titleSchemaValid ? ok(`all ${bundledTitles.length} starter Normal Titles satisfy the bundled title schema`) : fail("starter title definitions fail schema validation");
  new Set(bundledTitles.map(t => t.title_id)).size === bundledTitles.length
    ? ok("Normal Title catalog contains unique stable IDs")
    : fail("Normal Title catalog has duplicate IDs");

  // Normal-title achievement evaluator, specimen-only skill grants, additive effects, and persistence.
  const originalTitles = w.__rearrangeTest.getTitles();
  const originalSpecimenRecords = w.__rearrangeTest.getSpecimenRecords();
  const titleSkillId = w.ASCEND_DATA.skills[0]?.skill_id;
  const syntheticTitles = [
    { title_id:"smoke_title_all", name:"Smoke ALL", description:"", title_group:"Test", rarity:"Common", hidden:false, eligible_species:[],
      acquisition:{logic:"all",conditions:[{metric:"monsters_killed",operator:">=",value:5},{metric:"drakes_killed",operator:">=",value:2}]},
      granted_skill_ids:[titleSkillId], effects:[{type:"damage_bonus_percent",target:"all",value:10,trigger:"first_strike"}] },
    { title_id:"smoke_title_any", name:"Smoke ANY", description:"", title_group:"Test", rarity:"Common", hidden:false, eligible_species:[],
      acquisition:{logic:"any",conditions:[{metric:"poison_uses",operator:">=",value:3},{metric:"rescues",operator:">=",value:2}]},
      granted_skill_ids:[], effects:[{type:"damage_bonus_percent",target:"all",value:5,trigger:"first_strike"}] },
    { title_id:"smoke_title_target", name:"Smoke Target", description:"", title_group:"Test", rarity:"Common", hidden:false, eligible_species:[],
      acquisition:{logic:"all",conditions:[{metric:"species_kills",operator:">=",value:4,target_species:"Goblin"}]},
      granted_skill_ids:[], effects:[] }
  ];
  const specimenForTitles = w.__rearrangeTest.makeSpecimenRecordForTest("Smoke Test Individual","Goblin");
  specimenForTitles.metrics.monsters_killed = 5;
  specimenForTitles.metrics.drakes_killed = 1;
  specimenForTitles.metrics.poison_uses = 3;
  specimenForTitles.metrics.by_species.Goblin = 4;
  w.__rearrangeTest.setTitlesForTest([...originalTitles,...syntheticTitles]);
  const allIncomplete = w.__rearrangeTest.evaluateTitleForSpecimen("smoke_title_all",specimenForTitles);
  specimenForTitles.metrics.drakes_killed = 2;
  const allComplete = w.__rearrangeTest.evaluateTitleForSpecimen("smoke_title_all",specimenForTitles);
  const anyComplete = w.__rearrangeTest.evaluateTitleForSpecimen("smoke_title_any",specimenForTitles);
  const targetComplete = w.__rearrangeTest.evaluateTitleForSpecimen("smoke_title_target",specimenForTitles);
  !allIncomplete.complete && allComplete.complete && anyComplete.complete && targetComplete.complete
    ? ok("title acquisition evaluator supports ALL, ANY, and species-targeted conditions")
    : fail("title acquisition evaluator returned unexpected results");
  specimenForTitles.earned_title_ids = ["smoke_title_all","smoke_title_any"];
  specimenForTitles.title_awards = {
    smoke_title_all:{title_name:"Smoke ALL (earned)",granted_skill_ids:[titleSkillId],effects:[{type:"damage_bonus_percent",target:"all",value:10,trigger:"first_strike"}]},
    smoke_title_any:{title_name:"Smoke ANY (earned)",granted_skill_ids:[],effects:[{type:"damage_bonus_percent",target:"all",value:5,trigger:"first_strike"}]}
  };
  const acquiredTitleSkills = w.__rearrangeTest.specimenAcquiredSkills(specimenForTitles);
  acquiredTitleSkills.includes(titleSkillId)
    ? ok("title-granted skills are acquired by the individual specimen")
    : fail("title-granted specimen skill was not resolved");
  const stackedTitleEffects = w.__rearrangeTest.specimenTitleEffects(specimenForTitles);
  stackedTitleEffects.some(e => e.type === "damage_bonus_percent" && e.target === "all" && e.trigger === "first_strike" && e.value === 15)
    ? ok("effects from multiple earned titles aggregate by type, target, and trigger")
    : fail("title effects did not aggregate additively");
  const titlesBeforeRemoval = [...originalTitles];
  w.__rearrangeTest.setTitlesForTest(titlesBeforeRemoval);
  const archivedSkills = w.__rearrangeTest.specimenAcquiredSkills(specimenForTitles);
  const archivedEffects = w.__rearrangeTest.specimenTitleEffects(specimenForTitles);
  archivedSkills.includes(titleSkillId) && archivedEffects.some(e=>e.value===15)
    ? ok("earned skill/effect snapshots survive title catalog changes or removal")
    : fail("earned title snapshot changed after catalog replacement");
  w.__rearrangeTest.setTitlesForTest([...originalTitles,...syntheticTitles]);
  w.__rearrangeTest.setSpecimenRecordsForTest([specimenForTitles]);
  const titleBackup = w.__rearrangeTest.buildSavePayload();
  Array.isArray(titleBackup.titles) && titleBackup.titles.some(t=>t.title_id==="smoke_title_all") &&
    titleBackup.specimenRecords?.[0]?.earned_title_ids?.includes("smoke_title_any") && titleBackup.specimens
    ? ok("schema-4 workspace backup preserves title definitions, specimen ownership, and legacy IV storage")
    : fail("schema-4 title/specimen backup omitted data or changed IV storage");
  const legacyIvMap = { Goblin:{ STR:1.15, AGI:0.95 } };
  const legacyImportPlan = w.__rearrangeTest.detectImportPlanForTest({ schema:3, creatures:[] })?.plan;
  legacyImportPlan && !Object.prototype.hasOwnProperty.call(legacyImportPlan,"titles") &&
    !Object.prototype.hasOwnProperty.call(legacyImportPlan,"specimenRecords")
    ? ok("legacy schema-3 bundle imports preserve the current title catalog and individual specimen registry")
    : fail("legacy bundle import unexpectedly replaced title or individual specimen data");
  const regionsBeforePreview = JSON.stringify(w.__rearrangeTest.getRegionsForTest());
  const previewBundle = { schema:4, creatures:[], regions:[{ id:"preview-only", name:"Preview Only" }] };
  const previewPlan = w.__rearrangeTest.detectImportPlanForTest(previewBundle)?.plan;
  previewPlan?.regions?.[0]?.id === "preview-only" && JSON.stringify(w.__rearrangeTest.getRegionsForTest()) === regionsBeforePreview
    ? ok("import preview planning is read-only and keeps regions in the pending plan")
    : fail("import preview mutated live regions or omitted the pending region collection");
  const mergeExisting = { species:"Test Beast", images:["data:image/png;base64,old"], custom_lore:"Keep me", defense_stats:{ physical:12, poison:34 }, nested:{ preserved:true, replaced:"old" }, tags:["old"] };
  const mergeIncoming = { species:"Test Beast", defense_stats:{ physical:18 }, nested:{ replaced:"new" }, tags:[] };
  const mergedRecord = w.__rearrangeTest.mergeImportedObjectForTest(mergeExisting, mergeIncoming);
  mergedRecord.images?.[0] === mergeExisting.images[0] && mergedRecord.custom_lore === "Keep me" &&
    mergedRecord.defense_stats.physical === 18 && mergedRecord.defense_stats.poison === 34 &&
    mergedRecord.nested.preserved === true && mergedRecord.nested.replaced === "new" && mergedRecord.tags.length === 0
    ? ok("safe import merge preserves omitted image/custom/nested fields while allowing explicit array clearing")
    : fail("safe import merge lost omitted data or failed to apply explicit changes");
  const integrityPayload = w.__rearrangeTest.buildSavePayload();
  Array.isArray(integrityPayload.regions) && integrityPayload.trainingDefs && appFile.includes('id="importMode"')
    ? ok("workspace backup includes regions/training definitions and import exposes merge/add/replace modes")
    : fail("workspace persistence or safe import mode controls are incomplete");
  const fullBackupPlan = w.__rearrangeTest.detectImportPlanForTest({
    schema:4, creatures:[], promptContextProfiles:[{ name:"Backup Profile" }],
    savedTeams:[{ name:"Saved Team" }], futureCollection:{ retained:{ value:7 } }
  })?.plan;
  fullBackupPlan?.promptContextProfiles?.[0]?.name === "Backup Profile" &&
    fullBackupPlan?.savedTeams?.[0]?.name === "Saved Team" &&
    fullBackupPlan?.workspaceExtras?.futureCollection?.retained?.value === 7 &&
    Object.prototype.hasOwnProperty.call(integrityPayload, "workspaceExtras")
    ? ok("full workspace imports retain prompt profiles, saved teams, and unknown future top-level collections")
    : fail("full workspace import dropped saved collections or unknown future fields");
  appFile.includes("const backup = buildSavePayload()") &&
    appFile.includes("Full pre-import workspace backup restored.") &&
    appFile.includes("if (snap.creatureVersions && typeof snap.creatureVersions === \"object\")") &&
    appFile.includes("if (Array.isArray(snap.promptContextProfiles))")
    ? ok("full JSON export and pre-import restore include advanced workspace data while tolerating legacy snapshots")
    : fail("full backup export/restore omits advanced workspace data or breaks legacy restore");
  const historyRingBeforeUndoCapture = w.__rearrangeTest.getHistoryRingLengthForTest();
  const undoSnapshot = w.__rearrangeTest.captureUndoSnapshotForTest();
  undoSnapshot.regions && undoSnapshot.trainingDefs && undoSnapshot.promptAspectSettings &&
    undoSnapshot.savedTeams && undoSnapshot.workspaceExtras &&
    w.__rearrangeTest.getHistoryRingLengthForTest() === historyRingBeforeUndoCapture
    ? ok("undo/redo snapshots cover full workspace state without creating extra autosave-history entries")
    : fail("undo/redo omits workspace settings or mutates autosave history during capture");
  appFile.includes("Potential Data Loss (Replace mode only)") &&
    appFile.includes("Import cancelled: the full recovery backup could not be saved.") &&
    appFile.includes('["promptSpeciesOverrides", "creatureVersions", "specimens", "dpoRejectedEdits"]') &&
    appFile.includes("state.specimenRecords.forEach")
    ? ok("destructive imports require a completed recovery point and species rename migrates linked records")
    : fail("recovery gating or species-linked rename protection is incomplete");
  const importHandlerSource = appFile.slice(appFile.indexOf("function openImportDiffModal"), appFile.indexOf("function storePreImportBackup"));
  importHandlerSource.includes("if (det.plan.creatures)") && !importHandlerSource.includes("state.nodePositions = {}; computeAutoLayout();") &&
    appFile.includes('pushUndoSnapshot("Add Image"); appendCreatureImage(c, small);')
    ? ok("imports preserve existing node layout and image-add undo captures the pre-change state")
    : fail("import or image undo can overwrite the user's existing layout or prior image state");
  const imagePersistenceWired = appFile.includes('store.put(imageMap, "images")') &&
    appFile.includes('indexImages(payload.undoTop?.creatures, "undo:")') &&
    appFile.includes('restoreImageSet(undoTop.creatures, "undo:")') &&
    appFile.includes('imageMap[prefix + "id:" + c.id]') && appFile.includes('map[prefix + "id:" + c.id]') &&
    !appFile.includes('DOMContentLoaded", () => idbPruneImages())');
  imagePersistenceWired
    ? ok("embedded images are backed up atomically and indexed by stable creature ID without destructive boot pruning")
    : fail("image persistence transaction or stable-ID recovery wiring is incomplete");
  const unmodifiedCreature = { species:"Preview Beast", images:["data:image/png;base64,preview"] };
  w.__rearrangeTest.detectImportPlanForTest({ schema:4, creatures:[unmodifiedCreature] });
  !Object.prototype.hasOwnProperty.call(unmodifiedCreature,"id") && !unmodifiedCreature.names
    ? ok("import migration works on a copy and leaves caller-owned records unchanged")
    : fail("import migration mutated the original incoming record");
  const unmodifiedSpecimen = { specimen_id:"preview-specimen", species:"Preview Beast", level:2 };
  w.__rearrangeTest.detectImportPlanForTest([unmodifiedSpecimen]);
  !Object.prototype.hasOwnProperty.call(unmodifiedSpecimen,"name") && !unmodifiedSpecimen.metrics
    ? ok("specimen-array import migration also leaves caller-owned records unchanged")
    : fail("specimen-array preview mutated the original incoming record");
  const legacyWorkspace = w.migrateDatasetForTest({ schema:3, creatures:[], specimens:legacyIvMap });
  Array.isArray(legacyWorkspace.titles) && legacyWorkspace.titles.length === bundledTitles.length &&
    Array.isArray(legacyWorkspace.specimenRecords) && legacyWorkspace.specimens.Goblin.STR === 1.15
    ? ok("legacy schema-3 saves migrate the title catalog without touching the original IV specimen map")
    : fail("legacy title migration changed the IV map or omitted defaults");
  const partialV4 = w.migrateDatasetForTest({ schema:4, titles:originalTitles });
  !Object.prototype.hasOwnProperty.call(partialV4,"specimenRecords")
    ? ok("partial schema-4 imports do not fabricate empty specimen arrays")
    : fail("partial schema-4 import migration injected an empty specimen registry");
  const importedTitleArray = w.migrateDatasetForTest([...bundledTitles]);
  Array.isArray(importedTitleArray) && importedTitleArray.length === bundledTitles.length
    ? ok("standalone title-array imports pass migration without object-shape errors")
    : fail("standalone title-array migration failed");
  w.__rearrangeTest.setTitlesForTest(originalTitles);
  w.__rearrangeTest.setSpecimenRecordsForTest(originalSpecimenRecords);

  // evolution rearranging: cycle guard, edge context menu, functional rewire (undone after)
  const R = w.ASCEND_RULES;
  if (R && typeof R.wouldCreateCycle === "function") {
    const chain = [{ source_species: "A", target_species: "B" }, { source_species: "B", target_species: "C" }];
    (!R.wouldCreateCycle(chain, "A", "C") && R.wouldCreateCycle(chain, "C", "A") && R.wouldCreateCycle([], "X", "X"))
      ? ok("wouldCreateCycle guards rewires (shortcut ok, closing edge + self-loop blocked)")
      : fail("wouldCreateCycle logic broken");
  } else fail("wouldCreateCycle not exposed");
  const firstEdge = d.querySelector("#edgesLayer .evo-edge-group");
  if (firstEdge) {
    firstEdge.dispatchEvent(new w.MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    await sleep(30);
    const menu = d.getElementById("edgeMenu");
    menu && menu.querySelectorAll(".edge-menu-item").length === 4 ? ok("edge right-click menu (rewire / move species / insert / delete)") : fail("edge context menu broken");
    d.body.dispatchEvent(new w.MouseEvent("pointerdown", { bubbles: true }));
    await sleep(20);
    !d.getElementById("edgeMenu") ? ok("edge menu dismisses on outside click") : fail("edge menu does not dismiss");
  } else fail("no edge groups rendered");

  if (typeof w.__rearrangeTest === "object" && w.__rearrangeTest) {
    const t = w.__rearrangeTest;
    const gi = t.graphIssues();
    (!gi.some(i => i.msg.startsWith("Tier inversion")) && !gi.some(i => i.msg.startsWith("orphan species")))
      ? ok("Data Health graph lints clean on live data (no inversions/orphans)")
      : fail("graph lints flag live data: " + gi.slice(0, 3).map(i => i.msg).join(" | "));
    const evoCountBefore = t.evoCount();
    const edge = t.getEvoByIdx(0);
    const altSrc = w.ASCEND_DATA.creatures.map(c => c.species).find(s => s !== edge.source_species && s !== edge.target_species && !R.wouldCreateCycle(w.ASCEND_DATA.evolutions, s, edge.target_species));
    if (altSrc) {
      t.openRewireModal(0, altSrc, edge.target_species);
      await sleep(30);
      const loreVal = d.getElementById("rwLore");
      loreVal ? ok("rewire confirm dialog opens with lore + tier controls") : fail("rewire modal did not render");
      d.getElementById("btnConfirmRewire").click();
      await sleep(50);
      const after = t.getEvoByIdx(0);
      (t.evoCount() === evoCountBefore && after.source_species === altSrc && after.target_species === edge.target_species)
        ? ok(`functional rewire applied (${edge.source_species}→${altSrc} as new source)`)
        : fail("rewire apply broken: " + JSON.stringify({ a: after.source_species, b: after.target_species, n: t.evoCount() }));
      d.getElementById("btnUndoShift").click();
      await sleep(50);
      t.getEvoByIdx(0).source_species === edge.source_species ? ok("rewire undone cleanly") : fail("undo after rewire broken");
    } else fail("no safe rewire candidate found");
    // picking mode: start + Esc cancel
    t.startRewirePick(0, "source");
    await sleep(30);
    d.querySelectorAll("#nodesLayer .web-node.rewire-pick").length > 0 ? ok("rewire picking mode highlights valid nodes") : fail("picking mode dim/highlight broken");
    d.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await sleep(30);
    !d.querySelector("#nodesLayer .web-node.rewire-pick") ? ok("Esc cancels rewire picking") : fail("Esc cancel broken");
  } else fail("__rearrangeTest helpers not exposed");

  // clone-artifact display-name repair (map node showing another species' name)
  if (typeof w.migrateDatasetForTest === "function") {
    const mig = w.migrateDatasetForTest({ creatures: [
      { species: "Goblin", names: { en: "Goblin", jp: "" }, tier: 1, base_stats: { hp: 10 } },
      { species: "Lesser Spider", names: { en: "Goblin", jp: "" }, tier: 1, base_stats: { hp: 10 } },
      { species: "Nameless One", tier: 1, base_stats: { hp: 10 } },
    ]});
    mig.creatures[1].names.en === "Lesser Spider" ? ok("clone-artifact display name repaired (en matches other species)") : fail("clone-artifact repair broken: " + JSON.stringify(mig.creatures[1].names));
    mig.creatures[0].names.en === "Goblin" ? ok("matching display name untouched") : fail("repair over-matched own key");
    mig.creatures[2].names.en === "Nameless One" ? ok("missing names.en backfilled from species key") : fail("names backfill broken");
    mig.creatures[0].names.jp === "" && mig.creatures[2].names.jp === "" ? ok("jp names normalized") : fail("jp names not normalized");
  } else fail("migrateDatasetForTest not exposed");

  // balance lab, command palette, export center, training exports
  (await openTool("btnBalanceLab", () => { const b = $("#modalBody"); return !!b && b.textContent.includes("Monte Carlo") && b.textContent.includes("Biome Heatmap"); }))
    ? ok("balance lab opens with all 8 sections") : fail("balance lab broken");
  $("#balSp").dispatchEvent(new w.Event("change", { bubbles: true })); await sleep(20);
  $("#balRadarPreview").querySelectorAll(".radar-profile-set .radar-group-chart").length === 3 ? ok("Balance Lab preview renders Body/Mind/Pools") : fail("Balance Lab radar groups incomplete");
  $("btnCloseModal").click(); await sleep(30);
  if (typeof w.promptRulesBlockForTest === "function") {
    (await openTool("btnTrainingData", () => { const b = $("#modalBody"); return !!b && b.textContent.includes("Step 1") && b.textContent.includes("Eval Harness") && b.textContent.includes("Golden Set"); }))
      ? ok("training data guide shows steps + harness + golden set") : fail("training data guide incomplete");
    $("btnCloseModal").click(); await sleep(30);
  }
  (await openTool("btnExportCenter", () => { const b = $("#modalBody"); return !!b && b.textContent.includes("Field Guide") && b.textContent.includes("Shareable Snapshot"); }))
    ? ok("export center lists documents") : fail("export center broken");
  $("btnCloseModal").click(); await sleep(30);

  // searchable dropdowns + Ollama field buttons
  $("btnAddPathExisting").click(); await sleep(40);
  const selSearch = d.querySelector("#modalBody .sel-search");
  if (selSearch) {
    const totalOpts = d.querySelectorAll("#apSource option").length;
    selSearch.value = "gob";
    selSearch.dispatchEvent(new w.Event("input", { bubbles: true }));
    await sleep(20);
    const visible = [...d.querySelectorAll("#apSource option")].filter(o => !o.hidden).length;
    visible > 0 && visible < totalOpts ? ok(`select search filters (${visible}/${totalOpts} visible for "gob")`) : fail("select search filter broken");
  } else fail("big dropdown missing search box");
  $("btnCloseModal").click(); await sleep(30);

  w.fetch = async (url, opts) => {
    const p = opts && opts.body ? JSON.parse(opts.body).messages[0].content : "";
    if (p.includes("Estimate the best danger rank")) return { ok: true, status: 200, json: async () => ({ message: { content: JSON.stringify({ danger_rank: "C-Mid", rationale: "matches peers", confidence: "medium" }) } }) };
    if (p.includes("Suggest a complete defense_stats object")) return { ok: true, status: 200, json: async () => ({ message: { content: JSON.stringify({ defense_stats: { "Physical DEF":24,"VS Strike":20,"VS Slash":30,"VS Thrust":24,"Magic DEF":20,"Flame DEF":19,"Lightning DEF":20,"Holy DEF":18,"Void DEF":19,"Water DEF":20,"Poise":28,"Bleed Resist":52,"Poison Resist":51,"Curse Resist":44 }, rationale: "A balanced light-armored creature with modest resistances.", confidence: "high" }) } }) };
    if (p.includes("species bio")) return { ok: true, status: 200, json: async () => ({ message: { content: "```text\nAI-BIO: wrought by the local model.\n```" } }) };
    return { ok: true, status: 200, json: async () => ({ message: { content: "AI-FIELD-TEXT" } }) };
  };
  const gobNode2 = [...d.querySelectorAll(".web-node")].find(n => n.dataset.species === "Goblin");
  gobNode2.dispatchEvent(new w.MouseEvent("pointerdown", { bubbles: true, button: 0 }));
  gobNode2.dispatchEvent(new w.MouseEvent("pointerup", { bubbles: true }));
  await sleep(50);
  d.getElementById("btnEditCreature").click(); await sleep(40);
  const aiBtns = ["ecBioAi", "ecTagsAi", "ecHabitatAi", "ecDietAi", "ecBehavAi", "ecCombatAi"].filter(id => d.getElementById(id)).length;
  aiBtns === 6 ? ok("edit entry modal has 6 Ollama field buttons") : fail("edit entry Ollama buttons missing: " + aiBtns);
  d.getElementById("btnAppearanceAi") && d.getElementById("btnAppearanceCopy") && d.getElementById("btnPowerEstimateAi") ? ok("edit entry exposes appearance drafting, image prompt, and AI power estimate controls") : fail("appearance/power estimate controls missing");
  d.getElementById("btnPowerEstimateAi").click(); await sleep(60);
  d.getElementById("ecPowerEstimate")?.textContent.includes("C-Mid") ? ok("AI power estimate appears in the creature editor for review") : fail("AI power estimate did not render");
  const defBox = d.getElementById("ecDefs");
  const readDefenseMenu = () => Object.fromEntries([...defBox.querySelectorAll("[data-kv-row]")].map(row => [row.querySelector("[data-kv-key]").value, Number(row.querySelector("[data-kv-value]").value)]));
  const originalDefs = JSON.stringify(readDefenseMenu());
  !defBox.querySelector("textarea") && defBox.querySelectorAll("[data-kv-row]").length === 14
    ? ok("creature defense editor lists all 14 defenses as task-oriented rows")
    : fail("creature defense menu is incomplete or still uses JSON");
  d.getElementById("btnDefenseEstimateAi")?.click(); await sleep(80);
  const defensePanel = d.getElementById("ecDefenseEstimate");
  defensePanel?.textContent.includes("A balanced light-armored") && JSON.stringify(readDefenseMenu()) === originalDefs
    ? ok("AI defense suggestion previews a validated 14-stat set without changing the editor")
    : fail("AI defense suggestion did not preview safely: " + (defensePanel?.textContent || "missing panel"));
  d.getElementById("btnApplyDefenseEstimate")?.click();
  const appliedDefs = readDefenseMenu();
  Object.keys(appliedDefs).length === 14 && appliedDefs["Physical DEF"] === 24
    ? ok("AI defense suggestion populates all 14 menu values only after explicit approval")
    : fail("AI defense suggestion apply failed: " + JSON.stringify(appliedDefs));
  d.getElementById("ecBioAi").click(); await sleep(60);
  String(d.getElementById("ecBio").value).startsWith("AI-BIO") ? ok("Ollama bio button fills the species bio field") : fail("Ollama field fill broken: " + d.getElementById("ecBio").value);
  $("btnCloseModal").click(); await sleep(30);
  w.fetch = undefined;

  // evolution path requirements use grouped stat/defense pickers with expressions
  w.__rearrangeTest.openEditPathModalForTest("goblin_to_goblin_archer"); await sleep(30);
  const epCombat = d.getElementById("epCombat"), epDef = d.getElementById("epDef");
  !epCombat.querySelector("textarea") && !epDef.querySelector("textarea") && epCombat.querySelectorAll("[data-kv-row]").length === 2
    ? ok("evolution editor lists existing combat thresholds in grouped stat pickers")
    : fail("evolution combat requirement menus missing or malformed");
  const dexRow = [...epCombat.querySelectorAll("[data-kv-row]")].find(row => row.querySelector("[data-kv-key]").value === "DEX");
  const perRow = [...epCombat.querySelectorAll("[data-kv-row]")].find(row => row.querySelector("[data-kv-key]").value === "PER");
  if (dexRow && perRow) { dexRow.querySelector("[data-kv-value]").value = ">= 17"; perRow.querySelector("[data-kv-value]").value = "20-30"; }
  epDef.querySelector("[data-kv-add]").click();
  const newReqRow = epDef.querySelector("[data-kv-rows] [data-kv-row]:last-child");
  newReqRow.querySelector("[data-kv-key]").value = "Magic DEF";
  newReqRow.querySelector("[data-kv-value]").value = ">= 32";
  d.getElementById("btnSavePath").click(); await sleep(60);
  const editedPath = w.__rearrangeTest.getPathRecord("goblin_to_goblin_archer");
  editedPath?.requirements?.combat_stats?.DEX === ">= 17" && editedPath?.requirements?.combat_stats?.PER === "20-30" && editedPath?.requirements?.defense_stats?.["Magic DEF"] === ">= 32"
    ? ok("evolution menus preserve comparator and range expressions on save")
    : fail("evolution requirement expressions were not preserved: " + JSON.stringify(editedPath?.requirements));

  // species skills editor: shared proficiency editor, decimals, sliders, modifiers, and undo
  const editSpBtn = d.getElementById("btnEditSpSkills");
  if (editSpBtn) {
    editSpBtn.click(); await sleep(40);
    const rows = [...d.querySelectorAll("#spSkillList .sp-skill-row")];
    const search = d.getElementById("spSkillSearch");
    rows.length === w.__rearrangeTest.skillCount() && search ? ok(`species skills editor lists all ${rows.length} live skills with search`) : fail("skills editor list broken");
    const profTagSearch = d.getElementById("spProfTagSearch");
    const profTagRows = [...d.querySelectorAll("[data-prof-tag-row]")];
    const visibleProfTags = () => profTagRows.filter(row => row.style.display !== "none").map(row => row.dataset.tag);
    profTagSearch && ["Paralytic", "Racial", "Passive", "Poisonous"].every(tag => visibleProfTags().includes(tag))
      ? ok("species proficiency editor offers actual skill tags, including Paralytic and Poisonous")
      : fail("species proficiency tag selector missing expected tags");
    if (profTagSearch) {
      profTagSearch.value = "poison";
      profTagSearch.dispatchEvent(new w.Event("input", { bubbles: true }));
      visibleProfTags().includes("Poisonous") && !visibleProfTags().includes("Paralytic")
        ? ok("species proficiency tag search filters the selectable tags")
        : fail("species proficiency tag search failed: " + JSON.stringify(visibleProfTags()));
      profTagSearch.value = "";
      profTagSearch.dispatchEvent(new w.Event("input", { bubbles: true }));
    }
    search.value = "ambush";
    search.dispatchEvent(new w.Event("input", { bubbles: true }));
    await sleep(20);
    const visible = rows.filter(r => r.style.display !== "none").length;
    visible > 0 && visible < rows.length ? ok(`skills editor search filters (${visible}/${rows.length} visible)`) : fail("skills editor search broken");
    search.value = ""; search.dispatchEvent(new w.Event("input", { bubbles: true }));
    await sleep(20);
    const target = rows.find(r => !r.querySelector(".sp-skill-check").checked);
    const targetId = target.dataset.skillId;
    target.querySelector(".sp-skill-check").checked = true;
    target.querySelector(".sp-skill-check").dispatchEvent(new w.Event("change", { bubbles: true }));
    const skillLevel = target.querySelector(".sp-skill-lvl");
    !skillLevel.disabled && skillLevel.value === "1" ? ok("species skill level field enables when a skill is checked") : fail("species skill level field did not enable");
    skillLevel.value = "2";

    const poisonousRow = d.querySelector('[data-prof-tag-row][data-tag="Poisonous"]');
    const poisonousCheck = poisonousRow?.querySelector(".sp-prof-check");
    const poisonousLevel = poisonousRow?.querySelector('.sp-prof-number[data-prof-field="levels"]');
    const poisonousSlider = poisonousRow?.querySelector('.sp-prof-range[data-prof-field="levels"]');
    const before = JSON.stringify(w.__rearrangeTest.getSpSkills("Goblin"));
    const beforeGrants = JSON.stringify(w.__rearrangeTest.getCreatureRecord("Goblin")?.proficiency_grants || []);
    if (poisonousCheck && poisonousLevel && poisonousSlider) {
      poisonousCheck.checked = true;
      poisonousCheck.dispatchEvent(new w.Event("change", { bubbles: true }));
      poisonousSlider.value = "2.25";
      poisonousSlider.dispatchEvent(new w.Event("input", { bubbles: true }));
      const sliderSync = poisonousLevel.value === "2.25";
      poisonousLevel.value = "2.75";
      poisonousLevel.dispatchEvent(new w.Event("input", { bubbles: true }));
      const numberSync = poisonousSlider.value === "2.75";
      const learning = poisonousRow.querySelector('.sp-prof-number[data-prof-field="learning_bonus_percent"]');
      const cost = poisonousRow.querySelector('.sp-prof-number[data-prof-field="resource_cost_percent"]');
      const power = poisonousRow.querySelector('.sp-prof-number[data-prof-field="power_effect_buff_percent"]');
      learning.value = "15.25"; learning.dispatchEvent(new w.Event("input", { bubbles: true }));
      cost.value = "250"; cost.dispatchEvent(new w.Event("input", { bubbles: true }));
      power.value = "45.75"; power.dispatchEvent(new w.Event("input", { bubbles: true }));
      cost.min === "" && cost.max === "" && poisonousRow.querySelector('.sp-prof-range[data-prof-field="resource_cost_percent"]').max === "200" &&
        poisonousRow.querySelector('.sp-prof-range[data-prof-field="resource_cost_percent"]').value === "200" && cost.value === "250"
        ? ok("percentage number fields accept values beyond ±200 while sliders stay bounded")
        : fail("percentage editor incorrectly clamps a value outside slider range");
      sliderSync && numberSync
        ? ok("proficiency level slider and decimal field synchronize to hundredths")
        : fail("proficiency level slider and number field did not synchronize");
    }
    d.getElementById("btnSaveSpSkills").click(); await sleep(60);
    const after = w.__rearrangeTest.getSpSkills("Goblin");
    const added = after.find(e => e.skill_id === targetId);
    added && added.level === 2 ? ok(`assigned skill saved (${(w.ASCEND_DATA.skills.find(s => s.skill_id === targetId) || {}).name} Lv.2)`) : fail("assigned skill missing after save: " + JSON.stringify(after));
    const savedTagGrant = w.__rearrangeTest.getCreatureRecord("Goblin")?.proficiency_grants?.find(g => g.tag === "Poisonous");
    savedTagGrant?.levels === 2.75 && savedTagGrant.learning_bonus_percent === 15.25 &&
      savedTagGrant.resource_cost_percent === 250 && savedTagGrant.power_effect_buff_percent === 45.75
      ? ok("species editor saves decimal levels and all per-tag percentage modifiers")
      : fail("species editor proficiency values were not saved: " + JSON.stringify(savedTagGrant));
    d.getElementById("btnUndoShift").click(); await sleep(50);
    JSON.stringify(w.__rearrangeTest.getSpSkills("Goblin")) === before && JSON.stringify(w.__rearrangeTest.getCreatureRecord("Goblin")?.proficiency_grants || []) === beforeGrants
      ? ok("undo restores both species skills and tag proficiency grants")
      : fail("undo after species skill/tag proficiency edit broken");
    const checked = rows.find(r => r.querySelector(".sp-skill-check").checked);
    const checkedId = checked.dataset.skillId;
    checked.querySelector(".sp-skill-check").checked = false;
    checked.querySelector(".sp-skill-check").dispatchEvent(new w.Event("change", { bubbles: true }));
    d.getElementById("btnSaveSpSkills").click(); await sleep(60);
    const afterRemove = w.__rearrangeTest.getSpSkills("Goblin");
    !afterRemove.some(e => e.skill_id === checkedId) ? ok(`unchecked skill removed (${(w.ASCEND_DATA.skills.find(s => s.skill_id === checkedId) || {}).name})`) : fail("unchecked skill still present after save: " + JSON.stringify(afterRemove));
    d.getElementById("btnUndoShift").click(); await sleep(50);
  } else fail("no Edit Skills button in inspector");

  // The main creature editor uses the same proficiency control and stores direct grants.
  const editCreatureButton = d.getElementById("btnEditCreature");
  if (editCreatureButton) {
    const beforeCreatureGrants = JSON.stringify(w.__rearrangeTest.getCreatureRecord("Goblin")?.proficiency_grants || []);
    editCreatureButton.click(); await sleep(40);
    const mainEditor = d.getElementById("ecProfEditor");
    d.getElementById("ecSpeciesTitles")
      ? ok("species editor exposes a separate Species Titles / Epithets field")
      : fail("species editor is missing the Species Titles / Epithets field");
    const promptContextButtons = ["btnAppearanceContext","btnBioContext","btnFullArtworkContext","btnPortraitArtworkContext","btnDetailedArtworkContext","btnAnalysisContext"];
    const promptContextUiReady = promptContextButtons.every(id => !!d.getElementById(id)) && !!d.getElementById("ecFullArtworkContextPanel") && !!d.getElementById("ecAnalysisContextPanel");
    if (promptContextUiReady) {
      d.getElementById("btnFullArtworkContext").click();
      const promptPanel = d.getElementById("ecFullArtworkContextPanel");
      const rankControl = promptPanel.querySelector('[data-aspect-mode="danger_rank"]');
      const profiles = promptPanel.querySelector("[data-profile-select]");
      const reviewButton = promptPanel.querySelector("[data-mark-reviewed]");
      const batchInput = promptPanel.querySelector("[data-batch-names]");
      rankControl && rankControl.value === "influence" && promptPanel.textContent.includes("Danger Rank") && profiles?.options.length >= 6 && reviewButton
        ? ok("prompt context panel exposes grouped aspects and built-in profiles")
        : fail("prompt aspect settings panel missing recommended defaults or profiles");
      batchInput.value = "Goblin, Species That Does Not Exist";
      promptPanel.querySelector("[data-batch-preview]").click();
      promptPanel.querySelector("[data-batch-apply]").disabled && promptPanel.querySelector("[data-batch-result]").textContent.includes("missing")
        ? ok("batch context application requires a successful species validation preview") : fail("batch context validation did not block an invalid species");
      promptPanel.querySelector("[data-preview]").click();
      promptPanel.querySelector("[data-preview-text]").textContent.includes("prompt")
        ? ok("context panel previews the exact prompt and structured context payload") : fail("exact prompt preview was not rendered");
      promptPanel.querySelector("[data-export]").click();
      let exportValid = false; try { exportValid = JSON.parse(promptPanel.querySelector("[data-profile-json]").value).schema === 1; } catch (err) {}
      exportValid ? ok("context profiles can be exported independently as JSON") : fail("separate profile export did not produce a valid package");
      d.getElementById("btnFullArtworkContext").click();
    } else fail("one or more prompt context settings buttons/panels are missing");
    const racialRow = mainEditor?.querySelector('[data-prof-tag-row][data-tag="Racial"]');
    const racialCheck = racialRow?.querySelector(".sp-prof-check");
    if (racialCheck) {
      racialCheck.checked = true; racialCheck.dispatchEvent(new w.Event("change", { bubbles: true }));
      const levels = racialRow.querySelector('.sp-prof-number[data-prof-field="levels"]');
      levels.value = "1.75";
      racialRow.querySelector('.sp-prof-number[data-prof-field="learning_bonus_percent"]').value = "12.5";
      racialRow.querySelector('.sp-prof-number[data-prof-field="resource_cost_percent"]').value = "-20.25";
      racialRow.querySelector('.sp-prof-number[data-prof-field="power_effect_buff_percent"]').value = "33.5";
      d.getElementById("btnSaveCreature").click(); await sleep(60);
      const saved = w.__rearrangeTest.getCreatureRecord("Goblin")?.proficiency_grants?.find(g => g.tag === "Racial");
      saved?.levels === 1.75 && saved.learning_bonus_percent === 12.5 && saved.resource_cost_percent === -20.25 && saved.power_effect_buff_percent === 33.5
        ? ok("main creature editor reuses and saves the shared proficiency controls")
        : fail("main creature editor did not persist shared proficiency controls: " + JSON.stringify(saved));
      d.getElementById("btnUndoShift").click(); await sleep(50);
      JSON.stringify(w.__rearrangeTest.getCreatureRecord("Goblin")?.proficiency_grants || []) === beforeCreatureGrants
        ? ok("undo restores proficiency grants edited from main creature editor")
        : fail("main creature editor proficiency undo failed");
    } else fail("main creature editor is missing the shared skill-tag proficiency editor");
  } else fail("main creature editor button not found for shared-proficiency regression test");

  // Species proficiency bonuses add across tags and evolution ancestry.
  const proficiencyTags = w.__rearrangeTest.getSpeciesSkillTagOptions();
  ["Paralytic", "Racial", "Passive", "Poisonous"].every(tag => proficiencyTags.includes(tag))
    ? ok("species proficiency options include Paralytic, Racial, Passive, and Poisonous skill tags")
    : fail("species proficiency options are missing expected skill tags: " + JSON.stringify(proficiencyTags));
  const legacyGrant = w.migrateDatasetForTest({ creatures: [{ species: "Legacy Creature", proficiency_grants: [{ category: "Racial", levels: 2 }] }] }).creatures[0].proficiency_grants[0];
  legacyGrant?.tag === "Racial" && legacyGrant?.levels === 2 && legacyGrant.learning_bonus_percent === 0 &&
    legacyGrant.resource_cost_percent === 0 && legacyGrant.power_effect_buff_percent === 0 && !("category" in legacyGrant)
    ? ok("legacy category proficiency grants migrate and receive zeroed modifier defaults")
    : fail("legacy proficiency migration failed: " + JSON.stringify(legacyGrant));

  const originalGoblinGrants = w.__rearrangeTest.getCreatureRecord("Goblin")?.proficiency_grants || [];
  w.__rearrangeTest.setProficiencyGrantsForTest("Goblin", [
    { tag: "Racial", levels: 1, learning_bonus_percent: 10, resource_cost_percent: 20, power_effect_buff_percent: 30 },
    { tag: "Passive", levels: 2, learning_bonus_percent: 5, resource_cost_percent: -15, power_effect_buff_percent: 40 }
  ]);
  const multiTagLevel = w.__rearrangeTest.getEffectiveSpeciesSkillLevel("Goblin", { tags: ["Racial", "Passive"], max_level: 10 }, 1);
  multiTagLevel === 4
    ? ok("matching skill tags add their proficiency levels together")
    : fail("matching skill-tag levels did not add: " + multiTagLevel);
  const combinedModifiers = w.__rearrangeTest.getSpeciesSkillProficiencyModifiers("Goblin", { tags: ["Racial", "Passive"] });
  combinedModifiers.levels === 3 && combinedModifiers.learning_bonus_percent === 15 &&
    combinedModifiers.resource_cost_percent === 5 && combinedModifiers.power_effect_buff_percent === 70
    ? ok("all three percentage modifiers add across every matching tag")
    : fail("matching tag modifiers did not add: " + JSON.stringify(combinedModifiers));
  const learningMultiplier = w.__rearrangeTest.getSpeciesSkillLearningRateMultiplier("Goblin", { tags: ["Racial", "Passive"] });
  Math.abs(learningMultiplier - 1.15) < 0.0001
    ? ok("learning bonus converts to the expected learning-rate multiplier")
    : fail("learning-rate multiplier was not computed correctly: " + learningMultiplier);
  const adjustedPower = w.__rearrangeTest.getAdjustedSkillPower({ base_power: 100, max_level: 10, tags: ["Racial", "Passive"] }, "Goblin", 1);
  adjustedPower === 680
    ? ok("power/effect bonus scales the proficiency-adjusted skill power")
    : fail("power/effect bonus did not scale skill power: " + adjustedPower);
  const adjustedCost = w.__rearrangeTest.getAdjustedSkillCost("10 Stamina + 4 Mana", 50);
  adjustedCost === "15 Stamina + 6 Mana"
    ? ok("resource-cost bonus scales each named resource amount")
    : fail("resource-cost bonus calculation failed: " + adjustedCost);
  w.__rearrangeTest.getAdjustedSkillCost("10 Stamina", -250) === "0 Stamina"
    ? ok("resource-cost reductions never create negative resource requirements")
    : fail("resource-cost reduction allowed a negative cost");
  const adjustedStatus = w.__rearrangeTest.getAdjustedStatusBuildup({ tags: ["Racial", "Passive"], status_buildup: { Poison: 5 } }, "Goblin");
  adjustedStatus.Poison === 8.5
    ? ok("power/effect bonus also scales skill status buildup")
    : fail("power/effect bonus did not scale status buildup: " + JSON.stringify(adjustedStatus));
  const cappedSkillLevel = w.__rearrangeTest.getEffectiveSpeciesSkillLevel("Goblin", { tags: ["Racial"], max_level: 2 }, 2);
  cappedSkillLevel === 2 ? ok("tag proficiency never raises a skill above its max level") : fail("tag proficiency exceeded max skill level: " + cappedSkillLevel);

  const inheritedTagLevel = w.__rearrangeTest.getInheritedSpeciesProficiencies("Goblin Archer").find(g => g.tag === "Racial")?.levels;
  inheritedTagLevel === 1
    ? ok("skill-tag proficiency is inherited from its parent and retains the parent's current level")
    : fail("inherited Racial proficiency did not retain the parent's current level: " + inheritedTagLevel);

  w.__rearrangeTest.setProficiencyGrantsForTest("Goblin", [{ tag: "Racial", levels: 2 }]);
  const racialPassiveTotal = w.__rearrangeTest.computeCombinedStats("Goblin", { CON: 10 }, [{ skill_id: "adamant_carapace", level: 1 }]).CON.total;
  racialPassiveTotal === 34
    ? ok("Racial tag proficiency scales matching passive stat buffs")
    : fail("Racial tag proficiency did not scale passive stat buffs: " + racialPassiveTotal);

  const proficiencyAttacker = { species: "Goblin", base_stats: { STR: 10, AGI: 10 }, species_skills: [{ skill_id: "swordsmanship", level: 1 }] };
  const proficiencyDefender = { species: "Proficiency Test Target", base_stats: { AGI: 10 }, defense_stats: { "Physical DEF": 20, "VS Slash": 20 } };
  w.__rearrangeTest.setProficiencyGrantsForTest("Goblin", []);
  const untrainedTagPower = w.__rearrangeTest.offensiveRating(proficiencyAttacker, proficiencyDefender);
  w.__rearrangeTest.setProficiencyGrantsForTest("Goblin", [{ tag: "Weapon", levels: 2 }]);
  const trainedTagPower = w.__rearrangeTest.offensiveRating(proficiencyAttacker, proficiencyDefender);
  trainedTagPower > untrainedTagPower * 2.99 && trainedTagPower < untrainedTagPower * 3.01
    ? ok("Weapon tag proficiency scales active skill power in duel estimates")
    : fail("Weapon tag proficiency did not scale active skill power: " + untrainedTagPower + " -> " + trainedTagPower);

  w.__rearrangeTest.setProficiencyGrantsForTest("Goblin", [{ tag: "NotARealSkillTag", levels: 2 }]);
  const badSkillTagGrant = w.__rearrangeTest.validateDataset().some(issue => issue.msg.includes("invalid skill tag"));
  badSkillTagGrant ? ok("Data Health rejects unknown skill-tag proficiency grants") : fail("Data Health accepted an unknown skill-tag proficiency");
  w.__rearrangeTest.setProficiencyGrantsForTest("Goblin", [{ tag: "Racial", levels: 1, learning_bonus_percent: "not-a-number" }]);
  const badProficiencyPercent = w.__rearrangeTest.validateDataset().some(issue => issue.msg.includes("learning_bonus_percent must be a finite number"));
  badProficiencyPercent ? ok("Data Health rejects non-numeric proficiency percentage values") : fail("Data Health accepted a non-numeric proficiency percentage");
  w.__rearrangeTest.setProficiencyGrantsForTest("Goblin", originalGoblinGrants);

  // Imported Stat & Ability Skills: all source entries remain searchable in the live skill catalogue.
  const spiderSkills = w.ASCEND_DATA.skills.filter(s => s.source_url === "https://kumodesu.fandom.com/wiki/System/Skills/Stat_%26_Ability_Skills");
  const spiderGroups = new Set(spiderSkills.map(s => s.source_group));
  spiderSkills.length === 38 && spiderGroups.size === 14 && spiderSkills.every(s => s.activation === "Passive" && s.source_tier >= 1 && s.source_tier <= 3 && s.source_japanese_name && s.stat_buffs && Object.keys(s.stat_buffs.flat || {}).length === 0)
    ? ok("all 38 imported Stat & Ability Skills retain source group, tier, Japanese name, and un-invented bonus values")
    : fail("Stat & Ability Skills import incomplete or contains inferred numeric buffs: " + spiderSkills.length + "/" + spiderGroups.size);
  ["HP Auto-Recovery","Ultimate Life","Skanda","Technique User"].every(n => spiderSkills.some(s => s.name === n))
    ? ok("Stat & Ability Skills catalogue includes representative recovery, stat, and translation entries")
    : fail("Stat & Ability Skills catalogue is missing representative entries");

  const imageIdentityProbe = { species: "Asset Probe", images: ["image-a", "image-b"] };
  const initialAssetIds = w.__rearrangeTest.ensureCreatureImageAssetsForTest(imageIdentityProbe);
  const stableSecondAsset = initialAssetIds[1];
  w.__rearrangeTest.reorderCreatureImageForTest(imageIdentityProbe, 1, 0);
  const reorderKeepsAssetIdentity = imageIdentityProbe.images[0] === "image-b" && imageIdentityProbe.image_asset_ids[0] === stableSecondAsset;
  w.__rearrangeTest.removeCreatureImageForTest(imageIdentityProbe, 0);
  const appendAssetId = w.__rearrangeTest.appendCreatureImageForTest(imageIdentityProbe, "image-c");
  const replacedAssetProbe = { images: ["replacement"], image_asset_ids: [stableSecondAsset], image_asset_fingerprints: [imageIdentityProbe.image_asset_fingerprints[0]] };
  w.__rearrangeTest.ensureCreatureImageAssetsForTest(replacedAssetProbe);
  reorderKeepsAssetIdentity && initialAssetIds.length === 2 && new Set(initialAssetIds).size === 2 &&
    imageIdentityProbe.image_asset_ids.length === imageIdentityProbe.images.length && appendAssetId &&
    replacedAssetProbe.image_asset_ids[0] !== stableSecondAsset
    ? ok("per-image asset IDs remain attached through reorder/remove/add and are regenerated when image content is replaced")
    : fail("per-image asset identity drifted during image mutations or replacement");
  const strippedAssetProbe = { images: [], image_asset_ids: [stableSecondAsset], image_asset_fingerprints: ["pending"] };
  w.__rearrangeTest.ensureCreatureImageAssetsForTest(strippedAssetProbe);
  strippedAssetProbe.image_asset_ids[0] === stableSecondAsset
    ? ok("image asset identities survive stripped localStorage images until IndexedDB recovery")
    : fail("stripped image bytes caused their asset identities to be discarded");
  const integrityProbe = w.__rearrangeTest.workspaceIntegrityIssuesForTest(
    [
      { id:"duplicate-creature", species:"Integrity One", images:["image-bytes"], image_asset_ids:[], species_skills:[{skill_id:"missing-skill"}] },
      { id:"duplicate-creature", species:"Integrity Two", images:[], image_asset_ids:[] }
    ],
    [{ node_id:"integrity-path", source_species:"Integrity One", target_species:"Missing Species" }],
    [], [], [], []
  );
  integrityProbe.some(i=>i.msg.includes("Duplicate id")) &&
    integrityProbe.some(i=>i.msg.includes("images but 0 asset IDs")) &&
    integrityProbe.some(i=>i.msg.includes("missing skill")) &&
    integrityProbe.some(i=>i.msg.includes("missing target species"))
    ? ok("workspace integrity scanner detects duplicate record IDs, missing image references, and dangling relationships")
    : fail("workspace integrity scanner missed a duplicate ID, missing image reference, or dangling relationship: "+integrityProbe.map(i=>i.msg).join(" | "));
  const destructiveRisk = w.__rearrangeTest.summarizeImportRiskForTest({creatures:[]});
  destructiveRisk.suspicious && destructiveRisk.removed === w.ASCEND_DATA.creatures.length
    ? ok("large destructive imports are classified for explicit review")
    : fail("large destructive import was not flagged for review");
  html.includes('id="btnWorkspaceIntegrity"') && appFile.includes('loader.$("btnWorkspaceIntegrity").addEventListener("click", openWorkspaceIntegrityDashboard)')
    ? ok("workspace integrity dashboard is reachable from the Tools menu")
    : fail("workspace integrity dashboard menu action is missing");
  appFile.includes("Large workspace change detected") && appFile.includes("High-impact import — review required")
    ? ok("large workspace saves and imports require explicit confirmation")
    : fail("large save/import confirmation guard is missing");

  const resourcePoolsPresent = w.ASCEND_DATA.creatures.every(c => ["MaxBlood","MaxSoul","MaxAura"].every(k => Object.prototype.hasOwnProperty.call(c.base_stats || {}, k)));
  resourcePoolsPresent && appFile.includes('id="skResourceCost"') ? ok("species pools and per-skill resource costs are exposed") : fail("resource pools or skill resource-cost editor missing");
  const hiddenFieldProbe = { species: "Hidden Probe", tier: 1, prompt_context_custom: { field: "kept" }, future_creature_field: { nested: [1, 2] } };
  const hiddenFields = w.__rearrangeTest.getCreatureExtraFieldsForTest(hiddenFieldProbe);
  w.__rearrangeTest.applyCreatureExtraFieldsForTest(hiddenFieldProbe, JSON.stringify({ prompt_context_custom: { field: "updated" }, future_creature_field: { nested: [3] }, newly_added_field: true }));
  const hiddenFieldValidation = (() => { try { w.__rearrangeTest.parseCreatureExtraFieldsForTest('{"species":"overwrite"}'); return false; } catch (e) { return true; } })();
  hiddenFields.future_creature_field?.nested?.[1] === 2 && hiddenFieldProbe.species === "Hidden Probe" &&
    hiddenFieldProbe.prompt_context_custom.field === "updated" && hiddenFieldProbe.future_creature_field.nested[0] === 3 &&
    hiddenFieldProbe.newly_added_field === true && hiddenFieldValidation
    ? ok("advanced hidden-field inspector preserves unknown nested data and blocks standard-field overwrite")
    : fail("hidden-field JSON editing dropped unknown properties or allowed standard-field collisions");
  appFile.includes('id="ecExtraFields"') && appFile.includes("parseCreatureExtraFields(loader.$(\"ecExtraFields\").value)")
    ? ok("creature editor exposes validated advanced JSON fields and per-image asset IDs")
    : fail("creature editor hidden-field inspector or asset identity display is missing");

  const bootMs = Date.now() - w.__BOOT_T0__;
  bootMs < 22000 ? ok(`perf: full smoke sequence in ${bootMs}ms (< 22000ms budget; local runs ~8s, CI runners are slower)`) : fail(`perf budget exceeded: ${bootMs}ms`);

  const noMana = w.ASCEND_DATA.creatures.filter(c => !((c.base_stats || {}).MaxMana > 0));
  noMana.length === 0 ? ok(`all ${w.ASCEND_DATA.creatures.length} species carry a MaxMana pool`) : fail("species missing MaxMana: " + noMana.slice(0, 5).map(c => c.species).join(", "));

  if (process.exitCode !== 1) console.log("\nALL SMOKE TESTS PASSED");
  dom.window.close();
})().catch(e => { console.error("test crashed:", e && e.message, e && e.stack); process.exit(1); });
