/* ASCEND Bestiary, Skills, Equipment & Evolution Studio — application logic.
   Data lives in js/data.js (generated from data/*.json by tools/build-data.js). */
(function () {
"use strict";

const loader = {
  cache: {},
  $(id) { return document.getElementById(id); }
};

function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

function subseq(word, needle) {
  let i = 0;
  for (const ch of needle) { if (ch === " ") continue; i = word.indexOf(ch, i); if (i === -1) return false; i++; }
  return true;
}
function fuzzyMatch(hay, needle) {
  hay = String(hay).toLowerCase(); needle = String(needle).toLowerCase().trim();
  if (!needle) return true;
  return hay.split(/\s+/).some(tok => tok.includes(needle) || (needle.length >= 3 && subseq(tok, needle)));
}
const TIME_OF_DAY_OPTIONS = ["any","Morning","Daytime","Evening","Midnight"];
const RARITY_OPTIONS = ["Common","Rare","Mythic","Fallen"];
const SKILL_RANK_OPTIONS = ["Common","Uncommon","Rare","Mythic","Innate Only"];
const SKILL_ACT_OPTIONS = ["Passive","Active","Active + Passive"];
const EQUIP_SLOTS = ["Weapon","Armor","Accessory"];
const DAMAGE_TYPES = ["Physical - Regular","Physical - Strike","Physical - Slash","Physical - Thrust","Magic","Fire","Lightning","Holy","Void","Water"];

const PROMPT_CONTEXT_TYPES = { appearance:"Appearance", bio:"Species Bio", full:"Full Artwork", portrait:"Portrait", detailed:"Detailed Artwork", analysis:"Species Analysis" };
const PROMPT_CONTEXT_MODES = [{value:"auto",label:"Automatic"},{value:"influence",label:"Influence"},{value:"mention",label:"Mention"},{value:"ignore",label:"Ignore"}];
const PROMPT_CONTEXT_ASPECTS = [
  {key:"species",label:"Species identity",group:"Identity"},
  {key:"danger_rank",label:"Danger Rank",group:"Progression"},
  {key:"tier",label:"Evolution Tier",group:"Progression"},
  {key:"rarity",label:"Rarity",group:"Progression"},
  {key:"appearance",label:"Existing Appearance",group:"Physical traits"},
  {key:"anatomy",label:"Anatomy details",group:"Physical traits"},
  {key:"size_height",label:"Size / Height",group:"Physical traits"},
  {key:"tags",label:"Species tags",group:"Physical traits"},
  {key:"habitat",label:"Habitat",group:"Ecology"},
  {key:"climate",label:"Climate",group:"Ecology"},
  {key:"diet",label:"Diet",group:"Ecology"},
  {key:"diet_web",label:"Food-web relationships",group:"Ecology"},
  {key:"activity_budget",label:"Activity patterns",group:"Ecology"},
  {key:"reproduction",label:"Reproduction",group:"Ecology"},
  {key:"life_expectancy_years",label:"Life expectancy",group:"Ecology"},
  {key:"maturity_days",label:"Maturity period",group:"Ecology"},
  {key:"fear_triggers",label:"Fear triggers",group:"Ecology"},
  {key:"vocalization",label:"Vocalization",group:"Ecology"},
  {key:"symbionts",label:"Symbiotic relationships",group:"Ecology"},
  {key:"territory_km2",label:"Territory range",group:"Ecology"},
  {key:"wild_vs_raised_note",label:"Wild vs. raised behavior",group:"Ecology"},
  {key:"behavior",label:"Behavior",group:"Behavior & abilities"},
  {key:"combat_style",label:"Combat style",group:"Behavior & abilities"},
  {key:"species_skills",label:"Species skills",group:"Behavior & abilities"},
  {key:"skill_tags",label:"Skill tags",group:"Behavior & abilities"},
  {key:"proficiency_grants",label:"Species proficiencies",group:"Behavior & abilities"},
  {key:"species_titles",label:"Species titles",group:"Behavior & abilities"},
  {key:"related_species",label:"Evolutionary kin",group:"Lineage & power"},
  {key:"evolution_lore",label:"Evolution lore",group:"Lineage & power"},
  {key:"base_stats",label:"Base stats",group:"Lineage & power"},
  {key:"defense_stats",label:"Defense stats",group:"Lineage & power"}
];
const PROMPT_CONTEXT_DEFAULTS = {
  appearance:{species:"mention",anatomy:"mention",size_height:"mention",appearance:"auto",tags:"influence",related_species:"mention",habitat:"ignore",climate:"ignore",danger_rank:"ignore",tier:"ignore",rarity:"ignore",base_stats:"ignore",defense_stats:"ignore",species_skills:"ignore",skill_tags:"ignore",proficiency_grants:"ignore",evolution_lore:"ignore"},
  bio:{species:"mention",danger_rank:"influence",tier:"influence",rarity:"influence",appearance:"influence",anatomy:"influence",size_height:"influence",tags:"influence",habitat:"mention",climate:"influence",diet:"mention",diet_web:"influence",activity_budget:"mention",reproduction:"influence",life_expectancy_years:"influence",maturity_days:"influence",fear_triggers:"influence",vocalization:"mention",symbionts:"influence",territory_km2:"influence",wild_vs_raised_note:"influence",behavior:"mention",combat_style:"influence",related_species:"influence",species_skills:"ignore",skill_tags:"ignore",proficiency_grants:"ignore",base_stats:"ignore",defense_stats:"ignore",evolution_lore:"ignore"},
  full:{species:"mention",appearance:"mention",anatomy:"mention",size_height:"mention",tags:"influence",related_species:"influence",habitat:"influence",behavior:"influence",combat_style:"influence",danger_rank:"influence",species_skills:"influence",skill_tags:"influence",tier:"ignore",rarity:"ignore",base_stats:"ignore",defense_stats:"ignore",proficiency_grants:"ignore",evolution_lore:"ignore"},
  portrait:{species:"mention",appearance:"mention",anatomy:"mention",tags:"influence",related_species:"influence",danger_rank:"ignore",tier:"ignore",rarity:"ignore",size_height:"ignore",habitat:"ignore",behavior:"ignore",combat_style:"ignore",species_skills:"ignore",skill_tags:"ignore",proficiency_grants:"ignore",base_stats:"ignore",defense_stats:"ignore",evolution_lore:"ignore"},
  detailed:{species:"mention",appearance:"mention",anatomy:"mention",habitat:"mention",behavior:"mention",activity_budget:"mention",diet:"influence",climate:"influence",diet_web:"influence",combat_style:"influence",species_skills:"influence",skill_tags:"influence",related_species:"influence",danger_rank:"influence",tier:"ignore",rarity:"ignore",size_height:"influence",tags:"influence",proficiency_grants:"ignore",base_stats:"ignore",defense_stats:"ignore",evolution_lore:"influence"},
  analysis:{species:"mention",danger_rank:"influence",tier:"influence",rarity:"influence",appearance:"influence",anatomy:"influence",size_height:"influence",tags:"influence",habitat:"influence",behavior:"influence",combat_style:"influence",species_skills:"influence",skill_tags:"influence",proficiency_grants:"influence",related_species:"influence",base_stats:"mention",defense_stats:"mention",species_titles:"influence",evolution_lore:"ignore"}
};
function createDefaultPromptAspectSettings() {
  const settings = {};
  Object.keys(PROMPT_CONTEXT_TYPES).forEach(type => {
    settings[type] = {};
    PROMPT_CONTEXT_ASPECTS.forEach(aspect => { settings[type][aspect.key] = "ignore"; });
    Object.assign(settings[type], PROMPT_CONTEXT_DEFAULTS[type] || {});
  });
  return settings;
}
function normalizePromptAspectSettings(saved) {
  const normalized = createDefaultPromptAspectSettings();
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) return normalized;
  Object.keys(PROMPT_CONTEXT_TYPES).forEach(type => {
    const source = saved[type];
    if (!source || typeof source !== "object" || Array.isArray(source)) return;
    PROMPT_CONTEXT_ASPECTS.forEach(aspect => {
      if (PROMPT_CONTEXT_MODES.some(mode => mode.value === source[aspect.key])) normalized[type][aspect.key] = source[aspect.key];
    });
  });
  return normalized;
}

function clonePromptSettings(settings) {
  return JSON.parse(JSON.stringify(normalizePromptAspectSettings(settings)));
}
function createDefaultPromptSourcePriority() {
  return Object.fromEntries(Object.keys(PROMPT_CONTEXT_TYPES).map(type => [type, "target_species"]));
}
function normalizePromptSourcePriority(source) {
  const result = createDefaultPromptSourcePriority();
  Object.keys(result).forEach(type => {
    if (["target_species","appearance_first","most_specific"].includes(source?.[type])) result[type] = source[type];
  });
  return result;
}
function registerPromptCustomAspect(name, description = "", keyOverride = "", aliases = []) {
  const label = String(name || "").trim().slice(0,60);
  if (!label) throw Error("Enter a name for the custom aspect.");
  const key = keyOverride || ("custom_" + label.toLowerCase().replace(/[^a-z0-9]+/g,"_").replace(/^_|_$/g,"").slice(0,36));
  if (!/^custom_[a-z0-9_]{1,40}$/.test(key)) throw Error("Custom aspect key is invalid.");
  if (PROMPT_CONTEXT_ASPECTS.some(aspect => aspect.key === key)) throw Error("An aspect with that name already exists.");
  const aliasList = [...new Set((Array.isArray(aliases) ? aliases : String(aliases || "").split(",")).map(value=>String(value||"").trim().slice(0,60)).filter(value=>value && value.toLowerCase()!==label.toLowerCase()))];
  const aspect = { key, label, aliases:aliasList, group:"Custom aspects", custom:true, description:String(description || "").trim().slice(0,180) };
  PROMPT_CONTEXT_ASPECTS.push(aspect);
  Object.keys(PROMPT_CONTEXT_TYPES).forEach(type => {
    PROMPT_CONTEXT_DEFAULTS[type][key] = "ignore";
    state.promptAspectSettings[type][key] = "ignore";
  });
  state.promptCustomAspects = [...(state.promptCustomAspects || []), aspect];
  return aspect;
}
function createBuiltinPromptContextProfiles() {
  const base = createDefaultPromptAspectSettings();
  const strict = clonePromptSettings(base);
  ["bio","full","detailed","analysis"].forEach(type => {
    ["danger_rank","tier","rarity","species_skills","skill_tags","proficiency_grants","base_stats","defense_stats","evolution_lore"].forEach(key => { strict[type][key] = "ignore"; });
  });
  const evolution = clonePromptSettings(base);
  Object.keys(evolution).forEach(type => {
    evolution[type].tier = "influence";
    evolution[type].evolution_lore = ["bio","detailed","analysis"].includes(type) ? "mention" : "influence";
    evolution[type].related_species = "mention";
  });
  const artistic = clonePromptSettings(base);
  ["full","detailed"].forEach(type => {
    ["habitat","behavior","combat_style","species_skills","skill_tags","related_species","danger_rank","climate","activity_budget"].forEach(key => { artistic[type][key] = "influence"; });
    artistic[type].tier = "ignore"; artistic[type].rarity = "ignore";
  });
  return [
    {id:"builtin_strict_natural_history",name:"Strict Natural History",builtin:true,settings:strict},
    {id:"builtin_fantasy_bestiary",name:"Fantasy Bestiary",builtin:true,settings:base},
    {id:"builtin_evolution_focused",name:"Evolution-Focused",builtin:true,settings:evolution},
    {id:"builtin_artistic_interpretation",name:"Artistic Interpretation",builtin:true,settings:artistic}
  ];
}
function createBuiltinPromptTaskPresets() {
  const make = (type, rules) => {
    const settings = createDefaultPromptAspectSettings();
    Object.keys(settings[type]).forEach(key => { settings[type][key] = "ignore"; });
    Object.assign(settings[type], rules);
    return settings;
  };
  return [
    {id:"task_anatomy_only",name:"Anatomy Only",type:"appearance",settings:make("appearance",{species:"mention",appearance:"mention",anatomy:"mention",size_height:"mention",tags:"influence",related_species:"mention"})},
    {id:"task_habitat_study",name:"Habitat Study",type:"detailed",settings:make("detailed",{species:"mention",habitat:"mention",climate:"mention",diet:"influence",diet_web:"mention",behavior:"mention",activity_budget:"mention",reproduction:"influence",related_species:"influence",appearance:"influence"})},
    {id:"task_combat_silhouette",name:"Combat Silhouette",type:"full",settings:make("full",{species:"mention",appearance:"mention",anatomy:"mention",size_height:"mention",combat_style:"influence",danger_rank:"influence",behavior:"influence",species_skills:"influence",tags:"influence",related_species:"influence"})},
    {id:"task_field_guide_plate",name:"Field-Guide Plate",type:"full",settings:make("full",{species:"mention",appearance:"mention",anatomy:"mention",size_height:"mention",tags:"influence",habitat:"influence",related_species:"mention"})}
  ];
}
function normalizePromptContextProfiles(saved) {
  const base = createBuiltinPromptContextProfiles();
  const custom = Array.isArray(saved) ? saved.filter(profile => profile && typeof profile.id === "string" && !profile.builtin && typeof profile.name === "string")
    .map(profile => ({id:profile.id.slice(0,80),name:profile.name.slice(0,80),builtin:false,settings:normalizePromptAspectSettings(profile.settings)})) : [];
  return [...base,...custom];
}
function promptSettingsFor(type, species = "", scope = "shared") {
  const global = clonePromptSettings(state.promptAspectSettings)[type] || {};
  if (scope === "species" && species) return Object.assign(global, state.promptSpeciesOverrides?.[species]?.[type] || {});
  return global;
}
function effectivePromptContextMode(c, type, aspectKey) {
  const override = c?.species && state.promptSpeciesOverrides?.[c.species]?.[type]?.[aspectKey];
  return override || state.promptAspectSettings?.[type]?.[aspectKey] || PROMPT_CONTEXT_DEFAULTS[type]?.[aspectKey] || "ignore";
}
function registerPromptHistory(type, species, promptText, outputText, context, scope = "shared", targetField = "") {
  if (!String(outputText || "").trim()) return;
  const settings = scope === "species"
    ? Object.assign({}, state.promptAspectSettings[type] || {}, state.promptSpeciesOverrides?.[species]?.[type] || {})
    : clonePromptSettings(state.promptAspectSettings)[type];
  const item = {
    id:"prompt_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2,7),
    type, species, created_at:new Date().toISOString(), prompt:String(promptText || ""),
    output:String(outputText || ""), context:JSON.parse(JSON.stringify(context || {})),
    settings:JSON.parse(JSON.stringify(settings || {})), source_priority:state.promptSourcePriority?.[type] || "target_species",
    proficiency_scope:state.promptProficiencyScope?.[type] || "inherited", setting_scope:scope,
    target_field:targetField || ({appearance:"ecAppearance",bio:"ecBio",full:"ecImagePrompt",portrait:"ecPortraitImagePrompt",detailed:"ecDetailedImagePrompt",analysis:"ecPowerEstimate"}[type] || "")
  };
  state.promptContextHistory = [item,...(state.promptContextHistory || [])].slice(0,100);
  saveStateLocal();
  return item;
}

function diffPromptVersions(savedText,currentText) {
  const saved=String(savedText||"").split("\n"), current=String(currentText||"").split("\n");
  if(saved.length*current.length>90000) return "SAVED VERSION:\n"+saved.join("\n")+"\n\nCURRENT VERSION:\n"+current.join("\n");
  const dp=Array.from({length:saved.length+1},()=>new Uint16Array(current.length+1));
  for(let i=saved.length-1;i>=0;i--) for(let j=current.length-1;j>=0;j--)
    dp[i][j]=saved[i]===current[j]?dp[i+1][j+1]+1:Math.max(dp[i+1][j],dp[i][j+1]);
  const out=["  Shared lines are prefixed with two spaces; - marks removed lines; + marks added lines."];
  let i=0,j=0;
  while(i<saved.length||j<current.length) {
    if(i<saved.length&&j<current.length&&saved[i]===current[j]) {out.push("  "+saved[i]);i++;j++;}
    else if(i<saved.length&&(j>=current.length||dp[i+1][j]>=dp[i][j+1])) out.push("- "+saved[i++]);
    else out.push("+ "+current[j++]);
  }
  return out.join("\n");
}

function promptHistoryFor(type, species) {
  return (state.promptContextHistory || []).filter(item => item.type === type && item.species === species).slice(0,20);
}
function promptDataWarnings(c, type) {
  const warnings = [];
  const required = type === "appearance" ? ["appearance"] : type === "bio" ? ["habitat","diet","behavior"] : type === "analysis" ? ["appearance","base_stats","defense_stats"] : ["appearance"];
  required.forEach(key => {
    const val = key === "appearance" ? c?.appearance : c?.[key];
    if (val === undefined || val === null || val === "" || (Array.isArray(val) && !val.length)) warnings.push("Missing " + (PROMPT_CONTEXT_ASPECTS.find(x=>x.key===key)?.label || key) + " data; output quality may be limited.");
  });
  const settings = promptSettingsFor(type,c?.species,"species");
  const missingMention = PROMPT_CONTEXT_ASPECTS.filter(aspect => settings[aspect.key] === "mention").filter(aspect => {
    const val = aspect.custom ? (c?.prompt_context_custom?.[aspect.key] || aspect.aliases?.map(alias=>c?.prompt_context_custom?.[alias]).find(value=>String(value||"").trim())) : (c?.[aspect.key] ?? (aspect.key === "appearance" ? c?.appearance : null));
    return val === undefined || val === null || val === "" || (Array.isArray(val) && !val.length);
  }).map(aspect => aspect.label);
  if (missingMention.length) warnings.push("Selected for explicit mention but no source value exists: " + missingMention.join(", ") + ".");
  const kin = relatedSpeciesForAppearance(c,4);
  if (kin.some(x=>x.appearance) && c?.appearance && kin.some(x=>String(x.appearance).trim() !== String(c.appearance).trim())) warnings.push("Evolutionary kin have different Appearance descriptions. Use the target species' own Appearance as the anatomy authority; never copy a kin-only trait.");
  const reviewedAt = Date.parse(c?.prompt_context_reviewed_at || "");
  const reviewAgeDays = Number.isFinite(reviewedAt) ? Math.floor((Date.now()-reviewedAt)/86400000) : null;
  if (reviewAgeDays === null) warnings.push("Source data has not been marked reviewed; verify the current fields before relying on this prompt.");
  else if (reviewAgeDays > 180) warnings.push("Source data was last reviewed " + reviewAgeDays + " days ago; re-check for outdated values.");
  return warnings;
}
function promptTextForType(type,c) {
  if (type === "appearance") return appearanceDraftPrompt(c, []);
  if (type === "bio") return speciesBioPrompt(c) + " Reply with ONLY that text — no quotes, no labels, no markdown, no commentary.";
  if (type === "full") return artworkPromptPrompt(c,"full");
  if (type === "portrait") return artworkPromptPrompt(c,"portrait");
  if (type === "detailed") return artworkPromptPrompt(c,"detailed");
  if (type === "analysis") return powerEstimatePrompt(c);
  return "";
}
function promptProfileApplyToScope(profile,type,species,scope) {
  const next = normalizePromptAspectSettings(profile.settings);
  if (scope === "species") {
    state.promptSpeciesOverrides[species] = state.promptSpeciesOverrides[species] || {};
    state.promptSpeciesOverrides[species][type] = Object.assign({},next[type]);
  } else state.promptAspectSettings[type] = Object.assign({},next[type]);
}

let state = {
  creatures: JSON.parse(JSON.stringify(window.ASCEND_DATA.creatures)),
  evolutions: JSON.parse(JSON.stringify(window.ASCEND_DATA.evolutions)),
  skills: JSON.parse(JSON.stringify(window.ASCEND_DATA.skills)),
  equipment: JSON.parse(JSON.stringify(window.ASCEND_DATA.equipment)),
  trainingDefs: JSON.parse(JSON.stringify(window.ASCEND_DATA.trainingDefs)),
  regions: JSON.parse(JSON.stringify(window.ASCEND_DATA.regions || [])),
  viewMode: "web",
  playerPreview: false,
  showPortraits: true,
  selectedSpecies: window.ASCEND_DATA.creatures[0]?.species || "Goblin",
  selectedSkillId: window.ASCEND_DATA.skills[0]?.skill_id || "swordsmanship",
  selectedEquipId: window.ASCEND_DATA.equipment[0]?.equip_id || "goblin_shortblade",
  skillPreviewLevel: 1,
  selectedPathIndex: 0,
  defDrawerOpen: false,
  reqDrawerOpen: false,
  simTieMode: "simulation",
  searchQuery: "", filterTier: "all", filterRarity: "all", filterRoot: "all", filterRank: "all", timePreview: "all",
  skillSearch: "", filterSkillTag: "all", filterSkillRank: "all", filterSkillAct: "all",
  equipSearch: "", filterEquipSlot: "all",
  nodePositions: {}, skillMapPositions: {}, skillMapCamera: { x: 40, y: 40, zoom: 0.85 }, skillMapSelectedId: window.ASCEND_DATA.skills[0]?.skill_id || "swordsmanship", skillMapFilterTag: "all", skillMapFilterAct: "all", skillMapFilterRank: "all", pan: { x: 40, y: 40 }, zoom: 0.9,
  undoStack: [], redoStack: [],
  pinned: [], recent: [], selectedSet: [], focusLineage: false, theme: "dark",
  dirty: false, lastSavedAt: null,
  showAllCodex: false, showAllSkills: false, showAllEquip: false,
  history: {}, trajectories: [], envOverlay: false, filterPatron: "all",
  lang: "en", season: "summer", cameraPresets: [], goldenSet: [], trainingJournal: [],
  savedTeams: [], creatureVersions: {}, importSnapshot: null, tourStep: -1, dpoRejectedEdits: {},
  promptAspectSettings: createDefaultPromptAspectSettings(),
  promptContextProfiles: createBuiltinPromptContextProfiles(),
  promptSpeciesOverrides: {},
  promptContextHistory: [],
  promptSourcePriority: createDefaultPromptSourcePriority(),
  promptProficiencyScope: {},
  promptPanelScopes: {},
  promptCustomAspects: [],
  workspaceExtras: {},
  specimens: {}, specimenRecords: [], titles: JSON.parse(JSON.stringify(window.ASCEND_DATA.titles || [])), edgeLabels: false, nodePowerSize: false, densityHeat: false, layoutLock: false, collapsedRoots: []
};

function migrateDataset(p, options = {}) {
  if (Array.isArray(p.creatures)) {
    p.creatures.forEach(c => {
    if (!c.names) c.names = { en: c.species, jp: "" };
    if (!Array.isArray(c.region_ids)) c.region_ids = [];
    if (typeof c.notes !== "string") c.notes = "";
    if (!c.growth_curve) c.growth_curve = "balanced";
    if (!c.migration) c.migration = { spring: c.climate?.zone || "Any climate", summer: c.climate?.zone || "Any climate", autumn: c.climate?.zone || "Any climate", winter: c.climate?.zone || "Any climate" };
    if (typeof c.starred !== "boolean") c.starred = false;
    if (typeof c.prime_example !== "boolean") c.prime_example = false;
    if (typeof c.appearance !== "string") c.appearance = "";
    if (typeof c.image_prompt !== "string") c.image_prompt = "";
    if (typeof c.portrait_image_prompt !== "string") c.portrait_image_prompt = "";
    if (typeof c.detailed_image_prompt !== "string") c.detailed_image_prompt = "";
    if (Array.isArray(c.proficiency_grants)) c.proficiency_grants.forEach(g => {
      if (!g || typeof g !== "object") return;
      if (!g.tag && g.category) g.tag = g.category;
      delete g.category;
      const level = Number(g.levels);
      g.levels = Number.isFinite(level) ? Math.min(20, Math.max(1, Math.round(level * 100) / 100)) : 1;
      ["learning_bonus_percent", "resource_cost_percent", "power_effect_buff_percent"].forEach(field => {
        const value = g[field] === undefined || g[field] === null || g[field] === "" ? 0 : Number(g[field]);
        g[field] = Number.isFinite(value) ? Math.round(value * 100) / 100 : 0;
      });
    });
    if (typeof c.id !== "string" || !c.id) c.id = creatureSlug(c && c.species);
    });
    const idSeen = new Map();
    const usedImageAssetIds = new Set();
    p.creatures.forEach(c => { if (c && typeof c === "object") ensureCreatureImageAssets(c, usedImageAssetIds); });
    p.creatures.forEach(c => {
      if (!c || typeof c.id !== "string" || !c.id) return;
      const first = idSeen.get(c.id);
      if (first && first !== c) {
        let n = 2, cand = `${c.id}-${n}`;
        while (p.creatures.some(x => x && x.id === cand)) cand = `${c.id}-${++n}`;
        c.id = cand;
      }
      idSeen.set(c.id, c);
    });
    const speciesKeys = new Set(p.creatures.map(c => String(c && c.species || "").toLowerCase()).filter(Boolean));
    p.creatures.forEach(c => {
      if (!c || !c.names || typeof c.species !== "string") return;
      if (typeof c.names.en !== "string" || !c.names.en.trim()) { c.names.en = c.species; return; }
      if (c.names.en !== c.species && speciesKeys.has(c.names.en.toLowerCase())) c.names.en = c.species;
    });
  }
  if (!Array.isArray(p)) {
    if (!options.importing && !Array.isArray(p.titles) && Number(p.schema || 0) < 4) p.titles = JSON.parse(JSON.stringify(window.ASCEND_DATA.titles || []));
    if (!options.importing && !Array.isArray(p.specimenRecords) && Number(p.schema || 0) < 4) p.specimenRecords = [];
    if (Array.isArray(p.specimenRecords)) {
      const specimenIds = new Set();
      p.specimenRecords = p.specimenRecords.filter(r => r && typeof r === "object" && typeof r.species === "string" && r.species.trim()).map((r, i) => {
        r.specimen_id = String(r.specimen_id || (creatureSlug(r.species) + "-legacy-" + (i + 1)));
        if (specimenIds.has(r.specimen_id)) r.specimen_id += "-" + (i + 1);
        specimenIds.add(r.specimen_id);
        r.name = String(r.name || r.species + " specimen");
        r.level = Number.isFinite(Number(r.level)) ? Math.max(0, Number(r.level)) : 1;
        r.metrics = r.metrics && typeof r.metrics === "object" ? r.metrics : {};
        r.metrics.by_species = r.metrics.by_species && typeof r.metrics.by_species === "object" ? r.metrics.by_species : {};
        ["monsters_killed","poison_uses","thread_uses","surprise_attacks","healing_actions","rescues","allies_protected","poison_ingestions","drakes_killed"].forEach(k => { const n = Number(r.metrics[k]); r.metrics[k] = Number.isFinite(n) ? Math.max(0,n) : 0; });
        r.earned_title_ids = Array.isArray(r.earned_title_ids) ? [...new Set(r.earned_title_ids.map(String))] : [];
        r.acquired_skill_ids = Array.isArray(r.acquired_skill_ids) ? [...new Set(r.acquired_skill_ids.map(String))] : [];
        r.event_log = Array.isArray(r.event_log) ? r.event_log : [];
        r.stat_snapshot = r.stat_snapshot && typeof r.stat_snapshot === "object" ? r.stat_snapshot : {};
        r.title_awards = r.title_awards && typeof r.title_awards === "object" ? r.title_awards : {};
        return r;
      });
    }
  }
  if (Array.isArray(p.skills)) p.skills.forEach(s => {
    if (typeof s.prime_example !== "boolean") s.prime_example = false;
    if (!s.requires) s.requires = [];
    if (!s.danger_rank) s.danger_rank = "F-Low";
    if (s.cost && typeof s.cost === "object" && !Array.isArray(s.cost)) s.cost = Object.entries(s.cost).map(([k, v]) => `${v} ${k.replace(/^num_/, "")}`).join(", ") || "";
    else if (typeof s.cost !== "string") s.cost = "";
    if (!Array.isArray(s.damage_types)) s.damage_types = s.damage_types ? [String(s.damage_types)] : [];
    if (typeof s.effect !== "string") s.effect = "";
    if (!s.stat_buffs || typeof s.stat_buffs !== "object" || Array.isArray(s.stat_buffs)) s.stat_buffs = { flat: {}, percent: {} };
  });
  if (Array.isArray(p.equipment)) p.equipment.forEach(e => { if (!e.set_bonus) e.set_bonus = null; if (!e.danger_rank) e.danger_rank = "F-Low"; });
  return p;
}

try {
  const saved = localStorage.getItem("ascend_bestiary_v4");
  if (saved) {
    const p = JSON.parse(saved);
    const savedSchema = Number(p.schema) || 0;
    migrateDataset(p);
    if (savedSchema && savedSchema < 4) setTimeout(() => showToast(`Saved workspace uses schema ${savedSchema} — migrated to schema 4. Use Export Center → Full Backup to snapshot the upgraded data.`, "info"), 800);
    const badCreatures = (Array.isArray(p.creatures) ? p.creatures : []).filter(c => !c || typeof c.species !== "string" || !(Number(c.tier) >= 1) || !c.base_stats).length;
    if (Array.isArray(p.creatures) && p.creatures.length && badCreatures < p.creatures.length) {
      state.creatures = p.creatures;
      if (badCreatures) setTimeout(() => showToast(`${badCreatures} saved creature record(s) failed validation — open Data Health for details.`, "warn"), 1200);
    } else if (badCreatures && Array.isArray(p.creatures) && p.creatures.length) {
      setTimeout(() => showToast("Saved dataset failed validation — showing bundled seed data instead.", "error"), 1200);
    }
    if (Array.isArray(p.evolutions)) state.evolutions = p.evolutions;
    if (p.workspaceExtras && typeof p.workspaceExtras === "object") state.workspaceExtras = p.workspaceExtras;
    if (Array.isArray(p.regions)) state.regions = p.regions;
    if (p.trainingDefs && typeof p.trainingDefs === "object") state.trainingDefs = p.trainingDefs;
    if (p.dpoRejectedEdits && typeof p.dpoRejectedEdits === "object") state.dpoRejectedEdits = p.dpoRejectedEdits;
    if (Array.isArray(p.skills) && p.skills.length) state.skills = p.skills;
    if (Array.isArray(p.equipment) && p.equipment.length) state.equipment = p.equipment;
    if (p.nodePositions) state.nodePositions = p.nodePositions;
    if (p.skillMapPositions) state.skillMapPositions = p.skillMapPositions;
    if (p.skillMapCamera) state.skillMapCamera = p.skillMapCamera;
    if (p.skillMapSelectedId) state.skillMapSelectedId = p.skillMapSelectedId;
    if (p.selectedSpecies) state.selectedSpecies = p.selectedSpecies;
    if (p.selectedSkillId) state.selectedSkillId = p.selectedSkillId;
    if (p.selectedEquipId) state.selectedEquipId = p.selectedEquipId;
    if (Array.isArray(p.collapsedRoots)) state.collapsedRoots = p.collapsedRoots;
    if (typeof p.showAllCodex === "boolean") state.showAllCodex = p.showAllCodex;
    if (Array.isArray(p.pinned)) state.pinned = p.pinned;
    if (Array.isArray(p.recent)) state.recent = p.recent;
    if (p.history) state.history = p.history;
    if (p.lang) state.lang = p.lang;
    if (p.season) state.season = p.season;
    if (Array.isArray(p.cameraPresets)) state.cameraPresets = p.cameraPresets;
    if (Array.isArray(p.goldenSet)) state.goldenSet = p.goldenSet;
    if (Array.isArray(p.trainingJournal)) state.trainingJournal = p.trainingJournal;
    if (Array.isArray(p.savedTeams)) state.savedTeams = p.savedTeams;
    if (p.creatureVersions) state.creatureVersions = p.creatureVersions;
    if (p.specimens) state.specimens = p.specimens;
    if (Array.isArray(p.titles)) state.titles = p.titles;
    if (Array.isArray(p.specimenRecords)) state.specimenRecords = p.specimenRecords;
    if (Array.isArray(p.historyRing)) state.historyRing = p.historyRing;
    if (p.undoTop && Array.isArray(p.undoTop.creatures)) { state.undoStack = [p.undoTop]; state.redoStack = []; }
    if (typeof p.edgeLabels === "boolean") state.edgeLabels = p.edgeLabels;
    if (typeof p.nodePowerSize === "boolean") state.nodePowerSize = p.nodePowerSize;
    if (typeof p.densityHeat === "boolean") state.densityHeat = p.densityHeat;
    if (typeof p.layoutLock === "boolean") state.layoutLock = p.layoutLock;
    if (Array.isArray(p.promptCustomAspects)) p.promptCustomAspects.forEach(aspect => { try { registerPromptCustomAspect(aspect?.label, aspect?.description, aspect?.key, aspect?.aliases || []); } catch (err) {} });
    if (p.promptAspectSettings) state.promptAspectSettings = normalizePromptAspectSettings(p.promptAspectSettings);
    if (p.promptContextProfiles) state.promptContextProfiles = normalizePromptContextProfiles(p.promptContextProfiles);
    if (p.promptSpeciesOverrides && typeof p.promptSpeciesOverrides === "object") state.promptSpeciesOverrides = p.promptSpeciesOverrides;
    if (Array.isArray(p.promptContextHistory)) state.promptContextHistory = p.promptContextHistory.slice(0,100);
    if (p.promptSourcePriority) state.promptSourcePriority = normalizePromptSourcePriority(p.promptSourcePriority);
    if (p.promptProficiencyScope && typeof p.promptProficiencyScope === "object") state.promptProficiencyScope = p.promptProficiencyScope;
    if (p.promptPanelScopes && typeof p.promptPanelScopes === "object") state.promptPanelScopes = p.promptPanelScopes;
    if (p.ui) {
      if (p.ui.viewMode) state.viewMode = p.ui.viewMode;
      if (typeof p.ui.zoom === "number") state.zoom = p.ui.zoom;
      if (p.ui.pan) state.pan = p.ui.pan;
      if (typeof p.ui.showPortraits === "boolean") state.showPortraits = p.ui.showPortraits;
      if (typeof p.ui.playerPreview === "boolean") state.playerPreview = p.ui.playerPreview;
      if (p.ui.theme) state.theme = p.ui.theme;
      if (typeof p.ui.envOverlay === "boolean") state.envOverlay = p.ui.envOverlay;
      if (p.ui.filters) Object.assign(state, p.ui.filters);
      if (!["all", "Morning", "Daytime", "Evening", "Midnight"].includes(state.timePreview)) state.timePreview = "all";
    }
  }
} catch (e) {}

function buildSavePayload(options = {}) {
  if (options.recordHistory !== false) pushHistoryRing();
  const payload = {
    creatures: state.creatures, evolutions: state.evolutions, skills: state.skills,
    equipment: state.equipment, trainingDefs: state.trainingDefs, regions: state.regions, nodePositions: state.nodePositions, skillMapPositions: state.skillMapPositions, skillMapCamera: state.skillMapCamera, skillMapSelectedId: state.skillMapSelectedId, selectedSpecies: state.selectedSpecies, selectedSkillId: state.selectedSkillId, selectedEquipId: state.selectedEquipId, collapsedRoots: state.collapsedRoots, showAllCodex: state.showAllCodex,
    pinned: state.pinned, recent: state.recent, history: state.history,
    lang: state.lang, season: state.season, cameraPresets: state.cameraPresets, goldenSet: state.goldenSet,
    trainingJournal: state.trainingJournal, savedTeams: state.savedTeams, creatureVersions: state.creatureVersions,
    dpoRejectedEdits: state.dpoRejectedEdits, specimens: state.specimens, specimenRecords: state.specimenRecords, titles: state.titles, workspaceExtras: state.workspaceExtras,
    promptAspectSettings: normalizePromptAspectSettings(state.promptAspectSettings),
    promptContextProfiles: normalizePromptContextProfiles(state.promptContextProfiles).filter(profile=>!profile.builtin),
    promptSpeciesOverrides: state.promptSpeciesOverrides,
    promptContextHistory: state.promptContextHistory,
    promptSourcePriority: normalizePromptSourcePriority(state.promptSourcePriority),
    promptProficiencyScope: state.promptProficiencyScope,
    promptPanelScopes: state.promptPanelScopes,
    promptCustomAspects: state.promptCustomAspects,
    edgeLabels: state.edgeLabels, nodePowerSize: state.nodePowerSize, densityHeat: state.densityHeat, layoutLock: state.layoutLock,
    ui: { viewMode: state.viewMode, zoom: state.zoom, pan: state.pan, showPortraits: state.showPortraits, playerPreview: state.playerPreview, theme: state.theme, envOverlay: state.envOverlay,
      filters: { searchQuery: state.searchQuery, filterTier: state.filterTier, filterRarity: state.filterRarity, filterRoot: state.filterRoot, filterRank: state.filterRank, filterPatron: state.filterPatron, timePreview: state.timePreview,
        skillSearch: state.skillSearch, filterSkillTag: state.filterSkillTag, filterSkillRank: state.filterSkillRank, filterSkillAct: state.filterSkillAct,
        equipSearch: state.equipSearch, filterEquipSlot: state.filterEquipSlot, skillMapFilterTag: state.skillMapFilterTag, skillMapFilterAct: state.skillMapFilterAct, skillMapFilterRank: state.skillMapFilterRank } }
  };
  if (options.recordHistory !== false) payload.historyRing = state.historyRing;
  payload.schema = 4;
  payload.saved_at = new Date().toISOString();
  payload.undoTop = state.undoStack.length ? cloneDeep(state.undoStack[state.undoStack.length - 1]) : null;
  return payload;
}
function setSaveIndicator(kind, message, detail = "") {
  state.saveStatusKind = kind;
  state.saveStatusMessage = message;
  state.saveStatusDetail = detail;
  const ind = loader.$("savedIndicator"), action = loader.$("btnSaveRecovery");
  const styles = {
    saved: "text-[10px] text-emerald-300",
    backup: "text-[10px] text-sky-300",
    unsaved: "text-[10px] text-amber-300",
    saving: "text-[10px] text-sky-300",
    error: "text-[10px] text-rose-300"
  };
  if (ind) {
    ind.textContent = message;
    ind.className = styles[kind] || styles.unsaved;
    ind.title = detail || message;
    ind.setAttribute("aria-live", "polite");
  }
  if (action) {
    action.hidden = !["backup", "error"].includes(kind);
    action.textContent = kind === "error" ? "Fix save" : "Save details";
    action.setAttribute("aria-label", kind === "error" ? "Open save recovery options" : "Open save status and backup options");
  }
}
function saveFailureMessage(localError, idbError) {
  const parts = [];
  if (localError) parts.push("Browser storage: " + (localError.message || String(localError)));
  if (idbError) parts.push("Database backup: " + (idbError.message || String(idbError)));
  return parts.join(" · ") || "The browser did not confirm that your changes were stored.";
}
function saveRecoveryPayload() {
  try { return JSON.stringify(buildSavePayload(), null, 2); }
  catch (e) { return JSON.stringify({ error: e.message || String(e), creatures: state.creatures, evolutions: state.evolutions, skills: state.skills, equipment: state.equipment }, null, 2); }
}
function openSaveRecoveryModal() {
  const failed = !!state.saveError;
  const retryable = failed || state.saveStatusKind === "backup";
  const message = state.saveError || state.saveStatusDetail || "Your workspace is saved. Download a full JSON backup before clearing browser data or moving to another browser.";
  const heading = failed ? "Your latest edits are not fully saved." : state.saveStatusMessage || "Current storage status";
  openModal(failed ? "Save failed — recovery options" : "Workspace save status", `
    <div class="space-y-3 text-xs">
      <div class="${failed ? "bg-rose-500/10 border-rose-400/40 text-rose-100" : "bg-sky-500/10 border-sky-400/30 text-sky-100"} border rounded-lg p-3">
        <div class="font-semibold mb-1">${escapeHtml(heading)}</div>
        <p class="break-words">${escapeHtml(message)}</p>
        <p class="mt-2 text-slate-300">${failed ? "Keep this tab open. Retry after freeing browser storage, enabling site data, or changing browser storage permissions. You can also download a recovery copy now." : "A downloaded backup is portable and can be restored using Studio → Export Center → Restore Backup."}</p>
      </div>
      <div class="flex flex-wrap justify-end gap-2">
        <button id="btnSaveRecoveryExport" class="px-3 py-1.5 rounded-lg border border-sky-400/40 bg-sky-500/10 text-sky-100">Download recovery JSON</button>
        <button id="btnSaveRecoveryRetry" class="px-3 py-1.5 rounded-lg border border-amber-400/40 bg-amber-500/10 text-amber-100" ${retryable ? "" : "disabled"}>Retry save</button>
        <button id="btnSaveRecoveryClose" class="px-3 py-1.5 rounded-lg border border-[#2f3b56] text-slate-300">Close</button>
      </div>
    </div>`);
  loader.$("btnSaveRecoveryExport").addEventListener("click", () => {
    downloadText("ascend-recovery-" + new Date().toISOString().slice(0, 10) + ".json", saveRecoveryPayload());
    showToast("Recovery JSON prepared. Keep the downloaded copy somewhere safe.", "success");
  });
  loader.$("btnSaveRecoveryRetry").addEventListener("click", () => {
    closeModal();
    saveStateLocal();
  });
  loader.$("btnSaveRecoveryClose").addEventListener("click", closeModal);
}
function finishSave(revision, message, kind = "saved", detail = "") {
  if (revision !== state.saveRevision) return;
  state.dirty = false;
  state.saveError = "";
  state.lastSavedAt = new Date();
  setSaveIndicator(kind, message, detail);
}
function failSave(revision, localError, idbError) {
  if (revision !== state.saveRevision) return;
  state.dirty = true;
  const firstFailure = !state.saveError;
  state.saveError = saveFailureMessage(localError, idbError);
  setSaveIndicator("error", "Save failed · Review", state.saveError);
  if (firstFailure) showToast("Your latest changes could not be saved. Keep this tab open and download a recovery copy.", "error");
}
function saveRiskSnapshot() { return JSON.stringify({creatures:state.creatures,evolutions:state.evolutions,skills:state.skills,equipment:state.equipment,titles:state.titles,specimenRecords:state.specimenRecords}); }
function saveRiskSummary() {
  if (!state.integritySaveSnapshot) return null;
  const before=JSON.parse(state.integritySaveSnapshot), now={creatures:state.creatures,evolutions:state.evolutions,skills:state.skills,equipment:state.equipment,titles:state.titles,specimenRecords:state.specimenRecords};
  let added=0,removed=0,changed=0;
  Object.keys(now).forEach(kind=>{const key=x=>x&&(x.id||x.species||x.node_id||x.skill_id||x.equip_id||x.title_id||x.specimen_id);const a=before[kind]||[],b=now[kind]||[],am=new Map(a.map(x=>[key(x),JSON.stringify(x)])),bm=new Map(b.map(x=>[key(x),JSON.stringify(x)]));added+=b.filter(x=>!am.has(key(x))).length;removed+=a.filter(x=>!bm.has(key(x))).length;changed+=b.filter(x=>am.has(key(x))&&am.get(key(x))!==JSON.stringify(x)).length;});
  const total=Object.values(now).reduce((n,a)=>n+(a||[]).length,0), threshold=Math.max(12,Math.ceil(total*.25)), destructive=Math.max(3,Math.ceil((before.creatures||[]).length*.1));
  return {added,removed,changed,suspicious:added>=threshold||changed>=threshold||removed>=destructive};
}
function saveStateLocal() {
  if (state.demoMode) return;
  const revision = state.saveRevision = (Number(state.saveRevision) || 0) + 1;
  let payload;
  try { payload = buildSavePayload(); }
  catch (err) { failSave(revision, err, null); return; }

  const saveRisk = saveRiskSummary();
  if (saveRisk?.suspicious && !state.integritySaveRiskApproved) {
    state.integritySaveRiskApproved = true;
    confirmModal("Large workspace change detected", `${saveRisk.added} record(s) added · ${saveRisk.removed} removed · ${saveRisk.changed} changed. Review Workspace Integrity and confirm this save if the scale is intentional.`, () => { state.integritySaveSnapshot = saveRiskSnapshot(); saveStateLocal(); });
    state.integritySaveRiskApproved = false;
    return;
  }
  state.integritySaveRiskApproved = false;

  let localError = null, localSaved = false;
  try {
    const localPayload = window.ASCEND_RULES.stripForLocal(payload);
    localStorage.setItem(SAVE_KEY, JSON.stringify(localPayload));
    localSaved = true;
  } catch (err) { localError = err; }

  const hasEmbeddedImages = window.ASCEND_RULES.payloadHasBase64(payload);
  setSaveIndicator("saving", "Saving…", "Writing a browser backup.");
  idbSave(payload, result => {
    if (revision !== state.saveRevision) return;
    if (localSaved || result.ok) state.integritySaveSnapshot = saveRiskSnapshot();
    if (localSaved) {
      if (hasEmbeddedImages && !result.ok) {
        const firstImageWarning = !state.saveError;
        state.dirty = true;
        state.saveError = "Workspace data reached localStorage, but embedded creature images could not be backed up: " + (result.error?.message || "IndexedDB is unavailable.");
        setSaveIndicator("backup", "Saved with image warning", state.saveError);
        if (firstImageWarning) showToast("Workspace saved, but embedded images need a backup. Download a recovery JSON.", "warn");
      } else if (!result.ok) {
        finishSave(revision, "Saved locally · backup unavailable", "backup", result.error?.message || "Local workspace save succeeded; the optional IndexedDB backup failed.");
      } else finishSave(revision, window.ASCEND_I18N.t("m_saved"));
      return;
    }
    if (result.ok) {
      finishSave(revision, "Saved to browser database", "backup", "localStorage was unavailable; the full IndexedDB autosave succeeded.");
      return;
    }
    failSave(revision, localError, result.error);
  });
}

function markDirty() {
  state.dirty = true;
  if (state.saveError) setSaveIndicator("error", "Unsaved · Fix save", state.saveError);
  else setSaveIndicator("unsaved", window.ASCEND_I18N.t("m_unsaved"));
}

// Demo mode: explore the factory dataset without touching the saved workspace.
// Autosave is suspended (saveStateLocal no-ops) and the real dataset is stashed
// in memory — exiting puts it back untouched. A reload also drops demo mode.
function enterDemoMode() {
  if (state.demoMode) return;
  state._demoStash = {
    creatures: state.creatures, evolutions: state.evolutions, skills: state.skills, equipment: state.equipment,
    trainingDefs: state.trainingDefs, regions: state.regions, titles: state.titles, specimenRecords: state.specimenRecords, nodePositions: state.nodePositions, skillMapPositions: state.skillMapPositions, skillMapCamera: state.skillMapCamera,
    selectedSpecies: state.selectedSpecies, selectedSkillId: state.selectedSkillId, selectedEquipId: state.selectedEquipId,
    undoStack: state.undoStack, redoStack: state.redoStack
  };
  state.demoMode = true;
  state.creatures = JSON.parse(JSON.stringify(window.ASCEND_DATA.creatures));
  state.evolutions = JSON.parse(JSON.stringify(window.ASCEND_DATA.evolutions));
  state.skills = JSON.parse(JSON.stringify(window.ASCEND_DATA.skills));
  state.equipment = JSON.parse(JSON.stringify(window.ASCEND_DATA.equipment));
  state.trainingDefs = JSON.parse(JSON.stringify(window.ASCEND_DATA.trainingDefs || state.trainingDefs));
  state.titles = JSON.parse(JSON.stringify(window.ASCEND_DATA.titles || []));
  state.specimenRecords = [];
  if (window.ASCEND_DATA.regions) state.regions = JSON.parse(JSON.stringify(window.ASCEND_DATA.regions));
  state.nodePositions = {}; state.selectedSpecies = null; state.selectedSkillId = null; state.selectedEquipId = null;
  state.undoStack = []; state.redoStack = []; state.selectedSet = []; state.codexFacet = "all";
  computeAutoLayout();
  renderAll();
  showToast(window.ASCEND_I18N.t("toast_demo_enter"), "info");
}
function exitDemoMode() {
  if (!state.demoMode || !state._demoStash) { state.demoMode = false; renderAll(); return; }
  confirmModal("Exit demo mode?", "Changes made in demo mode are not saved and will be discarded. Your saved workspace will be restored exactly as it was.", () => {
    const s = state._demoStash;
    state.creatures = s.creatures; state.evolutions = s.evolutions; state.skills = s.skills; state.equipment = s.equipment;
    if (Array.isArray(s.titles)) state.titles = s.titles;
    if (Array.isArray(s.specimenRecords)) state.specimenRecords = s.specimenRecords;
    state.trainingDefs = s.trainingDefs; state.regions = s.regions; state.titles = s.titles; state.specimenRecords = s.specimenRecords; state.nodePositions = s.nodePositions; state.skillMapPositions = s.skillMapPositions || {}; state.skillMapCamera = s.skillMapCamera || { x: 40, y: 40, zoom: 0.85 };
    state.selectedSpecies = s.selectedSpecies; state.selectedSkillId = s.selectedSkillId; state.selectedEquipId = s.selectedEquipId;
    state.undoStack = s.undoStack; state.redoStack = s.redoStack;
    state._demoStash = null; state.demoMode = false;
    saveStateLocal(); renderAll();
    showToast(window.ASCEND_I18N.t("toast_demo_exit"), "success");
  });
}

function captureUndoSnapshot(label = "current") {
  const snapshot = cloneDeep(buildSavePayload({ recordHistory: false }));
  delete snapshot.schema;
  delete snapshot.saved_at;
  delete snapshot.undoTop;
  delete snapshot.historyRing;
  return Object.assign({ label }, snapshot);
}
function pushUndoSnapshot(label) {
  const top = state.undoStack[state.undoStack.length - 1];
  const snapshot = captureUndoSnapshot(label);
  if (top && top.label === label) {
    const previousData = Object.assign({}, top), nextData = Object.assign({}, snapshot);
    delete previousData.label; delete nextData.label;
    if (JSON.stringify(previousData) === JSON.stringify(nextData)) return;
  }
  state.undoStack.push(snapshot);
  if (state.undoStack.length > 100) state.undoStack.shift();
  if (state.redoStack.length) showToast("New edit — redo history discarded.", "warn");
  state.redoStack = [];
  if (state.selectedSpecies && !state.recent.includes(state.selectedSpecies)) { state.recent.unshift(state.selectedSpecies); state.recent = state.recent.slice(0, 8); }
  recordHistory(label);
  state.trajectories.push({ t: new Date().toISOString(), label, species: state.selectedSpecies, undoDepth: state.undoStack.length });
  if (state.trajectories.length > 200) state.trajectories.shift();
  lineageCache.clear();
  markDirty();
  updateUndoButton();
}

function updateUndoButton() {
  const btn = loader.$("btnUndoShift");
  if (!btn) return;
  btn.disabled = state.undoStack.length === 0;
  btn.textContent = state.undoStack.length > 0 ? `Undo (${state.undoStack[state.undoStack.length - 1].label})` : "Undo Shift";
}

function showToast(msg, type = "info") {
  const c = loader.$("toastContainer"), el = document.createElement("div");
  const colors = { info: "bg-[#1a2234] border-sky-400/50 text-sky-100", success: "bg-[#132620] border-emerald-400/50 text-emerald-100", warn: "bg-[#2a1f12] border-amber-400/60 text-amber-100", error: "bg-[#2c1518] border-rose-400/60 text-rose-100" };
  el.className = `px-3.5 py-2.5 rounded-xl border text-xs shadow-xl transition-opacity duration-300 ${colors[type] || colors.info}`;
  el.textContent = msg; c.appendChild(el);
  while (c.children.length > 4) c.firstChild.remove();
  setTimeout(() => { el.style.opacity = "0"; setTimeout(() => el.remove(), 320); }, 4200);
}

function closeHeaderMenus(restoreFocus = false) {
  const openPanel = Array.from(document.querySelectorAll(".hdr-menu-panel")).find(p => !p.classList.contains("hidden"));
  document.querySelectorAll(".hdr-menu-panel").forEach(p => p.classList.add("hidden"));
  document.querySelectorAll(".hdr-menu > button").forEach(b => b.setAttribute("aria-expanded", "false"));
  if (restoreFocus && openPanel) {
    const trigger = document.querySelector(`.hdr-menu > button[aria-controls="${openPanel.id}"]`);
    if (trigger) trigger.focus();
  }
}

function openHeaderMenu(button, panel, focusLast = false) {
  closeHeaderMenus();
  panel.classList.remove("hidden");
  button.setAttribute("aria-expanded", "true");
  const items = Array.from(panel.querySelectorAll(".hdr-menu-item:not([disabled])"));
  const target = focusLast ? items[items.length - 1] : items[0];
  if (target) target.focus();
}

function positionMapMenuPanel(button, panel) {
  if (!button || !panel || panel.classList.contains("hidden")) return;
  const rect = button.getBoundingClientRect();
  const viewportWidth = document.documentElement.clientWidth || window.innerWidth;
  const viewportHeight = window.innerHeight;
  const padding = 12;
  const gap = 6;

  panel.style.position = "fixed";
  panel.style.right = "auto";
  panel.style.bottom = "auto";
  panel.style.left = "0px";
  panel.style.top = "0px";
  panel.style.maxHeight = "none";
  panel.style.overflowY = "auto";

  const width = panel.getBoundingClientRect().width || panel.offsetWidth || 250;
  const naturalHeight = panel.scrollHeight || panel.getBoundingClientRect().height || 320;
  const roomBelow = Math.max(0, viewportHeight - rect.bottom - padding);
  const roomAbove = Math.max(0, rect.top - padding);
  const opensUp = roomBelow < naturalHeight && roomAbove > roomBelow;
  const available = opensUp ? roomAbove : roomBelow;
  const maxHeight = Math.max(80, Math.min(naturalHeight, available - gap - 2));
  const renderedHeight = Math.min(naturalHeight, maxHeight);
  const left = Math.max(padding, Math.min(rect.right - width, viewportWidth - width - padding));
  const top = opensUp
    ? Math.max(padding, rect.top - renderedHeight - gap)
    : Math.min(viewportHeight - padding - renderedHeight, rect.bottom + gap);

  panel.style.maxHeight = `${maxHeight}px`;
  panel.style.left = `${left}px`;
  panel.style.top = `${top}px`;
}

const RECENT_SEARCH_KEY = "ascend_recent_searches";
function recentSearches() { try { return JSON.parse(localStorage.getItem(RECENT_SEARCH_KEY)) || []; } catch (e) { return []; } }
function bindRecentSearches(input) {
  if (!input) return;
  const dl = document.getElementById("recentSearchesDl");
  const paint = () => { if (dl) dl.innerHTML = recentSearches().slice(0, 6).map(q => `<option value="${escapeHtml(q)}"></option>`).join(""); };
  paint();
  input.addEventListener("change", () => {
    const q = input.value.trim();
    if (q.length < 2) return;
    const list = [q, ...recentSearches().filter(x => x.toLowerCase() !== q.toLowerCase())].slice(0, 6);
    try { localStorage.setItem(RECENT_SEARCH_KEY, JSON.stringify(list)); } catch (e) {}
    paint();
  });
}

function trapModalFocus(e) {
  if (e.key !== "Tab") return;
  const bd = document.getElementById("modalBackdrop");
  if (!bd || bd.classList.contains("hidden")) return;
  const focusables = [...bd.querySelectorAll("button, input, select, textarea, a[href], [tabindex]:not([tabindex='-1'])")].filter(el => !el.disabled && el.offsetParent !== null);
  if (!focusables.length) return;
  const first = focusables[0], last = focusables[focusables.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}

function jumpNearestNode(cur, dir) {
  const from = state.nodePositions[cur.species];
  if (!from) return false;
  const dx = { right: 1, left: -1, up: 0, down: 0 }[dir], dy = { right: 0, left: 0, up: -1, down: 1 }[dir];
  let best = null, bestScore = Infinity;
  state.creatures.forEach(c => {
    if (c.species === cur.species) return;
    const p = state.nodePositions[c.species];
    if (!p) return;
    const vx = p.x - from.x, vy = p.y - from.y;
    const along = vx * dx + vy * dy;
    if (along <= 0) return;
    const off = Math.abs(vx * dy) + Math.abs(vy * dx);
    const score = along + off * 2.5;
    if (score < bestScore) { bestScore = score; best = c; }
  });
  if (!best) return false;
  selectSpecies(best.species);
  return true;
}

// Stable species id (H94 groundwork): slug of the species name, assigned by
// migrateDataset and unique within a dataset. Lookups accept id or name.
function creatureSlug(name) {
  return String(name || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "species";
}

const CREATURE_INTERNAL_FIELDS = new Set(["id", "image_asset_ids", "image_asset_fingerprints"]);
function creatureImageFingerprint(source) {
  const value = String(source || "");
  let a = 2166136261, b = 0x9e3779b9;
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    a = Math.imul(a ^ code, 16777619);
    b = Math.imul(b ^ (code + i), 2246822519);
  }
  return value.length + ":" + (a >>> 0).toString(16) + ":" + (b >>> 0).toString(16);
}
function createImageAssetId() {
  try { if (window.crypto && typeof window.crypto.randomUUID === "function") return "img_" + window.crypto.randomUUID(); } catch (e) {}
  return "img_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 13);
}
function ensureCreatureImageAssets(creature, usedIds = null) {
  if (!creature || typeof creature !== "object") return [];
  const images = Array.isArray(creature.images) ? creature.images : [];
  const oldIds = Array.isArray(creature.image_asset_ids) ? creature.image_asset_ids : [];
  const oldFingerprints = Array.isArray(creature.image_asset_fingerprints) ? creature.image_asset_fingerprints : [];
  if (!images.length && oldIds.length) return oldIds;
  const seen = new Set(), ids = [], fingerprints = [];
  images.forEach((source, index) => {
    const fingerprint = creatureImageFingerprint(source);
    let id = typeof oldIds[index] === "string" ? oldIds[index] : "";
    if (!id || oldFingerprints[index] !== fingerprint || seen.has(id) || (usedIds && usedIds.has(id))) id = createImageAssetId();
    seen.add(id); if (usedIds) usedIds.add(id);
    ids.push(id); fingerprints.push(fingerprint);
  });
  creature.image_asset_ids = ids;
  creature.image_asset_fingerprints = fingerprints;
  return ids;
}
function appendCreatureImage(creature, source) {
  ensureCreatureImageAssets(creature);
  creature.images = Array.isArray(creature.images) ? creature.images : [];
  creature.images.push(source);
  creature.image_asset_ids.push(createImageAssetId());
  creature.image_asset_fingerprints.push(creatureImageFingerprint(source));
  return creature.image_asset_ids[creature.image_asset_ids.length - 1];
}
function reorderCreatureImage(creature, from, to) {
  ensureCreatureImageAssets(creature);
  const lists = [creature.images || [], creature.image_asset_ids || [], creature.image_asset_fingerprints || []];
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || from >= lists[0].length || to < 0 || to >= lists[0].length || from === to) return false;
  lists.forEach(list => { const item = list.splice(from, 1)[0]; list.splice(to, 0, item); });
  return true;
}
function removeCreatureImage(creature, index) {
  ensureCreatureImageAssets(creature);
  if (!Number.isInteger(index) || index < 0 || index >= (creature.images || []).length) return false;
  creature.images.splice(index, 1);
  creature.image_asset_ids.splice(index, 1);
  creature.image_asset_fingerprints.splice(index, 1);
  return true;
}
function creatureSchemaFieldSet() {
  const props = window.ASCEND_DATA?.schemas?.creatures?.items?.properties || {};
  return new Set(Object.keys(props).concat([...CREATURE_INTERNAL_FIELDS]));
}
function getCreatureExtraFields(creature) {
  const known = creatureSchemaFieldSet(), extras = {};
  Object.keys(creature || {}).forEach(key => { if (!known.has(key)) extras[key] = cloneDeep(creature[key]); });
  return extras;
}
function parseCreatureExtraFields(raw) {
  const parsed = typeof raw === "string" ? JSON.parse(raw || "{}") : cloneDeep(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Additional fields must be a JSON object (use {} when empty).");
  const known = creatureSchemaFieldSet();
  const invalid = Object.keys(parsed).filter(key => known.has(key) || ["__proto__", "prototype", "constructor"].includes(key));
  if (invalid.length) throw new Error("These keys are protected or already have standard editor fields: " + invalid.join(", "));
  return parsed;
}
function applyCreatureExtraFields(creature, raw) {
  const parsed = parseCreatureExtraFields(raw);
  Object.keys(getCreatureExtraFields(creature)).forEach(key => { delete creature[key]; });
  Object.keys(parsed).forEach(key => { creature[key] = cloneDeep(parsed[key]); });
  return parsed;
}

function creatureId(c) { return (c && c.id) || creatureSlug(c && c.species); }
function getCreature(sp) { return state.creatures.find(c => c.species === sp || c.id === sp); }
// Display form of the danger rank: bare "C" shows as "C-Mid" (bare = Mid rule).
function dangerLabel(rank) { return window.ASCEND_RULES.dangerBandKey(rank); }
function dangerRankBadgeHtml(rank, prefix = "") { const key = dangerLabel(rank || "F-Low"), tone = key.startsWith("SSS-") ? "bg-amber-500/15 text-amber-200 border border-amber-400/50" : "bg-rose-500/10 text-rose-200 border border-rose-400/30"; return `<span class="px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${tone}" title="Danger rank and power band">${escapeHtml(prefix + key)}</span>`; }
function getSkill(id) { return state.skills.find(s => s.skill_id === id); }
function getEquip(id) { return state.equipment.find(e => e.equip_id === id); }
function getIncomingPaths(sp) { return state.evolutions.filter(e => e.target_species === sp); }
function getOutgoingPaths(sp) { return state.evolutions.filter(e => e.source_species === sp); }
function isCreatureSecret(c) { return c && (c.discovery_status === "secret" || getIncomingPaths(c.species).some(p => p.variant_flags?.is_secret)); }
function shouldHideSecret(c) { return state.playerPreview && isCreatureSecret(c); }
function escapeHtml(s) { return String(s ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
function displayName(c) { const n = (c && c.names) || {}; return (state.lang === "jp" && n.jp) ? n.jp : (n.en || (c && c.species) || ""); }
function isPrimeExample(c) { return !!c && c.prime_example === true; }
function primeExampleBadgeHtml(c) { return isPrimeExample(c) ? '<span class="prime-example-badge" title="User-curated Prime Example" aria-label="Prime Example">✦ PRIME</span>' : ""; }
function primeExampleMark(c) { return isPrimeExample(c) ? "✦ " : ""; }
function isPrimeSkill(s) { return !!s && s.prime_example === true; }
function primeSkillPromptExamples(excludeSkillId = "", limit = 4) {
  return state.skills.filter(s => isPrimeSkill(s) && s.skill_id !== excludeSkillId)
    .slice().sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""))).slice(0, limit)
    .map(s => ({
      name:s.name, activation:s.activation, learning_rank:s.learning_rank, danger_rank:s.danger_rank,
      tags:s.tags || [], max_level:s.max_level, milestone_evolution:s.milestone_evolution || null,
      effort_trigger:s.effort_trigger || "", effect:s.effect || "", damage_types:s.damage_types || [],
      base_power:s.base_power || 0, cost:s.cost || "", stat_buffs:s.stat_buffs || { flat:{}, percent:{} },
      status_buildup:s.status_buildup || {}
    }));
}
function primeSkillPromptContext(excludeSkillId = "") {
  const examples = primeSkillPromptExamples(excludeSkillId);
  return examples.length
    ? "USER-CURATED PRIME SKILL EXAMPLES (quality references; adapt their clarity and internal consistency, but do not copy them):\n" + JSON.stringify(examples)
    : "USER-CURATED PRIME SKILL EXAMPLES: none have been marked yet.";
}

function relatedSpeciesForAppearance(c, limit = 8) {
  if (!c) return [];
  const distance=new Map([[c.species,0]]), queue=[c.species];
  while(queue.length){const name=queue.shift(),depth=distance.get(name);if(depth>=3)continue;
    state.evolutions.filter(e=>e.source_species===name||e.target_species===name).forEach(e=>{
      const next=e.source_species===name?e.target_species:e.source_species;
      if(!distance.has(next)&&getCreature(next)){distance.set(next,depth+1);queue.push(next);}
    });
  }
  return [...distance.entries()].filter(([name])=>name!==c.species).sort((a,b)=>a[1]-b[1]||a[0].localeCompare(b[0])).slice(0,limit).map(([name,depth])=>{
    const p=getCreature(name);return {species:name,relationship_distance:depth,appearance:p.appearance||"",anatomy:p.anatomy||[],size_height:p.size_height||"",tags:p.tags||[],habitat:p.habitat||""};
  });
}

function promptContextInstructions(type) {
  const instructions = [
    "CONTEXT CONTROL RULES:",
    "- explicitly_mention: include these supplied facts directly and clearly when they fit the requested output.",
    "- influence_only: let these facts guide emphasis, tone, ecological interpretation, or scene direction without mechanically listing the source value.",
    "- automatic: use these facts only when they genuinely improve this particular output.",
    "- Any aspect absent from these groups has been excluded. Do not infer, restore, or use excluded aspects.",
    "Never invent missing facts or let a game statistic override factual anatomy."
  ];
  if (type === "appearance") instructions.push("Appearance is a factual anatomy reference. Danger Rank, Evolution Tier, Rarity, stats, and combat power must not influence body shape, size, coloration, or anatomy.");
  if (type === "bio") instructions.push("Progression labels may only provide subtle background context. Do not name ranks or tiers, list game mechanics, or turn rarity into unsupported biological claims.");
  if (type === "full" || type === "detailed") instructions.push("Danger Rank may guide only the implied sense of threat or tension. It must not create armor, larger anatomy, extra features, magical effects, or unsupported behavior.");
  if (type === "analysis") instructions.push("Use only the target-species values supplied in the context buckets. Values absent from those buckets were excluded or unavailable; do not infer them from other fields. Use numerical stats and defenses only when they are included. Keep Evolution Tier separate from combat power and do not treat rarity as a strength multiplier.");
  const priority = state.promptSourcePriority?.[type] || "target_species";
  if (priority === "appearance_first") instructions.push("SOURCE PRIORITY: the target species Appearance field is authoritative for anatomy; other fields and kin comparisons cannot override it.");
  else if (priority === "most_specific") instructions.push("SOURCE PRIORITY: prefer the most specific directly supported description; when two sources disagree, state uncertainty rather than merging contradictory claims.");
  else instructions.push("SOURCE PRIORITY: target-species fields take precedence over related-species information. Kin data may clarify shared lineage, but cannot transfer unsupported traits.");
  return instructions.join("\n");
}
function promptContextData(c, type = "appearance") {
  if (!c) return { explicitly_mention:{}, influence_only:{}, automatic:{} };
  const skills = (c.species_skills || []).map(entry => {
    const skill = state.skills.find(item => item.skill_id === entry.skill_id);
    return { name:skill?.name || entry.skill_id, level:entry.level || 1, tags:skill?.tags || [] };
  });
  const skillTags = [...new Set(skills.flatMap(skill => skill.tags || []))].sort();
  const evolutionLore = state.evolutions.filter(path => path.target_species === c.species && path.evolution_lore)
    .map(path => ({from:path.source_species,lore:path.evolution_lore}));
  const values = {
    species:c.species, danger_rank:c.danger_rank || "", tier:c.tier, rarity:c.rarity || "",
    appearance:c.appearance || "", anatomy:c.anatomy || [], size_height:c.size_height || "",
    tags:c.tags || [], habitat:c.habitat || "", climate:c.climate || null, diet:c.diet || "",
    diet_web:c.diet_web || null, activity_budget:c.activity_budget || null,
    reproduction:c.reproduction || null, life_expectancy_years:c.life_expectancy_years || null,
    maturity_days:c.maturity_days || null, fear_triggers:c.fear_triggers || [],
    vocalization:c.vocalization || null, symbionts:c.symbionts || [],
    territory_km2:c.territory_km2 || null, wild_vs_raised_note:c.wild_vs_raised_note || "",
    behavior:c.behavior || "", combat_style:c.combat_style || "", species_skills:skills,
    skill_tags:skillTags, proficiency_grants:(state.promptProficiencyScope?.[type] === "direct" ? (c.proficiency_grants || []) : (typeof getInheritedSpeciesProficiencies === "function" ? getInheritedSpeciesProficiencies(c.species) : (c.proficiency_grants || []))),
    species_titles:Array.isArray(c.species_titles) ? c.species_titles : [], related_species:relatedSpeciesForAppearance(c), evolution_lore:evolutionLore,
    base_stats:c.base_stats || {}, defense_stats:c.defense_stats || {}, species_bio:c.flavor_bio || ""
  };
  const result = { explicitly_mention:{}, influence_only:{}, automatic:{} };
  PROMPT_CONTEXT_ASPECTS.forEach(aspect => {
    if (aspect.custom) values[aspect.key] = c.prompt_context_custom?.[aspect.key] || aspect.aliases?.map(alias=>c.prompt_context_custom?.[alias]).find(value=>String(value||"").trim()) || "";
    const value = values[aspect.key];
    if (value === undefined || value === null || value === "") return;
    if (Array.isArray(value) && !value.length) return;
    if (typeof value === "object" && !Array.isArray(value) && !Object.keys(value).length) return;
    const mode = effectivePromptContextMode(c,type,aspect.key);
    if (mode === "mention") result.explicitly_mention[aspect.key] = value;
    else if (mode === "influence") result.influence_only[aspect.key] = value;
    else if (mode === "auto") result.automatic[aspect.key] = value;
  });
  return result;
}
function appearanceContext(c, type = "appearance") {
  return promptContextData(c, type);
}

function parseAppearanceQuestions(raw) {
  let value = raw;
  if (typeof raw === "string") {
    const fence = String.fromCharCode(96).repeat(3);
    const source = raw.replace(new RegExp("^" + fence + "[a-z]*\\s*", "i"), "").replace(new RegExp("\\s*" + fence + "$"), "").trim();
    try { value = JSON.parse(source); }
    catch (err) { const match = source.match(/\[[\s\S]*\]/); if (!match) throw Error("The model did not return guided questions."); value = JSON.parse(match[0]); }
  }
  const questions = Array.isArray(value) ? value : value?.questions;
  if (!Array.isArray(questions) || !questions.length) throw Error("The model returned no guided questions.");
  return questions.slice(0, 9).map(q => ({
    question: String(typeof q === "string" ? q : q.question || q.prompt || "").trim(),
    hint: String(typeof q === "object" ? q.hint || "" : "").trim()
  })).filter(q => q.question);
}
function parseAppearanceJson(raw) {
  let value = raw;
  if (typeof raw === "string") {
    const fence = String.fromCharCode(96).repeat(3);
    const source = raw.replace(new RegExp("^" + fence + "[a-z]*\\s*", "i"), "").replace(new RegExp("\\s*" + fence + "$"), "").trim();
    try { value = JSON.parse(source); }
    catch (err) { const match = source.match(/\{[\s\S]*\}/); if (!match) throw Error("The model did not return Appearance JSON."); value = JSON.parse(match[0]); }
  }
  const appearance = String(value?.appearance || "").trim();
  if (appearance.length < 80) throw Error("The model returned an incomplete Appearance description. Add more concrete anatomy details and try again.");
  return { appearance };
}
function appearanceQuestionsPrompt(c) {
  return [
    "You are a creature anatomist interviewing a bestiary author. Return JSON only: {\"questions\":[{\"question\":\"...\",\"hint\":\"...\"}]}. Generate 7-9 specific open-ended questions that collect enough factual detail for a precise species description.",
    "Ask about missing or unclear details only. Elicit concrete descriptions, measurements or comparisons, exact shapes, surface texture, color variation, patterns, markings, movement, distinctive structures, and differences from close evolutionary kin. Ask about observable traits rather than guessing.",
    "Prioritize: anatomy and body structure; height and proportions; skin/fur/scales/feathers and surface texture; colors/patterns/markings; body build; distinctive biological features; limbs/claws/horns/tails/other appendages; head/face/eyes/ears.",
    "Use kin to identify what is shared and what is species-specific. Never assume a trait is present because a related species has it.",
    promptContextInstructions("appearance"),
    "Species and kin context:", JSON.stringify(appearanceContext(c, "appearance"))
  ].join("\n\n");
}
async function askAppearanceQuestions(c, fn = tinderProviderText) {
  if (!c) throw Error("Creature not found");
  return parseAppearanceQuestions(await fn(appearanceQuestionsPrompt(c)));
}
function appearanceDraftPrompt(c, answers = []) {
  return [
    "Return JSON only: {\"appearance\":\"...\"}. Do not return image prompts.",
    "APPEARANCE: write a factual, detailed physical-reference description of approximately 140-190 words. Describe this species itself, not its artwork or an image composition.",
    "Prioritize anatomy and body structure; height and proportions; surface texture; colors, patterns and markings; build; distinctive biology; limbs, claws, horns, tails and other appendages; then head, face, eyes and ears. Make the most important ways this species differs from its closest kin unmistakable while preserving genuine shared lineage traits.",
    "Use specific language and concrete details instead of vague terms. Do not add unsupported anatomy, color, behavior, or measurements. No art style, camera, framing, background, lighting, rendering, or image-generation instructions.",
    promptContextInstructions("appearance"),
    "Species and kin:", JSON.stringify(appearanceContext(c, "appearance")),
    "Author answers:", JSON.stringify(answers)
  ].join("\n\n");
}
async function draftAppearanceProfile(c, answers = [], fn = tinderProviderText) {
  if (!c) throw Error("Creature not found");
  return parseAppearanceJson(await fn(appearanceDraftPrompt(c, answers)));
}

function speciesBioPrompt(c) {
  const context = promptContextData(c, "bio");
  return [
    "Write a vivid species bio of approximately 140-190 words as a natural-history account, preferably as one or two readable paragraphs.",
    "Explain how a reader recognizes this species, which physical adaptations matter, where it lives, what it eats, how it spends a typical day, how it moves or interacts with others, and how it survives in its ecosystem. Cover ecological role, hunting/foraging, defense, social habits, or reproduction only when supported by supplied facts.",
    "Keep focus on the species rather than its evolution history or game statistics. Do not list tiers, stats, skill names, numerical bonuses, or RPG mechanics. Avoid generic filler and do not invent missing facts; use grounded phrasing when source detail is incomplete.",
    "Use Appearance as physical evidence while the Species Bio explains how the creature lives. Keep it distinct from evolution_lore and wild_vs_raised_note.",
    promptContextInstructions("bio"),
    "Species context:", JSON.stringify(context)
  ].join("\n\n");
}
function artworkPromptPrompt(c, role) {
  const roles = {
    full: {
      title: "FULL ARTWORK",
      framing: "Create a full-body species reference. Show the entire creature from head to feet or tail, with readable silhouette, natural posture, and all important anatomy visible. Use a restrained uncluttered background.",
      focus: "Make body plan, proportions, textures, markings, coloration, appendages, and signature differences from close kin easy to compare."
    },
    portrait: {
      title: "PORTRAIT",
      framing: "Create a close portrait or bust for a small map node: frame the head, face, neck, and enough upper torso to communicate anatomy. Keep eyes, face shape, distinctive structures, and markings crisp at thumbnail size.",
      focus: "Emphasize facial anatomy, skull/head shape, eye placement, expression consistent with the species, surface detail, and identifying traits that distinguish this species from close kin. Do not turn this into a full-body scene."
    },
    detailed: {
      title: "DETAILED ARTWORK VIEW",
      framing: "Create a wider environmental natural-history scene showing the creature in a believable moment within its habitat.",
      focus: "Depict activity grounded in supplied behavior, diet, habitat, ecology, or combat style. If no specific action is supported, show a natural alert, resting, or exploratory moment rather than inventing an ability or event."
    }
  };
  const spec = roles[role];
  if (!spec) throw Error("Unknown artwork prompt type.");
  return [
    "Write one polished image-generation prompt of approximately 160-230 words. Output only the prompt itself.",
    "ARTWORK ROLE: " + spec.title + ". " + spec.framing,
    "DISTINCTIVE SPECIES DETAIL: " + spec.focus,
    "Treat factual Appearance as the authority for anatomy. Compare related species to preserve lineage similarities while clearly emphasizing target-specific differences. Never add unsupported limbs, horns, tails, eyes, armor, colors, markings, size, equipment, magical effects, or behavior.",
    "Maintain one consistent individual and anatomically coherent body structure. No text, labels, logos, watermarks, borders, or extra creatures unless supported by source facts.",
    promptContextInstructions(role === "full" ? "full" : role === "portrait" ? "portrait" : "detailed"),
    "Species and evolutionary kin context:", JSON.stringify(appearanceContext(c, role === "full" ? "full" : role === "portrait" ? "portrait" : "detailed"))
  ].join("\n\n");
}
function parseArtworkPrompt(raw) {
  const fence = String.fromCharCode(96).repeat(3);
  const source = String(raw || "").replace(new RegExp("^" + fence + "(?:text|markdown)?\\s*", "i"), "").replace(new RegExp("\\s*" + fence + "$"), "").trim();
  const cleaned = source.replace(/^(?:full artwork|portrait|detailed artwork view)\\s*:\\s*/i, "").trim();
  if (cleaned.length < 120) throw Error("The model returned an incomplete artwork prompt. Add more Appearance detail and try again.");
  return cleaned;
}
async function draftSpeciesArtworkPrompt(c, role, fn = tinderProviderText) {
  if (!c) throw Error("Creature not found");
  if (String(c.appearance || "").trim().length < 35) throw Error("Add a detailed Appearance description first. Artwork prompts use it to preserve species-specific anatomy.");
  return parseArtworkPrompt(await fn(artworkPromptPrompt(c, role)));
}
function appearanceImagePrompt(c) {
  const saved = String(c?.image_prompt || "").trim();
  if (saved) return saved;
  const appearance = String(c?.appearance || "").trim() || "appearance details not yet specified";
  const tags = Array.isArray(c?.tags) ? c.tags.join(", ") : "";
  const context = [c?.size_height ? "Scale: " + c.size_height : "", c?.habitat ? "Habitat: " + c.habitat : "", tags ? "Visual traits: " + tags : ""].filter(Boolean).join(". ");
  return ("Full-body creature reference of " + (c?.species || "a fantasy creature") + ": " + appearance + ". " + context + ". Preserve described anatomy and proportions, emphasize traits that distinguish this species from close kin, and do not add unlisted features. One subject, full body visible, restrained neutral background, no text, no watermark.").replace(/\\s+/g, " ").trim();
}
function powerEstimatePrompt(c) {
  const R = window.ASCEND_RULES;
  const probe = JSON.parse(JSON.stringify(c || {}));
  const selected = promptContextData(probe,"analysis");
  const included = key => ["explicitly_mention","influence_only","automatic"].some(bucket => Object.prototype.hasOwnProperty.call(selected[bucket] || {},key));
  const includePower = included("base_stats") || included("defense_stats");
  const currentPower = includePower ? powerScore(probe) : null;
  const bands = R.powerBandsByDanger(state.creatures, powerScore);
  const ladder = R.DANGER_RANKS.map(r => r + ": " + R.DANGER_BANDS.map(b => { const x = bands[r+"-"+b]; return b + " " + (x ? x.lo+"-"+x.hi+" (n="+x.count+")" : "no roster sample"); }).join(" | ")).join("\n");
  const peers = state.creatures.filter(x => x.species !== probe.species).map(x => ({
    species:x.species, danger_rank:R.dangerBandKey(x.danger_rank), tier:x.tier,
    ...(includePower ? {power:powerScore(x)} : {}), role:x.combat_style, tags:(x.tags || []).slice(0,5)
  })).sort((a,b) => includePower
    ? Math.abs((a.power || 0)-currentPower)-Math.abs((b.power || 0)-currentPower)
    : String(a.species).localeCompare(String(b.species))).slice(0,8);
  return [
    "Estimate the best danger rank + band for this creature. Return JSON only: {\"danger_rank\":\"C-Mid\",\"rationale\":\"brief evidence\",\"confidence\":\"low|medium|high\"}.",
    "Use the bestiary calibration. Similar danger rank means similar combat power; tier is evolution progress, not strength. Use only selected target context and never reconstruct omitted aspects.",
    includePower ? "Current calculated power: " + currentPower + "." : "The target calculated power is excluded by the selected context settings.",
    included("danger_rank") ? "Current rank: " + R.dangerBandKey(probe.danger_rank) + "." : "Current danger rank is excluded by the selected context settings.",
    "Roster-derived power ranges (rank + band):", ladder,
    "Nearest roster examples:", JSON.stringify(peers),
    "Selected target-species context:", JSON.stringify(selected),
    promptContextInstructions("analysis")
  ].join("\n\n");
}
function parsePowerEstimate(raw) {
  let value = raw;
  if (typeof raw === "string") {
    const clean = raw.replace(/^```[a-z]*\s*/i, "").replace(/\s*```$/, "").trim();
    try { value = JSON.parse(clean); } catch (e) { const m = clean.match(/\{[\s\S]*\}/); if (!m) throw new Error("Model did not return a JSON rank estimate"); value = JSON.parse(m[0]); }
  }
  const rank = String(value?.danger_rank || value?.rank || "").trim().toUpperCase().replace(/\s+/g, "-");
  if (!/^(F|D|C|B|A|S|SS|SSS)-(LOW|MID|HIGH)$/.test(rank)) throw new Error("Model returned an invalid danger_rank: " + rank);
  const rationale = String(value.rationale || value.reason || "").trim().slice(0, 500);
  const confidence = ["low","medium","high"].includes(String(value.confidence || "").toLowerCase()) ? String(value.confidence).toLowerCase() : "medium";
  return { danger_rank: rank.replace(/-(LOW|MID|HIGH)$/, (_, b) => "-" + b[0] + b.slice(1).toLowerCase()), rationale, confidence };
}
async function draftPowerEstimate(c, providerFn = tinderProviderText) {
  if (!c) throw new Error("Creature not found");
  const raw = await providerFn(powerEstimatePrompt(c));
  return parsePowerEstimate(raw);
}
function nearestDefensePeers(creature, limit = 4) {
  const tags = new Set((creature.tags || []).map(x => String(x).toLowerCase()));
  return state.creatures.filter(x => x && x.species !== creature.species).map(x => {
    const overlap = (x.tags || []).filter(t => tags.has(String(t).toLowerCase())).length;
    const tierDistance = Math.abs((Number(x.tier) || 1) - (Number(creature.tier) || 1));
    const roleMatch = x.combat_style && creature.combat_style && x.combat_style.toLowerCase() === creature.combat_style.toLowerCase() ? 3 : 0;
    const rankMatch = window.ASCEND_RULES.normalizeDangerRank(x.danger_rank).rank === window.ASCEND_RULES.normalizeDangerRank(creature.danger_rank).rank ? 2 : 0;
    return { creature: x, score: overlap * 4 + roleMatch + rankMatch - tierDistance * 0.35 };
  }).sort((a,b) => b.score-a.score || a.creature.species.localeCompare(b.creature.species)).slice(0,limit).map(x => x.creature);
}
function parseDefenseStatsEstimate(raw, expectedKeys) {
  let value = raw;
  if (typeof raw === "string") {
    const clean = raw.replace(/^(?:\x60\x60\x60[a-z]*\s*)/i, "").replace(/\s*\x60\x60\x60$/, "").trim();
    try { value = JSON.parse(clean); } catch (e) { const m = clean.match(/\{[\s\S]*\}/); if (!m) throw new Error("Model did not return a defense_stats JSON object"); value = JSON.parse(m[0]); }
  }
  const proposed = value?.defense_stats && typeof value.defense_stats === "object" ? value.defense_stats : value;
  if (!proposed || typeof proposed !== "object" || Array.isArray(proposed)) throw new Error("Model did not return a defense_stats object");
  const missing = expectedKeys.filter(k => !Object.prototype.hasOwnProperty.call(proposed, k));
  const extra = Object.keys(proposed).filter(k => !expectedKeys.includes(k));
  if (missing.length || extra.length) throw new Error("Defense estimate must contain exactly the 14 defined keys (missing: " + (missing.join(", ") || "none") + "; unexpected: " + (extra.join(", ") || "none") + ")");
  const defense_stats = {};
  expectedKeys.forEach(k => {
    const n = Number(proposed[k]);
    if (!Number.isFinite(n) || n < 0) throw new Error('Invalid non-negative numeric value for "' + k + '"');
    defense_stats[k] = Math.round(n * 10) / 10;
  });
  return { defense_stats, rationale: String(value.rationale || value.reason || "").trim().slice(0,500), confidence: ["low","medium","high"].includes(String(value.confidence || "").toLowerCase()) ? String(value.confidence).toLowerCase() : "medium" };
}
function defenseStatsEstimatePrompt(creature) {
  if (!creature) throw new Error("Creature not found");
  const definitions = state.trainingDefs.defense_stats || {};
  const keys = Object.keys(definitions);
  if (keys.length !== 14) throw new Error("Expected exactly 14 defense-stat definitions; found " + keys.length);
  const peers = nearestDefensePeers(creature);
  const selected = promptContextData(creature,"analysis");
  return [
    "Suggest a complete defense_stats object for this creature. Return JSON only in this shape: {\"defense_stats\": {<all 14 exact keys>: <non-negative number>}, \"rationale\": \"brief explanation\", \"confidence\": \"low|medium|high\"}.",
    "Use the provided definitions and nearest roster examples to calibrate plausible values. Use only selected target-species context; do not infer omitted target details. Do not copy a peer wholesale unless clearly appropriate. Values are game-stat magnitudes and may exceed 100; do not cap or normalize them. Return every key exactly once, with numeric values only. Do not add commentary or extra keys.",
    "DEFENSE STAT DEFINITIONS:", JSON.stringify(definitions),
    "SIMILAR ROSTER CREATURES:", JSON.stringify(peers.map(x => ({species:x.species,tier:x.tier,danger_rank:x.danger_rank,rarity:x.rarity,combat_style:x.combat_style,tags:x.tags,defense_stats:x.defense_stats}))),
    "SELECTED TARGET-SPECIES CONTEXT:", JSON.stringify(selected),
    promptContextInstructions("analysis")
  ].join("\n\n");
}
async function draftDefenseStatsEstimate(creature, providerFn = tinderProviderText) {
  const prompt = defenseStatsEstimatePrompt(creature);
  const keys = Object.keys(state.trainingDefs.defense_stats || {});
  const raw = await providerFn(prompt);
  return parseDefenseStatsEstimate(raw, keys);
}
function catalogRecordSimilarity(kind, candidate, target) {
  const overlap = (a,b) => { const A = new Set(Array.isArray(a) ? a.map(x => String(x).toLowerCase()) : []); return (Array.isArray(b) ? b : []).filter(x => A.has(String(x).toLowerCase())).length; };
  if (kind === "skill") {
    let score = candidate.activation === target.activation ? 6 : 0;
    score += candidate.learning_rank === target.learning_rank ? 2 : 0;
    score += overlap(candidate.tags, target.tags) * 4;
    score += overlap(candidate.damage_types, target.damage_types) * 3;
    const a = Number(candidate.base_power) || 0, b = Number(target.base_power) || 0;
    score += Math.max(0, 4 - Math.abs(a-b) / Math.max(10, b || 10));
    return score;
  }
  let score = candidate.slot === target.slot ? 7 : 0;
  score += overlap(candidate.damage_types, target.damage_types) * 4;
  score += overlap(Object.keys(candidate.defense_bonuses || {}), Object.keys(target.defense_bonuses || {})) * 2;
  const a = Number(candidate.physical_damage) || 0, b = Number(target.physical_damage) || 0;
  score += Math.max(0, 4 - Math.abs(a-b) / Math.max(10, b || 10));
  return score;
}
function nearestCatalogRecords(kind, record) {
  const list = kind === "skill" ? state.skills : kind === "equipment" ? state.equipment : [];
  const idKey = kind === "skill" ? "skill_id" : "equip_id";
  return list.filter(x => x && x[idKey] !== record[idKey]).map(x => ({ record:x, score:catalogRecordSimilarity(kind, x, record) }))
    .sort((a,b) => b.score-a.score || String(a.record.name || "").localeCompare(String(b.record.name || ""))).slice(0,3).map(x => x.record);
}
function parseCatalogEstimate(raw, kind, original) {
  let value = raw;
  if (typeof raw === "string") {
    const clean = raw.replace(/^```[a-z]*\s*/i, "").replace(/\s*```$/, "").trim();
    try { value = JSON.parse(clean); } catch (e) { const m = clean.match(/\{[\s\S]*\}/); if (!m) throw new Error("Model did not return a JSON record estimate"); value = JSON.parse(m[0]); }
  }
  const proposed = value?.record && typeof value.record === "object" ? value.record : value;
  if (!proposed || typeof proposed !== "object" || Array.isArray(proposed)) throw new Error("Model did not return a record object");
  const rank = String(proposed.danger_rank || "").trim();
  if (!/^(F|D|C|B|A|S|SS|SSS)-(Low|Mid|High)$/i.test(rank)) throw new Error("Model returned an invalid danger_rank: " + rank);
  const rec = Object.assign({}, JSON.parse(JSON.stringify(original)), proposed);
  rec.danger_rank = rank.toUpperCase().replace(/-(LOW|MID|HIGH)$/, (_, b) => "-" + b[0] + b.slice(1).toLowerCase());
  if (kind === "skill") {
    rec.skill_id = original.skill_id; rec.name = original.name; rec.activation = original.activation; rec.learning_rank = original.learning_rank; rec.prime_example = !!original.prime_example;
    if (!Array.isArray(rec.tags) || !rec.tags.every(x => typeof x === "string") || !Array.isArray(rec.damage_types) || !rec.damage_types.every(x => typeof x === "string") || !rec.stat_buffs || typeof rec.stat_buffs !== "object" || Array.isArray(rec.stat_buffs) || !rec.stat_buffs.flat || typeof rec.stat_buffs.flat !== "object" || Array.isArray(rec.stat_buffs.flat) || !rec.stat_buffs.percent || typeof rec.stat_buffs.percent !== "object" || Array.isArray(rec.stat_buffs.percent) || !rec.status_buildup || typeof rec.status_buildup !== "object" || Array.isArray(rec.status_buildup) || !Number.isFinite(Number(rec.base_power)) || !Number.isFinite(Number(rec.max_level))) throw new Error("Skill estimate is missing valid tags, damage types, stat/status objects, base power, or max level");
    rec.base_power = Math.max(0, Number(rec.base_power)); rec.max_level = Math.max(1, Number(rec.max_level));
    if (typeof rec.effect !== "string" || typeof rec.cost !== "string") throw new Error("Skill estimate needs text effect and cost fields");
  } else {
    rec.equip_id = original.equip_id; rec.name = original.name; rec.slot = original.slot;
    if (!Array.isArray(rec.damage_types) || !rec.damage_types.every(x => typeof x === "string") || !Number.isFinite(Number(rec.physical_damage)) || !rec.defense_bonuses || typeof rec.defense_bonuses !== "object" || Array.isArray(rec.defense_bonuses) || !rec.elemental_damage || typeof rec.elemental_damage !== "object" || Array.isArray(rec.elemental_damage) || !rec.status_buildup || typeof rec.status_buildup !== "object" || Array.isArray(rec.status_buildup)) throw new Error("Equipment estimate is missing valid damage, defense, elemental, or status fields");
    rec.physical_damage = Math.max(0, Number(rec.physical_damage));
    if (typeof rec.notes !== "string") rec.notes = String(rec.notes || "");
  }
  return { record:rec, rationale:String(value.rationale || value.reason || "").trim().slice(0,500), confidence:["low","medium","high"].includes(String(value.confidence || "").toLowerCase()) ? String(value.confidence).toLowerCase() : "medium", peers:nearestCatalogRecords(kind, original).map(x => x.name) };
}
async function draftCatalogEstimate(kind, record, providerFn = tinderProviderText) {
  if (!record || !["skill","equipment"].includes(kind)) throw new Error("A skill or equipment record is required");
  const peers = nearestCatalogRecords(kind, record);
  if (!peers.length) throw new Error("No existing catalogue records are available as comparisons");
  const isSkill = kind === "skill";
  const primeExamples = isSkill ? primeSkillPromptExamples(record.skill_id) : [];
  const prompt = [
    `Estimate and balance this ${kind} record using the THREE nearest existing ${kind} catalogue records below. Return JSON only in the shape {"record": <complete updated record>, "rationale": "brief comparison", "confidence": "low|medium|high"}.`,
    "Preserve the record identity (id, name, activation/slot). Use peer values to calibrate the danger_rank F–SSS + Low/Mid/High and numeric power fields; do not copy peer names or ids. Be conservative and internally coherent. Keep all required fields and exact data types.",
    isSkill ? "For skills, assess base_power, damage_types, cost, stat_buffs, status_buildup, effect, max_level, and danger_rank. Preserve effort_trigger as a LEARNING/ACQUISITION REQUIREMENT: the training, study, practice, experience, or innate condition needed to learn/unlock the skill. Never reinterpret it as a combat activation condition, an event that triggers the effect, or a target/action that activates the skill. Pure Active skills must have empty flat/percent stat buffs; pure Passive skills must have zero base_power and no damage types." : "For equipment, assess physical_damage, elemental_damage, status_buildup, defense_bonuses, damage_types, notes, and danger_rank. Keep defense bonuses as combat-only values; do not treat them as evolution requirements.",
    isSkill ? "CURATED PRIME SKILL EXAMPLES (user-selected quality references; use them to calibrate clarity, coherence, and design quality, not as nearest-peer balance samples):" : null,
    isSkill ? JSON.stringify(primeExamples) : null,
    "THREE NEAREST EXISTING RECORDS:", JSON.stringify(peers),
    "RECORD TO ESTIMATE:", JSON.stringify(record)
  ].filter(x => x !== null).join("\n\n");
  const raw = await providerFn(prompt);
  return parseCatalogEstimate(raw, kind, record);
}
async function draftAppearanceText(c, providerFn = tinderProviderText) {
  if (!c) throw new Error("Creature not found");
  const prompt = "Write one vivid, biologically coherent appearance paragraph (55-90 words) for this bestiary creature. Describe silhouette, anatomy, surface/texture, color palette, eyes, distinctive visual traits, and scale. Keep it visual, concrete, and consistent with its habitat and behavior. Do not mention stats, game mechanics, art style, text, labels, or image prompts. Return only the paragraph.\n\n" + JSON.stringify({ species:c.species, tier:c.tier, rarity:c.rarity, habitat:c.habitat, size_height:c.size_height, tags:c.tags, behavior:c.behavior, combat_style:c.combat_style, existing_appearance:c.appearance || "" });
  const out = await providerFn(prompt);
  return String(out || "").replace(/^```[a-z]*\n?/i, "").replace(/```\s*$/, "").trim().replace(/^[\"“\'](.*)[\"”\']$/s, "$1").trim();
}
function pickTinderShapeExample() {
  const primes = state.creatures.filter(isPrimeExample);
  const pool = primes.length ? primes : [getCreature(state.selectedSpecies) || state.creatures[0]].filter(Boolean);
  return pool[Math.floor(Math.random() * pool.length)] || null;
}
function rosterCsvText() {
  const q = String.fromCharCode(34);
  const esc = v => { const s = String(v ?? ""); return /[,\n"]/.test(s) ? q + s.split(q).join(q + q) + q : s; };
  const header = ["species", "prime_example", "appearance", "tier", "rarity", "danger_rank", "power", "habitat", "tags", "skills", "MaxHealth", "MaxStamina", "MaxMana", "MaxBlood", "MaxSoul", "MaxAura", "STR", "DEX", "AGI", "CON", "END"];
  const rows = state.creatures.map(c => {
    const b = c.base_stats || {};
    return [displayName(c), isPrimeExample(c), c.appearance || "", c.tier, c.rarity, c.danger_rank, powerScore(c), c.habitat, (c.tags || []).join("|"), (c.species_skills || []).map(e => (getSkill(e.skill_id) || {}).name || e.skill_id).join("|"), b.MaxHealth ?? "", b.MaxStamina ?? "", b.MaxMana ?? "", b.STR ?? "", b.DEX ?? "", b.AGI ?? "", b.CON ?? "", b.END ?? ""].map(esc).join(",");
  });
  return [header.join(","), ...rows].join("\n");
}
const COMBAT_STAT_KEYS = ["STR","DEX","AGI","CON","END","INT","WIS","WIL","PER","CHA","LCK","ARC"];
const SAVE_KEY = "ascend_bestiary_v4";
const POOL_KEYS = ["MaxHealth", "MaxStamina", "MaxMana", "MaxBlood", "MaxSoul", "MaxAura"];
const ALL_STAT_KEYS = [...COMBAT_STAT_KEYS, ...POOL_KEYS];
const BODY_STAT_KEYS = ["STR", "DEX", "AGI", "CON", "END", "LCK"];
const MIND_STAT_KEYS = ["INT", "WIS", "WIL", "PER", "CHA", "ARC"];
const RADAR_GROUPS = [{ key: "body", label: "Body", keys: BODY_STAT_KEYS }, { key: "mind", label: "Mind", keys: MIND_STAT_KEYS }, { key: "pools", label: "Pools", keys: POOL_KEYS }];
const POWER_COEFF = { statSum: 0.5, pools: 0.3, defMean: 3.5 };
function getRankBadgeClass(r) { return r==="Innate Only"?"badge-Innate":r==="Uncommon"?"badge-Uncommon":r==="Rare"?"badge-Rare":r==="Mythic"?"badge-Mythic":"badge-Common"; }
function getTagPalette(tags = []) {
  const t = (tags[0] || "Monster").toLowerCase();
  if (t.includes("dragon")) return ["#f59e0b","#7c2d12"];
  if (t.includes("cursed")||t.includes("undead")) return ["#ef4444","#450a0a"];
  if (t.includes("fae")||t.includes("celestial")) return ["#a78bfa","#312e81"];
  if (t.includes("aquatic")) return ["#38bdf8","#0c4a6e"];
  if (t.includes("insect")) return ["#84cc16","#365314"];
  if (t.includes("beast")) return ["#fb923c","#431407"];
  return ["#34d399","#064e3b"];
}

function renderPortraitHtml(c, sizeClass = "w-14 h-14") {
  if (!state.showPortraits) return `<div class="${sizeClass} rounded-lg bg-[#0d111a] border border-[#2a344c] flex items-center justify-center text-xs font-bold text-slate-400 shrink-0">${shouldHideSecret(c)?"???":escapeHtml(c.species.slice(0,2).toUpperCase())}</div>`;
  if (shouldHideSecret(c)) return `<div class="${sizeClass} rounded-lg bg-[#090b10] border border-slate-700 flex items-center justify-center shrink-0 relative overflow-hidden"><svg viewBox="0 0 64 64" class="w-4/5 h-4/5 text-slate-800" fill="currentColor"><path d="M32 8c-9 0-16 7-16 16 0 5 2 9 6 12l-4 18h28l-4-18c4-3 6-7 6-12 0-9-7-16-16-16z"/></svg><span class="absolute text-xs font-bold text-slate-400">???</span></div>`;
  if (c.images?.[0]) return `<img src="${escapeHtml(c.images[0])}" alt="${escapeHtml(c.species)}" class="${sizeClass} rounded-lg object-cover border border-[#334155] shrink-0" />`;
  const uri = (window.ASCEND_RULES.placeholderPortraitDataUri || (() => ""))(shouldHideSecret(c) ? "???" : c.species, c.tier);
  return `<img src="${escapeHtml(uri)}" alt="${escapeHtml(c.species)}" class="${sizeClass} rounded-lg object-cover border border-[#334155] shrink-0" />`;
}

function roundProficiencyValue(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}
function getSpeciesSkillProficiencyModifiers(species, skill) {
  const modifiers = {
    levels: 0, learning_bonus_percent: 0, resource_cost_percent: 0, power_effect_buff_percent: 0
  };
  if (!species || !skill) return modifiers;
  const tags = new Set(Array.isArray(skill.tags) ? skill.tags : []);
  getInheritedSpeciesProficiencies(species).forEach(grant => {
    if (!tags.has(grant.tag)) return;
    Object.keys(modifiers).forEach(field => {
      modifiers[field] += Number(grant[field]) || 0;
    });
  });
  Object.keys(modifiers).forEach(field => { modifiers[field] = roundProficiencyValue(modifiers[field]); });
  return modifiers;
}
function getSpeciesSkillProficiencyBonus(species, skill) {
  return getSpeciesSkillProficiencyModifiers(species, skill).levels;
}
function getEffectiveSpeciesSkillLevel(species, skill, baseLevel = 1) {
  const maxLevel = Math.max(1, Number(skill?.max_level) || 5);
  const base = Math.max(1, Number(baseLevel) || 1);
  return Math.min(maxLevel, roundProficiencyValue(base + getSpeciesSkillProficiencyBonus(species, skill)));
}
function getSpeciesSkillLearningRateMultiplier(species, skill) {
  const bonus = getSpeciesSkillProficiencyModifiers(species, skill).learning_bonus_percent;
  return Math.max(0, 1 + bonus / 100);
}
function getAdjustedSkillPower(skill, species, baseLevel = 1) {
  if (!skill) return 0;
  const effectiveLevel = getEffectiveSpeciesSkillLevel(species, skill, baseLevel);
  const proficiency = getSpeciesSkillProficiencyModifiers(species, skill);
  const basePower = Number(skill.base_power) || 0;
  const levelScale = effectiveLevel / Math.max(1, Number(baseLevel) || 1);
  const effectScale = Math.max(0, 1 + proficiency.power_effect_buff_percent / 100);
  return roundProficiencyValue(basePower * levelScale * effectScale);
}
function getAdjustedSkillCost(cost, resourceCostPercent = 0) {
  const factor = Math.max(0, 1 + (Number(resourceCostPercent) || 0) / 100);
  return String(cost || "None").replace(/(\d+(?:\.\d+)?)(?=\s*[A-Za-z])/g, amount =>
    String(roundProficiencyValue(Math.max(0, Number(amount) * factor)))
  );
}
function getAdjustedStatusBuildup(skill, species) {
  const proficiency = getSpeciesSkillProficiencyModifiers(species, skill);
  const factor = Math.max(0, 1 + proficiency.power_effect_buff_percent / 100);
  return Object.fromEntries(Object.entries(skill?.status_buildup || {}).map(([key, value]) =>
    [key, roundProficiencyValue((Number(value) || 0) * factor)]
  ));
}
function getScaledBuffs(sk, lvl = 1, species = "") {
  const flat = {}, percent = {};
  if (!sk || sk.activation === "Active") return { flat, percent };
  const effectScale = Math.max(0, 1 + getSpeciesSkillProficiencyModifiers(species, sk).power_effect_buff_percent / 100);
  Object.entries(sk.stat_buffs?.flat || {}).forEach(([k, v]) => { flat[k] = roundProficiencyValue(Number(v) * lvl * effectScale); });
  Object.entries(sk.stat_buffs?.percent || {}).forEach(([k, v]) => { percent[k] = roundProficiencyValue(Number(v) * lvl * effectScale); });
  return { flat, percent };
}
function computeCombinedStats(baseObj, speciesSkills, speciesName = "") {
  const totalFlat = {}, totalPct = {};
  (speciesSkills || []).forEach(entry => {
    const sk = getSkill(entry.skill_id);
    if (!sk) return;
    const effectiveLevel = getEffectiveSpeciesSkillLevel(speciesName, sk, entry.level || 1);
    const sc = getScaledBuffs(sk, effectiveLevel, speciesName);
    Object.entries(sc.flat).forEach(([k, v]) => { totalFlat[k] = (totalFlat[k] || 0) + v; });
    Object.entries(sc.percent).forEach(([k, v]) => { totalPct[k] = (totalPct[k] || 0) + v; });
  });
  const res = {};
  Object.keys(baseObj || {}).forEach(k => {
    const b = Number(baseObj[k] || 0), f = Number(totalFlat[k] || 0), p = Number(totalPct[k] || 0);
    res[k] = { base: b, total: Math.round((b + f) * (1 + p / 100)) };
  });
  return res;
}

function getRootForSpecies(sp, seen = new Set()) {
  if (seen.has(sp)) return sp; seen.add(sp);
  const inc = getIncomingPaths(sp);
  return inc.length === 0 ? sp : getRootForSpecies(inc[0].source_species, seen);
}
function getAllRoots() {
  const tgts = new Set(state.evolutions.map(e => e.target_species));
  return state.creatures.filter(c => !tgts.has(c.species)).map(c => c.species);
}
function getFilteredCreatures() {
  const q = state.searchQuery.trim().toLowerCase();
  const patronInvolved = state.filterPatron && state.filterPatron !== "all"
    ? new Set(state.evolutions.filter(e => (e.variant_flags?.blessing_patron || "none") === state.filterPatron).flatMap(e => [e.source_species, e.target_species]))
    : null;
  return state.creatures.filter(c => {
    if (state.filterTier !== "all" && String(c.tier) !== String(state.filterTier)) return false;
    if (state.filterRarity !== "all" && c.rarity !== state.filterRarity) return false;
    if (state.filterRank !== "all" && window.ASCEND_RULES.normalizeDangerRank(c.danger_rank).rank !== state.filterRank) return false;
    if (state.filterRoot !== "all" && getRootForSpecies(c.species) !== state.filterRoot) return false;
    if (patronInvolved && !patronInvolved.has(c.species)) return false;
    if (q) {
      if (shouldHideSecret(c)) return false;
      const hay = [c.species, ...(c.tags||[]), c.habitat, c.combat_style, c.flavor_bio, c.appearance, c.diet, c.behavior, c.danger_rank,
        ...(c.species_skills||[]).map(e => getSkill(e.skill_id)?.name || ""), ...Object.keys(c.defense_stats||{})].join(" ").toLowerCase();
      if (!fuzzyMatch(hay, q)) return false;
    }
    return true;
  });
}
function getFilteredSkills() {
  const q = state.skillSearch.trim().toLowerCase();
  return state.skills.filter(s => {
    if (state.filterRank !== "all" && window.ASCEND_RULES.normalizeDangerRank(s.danger_rank).rank !== state.filterRank) return false;
    if (state.filterSkillTag !== "all" && !(s.tags||[]).includes(state.filterSkillTag)) return false;
    if (state.filterSkillRank !== "all" && s.learning_rank !== state.filterSkillRank) return false;
    if (state.filterSkillAct !== "all" && s.activation !== state.filterSkillAct) return false;
    if (q && !fuzzyMatch([s.name, ...(s.tags||[]), s.effect, s.effort_trigger||"", ...(s.damage_types||[]), ...(s.prerequisites||[])].join(" "), q)) return false;
    return true;
  });
}
function getFilteredEquip() {
  const q = state.equipSearch.trim().toLowerCase();
  return state.equipment.filter(eq => {
    if (state.filterRank !== "all" && window.ASCEND_RULES.normalizeDangerRank(eq.danger_rank).rank !== state.filterRank) return false;
    if (state.filterEquipSlot !== "all" && eq.slot !== state.filterEquipSlot) return false;
    if (q && !fuzzyMatch([eq.name, eq.slot, eq.notes, ...(eq.damage_types||[]), ...Object.keys(eq.defense_bonuses||{})].join(" "), q)) return false;
    return true;
  });
}

function computeAutoLayoutTierColumns(creatures = state.creatures) {
  const nodeWidth = 164, baseGap = 56, pixelsPerTier = 160;
  const tiers = [...new Set((creatures || []).map(c => {
    const tier = Number(c && c.tier);
    return Number.isFinite(tier) && tier >= 1 ? tier : 1;
  }))].sort((a, b) => a - b);
  const columns = new Map();
  let x = 40;
  tiers.forEach((tier, index) => {
    if (index > 0) {
      const tierDelta = tier - tiers[index - 1];
      x += nodeWidth + baseGap + tierDelta * pixelsPerTier;
    }
    columns.set(tier, Math.round(x));
  });
  return columns;
}
function computeAutoLayout() {
  const pos = {}, roots = getAllRoots(), placed = new Set();
  const tierColumns = computeAutoLayoutTierColumns();
  let curY = 40;
  function place(sp) {
    if (placed.has(sp)) return pos[sp]?.y ?? curY;
    placed.add(sp);
    const c = getCreature(sp);
    const tier = Number(c && c.tier) || 1;
    const x = tierColumns.get(tier) ?? 40;
    const ch = getOutgoingPaths(sp).map(e => e.target_species);
    if (!ch.length) { pos[sp] = { x, y: curY }; curY += 122; return pos[sp].y; }
    const ys = ch.filter(k => !placed.has(k)).map(k => place(k));
    pos[sp] = { x, y: ys.length ? ys.reduce((a, b) => a + b, 0) / ys.length : curY };
    if (!ys.length) curY += 122;
    return pos[sp].y;
  }
  roots.forEach(r => { place(r); curY += 36; });
  state.creatures.forEach(c => {
    if (!placed.has(c.species)) {
      const tier = Number(c.tier) || 1;
      pos[c.species] = { x: tierColumns.get(tier) ?? 40, y: curY };
      curY += 122;
    }
  });
  state.nodePositions = pos;
  saveStateLocal();
}

let _filterSig = "";
function populateFilterDropdowns() {
  loader.$("headerCounts").textContent = `${state.creatures.length} Species · ${state.evolutions.length} Paths · ${state.skills.length} Skills · ${state.equipment.length} Equips`;
  const tSel = loader.$("filterTier"), tiers = [...new Set(state.creatures.map(c => c.tier))].sort((a,b)=>a-b), ct = tSel.value;
  const rSel = loader.$("filterRoot"), roots = getAllRoots(), cr = rSel.value;
  const sSel = loader.$("filterSkillTag"), tags = [...new Set(state.skills.flatMap(s => s.tags||[]))].sort(), cs = sSel.value;
  const pSel = loader.$("filterPatron");
  const patrons = pSel ? [...new Set(state.evolutions.map(e => e.variant_flags?.blessing_patron || "none"))].sort() : [];
  const sig = [tiers.join(","), roots.join(","), tags.join(","), patrons.join(",")].join("|");
  if (sig === _filterSig) return;
  _filterSig = sig;
  tSel.innerHTML = `<option value="all">All Tiers</option>` + tiers.map(t => `<option value="${t}">Tier ${t}</option>`).join("");
  if (tiers.map(String).includes(ct)) tSel.value = ct;

  rSel.innerHTML = `<option value="all">All Lineages</option>` + roots.map(r => `<option value="${escapeHtml(r)}">${escapeHtml(r)} Line</option>`).join("");
  if (roots.includes(cr)) rSel.value = cr;

  sSel.innerHTML = `<option value="all">All Skill Tags</option>` + tags.map(t => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join("");
  if (tags.includes(cs)) sSel.value = cs;

  if (pSel) {
    const cp = pSel.value;
    pSel.innerHTML = `<option value="all">All Blessings</option>` + patrons.map(p => `<option value="${escapeHtml(p)}">${p === "none" ? "No Blessing" : escapeHtml(p)}</option>`).join("");
    if (patrons.includes(cp)) pSel.value = cp;
  }
}

// =========================================================================
// RENDER WEB
// =========================================================================
function renderWeb() {
  const filtered = getFilteredCreatures(), visibleSet = new Set(filtered.map(c => c.species));
  const nodesLayer = loader.$("nodesLayer"), edgesLayer = loader.$("edgesLayer");
  loader.$("webStage").style.transform = `translate(${state.pan.x}px, ${state.pan.y}px) scale(${state.zoom})`;
  loader.$("zoomLevelLabel").textContent = `${Math.round(state.zoom * 100)}%`;
  if (state.creatures.some(c => !state.nodePositions[c.species])) computeAutoLayout();

  const vwEl = loader.$("viewWeb");
  const headless = !vwEl.clientWidth;
  const cull = !headless && filtered.length > 80;
  const cw = vwEl.clientWidth || 6000, ch = vwEl.clientHeight || 12000;
  const view = headless ? { x0: -Infinity, y0: -Infinity, x1: Infinity, y1: Infinity } : { x0: -state.pan.x / state.zoom - 280, y0: -state.pan.y / state.zoom - 280, x1: (cw - state.pan.x) / state.zoom + 280, y1: (ch - state.pan.y) / state.zoom + 280 };
  const inView = sp => { const p = state.nodePositions[sp]; return p && p.x + 164 >= view.x0 && p.x <= view.x1 && p.y + 60 >= view.y0 && p.y <= view.y1; };

  const ENV_COLORS = { Morning: "#f59e0b", Daytime: "#38bdf8", Evening: "#a78bfa", Midnight: "#818cf8" };
  let edgesHtml = "";
  const incTotal = {}, incSlot = {};
  state.evolutions.forEach(evo => {
    if (!visibleSet.has(evo.source_species) || !visibleSet.has(evo.target_species)) return;
    incTotal[evo.target_species] = (incTotal[evo.target_species] || 0) + 1;
  });
  state.evolutions.forEach((evo, idx) => {
    if (!visibleSet.has(evo.source_species) || !visibleSet.has(evo.target_species)) return;
    if (cull && !inView(evo.source_species) && !inView(evo.target_species)) return;
    if (state.timePreview !== "all") { const t = (evo.requirements && evo.requirements.time_of_day) || "any"; if (t !== "any" && t !== state.timePreview) return; }
    const p1 = state.nodePositions[evo.source_species], p2 = state.nodePositions[evo.target_species];
    if (!p1 || !p2) return;
    let slot = 0, fan = 0;
    if ((incTotal[evo.target_species] || 0) >= 4) {
      slot = incSlot[evo.target_species] || 0; incSlot[evo.target_species] = slot + 1;
      fan = Math.max(-20, Math.min(20, (slot - (incTotal[evo.target_species] - 1) / 2) * 9));
    }
    const x1 = p1.x + 164, y1 = p1.y + 37, x2 = p2.x, y2 = p2.y + 37 + fan, dx = Math.max(45, Math.abs(x2 - x1) * 0.5);
    const d = `M ${x1} ${y1} C ${x1+dx} ${y1}, ${x2-dx} ${y2}, ${x2} ${y2}`;
    const tc = getCreature(evo.target_species);
    let stroke = "#64748b", marker = "url(#arrowNormal)";
    if (state.envOverlay && evo.requirements?.time_of_day && evo.requirements.time_of_day !== "any") {
      stroke = ENV_COLORS[evo.requirements.time_of_day] || stroke;
    } else if (evo.variant_flags?.is_bad_evolution || tc?.rarity === "Fallen") { stroke = "#ef4444"; marker = "url(#arrowFallen)"; }
    else if (tc?.rarity === "Mythic") { stroke = "#f59e0b"; marker = "url(#arrowMythic)"; }
    const req = evo.requirements || {};
    const glyphs = [req.time_of_day && req.time_of_day !== "any" ? "\u2600" : "", req.item_trigger ? "\u2692" : "", (req.skills || []).length ? "\u2726" : "", req.environment && req.environment !== "any" ? "\u26f0" : "", req.co_evo ? "\u21c4" : ""].filter(Boolean).join("");
    const label = state.edgeLabels ? `<text x="${(x1 + x2) / 2}" y="${(y1 + y2) / 2 - 6}" fill="#94a3b8" font-size="10" text-anchor="middle">${escapeHtml(`${req.level ? "LV" + req.level : ""} ${glyphs}`.trim())}</text>` : "";
    const tipBits = [req.level ? `Level ${req.level}+` : "", (req.skills || []).length ? `Skills: ${req.skills.join(", ")}` : "", req.environment && req.environment !== "any" ? `Env: ${req.environment}` : "", req.time_of_day && req.time_of_day !== "any" ? `Time: ${req.time_of_day}` : "", req.co_evo ? `Co-evo: ${req.co_evo}` : "", (req.catalyst_item ? `Item: ${req.catalyst_item}` : "")].filter(Boolean);
    const tip = `${evo.source_species} → ${evo.target_species}${tipBits.length ? `\n${tipBits.join(" · ")}` : ""}${evo.evolution_lore ? `\n${evo.evolution_lore}` : ""}\n\nRight-click for rearrange options.`;
    edgesHtml += `<g class="evo-edge-group" data-evo-idx="${idx}"><title>${escapeHtml(tip)}</title><path class="evo-edge-hit" d="${d}" /><path class="evo-edge-visible" d="${d}" stroke="${stroke}" stroke-width="2.2" marker-end="${marker}" />${label}</g>`;
  });
  edgesLayer.innerHTML = edgesHtml;
  if (state.edgeAnimate) { edgesLayer.classList.add("evo-edge-animate"); state.edgeAnimate = false; setTimeout(() => edgesLayer.classList.remove("evo-edge-animate"), 950); }
  edgesLayer.querySelectorAll(".evo-edge-group").forEach(g => {
    g.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const evo = state.evolutions[Number(g.dataset.evoIdx)];
      if (!evo) return;
      if (state.playerPreview) selectSpecies(evo.target_species);
      else openInsertBetweenModal(evo);
    });
    g.addEventListener("contextmenu", (ev) => {
      ev.preventDefault(); ev.stopPropagation();
      if (state.playerPreview) return;
      const evo = state.evolutions[Number(g.dataset.evoIdx)];
      if (evo) openEdgeMenu(ev, evo);
    });
  });

  const lineageSet = computeLineageSetCached(state.selectedSpecies);
  const q = state.searchQuery.trim().toLowerCase();
  const fuzzySubseq = (needle, hay) => { let i = 0; for (const ch of hay) { if (ch === needle[i]) i++; if (i >= needle.length) return true; } return false; };
  const matchesQ = c => !q || c.species.toLowerCase().includes(q) || (c.tags || []).some(t => String(t).toLowerCase().includes(q)) || String(c.habitat || "").toLowerCase().includes(q) || (c.species_skills || []).some(e => { const s = getSkill(e.skill_id); return s && (s.name.toLowerCase().includes(q) || (s.damage_types || []).some(dt => String(dt).toLowerCase().includes(q)) || (s.tags || []).some(t => String(t).toLowerCase().includes(q))); }) || fuzzySubseq(q, c.species.toLowerCase());
  const diffSet = getDiffChangedSet();
  const regLayer = loader.$("regionsLayer");
  if (regLayer) {
    const byRegion = {};
    filtered.forEach(c => { ((c.region_ids && c.region_ids.length) ? c.region_ids : ["everywhere"]).forEach(r => { (byRegion[r] = byRegion[r] || []).push(c.species); }); });
    const RCOL = { verdant_wilds: "#34d399", cinder_reach: "#f97316", frost_crown: "#7dd3fc", mist_mire: "#a78bfa", abyssal_trench: "#38bdf8", alpine_passes: "#cbd5e1", underdark: "#94a3b8", crypt_hollows: "#c084fc", everywhere: null };
    regLayer.innerHTML = Object.entries(byRegion).map(([rid, sps]) => {
      const pts = sps.map(s => state.nodePositions[s]).filter(Boolean);
      if (!pts.length) return "";
      const x0 = Math.min(...pts.map(p => p.x)) - 26, y0 = Math.min(...pts.map(p => p.y)) - 26;
      const x1 = Math.max(...pts.map(p => p.x + 164)) + 26, y1 = Math.max(...pts.map(p => p.y + 74)) + 26;
      const reg = (state.regions || []).find(r => r.region_id === rid);
      const col = RCOL[rid] || "#64748b";
      return `<div class="region-blob" style="left:${x0}px; top:${y0}px; width:${x1-x0}px; height:${y1-y0}px; border-color:${col}55; background:${col}0d;"><span class="region-name" style="color:${col}">${escapeHtml(reg ? reg.name : rid)}</span><span class="region-count">${sps.length}</span></div>`;
    }).join("");
    if (state.densityHeat) {
      const cell = 400, grid = {};
      Object.values(state.nodePositions).forEach(p => { const kx = Math.floor(p.x / cell), ky = Math.floor(p.y / cell); grid[`${kx},${ky}`] = (grid[`${kx},${ky}`] || 0) + 1; });
      regLayer.innerHTML += Object.entries(grid).filter(([, n]) => n >= 2).map(([k, n]) => { const [gx, gy] = k.split(","); return `<div style="position:absolute; left:${gx * cell}px; top:${gy * cell}px; width:${cell}px; height:${cell}px; border-radius:32px; background:rgba(239,68,68,${Math.min(0.28, n * 0.06)});"></div>`; }).join("");
    }
  }

  nodesLayer.innerHTML = filtered.filter(c => !cull || inView(c.species)).map(c => {
    const pos = state.nodePositions[c.species] || { x: 60, y: 60 };
    const hidden = shouldHideSecret(c);
    const ring = c.species === state.selectedSpecies ? "ring-2 ring-amber-400 ring-offset-2 ring-offset-[#0b0d12]" : state.selectedSet.includes(c.species) ? "ring-2 ring-sky-400 ring-offset-2 ring-offset-[#0b0d12]" : "";
    const dim = state.focusLineage && !lineageSet.has(c.species) ? "opacity-30" : "";
    const tierCls = "tier-" + Math.min(7, Math.max(1, Math.floor(Number(c.tier) || 1)));
    const searchCls = q ? (matchesQ(c) ? "search-hit" : "search-dim") : "";
    const diffCls = diffSet.has(c.species) ? "diff-halo" : "";
    const scale = state.nodePowerSize ? (0.85 + Math.min(0.4, powerScore(c) / 250)) : 1;
    return `
      <div class="web-node absolute w-[164px] rounded-xl bg-[#151b29] border-2 ${hidden?"border-slate-700":isCreatureSecret(c)?"node-secret":"rarity-"+c.rarity} ${tierCls} ${ring} ${dim} ${searchCls} ${diffCls} p-2 cursor-pointer transition-shadow hover:brightness-110 flex items-center gap-2.5"
           data-species="${escapeHtml(c.species)}" style="left:${pos.x}px; top:${pos.y}px; ${state.nodePowerSize ? `transform: scale(${scale.toFixed(2)}); transform-origin: top left;` : ""}">
        ${c.starred ? `<span class="node-star" title="Bookmarked — right-click to unstar">&#9733;</span>` : ""}
        ${c.notes ? `<span class="node-note" title="Has notes">&#9998;</span>` : ""}
        ${renderPortraitHtml(c, "w-11 h-11")}
        <div class="min-w-0 flex-1">
          <div class="text-xs font-semibold text-slate-100 truncate">${hidden ? "???" : escapeHtml(displayName(c))} ${!hidden ? primeExampleBadgeHtml(c) : ""}</div>
          <div class="mt-1 flex items-center gap-1">
            <span class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#0b0e17] text-amber-300 border border-[#2d3852]">T${c.tier}</span>
            ${!state.playerPreview && isCreatureSecret(c) ? `<span class="px-1 py-0.5 rounded text-[9px] font-bold bg-purple-500/20 text-purple-300 border border-purple-400/40">SECRET</span>` : ""}
          </div>
        </div>
      </div>`;
  }).join("");

  nodesLayer.querySelectorAll(".web-node").forEach(nodeEl => {
    let dragging = false, moved = false, sx = 0, sy = 0, origins = {};
    const sp = nodeEl.dataset.species;
    nodeEl.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return; e.stopPropagation();
      if (state.layoutLock && !e.altKey) { selectSpecies(sp); return; }
      if (e.altKey) { startLinkDrag(sp, e); return; }
      if (e.shiftKey) {
        const i = state.selectedSet.indexOf(sp);
        if (i >= 0) state.selectedSet.splice(i, 1); else state.selectedSet.push(sp);
        renderWeb(); return;
      }
      dragging = true; moved = false; sx = e.clientX; sy = e.clientY;
      const group = state.selectedSet.includes(sp) ? state.selectedSet : [sp];
      origins = {}; group.forEach(s => { origins[s] = { ...(state.nodePositions[s] || { x: 0, y: 0 }) }; });
    });
    window.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const dx = (e.clientX - sx) / state.zoom, dy = (e.clientY - sy) / state.zoom;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) moved = true;
      if (moved) Object.entries(origins).forEach(([s, o]) => {
        state.nodePositions[s] = { x: Math.round(o.x + dx), y: Math.round(o.y + dy) };
        const el = nodesLayer.querySelector(`.web-node[data-species="${escapeHtml(s)}"]`);
        if (el) { el.style.left = state.nodePositions[s].x + "px"; el.style.top = state.nodePositions[s].y + "px"; }
      });
      if (moved) scheduleMinimap();
    });
    window.addEventListener("pointerup", () => {
      if (!dragging) return; dragging = false;
      if (moved) { markDirty(); saveStateLocal(); renderWeb(); }
      else if (state.rewireCtx) { if (!moved) rewirePickNode(sp); }
      else selectSpecies(sp);
    });
  });
  bindTooltips(nodesLayer);
  updateMinimap();
  if (state.rewireCtx) { applyRewireDim(); showRewireCancelChip(); }
}

function selectSpecies(sp) { state.selectedSpecies = sp; state.selectedPathIndex = 0; state.selectedSet = []; saveStateLocal(); syncHash(); renderAll(); }

function startLinkDrag(srcSp, e) {
  const svg = loader.$("webEdgesSvg");
  if (!svg) return;
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("class", "temp-link");
  svg.appendChild(path);
  const move = ev => {
    const p = { x: (ev.clientX - state.pan.x) / state.zoom, y: (ev.clientY - state.pan.y) / state.zoom };
    const o = state.nodePositions[srcSp] || { x: 0, y: 0 };
    path.setAttribute("d", `M ${o.x + 164} ${o.y + 37} L ${p.x} ${p.y}`);
  };
  const up = ev => {
    window.removeEventListener("mousemove", move); window.removeEventListener("mouseup", up);
    path.remove();
    const el = document.elementFromPoint(ev.clientX, ev.clientY);
    const node = el && el.closest ? el.closest(".web-node") : null;
    const tgt = node && node.dataset && node.dataset.species;
    if (tgt && tgt !== srcSp) openAddPathExistingModal(srcSp, tgt);
    else showToast("Alt-drag dropped on empty space — release over a species card to link.", "info");
  };
  window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  move(e);
}

function setImportBaseline() {
  const snap = {};
  state.creatures.forEach(c => { snap[c.species] = JSON.stringify(c); });
  state.importSnapshot = snap;
}
function getDiffChangedSet() {
  if (!state.diffView || !state.importSnapshot) return new Set();
  const s = new Set();
  state.creatures.forEach(c => { if (state.importSnapshot[c.species] !== JSON.stringify(c)) s.add(c.species); });
  return s;
}

function openNodeContextMenu(cx, cy, sp) {
  const old = document.getElementById("nodeCtxMenu"); if (old) old.remove();
  const c = getCreature(sp); if (!c) return;
  const actions = [
    { label: c.starred ? "&#9733; Unstar" : "&#9734; Star", fn: () => { pushUndoSnapshot("Star"); c.starred = !c.starred; saveStateLocal(); renderAll(); } },
    { label: "&#9782; Focus Lineage", fn: () => { state.focusLineage = true; selectSpecies(sp); zoomBoundsTo(computeLineageSetCached(sp)); } },
    { label: "&#8680; Compare", fn: () => openCompareModal(sp) },
    { label: "&#9998; Notes", fn: () => openNotesModal(sp) },
    { label: "&#10010; Path from here", fn: () => openAddPathExistingModal(sp) },
    { label: "&#10697; Clone", fn: () => cloneCreature(c) },
    { label: "&#128465; Delete", fn: () => {
      pushUndoSnapshot("Delete " + sp);
      state.creatures = state.creatures.filter(x => x.species !== sp);
      state.evolutions = state.evolutions.filter(ev => ev.source_species !== sp && ev.target_species !== sp);
      delete state.nodePositions[sp];
      if (state.selectedSpecies === sp) state.selectedSpecies = state.creatures[0]?.species || "";
      saveStateLocal(); renderAll(); showToast(`Deleted ${sp} (undo with Ctrl+Z).`, "success");
    } },
  ];
  const R = 86, menu = document.createElement("div");
  menu.id = "nodeCtxMenu";
  menu.innerHTML = `<div class="ctx-center">${escapeHtml(displayName(c).slice(0, 10))}</div>` + actions.map((a, i) => {
    const ang = (Math.PI * 2 * i) / actions.length - Math.PI / 2;
    return `<button class="ctx-item" style="left:${Math.round(R * Math.cos(ang))}px; top:${Math.round(R * Math.sin(ang))}px;" data-i="${i}" title="${a.label.replace(/<[^>]*>/g, "")}">${a.label}</button>`;
  }).join("");
  document.body.appendChild(menu);
  menu.style.left = Math.min(cx, window.innerWidth - 260) + "px";
  menu.style.top = Math.min(cy, window.innerHeight - 260) + "px";
  menu.querySelectorAll(".ctx-item").forEach(b => b.addEventListener("click", () => { menu.remove(); actions[Number(b.dataset.i)].fn(); }));
  setTimeout(() => document.addEventListener("mousedown", function h(ev) { if (!menu.contains(ev.target)) { menu.remove(); document.removeEventListener("mousedown", h); } }), 0);
}

function openNotesModal(sp) {
  const c = getCreature(sp); if (!c) return;
  openModal(`Notes — ${escapeHtml(displayName(c))}`, `
    <label class="block text-xs text-slate-400 mb-1">Notes${ollamaMiniBtnHtml("spNotesAi", "Draft curation notes with Ollama")}</label>
    <textarea id="spNotes" rows="6" class="w-full px-3 py-2 rounded-lg bg-[#0b0d12] border border-[#2d3852] text-slate-100 text-xs" placeholder="Curation notes, to-do, playtest observations...">${escapeHtml(c.notes || "")}</textarea>
    <div class="flex justify-end gap-2 mt-2"><button id="btnSaveNotes" class="px-4 py-1.5 rounded-lg bg-sky-500/25 border border-sky-400/50 text-sky-100 text-xs font-semibold">Save Notes</button></div>`);
  bindOllamaField("spNotesAi", "spNotes", () => `Draft 2-3 short curation notes (to-do, playtest observations, balance watchpoints) for bestiary species "${c.species}", Tier ${c.tier}, ${c.rarity}, one note per line starting with "- ".`);
  loader.$("btnSaveNotes").addEventListener("click", () => {
    pushUndoSnapshot("Notes");
    c.notes = loader.$("spNotes").value;
    saveStateLocal(); closeModal(); renderAll(); showToast("Notes saved.", "success");
  });
}

function openCameraPresetsModal() {
  const list = state.cameraPresets.map((p, i) => `<div class="flex items-center gap-2 bg-[#0d111a] border border-[#273046] rounded-lg px-2.5 py-1.5"><span class="flex-1 text-xs text-slate-200">${escapeHtml(p.name)} <span class="text-slate-500">(${Math.round(p.zoom * 100)}%)</span></span><button data-go="${i}" class="px-2 py-0.5 rounded bg-sky-500/20 border border-sky-400/40 text-sky-200 text-[11px]">Go</button><button data-del="${i}" class="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-400/40 text-rose-200 text-[11px]">Del</button></div>`).join("") || `<div class="text-xs text-slate-500">No saved cameras yet.</div>`;
  openModal("Camera Presets", `
    <div class="flex gap-2 items-end mb-3">
      <div class="flex-1"><label class="block text-[10px] text-slate-400 mb-1">Save current view as</label><input id="camName" class="w-full px-2.5 py-1.5 rounded-lg bg-[#0b0d12] border border-[#2d3852] text-slate-100 text-xs" placeholder="e.g. Volcanic line" /></div>
      <button id="btnCamSave" class="px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-semibold">Save View</button>
    </div>
    <div class="space-y-1.5">${list}</div>`);
  loader.$("btnCamSave").addEventListener("click", () => {
    const name = (loader.$("camName").value || "").trim() || `Camera ${state.cameraPresets.length + 1}`;
    state.cameraPresets.push({ name, x: state.pan.x, y: state.pan.y, zoom: state.zoom });
    saveStateLocal(); closeModal(); openCameraPresetsModal();
  });
  loader.$("modalBody").querySelectorAll("[data-go]").forEach(b => b.addEventListener("click", () => {
    const p = state.cameraPresets[Number(b.dataset.go)]; if (!p) return;
    state.pan = { x: p.x, y: p.y }; state.zoom = p.zoom;
    loader.$("webStage").style.transform = `translate(${p.x}px, ${p.y}px) scale(${p.zoom})`;
    loader.$("zoomLevelLabel").textContent = `${Math.round(p.zoom * 100)}%`;
    closeModal(); updateMinimap(); showToast(`Jumped to "${p.name}".`, "info");
  }));
  loader.$("modalBody").querySelectorAll("[data-del]").forEach(b => b.addEventListener("click", () => { state.cameraPresets.splice(Number(b.dataset.del), 1); saveStateLocal(); closeModal(); openCameraPresetsModal(); }));
}
function jumpToSkill(id) { state.selectedSkillId = id; state.skillPreviewLevel = 1; state.viewMode = "skills"; renderAll(); }

// =========================================================================
// BESTIARY ENTRY (Species Bio, Base Stats, Defense Stats, Species Skills, Origin Bio)
// =========================================================================
function buildBestiaryEntryHtml(creature, isCodex = false) {
  if (!creature) return `<div class="text-slate-400 text-sm">Select a creature to inspect its Bestiary entry.</div>`;
  if (shouldHideSecret(creature)) {
    return `<div class="space-y-4"><div class="flex items-center gap-4 pb-4 border-b border-[#273046]">${renderPortraitHtml(creature, "w-20 h-20")}<div><h2 class="font-display text-xl font-bold text-slate-300">??? <span class="px-2 py-0.5 rounded text-xs bg-slate-800">Tier ${creature.tier}</span></h2><p class="text-xs text-slate-400 mt-1">Undiscovered Secret Creature.</p></div></div>${renderFamilyTreeHtml(creature)}</div>`;
  }

  const incoming = getIncomingPaths(creature.species);
  const pathIdx = Math.min(state.selectedPathIndex, Math.max(0, incoming.length - 1));
  const activePath = incoming[pathIdx] || null;
  const editDisabled = state.playerPreview;

  const baseTotals = computeCombinedStats(creature.base_stats, creature.species_skills, creature.species);
  const statsHtml = Object.entries(creature.base_stats || {}).map(([k, v]) => {
    const st = baseTotals[k] || { base: v, total: v };
    const pctBar = Math.min(100, Math.round((st.total / (k.startsWith("Max") ? 240 : 50)) * 100));
    return `<div class="bg-[#0d111a] border border-[#242d42] rounded-lg px-2.5 py-1.5"><div class="flex justify-between text-[11px] mb-1"><span class="text-slate-400 font-medium">${escapeHtml(k)} <span class="text-slate-500">(${statPercentile(k, Number(v))}th pct)</span></span><span><span class="text-amber-200 font-bold">${v}</span>${st.total!==st.base?`<span class="text-emerald-300 font-semibold ml-1">&rarr; ${st.total}</span>`:""}</span></div><div class="h-1.5 bg-[#1a2233] rounded-full overflow-hidden"><div class="h-full bg-gradient-to-r from-amber-500 to-emerald-400" style="width:${pctBar}%"></div></div></div>`;
  }).join("");

  const defTotals = computeCombinedStats(creature.defense_stats, creature.species_skills, creature.species);
  const defEntries = Object.entries(creature.defense_stats || {});
  const defDrawerHtml = `
    <div class="border border-[#273046] rounded-xl bg-[#0d111a] overflow-hidden">
      <button id="btnToggleDefDrawer" class="w-full flex items-center justify-between px-3.5 py-2.5 text-left bg-[#121827] hover:bg-[#171f33] transition">
        <span class="text-xs font-semibold text-sky-200">Defensive Stats &amp; Resistances (${defEntries.length} stats)</span>
        <span class="text-xs text-slate-400">${state.defDrawerOpen ? "Collapse ▲" : "Expand ▼"}</span>
      </button>
      ${state.defDrawerOpen ? `
      <div class="p-3 grid grid-cols-2 sm:grid-cols-3 gap-2 border-t border-[#222c42] text-[11px]">
        ${defEntries.map(([k, v]) => {
          const dt = defTotals[k] || { base: v, total: v };
          return `<div class="bg-[#121725] border border-[#252f47] rounded-lg px-2.5 py-1.5 flex justify-between items-center">
            <span class="text-slate-300">${escapeHtml(k)}</span>
            <span><b class="text-sky-200">${v}</b>${dt.total!==dt.base?`<span class="text-emerald-300 font-semibold ml-1">&rarr; ${dt.total}</span>`:""}</span>
          </div>`;
        }).join("")}
      </div>` : ""}
    </div>`;

  const spSkills = creature.species_skills || [];
  const inheritedProficiencies = getInheritedSpeciesProficiencies(creature.species);
  const speciesSkillsHtml = `
    <div class="bg-[#0d111a] border border-[#263148] rounded-xl p-3 space-y-2">
      <div class="flex items-center justify-between gap-2">
        <div class="text-[11px] font-semibold uppercase tracking-wider text-amber-200">Species Skills &amp; Inherited Proficiencies</div>
        <div class="flex items-center gap-2">
          <span class="text-[10px] text-slate-400">Skills count toward evo reqs; Armor does not</span>
          ${!editDisabled ? `<button id="btnEditSpSkills" class="px-2 py-0.5 rounded-lg text-[10px] border border-[#2f3b56] bg-[#161c2c] text-slate-200 hover:border-amber-400/50" title="Assign catalogue skills to this species and set their levels">&#9998; Edit Skills</button>` : ""}
        </div>
      </div>
      <div class="rounded-lg bg-[#111a2a] border border-[#293957] p-2 text-[11px]"><span class="text-sky-200 font-semibold">Effective Skill-tag Proficiencies (ancestry + this creature):</span> ${inheritedProficiencies.length ? inheritedProficiencies.map(g => {
        const modifiers = [
          g.learning_bonus_percent ? `Learn ${g.learning_bonus_percent > 0 ? "+" : ""}${g.learning_bonus_percent}%` : "",
          g.resource_cost_percent ? `Cost ${g.resource_cost_percent > 0 ? "+" : ""}${g.resource_cost_percent}%` : "",
          g.power_effect_buff_percent ? `Power ${g.power_effect_buff_percent > 0 ? "+" : ""}${g.power_effect_buff_percent}%` : ""
        ].filter(Boolean);
        return `<span class="inline-flex flex-wrap items-center gap-1 mr-2 mb-1 text-sky-100"><b>${escapeHtml(g.tag)} Lv.${g.levels}</b>${modifiers.map(value => `<span class="text-sky-200/70">${escapeHtml(value)}</span>`).join("")}</span>`;
      }).join("") : `<span class="text-slate-500">None</span>`}</div>
      ${spSkills.length === 0 ? `<div class="text-xs text-slate-500">None assigned.</div>` : `
        <div class="space-y-1.5">
          ${spSkills.map(entry => {
            const sk = getSkill(entry.skill_id);
            if (!sk) return `<div class="bg-rose-500/10 border border-rose-500/40 rounded-lg p-2 text-xs text-rose-200">Unknown skill_id: <b>${escapeHtml(entry.skill_id)}</b> \u2014 no such skill exists. Run Data Health for the full audit.</div>`;
            const effectiveLevel = getEffectiveSpeciesSkillLevel(creature.species, sk, entry.level || 1);
            const proficiencyBonus = effectiveLevel - (Number(entry.level) || 1);
            const proficiency = getSpeciesSkillProficiencyModifiers(creature.species, sk);
            const scaled = getScaledBuffs(sk, effectiveLevel, creature.species);
            const adjustedCost = getAdjustedSkillCost(sk.cost, proficiency.resource_cost_percent);
            const adjustedPower = getAdjustedSkillPower(sk, creature.species, entry.level || 1);
            const adjustedBuildup = getAdjustedStatusBuildup(sk, creature.species);
            const badges = [
              ...Object.entries(scaled.flat).map(([k, val]) => `${val>=0?"+":""}${val} ${k}`),
              ...Object.entries(scaled.percent).map(([k, val]) => `${val>=0?"+":""}${val}% ${k}`)
            ];
            const modifierBadges = [
              proficiency.learning_bonus_percent ? `Learning ${proficiency.learning_bonus_percent > 0 ? "+" : ""}${proficiency.learning_bonus_percent}%` : "",
              proficiency.resource_cost_percent ? `Cost ${proficiency.resource_cost_percent > 0 ? "+" : ""}${proficiency.resource_cost_percent}%` : "",
              proficiency.power_effect_buff_percent ? `Power / effect ${proficiency.power_effect_buff_percent > 0 ? "+" : ""}${proficiency.power_effect_buff_percent}%` : ""
            ].filter(Boolean);
            return `
              <div class="bg-[#131928] border border-[#27324b] rounded-lg p-2 flex flex-wrap items-center justify-between gap-2">
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <button class="btn-jump-skill text-xs font-semibold text-amber-100 hover:text-amber-300 underline decoration-amber-400/40" data-skill-id="${escapeHtml(sk.skill_id)}">${escapeHtml(sk.name)} Lv.${effectiveLevel}</button>${proficiencyBonus ? `<span class="px-1.5 py-0.5 rounded text-[10px] bg-sky-500/15 text-sky-200 border border-sky-500/30" title="Skill-tag proficiency bonus">+${proficiencyBonus} tag proficiency</span>` : ""}
                    <span class="px-1.5 py-0.5 rounded text-[10px] ${getRankBadgeClass(sk.learning_rank)}">${escapeHtml(sk.learning_rank)}</span>
                    <span class="px-1.5 py-0.5 rounded text-[10px] bg-[#1c2539] text-sky-200 border border-[#2e3d5e]">${escapeHtml(sk.activation)}</span>
                    ${(sk.damage_types||[]).length ? `<span class="px-1.5 py-0.5 rounded text-[10px] bg-rose-500/15 text-rose-200 border border-rose-500/30">${escapeHtml(sk.damage_types.join(" / "))} (${adjustedPower} power)</span>` : ""}
                    ${sk.cost ? `<span class="px-1.5 py-0.5 rounded text-[10px] bg-[#182135] border border-[#2d3b59] text-sky-200">Cost: ${escapeHtml(adjustedCost)}</span>` : ""}
                    ${Object.entries(adjustedBuildup).map(([status, amount]) => `<span class="px-1.5 py-0.5 rounded text-[10px] bg-violet-500/15 border border-violet-400/25 text-violet-200">${escapeHtml(status)} +${amount}</span>`).join("")}
                  </div>
                  <div class="text-[11px] text-slate-400 mt-0.5">${escapeHtml(sk.effect)}</div>
                  ${modifierBadges.length ? `<div class="flex flex-wrap gap-1 mt-1">${modifierBadges.map(label => `<span class="px-1.5 py-0.5 rounded text-[9px] bg-sky-500/10 border border-sky-400/20 text-sky-200">${escapeHtml(label)}</span>`).join("")}</div>` : ""}
                </div>
                <div class="flex flex-wrap gap-1">${badges.map(b => `<span class="px-1.5 py-0.5 rounded text-[10px] bg-emerald-500/15 text-emerald-200 border border-emerald-500/30">${escapeHtml(b)}</span>`).join("")}</div>
              </div>`;
          }).join("")}
        </div>
      `}
    </div>`;

  let siblingsHtml = "";
  if (activePath) {
    const sameSource = getOutgoingPaths(activePath.source_species).filter(e => e.target_species !== creature.species);
    if (sameSource.length > 0) {
      siblingsHtml = `<div class="bg-[#0d111a] border border-[#263148] rounded-xl p-3"><div class="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">Sibling Choices — Other Possible Evolutions from ${escapeHtml(activePath.source_species)}</div><div class="flex flex-wrap gap-1.5">${sameSource.map(sib => { const sc = getCreature(sib.target_species); return `<button class="btn-jump-species px-2.5 py-1 rounded-lg text-xs border border-[#32405e] bg-[#161e2f] hover:border-amber-400/60 text-slate-200 transition" data-species="${escapeHtml(sib.target_species)}">${shouldHideSecret(sc)?"???":escapeHtml(sib.target_species)} <span class="text-amber-300 text-[10px]">T${sc?.tier??"?"}</span></button>`; }).join("")}</div></div>`;
    }
  }

  return `
    <div class="space-y-4">
      <div class="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#273046]">
        <div class="flex items-start gap-3.5 min-w-0 flex-1">
          <div>
            ${renderPortraitHtml(creature, isCodex ? "w-24 h-24" : "w-20 h-20")}
            ${!editDisabled ? `<button id="btnUploadPortrait" class="mt-1 w-full text-[10px] py-0.5 rounded bg-[#1b2336] border border-[#2e3a54] text-slate-300 hover:text-amber-200">Add Image</button>` : ""}
            ${(creature.images||[]).length > 1 ? `<div class="mt-1 flex gap-1 flex-wrap max-w-[10rem]">${creature.images.map((img, i) => `<span class="relative inline-block"><img src="${escapeHtml(img)}" data-gallery-idx="${i}" data-gallery-species="${escapeHtml(creature.species)}" class="gallery-thumb w-6 h-6 rounded object-cover border ${i === 0 ? "border-amber-400" : "border-[#334155]"} cursor-pointer" alt="portrait ${i+1}" title="${i === 0 ? "Main portrait" : "Click to set as main portrait"}" />${!editDisabled ? `<button class="gallery-remove absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-rose-600/80 border border-rose-300/60 text-white text-[8px] leading-none flex items-center justify-center" data-gallery-remove="${i}" data-gallery-species="${escapeHtml(creature.species)}" title="Remove this image">&times;</button>` : ""}</span>`).join("")}</div>` : ""}
          </div>
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-1.5">
              <h2 class="font-display text-lg sm:text-xl font-bold text-amber-100">${escapeHtml(creature.species)}</h2>${primeExampleBadgeHtml(creature)}
              <span class="px-2 py-0.5 rounded text-xs font-bold bg-amber-500/20 text-amber-200 border border-amber-400/40">Tier ${creature.tier}</span>
              <span class="px-2 py-0.5 rounded text-[11px] font-semibold badge-${creature.rarity}">${creature.rarity}</span>
              ${dangerRankBadgeHtml(creature.danger_rank, "Rank ")}
              ${isCreatureSecret(creature) ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-purple-500/20 text-purple-300 border border-purple-400/40">SECRET</span>` : ""}
            </div>
            <div class="flex flex-wrap gap-1 mt-2">${(creature.tags || []).map(t => `<span class="px-2 py-0.5 rounded-full text-[11px] bg-[#192133] text-sky-200 border border-[#2d3b59]">${escapeHtml(t)}</span>`).join("")}</div>
            <div class="flex flex-wrap gap-1 mt-1.5">
              <span class="px-1.5 py-0.5 rounded text-[10px] bg-violet-500/15 text-violet-200 border border-violet-400/30" title="Composite power: 0.5&times;core stat sum + 0.3&times;(pools/10) + 3.5&times;mean defense">Power ${powerScore(creature)}</span>
              <span class="px-1.5 py-0.5 rounded text-[10px] bg-[#1c2539] text-sky-200 border border-[#2e3d5e]">${escapeHtml(defenseProfile(creature))}</span>
              ${creature.climate ? `<span class="px-1.5 py-0.5 rounded text-[10px] bg-emerald-500/10 text-emerald-200 border border-emerald-400/30" title="Livable temperature range">${escapeHtml(creature.climate.zone)} ${creature.climate.temp_min_c}..${creature.climate.temp_max_c}&deg;C</span>` : ""}
              ${(() => { const z = tierZ(creature); return z ? `<span class="px-1.5 py-0.5 rounded text-[10px] bg-[#1c2436] text-amber-200 border border-[#2d3852]" title="Z-scores vs same-tier peers">T${creature.tier} z: off ${z.off > 0 ? "+" : ""}${z.off}&sigma; · def ${z.def > 0 ? "+" : ""}${z.def}&sigma;</span>` : ""; })()}
            </div>
            <!-- Q16: Explicitly labeled Species Bio -->
            <div class="mt-2.5 species-bio">
              <div class="text-[10px] uppercase tracking-wider text-amber-300/80 font-semibold">Species Bio</div>
              <p class="text-xs sm:text-sm text-slate-300 mt-0.5 leading-relaxed ${!editDisabled ? "cursor-text hover:bg-[#1a2233]/60 rounded px-1 -mx-1" : ""}" style="${String(creature.flavor_bio || "").length > 220 ? "max-height:4.3em;overflow:hidden;" : ""}" ${!editDisabled ? `contenteditable="true" data-inline-bio="${escapeHtml(creature.species)}" title="Click to edit \u2014 saves on blur"` : ""}>${escapeHtml(creature.flavor_bio)}</p>
              ${String(creature.flavor_bio || "").length > 220 ? `<button type="button" data-bio-toggle class="mt-1 text-[10px] text-sky-300 hover:text-sky-200 underline" aria-expanded="false">Read more</button>` : ""}
              ${creature.wild_vs_raised_note ? `<div class="species-lore-note"><span class="species-lore-label">Lore note</span><span class="species-lore-text">${escapeHtml(creature.wild_vs_raised_note)}</span></div>` : ""}
            </div>
            <div class="mt-2.5">
              <div class="text-[10px] uppercase tracking-wider text-amber-300/80 font-semibold">Appearance · physical reference</div>
              <p class="text-xs sm:text-sm text-slate-300 mt-0.5 leading-relaxed">${escapeHtml(creature.appearance || "No physical Appearance description yet. Add one in Edit Entry.")}</p>
              <div class="mt-2 space-y-2">
                <div><div class="flex items-center justify-between gap-2"><div class="text-[10px] uppercase tracking-wider text-sky-300 font-semibold">Full Artwork Prompt</div><button id="btnCopyAppearancePrompt" class="px-2 py-0.5 rounded border border-[#2f3b56] bg-[#161c2c] text-slate-300 text-[10px]" title="Copy the full-body artwork prompt" ${(creature.appearance || creature.image_prompt) ? "" : "disabled"}>Copy</button></div><p class="text-[10px] text-slate-400 mt-0.5 leading-relaxed">${escapeHtml(creature.image_prompt ? (creature.image_prompt.length > 220 ? creature.image_prompt.slice(0,220) + "…" : creature.image_prompt) : "Not generated yet.")}</p></div>
                <div><div class="flex items-center justify-between gap-2"><div class="text-[10px] uppercase tracking-wider text-sky-300 font-semibold">Portrait Prompt</div><button id="btnCopyPortraitPrompt" class="px-2 py-0.5 rounded border border-[#2f3b56] text-slate-300 text-[10px]" ${creature.portrait_image_prompt ? "" : "disabled"}>Copy</button></div><p class="text-[10px] text-slate-400 mt-0.5 leading-relaxed">${escapeHtml(creature.portrait_image_prompt ? (creature.portrait_image_prompt.length > 220 ? creature.portrait_image_prompt.slice(0,220) + "…" : creature.portrait_image_prompt) : "Not generated yet.")}</p></div>
                <div><div class="flex items-center justify-between gap-2"><div class="text-[10px] uppercase tracking-wider text-sky-300 font-semibold">Detailed Artwork View Prompt</div><button id="btnCopyDetailedPrompt" class="px-2 py-0.5 rounded border border-[#2f3b56] text-slate-300 text-[10px]" ${creature.detailed_image_prompt ? "" : "disabled"}>Copy</button></div><p class="text-[10px] text-slate-400 mt-0.5 leading-relaxed">${escapeHtml(creature.detailed_image_prompt ? (creature.detailed_image_prompt.length > 220 ? creature.detailed_image_prompt.slice(0,220) + "…" : creature.detailed_image_prompt) : "Not generated yet.")}</p></div>
              </div>
            </div>
          </div>
        </div>
        <div class="flex items-center gap-1.5 flex-wrap justify-end">
          <button id="btnQuickCompare" class="px-2.5 py-1 rounded-lg text-xs border border-[#2f3b56] bg-[#161c2c] text-slate-200 hover:border-amber-400/50">Compare</button>
          <button id="btnFutureTree" class="px-2.5 py-1 rounded-lg text-xs border border-[#2f3b56] bg-[#161c2c] text-slate-200 hover:border-sky-400/50">Future Tree</button>
          <button id="btnWikiCurrent" class="px-2.5 py-1 rounded-lg text-xs border border-[#2f3b56] bg-[#161c2c] text-slate-200 hover:border-sky-400/50">Wiki</button>
          <button id="btnExportRadar" class="px-2.5 py-1 rounded-lg text-xs border border-[#2f3b56] bg-[#161c2c] text-slate-200 hover:border-emerald-400/50">Radar SVG</button>
          <button id="btnExportCard" class="px-2.5 py-1 rounded-lg text-xs border border-[#2f3b56] bg-[#161c2c] text-slate-200 hover:border-amber-400/50" title="Download a printable card for this species (SVG — opens in any browser or print dialog)">Card SVG</button>
          <button id="btnExportCardPng" class="px-2.5 py-1 rounded-lg text-xs border border-[#2f3b56] bg-[#161c2c] text-slate-200 hover:border-amber-400/50" title="Download the printable card as a PNG image">Card PNG</button>
          <button id="btnQuestLine" class="px-2.5 py-1 rounded-lg text-xs border border-[#2f3b56] bg-[#161c2c] text-slate-200 hover:border-amber-400/50">Quest</button>
          <button id="btnTrainingPlan" class="px-2.5 py-1 rounded-lg text-xs border border-[#2f3b56] bg-[#161c2c] text-slate-200 hover:border-amber-400/50">Plan</button>
          <button id="btnStatHistory" class="px-2.5 py-1 rounded-lg text-xs border border-[#2f3b56] bg-[#161c2c] text-slate-200 hover:border-violet-400/50">History</button>
          <button id="btnVersionSave" class="px-2.5 py-1 rounded-lg text-xs border border-[#2f3b56] bg-[#161c2c] text-slate-200 hover:border-emerald-400/50" title="Snapshot this species' stats (v1, v2, ...)">Save Version</button>
          <button id="btnVersionList" class="px-2.5 py-1 rounded-lg text-xs border border-[#2f3b56] bg-[#161c2c] text-slate-200 hover:border-sky-400/50" title="Browse saved versions and restore">Versions</button>
          ${!editDisabled ? `<button id="btnCloneCreature" class="px-2.5 py-1 rounded-lg text-xs border border-[#2f3b56] bg-[#161c2c] text-slate-200 hover:border-sky-400/50">Clone</button>
          <button id="btnPinCreature" class="px-2.5 py-1 rounded-lg text-xs border border-amber-400/30 ${state.pinned.includes(creature.species) ? "bg-amber-500/25 text-amber-200" : "bg-[#161c2c] text-slate-300 hover:border-amber-400/50"}">${state.pinned.includes(creature.species) ? "\u2605 Pinned" : "\u2606 Pin"}</button>
          <button id="btnTogglePrimeExample" class="prime-example-toggle" title="Curate this species as a Tinder shape reference. Unlimited Prime Examples are supported.">${isPrimeExample(creature) ? "✦ Unmark Prime" : "✦ Mark Prime"}</button>
          <button id="btnEditCreature" class="px-2.5 py-1 rounded-lg text-xs bg-amber-500/20 border border-amber-400/40 text-amber-200 hover:bg-amber-500/30">Edit Entry</button>` : ""}
        </div>
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
        <div class="bg-[#0d111a] border border-[#232c40] rounded-lg p-2"><div class="text-[10px] uppercase text-slate-400">Habitat</div><div class="text-slate-200 font-medium mt-0.5">${escapeHtml(creature.habitat)}</div></div>
        <div class="bg-[#0d111a] border border-[#232c40] rounded-lg p-2"><div class="text-[10px] uppercase text-slate-400">Diet</div><div class="text-slate-200 font-medium mt-0.5">${escapeHtml(creature.diet)}</div></div>
        <div class="bg-[#0d111a] border border-[#232c40] rounded-lg p-2"><div class="text-[10px] uppercase text-slate-400">Size / Height</div><div class="text-slate-200 font-medium mt-0.5">${escapeHtml(creature.size_height)}</div></div>
        <div class="bg-[#0d111a] border border-[#232c40] rounded-lg p-2 col-span-2 sm:col-span-1"><div class="text-[10px] uppercase text-slate-400">Behavior</div><div class="text-slate-200 font-medium mt-0.5">${escapeHtml(creature.behavior)}</div></div>
        <div class="bg-[#0d111a] border border-[#232c40] rounded-lg p-2 col-span-2"><div class="text-[10px] uppercase text-slate-400">Combat Style</div><div class="text-slate-200 font-medium mt-0.5">${escapeHtml(creature.combat_style)}</div></div>
        ${creature.climate ? `<div class="bg-[#0d111a] border border-[#232c40] rounded-lg p-2 col-span-2 sm:col-span-3"><div class="text-[10px] uppercase text-slate-400">Livable Climate</div><div class="text-slate-200 font-medium mt-0.5">${escapeHtml(creature.climate.zone)} — ${creature.climate.temp_min_c}&deg;C to ${creature.climate.temp_max_c}&deg;C</div></div>` : ""}
      </div>

      ${renderFamilyTreeHtml(creature)}

      ${renderRadarSvg(creature)}

      <div>
        <div class="flex items-center justify-between mb-2"><span class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Base Species Stats</span><span class="text-[11px] text-emerald-300">Green &rarr; Total with Species Skills</span></div>
        <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">${statsHtml}</div>
      </div>

      ${defDrawerHtml}
      ${speciesSkillsHtml}
      ${siblingsHtml}
      ${renderRequirementsDrawerHtml(creature, incoming, pathIdx, activePath, editDisabled)}
    </div>`;
}

function renderFamilyTreeHtml(c) {
  const inc = getIncomingPaths(c.species), out = getOutgoingPaths(c.species);
  return `<div class="bg-[#0d111a] border border-[#242e44] rounded-xl p-3"><div class="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">Family Tree</div><div class="grid grid-cols-3 gap-2 items-center text-center text-xs"><div class="space-y-1"><div class="text-[10px] text-slate-500">Evolved From</div>${inc.length===0?`<div class="text-slate-500 italic">Root Species</div>`:inc.map(p=>{const sc=getCreature(p.source_species);return `<button class="btn-jump-species w-full px-2 py-1 rounded bg-[#161e2f] border border-[#2d3a55] hover:border-amber-400/60 text-slate-200 truncate" data-species="${escapeHtml(p.source_species)}">${shouldHideSecret(sc)?"???":escapeHtml(p.source_species)}</button>`;}).join("")}</div><div class="px-2 py-2 rounded-lg bg-amber-500/15 border border-amber-400/40 font-semibold text-amber-200 truncate">${shouldHideSecret(c)?"???":escapeHtml(c.species)}<div class="text-[10px] text-amber-300/80">Tier ${c.tier}</div></div><div class="space-y-1"><div class="text-[10px] text-slate-500">Can Become</div>${out.length===0?`<div class="text-slate-500 italic">Apex Form</div>`:out.map(p=>{const tc=getCreature(p.target_species);return `<button class="btn-jump-species w-full px-2 py-1 rounded bg-[#161e2f] border border-[#2d3a55] hover:border-amber-400/60 text-slate-200 truncate" data-species="${escapeHtml(p.target_species)}">${shouldHideSecret(tc)?"???":escapeHtml(p.target_species)}</button>`;}).join("")}</div></div></div>`;
}

function renderRequirementsDrawerHtml(creature, incoming, pathIdx, activePath, editDisabled) {
  const isOpen = state.reqDrawerOpen;
  if (incoming.length === 0) {
    return `<div class="border border-[#273046] rounded-xl bg-[#0d111a] overflow-hidden"><button id="btnToggleReqDrawer" class="w-full flex items-center justify-between px-3.5 py-2.5 text-left hover:bg-[#141a29] transition"><span class="text-xs font-semibold text-amber-200">Evolution Requirements (Root Species — No Incoming Paths)</span><span class="text-xs text-slate-400">${isOpen?"Hide ▲":"Show ▼"}</span></button>${isOpen?`<div class="px-3.5 pb-3.5 text-xs text-slate-400 border-t border-[#1e2638] pt-2.5">Root Tier ${creature.tier} creature (Species Bio only).</div>`:""}</div>`;
  }
  const tabsHtml = incoming.map((p, i) => `<button class="btn-path-tab px-2.5 py-1 rounded-md text-xs font-medium transition ${i===pathIdx?"bg-amber-500/20 text-amber-200 border border-amber-400/40":"bg-[#151c2c] text-slate-400 border border-[#28324a] hover:text-slate-200"}" data-path-idx="${i}">Path ${i+1}: From ${escapeHtml(p.source_species)}</button>`).join("");
  const req = activePath.requirements || {}, combatEntries = Object.entries(req.combat_stats || {}), defEntries = Object.entries(req.defense_stats || {}), careEntries = Object.entries(req.care_stats || {}), battles = req.battles || {}, itemTrig = req.item_trigger;
  return `
    <div class="border border-[#2b364f] rounded-xl bg-[#0d111a] overflow-hidden">
      <button id="btnToggleReqDrawer" class="w-full flex items-center justify-between px-3.5 py-2.5 text-left bg-[#121827] hover:bg-[#171f33] transition">
        <div class="flex items-center gap-2"><span class="text-xs font-semibold text-amber-200">Evolution Requirements (${incoming.length} ${incoming.length===1?"Path":"Paths"})</span><span class="px-1.5 py-0.5 rounded text-[10px] bg-sky-500/15 text-sky-300 border border-sky-400/30">Quota: ${activePath.required_quota}</span></div>
        <span class="text-xs text-slate-400">${isOpen?"Collapse ▲":"Expand ▼"}</span>
      </button>
      ${isOpen ? `
      <div class="p-3.5 space-y-3 border-t border-[#222c42] text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2"><div class="flex flex-wrap gap-1.5">${tabsHtml}</div>${!editDisabled?`<div class="flex gap-1.5"><button id="btnInsertOnPath" class="px-2 py-1 rounded bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 text-[11px]">Insert Between</button><button id="btnEditPath" class="px-2 py-1 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[11px]">Edit Path</button></div>`:""}</div>
        <div class="flex flex-wrap gap-1.5">
          <span class="px-2 py-0.5 rounded bg-[#182135] border border-[#2d3b59] text-amber-200">Quota: Meet <b>${activePath.required_quota}</b></span>
          <span class="px-2 py-0.5 rounded bg-[#182135] border border-[#2d3b59] text-sky-200">Priority: <b>${activePath.priority}</b></span>
          <span class="px-2 py-0.5 rounded bg-[#182135] border border-[#2d3b59] text-slate-200">Level &ge; <b>${req.level??1}</b></span>
          <span class="px-2 py-0.5 rounded bg-[#182135] border border-[#2d3b59] text-slate-200">Age &ge; <b>${req.age_days??0}d</b></span>
          <span class="px-2 py-0.5 rounded bg-[#182135] border border-[#2d3b59] text-slate-200">Time: <b>${escapeHtml(req.time_of_day||"any")}</b></span>
          ${activePath.dojo_locked?`<span class="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-400/40 text-rose-200">Dojo Locked</span>`:""}
          <span class="px-2 py-0.5 rounded bg-[#182135] border border-[#2d3b59] text-amber-200" title="Quota difficulty (1-5)">${difficultyStars(quotaDifficulty(activePath))}</span>
          ${activePath.variant_flags?.blessing_required ? `<span class="px-2 py-0.5 rounded bg-violet-500/20 border border-violet-400/40 text-violet-200">Blessing: ${escapeHtml(activePath.variant_flags?.blessing_patron || "none")}</span>` : ""}
        </div>
        ${activePath.stat_bonuses && Object.keys(activePath.stat_bonuses).length ? `<div class="bg-[#121725] border border-[#252f47] rounded-lg p-2 text-[11px]"><span class="text-slate-400">Path Grants (Evolution Delta):</span><div class="flex flex-wrap gap-1 mt-1">${Object.entries(activePath.stat_bonuses).map(([k, v]) => `<span class="px-1.5 py-0.5 rounded ${Number(v) >= 0 ? "bg-emerald-500/15 text-emerald-200 border border-emerald-500/30" : "bg-rose-500/15 text-rose-200 border border-rose-500/30"}">${Number(v) >= 0 ? "+" : ""}${v} ${escapeHtml(k)}</span>`).join("")}</div></div>` : ""}
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div class="bg-[#121725] border border-[#252f47] rounded-lg p-2"><div class="text-[10px] uppercase font-bold text-amber-300 mb-1">Combat Stats</div>${combatEntries.map(([k,v])=>`<div class="flex justify-between py-0.5"><span>${escapeHtml(k)}</span><span class="font-mono text-amber-200">${escapeHtml(v)}</span></div>`).join("")||`<div class="text-slate-500">None</div>`}</div>
          <div class="bg-[#121725] border border-[#252f47] rounded-lg p-2"><div class="text-[10px] uppercase font-bold text-emerald-300 mb-1">Defense Reqs</div>${defEntries.map(([k,v])=>`<div class="flex justify-between py-0.5"><span>${escapeHtml(k)}</span><span class="font-mono text-emerald-200">${escapeHtml(v)}</span></div>`).join("")||`<div class="text-slate-500">None</div>`}</div>
          <div class="bg-[#121725] border border-[#252f47] rounded-lg p-2"><div class="text-[10px] uppercase font-bold text-sky-300 mb-1">Care Stats</div>${careEntries.map(([k,v])=>`<div class="flex justify-between py-0.5"><span>${escapeHtml(k)}</span><span class="font-mono text-sky-200">${escapeHtml(v)}</span></div>`).join("")||`<div class="text-slate-500">None</div>`}</div>
        </div>
        <div class="grid grid-cols-2 gap-2 text-[11px]">
          <div class="bg-[#121725] border border-[#252f47] rounded-lg p-2"><span class="text-slate-400">Battles:</span> ${battles.battles_won??0}W / ${battles.battles_total??0}T (${Math.round((battles.win_rate??0)*100)}% WR)</div>
          <div class="bg-[#121725] border border-[#252f47] rounded-lg p-2"><span class="text-slate-400">Item Trigger:</span> ${itemTrig?`${escapeHtml(itemTrig.item)} (${escapeHtml(itemTrig.mode)})`:"None"}</div>
        </div>
        <div class="bg-[#121725] border border-[#252f47] rounded-lg p-2 text-[11px]"><span class="text-slate-400">Skills Required (click to open):</span> ${(req.skills||[]).length ? `<div class="flex flex-wrap gap-1 mt-1">${(req.skills||[]).map(s => { const m = findSkillByNameOrId(s); return m ? `<button class="btn-jump-skill px-2 py-0.5 rounded bg-[#182135] border border-[#2d3b59] text-amber-200" data-skill-id="${escapeHtml(m.skill_id)}">${escapeHtml(m.name)}</button>` : `<span class="px-2 py-0.5 rounded bg-rose-500/10 border border-rose-500/40 text-rose-200">${escapeHtml(s)} (undefined)</span>`; }).join("")}</div>` : `<span class="text-slate-500">None</span>`}</div>
        ${(req.special_conditions||[]).length ? `<div class="bg-[#121725] border border-[#252f47] rounded-lg p-2 text-[11px]"><span class="text-slate-400">Special Conditions:</span><div class="mt-1 space-y-0.5">${(req.special_conditions||[]).map(sc => `<div><span class="text-emerald-300 mr-1">\u2713</span><b class="text-slate-200">${escapeHtml(sc)}</b><span class="text-slate-500"> \u2014 ${escapeHtml((state.trainingDefs.special_conditions||{})[sc]||"custom condition")}</span></div>`).join("")}</div></div>` : ""}
        <div class="bg-[#121725] border border-[#252f47] rounded-lg p-2 text-[11px]"><span class="text-slate-400">Quota Checklist:</span> meet <b class="text-amber-200">${activePath.required_quota}</b> of <b>${countPathConditions(activePath)}</b> listed conditions. Use the <b>Simulator</b> to check a live specimen against every path.</div>
        <!-- Q16-Q17: Separate Evolution Origin Bio -->
        <div class="bg-[#121725] border border-amber-400/25 rounded-lg p-2.5">
          <div class="text-[10px] uppercase tracking-wider text-amber-300 font-semibold mb-1">How ${escapeHtml(activePath.source_species)} Becomes ${escapeHtml(activePath.target_species)}</div>
          <div class="text-slate-300 italic leading-relaxed">"${linkifySpecies(activePath.evolution_lore||"")}"</div>
        </div>
      </div>` : ""}
    </div>`;
}

function bindEntryButtons(container, creature, incoming, activePath) {
  container.querySelectorAll(".btn-jump-species").forEach(b => b.addEventListener("click", (e) => { e.__jumpHandled = true; selectSpecies(b.dataset.species); }));
  container.querySelectorAll(".btn-jump-skill").forEach(b => b.addEventListener("click", () => jumpToSkill(b.dataset.skillId)));
  container.querySelectorAll(".btn-path-tab").forEach(b => b.addEventListener("click", () => { state.selectedPathIndex = Number(b.dataset.pathIdx); renderAll(); }));
  const td = container.querySelector("#btnToggleDefDrawer"); if (td) td.addEventListener("click", () => { state.defDrawerOpen = !state.defDrawerOpen; renderAll(); });
  const tr = container.querySelector("#btnToggleReqDrawer"); if (tr) tr.addEventListener("click", () => { state.reqDrawerOpen = !state.reqDrawerOpen; renderAll(); });
  const bc = container.querySelector("#btnQuickCompare"); if (bc) bc.addEventListener("click", () => openCompareModal(creature.species));
  const ft = container.querySelector("#btnFutureTree"); if (ft) ft.addEventListener("click", () => openFutureTreeModal(creature.species));
  const wk = container.querySelector("#btnWikiCurrent"); if (wk) wk.addEventListener("click", () => openWikiModal(creature.species));
  const qr = container.querySelector("#btnExportRadar"); if (qr) qr.addEventListener("click", () => {
    const svg = container.querySelector("svg");
    if (!svg) { showToast("No radar chart found.", "warn"); return; }
    const clone = svg.cloneNode(true);
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    downloadText(`radar_${creature.species.replace(/\s+/g, "_")}.svg`, `<?xml version="1.0" encoding="UTF-8"?>\n` + clone.outerHTML);
    showToast("Radar SVG downloaded.", "success");
  });
  const ecard = container.querySelector("#btnExportCard"); if (ecard) ecard.addEventListener("click", () => {
    downloadText(`card_${creature.species.replace(/\s+/g, "_")}.svg`, printableCardSvg(creature));
    showToast("Printable card SVG downloaded.", "success");
  });
  const ecp = container.querySelector("#btnExportCardPng"); if (ecp) ecp.addEventListener("click", () => downloadCardPng(creature));
  const ql = container.querySelector("#btnQuestLine"); if (ql) ql.addEventListener("click", () => exportQuestLine(creature.species));
  const tp = container.querySelector("#btnTrainingPlan"); if (tp) tp.addEventListener("click", () => openTrainingPlanModal(creature.species));
  const sh = container.querySelector("#btnStatHistory"); if (sh) sh.addEventListener("click", () => openHistoryModal(creature.species));
  const vs = container.querySelector("#btnVersionSave"); if (vs) vs.addEventListener("click", () => saveCreatureVersion(creature));
  const vl = container.querySelector("#btnVersionList"); if (vl) vl.addEventListener("click", () => openVersionsModal(creature.species));
  const ec = container.querySelector("#btnEditCreature"); if (ec) ec.addEventListener("click", () => openEditCreatureModal(creature));
  const cl = container.querySelector("#btnCloneCreature"); if (cl) cl.addEventListener("click", () => cloneCreature(creature));
  const es = container.querySelector("#btnEditSpSkills"); if (es) es.addEventListener("click", () => openSpeciesSkillsModal(creature.species));
  const pin = container.querySelector("#btnPinCreature"); if (pin) pin.addEventListener("click", () => { const i = state.pinned.indexOf(creature.species); if (i >= 0) state.pinned.splice(i, 1); else state.pinned.push(creature.species); saveStateLocal(); renderAll(); });
  const copyAppearance = container.querySelector("#btnCopyAppearancePrompt"); if (copyAppearance) copyAppearance.addEventListener("click", () => copyToClipboard(appearanceImagePrompt(creature), "full artwork prompt"));
  const copyPortraitPrompt = container.querySelector("#btnCopyPortraitPrompt"); if (copyPortraitPrompt) copyPortraitPrompt.addEventListener("click", () => copyToClipboard(creature.portrait_image_prompt || "", "portrait prompt"));
  const copyDetailedPrompt = container.querySelector("#btnCopyDetailedPrompt"); if (copyDetailedPrompt) copyDetailedPrompt.addEventListener("click", () => copyToClipboard(creature.detailed_image_prompt || "", "detailed artwork prompt"));
  container.querySelectorAll("[data-bio-toggle]").forEach(button => button.addEventListener("click", () => {
    const bio = button.previousElementSibling; if (!bio) return;
    const expanded = button.getAttribute("aria-expanded") === "true";
    bio.style.maxHeight = expanded ? "4.3em" : "none";
    bio.style.overflow = expanded ? "hidden" : "visible";
    button.setAttribute("aria-expanded", expanded ? "false" : "true");
    button.textContent = expanded ? "Read more" : "Show less";
  }));
  const prime = container.querySelector("#btnTogglePrimeExample"); if (prime) prime.addEventListener("click", () => {
    const current = getCreature(creature.species); if (!current) return;
    pushUndoSnapshot(current.prime_example ? "Unmark Prime Example" : "Mark Prime Example");
    current.prime_example = !current.prime_example;
    saveStateLocal(); renderAll();
    showToast(current.prime_example ? current.species + " marked as a Prime Example." : current.species + " removed from Prime Examples.", "success");
  });
  container.querySelectorAll(".gallery-thumb").forEach(t => t.addEventListener("click", () => {
    const c = getCreature(t.dataset.gallerySpecies); if (!c) return;
    const idx = Number(t.dataset.galleryIdx), imgs = c.images || [];
    if (idx > 0) { pushUndoSnapshot("Reorder Image"); reorderCreatureImage(c, idx, 0); saveStateLocal(); renderAll(); showToast("Set main portrait.", "success"); }
  }));
  container.querySelectorAll(".gallery-remove").forEach(b => b.addEventListener("click", (e) => {
    e.stopPropagation();
    const c = getCreature(b.dataset.gallerySpecies); if (!c) return;
    const idx = Number(b.dataset.galleryRemove);
    pushUndoSnapshot("Remove Image");
    removeCreatureImage(c, idx);
    saveStateLocal(); renderAll(); showToast("Image removed.", "success");
  }));
  bindInlineBio(container);
  const ep = container.querySelector("#btnEditPath"); if (ep && activePath) ep.addEventListener("click", () => openEditPathModal(activePath));
  const ip = container.querySelector("#btnInsertOnPath"); if (ip && activePath) ip.addEventListener("click", () => openInsertBetweenModal(activePath));
  const up = container.querySelector("#btnUploadPortrait"); if (up) up.addEventListener("click", () => { const i = loader.$("portraitUploadInput"); i.dataset.targetSpecies = creature.species; i.click(); });
}

function renderCodex() {
  const facet = state.codexFacet || "all";
  const facetsEl = loader.$("codexFacets");
  if (facetsEl) {
    const base = getFilteredCreatures();
    const counts = { all: base.length, Common: 0, Rare: 0, Mythic: 0, Fallen: 0, secret: 0 };
    base.forEach(c => { if (counts[c.rarity] != null) counts[c.rarity]++; if (isCreatureSecret(c)) counts.secret++; });
    facetsEl.innerHTML = [["all", "All"], ["Common", "Common"], ["Rare", "Rare"], ["Mythic", "Mythic"], ["Fallen", "Fallen"], ["secret", "Secret"]].map(([k, label]) => `<button class="codex-facet px-2 py-0.5 rounded-full text-[11px] border transition ${facet === k ? "bg-amber-500/20 border-amber-400/50 text-amber-200" : "bg-[#121725] border-[#222c42] text-slate-300 hover:border-[#39496b]"} data-facet="${k}">${label} (${counts[k]})</button>`).join("");
    facetsEl.querySelectorAll(".codex-facet").forEach(b => b.addEventListener("click", () => { state.codexFacet = b.dataset.facet; renderCodex(); }));
  }
  const filtered = (facet === "all" ? getFilteredCreatures() : getFilteredCreatures().filter(c => facet === "secret" ? isCreatureSecret(c) : c.rarity === facet));
  loader.$("codexCountBadge").textContent = `${filtered.length} entries`;
  const listEl = loader.$("codexIndexList");
  listEl.innerHTML = filtered.length === 0 ? emptyStateHtml("No creatures match your filters.", "Try clearing the search box or the tier / rarity / lineage filters.") : capSlice(filtered, state, "showAllCodex").map(c => `<button class="codex-idx-btn w-full flex items-center gap-2.5 p-2 rounded-lg text-left border transition ${c.species===state.selectedSpecies?"bg-amber-500/15 border-amber-400/50":"bg-[#121725] border-[#222c42] hover:border-[#39496b]"}" data-species="${escapeHtml(c.species)}">${renderPortraitHtml(c,"w-9 h-9")}<div class="min-w-0 flex-1"><div class="text-xs font-semibold text-slate-100 truncate">${shouldHideSecret(c)?"???":escapeHtml(displayName(c))} ${!shouldHideSecret(c) ? primeExampleBadgeHtml(c) : ""}</div><div class="text-[10px] text-slate-400">Tier ${c.tier} · ${shouldHideSecret(c)?"Secret":escapeHtml(c.rarity)} · <span class="text-violet-300">P${shouldHideSecret(c)?"?":powerScore(c)}</span>${c.starred?' <span class="text-amber-300">★</span>':""}</div></div></button>`).join("");
  if (filtered.length) listEl.insertAdjacentHTML("beforeend", capButtonHtml("showAllCodex", filtered.length));
  const pane = loader.$("codexDetailPane"), cur = getCreature(state.selectedSpecies) || filtered[0];
  pane.innerHTML = buildBestiaryEntryHtml(cur, true);
  if (cur) { const inc = getIncomingPaths(cur.species); bindEntryButtons(pane, cur, inc, inc[Math.min(state.selectedPathIndex, Math.max(0, inc.length-1))]||null); }
}

// =========================================================================
// SKILLS PAGE (Active = Action Only; Passive = Stat/Def Buffs; Active+Passive = Both)
// =========================================================================

function skillMapRefValue(ref) {
  if (typeof ref === "string") return ref.trim();
  if (ref && typeof ref === "object") return String(ref.skill_id || ref.name || ref.skill || "").trim();
  return "";
}
function skillMapBuildGraph() {
  const skills = state.skills || [], nodes = new Map(), edges = [], byId = new Map(), byName = new Map(), ghostIds = new Map();
  skills.forEach(s => { byId.set(s.skill_id, s); byName.set(String(s.name || "").toLowerCase(), s); nodes.set(s.skill_id, Object.assign({ ghost: false }, s)); });
  function resolve(ref) {
    const raw = skillMapRefValue(ref);
    if (!raw) return null;
    if (byId.has(raw)) return raw;
    const found = byName.get(raw.toLowerCase());
    if (found) return found.skill_id;
    const key = raw.toLowerCase();
    if (ghostIds.has(key)) return ghostIds.get(key);
    const id = "ghost:" + key.replace(/[^a-z0-9]+/g, "_");
    ghostIds.set(key, id);
    nodes.set(id, { skill_id: id, name: raw, ghost: true, activation: "Missing", danger_rank: "", tags: [] });
    return id;
  }
  function addEdge(from, to, kind, label) {
    if (!from || !to || from === to) return;
    const key = from + ">" + to + ":" + kind;
    if (edges.some(e => e.key === key)) return;
    edges.push({ key: key, from: from, to: to, kind: kind, label: label || "" });
  }
  skills.forEach(s => {
    const refs = [];
    (s.prerequisites || []).forEach(x => refs.push(x));
    (s.requires || []).forEach(x => refs.push(x));
    const prereqs = Array.from(new Set(refs.map(resolve).filter(Boolean)));
    prereqs.forEach(id => addEdge(id, s.skill_id, "prerequisite", "requires"));
    const milestone = s.milestone_evolution;
    if (milestone && milestone.evolves_to) {
      const target = resolve(milestone.evolves_to);
      addEdge(s.skill_id, target, "milestone", "Lv." + (milestone.at_level || "?"));
    }
  });
  return { nodes: Array.from(nodes.values()), edges: edges };
}
function skillMapEnsureLayout(graph) {
  const nodes = graph.nodes, byId = new Map(nodes.map(n => [n.skill_id, n]));
  const parents = new Map();
  graph.edges.filter(e => e.kind === "prerequisite").forEach(e => {
    if (!parents.has(e.to)) parents.set(e.to, []);
    parents.get(e.to).push(e.from);
  });
  const depthMemo = new Map();
  function depthOf(id, stack) {
    if (depthMemo.has(id)) return depthMemo.get(id);
    if (stack.has(id)) return 0;
    const next = new Set(stack); next.add(id);
    const ps = parents.get(id) || [];
    const d = ps.length ? Math.min(8, 1 + Math.max.apply(null, ps.map(p => depthOf(p, next)))) : 0;
    depthMemo.set(id, d); return d;
  }
  nodes.forEach(n => depthOf(n.skill_id, new Set()));
  const columns = new Map();
  nodes.slice().sort((a, b) => depthMemo.get(a.skill_id) - depthMemo.get(b.skill_id) || String(a.name).localeCompare(String(b.name))).forEach(n => {
    const d = depthMemo.get(n.skill_id) || 0;
    if (!columns.has(d)) columns.set(d, []);
    columns.get(d).push(n);
  });
  columns.forEach((list, d) => list.forEach((n, index) => {
    if (!state.skillMapPositions[n.skill_id]) state.skillMapPositions[n.skill_id] = { x: 110 + d * 280, y: 100 + index * 132 };
  }));
  return { parents: parents, depth: depthMemo, nodes: byId };
}
function skillMapRelaxPositions(graph) {
  const nodes = graph.nodes.filter(n => !n.ghost);
  for (let iter = 0; iter < 18; iter++) {
    for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
      const a = state.skillMapPositions[nodes[i].skill_id], b = state.skillMapPositions[nodes[j].skill_id];
      if (!a || !b || Math.abs(a.x - b.x) > 90) continue;
      const dy = b.y - a.y, gap = 112;
      if (Math.abs(dy) < gap) { const push = (gap - Math.abs(dy)) * 0.28 * (dy >= 0 ? 1 : -1); a.y -= push; b.y += push; }
    }
  }
  Object.values(state.skillMapPositions).forEach(p => { p.x = Math.max(70, Math.round(p.x)); p.y = Math.max(60, Math.round(p.y)); });
}
function skillMapFilteredGraph(graph) {
  const visible = graph.nodes.filter(n => {
    if (n.ghost) return false;
    if (state.filterRank !== "all" && window.ASCEND_RULES.normalizeDangerRank(n.danger_rank).rank !== state.filterRank) return false;
    if (state.skillMapFilterRank !== "all" && window.ASCEND_RULES.normalizeDangerRank(n.danger_rank).rank !== state.skillMapFilterRank) return false;
    if (state.skillMapFilterTag !== "all" && !(n.tags || []).includes(state.skillMapFilterTag)) return false;
    if (state.skillMapFilterAct !== "all" && n.activation !== state.skillMapFilterAct) return false;
    return true;
  });
  const visibleIds = new Set(visible.map(n => n.skill_id)), nodeById = new Map(graph.nodes.map(n => [n.skill_id, n]));
  const edges = graph.edges.filter(e => {
    if (e.kind === "prerequisite") return visibleIds.has(e.to) && (visibleIds.has(e.from) || (nodeById.get(e.from) || {}).ghost);
    return visibleIds.has(e.from) && (visibleIds.has(e.to) || (nodeById.get(e.to) || {}).ghost);
  });
  const nodes = new Map(visible.map(n => [n.skill_id, n]));
  edges.forEach(e => [e.from, e.to].forEach(id => { if (!nodes.has(id) && nodeById.has(id) && nodeById.get(id).ghost) nodes.set(id, nodeById.get(id)); }));
  return { nodes: Array.from(nodes.values()), edges: edges };
}
function skillMapChain(graph, selectedId) {
  const up = new Map(), down = new Map();
  graph.edges.forEach(e => {
    if (!up.has(e.to)) up.set(e.to, []);
    if (!down.has(e.from)) down.set(e.from, []);
    up.get(e.to).push(e.from); down.get(e.from).push(e.to);
  });
  const seen = new Set([selectedId]);
  function walk(map) {
    const queue = [selectedId];
    while (queue.length) (map.get(queue.shift()) || []).forEach(id => { if (!seen.has(id)) { seen.add(id); queue.push(id); } });
  }
  walk(up); walk(down); return seen;
}
function skillMapChip(type, value, label, active) {
  return '<button type="button" data-skill-map-filter="' + type + '" data-value="' + escapeHtml(value) + '" class="px-2 py-1 rounded-full border text-[10px] transition ' +
    (active ? 'bg-amber-500/20 border-amber-400/50 text-amber-100' : 'bg-[#151d2d] border-[#2c3852] text-slate-400 hover:text-slate-100') + '">' + escapeHtml(label) + '</button>';
}
function renderSkillMapFilters() {
  const tags = Array.from(new Set((state.skills || []).flatMap(s => s.tags || []))).sort();
  const ranks = window.ASCEND_RULES.DANGER_RANKS;
  const acts = ["Active", "Passive", "Active + Passive"];
  const html = [
    '<div class="flex items-center gap-1 flex-wrap"><b class="text-slate-500 mr-1">Tag</b>' + [skillMapChip("tag", "all", "All", state.skillMapFilterTag === "all")].concat(tags.map(t => skillMapChip("tag", t, t, state.skillMapFilterTag === t))).join("") + '</div>',
    '<div class="flex items-center gap-1 flex-wrap"><b class="text-slate-500 mr-1">Type</b>' + [skillMapChip("act", "all", "All", state.skillMapFilterAct === "all")].concat(acts.map(t => skillMapChip("act", t, t, state.skillMapFilterAct === t))).join("") + '</div>',
    '<div class="flex items-center gap-1 flex-wrap"><b class="text-slate-500 mr-1">Rank</b>' + [skillMapChip("rank", "all", "All", state.skillMapFilterRank === "all")].concat(ranks.map(t => skillMapChip("rank", t, t, state.skillMapFilterRank === t))).join("") + '</div>'
  ].join("");
  loader.$("skillMapFilters").innerHTML = html;
}
function skillMapApplyCamera() {
  const world = loader.$("skillMapWorld");
  if (!world) return;
  const cam = state.skillMapCamera;
  world.setAttribute("transform", "translate(" + cam.x + " " + cam.y + ") scale(" + cam.zoom + ")");
  loader.$("skillMapZoomLabel").textContent = Math.round(cam.zoom * 100) + "%";
}
function skillMapFit() {
  const graph = skillMapFilteredGraph(skillMapBuildGraph());
  const pts = graph.nodes.map(n => state.skillMapPositions[n.skill_id]).filter(Boolean);
  if (!pts.length) return;
  const minX = Math.min.apply(null, pts.map(p => p.x)), maxX = Math.max.apply(null, pts.map(p => p.x + 196));
  const minY = Math.min.apply(null, pts.map(p => p.y)), maxY = Math.max.apply(null, pts.map(p => p.y + 76));
  const host = loader.$("skillMapViewport"), w = host.clientWidth || 1000, h = host.clientHeight || 650;
  const zoom = Math.max(0.28, Math.min(1.25, Math.min((w - 100) / (maxX - minX + 80), (h - 120) / (maxY - minY + 80))));
  state.skillMapCamera.zoom = zoom;
  state.skillMapCamera.x = (w - (minX + maxX) * zoom) / 2;
  state.skillMapCamera.y = (h - (minY + maxY) * zoom) / 2;
  skillMapApplyCamera();
}
function skillMapZoomBy(factor) {
  const cam = state.skillMapCamera, old = cam.zoom, next = Math.max(0.25, Math.min(2.2, old * factor));
  const host = loader.$("skillMapViewport"), x = (host.clientWidth || 1000) / 2, y = (host.clientHeight || 650) / 2;
  cam.x = x - (x - cam.x) * (next / old); cam.y = y - (y - cam.y) * (next / old); cam.zoom = next;
  skillMapApplyCamera();
}
let skillMapPointer = null;
const skillMapSaveCamera = debounce(() => saveStateLocal(), 350);
function bindSkillMapInteractions() {
  const host = loader.$("skillMapViewport");
  if (host.dataset.skillMapBound) return;
  host.dataset.skillMapBound = "1";
  host.addEventListener("pointerdown", e => {
    const node = e.target.closest && e.target.closest(".skill-map-node");
    if (node && e.button === 0) {
      const id = node.getAttribute("data-skill-id"), pos = state.skillMapPositions[id] || { x: 100, y: 100 };
      skillMapPointer = { kind: "node", id: id, sx: e.clientX, sy: e.clientY, ox: pos.x, oy: pos.y, moved: false };
      e.preventDefault(); e.stopPropagation(); return;
    }
    if (e.target.closest && e.target.closest("button")) return;
    skillMapPointer = { kind: "pan", sx: e.clientX, sy: e.clientY, ox: state.skillMapCamera.x, oy: state.skillMapCamera.y, moved: false };
    host.classList.add("cursor-grabbing");
  });
  window.addEventListener("pointermove", e => {
    if (!skillMapPointer) return;
    const dx = e.clientX - skillMapPointer.sx, dy = e.clientY - skillMapPointer.sy;
    if (Math.abs(dx) + Math.abs(dy) > 3) skillMapPointer.moved = true;
    if (skillMapPointer.kind === "node") {
      const p = state.skillMapPositions[skillMapPointer.id];
      if (!p) return;
      p.x = Math.max(40, Math.round(skillMapPointer.ox + dx / state.skillMapCamera.zoom));
      p.y = Math.max(40, Math.round(skillMapPointer.oy + dy / state.skillMapCamera.zoom));
      renderSkillMap();
    } else {
      state.skillMapCamera.x = skillMapPointer.ox + dx;
      state.skillMapCamera.y = skillMapPointer.oy + dy;
      skillMapApplyCamera();
    }
  });
  window.addEventListener("pointerup", () => {
    if (!skillMapPointer) return;
    const drag = skillMapPointer; skillMapPointer = null;
    host.classList.remove("cursor-grabbing");
    if (drag.kind === "node" && !drag.moved) skillMapSelect(drag.id);
    else if (drag.moved) { saveStateLocal(); }
  });
  host.addEventListener("wheel", e => {
    e.preventDefault();
    skillMapZoomBy(e.deltaY < 0 ? 1.08 : 1 / 1.08); skillMapSaveCamera();
  }, { passive: false });
  loader.$("skillMapFilters").addEventListener("click", e => {
    const b = e.target.closest("[data-skill-map-filter]");
    if (!b) return;
    const type = b.getAttribute("data-skill-map-filter"), value = b.getAttribute("data-value");
    if (type === "tag") state.skillMapFilterTag = value;
    if (type === "act") state.skillMapFilterAct = value;
    if (type === "rank") state.skillMapFilterRank = value;
    renderSkillMap(); renderSkillMapInspector(); saveStateLocal();
  });
  loader.$("btnSkillMapZoomIn").addEventListener("click", () => { skillMapZoomBy(1.12); skillMapSaveCamera(); });
  loader.$("btnSkillMapZoomOut").addEventListener("click", () => { skillMapZoomBy(1 / 1.12); skillMapSaveCamera(); });
  loader.$("btnSkillMapFit").addEventListener("click", () => { skillMapFit(); saveStateLocal(); });
  loader.$("btnSkillMapRelax").addEventListener("click", () => { const g = skillMapBuildGraph(); skillMapRelaxPositions(g); renderSkillMap(); skillMapFit(); saveStateLocal(); });
  loader.$("btnSkillMapReset").addEventListener("click", () => { state.skillMapPositions = {}; const g = skillMapBuildGraph(); skillMapEnsureLayout(g); renderSkillMap(); skillMapFit(); saveStateLocal(); });
  loader.$("btnSkillMapExport").addEventListener("click", exportSkillMapSvg);
}
function skillMapSelect(id) {
  state.skillMapSelectedId = id;
  renderSkillMap(); renderSkillMapInspector(); saveStateLocal();
}
function renderSkillMap() {
  const graph = skillMapBuildGraph();
  skillMapEnsureLayout(graph);
  renderSkillMapFilters();
  bindSkillMapInteractions();
  const filtered = skillMapFilteredGraph(graph), visibleIds = new Set(filtered.nodes.map(n => n.skill_id));
  const chain = skillMapChain(filtered, state.skillMapSelectedId);
  const positions = state.skillMapPositions;
  const incoming = new Map();
  filtered.edges.filter(e => e.kind === "prerequisite").forEach(e => { if (!incoming.has(e.to)) incoming.set(e.to, []); incoming.get(e.to).push(e); });
  const joins = new Map();
  incoming.forEach((list, target) => {
    if (list.length < 2) return;
    const targetPos = positions[target], ys = list.map(e => (positions[e.from] || targetPos).y + 36);
    joins.set(target, { x: targetPos.x - 112, y: ys.reduce((s, v) => s + v, 0) / ys.length - 12, id: "join:" + target });
  });
  let edgesHtml = "", joinsHtml = "";
  filtered.edges.forEach(e => {
    const a = positions[e.from], b = positions[e.to];
    if (!a || !b) return;
    const join = e.kind === "prerequisite" ? joins.get(e.to) : null;
    const end = join || b, x1 = a.x + 190, y1 = a.y + 36, x2 = end.x, y2 = end.y + 12;
    const mid = Math.max(35, (x2 - x1) * 0.45);
    const active = chain.has(e.from) && chain.has(e.to);
    const stroke = e.kind === "milestone" ? "#fbbf24" : "#60a5fa";
    edgesHtml += '<path class="skill-map-edge ' + (active ? "is-active" : "is-dim") + (e.kind === "milestone" ? " is-milestone" : "") + '" d="M ' + x1 + " " + y1 + " C " + (x1 + mid) + " " + y1 + ", " + (x2 - mid) + " " + y2 + ", " + x2 + " " + y2 + '" fill="none" stroke="' + stroke + '" stroke-width="' + (active ? 2.8 : 1.5) + '" stroke-opacity="' + (active ? 0.95 : 0.28) + '" ' + (e.kind === "milestone" ? 'stroke-dasharray="7 5" marker-end="url(#skillMilestoneArrow)"' : 'marker-end="url(#skillPrereqArrow)"') + ' data-from="' + escapeHtml(e.from) + '" data-to="' + escapeHtml(e.to) + '"></path>';
    if (join) {
      const jp = join;
      const ja = positions[e.from], jx1 = ja.x + 190, jy1 = ja.y + 36, jx2 = jp.x, jy2 = jp.y + 12, jm = Math.max(30, (jx2 - jx1) * 0.45);
      edgesHtml += '<path class="skill-map-edge ' + (active ? "is-active" : "is-dim") + '" d="M ' + jx1 + " " + jy1 + " C " + (jx1 + jm) + " " + jy1 + ", " + (jx2 - jm) + " " + jy2 + ", " + jx2 + " " + jy2 + '" fill="none" stroke="#60a5fa" stroke-width="' + (active ? 2.8 : 1.5) + '" stroke-opacity="' + (active ? 0.95 : 0.28) + '"></path>';
    }
  });
  joins.forEach((p, target) => {
    const to = positions[target], active = chain.has(target);
    edgesHtml += '<path class="skill-map-edge ' + (active ? "is-active" : "is-dim") + '" d="M ' + (p.x + 22) + " " + (p.y + 12) + " C " + (p.x + 45) + " " + (p.y + 12) + ", " + (to.x - 40) + " " + (to.y + 36) + ", " + to.x + " " + (to.y + 36) + '" fill="none" stroke="#60a5fa" stroke-width="' + (active ? 2.8 : 1.5) + '" stroke-opacity="' + (active ? 0.95 : 0.28) + '" marker-end="url(#skillPrereqArrow)"></path>';
    joinsHtml += '<g class="skill-map-join" transform="translate(' + p.x + " " + p.y + ')"><circle r="20" cx="12" cy="12" fill="#17243a" stroke="#60a5fa" stroke-width="1.5"></circle><text x="12" y="15" font-size="9" text-anchor="middle" fill="#bfdbfe" font-weight="700">AND</text></g>';
  });
  let nodesHtml = "";
  filtered.nodes.forEach(n => {
    const p = positions[n.skill_id] || { x: 80, y: 80 }, selected = n.skill_id === state.skillMapSelectedId, active = chain.has(n.skill_id);
    const ghost = !!n.ghost, fill = ghost ? "#171b25" : selected ? "#3b2d19" : "#141d2e";
    const stroke = ghost ? "#64748b" : selected ? "#fbbf24" : active ? "#60a5fa" : "#334155";
    const dash = ghost ? ' stroke-dasharray="6 4"' : "";
    const rank = ghost ? "MISSING PREREQUISITE" : dangerLabel(n.danger_rank || "F-Low");
    const subtitle = ghost ? "Referenced by another skill" : (n.activation || "Skill") + " · " + rank;
    nodesHtml += '<g class="skill-map-node ' + (ghost ? "skill-map-ghost" : "") + (selected ? " is-selected" : "") + (active ? " is-chain" : " is-dim") + '" data-skill-id="' + escapeHtml(n.skill_id) + '" transform="translate(' + p.x + " " + p.y + ')" role="button" tabindex="0"><title>' + escapeHtml(n.name) + '</title><rect width="190" height="76" rx="11" fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + (selected ? 2.5 : 1.3) + '"' + dash + '></rect><text x="12" y="23" font-size="12" fill="' + (ghost ? "#cbd5e1" : "#f8fafc") + '" font-weight="700">' + escapeHtml(String(n.name).slice(0, 24)) + '</text><text x="12" y="43" font-size="9.5" fill="' + (ghost ? "#94a3b8" : "#93c5fd") + '">' + escapeHtml(subtitle) + '</text><text x="12" y="60" font-size="8.5" fill="#94a3b8">' + escapeHtml((n.tags || []).slice(0, 3).join(" · ")) + '</text></g>';
  });
  const svg = loader.$("skillMapSvg");
  const maxX = Math.max(1800, ...filtered.nodes.map(n => (positions[n.skill_id] || { x: 0 }).x + 360));
  const maxY = Math.max(1200, ...filtered.nodes.map(n => (positions[n.skill_id] || { y: 0 }).y + 220));
  svg.setAttribute("viewBox", "0 0 " + maxX + " " + maxY);
  loader.$("skillMapWorld").innerHTML = '<defs><marker id="skillPrereqArrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#60a5fa"></path></marker><marker id="skillMilestoneArrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#fbbf24"></path></marker></defs>' + edgesHtml + joinsHtml + nodesHtml;
  loader.$("skillMapCountBadge").textContent = filtered.nodes.filter(n => !n.ghost).length + " skills · " + filtered.edges.length + " links";
  skillMapApplyCamera();
  if (!state.skillMapCamera.fitted) { skillMapFit(); state.skillMapCamera.fitted = true; }
}
function renderSkillMapInspector() {
  _inspectorKey = null; // The shared inspector DOM is replaced; force a fresh species inspector when returning to the web.
  const pane = loader.$("inspectorContent"), graph = skillMapBuildGraph();
  const id = state.skillMapSelectedId, selected = state.skills.find(s => s.skill_id === id);
  if (!selected) {
    const ghost = graph.nodes.find(n => n.skill_id === id && n.ghost);
    if (ghost) pane.innerHTML = '<div class="pt-7"><div class="text-xs uppercase tracking-widest text-slate-500 mb-2">Missing prerequisite</div><h2 class="font-display text-xl text-slate-200 font-bold">' + escapeHtml(ghost.name) + '</h2><p class="text-sm text-slate-400 mt-3">This skill is referenced by another skill but does not exist in the catalogue.</p><button id="btnSkillMapCreateMissing" class="mt-4 px-3 py-2 rounded-lg bg-amber-500/15 border border-amber-400/40 text-amber-200 text-xs">Create missing skill</button></div>';
    else pane.innerHTML = '<div class="text-sm text-slate-400">Select a skill node to inspect its prerequisites and evolution milestone.</div>';
    const create = loader.$("btnSkillMapCreateMissing");
    if (create) create.addEventListener("click", () => openSkillModal());
    return;
  }
  const refs = graph.edges.filter(e => e.kind === "prerequisite" && e.to === id).map(e => graph.nodes.find(n => n.skill_id === e.from)).filter(Boolean);
  const dependents = graph.edges.filter(e => e.kind === "prerequisite" && e.from === id).map(e => graph.nodes.find(n => n.skill_id === e.to)).filter(Boolean);
  const holders = state.creatures.filter(c => (c.species_skills || []).some(x => x.skill_id === id));
  const milestone = selected.milestone_evolution;
  pane.innerHTML = '<div class="pt-7 space-y-4"><div><div class="text-[10px] uppercase tracking-widest text-slate-500 mb-1">Skill Map · Detail</div><h2 class="font-display text-xl font-bold text-amber-100">' + escapeHtml(selected.name) + '</h2><div class="flex flex-wrap gap-1.5 mt-2"><span class="px-2 py-0.5 rounded text-[10px] bg-sky-500/10 border border-sky-400/30 text-sky-200">' + escapeHtml(selected.activation) + '</span>' + dangerRankBadgeHtml(selected.danger_rank) + '<span class="px-2 py-0.5 rounded text-[10px] bg-[#1b2336] border border-[#334155] text-slate-300">Max Lv.' + selected.max_level + '</span></div></div><p class="text-sm leading-relaxed text-slate-300">' + escapeHtml(selected.effect || "No effect description.") + '</p><div><h3 class="text-[10px] uppercase tracking-widest text-slate-500 mb-2">Prerequisites</h3>' + (refs.length ? '<ul class="space-y-1">' + refs.map(n => '<li class="text-xs text-sky-200">' + escapeHtml(n.name) + '</li>').join("") + '</ul>' : '<p class="text-xs text-slate-500">No prerequisites — root skill.</p>') + '</div><div><h3 class="text-[10px] uppercase tracking-widest text-slate-500 mb-2">Unlocks</h3>' + (dependents.length ? '<ul class="space-y-1">' + dependents.map(n => '<li class="text-xs text-slate-200">' + escapeHtml(n.name) + '</li>').join("") + '</ul>' : '<p class="text-xs text-slate-500">No dependent skills.</p>') + '</div><div><h3 class="text-[10px] uppercase tracking-widest text-slate-500 mb-2">Milestone evolution</h3><p class="text-xs text-amber-200">' + (milestone ? "At Lv." + escapeHtml(milestone.at_level) + " → " + escapeHtml(milestone.evolves_to) : "No milestone evolution.") + '</p></div><div class="text-xs text-slate-400">' + holders.length + ' creature(s) currently know this skill.</div><button id="btnSkillMapEdit" class="w-full px-3 py-2 rounded-lg bg-amber-500/15 border border-amber-400/40 text-amber-200 text-xs">Edit Skill</button></div>';
  const edit = loader.$("btnSkillMapEdit");
  if (edit) edit.addEventListener("click", () => openSkillModal(selected));
}
function exportSkillMapSvg() {
  const source = loader.$("skillMapSvg");
  if (!source || !window.XMLSerializer || !window.Blob || !window.URL || !window.URL.createObjectURL) { showToast("SVG export is unavailable in this browser.", "error"); return; }
  const clone = source.cloneNode(true);
  const world = clone.querySelector("#skillMapWorld");
  if (world) world.setAttribute("transform", "translate(0 0) scale(1)");
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  const text = new XMLSerializer().serializeToString(clone);
  const url = URL.createObjectURL(new Blob([text], { type: "image/svg+xml;charset=utf-8" }));
  const link = document.createElement("a"); link.href = url; link.download = "ascend-skill-map.svg"; document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

window.__skillMapTest = { buildGraph: skillMapBuildGraph, render: renderSkillMap, getSkills: () => state.skills, getPositions: () => state.skillMapPositions, getCamera: () => state.skillMapCamera, selected: () => state.skillMapSelectedId };

function renderSkillsPage() {
  const filtered = getFilteredSkills();
  loader.$("skillsCountBadge").textContent = `${filtered.length} skills`;
  const listEl = loader.$("skillsIndexList");
  listEl.innerHTML = filtered.length === 0 ? emptyStateHtml("No skills match your filters.", "Try a different rank, tag, or activation type.") : capSlice(filtered, state, "showAllSkills").map(s => `<button class="skill-idx-btn w-full flex items-center justify-between gap-2 p-2.5 rounded-lg text-left border transition ${s.skill_id===state.selectedSkillId?"bg-amber-500/15 border-amber-400/50":"bg-[#121725] border-[#222c42] hover:border-[#39496b]"}" data-skill-id="${escapeHtml(s.skill_id)}"><div class="min-w-0 flex-1"><div class="text-xs font-semibold text-slate-100 truncate">${isPrimeSkill(s) ? "✦ " : ""}${escapeHtml(s.name)}</div><div class="text-[10px] text-slate-400 mt-0.5">${escapeHtml(s.activation)} · Max Lv.${s.max_level}</div></div><div class="flex items-center gap-1">${dangerRankBadgeHtml(s.danger_rank)}<span class="px-1.5 py-0.5 rounded text-[10px] shrink-0 ${getRankBadgeClass(s.learning_rank)}">${escapeHtml(s.learning_rank)}</span></div></button>`).join("");
  if (filtered.length) listEl.insertAdjacentHTML("beforeend", capButtonHtml("showAllSkills", filtered.length));

  const pane = loader.$("skillDetailPane"), sk = getSkill(state.selectedSkillId) || filtered[0];
  if (!sk) { pane.innerHTML = `<div class="text-slate-400 text-sm">No skill selected.</div>`; return; }
  const lvl = Math.min(state.skillPreviewLevel, sk.max_level || 5), scaled = getScaledBuffs(sk, lvl);
  const holders = state.creatures.filter(c => (c.species_skills||[]).some(e => e.skill_id === sk.skill_id));
  const isAct = sk.activation === "Active" || sk.activation === "Active + Passive";
  const isPas = sk.activation === "Passive" || sk.activation === "Active + Passive";

  pane.innerHTML = `
    <div class="space-y-4">
      <div class="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#273046]">
        <div>
          <div class="flex flex-wrap items-center gap-2"><h2 class="font-display text-xl font-bold text-amber-100">${escapeHtml(sk.name)}</h2>${isPrimeSkill(sk) ? '<span class="prime-example-badge" title="User-curated Prime Skill Example">✦ PRIME</span>' : ""}<span class="px-2 py-0.5 rounded text-xs font-semibold ${getRankBadgeClass(sk.learning_rank)}">${escapeHtml(sk.learning_rank)}</span>${dangerRankBadgeHtml(sk.danger_rank)}<span class="px-2 py-0.5 rounded text-xs bg-[#1c2539] text-sky-200 border border-[#2e3d5e]">${escapeHtml(sk.activation)}</span><span class="px-2 py-0.5 rounded text-xs bg-[#182135] text-slate-300 border border-[#2d3b59]">Max Lv.${sk.max_level}</span><span class="px-2 py-0.5 rounded text-xs bg-violet-500/15 text-violet-200 border border-violet-400/30" title="Skill value: sum of flat buffs + 0.5&times;percent points (Lv.1, documented formula)">&asymp; +${skillValue(sk)} stat pts</span></div>
          <div class="flex flex-wrap gap-1 mt-2">${(sk.tags||[]).map(t => `<span class="px-2 py-0.5 rounded-full text-[11px] bg-[#192133] text-sky-200 border border-[#2d3b59]">${escapeHtml(t)}</span>`).join("")}</div>
          <p class="text-sm text-slate-300 mt-2.5 leading-relaxed">${escapeHtml(sk.effect)}</p>
        </div>
        ${!state.playerPreview?`<div class="flex flex-wrap gap-1.5"><button id="btnTogglePrimeSkill" class="px-3 py-1.5 rounded-lg text-xs ${isPrimeSkill(sk) ? "bg-amber-500/20 border border-amber-400/50 text-amber-100" : "bg-[#172033] border border-[#34415d] text-slate-300"}" title="Use this skill as a curated reference in future AI skill prompts">${isPrimeSkill(sk) ? "✦ Unmark Prime" : "✦ Mark Prime"}</button><button id="btnEditSkill" class="px-3 py-1.5 rounded-lg text-xs bg-amber-500/20 border border-amber-400/40 text-amber-200">Edit Skill</button><button id="btnDeleteSkill" class="px-3 py-1.5 rounded-lg text-xs bg-rose-500/15 border border-rose-400/35 text-rose-200">Delete</button></div>`:""}
      </div>

      ${isAct ? `
      <div class="bg-[#0d111a] border border-rose-500/30 rounded-xl p-3.5 space-y-2 text-xs">
        <div class="font-semibold text-rose-200 uppercase tracking-wider text-[11px]">Active Combat Action</div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div><span class="text-slate-400">Damage Types:</span> <b class="text-slate-100">${escapeHtml((sk.damage_types||[]).join(", ") || "Physical - Regular")}</b></div>
          <div><span class="text-slate-400">Base Power:</span> <b class="text-amber-200">${sk.base_power ?? 0}</b></div>
          <div><span class="text-slate-400">Cost:</span> <b class="text-sky-200">${escapeHtml(sk.cost || "15 Stamina")}</b></div>
          <div><span class="text-slate-400">Status Buildup:</span> <b class="text-rose-300">${Object.entries(sk.status_buildup||{}).map(([k,v])=>`${k} +${v}`).join(", ") || "None"}</b></div>
        </div>
      </div>` : ""}

      ${isPas ? `
      <div class="bg-[#0d111a] border border-[#263148] rounded-xl p-3.5 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="text-xs font-semibold text-amber-200">Stat &amp; Defense Buffs (Auto-Scales per Level)</div>
          <div class="flex items-center gap-2 text-xs"><span class="text-slate-400">Preview: <b class="text-amber-300">Lv.${lvl}</b></span><input id="skillLvlSlider" type="range" min="1" max="${sk.max_level||5}" value="${lvl}" class="w-28 accent-amber-400" /></div>
        </div>
        <div class="flex flex-wrap gap-2">
          ${Object.entries(scaled.flat).map(([k,v])=>`<span class="px-2.5 py-1 rounded-lg text-xs bg-emerald-500/15 text-emerald-200 border border-emerald-500/30 font-semibold">${v>=0?"+":""}${v} ${escapeHtml(k)} (Flat)</span>`).join("")}
          ${Object.entries(scaled.percent).map(([k,v])=>`<span class="px-2.5 py-1 rounded-lg text-xs bg-sky-500/15 text-sky-200 border border-sky-500/30 font-semibold">${v>=0?"+":""}${v}% ${escapeHtml(k)} (%)</span>`).join("")}
        </div>
      </div>` : `<div class="text-xs text-slate-400 italic">Pure Active skills are combat actions only and do not grant passive stat buffs.</div>`}

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div class="bg-[#0d111a] border border-[#242d42] rounded-xl p-3"><div class="text-[10px] uppercase text-slate-400 font-semibold">Learning Requirement</div><div class="text-slate-200 mt-1">${sk.effort_trigger?escapeHtml(sk.effort_trigger):"<span class='text-purple-300 italic'>Innate Only — requires anatomy or skill-steal magic.</span>"}</div></div>
        <div class="bg-[#0d111a] border border-[#242d42] rounded-xl p-3"><div class="text-[10px] uppercase text-slate-400 font-semibold">Milestone &amp; Prerequisites</div><div class="text-slate-200 mt-1">${sk.milestone_evolution?`At <b>Lv.${sk.milestone_evolution.at_level}</b> &rarr; <span class="text-amber-200 font-semibold">${escapeHtml(sk.milestone_evolution.evolves_to)}</span>`:"No milestone upgrade"}</div><div class="text-[11px] text-slate-400 mt-1">Prerequisites: ${(sk.prerequisites||[]).join(", ")||"None"}</div></div>
      </div>

      <div class="bg-[#0d111a] border border-[#263148] rounded-xl p-3.5">
        <div class="text-xs font-semibold text-slate-300 mb-2">Creatures with this Species Skill (${holders.length})</div>
        <div class="flex flex-wrap gap-1.5">${holders.map(c=>`<button class="btn-jump-creature-from-skill px-2.5 py-1 rounded-lg text-xs bg-[#161e2f] border border-[#2f3c59] hover:border-amber-400/60 text-slate-200" data-species="${escapeHtml(c.species)}">${shouldHideSecret(c)?"???":escapeHtml(c.species)} <span class="text-amber-300 text-[10px]">T${c.tier}</span></button>`).join("") || `<span class="text-xs text-slate-500">None</span>`}</div>
      </div>
    </div>`;

  const sl = pane.querySelector("#skillLvlSlider"); if (sl) sl.addEventListener("input", (e) => { state.skillPreviewLevel = Number(e.target.value); renderSkillsPage(); });
  pane.querySelectorAll(".btn-jump-creature-from-skill").forEach(b => b.addEventListener("click", () => { state.viewMode = "codex"; selectSpecies(b.dataset.species); }));
  const prime = pane.querySelector("#btnTogglePrimeSkill"); if (prime) prime.addEventListener("click", () => {
    const current = state.skills.find(x => x.skill_id === sk.skill_id); if (!current) return;
    pushUndoSnapshot(current.prime_example ? "Unmark Prime Skill" : "Mark Prime Skill");
    current.prime_example = !current.prime_example;
    saveStateLocal(); renderAll();
    showToast(current.prime_example ? current.name + " marked as a Prime Skill Example. AI skill prompts will use it as a quality reference." : current.name + " removed from Prime Skill Examples.", "success");
  });
  const be = pane.querySelector("#btnEditSkill"); if (be) be.addEventListener("click", () => openSkillModal(sk));
  const bd = pane.querySelector("#btnDeleteSkill"); if (bd) bd.addEventListener("click", () => confirmModal("Delete skill?", `Delete "${escapeHtml(sk.name)}" permanently? Creatures referencing it will show a warning. You can undo.`, () => { pushUndoSnapshot("Delete Skill"); state.skills = state.skills.filter(x => x.skill_id !== sk.skill_id); state.selectedSkillId = state.skills[0]?.skill_id || ""; saveStateLocal(); renderAll(); }));
}

// =========================================================================
// EQUIPMENT PAGE (Q8)
// =========================================================================
function renderEquipmentPage() {
  const filtered = getFilteredEquip();
  loader.$("equipCountBadge").textContent = `${filtered.length} items`;
  const listEl = loader.$("equipIndexList");
  listEl.innerHTML = filtered.length === 0 ? emptyStateHtml("No equipment matches your filters.", "Try a different slot or search term.") : capSlice(filtered, state, "showAllEquip").map(eq => `<button class="eq-idx-btn w-full flex items-center justify-between gap-2 p-2.5 rounded-lg text-left border transition ${eq.equip_id===state.selectedEquipId?"bg-amber-500/15 border-amber-400/50":"bg-[#121725] border-[#222c42] hover:border-[#39496b]"}" data-eq-id="${escapeHtml(eq.equip_id)}"><div class="min-w-0 flex-1"><div class="text-xs font-semibold text-slate-100 truncate">${escapeHtml(eq.name)}</div><div class="text-[10px] text-slate-400 mt-0.5">${escapeHtml(eq.slot)}</div></div>${dangerRankBadgeHtml(eq.danger_rank)}</button>`).join("");
  if (filtered.length) listEl.insertAdjacentHTML("beforeend", capButtonHtml("showAllEquip", filtered.length));

  const pane = loader.$("equipDetailPane"), eq = getEquip(state.selectedEquipId) || filtered[0];
  if (!eq) { pane.innerHTML = `<div class="text-slate-400 text-sm">No equipment selected.</div>`; return; }

  pane.innerHTML = `
    <div class="space-y-4">
      <div class="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#273046]">
        <div>
          <div class="flex items-center gap-2"><h2 class="font-display text-xl font-bold text-amber-100">${escapeHtml(eq.name)}</h2><span class="px-2 py-0.5 rounded text-xs bg-[#1c2539] text-sky-200 border border-[#2e3d5e]">${escapeHtml(eq.slot)}</span>${dangerRankBadgeHtml(eq.danger_rank)}</div>
          <p class="text-sm text-slate-300 mt-2">${escapeHtml(eq.notes)}</p>
        </div>
        ${!state.playerPreview?`<button id="btnEditEquip" class="px-3 py-1.5 rounded-lg text-xs bg-amber-500/20 border border-amber-400/40 text-amber-200">Edit Item</button>`:""}
      </div>
      <div class="rounded-lg px-3 py-2 text-xs bg-amber-500/10 border border-amber-400/35 text-amber-200">
        <b>Evolution Rule:</b> Equipment &amp; Armor stats apply in combat only — they do <b>NOT</b> count toward evolution stat requirements.
      </div>
      ${(eq.damage_types||[]).length || eq.physical_damage ? `
      <div class="bg-[#0d111a] border border-rose-500/30 rounded-xl p-3.5 text-xs space-y-2">
        <div class="font-semibold text-rose-200 uppercase text-[11px]">Weapon Damage Profile</div>
        <div class="flex flex-wrap gap-2">
          ${(eq.damage_types||[]).map(dt => `<span class="px-2 py-0.5 rounded bg-rose-500/15 text-rose-200 border border-rose-500/30">${escapeHtml(dt)}</span>`).join("")}
          <span class="px-2 py-0.5 rounded bg-[#182135] text-amber-200">Physical: <b>${eq.physical_damage||0}</b></span>
          ${Object.entries(eq.elemental_damage||{}).map(([k,v])=>`<span class="px-2 py-0.5 rounded bg-[#182135] text-sky-200">${k}: <b>${v}</b></span>`).join("")}
          ${Object.entries(eq.status_buildup||{}).map(([k,v])=>`<span class="px-2 py-0.5 rounded bg-purple-500/15 text-purple-200">${k} Buildup: <b>+${v}</b></span>`).join("")}
        </div>
      </div>` : ""}
      <div class="bg-[#0d111a] border border-[#263148] rounded-xl p-3.5 text-xs">
        <div class="font-semibold text-sky-200 uppercase text-[11px] mb-2">Defense &amp; Resistance Bonuses</div>
        <div class="flex flex-wrap gap-2">
          ${Object.entries(eq.defense_bonuses||{}).map(([k,v])=>`<span class="px-2.5 py-1 rounded-lg bg-sky-500/15 text-sky-200 border border-sky-500/30 font-semibold">+${v} ${escapeHtml(k)}</span>`).join("") || `<span class="text-slate-500">None</span>`}
        </div>
      </div>
    </div>`;
  const be = pane.querySelector("#btnEditEquip"); if (be) be.addEventListener("click", () => openEquipModal(eq));
}

let _inspectorKey = null;
function renderInspector() {
  const insp = loader.$("inspectorContent"), cur = getCreature(state.selectedSpecies) || state.creatures[0];
  const key = cur ? JSON.stringify([cur, state.selectedPathIndex, state.playerPreview, state.showPortraits, state.defDrawerOpen, state.regions.length, state.skills.length, state.evolutions.map(e => e.node_id).join("|")]) : "empty";
  if (key === _inspectorKey) return;
  _inspectorKey = key;
  insp.innerHTML = buildBestiaryEntryHtml(cur, false) + (cur ? speciesIntelHtml(cur) : "");
  if (cur) { const inc = getIncomingPaths(cur.species); bindEntryButtons(insp, cur, inc, inc[Math.min(state.selectedPathIndex, Math.max(0, inc.length-1))]||null); }
  if (cur) bindSpeciesIntel(insp, cur);
}

function renderAll() {
  populateFilterDropdowns(); updateUndoButton();
  const v = state.viewMode;
  loader.$("viewWeb").classList.toggle("hidden", v !== "web");
  loader.$("webInspector").classList.toggle("hidden", v !== "web" && v !== "skillmap");
  loader.$("viewSkillMap").classList.toggle("hidden", v !== "skillmap");
  loader.$("viewCodex").classList.toggle("hidden", v !== "codex");
  loader.$("viewSkills").classList.toggle("hidden", v !== "skills");
  loader.$("viewEquip").classList.toggle("hidden", v !== "equip");
  loader.$("viewFallen").classList.toggle("hidden", v !== "fallen");

  loader.$("monsterFiltersWrap").classList.toggle("hidden", v === "skills" || v === "equip" || v === "fallen" || v === "skillmap");
  loader.$("skillFiltersWrap").classList.toggle("hidden", v !== "skills");
  loader.$("skillFiltersWrap").classList.toggle("flex", v === "skills");
  loader.$("equipFiltersWrap").classList.toggle("hidden", v !== "equip");
  loader.$("equipFiltersWrap").classList.toggle("flex", v === "equip");

  loader.$("btnAddNewRoot").classList.toggle("hidden", v === "skills" || v === "equip" || v === "fallen" || v === "skillmap");
  loader.$("btnAddPathExisting").classList.toggle("hidden", v === "skills" || v === "equip" || v === "fallen" || v === "skillmap");
  loader.$("btnAddCreature").classList.toggle("hidden", v === "skills" || v === "equip" || v === "fallen" || v === "skillmap");
  loader.$("btnAddSkill").classList.toggle("hidden", v !== "skills");
  loader.$("btnAddEquip").classList.toggle("hidden", v !== "equip");

  const actCls = "px-2.5 py-1.5 rounded-md text-xs font-medium transition bg-amber-500/20 text-amber-200 border border-amber-400/30";
  const idlCls = "px-2.5 py-1.5 rounded-md text-xs font-medium transition text-slate-400 hover:text-slate-200";
  loader.$("btnViewWeb").className = v==="web"?actCls:idlCls;
  loader.$("btnViewCodex").className = v==="codex"?actCls:idlCls;
  loader.$("btnViewSkills").className = v==="skills"?actCls:idlCls;
  loader.$("btnViewSkillMap").className = v==="skillmap"?actCls:idlCls;
  loader.$("btnViewEquip").className = v==="equip"?actCls:idlCls;
  loader.$("btnViewFallen").className = v==="fallen"?actCls:idlCls;

  const I18N = window.ASCEND_I18N;
  loader.$("modeLabel").textContent = state.demoMode ? I18N.t("mode_demo") : state.playerPreview ? I18N.t("mode_player") : I18N.t("mode_editor");
  loader.$("modeLabel").className = state.demoMode ? "text-amber-300 font-semibold" : state.playerPreview ? "text-sky-300 font-semibold" : "text-emerald-300 font-semibold";
  const demoBtn = loader.$("btnDemoMode");
  if (demoBtn) demoBtn.innerHTML = `Demo Mode: <span class="${state.demoMode ? "text-amber-300" : "text-violet-300"}">${I18N.t(state.demoMode ? "demo_on" : "demo_off")}</span>`;
  loader.$("editorActionButtons").classList.toggle("hidden", state.playerPreview);
  loader.$("imgToggleLabel").textContent = state.showPortraits ? "ON" : "OFF";

  updateChrome();

  try {
    if (v === "web") { renderWeb(); renderInspector(); }
    else if (v === "codex") renderCodex();
    else if (v === "skills") renderSkillsPage();
    else if (v === "skillmap") { renderSkillMap(); renderSkillMapInspector(); }
    else if (v === "fallen") renderFallenGallery();
    else renderEquipmentPage();
  } catch (e) {
    const pane = loader.$("inspectorContent");
    if (pane) pane.innerHTML = `<div class="empty-state"><div class="text-rose-300 font-semibold mb-1">Render error</div><div class="text-xs">A view failed to draw: ${escapeHtml(String(e && e.message || e))}</div><div class="text-[11px] text-slate-500 mt-2">Your data is safe — use Ctrl/Cmd+Z or the Autosave History to roll back, then try the view again.</div></div>`;
    if (typeof console !== "undefined") console.error("renderAll failed:", e);
    showToast(`Render error: ${String(e && e.message || e)}`, "error");
  }
}

// =========================================================================
// MODALS
// =========================================================================
function openModal(t, html) { const bd = document.getElementById("modalBackdrop"); document.getElementById("modalTitle").textContent = t; document.getElementById("modalBody").innerHTML = html; bd.classList.remove("hidden"); bd.setAttribute("role", "dialog"); bd.setAttribute("aria-modal", "true"); bd.setAttribute("aria-labelledby", "modalTitle"); state._lastFocus = document.activeElement; enhanceSelects(document.getElementById("modalBody")); const f = bd.querySelector("input, select, textarea, button"); if (f) setTimeout(() => f.focus(), 0); if (!bd._trapBound) { bd.addEventListener("keydown", trapModalFocus); bd._trapBound = true; } }

// Wrap long <select> lists with a search box that filters options as you type.
function enhanceSelects(root) {
  if (!root) return;
  root.querySelectorAll("select").forEach(sel => {
    if (sel.options.length < 12 || sel.dataset.searchBound) return;
    sel.dataset.searchBound = "1";
    const wrap = document.createElement("div");
    const inp = document.createElement("input");
    inp.type = "text";
    inp.placeholder = `Type to search ${sel.options.length} options…`;
    inp.className = "sel-search w-full px-2.5 py-1.5 mb-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100 text-xs";
    inp.setAttribute("aria-label", "Filter dropdown options");
    sel.parentNode.insertBefore(wrap, sel);
    wrap.appendChild(inp); wrap.appendChild(sel);
    inp.addEventListener("input", () => {
      const qv = inp.value.trim().toLowerCase();
      [...sel.options].forEach(o => { o.hidden = !!qv && !o.textContent.toLowerCase().includes(qv); });
      if (qv && (!sel.selectedOptions[0] || sel.selectedOptions[0].hidden)) {
        const first = [...sel.options].find(o => !o.hidden);
        if (first) sel.value = first.value;
      }
    });
  });
}

// ✦ Ollama mini-button + binder for editable text fields.
function ollamaMiniBtnHtml(id, title) {
  return `<button id="${id}" type="button" title="${title}" class="ml-1.5 px-1.5 py-0.5 rounded bg-purple-500/10 border border-purple-400/40 text-purple-200 text-[10px] hover:bg-purple-500/25 align-middle">&#10022; Ollama</button>`;
}
function bindOllamaField(btnId, fieldId, buildPrompt, onGenerated = null) {
  const btn = loader.$(btnId);
  if (!btn || btn.dataset.ollamaBound) return;
  btn.dataset.ollamaBound = "1";
  if (!btn.dataset.ollamaLabel) btn.dataset.ollamaLabel = btn.innerHTML;
  btn.addEventListener("click", async () => {
    const field = loader.$(fieldId);
    if (!field) return;
    btn.disabled = true; btn.innerHTML = btn.dataset.ollamaLabel; btn.textContent = "Consulting model…";
    try {
      const promptText = buildPrompt();
      const out = await ollamaChatText(`${promptText} Reply with ONLY that text — no quotes, no labels, no markdown, no commentary.`);
      if (out) { field.value = out; if (typeof onGenerated === "function") onGenerated({prompt:promptText + " Reply with ONLY that text — no quotes, no labels, no markdown, no commentary.",output:out}); }
      else throw new Error("model returned an empty response");
      btn.innerHTML = btn.dataset.ollamaLabel;
    } catch (err) { showToast(`Ollama field failed: ${err.message} — click the button to retry.`, "error"); btn.textContent = "Retry ⟳"; }
    btn.disabled = false;
  });
}
function closeModal() { const bd = document.getElementById("modalBackdrop"); bd.classList.add("hidden"); if (state._lastFocus && document.contains(state._lastFocus)) { try { state._lastFocus.focus(); } catch (e) {} } state._lastFocus = null; }

function getSpeciesSkillTagOptions(skills = state.skills, trainingDefs = state.trainingDefs) {
  const tags = new Set([
    ...Object.keys(trainingDefs?.skill_tags || {}),
    ...(skills || []).flatMap(skill => Array.isArray(skill?.tags) ? skill.tags : [])
  ]);
  return [...tags].filter(tag => typeof tag === "string" && tag.trim()).sort((a, b) => a.localeCompare(b));
}
function renderSpeciesProficiencyEditorHtml(creature, prefix) {
  const tags = getSpeciesSkillTagOptions();
  const grants = new Map((creature.proficiency_grants || []).map(g => [g.tag, g]));
  const inherited = getInheritedSpeciesProficiencies(creature.species);
  const fmt = value => String(roundProficiencyValue(value));
  const fieldHtml = (field, label, value, min, max, enabled) => {
    const sliderValue = Math.max(min, Math.min(max, Number(value) || 0));
    return `<div class="min-w-0 rounded-md bg-[#0b1220] border border-[#25324a] p-1.5">
      <div class="text-[10px] text-slate-400 mb-1">${label}</div>
      <div class="flex items-center gap-1.5">
        <input type="range" class="sp-prof-range w-full min-w-0 accent-sky-400" data-prof-field="${field}" min="${min}" max="${max}" step="0.01" value="${sliderValue}" aria-label="${label} slider" ${enabled ? "" : "disabled"} />
        <input type="number" class="sp-prof-number w-[4.5rem] shrink-0 px-1 py-1 rounded bg-[#080c14] border border-[#34415e] text-slate-100 text-xs tabular-nums" data-prof-field="${field}" min="${field === "levels" ? "1" : ""}" max="${field === "levels" ? "20" : ""}" step="0.01" value="${fmt(value)}" aria-label="${label} value" ${enabled ? "" : "disabled"} />
      </div>
    </div>`;
  };
  const rows = tags.map((tag, index) => {
    const grant = grants.get(tag) || {};
    const enabled = grants.has(tag);
    const description = state.trainingDefs?.skill_tags?.[tag] || "Custom skill tag already present in the skill catalogue.";
    return `<div data-prof-tag-row data-tag="${escapeHtml(tag)}" title="${escapeHtml(description)}" class="rounded-lg bg-[#131928] border border-[#27324b] p-2 space-y-2">
      <label class="flex items-center gap-2 min-w-0 text-xs">
        <input id="${prefix}ProfCheck${index}" type="checkbox" class="sp-prof-check accent-sky-400" data-tag="${escapeHtml(tag)}" ${enabled ? "checked" : ""} />
        <span class="font-semibold text-slate-100 truncate">${escapeHtml(tag)}</span>
        <span class="ml-auto text-[9px] text-slate-500">${enabled ? "Local grant" : "Not granted locally"}</span>
      </label>
      <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-1.5">
        ${fieldHtml("levels", "Proficiency level", enabled ? grant.levels ?? 1 : 1, 1, 20, enabled)}
        ${fieldHtml("learning_bonus_percent", "Learning bonus (%)", grant.learning_bonus_percent ?? 0, -200, 200, enabled)}
        ${fieldHtml("resource_cost_percent", "Resource cost (%)", grant.resource_cost_percent ?? 0, -200, 200, enabled)}
        ${fieldHtml("power_effect_buff_percent", "Power / effect buff (%)", grant.power_effect_buff_percent ?? 0, -200, 200, enabled)}
      </div>
    </div>`;
  }).join("");
  const inheritedHtml = inherited.length ? inherited.map(grant => {
    const parts = [`Lv.${fmt(grant.levels)}`];
    if (grant.learning_bonus_percent) parts.push(`Learn ${grant.learning_bonus_percent > 0 ? "+" : ""}${fmt(grant.learning_bonus_percent)}%`);
    if (grant.resource_cost_percent) parts.push(`Cost ${grant.resource_cost_percent > 0 ? "+" : ""}${fmt(grant.resource_cost_percent)}%`);
    if (grant.power_effect_buff_percent) parts.push(`Power ${grant.power_effect_buff_percent > 0 ? "+" : ""}${fmt(grant.power_effect_buff_percent)}%`);
    return `<span class="inline-flex items-center gap-1 mr-1.5 mb-1 px-2 py-1 rounded-md bg-sky-500/10 border border-sky-400/20 text-sky-100"><b>${escapeHtml(grant.tag)}</b><span class="text-sky-200/80">${parts.join(" · ")}</span></span>`;
  }).join("") : '<span class="text-slate-500">No inherited or local grants.</span>';
  return `<section id="${prefix}ProfEditor" class="rounded-lg border border-[#2d3852] bg-[#101827] p-3 space-y-2">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="text-xs font-semibold text-sky-200 uppercase tracking-wider">Skill-tag Proficiencies</div>
      <span class="text-[10px] text-slate-500">Direct grants for ${escapeHtml(creature.species)}</span>
    </div>
    <p class="text-[10px] text-slate-400 leading-relaxed">Ancestor grants remain active and stack through evolution. Matching tags on a skill add together. Level supports 1.00–20.00; its slider and number field stay in sync. Percentage sliders cover −200% to +200%, while their number fields accept values beyond that range. Positive Resource Cost increases cost; negative Resource Cost reduces it.</p>
    <input id="${prefix}ProfTagSearch" type="text" placeholder="Filter skill tags…" class="w-full px-2.5 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100 text-xs" aria-label="Filter proficiency tags" />
    <div class="max-h-64 overflow-y-auto grid grid-cols-1 gap-2 pr-1">${rows}</div>
    <div class="text-[10px] text-slate-400 leading-relaxed"><span class="text-sky-200 font-semibold">Effective grants across ancestry (including this species):</span><div class="mt-1">${inheritedHtml}</div></div>
  </section>`;
}
function bindSpeciesProficiencyEditor(prefix) {
  const root = loader.$(`${prefix}ProfEditor`);
  if (!root) return;
  const search = loader.$(`${prefix}ProfTagSearch`);
  search.addEventListener("input", () => {
    const query = search.value.trim().toLowerCase();
    root.querySelectorAll("[data-prof-tag-row]").forEach(row => {
      row.style.display = !query || row.dataset.tag.toLowerCase().includes(query) ? "" : "none";
    });
  });
  root.querySelectorAll(".sp-prof-check").forEach(check => check.addEventListener("change", () => {
    const row = check.closest("[data-prof-tag-row]");
    row.querySelectorAll(".sp-prof-range, .sp-prof-number").forEach(input => { input.disabled = !check.checked; });
  }));
  root.querySelectorAll(".sp-prof-range").forEach(range => range.addEventListener("input", () => {
    const row = range.closest("[data-prof-tag-row]");
    const number = [...row.querySelectorAll(".sp-prof-number")].find(input => input.dataset.profField === range.dataset.profField);
    if (number) number.value = range.value;
  }));
  root.querySelectorAll(".sp-prof-number").forEach(number => number.addEventListener("input", () => {
    const value = Number(number.value);
    if (!number.value || !Number.isFinite(value)) return;
    const row = number.closest("[data-prof-tag-row]");
    const range = [...row.querySelectorAll(".sp-prof-range")].find(input => input.dataset.profField === number.dataset.profField);
    if (!range) return;
    range.value = Math.max(Number(range.min), Math.min(Number(range.max), value));
  }));
}
function readSpeciesProficiencyGrants(prefix) {
  const root = loader.$(`${prefix}ProfEditor`);
  if (!root) return [];
  return [...root.querySelectorAll(".sp-prof-check:checked")].map(check => {
    const row = check.closest("[data-prof-tag-row]");
    const value = field => {
      const input = [...row.querySelectorAll(".sp-prof-number")].find(node => node.dataset.profField === field);
      const parsed = Number(input?.value);
      return Number.isFinite(parsed) ? roundProficiencyValue(parsed) : 0;
    };
    return {
      tag: check.dataset.tag,
      levels: Math.max(1, Math.min(20, value("levels") || 1)),
      learning_bonus_percent: value("learning_bonus_percent"),
      resource_cost_percent: value("resource_cost_percent"),
      power_effect_buff_percent: value("power_effect_buff_percent")
    };
  });
}
function getSpeciesProficiencyChain(species, seen = new Set()) {
  if (seen.has(species)) return [];
  seen.add(species);
  const creature = getCreature(species);
  if (!creature) return [];
  const parents = state.evolutions.filter(p => p.target_species === species).flatMap(p => getSpeciesProficiencyChain(p.source_species, new Set(seen)));
  return [...parents, { species, grants: creature.proficiency_grants || [] }];
}
function getInheritedSpeciesProficiencies(species) {
  const totals = new Map();
  const validTags = new Set(getSpeciesSkillTagOptions());
  const visitedSpecies = new Set();
  getSpeciesProficiencyChain(species).forEach(entry => {
    if (visitedSpecies.has(entry.species)) return;
    visitedSpecies.add(entry.species);
    (entry.grants || []).forEach(g => {
      const tag = String(g?.tag || "");
      const level = Number(g?.levels);
      if (!validTags.has(tag) || !Number.isFinite(level) || level < 1 || level > 20) return;
      const current = totals.get(tag) || {
        tag, levels: 0, learning_bonus_percent: 0, resource_cost_percent: 0, power_effect_buff_percent: 0
      };
      current.levels += level;
      ["learning_bonus_percent", "resource_cost_percent", "power_effect_buff_percent"].forEach(field => {
        const value = g?.[field] === undefined || g?.[field] === null ? 0 : Number(g[field]);
        if (Number.isFinite(value)) current[field] += value;
      });
      totals.set(tag, current);
    });
  });
  return [...totals.values()].map(grant => Object.fromEntries(
    Object.entries(grant).map(([key, value]) => [key, typeof value === "number" ? Math.round(value * 100) / 100 : value])
  ));
}
function openSpeciesSkillsModal(spName) {
  const c = getCreature(spName);
  if (!c) return;
  const assigned = new Map((c.species_skills || []).filter(e => getSkill(e.skill_id)).map(e => [e.skill_id, Number(e.level) || 1]));
  const maxLv = sk => Math.max(1, Number(sk.max_level) || 5);
  openModal(`Edit Species Skills & Proficiencies — ${c.species}`, `
    <div class="text-xs text-slate-400 rounded-lg bg-[#0d111a] border border-[#2d3852] p-3">Species skills are innate abilities. Skill-tag proficiency grants are inherited through evolution ancestry. Grants from each ancestor remain active, and matching skill tags add together; effective skill level is capped by the skill's max level.</div>
    ${renderSpeciesProficiencyEditorHtml(c, "sp")}
    <div class="text-xs text-slate-400 rounded-lg bg-[#0d111a] border border-[#2d3852] p-3">Tag proficiency raises the effective level of matching skills. Skill levels remain capped by each skill's max level. Checked skills are innate to <b class="text-slate-200">${escapeHtml(c.species)}</b> and count toward evolution requirements.</div>
    <input id="spSkillSearch" type="text" placeholder="Type to search ${state.skills.length} skills…" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100 text-xs" aria-label="Filter skills" />
    <div id="spSkillList" class="max-h-[35vh] overflow-y-auto space-y-1.5 pr-1">${state.skills.map(sk => {
      const lv = assigned.get(sk.skill_id);
      return `<label class="sp-skill-row flex items-center gap-2 bg-[#131928] border border-[#27324b] rounded-lg p-2 cursor-pointer" data-skill-id="${escapeHtml(sk.skill_id)}">
        <input type="checkbox" class="sp-skill-check accent-amber-400" data-skill-id="${escapeHtml(sk.skill_id)}" ${lv ? "checked" : ""} />
        <span class="min-w-0 flex-1"><span class="text-xs font-semibold text-slate-100">${escapeHtml(sk.name)}</span>
          <span class="px-1.5 py-0.5 rounded text-[10px] ${getRankBadgeClass(sk.learning_rank)}">${escapeHtml(sk.learning_rank)}</span>
          <span class="px-1.5 py-0.5 rounded text-[10px] bg-[#1c2539] text-sky-200 border border-[#2e3d5e]">${escapeHtml(sk.activation)}</span>
          <span class="block text-[10px] text-slate-500 truncate">${escapeHtml((sk.tags || []).join(" · "))}</span>
          <span class="block text-[11px] text-slate-500 truncate">${escapeHtml(sk.effect || "")}</span></span>
        <span class="flex items-center gap-1 text-[10px] text-slate-400">Lv<input type="number" class="sp-skill-lvl w-14 px-1.5 py-0.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100 text-xs" min="1" max="${maxLv(sk)}" value="${lv || 1}" data-skill-id="${escapeHtml(sk.skill_id)}" ${lv ? "" : "disabled"} /></span>
      </label>`;
    }).join("")}</div>
    <div class="flex justify-end gap-2"><button id="btnCancelModal" class="px-3 py-1.5 rounded-lg border border-[#2f3b56] text-slate-300 text-xs">Cancel</button><button id="btnSaveSpSkills" class="px-4 py-1.5 rounded-lg bg-amber-500/25 border border-amber-400/50 text-amber-100 font-semibold text-xs">Save Skills & Proficiencies</button></div>
  `);
  const rows = [...loader.$("spSkillList").querySelectorAll(".sp-skill-row")];
  bindSpeciesProficiencyEditor("sp");
  loader.$("spSkillSearch").addEventListener("input", () => {
    const q = loader.$("spSkillSearch").value.trim().toLowerCase();
    rows.forEach(r => { const sk = getSkill(r.dataset.skillId); r.style.display = (!q || sk && `${sk.name} ${(sk.tags||[]).join(" ")} ${sk.effect||""} ${sk.activation} ${sk.learning_rank}`.toLowerCase().includes(q)) ? "" : "none"; });
  });
  rows.forEach(r => { const check=r.querySelector(".sp-skill-check"), lvl=r.querySelector(".sp-skill-lvl"); check.addEventListener("change",()=>{lvl.disabled=!check.checked;}); });

  loader.$("btnCancelModal").addEventListener("click", closeModal);
  loader.$("btnSaveSpSkills").addEventListener("click", () => {
    const live = getCreature(spName) || c, next = [], nextProf = readSpeciesProficiencyGrants("sp");
    rows.forEach(r => {
      if (!r.querySelector(".sp-skill-check").checked) return;
      const id = r.dataset.skillId, lvl = Math.max(1, Number(r.querySelector(".sp-skill-lvl").value) || 1);
      const existing = (live.species_skills || []).find(e => e.skill_id === id);
      next.push(existing ? Object.assign({}, existing, { level: Math.min(lvl, maxLv(getSkill(id))) }) : { skill_id: id, level: Math.min(lvl, maxLv(getSkill(id))) });
    });

    pushUndoSnapshot("Edit Species Skills & Tag Proficiencies");
    live.species_skills = next;
    live.proficiency_grants = nextProf;
    state.trajectories.push({ t: new Date().toISOString(), label: "Edit Species Skills & Tag Proficiencies", detail: `${live.species}: ${next.length} skills, ${nextProf.length} tag proficiencies` });
    saveStateLocal(); closeModal(); renderAll(); showToast(`Species skills and tag proficiencies saved for ${live.species}.`, "success");
  });
}

function keyValueEditorGroups(prefix, values = {}) {
  const defenses = Object.keys(state.trainingDefs?.defense_stats || {});
  if (prefix === "skFlat" || prefix === "skPct") return [
    { label: "Core stats", keys: COMBAT_STAT_KEYS },
    { label: "Resource pools", keys: POOL_KEYS },
    { label: "Defense stats", keys: defenses }
  ];
  if (prefix === "eqDef" || prefix === "ecDefs" || prefix === "epDef") return [{ label: "Defense stats", keys: defenses }];
  if (prefix === "epCombat") return [{ label: "Combat stats & pools", keys: ALL_STAT_KEYS }];
  if (prefix === "eqEle") return [{
    label: "Elemental damage types",
    keys: (state.trainingDefs?.damage_types || DAMAGE_TYPES).filter(k => !String(k).startsWith("Physical - "))
  }];
  const statuses = ["Bleed", "Curse", "Poison", "Burn", "Freeze", "Stun", "Sleep", "Slow"];
  return [{ label: "Status effects", keys: [...new Set([...statuses, ...Object.keys(values || {})])] }];
}
function keyValueOptionsHtml(groups, selected = "") {
  const all = new Set(groups.flatMap(g => g.keys));
  const extra = selected && !all.has(selected) ? [{ label: "Existing custom key", keys: [selected] }] : [];
  return '<option value="">Choose…</option>' + [...groups, ...extra].map(group =>
    '<optgroup label="' + escapeHtml(group.label) + '">' + group.keys.map(key =>
      '<option value="' + escapeHtml(key) + '" ' + (key === selected ? "selected" : "") + '>' + escapeHtml(key) + '</option>'
    ).join("") + '</optgroup>'
  ).join("");
}
function keyValueRowHtml(prefix, key = "", value = "") {
  const groups = keyValueEditorGroups(prefix, key ? { [key]: value } : {});
  const requirementMode = prefix === "epCombat" || prefix === "epDef";
  const defenseProfile = prefix === "ecDefs";
  const fieldLabel = requirementMode ? "Required threshold" : defenseProfile ? "Defense value" : "Bonus amount";
  const fieldType = requirementMode ? "text" : "number";
  const fieldStep = requirementMode ? "" : ' step="any"';
  const placeholder = requirementMode ? ">= 20" : defenseProfile ? "Defense value" : "Amount";
  return '<div class="kv-editor-row flex flex-wrap items-center gap-2 rounded-lg bg-[#0d111a] border border-[#2d3852] p-2" data-kv-row>' +
    '<select data-kv-key aria-label="Stat or defense key" class="min-w-40 flex-1 px-2 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100">' + keyValueOptionsHtml(groups, key) + '</select>' +
    '<input data-kv-value type="' + fieldType + '"' + fieldStep + ' value="' + (value === "" ? "" : escapeHtml(value)) + '" aria-label="' + fieldLabel + '" placeholder="' + placeholder + '" class="w-28 px-2 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" />' +
    '<button type="button" data-kv-remove class="px-2 py-1 rounded border border-rose-400/30 text-rose-200 hover:bg-rose-500/10" aria-label="Remove row">Remove</button>' +
  '</div>';
}
function keyValueEditorHtml(prefix, title, description, values = {}) {
  const rows = Object.entries(values || {}).filter(([key]) => typeof key === "string").map(([key, value]) => keyValueRowHtml(prefix, key, value)).join("");
  return '<section id="' + prefix + '" class="kv-editor min-w-0 rounded-lg bg-[#0d111a] border border-[#2d3852] p-2.5 space-y-2" data-kv-editor="' + prefix + '">' +
    '<div class="flex items-start justify-between gap-2"><div><div class="font-semibold text-slate-200">' + escapeHtml(title) + '</div><p class="text-[10px] text-slate-400 mt-0.5">' + escapeHtml(description) + '</p></div>' +
    '<button type="button" data-kv-add class="shrink-0 px-2.5 py-1 rounded-lg border border-emerald-400/40 bg-emerald-500/10 text-emerald-200">+ Add</button></div>' +
    '<div data-kv-rows class="space-y-1.5">' + (rows || '<div class="kv-empty text-[11px] text-slate-500 py-1">No bonuses yet. Add a stat or effect to get started.</div>') + '</div>' +
    '<p data-kv-error class="hidden text-[11px] text-rose-300" role="alert"></p>' +
  '</section>';
}
function bindKeyValueEditor(prefix) {
  const root = loader.$(prefix);
  if (!root || root.dataset.kvBound) return;
  root.dataset.kvBound = "1";
  const rows = root.querySelector("[data-kv-rows]");
  root.addEventListener("click", event => {
    const add = event.target.closest("[data-kv-add]");
    if (add) {
      const empty = rows.querySelector(".kv-empty");
      if (empty) empty.remove();
      rows.insertAdjacentHTML("beforeend", keyValueRowHtml(prefix));
      const selects = rows.querySelectorAll("[data-kv-key]");
      selects[selects.length - 1]?.focus();
      root.querySelector("[data-kv-error]").classList.add("hidden");
      return;
    }
    const remove = event.target.closest("[data-kv-remove]");
    if (remove) {
      remove.closest("[data-kv-row]")?.remove();
      if (!rows.querySelector("[data-kv-row]")) rows.innerHTML = '<div class="kv-empty text-[11px] text-slate-500 py-1">No bonuses yet. Add a stat or effect to get started.</div>';
    }
  });
}
function readKeyValueEditor(prefix, options = {}) {
  const root = loader.$(prefix);
  if (!root) return {};
  const requirementMode = prefix === "epCombat" || prefix === "epDef";
  const out = {}, seen = new Set();
  const fail = message => {
    const error = root.querySelector("[data-kv-error]");
    if (error) { error.textContent = message; error.classList.remove("hidden"); }
    throw new Error(message);
  };
  for (const row of root.querySelectorAll("[data-kv-row]")) {
    const key = row.querySelector("[data-kv-key]").value.trim();
    const raw = row.querySelector("[data-kv-value]").value.trim();
    if (!key && !raw) continue;
    if (!key) return fail("Choose a stat or effect for every populated row.");
    if (seen.has(key)) return fail('"' + key + '" is listed more than once. Keep one row per key.');
    if (!raw) return fail(requirementMode ? 'Enter a threshold for "' + key + '" (for example >= 20).' : 'Enter an amount for "' + key + '".');
    if (requirementMode) {
      if (!/^(?:(?:>=|<=|>|<)\s*)?\d+(?:\.\d+)?(?:\s*-\s*\d+(?:\.\d+)?)?$/.test(raw))
        return fail('"' + key + '" must use a threshold such as >= 20, <= 12, or a range such as 20-30.');
      out[key] = raw;
      seen.add(key);
      continue;
    }
    const amount = Number(raw);
    if (!Number.isFinite(amount)) return fail('"' + key + '" must have a valid numeric amount.');
    if (options.nonNegative && amount < 0) return fail('"' + key + '" cannot be negative.');
    seen.add(key);
    out[key] = amount;
  }
  root.querySelector("[data-kv-error]")?.classList.add("hidden");
  return out;
}
function fillKeyValueEditor(prefix, values = {}) {
  const root = loader.$(prefix);
  if (!root) return;
  const rows = root.querySelector("[data-kv-rows]");
  rows.innerHTML = Object.entries(values || {}).map(([key, value]) => keyValueRowHtml(prefix, key, value)).join("") ||
    '<div class="kv-empty text-[11px] text-slate-500 py-1">No bonuses yet. Add a stat or effect to get started.</div>';
  root.querySelector("[data-kv-error]")?.classList.add("hidden");
}
function openSkillModal(existing = null) {
  const isNew = !existing;
  const sk = existing || { skill_id: "", name: "", tags: ["Weapon","Active"], activation: "Active", learning_rank: "Common", danger_rank: "F-Low", prime_example: false, max_level: 5, milestone_evolution: null, effort_trigger: "", prerequisites: [], effect: "", damage_types: ["Physical - Slash"], base_power: 30, cost: "15 Stamina", status_buildup: {}, stat_buffs: { flat: {}, percent: {} } };
  openModal(isNew ? "+ Create New Skill" : `Edit Skill: ${sk.name}`, `
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
      <div><label class="block text-slate-400 mb-1">Skill Name${ollamaMiniBtnHtml("skNameAi", "Invent a skill name with Ollama")}</label><input id="skName" type="text" value="${escapeHtml(sk.name)}" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" /></div>
      <div><label class="block text-slate-400 mb-1">Activation</label><select id="skAct" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100">${SKILL_ACT_OPTIONS.map(a=>`<option value="${a}" ${sk.activation===a?"selected":""}>${a}</option>`).join("")}</select></div>
      <div><label class="block text-slate-400 mb-1">Learning Rank</label><select id="skRank" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100">${SKILL_RANK_OPTIONS.map(r=>`<option value="${r}" ${sk.learning_rank===r?"selected":""}>${r}</option>`).join("")}</select></div>
    </div>
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
      <div><div class="flex items-center justify-between gap-1 mb-1"><label class="block text-slate-400">Danger Rank / Power Band</label><button id="btnSkillPowerEstimate" class="px-1.5 py-0.5 rounded border border-amber-400/40 bg-amber-500/10 text-amber-200 text-[10px]" title="Estimate the full skill record from the three nearest catalogue peers">✦ AI estimate</button></div><select id="skDangerRank" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100">${window.ASCEND_RULES.DANGER_RANKS.flatMap(r => window.ASCEND_RULES.DANGER_BANDS.map(b => `${r}-${b}`)).map(r => `<option value="${r}" ${window.ASCEND_RULES.dangerBandKey(sk.danger_rank || "F-Low")===r?"selected":""}>${r}</option>`).join("")}</select></div>
    </div>
    <div id="skEstimateStatus" class="hidden text-xs px-2.5 py-2 rounded bg-[#111827] border border-amber-400/20 text-slate-300"></div>
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
      <div><div class="flex items-center justify-between gap-1 mb-1"><label class="block text-slate-400">Skill Tags</label>${ollamaMiniBtnHtml("skTagsAi", "Suggest skill tags with Ollama")}</div><div id="skTagEditor" class="min-h-[38px] flex flex-wrap items-center gap-1.5 px-2 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] focus-within:border-amber-400/60"><div id="skTagChips" class="contents"></div><input id="skTagInput" type="text" autocomplete="off" placeholder="Add or search tags…" class="min-w-[110px] flex-1 bg-transparent outline-none text-slate-100 text-xs py-0.5" /></div><input id="skTags" type="hidden" value="${escapeHtml((sk.tags||[]).join(", "))}" /><div id="skTagSuggestions" class="hidden relative z-20"><div class="absolute left-0 right-0 mt-1 max-h-40 overflow-y-auto rounded-lg border border-[#34415e] bg-[#111827] shadow-xl p-1" role="listbox"></div></div><p class="text-[10px] text-slate-500 mt-1">Type to search existing tags. Press Enter or comma to add; select a suggestion or remove a chip with ×.</p></div>
      <div><label class="block text-slate-400 mb-1">Max Level</label><input id="skMaxLvl" type="number" min="1" value="${sk.max_level||5}" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" /></div>
      <div><label class="block text-slate-400 mb-1">Milestone Upgrade</label><input id="skMilestone" type="text" value="${escapeHtml(sk.milestone_evolution?.evolves_to||"")}" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" /></div>
    </div>
    <div id="skActionWrap" class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs bg-[#0d111a] border border-rose-500/25 rounded-lg p-2.5">
      <div><label class="block text-slate-400 mb-1">Damage Types (comma-sep)</label><input id="skDmgTypes" type="text" value="${escapeHtml((sk.damage_types||[]).join(", "))}" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" /></div>
      <div><label class="block text-slate-400 mb-1">Base Power</label><input id="skPower" type="number" value="${sk.base_power||0}" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" /></div>
      <div><label class="block text-slate-400 mb-1">Cost</label><input id="skCost" type="text" value="${escapeHtml(sk.cost||"15 Stamina")}" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" /></div>
    </div>
    <div class="text-xs"><label class="block text-slate-400 mb-1">Per-use Resource Costs (JSON)</label><input id="skResourceCost" type="text" value="${escapeHtml(JSON.stringify(sk.resource_cost || {}))}" placeholder='{"soul":10,"aura":5,"blood":3}' class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100"/><p class="text-[10px] text-slate-500 mt-1">Soul fuels special skills, Aura fuels martial techniques, and Blood fuels blood magic. Use blood, soul, aura, mana, and stamina keys.</p></div>
    <div id="skBuffWrap" class="space-y-2.5 text-xs">
      ${keyValueEditorHtml("skFlat", "Flat stat & defense bonuses per level", "Choose a core stat, resource pool, or defense. Negative values are allowed for trade-offs.", sk.stat_buffs?.flat || {})}
      ${keyValueEditorHtml("skPct", "Percentage bonuses per level", "Enter the percentage added per skill level. Use negative values for penalties.", sk.stat_buffs?.percent || {})}
      ${keyValueEditorHtml("skStatus", "Status buildup", "Choose the status effect and buildup amount applied by this skill.", sk.status_buildup || {})}
    </div>
    <div class="text-xs"><label class="block text-slate-400 mb-1">Learning Requirement${ollamaMiniBtnHtml("skTriggerAi", "Describe how this skill is learned with Ollama")}</label><input id="skTrigger" type="text" value="${escapeHtml(sk.effort_trigger||"")}" placeholder="e.g. Requires weeks of focused practice and instruction" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" /><p class="text-[10px] text-slate-500 mt-1">What effort, training, study, or innate condition is needed to acquire this skill—not what activates it or triggers its effect.</p></div>
    <div class="text-xs"><label class="block text-slate-400 mb-1">Effect${ollamaMiniBtnHtml("skEffectAi", "Write skill effect with Ollama")}</label><textarea id="skEffect" rows="2" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100">${escapeHtml(sk.effect)}</textarea></div>
    <div class="flex justify-end gap-2"><button id="btnCancelModal" class="px-3 py-1.5 rounded-lg border border-[#2f3b56] text-slate-300 text-xs">Cancel</button><button id="btnSaveSkill" class="px-4 py-1.5 rounded-lg bg-amber-500/25 border border-amber-400/50 text-amber-100 font-semibold text-xs">Save Skill</button></div>
  `);
  ["skFlat", "skPct", "skStatus"].forEach(bindKeyValueEditor);
  // Google Docs-style skill tags: committed chips, autocomplete, keyboard entry, and deduplication.
  const tagInput = loader.$("skTagInput"), tagChips = loader.$("skTagChips"), tagSuggestions = loader.$("skTagSuggestions"), tagSuggestionList = tagSuggestions.querySelector("[role=listbox]"), tagHidden = loader.$("skTags");
  let skillTags = [...new Set((sk.tags || []).map(x => String(x).trim()).filter(Boolean))], activeTagSuggestion = -1;
  const knownSkillTags = () => [...new Set([...state.skills.flatMap(x => Array.isArray(x.tags) ? x.tags : []), ...Object.keys(state.trainingDefs?.skill_tags || {})])].sort((x,y)=>x.localeCompare(y));
  const syncSkillTags = () => { tagHidden.value = skillTags.join(", "); };
  function renderSkillTagChips() {
    tagChips.innerHTML = skillTags.map((tag,i) => `<span class="inline-flex items-center gap-1 rounded-md border border-amber-400/30 bg-amber-500/10 text-amber-100 pl-2 pr-1 py-1 text-[11px]" data-skill-tag="${escapeHtml(tag)}"><span>${escapeHtml(tag)}</span><button type="button" class="rounded px-1 text-amber-200/70 hover:text-white hover:bg-amber-400/20" data-remove-skill-tag="${i}" aria-label="Remove ${escapeHtml(tag)}" title="Remove tag">×</button></span>`).join("");
    syncSkillTags();
  }
  function setSkillTagsFromText(value) {
    skillTags = [...new Map(String(value || "").split(",").map(x=>x.trim()).filter(Boolean).map(x=>[x.toLowerCase(),x])).values()];
    renderSkillTagChips();
  }
  function addSkillTag(value) {
    const tag = String(value || "").trim().replace(/,+$/,"").trim();
    if (!tag) return;
    if (!skillTags.some(x=>x.toLowerCase()===tag.toLowerCase())) skillTags.push(tag);
    tagInput.value = ""; activeTagSuggestion = -1; renderSkillTagChips(); renderSkillTagSuggestions();
  }
  function renderSkillTagSuggestions() {
    const query = tagInput.value.trim().toLowerCase();
    const matches = knownSkillTags().filter(x=>!skillTags.some(y=>y.toLowerCase()===x.toLowerCase()) && (!query || x.toLowerCase().includes(query))).slice(0,10);
    if (!query || !matches.length) { tagSuggestions.classList.add("hidden"); tagSuggestionList.innerHTML=""; activeTagSuggestion=-1; return; }
    tagSuggestionList.innerHTML = matches.map((x,i)=>`<button type="button" role="option" aria-selected="${i===activeTagSuggestion}" data-skill-tag-option="${i}" class="w-full text-left px-2.5 py-1.5 rounded text-xs ${i===activeTagSuggestion?"bg-amber-500/20 text-amber-100":"text-slate-300 hover:bg-[#202b40]"}">${escapeHtml(x)}</button>`).join("");
    tagSuggestions.classList.remove("hidden");
  }
  tagInput.addEventListener("input",()=>{activeTagSuggestion=-1;renderSkillTagSuggestions();});
  tagInput.addEventListener("keydown",e=>{
    const options=[...tagSuggestionList.querySelectorAll("[data-skill-tag-option]")];
    if(e.key==="ArrowDown" && options.length){e.preventDefault();activeTagSuggestion=(activeTagSuggestion+1)%options.length;renderSkillTagSuggestions();}
    else if(e.key==="ArrowUp" && options.length){e.preventDefault();activeTagSuggestion=(activeTagSuggestion<=0?options.length-1:activeTagSuggestion-1);renderSkillTagSuggestions();}
    else if(e.key==="Enter" || e.key===","){e.preventDefault();addSkillTag(options[activeTagSuggestion]?.textContent || tagInput.value);}
    else if(e.key==="Backspace" && !tagInput.value && skillTags.length){skillTags.pop();renderSkillTagChips();}
    else if(e.key==="Escape"){tagSuggestions.classList.add("hidden");activeTagSuggestion=-1;}
  });
  tagSuggestionList.addEventListener("mousedown",e=>{const option=e.target.closest("[data-skill-tag-option]");if(option){e.preventDefault();addSkillTag(option.textContent);tagInput.focus();}});
  tagChips.addEventListener("click",e=>{const remove=e.target.closest("[data-remove-skill-tag]");if(remove){skillTags.splice(Number(remove.dataset.removeSkillTag),1);renderSkillTagChips();tagInput.focus();}});
  tagHidden.addEventListener("input",()=>setSkillTagsFromText(tagHidden.value));
  tagInput.addEventListener("blur",()=>setTimeout(()=>tagSuggestions.classList.add("hidden"),120));
  renderSkillTagChips();
  function syncActVisibility() {
    const a = loader.$("skAct").value;
    loader.$("skActionWrap").classList.toggle("hidden", a === "Passive");
    loader.$("skBuffWrap").classList.toggle("hidden", a === "Active");
  }
  syncActVisibility();
  loader.$("skAct").addEventListener("change", syncActVisibility);
  loader.$("btnCancelModal").addEventListener("click", closeModal);
  const skCtx = () => `skill "${loader.$("skName").value.trim()}", activation ${loader.$("skAct").value}, learning rank ${loader.$("skRank").value}, tags "${loader.$("skTags").value}", damage types "${loader.$("skDmgTypes").value}", base power ${loader.$("skPower").value}, cost "${loader.$("skCost").value}".\n${primeSkillPromptContext(sk.skill_id)}`;
  bindOllamaField("skNameAi", "skName", () => `Invent ONE short evocative skill name (2-4 words) for a creature bestiary skill with activation ${loader.$("skAct").value} and tags "${loader.$("skTags").value}". ${primeSkillPromptContext(sk.skill_id)} Reply with the name only as text.`);
  bindOllamaField("skTagsAi", "skTags", () => `Suggest 2-4 comma-separated tags for a creature bestiary skill: ${skCtx()}. No numbering.`);
  bindOllamaField("skEffectAi", "skEffect", () => `Write a concise skill effect description (1-2 sentences) for a creature bestiary skill: ${skCtx()}.`);
  bindOllamaField("skTriggerAi", "skTrigger", () => `Write the skill's LEARNING REQUIREMENT: describe the practice, study, training, experience, or innate condition needed to ACQUIRE/UNLOCK the skill, not what activates it or causes its effect. Max 20 words. Do not describe combat-use triggers, targets to hit, or effect activation. For an innate skill, state that it is biologically innate and cannot be learned normally. Context: ${skCtx()}.`);
  loader.$("btnSkillPowerEstimate").addEventListener("click", async () => {
    const b = loader.$("btnSkillPowerEstimate"), panel = loader.$("skEstimateStatus");
    b.disabled = true; b.textContent = "Estimating…"; panel.classList.remove("hidden"); panel.textContent = "Comparing with the three nearest catalogue skills…";
    try {
      const act = loader.$("skAct").value;
      const original = { ...JSON.parse(JSON.stringify(sk)), skill_id:isNew ? loader.$("skName").value.trim().toLowerCase().replace(/[^a-z0-9]+/g,"_").replace(/^_|_$/g,"") : sk.skill_id, name:loader.$("skName").value.trim(), activation:act, learning_rank:loader.$("skRank").value, danger_rank:loader.$("skDangerRank").value, tags:loader.$("skTags").value.split(",").map(x=>x.trim()).filter(Boolean), max_level:Number(loader.$("skMaxLvl").value)||5, milestone_evolution:loader.$("skMilestone").value.trim()?{at_level:Number(loader.$("skMaxLvl").value)||5,evolves_to:loader.$("skMilestone").value.trim()}:null, effort_trigger:loader.$("skTrigger").value.trim(), effect:loader.$("skEffect").value.trim(), damage_types:act==="Passive"?[]:loader.$("skDmgTypes").value.split(",").map(x=>x.trim()).filter(Boolean), base_power:act==="Passive"?0:Number(loader.$("skPower").value)||0, cost:act==="Passive"?"None (Passive)":loader.$("skCost").value.trim(), status_buildup:readKeyValueEditor("skStatus", { nonNegative: true }), stat_buffs:{flat:readKeyValueEditor("skFlat"),percent:readKeyValueEditor("skPct")} };
      const estimate = await draftCatalogEstimate("skill", original); const r = estimate.record;
      loader.$("skDangerRank").value=r.danger_rank; setSkillTagsFromText((r.tags||[]).join(", ")); loader.$("skMaxLvl").value=r.max_level; loader.$("skMilestone").value=r.milestone_evolution?.evolves_to||""; loader.$("skDmgTypes").value=(r.damage_types||[]).join(", "); loader.$("skPower").value=r.base_power; loader.$("skCost").value=r.cost; loader.$("skTrigger").value=r.effort_trigger||""; loader.$("skEffect").value=r.effect||""; fillKeyValueEditor("skFlat", r.stat_buffs?.flat || {}); fillKeyValueEditor("skPct", r.stat_buffs?.percent || {}); fillKeyValueEditor("skStatus", r.status_buildup || {});
      syncActVisibility(); panel.innerHTML=`<b class="text-amber-200">AI estimate: ${escapeHtml(r.danger_rank)}</b> · ${escapeHtml(estimate.confidence)} confidence · compared with ${estimate.peers.length} peers.<p class="mt-1 text-slate-400">${escapeHtml(estimate.rationale||"No rationale supplied.")}</p><p class="mt-1 text-[10px] text-slate-500">Fields are filled for review only. Save Skill when satisfied.</p>`;
      showToast("Skill estimate filled for review; nothing has been saved yet.", "success");
    } catch(err) { panel.textContent="AI estimate failed: "+(err.message||err); }
    finally { b.disabled=false; b.textContent="✦ AI estimate"; }
  });
  loader.$("btnSaveSkill").addEventListener("click", () => {
    const name = loader.$("skName").value.trim(); if (!name) { showToast("Enter a skill name.", "warn"); return; }
    try {
      const act = loader.$("skAct").value;
      const flat = act === "Active" ? {} : readKeyValueEditor("skFlat");
      const percent = act === "Active" ? {} : readKeyValueEditor("skPct");
      const statusBuildup = readKeyValueEditor("skStatus", { nonNegative: true });
      let resourceCost = {}; try { resourceCost = JSON.parse(loader.$("skResourceCost").value || "{}"); } catch (e) { throw new Error("Resource costs must be valid JSON."); }
      if (!resourceCost || typeof resourceCost !== "object" || Array.isArray(resourceCost) || Object.entries(resourceCost).some(([k,v]) => !["blood","soul","aura","mana","stamina"].includes(k) || !Number.isFinite(Number(v)) || Number(v) < 0)) throw new Error("Resource costs must use non-negative blood, soul, aura, mana, or stamina values.");
      resourceCost = Object.fromEntries(Object.entries(resourceCost).map(([k,v]) => [k,Number(v)]).filter(([,v]) => v > 0));
      const maxLvl = Number(loader.$("skMaxLvl").value) || 5, ms = loader.$("skMilestone").value.trim();
      const id = isNew ? name.toLowerCase().replace(/[^a-z0-9]+/g,"_").replace(/^_|_$/g,"") : sk.skill_id;
      pushUndoSnapshot(isNew ? "New Skill" : "Edit Skill");
      const updated = {
        skill_id: id, name, tags: loader.$("skTags").value.split(",").map(s=>s.trim()).filter(Boolean),
        activation: act, learning_rank: loader.$("skRank").value, danger_rank: loader.$("skDangerRank").value, prime_example: !!sk.prime_example,
        innate_note: loader.$("skRank").value === "Innate Only" ? "Cannot be learned by effort without skill-steal or mimicry magic." : "",
        max_level: maxLvl, milestone_evolution: ms ? { at_level: maxLvl, evolves_to: ms } : null,
        effort_trigger: loader.$("skTrigger").value.trim() || null, prerequisites: sk.prerequisites || [],
        effect: loader.$("skEffect").value.trim(),
        damage_types: act === "Passive" ? [] : loader.$("skDmgTypes").value.split(",").map(s=>s.trim()).filter(Boolean),
        base_power: act === "Passive" ? 0 : Number(loader.$("skPower").value) || 0,
        cost: act === "Passive" ? "None (Passive)" : loader.$("skCost").value.trim(),
        resource_cost: act === "Passive" ? {} : resourceCost,
        status_buildup: statusBuildup, stat_buffs: { flat, percent }
      };
      if (isNew) state.skills.push(updated); else Object.assign(sk, updated);
      state.selectedSkillId = id; saveStateLocal(); closeModal(); renderAll(); showToast(`Saved skill "${name}".`, "success");
    } catch (err) { showToast(err.message || "Review the skill bonus values.", "error"); }
  });
}

function openEquipModal(existing = null) {
  const isNew = !existing;
  const eq = existing || { equip_id: "", name: "", slot: "Weapon", danger_rank: "F-Low", damage_types: ["Physical - Slash"], physical_damage: 25, elemental_damage: {}, status_buildup: {}, defense_bonuses: {}, notes: "" };
  openModal(isNew ? "+ New Equipment" : `Edit Equipment: ${eq.name}`, `
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
      <div><label class="block text-slate-400 mb-1">Item Name${ollamaMiniBtnHtml("eqNameAi", "Invent an item name with Ollama")}</label><input id="eqName" type="text" value="${escapeHtml(eq.name)}" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" /></div>
      <div><label class="block text-slate-400 mb-1">Slot</label><select id="eqSlot" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100">${EQUIP_SLOTS.map(s=>`<option value="${s}" ${eq.slot===s?"selected":""}>${s}</option>`).join("")}</select></div>
    </div>
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
      <div><div class="flex items-center justify-between gap-1 mb-1"><label class="block text-slate-400">Danger Rank / Power Band</label><button id="btnEquipPowerEstimate" class="px-1.5 py-0.5 rounded border border-amber-400/40 bg-amber-500/10 text-amber-200 text-[10px]" title="Estimate the full equipment record from the three nearest catalogue peers">✦ AI estimate</button></div><select id="eqDangerRank" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100">${window.ASCEND_RULES.DANGER_RANKS.flatMap(r => window.ASCEND_RULES.DANGER_BANDS.map(b => `${r}-${b}`)).map(r => `<option value="${r}" ${window.ASCEND_RULES.dangerBandKey(eq.danger_rank || "F-Low")===r?"selected":""}>${r}</option>`).join("")}</select></div>
    </div>
    <div id="eqEstimateStatus" class="hidden text-xs px-2.5 py-2 rounded bg-[#111827] border border-amber-400/20 text-slate-300"></div>
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
      <div><label class="block text-slate-400 mb-1">Damage Types (comma-sep)</label><input id="eqDmg" type="text" value="${escapeHtml((eq.damage_types||[]).join(", "))}" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" /></div>
      <div><label class="block text-slate-400 mb-1">Physical Damage</label><input id="eqPhy" type="number" value="${eq.physical_damage||0}" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" /></div>
    </div>
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-2.5 text-xs">
      ${keyValueEditorHtml("eqDef", "Defense bonuses", "Pick a defense and enter the flat bonus granted by this item.", eq.defense_bonuses || {})}
      ${keyValueEditorHtml("eqEle", "Elemental damage", "Pick an element and enter its damage contribution.", eq.elemental_damage || {})}
      ${keyValueEditorHtml("eqStatus", "Status buildup", "Pick a status effect and enter its buildup amount.", eq.status_buildup || {})}
    </div>
    <div class="text-xs"><label class="block text-slate-400 mb-1">Notes${ollamaMiniBtnHtml("eqNotesAi", "Write item notes with Ollama")}</label><textarea id="eqNotes" rows="2" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100">${escapeHtml(eq.notes)}</textarea></div>
    <div class="flex justify-end gap-2"><button id="btnCancelModal" class="px-3 py-1.5 rounded-lg border border-[#2f3b56] text-slate-300 text-xs">Cancel</button><button id="btnSaveEquip" class="px-4 py-1.5 rounded-lg bg-amber-500/25 border border-amber-400/50 text-amber-100 font-semibold text-xs">Save Item</button></div>
  `);
  ["eqDef", "eqEle", "eqStatus"].forEach(bindKeyValueEditor);
  loader.$("btnCancelModal").addEventListener("click", closeModal);
  bindOllamaField("eqNameAi", "eqName", () => `Invent ONE short evocative equipment item name (2-4 words) for a creature bestiary item in slot "${loader.$("eqSlot").value}" with damage types "${loader.$("eqDmg").value}". Reply with the name only as text.`);
  bindOllamaField("eqNotesAi", "eqNotes", () => `Write concise bestiary equipment notes (1-2 sentences, practical + flavorful) for item "${loader.$("eqName").value.trim()}", slot "${loader.$("eqSlot").value}", damage types "${loader.$("eqDmg").value}", physical damage ${loader.$("eqPhy").value}, defense bonuses "${JSON.stringify(readKeyValueEditor("eqDef"))}".`);
  loader.$("btnEquipPowerEstimate").addEventListener("click", async () => {
    const b=loader.$("btnEquipPowerEstimate"), panel=loader.$("eqEstimateStatus"); b.disabled=true; b.textContent="Estimating…"; panel.classList.remove("hidden"); panel.textContent="Comparing with the three nearest catalogue items…";
    try {
      const original={...JSON.parse(JSON.stringify(eq)),equip_id:isNew?loader.$("eqName").value.trim().toLowerCase().replace(/[^a-z0-9]+/g,"_"):eq.equip_id,name:loader.$("eqName").value.trim(),slot:loader.$("eqSlot").value,danger_rank:loader.$("eqDangerRank").value,damage_types:loader.$("eqDmg").value.split(",").map(x=>x.trim()).filter(Boolean),physical_damage:Number(loader.$("eqPhy").value)||0,defense_bonuses:readKeyValueEditor("eqDef"),elemental_damage:readKeyValueEditor("eqEle", { nonNegative: true }),status_buildup:readKeyValueEditor("eqStatus", { nonNegative: true }),notes:loader.$("eqNotes").value.trim()};
      const estimate=await draftCatalogEstimate("equipment",original); const r=estimate.record;
      loader.$("eqDangerRank").value=r.danger_rank; loader.$("eqDmg").value=(r.damage_types||[]).join(", "); loader.$("eqPhy").value=r.physical_damage; fillKeyValueEditor("eqDef", r.defense_bonuses || {}); fillKeyValueEditor("eqEle", r.elemental_damage || {}); fillKeyValueEditor("eqStatus", r.status_buildup || {}); loader.$("eqNotes").value=r.notes||"";
      panel.innerHTML=`<b class="text-amber-200">AI estimate: ${escapeHtml(r.danger_rank)}</b> · ${escapeHtml(estimate.confidence)} confidence · compared with ${estimate.peers.length} peers.<p class="mt-1 text-slate-400">${escapeHtml(estimate.rationale||"No rationale supplied.")}</p><p class="mt-1 text-[10px] text-slate-500">Fields are filled for review only. Save Item when satisfied.</p>`;
      showToast("Equipment estimate filled for review; nothing has been saved yet.", "success");
    } catch(err) { panel.textContent="AI estimate failed: "+(err.message||err); }
    finally { b.disabled=false; b.textContent="✦ AI estimate"; }
  });
  loader.$("btnSaveEquip").addEventListener("click", () => {
    const name = loader.$("eqName").value.trim(); if (!name) return;
    try {
      const defB = readKeyValueEditor("eqDef"), eleD = readKeyValueEditor("eqEle", { nonNegative: true }), statB = readKeyValueEditor("eqStatus", { nonNegative: true });
      const id = isNew ? name.toLowerCase().replace(/[^a-z0-9]+/g,"_") : eq.equip_id;
      pushUndoSnapshot(isNew ? "New Equip" : "Edit Equip");
      const upd = { equip_id: id, name, slot: loader.$("eqSlot").value, danger_rank: loader.$("eqDangerRank").value, damage_types: loader.$("eqDmg").value.split(",").map(s=>s.trim()).filter(Boolean), physical_damage: Number(loader.$("eqPhy").value)||0, elemental_damage: eleD, status_buildup: statB, defense_bonuses: defB, notes: loader.$("eqNotes").value.trim() };
      if (isNew) state.equipment.push(upd); else Object.assign(eq, upd);
      state.selectedEquipId = id; saveStateLocal(); closeModal(); renderAll(); showToast(`Saved "${name}".`, "success");
    } catch (e) { showToast(e.message || "Review the equipment bonus values.", "error"); }
  });
}

function openInsertBetweenModal(evo) {
  const src = getCreature(evo.source_species), tgt = getCreature(evo.target_species);
  const mid = Number(((Number(src.tier)+Number(tgt.tier))/2).toFixed(1));
  const safeMid = mid === Number(src.tier) ? Number((Number(src.tier)+0.5).toFixed(1)) : mid;
  openModal(`Insert Between: ${evo.source_species} → ${evo.target_species}`, `
    <div class="bg-amber-500/10 border border-amber-400/40 rounded-lg p-3 text-xs text-amber-200"><b>Auto-wiring notice:</b> Remember to <b>Review ${escapeHtml(tgt.species)}'s requirements.</b></div>
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3"><div><label class="block text-xs text-slate-400 mb-1">New Intermediate Species</label><input id="insName" type="text" class="w-full px-3 py-2 rounded-lg bg-[#0b0d12] border border-[#2d3852] text-slate-100" /></div><div><label class="block text-xs text-slate-400 mb-1">Rarity</label><select id="insRarity" class="w-full px-3 py-2 rounded-lg bg-[#0b0d12] border border-[#2d3852] text-slate-100">${RARITY_OPTIONS.map(r=>`<option value="${r}">${r}</option>`).join("")}</select></div></div>
    <label class="flex items-center gap-2 text-xs text-slate-200"><input id="insShiftToggle" type="checkbox" /> Shift higher tiers +1 (default OFF: Tier ${safeMid})</label>
    <div class="flex justify-end gap-2"><button id="btnCancelModal" class="px-3 py-1.5 rounded-lg border border-[#2f3b56] text-slate-300 text-xs">Cancel</button><button id="btnConfirmInsert" class="px-4 py-1.5 rounded-lg bg-emerald-500/25 border border-emerald-400/50 text-emerald-100 font-semibold text-xs">Insert Monster</button></div>
  `);
  loader.$("btnCancelModal").addEventListener("click", closeModal);
  loader.$("btnConfirmInsert").addEventListener("click", () => {
    const newName = loader.$("insName").value.trim();
    if (!newName) { showToast("Enter a species name.", "warn"); return; }
    if (getCreature(newName)) { showToast(`A species named "${newName}" already exists.`, "error"); return; }
    const doShift = loader.$("insShiftToggle").checked; pushUndoSnapshot("Insert");
    let newTier = safeMid;
    if (doShift) { newTier = Number(tgt.tier); const q = [tgt.species], seen = new Set(); while (q.length) { const s = q.shift(); if (seen.has(s)) continue; seen.add(s); const c = getCreature(s); if (c) c.tier = Number((Number(c.tier)+1).toFixed(1)); getOutgoingPaths(s).forEach(p=>q.push(p.target_species)); } }
    const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g,"_");
    state.creatures.push({ ...JSON.parse(JSON.stringify(src)), species: newName, names: { en: newName, jp: "" }, prime_example: false, appearance: "", tier: newTier, rarity: loader.$("insRarity").value, flavor_bio: `Intermediate Tier ${newTier} species bridging ${src.species} and ${tgt.species}.`, images: [], variants: [] });
    const oldTgt = evo.target_species; evo.target_species = newName; evo.node_id = `${slug(src.species)}_to_${slug(newName)}`;
    state.evolutions.push({ ...JSON.parse(JSON.stringify(evo)), node_id: `${slug(newName)}_to_${slug(oldTgt)}`, source_species: newName, target_species: oldTgt, evolution_lore: `${newName} evolves into ${oldTgt}.`, alternative_evolutions: [] });
    const p1 = state.nodePositions[src.species]||{x:100,y:100}, p2 = state.nodePositions[oldTgt]||{x:350,y:100};
    state.nodePositions[newName] = { x: Math.round((p1.x+p2.x)/2), y: Math.round((p1.y+p2.y)/2) };
    state.edgeAnimate = true;
    closeModal(); selectSpecies(newName); showToast(`Inserted ${newName}. Review ${oldTgt}'s requirements.`, "warn");
  });
}

// --- Rearrange evolutions: right-click an edge to rewire / move a species in / delete ---
function uniquePathNodeId(src, tgt) {
  const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, "_");
  let id = `${slug(src)}_to_${slug(tgt)}`, n = 2;
  while (state.evolutions.some(e => e.node_id === id)) id = `${slug(src)}_to_${slug(tgt)}_${n++}`;
  return id;
}
function syncAlternativesOnRemove(removed) {
  state.evolutions.forEach(e => {
    if (e !== removed && e.source_species === removed.source_species && Array.isArray(e.alternative_evolutions)) {
      e.alternative_evolutions = e.alternative_evolutions.filter(a => a !== removed.target_species);
    }
  });
}
function syncAlternativesOnAdd(added) {
  state.evolutions.forEach(e => {
    if (e !== added && e.source_species === added.source_species && Array.isArray(e.alternative_evolutions) && !e.alternative_evolutions.includes(added.target_species)) {
      e.alternative_evolutions.push(added.target_species);
    }
  });
}
function shiftLineageTiers(rootSp) {
  const q = [rootSp], seen = new Set();
  while (q.length) {
    const s = q.shift(); if (seen.has(s)) continue; seen.add(s);
    const c = getCreature(s);
    if (c) c.tier = Number((Number(c.tier) + 1).toFixed(1));
    getOutgoingPaths(s).forEach(p => q.push(p.target_species));
  }
}
function openEdgeMenu(ev, evo) {
  closeEdgeMenu();
  const idx = state.evolutions.indexOf(evo);
  const menu = document.createElement("div");
  menu.id = "edgeMenu";
  menu.className = "fixed z-50 min-w-44 rounded-xl bg-[#151b29] border border-[#2f3b56] shadow-2xl p-1.5 space-y-1";
  menu.style.left = Math.min(ev.clientX, window.innerWidth - 200) + "px";
  menu.style.top = Math.min(ev.clientY, window.innerHeight - 150) + "px";
  const items = [
    { label: "&#8646; Rewire Path&hellip;", fn: () => startRewirePick(idx, "source") },
    { label: "&#11014; Move Species Into Path&hellip;", fn: () => openMoveSpeciesIntoPathModal(idx) },
    { label: "&#10010; Insert NEW Species&hellip;", fn: () => openInsertBetweenModal(evo) },
    { label: "&#128465; Delete Path", fn: () => openDeletePathModal(idx) }
  ];
  menu.innerHTML = `<div class="px-2 py-1 text-[10px] uppercase tracking-wider text-slate-500 truncate">${escapeHtml(evo.source_species)} &rarr; ${escapeHtml(evo.target_species)}</div>` +
    items.map((a, i) => `<button class="edge-menu-item w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-[#1d2740]" data-i="${i}">${a.label}</button>`).join("");
  document.body.appendChild(menu);
  menu.querySelectorAll(".edge-menu-item").forEach(btn => btn.addEventListener("click", () => { closeEdgeMenu(); items[Number(btn.dataset.i)].fn(); }));
  setTimeout(() => document.addEventListener("pointerdown", edgeMenuOutside, { once: true }), 0);
}
function edgeMenuOutside(e) { if (!e.target.closest("#edgeMenu")) closeEdgeMenu(); }
function closeEdgeMenu() { const m = document.getElementById("edgeMenu"); if (m) m.remove(); }

function startRewirePick(idx, stage) {
  const evo = state.evolutions[idx];
  if (!evo) return;
  state.rewireCtx = { idx, stage, src: null, tgt: null, fixed: stage === "source" ? evo.target_species : evo.source_species };
  applyRewireDim();
  showRewireCancelChip();
  showToast(stage === "source" ? `Rewire: click the NEW SOURCE for the path into ${evo.target_species} (Esc cancels).` : `Rewire: click the NEW TARGET for the path from ${evo.source_species} (Esc cancels).`, "info");
}
function rewireCycleCandidates() {
  const ctx = state.rewireCtx;
  return new Set(state.creatures.map(c => c.species).filter(sp => window.ASCEND_RULES.wouldCreateCycle(state.evolutions, ctx.stage === "source" ? sp : ctx.fixed, ctx.stage === "source" ? ctx.fixed : sp)));
}
function applyRewireDim() {
  const bad = rewireCycleCandidates();
  document.querySelectorAll("#nodesLayer .web-node").forEach(el => {
    const sp = el.dataset.species;
    el.classList.toggle("rewire-dim", state.rewireCtx && bad.has(sp));
    el.classList.toggle("rewire-pick", !!state.rewireCtx && !bad.has(sp));
  });
}
function clearRewireCtx() {
  state.rewireCtx = null;
  document.querySelectorAll("#nodesLayer .web-node").forEach(el => el.classList.remove("rewire-dim", "rewire-pick"));
  const chip = document.getElementById("rewireCancelChip");
  if (chip) chip.remove();
}
function rewirePickNode(sp) {
  const ctx = state.rewireCtx;
  if (!ctx) return;
  if (rewireCycleCandidates().has(sp)) { showToast("That target would create an evolution cycle — pick another species.", "error"); return; }
  if (ctx.stage === "source") {
    if (sp === ctx.fixed) { showToast("Source and target must differ.", "warn"); return; }
    ctx.src = sp; ctx.stage = "target"; ctx.fixed = sp;
    applyRewireDim();
    showToast(`New source: ${sp}. Now click the TARGET species (Esc cancels).`, "info");
    return;
  }
  if (sp === ctx.fixed) { showToast("Source and target must differ.", "warn"); return; }
  const tgt = sp;
  clearRewireCtx();
  openRewireModal(ctx.idx, ctx.src, tgt);
}
function showRewireCancelChip() {
  if (document.getElementById("rewireCancelChip")) return;
  const chip = document.createElement("button");
  chip.id = "rewireCancelChip";
  chip.className = "fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-3 py-1.5 rounded-full bg-rose-500/20 border border-rose-400/50 text-rose-200 text-xs";
  chip.textContent = "Cancel rewire (Esc)";
  chip.addEventListener("click", () => { clearRewireCtx(); showToast("Rewire cancelled.", "info"); });
  document.body.appendChild(chip);
}

function openRewireModal(idx, newSrc, newTgt) {
  const evo = state.evolutions[idx];
  if (!evo) return;
  const src = getCreature(newSrc), tgt = getCreature(newTgt);
  if (!src || !tgt) { showToast("Species not found.", "error"); return; }
  if (window.ASCEND_RULES.wouldCreateCycle(state.evolutions, newSrc, newTgt)) { showToast("That rewiring would create an evolution cycle — cancelled.", "error"); return; }
  const inversion = Number(src.tier) >= Number(tgt.tier);
  const fixedTier = Number((Number(src.tier) + 1).toFixed(1));
  const req = evo.requirements ? JSON.stringify(evo.requirements) : "";
  openModal(`Rewire Path: ${evo.source_species} &rarr; ${evo.target_species}`, `
    <div class="text-xs space-y-1 rounded-lg bg-[#0d111a] border border-[#2d3852] p-3">
      <div class="text-slate-400">Before: <b class="text-slate-200">${escapeHtml(evo.source_species)} &rarr; ${escapeHtml(evo.target_species)}</b> (Tier ${src ? getCreature(evo.source_species)?.tier ?? "?" : "?"} &rarr; ${getCreature(evo.target_species)?.tier ?? "?"})</div>
      <div class="text-emerald-300">After: <b>${escapeHtml(newSrc)} &rarr; ${escapeHtml(newTgt)}</b> (Tier ${src.tier} &rarr; <span id="rwTierPreview">${tgt.tier}</span>)</div>
      ${req ? `<div class="text-slate-500">Requirements carried over: <code class="text-[10px]">${escapeHtml(req)}</code></div>` : ""}
    </div>
    ${inversion ? `<div class="bg-amber-500/10 border border-amber-400/40 rounded-lg p-2.5 text-xs text-amber-200">Tier inversion detected (${src.tier} &rarr; ${tgt.tier}). Auto-fix: target tier bumped to ${fixedTier} &mdash; adjust below if needed.</div>` : ""}
    <div class="grid grid-cols-2 gap-3 text-xs">
      <div><label class="block text-slate-400 mb-1">Target tier</label><input id="rwTier" type="number" step="0.5" min="1" value="${inversion ? fixedTier : tgt.tier}" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" /></div>
      <div class="flex items-end"><label class="flex items-center gap-2 text-slate-200"><input id="rwShift" type="checkbox" /> Shift target lineage +1</label></div>
    </div>
    <div><label class="block text-xs text-slate-400 mb-1">Evolution lore</label><textarea id="rwLore" rows="2" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100 text-xs">${escapeHtml(`${newSrc} matures into ${newTgt}.`)}</textarea></div>
    <div class="flex flex-wrap justify-end gap-2">
      <button id="rwOllama" class="px-3 py-1.5 rounded-lg border border-purple-400/40 bg-purple-500/10 text-purple-200 text-xs">&#10022; Regenerate lore with Ollama</button>
      <button id="btnCancelModal" class="px-3 py-1.5 rounded-lg border border-[#2f3b56] text-slate-300 text-xs">Cancel</button>
      <button id="btnConfirmRewire" class="px-4 py-1.5 rounded-lg bg-emerald-500/25 border border-emerald-400/50 text-emerald-100 font-semibold text-xs">Apply Rewire</button>
    </div>
  `);
  showRewireCancelChip();
  loader.$("btnCancelModal").addEventListener("click", () => { closeModal(); });
  loader.$("rwTier").addEventListener("input", () => { const p = loader.$("rwTierPreview"); if (p) p.textContent = loader.$("rwTier").value; });
  loader.$("rwOllama").addEventListener("click", async () => {
    const btn = loader.$("rwOllama");
    btn.disabled = true; btn.textContent = "Consulting model…";
    try {
      const out = await ollamaChatText(`Write a single evocative sentence (max 30 words) of evolution lore for a creature bestiary: "${newSrc}" evolves into "${newTgt}". Reply with ONLY that sentence — no quotes, no markdown.`);
      if (out) loader.$("rwLore").value = out;
      else throw new Error("model returned an empty response");
    } catch (err) { showToast(`Ollama lore failed: ${err.message}`, "error"); }
    btn.disabled = false; btn.innerHTML = "&#10022; Regenerate lore with Ollama";
  });
  loader.$("btnConfirmRewire").addEventListener("click", () => {
    const e2 = state.evolutions[idx];
    if (!e2) { closeModal(); return; }
    pushUndoSnapshot("Rewire Path");
    const oldSrc = e2.source_species, oldTgt = e2.target_species;
    syncAlternativesOnRemove(e2);
    e2.source_species = newSrc; e2.target_species = newTgt;
    e2.node_id = uniquePathNodeId(newSrc, newTgt);
    e2.evolution_lore = loader.$("rwLore").value.trim() || `${newSrc} matures into ${newTgt}.`;
    const newTier = Number(loader.$("rwTier").value);
    if (newTier >= 1 && newTier !== Number(tgt.tier)) tgt.tier = Number(newTier.toFixed(1));
    if (loader.$("rwShift").checked) shiftLineageTiers(newTgt);
    syncAlternativesOnAdd(e2);
    state.trajectories.push({ t: new Date().toISOString(), label: "Rewire Path", detail: `${oldSrc}→${oldTgt} became ${newSrc}→${newTgt}` });
    state.edgeAnimate = true;
    if (lineageCache instanceof Map) lineageCache.clear();
    saveStateLocal(); closeModal(); renderAll();
    showToast(`Path rewired: ${newSrc} → ${newTgt}.`, "success");
  });
}

function openMoveSpeciesIntoPathModal(idx) {
  const evo = state.evolutions[idx];
  if (!evo) return;
  const candidates = state.creatures.map(c => c.species).filter(s => s !== evo.source_species && s !== evo.target_species);
  openModal(`Move Species Into Path: ${evo.source_species} &rarr; ${evo.target_species}`, `
    <div class="text-xs text-slate-400 rounded-lg bg-[#0d111a] border border-[#2d3852] p-3">The chosen species is <b>moved</b>: its current incoming/outgoing paths are removed and it is wired <b class="text-slate-200">${escapeHtml(evo.source_species)} &rarr; SPECIES &rarr; ${escapeHtml(evo.target_species)}</b>.</div>
    <div><label class="block text-xs text-slate-400 mb-1">Species to move</label><select id="mvSpecies" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100 text-xs">${candidates.map(s => `<option value="${escapeHtml(s)}">${escapeHtml(s)} (Tier ${getCreature(s).tier})</option>`).join("")}</select></div>
    <label class="flex items-center gap-2 text-xs text-slate-200"><input id="mvShift" type="checkbox" /> Shift ${escapeHtml(evo.target_species)}'s lineage +1</label>
    <div class="flex justify-end gap-2"><button id="btnCancelModal" class="px-3 py-1.5 rounded-lg border border-[#2f3b56] text-slate-300 text-xs">Cancel</button><button id="btnConfirmMove" class="px-4 py-1.5 rounded-lg bg-emerald-500/25 border border-emerald-400/50 text-emerald-100 font-semibold text-xs">Move Species</button></div>
  `);
  loader.$("btnCancelModal").addEventListener("click", closeModal);
  loader.$("btnConfirmMove").addEventListener("click", () => {
    const m = loader.$("mvSpecies").value;
    const mv = getCreature(m);
    if (!mv) { showToast("Species not found.", "error"); return; }
    const e2 = state.evolutions[idx];
    if (!e2) { closeModal(); return; }
    if (window.ASCEND_RULES.wouldCreateCycle(state.evolutions.filter(x => x !== e2), e2.source_species, m) || window.ASCEND_RULES.wouldCreateCycle(state.evolutions.filter(x => x !== e2), m, e2.target_species)) {
      showToast("That move would create an evolution cycle — cancelled.", "error"); return;
    }
    pushUndoSnapshot("Move Species Into Path");
    const a = e2.source_species, b = e2.target_species;
    syncAlternativesOnRemove(e2);
    state.evolutions = state.evolutions.filter(x => x !== e2);
    state.evolutions.filter(x => x.source_species === m || x.target_species === m).forEach(x => syncAlternativesOnRemove(x));
    state.evolutions = state.evolutions.filter(x => x.source_species !== m && x.target_species !== m);
    const e1 = { ...JSON.parse(JSON.stringify(e2)), node_id: uniquePathNodeId(a, m), source_species: a, target_species: m, evolution_lore: `${a} matures into ${m}.`, alternative_evolutions: [] };
    const e2n = { ...JSON.parse(JSON.stringify(e2)), node_id: uniquePathNodeId(m, b), source_species: m, target_species: b, evolution_lore: `${m} evolves into ${b}.`, alternative_evolutions: [] };
    state.evolutions.push(e1, e2n);
    syncAlternativesOnAdd(e1); syncAlternativesOnAdd(e2n);
    if (loader.$("mvShift").checked) shiftLineageTiers(b);
    const p1 = state.nodePositions[a] || { x: 100, y: 100 }, p2 = state.nodePositions[b] || { x: 350, y: 100 };
    state.nodePositions[m] = { x: Math.round((p1.x + p2.x) / 2), y: Math.round((p1.y + p2.y) / 2) };
    state.trajectories.push({ t: new Date().toISOString(), label: "Move Species Into Path", detail: `${m} moved between ${a}→${b}` });
    state.edgeAnimate = true;
    if (lineageCache instanceof Map) lineageCache.clear();
    saveStateLocal(); closeModal(); renderAll(); selectSpecies(m);
    showToast(`${m} now sits between ${a} and ${b}. Review requirements.`, "success");
  });
}

function openDeletePathModal(idx) {
  const evo = state.evolutions[idx];
  if (!evo) return;
  openModal(`Delete Path: ${evo.source_species} &rarr; ${evo.target_species}`, `
    <div class="text-xs text-slate-300 rounded-lg bg-rose-500/10 border border-rose-400/40 p-3">Remove the evolution path <b>${escapeHtml(evo.source_species)} &rarr; ${escapeHtml(evo.target_species)}</b>? The species themselves stay; ${escapeHtml(evo.target_species)} may become unreachable (Data Health will flag it).</div>
    <div class="flex justify-end gap-2"><button id="btnCancelModal" class="px-3 py-1.5 rounded-lg border border-[#2f3b56] text-slate-300 text-xs">Cancel</button><button id="btnConfirmDeletePath" class="px-4 py-1.5 rounded-lg bg-rose-500/25 border border-rose-400/50 text-rose-100 font-semibold text-xs">Delete Path</button></div>
  `);
  loader.$("btnCancelModal").addEventListener("click", closeModal);
  loader.$("btnConfirmDeletePath").addEventListener("click", () => {
    pushUndoSnapshot("Delete Path");
    syncAlternativesOnRemove(evo);
    state.evolutions = state.evolutions.filter(x => x !== evo);
    state.trajectories.push({ t: new Date().toISOString(), label: "Delete Path", detail: `${evo.source_species}→${evo.target_species} removed` });
    state.edgeAnimate = true;
    if (lineageCache instanceof Map) lineageCache.clear();
    saveStateLocal(); closeModal(); renderAll();
    showToast("Path deleted (undoable).", "success");
  });
}

function openAddRootModal() {
  const roots = getAllRoots();
  openModal("Add New Root Below (Tier 1 Only)", `
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3"><div><label class="block text-xs text-slate-400 mb-1">New Tier 1 Root</label><input id="rootName" type="text" class="w-full px-3 py-2 rounded-lg bg-[#0b0d12] border border-[#2d3852] text-slate-100" /></div><div><label class="block text-xs text-slate-400 mb-1">Link Below Root (Optional)</label><select id="rootExisting" class="w-full px-3 py-2 rounded-lg bg-[#0b0d12] border border-[#2d3852] text-slate-100"><option value="">Standalone Root</option>${roots.map(r=>`<option value="${escapeHtml(r)}">${escapeHtml(r)}</option>`).join("")}</select></div></div>
    <label class="flex items-center gap-2 text-xs text-slate-200"><input id="rootShiftToggle" type="checkbox" checked /> Shift linked branch +1</label>
    <div class="flex justify-end gap-2"><button id="btnCancelModal" class="px-3 py-1.5 rounded-lg border border-[#2f3b56] text-slate-300 text-xs">Cancel</button><button id="btnConfirmRoot" class="px-4 py-1.5 rounded-lg bg-emerald-500/25 border border-emerald-400/50 text-emerald-100 font-semibold text-xs">Create Tier 1 Root</button></div>
  `);
  loader.$("btnCancelModal").addEventListener("click", closeModal);
  loader.$("btnConfirmRoot").addEventListener("click", () => {
    const name = loader.$("rootName").value.trim(), existing = loader.$("rootExisting").value;
    if (!name) { showToast("Enter a species name.", "warn"); return; }
    if (getCreature(name)) { showToast(`A species named "${name}" already exists.`, "error"); return; }
    pushUndoSnapshot("New Root");
    const base = state.creatures[0];
    state.creatures.push({ ...JSON.parse(JSON.stringify(base)), species: name, names: { en: name, jp: "" }, prime_example: false, appearance: "", tier: 1, flavor_bio: `Foundational Tier 1 ${name}.`, images: [], variants: [] });
    if (existing) {
      if (loader.$("rootShiftToggle").checked) { const q = [existing], seen = new Set(); while (q.length) { const s = q.shift(); if (seen.has(s)) continue; seen.add(s); const c = getCreature(s); if (c) c.tier = Number((Number(c.tier)+1).toFixed(1)); getOutgoingPaths(s).forEach(p=>q.push(p.target_species)); } }
      state.evolutions.push({ ...JSON.parse(JSON.stringify(state.evolutions[0])), node_id: `${name.toLowerCase()}_to_${existing.toLowerCase()}`, source_species: name, target_species: existing, evolution_lore: `${name} matures into ${existing}.` });
    }
    computeAutoLayout(); closeModal(); selectSpecies(name);
  });
}

function openAddPathExistingModal(preSrc, preTgt) {
  const opts = state.creatures.map(c=>`<option value="${escapeHtml(c.species)}" ${c.species===preSrc?"selected":""}>${primeExampleMark(c)}${escapeHtml(c.species)} (T${c.tier})</option>`).join("");
  const optsT = state.creatures.map(c=>`<option value="${escapeHtml(c.species)}" ${c.species===preTgt?"selected":""}>${primeExampleMark(c)}${escapeHtml(c.species)} (T${c.tier})</option>`).join("");
  openModal("+ Add Path to Existing Creature", `<div class="grid grid-cols-2 gap-3"><div><label class="block text-xs text-slate-400 mb-1">Source</label><select id="apSource" class="w-full px-3 py-2 rounded-lg bg-[#0b0d12] border border-[#2d3852] text-slate-100">${opts}</select></div><div><label class="block text-xs text-slate-400 mb-1">Target</label><select id="apTarget" class="w-full px-3 py-2 rounded-lg bg-[#0b0d12] border border-[#2d3852] text-slate-100">${optsT}</select></div></div><div class="flex justify-end gap-2"><button id="btnCancelModal" class="px-3 py-1.5 rounded-lg border border-[#2f3b56] text-slate-300 text-xs">Cancel</button><button id="btnConfirmAddPath" class="px-4 py-1.5 rounded-lg bg-sky-500/25 border border-sky-400/50 text-sky-100 text-xs font-semibold">Add Path</button></div>`);
  loader.$("btnCancelModal").addEventListener("click", closeModal);
  loader.$("btnConfirmAddPath").addEventListener("click", () => {
    const src = loader.$("apSource").value, tgt = loader.$("apTarget").value;
    if (src === tgt) { showToast("Source and target must differ.", "warn"); return; }
    if (state.evolutions.some(e=>e.source_species===src && e.target_species===tgt)) { showToast("That path already exists.", "error"); return; }
    pushUndoSnapshot("Add Path");
    state.evolutions.push({ ...JSON.parse(JSON.stringify(state.evolutions[0])), node_id: `${src.toLowerCase()}_to_${tgt.toLowerCase()}`, source_species: src, target_species: tgt, evolution_lore: `${src} transforms into ${tgt}.` });
    closeModal(); selectSpecies(tgt);
  });
}

function openNewCreatureModal() {
  openModal("+ New Bestiary Creature", `<div class="grid grid-cols-3 gap-3 text-xs"><div><label class="block text-slate-400 mb-1">Name</label><input id="ncName" type="text" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" /></div><div><label class="block text-slate-400 mb-1">Tier (&ge;1)</label><input id="ncTier" type="number" min="1" step="0.1" value="1" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" /></div><div><label class="block text-slate-400 mb-1">Rarity</label><select id="ncRarity" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100">${RARITY_OPTIONS.map(r=>`<option value="${r}">${r}</option>`).join("")}</select></div></div><div class="flex justify-end gap-2"><button id="btnCancelModal" class="px-3 py-1.5 rounded-lg border border-[#2f3b56] text-slate-300 text-xs">Cancel</button><button id="btnConfirmNewCreature" class="px-4 py-1.5 rounded-lg bg-indigo-500/25 border border-indigo-400/50 text-indigo-100 text-xs font-semibold">Create</button></div>`);
  loader.$("btnCancelModal").addEventListener("click", closeModal);
  loader.$("btnConfirmNewCreature").addEventListener("click", () => {
    const name = loader.$("ncName").value.trim();
    if (!name) { showToast("Enter a species name.", "warn"); return; }
    if (getCreature(name)) { showToast(`A species named "${name}" already exists.`, "error"); return; }
    pushUndoSnapshot("New Creature");
    state.creatures.push({ ...JSON.parse(JSON.stringify(state.creatures[0])), species: name, names: { en: name, jp: "" }, prime_example: false, appearance: "", tier: Math.max(1, Number(loader.$("ncTier").value)||1), rarity: loader.$("ncRarity").value, flavor_bio: `A ${name} entry.`, images: [], variants: [], species_skills: [], proficiency_grants: [] });
    state.nodePositions[name] = { x: 100, y: 100 }; closeModal(); selectSpecies(name);
  });
}

function applySpeciesRename(c, newName) {
  const old = c.species;
  if (!newName || newName === old) return;
  c.species = newName;
  if (c.names && c.names.en === old) c.names.en = newName;
  state.evolutions.forEach(e => {
    if (e.source_species === old) e.source_species = newName;
    if (e.target_species === old) e.target_species = newName;
    if (Array.isArray(e.alternative_evolutions)) e.alternative_evolutions = e.alternative_evolutions.map(id => id);
  });
  if (state.nodePositions[old]) { state.nodePositions[newName] = state.nodePositions[old]; delete state.nodePositions[old]; }
  ["pinned", "recent", "selectedSet"].forEach(k => { if (Array.isArray(state[k])) state[k] = state[k].map(s => (s === old ? newName : s)); });
  if (state.selectedSpecies === old) state.selectedSpecies = newName;
  if (state.tinderLastApproved === old) state.tinderLastApproved = newName;
  ["promptSpeciesOverrides", "creatureVersions", "specimens", "dpoRejectedEdits"].forEach(key => {
    const map = state[key];
    if (map && Object.prototype.hasOwnProperty.call(map, old)) {
      if (!Object.prototype.hasOwnProperty.call(map, newName)) map[newName] = map[old];
      delete map[old];
    }
  });
  if (Array.isArray(state.promptContextHistory)) state.promptContextHistory.forEach(item => { if (item.species === old) item.species = newName; });
  if (Array.isArray(state.trainingJournal)) state.trainingJournal.forEach(item => { if (item.species === old) item.species = newName; });
  if (Array.isArray(state.specimenRecords)) state.specimenRecords.forEach(item => { if (item.species === old) item.species = newName; });
  if (Array.isArray(state.savedTeams)) state.savedTeams.forEach(team => {
    if (team.species === old) team.species = newName;
    else if (Array.isArray(team.species)) team.species = team.species.map(species => species === old ? newName : species);
  });
  if (Array.isArray(state.goldenSet)) state.goldenSet = state.goldenSet.map(item => item === old ? newName : item);
  if (lineageCache instanceof Map) { lineageCache.delete(old); }
}



const PROMPT_CONTEXT_FIELD_IDS={appearance:"ecAppearance",bio:"ecBio",full:"ecImagePrompt",portrait:"ecPortraitImagePrompt",detailed:"ecDetailedImagePrompt",analysis:"ecPowerEstimate"};
function promptContextProfilesForType(type){return [...(state.promptContextProfiles||[]),...createBuiltinPromptTaskPresets().filter(p=>p.type===type)];}
function promptProfileExportObject(){return {schema:1,profiles:(state.promptContextProfiles||[]).filter(p=>!p.builtin),settings:normalizePromptAspectSettings(state.promptAspectSettings),customAspects:state.promptCustomAspects||[],sourcePriority:normalizePromptSourcePriority(state.promptSourcePriority)};}
function downloadPromptContextJson(){const blob=new Blob([JSON.stringify(promptProfileExportObject(),null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="ascend-prompt-context-presets.json";document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);}
function promptContextPanelHtml(type,creature,scope){
  const profiles=promptContextProfilesForType(type),groups=[...new Set(PROMPT_CONTEXT_ASPECTS.map(x=>x.group))],cfg=promptSettingsFor(type,creature?.species,scope);
  const content=groups.map(group=>'<details open><summary class="text-[10px] text-slate-300 font-semibold">'+escapeHtml(group)+'</summary>'+PROMPT_CONTEXT_ASPECTS.filter(x=>x.group===group).map(a=>{
    const opts=PROMPT_CONTEXT_MODES.map(m=>'<option value="'+m.value+'" '+((cfg[a.key]||"ignore")===m.value?"selected":"")+'>'+m.label+'</option>').join("");
    const custom=a.custom?'<textarea data-custom-value="'+a.key+'" rows="2" class="w-full mt-1 px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100 text-[10px]" placeholder="Value for '+escapeHtml(a.label)+'">'+escapeHtml(creature?.prompt_context_custom?.[a.key]||"")+'</textarea>':"";
    return '<div class="py-1 border-b border-[#273046]" data-aspect-row="'+a.key+'"><div class="flex items-center justify-between gap-2"><label class="text-[10px] text-slate-300">'+escapeHtml(a.label)+'</label><div class="flex items-center gap-1"><select data-aspect-mode="'+a.key+'" class="px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100 text-[10px]">'+opts+'</select><button type="button" data-aspect-reset="'+a.key+'" class="px-1.5 py-1 rounded border border-[#2f3b56] text-slate-400 text-[10px]" title="Reset aspect">↺</button></div></div>'+custom+'</div>';
  }).join("")+'</details>').join("");
  return '<div class="rounded-lg border border-amber-400/20 bg-[#111827] p-3 space-y-2"><div class="flex justify-between items-center"><b class="text-amber-200 text-xs">'+escapeHtml(PROMPT_CONTEXT_TYPES[type])+' context</b><button type="button" data-context-close class="px-2 py-1 rounded border border-[#2f3b56] text-slate-300 text-[10px]">Close</button></div>'+
  '<p class="text-[10px] text-slate-400">Automatic = use when relevant · Influence = guide · Mention = state directly · Ignore = omit entirely.</p>'+
  '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2"><div><label class="text-[10px] text-slate-400">Scope</label><select data-context-scope class="w-full px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100 text-[10px]"><option value="shared" '+(scope==="shared"?"selected":"")+'>Shared defaults</option><option value="species" '+(scope==="species"?"selected":"")+'>This species only</option></select></div><div><label class="text-[10px] text-slate-400">Reusable profile / task</label><select data-profile-select class="w-full px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100 text-[10px]">'+profiles.map(p=>'<option value="'+escapeHtml(p.id)+'">'+escapeHtml(p.name)+'</option>').join("")+'</select></div></div>'+
  '<div class="flex flex-wrap gap-1"><button type="button" data-profile-apply class="px-2 py-1 rounded border border-amber-400/30 text-amber-100 text-[10px]">Apply</button><button type="button" data-profile-save class="px-2 py-1 rounded border border-[#2f3b56] text-slate-300 text-[10px]">Save as</button><button type="button" data-profile-rename class="px-2 py-1 rounded border border-[#2f3b56] text-slate-300 text-[10px]">Rename</button><button type="button" data-profile-delete class="px-2 py-1 rounded border border-rose-400/30 text-rose-200 text-[10px]">Delete</button></div>'+
  '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2"><div><label class="text-[10px] text-slate-400">Copy from prompt type</label><div class="flex gap-1"><select data-copy-type class="min-w-0 flex-1 px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100 text-[10px]">'+Object.keys(PROMPT_CONTEXT_TYPES).filter(k=>k!==type).map(k=>'<option value="'+k+'">'+escapeHtml(PROMPT_CONTEXT_TYPES[k])+'</option>').join("")+'</select><button type="button" data-copy-type-btn class="px-2 py-1 rounded border border-[#2f3b56] text-slate-300 text-[10px]">Copy</button></div></div><div><label class="text-[10px] text-slate-400">Copy from species</label><div class="flex gap-1"><input data-copy-species class="min-w-0 flex-1 px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100 text-[10px]" placeholder="Species name"><button type="button" data-copy-species-btn class="px-2 py-1 rounded border border-[#2f3b56] text-slate-300 text-[10px]">Copy</button></div></div></div>'+
  '<div><label class="text-[10px] text-slate-400">Conflict / source priority</label><select data-source-priority class="w-full px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100 text-[10px]"><option value="target_species">Target species data wins</option><option value="appearance_first">Appearance is anatomy authority</option><option value="most_specific">Prefer specific source; flag uncertainty</option></select></div>'+
  '<div><label class="text-[10px] text-slate-400">Species proficiency scope</label><select data-prof-scope class="w-full px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100 text-[10px]"><option value="inherited">Inherited + direct</option><option value="direct">Direct only</option></select></div>'+
  '<p data-context-summary class="text-[10px] text-slate-300"></p><p data-excluded class="text-[10px] text-rose-200"></p><input type="search" data-context-search class="w-full px-2.5 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100 text-[10px]" placeholder="Search aspects…">'+content+
  '<div class="rounded border border-[#2f3b56] p-2 space-y-1"><div class="text-[10px]">Add custom aspect</div><div class="flex flex-wrap gap-1"><input data-custom-name class="min-w-0 flex-1 px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100 text-[10px]" placeholder="Aspect name"><input data-custom-aliases class="min-w-0 flex-1 px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100 text-[10px]" placeholder="Aliases (comma-separated)"><button type="button" data-custom-add class="px-2 py-1 rounded border border-[#2f3b56] text-slate-300 text-[10px]">Add</button></div><p class="text-[9px] text-slate-500">Aliases accept older field names for the same value.</p></div>'+
  '<div class="rounded border border-[#2f3b56] p-2 space-y-1"><div class="text-[10px]">Batch apply to species</div><textarea data-batch-names rows="2" class="w-full px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100 text-[10px]" placeholder="Comma or line-separated species names"></textarea><div class="flex gap-1"><button type="button" data-batch-preview class="px-2 py-1 rounded border border-[#2f3b56] text-slate-300 text-[10px]">Preview & validate</button><button type="button" data-batch-apply disabled class="px-2 py-1 rounded border border-amber-400/30 text-amber-100 text-[10px]">Apply all</button></div><p data-batch-result class="text-[10px] text-slate-400"></p></div>'+
  '<div class="rounded border border-[#2f3b56] p-2 space-y-1"><div class="flex justify-between"><span class="text-[10px]">Exact generator preview</span><button type="button" data-preview class="px-2 py-1 rounded border border-[#2f3b56] text-slate-300 text-[10px]">Refresh</button></div><p data-warnings class="text-[10px] text-amber-200"></p><button type="button" data-mark-reviewed class="px-2 py-1 rounded border border-[#2f3b56] text-slate-300 text-[10px]">Mark source data reviewed today</button><pre data-preview-text class="hidden max-h-64 overflow-auto whitespace-pre-wrap break-words text-[9px] text-slate-300 bg-[#0b0d12] p-2 rounded"></pre></div>'+
  '<div class="rounded border border-[#2f3b56] p-2 space-y-1"><div class="flex justify-between"><span class="text-[10px]">Generation history</span><select data-history class="w-full px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100 text-[10px]"></select></div><div class="flex gap-1"><button type="button" data-history-compare class="px-2 py-1 rounded border border-[#2f3b56] text-slate-300 text-[10px]">Compare</button><button type="button" data-history-restore class="px-2 py-1 rounded border border-[#2f3b56] text-slate-300 text-[10px]">Restore output + settings</button></div><pre data-history-diff class="hidden max-h-40 overflow-auto whitespace-pre-wrap break-words text-[9px] text-slate-300 bg-[#0b0d12] p-2 rounded"></pre></div>'+
  '<div class="rounded border border-[#2f3b56] p-2 space-y-1"><div class="text-[10px]">Separate profile export / import</div><textarea data-profile-json rows="3" class="w-full px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100 text-[9px]" placeholder="Exported profile JSON or paste a package to import"></textarea><div class="flex gap-1 flex-wrap"><button type="button" data-export class="px-2 py-1 rounded border border-[#2f3b56] text-slate-300 text-[10px]">Export JSON</button><button type="button" data-download class="px-2 py-1 rounded border border-[#2f3b56] text-slate-300 text-[10px]">Download</button><button type="button" data-import class="px-2 py-1 rounded border border-amber-400/30 text-amber-100 text-[10px]">Import JSON</button></div></div>'+
  '<div class="flex justify-end"><button type="button" data-context-reset class="px-2 py-1 rounded border border-[#2f3b56] text-slate-300 text-[10px]">Reset this prompt defaults</button></div></div>';
}
function bindPromptContextPanel(buttonId,panelId,type,creature,readContext){
  const button=loader.$(buttonId),panel=loader.$(panelId);if(!button||!panel||button.dataset.contextBound)return;button.dataset.contextBound="1";
  let scope=state.promptPanelScopes?.[type]||"shared",batch=[];
  const fieldId=PROMPT_CONTEXT_FIELD_IDS[type],ctx=()=>typeof readContext==="function"?readContext():creature,sp=()=>ctx()?.species||creature?.species||"",cfg=()=>promptSettingsFor(type,sp(),scope);
  const profile=()=>promptContextProfilesForType(type).find(p=>p.id===panel.querySelector("[data-profile-select]")?.value);
  const summary=()=>{const count={mention:0,influence:0,auto:0,ignore:0},excluded=[];panel.querySelectorAll("[data-aspect-mode]").forEach(sel=>{const m=sel.value,a=PROMPT_CONTEXT_ASPECTS.find(x=>x.key===sel.dataset.aspectMode);if(a){count[m]=(count[m]||0)+1;if(m==="ignore")excluded.push(a.label);}});panel.querySelector("[data-context-summary]").textContent="Included "+(count.mention+count.influence+count.auto)+"/"+PROMPT_CONTEXT_ASPECTS.length+" · explicit "+count.mention+" · influence "+count.influence+" · automatic "+count.auto+" · ignored "+count.ignore+".";panel.querySelector("[data-excluded]").textContent="Excluded: "+(excluded.join(", ")||"none")+".";
  };
  const histories=()=>{const h=promptHistoryFor(type,sp()),sel=panel.querySelector("[data-history]");sel.innerHTML=h.map(x=>'<option value="'+escapeHtml(x.id)+'">'+escapeHtml(new Date(x.created_at).toLocaleString()+" · "+(x.target_field==="ecDefenseEstimate"?"Defense · ":x.target_field==="ecPowerEstimate"?"Rank · ":"")+x.output.slice(0,40))+'</option>').join("")||'<option value="">No generated versions yet</option>';};
  const refresh=()=>{panel.querySelectorAll("[data-aspect-mode]").forEach(sel=>sel.value=cfg()[sel.dataset.aspectMode]||"ignore");panel.querySelector("[data-source-priority]").value=state.promptSourcePriority?.[type]||"target_species";panel.querySelector("[data-prof-scope]").value=state.promptProficiencyScope?.[type]||"inherited";summary();histories();const warns=promptDataWarnings(ctx(),type);panel.querySelector("[data-warnings]").textContent=warns.join(" ")||"No required-source warnings detected.";};
  const render=()=>{
    panel.innerHTML=promptContextPanelHtml(type,creature,scope);refresh();
    panel.querySelector("[data-context-scope]").addEventListener("change",e=>{scope=e.target.value;state.promptPanelScopes[type]=scope;saveStateLocal();render();});
    panel.querySelectorAll("[data-aspect-mode]").forEach(sel=>sel.addEventListener("change",()=>{const k=sel.dataset.aspectMode;if(scope==="species"){state.promptSpeciesOverrides[sp()]=state.promptSpeciesOverrides[sp()]||{};state.promptSpeciesOverrides[sp()][type]=state.promptSpeciesOverrides[sp()][type]||{};state.promptSpeciesOverrides[sp()][type][k]=sel.value;}else state.promptAspectSettings[type][k]=sel.value;saveStateLocal();summary();}));
    panel.querySelectorAll("[data-aspect-reset]").forEach(btn=>btn.addEventListener("click",()=>{const k=btn.dataset.aspectReset;if(scope==="species"){const m=state.promptSpeciesOverrides[sp()]?.[type];if(m)delete m[k];}else state.promptAspectSettings[type][k]=PROMPT_CONTEXT_DEFAULTS[type]?.[k]||"ignore";refresh();saveStateLocal();}));
    panel.querySelectorAll("[data-custom-value]").forEach(input=>input.addEventListener("change",()=>{creature.prompt_context_custom=creature.prompt_context_custom||{};creature.prompt_context_custom[input.dataset.customValue]=input.value.trim();saveStateLocal();}));
    panel.querySelector("[data-mark-reviewed]").addEventListener("click",()=>{const record=getCreature(sp());if(!record){showToast("Species record not found.","error");return;}record.prompt_context_reviewed_at=new Date().toISOString();saveStateLocal();refresh();showToast(sp()+" source data marked reviewed.","success");});
    panel.querySelector("[data-source-priority]").addEventListener("change",e=>{state.promptSourcePriority[type]=e.target.value;saveStateLocal();});
    panel.querySelector("[data-prof-scope]").addEventListener("change",e=>{state.promptProficiencyScope[type]=e.target.value;saveStateLocal();});
    panel.querySelector("[data-context-search]").addEventListener("input",e=>{const q=e.target.value.trim().toLowerCase();panel.querySelectorAll("[data-aspect-row]").forEach(r=>r.style.display=!q||r.textContent.toLowerCase().includes(q)?"":"none");panel.querySelectorAll("details").forEach(g=>g.style.display=[...g.querySelectorAll("[data-aspect-row]")].some(r=>r.style.display!=="none")?"":"none");});
    panel.querySelector("[data-context-close]").addEventListener("click",()=>{panel.classList.add("hidden");button.setAttribute("aria-expanded","false");});
    panel.querySelector("[data-context-reset]").addEventListener("click",()=>{if(scope==="species"){if(state.promptSpeciesOverrides[sp()])delete state.promptSpeciesOverrides[sp()][type];}else state.promptAspectSettings[type]=createDefaultPromptAspectSettings()[type];refresh();saveStateLocal();});
    panel.querySelector("[data-profile-apply]").addEventListener("click",()=>{const p=profile();if(!p)return;if(p.type&&p.type!==type){showToast("Preset is for "+PROMPT_CONTEXT_TYPES[p.type]+".","warn");return;}promptProfileApplyToScope(p,type,sp(),scope);refresh();saveStateLocal();});
    panel.querySelector("[data-profile-save]").addEventListener("click",()=>{const name=window.prompt("Name this profile:");if(!name?.trim())return;const settings=clonePromptSettings(state.promptAspectSettings);settings[type]=Object.assign({},cfg());const p={id:"custom_"+Date.now().toString(36),name:name.trim().slice(0,80),builtin:false,settings};state.promptContextProfiles=[...(state.promptContextProfiles||[]).filter(x=>x.id!==p.id),p];saveStateLocal();render();panel.querySelector("[data-profile-select]").value=p.id;});
    panel.querySelector("[data-profile-rename]").addEventListener("click",()=>{const p=profile();if(!p||p.builtin){showToast("Built-ins cannot be renamed; use Save as.","info");return;}const name=window.prompt("Rename profile:",p.name);if(!name?.trim())return;p.name=name.trim().slice(0,80);saveStateLocal();render();panel.querySelector("[data-profile-select]").value=p.id;});
    panel.querySelector("[data-profile-delete]").addEventListener("click",()=>{const p=profile();if(!p||p.builtin){showToast("Built-ins cannot be deleted.","info");return;}state.promptContextProfiles=(state.promptContextProfiles||[]).filter(x=>x.id!==p.id);saveStateLocal();render();});
    panel.querySelector("[data-copy-type-btn]").addEventListener("click",()=>{const from=panel.querySelector("[data-copy-type]").value,source=promptSettingsFor(from,sp(),scope);if(scope==="species"){state.promptSpeciesOverrides[sp()]=state.promptSpeciesOverrides[sp()]||{};state.promptSpeciesOverrides[sp()][type]=Object.assign({},source);}else state.promptAspectSettings[type]=Object.assign({},source);refresh();saveStateLocal();});
    panel.querySelector("[data-copy-species-btn]").addEventListener("click",()=>{const name=panel.querySelector("[data-copy-species]").value.trim();if(!getCreature(name)){showToast("Species not found: "+name,"error");return;}state.promptSpeciesOverrides[sp()]=state.promptSpeciesOverrides[sp()]||{};state.promptSpeciesOverrides[sp()][type]=Object.assign({},promptSettingsFor(type,name,"species"));scope="species";state.promptPanelScopes[type]=scope;saveStateLocal();render();});
    panel.querySelector("[data-batch-preview]").addEventListener("click",()=>{batch=[...new Set(panel.querySelector("[data-batch-names]").value.split(/[,\n]/).map(x=>x.trim()).filter(Boolean))];const missing=batch.filter(x=>!getCreature(x));panel.querySelector("[data-batch-result]").textContent=(batch.length-missing.length)+" found; "+missing.length+" missing. "+(missing.length?"Correct names before applying.":"Ready to apply.");panel.querySelector("[data-batch-apply]").disabled=!batch.length||missing.length>0;});
    panel.querySelector("[data-batch-apply]").addEventListener("click",()=>{if(!batch.length||batch.some(x=>!getCreature(x))){showToast("Preview and validate the batch first.","warn");return;}const current=cfg();batch.forEach(name=>{state.promptSpeciesOverrides[name]=state.promptSpeciesOverrides[name]||{};state.promptSpeciesOverrides[name][type]=Object.assign({},current);});saveStateLocal();panel.querySelector("[data-batch-result]").textContent="Applied settings to "+batch.length+" species.";panel.querySelector("[data-batch-apply]").disabled=true;});
    panel.querySelector("[data-preview]").addEventListener("click",()=>{const c=ctx(),payload={prompt:promptTextForType(type,c),context:promptContextData(c,type),source_priority:state.promptSourcePriority[type],proficiency_scope:state.promptProficiencyScope[type]||"inherited"};const pre=panel.querySelector("[data-preview-text]");pre.textContent=JSON.stringify(payload,null,2);pre.classList.remove("hidden");});
    panel.querySelector("[data-history-compare]").addEventListener("click",()=>{const h=promptHistoryFor(type,sp()).find(x=>x.id===panel.querySelector("[data-history]").value);if(!h){showToast("No generated version available.","info");return;}const pre=panel.querySelector("[data-history-diff]"),target=loader.$(h.target_field||fieldId),current=target?("value" in target?target.value:target.textContent):"";pre.textContent=diffPromptVersions(h.output,current||"");pre.classList.remove("hidden");});
    panel.querySelector("[data-history-restore]").addEventListener("click",()=>{const h=promptHistoryFor(type,sp()).find(x=>x.id===panel.querySelector("[data-history]").value),field=loader.$(h?.target_field||fieldId);if(!h||!field){showToast("No restorable output selected.","warn");return;}if("value" in field)field.value=h.output;else field.textContent=h.output;if(h.setting_scope==="species"){state.promptSpeciesOverrides[sp()]=state.promptSpeciesOverrides[sp()]||{};state.promptSpeciesOverrides[sp()][type]=Object.assign({},h.settings);}else state.promptAspectSettings[type]=Object.assign({},h.settings);state.promptSourcePriority[type]=h.source_priority||"target_species";state.promptProficiencyScope[type]=h.proficiency_scope||"inherited";refresh();saveStateLocal();showToast("Output and context restored in its result panel. Save editable text in the species entry to persist it.","success");});
    panel.querySelector("[data-export]").addEventListener("click",()=>panel.querySelector("[data-profile-json]").value=JSON.stringify(promptProfileExportObject(),null,2));
    panel.querySelector("[data-download]").addEventListener("click",downloadPromptContextJson);
    panel.querySelector("[data-import]").addEventListener("click",()=>{try{const data=JSON.parse(panel.querySelector("[data-profile-json]").value);if(Array.isArray(data.customAspects))data.customAspects.forEach(x=>{try{registerPromptCustomAspect(x.label,x.description,x.key,x.aliases||[]);}catch(e){}});if(Array.isArray(data.profiles))state.promptContextProfiles=normalizePromptContextProfiles([...(state.promptContextProfiles||[]).filter(p=>!p.builtin),...data.profiles]);if(data.settings)state.promptAspectSettings=normalizePromptAspectSettings(data.settings);if(data.sourcePriority)state.promptSourcePriority=normalizePromptSourcePriority(data.sourcePriority);saveStateLocal();render();showToast("Prompt profiles imported.","success");}catch(e){showToast("Import failed: "+e.message,"error");}});
    panel.querySelector("[data-custom-add]").addEventListener("click",()=>{try{registerPromptCustomAspect(panel.querySelector("[data-custom-name]").value,"","",panel.querySelector("[data-custom-aliases]").value);saveStateLocal();render();showToast("Custom aspect added. Enter a species value in its field.","success");}catch(e){showToast(e.message,"error");}});
  };
  button.addEventListener("click",()=>{const opening=panel.classList.contains("hidden");panel.classList.toggle("hidden",!opening);button.setAttribute("aria-expanded",String(opening));if(opening)render();});
  button.setAttribute("aria-controls",panelId);button.setAttribute("aria-expanded","false");
}

function openEditCreatureModal(c) {
  c = getCreature(c.species) || c;
  ensureCreatureImageAssets(c);
  const extraFieldsJson = JSON.stringify(getCreatureExtraFields(c), null, 2);
  const imageAssetRows = (c.images || []).map((source, index) => '<div class="flex items-center justify-between gap-2 py-1 border-b border-[#263149] last:border-0"><span class="text-slate-400">Image ' + (index + 1) + (index === 0 ? ' · Main' : '') + '</span><code class="text-[10px] text-sky-200 break-all">' + escapeHtml(c.image_asset_ids?.[index] || 'pending') + '</code></div>').join("");
  openModal(`Edit Bestiary Entry: ${c.species}`, `
    <div class="text-xs mb-1"><label class="block text-slate-400 mb-1">Species Name (renames the map node, evolution paths, pins and recents)</label><input id="ecName" type="text" value="${escapeHtml(c.species)}" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" /></div>
    <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
      <div><label class="block text-slate-400 mb-1">Tier (&ge;1)</label><input id="ecTier" type="number" step="0.1" min="1" value="${c.tier}" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" /></div>
      <div><label class="block text-slate-400 mb-1">Rarity</label><select id="ecRarity" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100">${RARITY_OPTIONS.map(r=>`<option value="${r}" ${c.rarity===r?"selected":""}>${r}</option>`).join("")}</select></div>
      <div><div class="flex items-center justify-between gap-1 mb-1"><label class="block text-slate-400">Danger Rank</label><button id="btnAnalysisContext" type="button" class="px-1.5 py-0.5 rounded border border-[#2f3b56] text-slate-300 text-[10px]">Context</button><button id="btnPowerEstimateAi" class="px-1.5 py-0.5 rounded border border-amber-400/40 bg-amber-500/10 text-amber-200 text-[10px]" title="Ask the selected AI provider to estimate the danger rank using the roster power ladder">✦ AI estimate</button></div><select id="ecRank" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" title="Rank + Low/Mid/High power band — similar rank = similar power. Tier stays evolution progress.">${(() => { const R = window.ASCEND_RULES, DR = R.DANGER_RANKS, DB = R.DANGER_BANDS; const key = R.dangerBandKey(c.danger_rank); const opts = []; DR.forEach(r => DB.forEach(b => opts.push(`${r}-${b}`))); return opts.map(r => `<option ${r === key ? "selected" : ""}>${r}</option>`).join(""); })()}</select></div>
      <div><label class="block text-slate-400 mb-1">Discovery</label><select id="ecDisc" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100"><option value="discovered" ${c.discovery_status==="discovered"?"selected":""}>discovered</option><option value="secret" ${c.discovery_status==="secret"?"selected":""}>secret</option></select></div>
    </div>
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
      <div><label class="block text-slate-400 mb-1">Tags${ollamaMiniBtnHtml("ecTagsAi", "Suggest tags with Ollama")}</label><input id="ecTags" type="text" value="${escapeHtml((c.tags||[]).join(", "))}" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" /></div>
      <div><label class="block text-slate-400 mb-1">Habitat${ollamaMiniBtnHtml("ecHabitatAi", "Write habitat with Ollama")}</label><input id="ecHabitat" type="text" value="${escapeHtml(c.habitat)}" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" /></div>
      <div><label class="block text-slate-400 mb-1">Diet${ollamaMiniBtnHtml("ecDietAi", "Write diet with Ollama")}</label><input id="ecDiet" type="text" value="${escapeHtml(c.diet)}" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" /></div>
      <div><label class="block text-slate-400 mb-1">Behavior${ollamaMiniBtnHtml("ecBehavAi", "Write behavior with Ollama")}</label><input id="ecBehav" type="text" value="${escapeHtml(c.behavior)}" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" /></div>
      <div><label class="block text-slate-400 mb-1">Size / Height</label><input id="ecSize" type="text" value="${escapeHtml(c.size_height)}" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" /></div>
      <div><label class="block text-slate-400 mb-1">Species Titles / Epithets</label><input id="ecSpeciesTitles" type="text" value="${escapeHtml((Array.isArray(c.species_titles)?c.species_titles:[]).join(", "))}" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" placeholder="e.g. Burrow King, Iron-Fanged Scavenger" /><p class="text-[9px] text-slate-500">Species descriptors only; separate from titles earned by individual specimens.</p></div>
      <div><label class="block text-slate-400 mb-1">Combat Style${ollamaMiniBtnHtml("ecCombatAi", "Write combat style with Ollama")}</label><input id="ecCombat" type="text" value="${escapeHtml(c.combat_style)}" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" /></div>
    </div>
    <div class="text-xs space-y-2">
      <div class="flex items-center justify-between gap-2"><label class="block text-slate-400">Defense profile</label><button id="btnDefenseEstimateAi" class="px-2 py-0.5 rounded border border-amber-400/40 bg-amber-500/10 text-amber-200 text-[10px]" title="Suggest all 14 defense values using similar roster creatures">✦ AI suggestion</button></div>
      ${keyValueEditorHtml("ecDefs", "14 defense values", "Choose each defense key and enter its current value. AI suggestions can populate this list for review.", c.defense_stats || {})}
      <div id="ecDefenseEstimate" class="hidden mt-2 text-xs px-2.5 py-2 rounded bg-[#111827] border border-amber-400/20 text-slate-300"></div>
    </div>
    ${renderSpeciesProficiencyEditorHtml(c, "ec")}
    <div id="ecPowerPreview" class="text-xs px-2.5 py-1.5 rounded bg-[#0d111a] border border-[#273046] text-slate-400"></div>
    <div id="ecPowerEstimate" class="hidden text-xs px-2.5 py-2 rounded bg-[#111827] border border-amber-400/20 text-slate-300"></div><div id="ecAnalysisContextPanel" class="hidden mt-2"></div>
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
      <div><div class="flex items-center justify-between gap-2"><label class="block text-slate-400 mb-1">Species Bio</label><div class="flex items-center gap-1">${ollamaMiniBtnHtml("ecBioAi", "Write a detailed Species Bio with Ollama")}<button id="btnBioContext" type="button" class="px-2 py-0.5 rounded border border-[#2f3b56] text-slate-300 text-[10px]" title="Choose which species aspects this prompt uses">Context</button></div><span class="text-[10px] text-slate-500">140-190 words</span></div><p class="text-[10px] text-slate-500 mb-1">Natural history: recognition, adaptations, habitat, diet, daily behavior, survival, and ecological role.</p><textarea id="ecBio" rows="7" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" placeholder="Describe how this species looks, lives, feeds, behaves, and survives in its ecosystem...">${escapeHtml(c.flavor_bio)}</textarea><div id="ecBioContextPanel" class="hidden mt-2"></div></div>
      <div class="space-y-2">
      <div class="flex flex-wrap items-center justify-between gap-2"><div><label class="block text-slate-300 font-semibold">Appearance</label><p class="text-[10px] text-slate-500">Factual anatomy reference only. Prioritize details that distinguish this species from its closest kin.</p></div><div class="flex items-center gap-1"><button id="btnAppearanceContext" type="button" class="px-2 py-1 rounded border border-[#2f3b56] text-slate-300 text-[10px]" title="Choose which species aspects the Appearance prompt uses">Context</button><button id="btnAppearanceAi" class="px-2.5 py-1 rounded border border-amber-400/40 bg-amber-500/15 text-amber-200 text-[10px]" title="Detailed interview about anatomy and species-specific features">✦ Guided Appearance interview</button></div></div>
      <textarea id="ecAppearance" rows="5" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" placeholder="Detailed factual anatomy: body plan, proportions, textures, colors, markings, appendages, face, and traits that separate this species from its kin...">${escapeHtml(c.appearance || "")}</textarea><div id="ecAppearanceContextPanel" class="hidden mt-2"></div>
      <div class="rounded-lg border border-[#2f3b56] bg-[#161c2c] p-2.5 space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2"><div><label class="block text-slate-200 font-semibold">Full Artwork Prompt</label><p class="text-[10px] text-slate-500">Whole-body reference · 160-230 words</p></div><div class="flex gap-1"><button id="btnFullArtworkAi" class="px-2 py-1 rounded border border-amber-400/40 bg-amber-500/10 text-amber-200 text-[10px]">Generate</button><button id="btnFullArtworkContext" type="button" class="px-2 py-1 rounded border border-[#2f3b56] text-slate-300 text-[10px]">Context</button><button id="btnAppearanceCopy" class="px-2 py-1 rounded border border-[#2f3b56] text-slate-300 text-[10px]">Copy</button></div></div>
        <textarea id="ecImagePrompt" rows="5" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" placeholder="Full-body framing, readable silhouette, complete anatomy, and distinctive traits...">${escapeHtml(c.image_prompt || "")}</textarea><div id="ecFullArtworkContextPanel" class="hidden mt-2"></div>
        <div class="flex flex-wrap items-center justify-between gap-2"><div><label class="block text-slate-200 font-semibold">Portrait Prompt</label><p class="text-[10px] text-slate-500">Face and upper body · small map portrait</p></div><div class="flex gap-1"><button id="btnPortraitArtworkAi" class="px-2 py-1 rounded border border-amber-400/40 bg-amber-500/10 text-amber-200 text-[10px]">Generate</button><button id="btnPortraitArtworkContext" type="button" class="px-2 py-1 rounded border border-[#2f3b56] text-slate-300 text-[10px]">Context</button><button id="btnPortraitArtworkCopy" class="px-2 py-1 rounded border border-[#2f3b56] text-slate-300 text-[10px]">Copy</button></div></div>
        <textarea id="ecPortraitImagePrompt" rows="4" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" placeholder="Close portrait emphasizing head shape, eyes, face, and signature identifying features...">${escapeHtml(c.portrait_image_prompt || "")}</textarea><div id="ecPortraitContextPanel" class="hidden mt-2"></div>
        <div class="flex flex-wrap items-center justify-between gap-2"><div><label class="block text-slate-200 font-semibold">Detailed Artwork View Prompt</label><p class="text-[10px] text-slate-500">Habitat and natural behavior · wide scene</p></div><div class="flex gap-1"><button id="btnDetailedArtworkAi" class="px-2 py-1 rounded border border-amber-400/40 bg-amber-500/10 text-amber-200 text-[10px]">Generate</button><button id="btnDetailedArtworkContext" type="button" class="px-2 py-1 rounded border border-[#2f3b56] text-slate-300 text-[10px]">Context</button><button id="btnDetailedArtworkCopy" class="px-2 py-1 rounded border border-[#2f3b56] text-slate-300 text-[10px]">Copy</button></div></div>
        <textarea id="ecDetailedImagePrompt" rows="5" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" placeholder="A natural-history scene grounded in this species' habitat, diet, and behavior...">${escapeHtml(c.detailed_image_prompt || "")}</textarea><div id="ecDetailedContextPanel" class="hidden mt-2"></div>
      </div>
      <div id="ecAppearanceGuide" class="hidden rounded-lg border border-amber-400/20 bg-[#111827] p-3 space-y-2"></div>
    </div>
    </div>
    <details class="rounded-lg border border-[#34415e] bg-[#101725] p-3 text-xs">
      <summary class="cursor-pointer text-sky-200 font-semibold">Advanced data & hidden fields · ${Object.keys(getCreatureExtraFields(c)).length} unrecognized fields</summary>
      <p class="mt-2 text-slate-400">These properties are not part of the standard creature schema/editor. They remain untouched when you edit normal fields. Edit them as a JSON object; invalid JSON or collisions with standard fields will block saving.</p>
      <textarea id="ecExtraFields" rows="8" spellcheck="false" class="mt-2 w-full font-mono text-[11px] px-2.5 py-2 rounded bg-[#090d15] border border-[#34415e] text-slate-100">${escapeHtml(extraFieldsJson)}</textarea>
      <div class="mt-3 border-t border-[#263149] pt-2"><div class="text-slate-300 font-semibold mb-1">Persistent image asset IDs</div>
        ${imageAssetRows || '<div class="text-slate-500">No uploaded images.</div>'}
        <p class="mt-1 text-[10px] text-slate-500">Each image has its own ID and source fingerprint. Reordering keeps the ID with its image; replacing an image creates a new identity.</p>
      </div>
    </details>
    <div class="flex justify-end gap-2"><button id="btnCancelModal" class="px-3 py-1.5 rounded-lg border border-[#2f3b56] text-slate-300 text-xs">Cancel</button><button id="btnSaveCreature" class="px-4 py-1.5 rounded-lg bg-amber-500/25 border border-amber-400/50 text-amber-100 font-semibold text-xs">Save</button></div>
  `);
  bindKeyValueEditor("ecDefs");
  bindSpeciesProficiencyEditor("ec");
  loader.$("btnCancelModal").addEventListener("click", closeModal);
  const basePower = powerScore(c);
  const updPowerPreview = () => {
    const el = loader.$("ecPowerPreview"); if (!el) return;
    const probe = JSON.parse(JSON.stringify(c));
    probe.tier = Math.max(1, Number(loader.$("ecTier").value) || 1);
    try { probe.defense_stats = readKeyValueEditor("ecDefs", { nonNegative: true }); } catch (err) { el.innerHTML = `Power preview: <span class="text-rose-300">${escapeHtml(err.message)}</span> · current P${basePower}`; return; }
    const p = powerScore(probe), d = Math.round((p - basePower) * 10) / 10;
    el.innerHTML = `Power preview: <b class="text-amber-200">P${p}</b> <span class="${d > 0 ? "text-emerald-300" : d < 0 ? "text-rose-300" : "text-slate-500"}">(${d >= 0 ? "+" : ""}${d})</span> · was P${basePower}`;
  };
  loader.$("ecTier").addEventListener("input", updPowerPreview);
  loader.$("ecDefs").addEventListener("input", updPowerPreview);
  updPowerPreview();
  loader.$("btnDefenseEstimateAi").addEventListener("click", async () => {
    const button = loader.$("btnDefenseEstimateAi"), panel = loader.$("ecDefenseEstimate");
    button.disabled = true; button.textContent = "Estimating…"; panel.classList.remove("hidden"); panel.textContent = "Comparing anatomy, role, and similar roster defenses…";
    try {
      const probe = JSON.parse(JSON.stringify(c));
      probe.species = loader.$("ecName").value.trim() || c.species;
      probe.tier = Math.max(1, Number(loader.$("ecTier").value) || 1);
      probe.rarity = loader.$("ecRarity").value;
      probe.danger_rank = loader.$("ecRank").value;
      probe.tags = loader.$("ecTags").value.split(",").map(x => x.trim()).filter(Boolean);
      probe.habitat = loader.$("ecHabitat").value;
      probe.behavior = loader.$("ecBehav").value;
      probe.combat_style = loader.$("ecCombat").value;
      probe.size_height = loader.$("ecSize").value;
      probe.defense_stats = readKeyValueEditor("ecDefs", { nonNegative: true });
      const exactPrompt = defenseStatsEstimatePrompt(probe);
      const estimate = await draftDefenseStatsEstimate(probe);
      registerPromptHistory("analysis",probe.species,exactPrompt,JSON.stringify(estimate,null,2),promptContextData(probe,"analysis"),state.promptPanelScopes?.analysis||"shared","ecDefenseEstimate");
      panel.innerHTML = `<div class="flex flex-wrap items-center justify-between gap-2"><span>AI suggestion · ${escapeHtml(estimate.confidence)} confidence</span><button id="btnApplyDefenseEstimate" class="px-2 py-1 rounded border border-emerald-400/40 bg-emerald-500/10 text-emerald-200 text-[10px]">Use suggestion</button></div><pre class="mt-2 whitespace-pre-wrap text-[10px] text-slate-300">${escapeHtml(JSON.stringify(estimate.defense_stats, null, 2))}</pre><p class="mt-1 text-slate-400">${escapeHtml(estimate.rationale || "No rationale supplied.")}</p><p class="mt-1 text-[10px] text-slate-500">Suggestion only. Apply it to populate the defense menu, then review and save the creature.</p>`;
      loader.$("btnApplyDefenseEstimate").addEventListener("click", () => { fillKeyValueEditor("ecDefs", estimate.defense_stats); updPowerPreview(); showToast("Suggested defense stats populated in the menu. Review and save to persist.", "success"); });
    } catch (err) { panel.textContent = "Defense-stat suggestion failed: " + (err.message || err); }
    finally { button.disabled = false; button.textContent = "✦ AI suggestion"; }
  });
  loader.$("btnPowerEstimateAi").addEventListener("click", async () => {
    const button = loader.$("btnPowerEstimateAi"), panel = loader.$("ecPowerEstimate");
    button.disabled = true; button.textContent = "Estimating…"; panel.classList.remove("hidden"); panel.textContent = "Comparing this creature with the roster power ladder…";
    try {
      const probe = JSON.parse(JSON.stringify(c));
      probe.species = loader.$("ecName").value.trim() || c.species;
      probe.tier = Math.max(1, Number(loader.$("ecTier").value) || 1);
      probe.danger_rank = loader.$("ecRank").value;
      probe.tags = loader.$("ecTags").value.split(",").map(x => x.trim()).filter(Boolean);
      probe.habitat = loader.$("ecHabitat").value;
      probe.combat_style = loader.$("ecCombat").value;
      probe.appearance = loader.$("ecAppearance").value;
      probe.defense_stats = readKeyValueEditor("ecDefs", { nonNegative: true });
      const exactPrompt = powerEstimatePrompt(probe);
      const estimate = await draftPowerEstimate(probe);
      registerPromptHistory("analysis",probe.species,exactPrompt,JSON.stringify(estimate,null,2),promptContextData(probe,"analysis"),state.promptPanelScopes?.analysis||"shared","ecPowerEstimate");
      panel.innerHTML = `<div class="flex flex-wrap items-center justify-between gap-2"><span>AI suggestion: <b class="text-amber-200">${escapeHtml(estimate.danger_rank)}</b> · confidence ${escapeHtml(estimate.confidence)}</span><button id="btnApplyPowerEstimate" class="px-2 py-1 rounded border border-emerald-400/40 bg-emerald-500/10 text-emerald-200 text-[10px]">Use suggestion</button></div><p class="mt-1 text-slate-400">${escapeHtml(estimate.rationale || "No rationale supplied.")}</p><p class="mt-1 text-[10px] text-slate-500">AI-assisted estimate; compare with the deterministic power preview and review before saving.</p>`;
      loader.$("btnApplyPowerEstimate").addEventListener("click", () => { loader.$("ecRank").value = estimate.danger_rank; updPowerPreview(); showToast("Suggested danger rank applied to the editor. Save to persist.", "success"); });
    } catch (err) { panel.textContent = "AI estimate failed: " + (err.message || err); }
    finally { button.disabled = false; button.textContent = "✦ AI estimate"; }
  });
  const ecCtx = () => JSON.stringify(promptContextData(readAppearanceContext(),"analysis"));
  const readSpeciesBioContext = () => ({...c,species:loader.$("ecName").value.trim()||c.species,tier:Number(loader.$("ecTier").value)||c.tier,danger_rank:loader.$("ecRank").value,rarity:loader.$("ecRarity").value,habitat:loader.$("ecHabitat").value,diet:loader.$("ecDiet").value,behavior:loader.$("ecBehav").value,size_height:loader.$("ecSize").value,combat_style:loader.$("ecCombat").value,tags:loader.$("ecTags").value.split(",").map(x=>x.trim()).filter(Boolean),species_titles:loader.$("ecSpeciesTitles").value.split(",").map(x=>x.trim()).filter(Boolean),appearance:loader.$("ecAppearance").value});
  bindOllamaField("ecBioAi", "ecBio", () => speciesBioPrompt(readSpeciesBioContext()), result => { const ctx=readSpeciesBioContext(); registerPromptHistory("bio",ctx.species,result.prompt,result.output,promptContextData(ctx,"bio"),state.promptPanelScopes?.bio||"shared"); });
  bindOllamaField("ecTagsAi", "ecTags", () => `Suggest 3-5 comma-separated creature tags for: ${ecCtx()}. Lowercase, no duplicates, no numbering.\n\n${promptContextInstructions("analysis")}\n\nConfigured species context: ${JSON.stringify(promptContextData(readAppearanceContext(),"analysis"))}`);
  bindOllamaField("ecHabitatAi", "ecHabitat", () => `Write a short habitat description (max 10 words) for: ${ecCtx()}.\n\n${promptContextInstructions("analysis")}\n\nConfigured species context: ${JSON.stringify(promptContextData(readAppearanceContext(),"analysis"))}`);
  bindOllamaField("ecDietAi", "ecDiet", () => `Write a short diet description (max 8 words) for: ${ecCtx()}.\n\n${promptContextInstructions("analysis")}\n\nConfigured species context: ${JSON.stringify(promptContextData(readAppearanceContext(),"analysis"))}`);
  bindOllamaField("ecBehavAi", "ecBehav", () => `Write a short behavior summary (max 8 words) for: ${ecCtx()}.\n\n${promptContextInstructions("analysis")}\n\nConfigured species context: ${JSON.stringify(promptContextData(readAppearanceContext(),"analysis"))}`);
  bindOllamaField("ecCombatAi", "ecCombat", () => `Write a short combat style summary (max 10 words) for: ${ecCtx()}.\n\n${promptContextInstructions("analysis")}\n\nConfigured species context: ${JSON.stringify(promptContextData(readAppearanceContext(),"analysis"))}`);
  const readAppearanceContext=()=>({...c,species:loader.$("ecName").value.trim()||c.species,danger_rank:loader.$("ecRank").value,tier:Number(loader.$("ecTier").value)||c.tier,rarity:loader.$("ecRarity").value,habitat:loader.$("ecHabitat").value,diet:loader.$("ecDiet").value,behavior:loader.$("ecBehav").value,size_height:loader.$("ecSize").value,combat_style:loader.$("ecCombat").value,tags:loader.$("ecTags").value.split(",").map(x=>x.trim()).filter(Boolean),species_titles:loader.$("ecSpeciesTitles").value.split(",").map(x=>x.trim()).filter(Boolean),appearance:loader.$("ecAppearance").value,flavor_bio:loader.$("ecBio").value,image_prompt:loader.$("ecImagePrompt").value,portrait_image_prompt:loader.$("ecPortraitImagePrompt").value,detailed_image_prompt:loader.$("ecDetailedImagePrompt").value});
  bindPromptContextPanel("btnAppearanceContext","ecAppearanceContextPanel","appearance",c,readAppearanceContext);
  bindPromptContextPanel("btnBioContext","ecBioContextPanel","bio",c,readSpeciesBioContext);
  bindPromptContextPanel("btnFullArtworkContext","ecFullArtworkContextPanel","full",c,readAppearanceContext);
  bindPromptContextPanel("btnPortraitArtworkContext","ecPortraitContextPanel","portrait",c,readAppearanceContext);
  bindPromptContextPanel("btnDetailedArtworkContext","ecDetailedContextPanel","detailed",c,readAppearanceContext);
  bindPromptContextPanel("btnAnalysisContext","ecAnalysisContextPanel","analysis",c,readAppearanceContext);
  loader.$("btnAppearanceAi").addEventListener("click",async()=>{
    const b=loader.$("btnAppearanceAi"),panel=loader.$("ecAppearanceGuide");b.disabled=true;b.textContent="Preparing…";panel.classList.remove("hidden");panel.textContent="Comparing evolution kin and preparing targeted questions…";
    try{
      const qs=await askAppearanceQuestions(readAppearanceContext());
      panel.innerHTML='<strong class="text-amber-200">Detailed species anatomy interview</strong><p class="text-[10px] text-slate-500">Give concrete descriptions, measurements or comparisons, exact shapes, color variation, texture, and differences from close kin. Leave unknown details blank.</p>'+
      qs.map((q,i)=>'<div><label class="block text-slate-300 mb-1" for="ecAppearanceAnswer'+i+'">'+escapeHtml(q.question)+'</label>'+(q.hint?'<p class="text-[10px] text-slate-500 mb-1">'+escapeHtml(q.hint)+'</p>':'')+'<textarea id="ecAppearanceAnswer'+i+'" rows="3" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" placeholder="Use concrete detail, comparisons, or measurements where possible."></textarea></div>').join("")+
      '<div class="flex justify-end"><button id="btnGenerateAppearanceProfile" class="px-3 py-1.5 rounded border border-amber-400/40 bg-amber-500/15 text-amber-100 text-xs">Generate Appearance only</button></div>';
      loader.$("btnGenerateAppearanceProfile").addEventListener("click",async()=>{
        const go=loader.$("btnGenerateAppearanceProfile");go.disabled=true;go.textContent="Generating…";
        try{const answers=qs.map((q,i)=>({question:q.question,answer:loader.$("ecAppearanceAnswer"+i).value.trim()}));const ctx=readAppearanceContext(),exactPrompt=appearanceDraftPrompt(ctx,answers);const result=await draftAppearanceProfile(ctx,answers);loader.$("ecAppearance").value=result.appearance;registerPromptHistory("appearance",ctx.species,exactPrompt,result.appearance,promptContextData(ctx,"appearance"),state.promptPanelScopes?.appearance||"shared");panel.innerHTML='<p class="text-emerald-200 text-xs">Appearance is ready. Your three artwork prompt fields were left untouched.</p>';showToast("Detailed Appearance drafted for review.","success");}
        catch(err){showToast("Appearance generation failed: "+(err.message||err),"error");go.disabled=false;go.textContent="Try generation again";}
      });
    }catch(err){panel.textContent="Guided questions failed: "+(err.message||err);}
    finally{b.disabled=false;b.textContent="✦ Guided Appearance interview";}
  });
  const bindArtworkPromptButton=(buttonId,fieldId,role,label)=>{
    const button=loader.$(buttonId),field=loader.$(fieldId);
    button.addEventListener("click",async()=>{
      button.disabled=true;const oldLabel=button.textContent;button.textContent="Generating…";
      try{const ctx=readAppearanceContext(),exactPrompt=artworkPromptPrompt(ctx,role);field.value=await draftSpeciesArtworkPrompt(ctx,role);registerPromptHistory(role,ctx.species,exactPrompt,field.value,promptContextData(ctx,role),state.promptPanelScopes?.[role]||"shared");showToast(label+" prompt generated. Review it before saving.","success");}
      catch(err){showToast(label+" prompt failed: "+(err.message||err),"error");}
      finally{button.disabled=false;button.textContent=oldLabel;}
    });
  };
  bindArtworkPromptButton("btnFullArtworkAi","ecImagePrompt","full","Full artwork");
  bindArtworkPromptButton("btnPortraitArtworkAi","ecPortraitImagePrompt","portrait","Portrait");
  bindArtworkPromptButton("btnDetailedArtworkAi","ecDetailedImagePrompt","detailed","Detailed artwork");
  loader.$("btnAppearanceCopy").addEventListener("click",()=>copyToClipboard(loader.$("ecImagePrompt").value.trim(),"full artwork prompt"));
  loader.$("btnPortraitArtworkCopy").addEventListener("click",()=>copyToClipboard(loader.$("ecPortraitImagePrompt").value.trim(),"portrait prompt"));
  loader.$("btnDetailedArtworkCopy").addEventListener("click",()=>copyToClipboard(loader.$("ecDetailedImagePrompt").value.trim(),"detailed artwork prompt"));
  loader.$("btnSaveCreature").addEventListener("click", () => {
    try {
      const extraFields = parseCreatureExtraFields(loader.$("ecExtraFields").value);
      const newName = loader.$("ecName").value.trim();
      if (newName && newName !== c.species && getCreature(newName)) { showToast(`A species named "${newName}" already exists.`, "error"); return; }
      const defs = readKeyValueEditor("ecDefs", { nonNegative: true });
      const proficiencyGrants = readSpeciesProficiencyGrants("ec");
      pushUndoSnapshot("Edit Creature");
      if (newName && newName !== c.species) applySpeciesRename(c, newName);
      c.tier = Math.max(1, Number(loader.$("ecTier").value)||1);
      c.rarity = loader.$("ecRarity").value; c.danger_rank = loader.$("ecRank").value.trim() || "C-Mid";
      c.discovery_status = loader.$("ecDisc").value; c.tags = loader.$("ecTags").value.split(",").map(s=>s.trim()).filter(Boolean);
      c.habitat = loader.$("ecHabitat").value.trim(); c.diet = loader.$("ecDiet").value.trim();
      c.behavior = loader.$("ecBehav").value.trim(); c.size_height = loader.$("ecSize").value.trim();
      c.combat_style = loader.$("ecCombat").value.trim(); c.species_titles = loader.$("ecSpeciesTitles").value.split(",").map(x=>x.trim()).filter(Boolean); c.defense_stats = Object.assign({}, c.defense_stats || {}, defs);
      c.proficiency_grants = proficiencyGrants;
      applyCreatureExtraFields(c, extraFields);
      c.flavor_bio = loader.$("ecBio").value.trim(); c.appearance = loader.$("ecAppearance").value.trim(); c.image_prompt = loader.$("ecImagePrompt").value.trim(); c.portrait_image_prompt = loader.$("ecPortraitImagePrompt").value.trim(); c.detailed_image_prompt = loader.$("ecDetailedImagePrompt").value.trim();
      saveStateLocal(); closeModal(); renderAll(); showToast(`Saved ${c.species}.`, "success");
    } catch (e) { showToast(e.message || "Review the defense values.", "error"); }
  });
}

function openEditPathModal(evo) {
  const req = evo.requirements || {};
  openModal(`Edit Path: ${evo.source_species} → ${evo.target_species}`, `
    <div class="grid grid-cols-3 gap-2.5 text-xs">
      <div><label class="block text-slate-400 mb-1">Quota</label><input id="epQuota" type="number" value="${evo.required_quota}" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" /></div>
      <div><label class="block text-slate-400 mb-1">Priority</label><input id="epPriority" type="number" value="${evo.priority}" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" /></div>
      <div><label class="block text-slate-400 mb-1">Level &ge;</label><input id="epLevel" type="number" value="${req.level??1}" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" /></div>
    </div>
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
      ${keyValueEditorHtml("epCombat", "Combat stat requirements", "Add each required stat with an expression such as >= 40, <= 20, or a range like 20-30.", req.combat_stats || {})}
      ${keyValueEditorHtml("epDef", "Defense requirements", "Add each required defense with a threshold expression such as >= 35.", req.defense_stats || {})}
    </div>
    <div class="text-xs"><label class="block text-slate-400 mb-1">How ${escapeHtml(evo.source_species)} Becomes ${escapeHtml(evo.target_species)} (Origin Bio)${ollamaMiniBtnHtml("epLoreAi", "Write origin lore with Ollama")}</label><textarea id="epLore" rows="2" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100">${escapeHtml(evo.evolution_lore||"")}</textarea></div>
    <div class="flex justify-end gap-2"><button id="btnCancelModal" class="px-3 py-1.5 rounded-lg border border-[#2f3b56] text-slate-300 text-xs">Cancel</button><button id="btnSavePath" class="px-4 py-1.5 rounded-lg bg-amber-500/25 border border-amber-400/50 text-amber-100 font-semibold text-xs">Save Path</button></div>
  `);
  ["epCombat", "epDef"].forEach(bindKeyValueEditor);
  loader.$("btnCancelModal").addEventListener("click", closeModal);
  bindOllamaField("epLoreAi", "epLore", () => `Write ONE sentence of evolution origin lore (max 30 words) for a creature bestiary: "${evo.source_species}" evolves into "${evo.target_species}" at level ${loader.$("epLevel").value}.`);
  loader.$("btnSavePath").addEventListener("click", () => {
    try {
      pushUndoSnapshot("Edit Evolution Path");
      evo.requirements.combat_stats = readKeyValueEditor("epCombat");
      evo.requirements.defense_stats = readKeyValueEditor("epDef");
      evo.required_quota = Number(loader.$("epQuota").value)||1;
      evo.priority = Number(loader.$("epPriority").value)||50;
      evo.requirements.level = Number(loader.$("epLevel").value)||1;
      evo.evolution_lore = loader.$("epLore").value.trim();
      saveStateLocal(); closeModal(); renderAll(); showToast("Updated path.", "success");
    } catch (e) { showToast(e.message || "Review the evolution requirement thresholds.", "error"); }
  });
}

// Q3: Compare Two Monsters (Base Stats + Defense Stats)
function radarOverlaySvg(a, b) {
  const charts = [];
  RADAR_GROUPS.forEach(group => {
    const keys = group.keys, n = keys.length, size = 126, cx = 63, cy = 63, R = 34, axisMax = {};
    keys.forEach(k => { axisMax[k] = Math.max(1, ...state.creatures.map(c => Number((c.base_stats || {})[k]) || 0)); });
    const pt = (i, c, k) => {
      const ang = (Math.PI * 2 * i / n) - Math.PI / 2;
      const value = Math.max(0.02, Math.min(1, (Number((c.base_stats || {})[k]) || 0) / axisMax[k]));
      return [cx + Math.cos(ang) * R * value, cy + Math.sin(ang) * R * value];
    };
    const poly = c => keys.map((k, i) => pt(i, c, k).map(v => v.toFixed(1)).join(",")).join(" ");
    const rings = [0.25, 0.5, 0.75, 1].map(f => '<polygon points="' + keys.map((_, i) => {
      const ang = (Math.PI * 2 * i / n) - Math.PI / 2;
      return (cx + Math.cos(ang) * R * f).toFixed(1) + "," + (cy + Math.sin(ang) * R * f).toFixed(1);
    }).join(" ") + '" fill="none" stroke="#263249" stroke-width="0.8"/>').join("");
    const axes = keys.map((k, i) => {
      const ang = (Math.PI * 2 * i / n) - Math.PI / 2;
      return '<line x1="' + cx + '" y1="' + cy + '" x2="' + (cx + Math.cos(ang) * R).toFixed(1) + '" y2="' + (cy + Math.sin(ang) * R).toFixed(1) + '" stroke="#334155" stroke-width="0.8"/>';
    }).join("");
    const labels = keys.map((k, i) => {
      const m = radarLabelMeta(i, n, cx, cy, R + 10);
      const label = k === "MaxHealth" ? "HP" : k === "MaxStamina" ? "Sta" : k === "MaxMana" ? "MP" : k === "MaxBlood" ? "Blood" : k === "MaxSoul" ? "Soul" : k === "MaxAura" ? "Aura" : k;
      return '<text x="' + m.x.toFixed(1) + '" y="' + (m.y + 2.5).toFixed(1) + '" text-anchor="' + m.anchor + '" font-size="7.5" fill="#94a3b8">' + label + '</text>';
    }).join("");
    const dots = (c, color) => keys.map((k, i) => {
      const v = Number((c.base_stats || {})[k]) || 0, p = pt(i, c, k);
      return v > 0 ? '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="1.8" fill="' + color + '"/>' : "";
    }).join("");
    charts.push('<div class="radar-group-chart rounded-lg border border-[#273046] bg-[#0a0f19] p-1 min-w-0"><div class="text-center text-[10px] font-bold uppercase tracking-wide text-slate-300">' + group.label + '</div><svg viewBox="0 0 ' + size + ' ' + size + '" class="w-full h-auto" role="img" aria-label="' + group.label + ' comparison radar">' + rings + radarRingTicks(cx, cy, R) + axes + '<polygon points="' + poly(a) + '" fill="rgba(245,158,11,0.12)" stroke="#f59e0b" stroke-width="1.4"/>' + dots(a, "#f59e0b") + '<polygon points="' + poly(b) + '" fill="rgba(56,189,248,0.12)" stroke="#38bdf8" stroke-width="1.4"/>' + dots(b, "#38bdf8") + labels + '</svg></div>');
  });
  return '<div class="radar-compare-set space-y-1"><div class="grid grid-cols-3 gap-1.5">' + charts.join("") + '</div><div class="flex justify-center gap-4 text-[9px] text-slate-500"><span><i class="inline-block w-2 h-2 rounded-full bg-amber-400 mr-1"></i>' + escapeHtml(displayName(a)) + '</span><span><i class="inline-block w-2 h-2 rounded-full bg-sky-400 mr-1"></i>' + escapeHtml(displayName(b)) + '</span></div></div>';
}
function arenaGrade(c) {
  return ARENA_ARCHETYPES.map(a => {
    const total = Object.values(a.mix).reduce((x, y) => x + y, 0);
    let taken = 0;
    Object.entries(a.mix).forEach(([dt, w]) => {
      const key = DAMAGE_TO_DEFENSE[dt] || "Physical DEF";
      const def = Number((c.defense_stats || {})[key]) || 0;
      taken += (w / total) * (100 * (1 - def / (def + 150)));
    });
    const grade = taken < 40 ? "A" : taken < 55 ? "B" : taken < 70 ? "C" : "D";
    return `<div class="flex justify-between"><span class="text-slate-400">${a.name}</span><span class="font-bold ${grade === "A" ? "text-emerald-300" : grade === "B" ? "text-sky-300" : grade === "C" ? "text-amber-300" : "text-rose-300"}">${grade} (${Math.round(taken)}% dmg taken)</span></div>`;
  }).join("");
}
function openCompareModal(leftSpecies = state.selectedSpecies) {
  const rightSpecies = state.creatures.find(c => c.species !== leftSpecies)?.species || leftSpecies;
  const opts = sel => state.creatures.map(c=>`<option value="${escapeHtml(c.species)}" ${c.species===sel?"selected":""}>${shouldHideSecret(c)?"???":primeExampleMark(c) + escapeHtml(c.species)} (T${c.tier})</option>`).join("");
  openModal("Compare Two Monsters (Stats &amp; Defenses)", `<div class="grid grid-cols-2 gap-3"><select id="cmpLeft" class="px-3 py-2 rounded-lg bg-[#0b0d12] border border-[#2d3852] text-slate-100 text-xs">${opts(leftSpecies)}</select><select id="cmpRight" class="px-3 py-2 rounded-lg bg-[#0b0d12] border border-[#2d3852] text-slate-100 text-xs">${opts(rightSpecies)}</select></div><div id="cmpGrid" class="grid grid-cols-2 gap-3 pt-2"></div><div id="cmpAnalysis" class="pt-2"></div>`);
  function renderCmp() {
    const c1 = getCreature(loader.$("cmpLeft").value), c2 = getCreature(loader.$("cmpRight").value);
    const card = c => !c ? "" : shouldHideSecret(c) ? `<div class="bg-[#0d111a] border border-slate-700 rounded-xl p-4 text-center text-slate-400">???</div>` : `
      <div class="bg-[#0d111a] border-2 rarity-${c.rarity} rounded-xl p-3 space-y-2 text-xs">
        <div class="flex items-center gap-2">${renderPortraitHtml(c,"w-10 h-10")}<div><div class="font-display font-bold text-amber-100">${escapeHtml(c.species)} ${primeExampleBadgeHtml(c)}</div><div class="text-slate-400">Tier ${c.tier} · ${c.rarity} · <span class="text-violet-300">Power ${powerScore(c)}</span></div></div></div>
        <div class="text-[11px] font-semibold text-amber-300 pt-1 border-t border-[#1e2638]">Base Stats</div>
        <div class="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[11px]">${Object.entries(c.base_stats||{}).map(([k,v])=>`<div class="flex justify-between"><span class="text-slate-400">${k}</span><b class="text-amber-200">${v}</b></div>`).join("")}</div>
        <div class="text-[11px] font-semibold text-sky-300 pt-1 border-t border-[#1e2638]">Defense &amp; Resistances</div>
        <div class="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[11px]">${Object.entries(c.defense_stats||{}).map(([k,v])=>`<div class="flex justify-between"><span class="text-slate-400">${k}</span><b class="text-sky-200">${v}</b></div>`).join("")}</div>
        <div class="text-[11px] font-semibold text-violet-300 pt-1 border-t border-[#1e2638]">Arena Benchmarks</div>
        ${arenaGrade(c)}
      </div>`;
    loader.$("cmpGrid").innerHTML = card(c1) + card(c2);
    if (c1 && c2 && !shouldHideSecret(c1) && !shouldHideSecret(c2)) {
      const p = duelEstimate(c1, c2);
      loader.$("cmpAnalysis").innerHTML = `
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div class="bg-[#0d111a] border border-[#273046] rounded-xl p-3 text-xs">
            <div class="font-semibold text-amber-200 uppercase mb-1.5">Radar Overlay (roster-max scale)</div>
            ${radarOverlaySvg(c1, c2)}
            <div class="flex gap-3 text-[11px] text-slate-400 mt-1"><span><span class="inline-block w-3 h-0.5 bg-amber-400 align-middle mr-1"></span>${escapeHtml(c1.species)} ${primeExampleBadgeHtml(c1)}</span><span><span class="inline-block w-3 h-0.5 bg-sky-400 align-middle mr-1"></span>${escapeHtml(c2.species)} ${primeExampleBadgeHtml(c2)}</span></div>
          </div>
          <div class="bg-[#0d111a] border border-[#273046] rounded-xl p-3 text-xs space-y-2">
            <div class="font-semibold text-rose-200 uppercase mb-1.5">Duel Estimate</div>
            <div class="flex items-center gap-2"><span class="text-amber-200 font-semibold">${escapeHtml(c1.species)}</span><div class="flex-1 h-2 bg-[#1a2233] rounded-full overflow-hidden"><div class="h-full bg-gradient-to-r from-amber-500 to-sky-400" style="width:${p}%"></div></div><span class="text-sky-200 font-semibold">${escapeHtml(c2.species)}</span></div>
            <div class="text-center text-slate-300"><b class="text-amber-200">${p}%</b> / <b class="text-sky-200">${100 - p}%</b> <span class="text-slate-500">(modeled from skill damage types vs. defenses, AGI edge, Max Health)</span></div>
            <div class="text-[11px]"><span class="text-slate-400">Climate overlap:</span> ${(() => { const lo = Math.max(Number(c1.climate?.temp_min_c) || -30, Number(c2.climate?.temp_min_c) || -30), hi = Math.min(Number(c1.climate?.temp_max_c) || 95, Number(c2.climate?.temp_max_c) || 95); return lo <= hi ? `<b class="text-sky-200">${lo}..${hi}&deg;C</b>` : `<b class="text-rose-300">none — incompatible habitats</b>`; })()}</div>
          </div>
        </div>`;
    } else loader.$("cmpAnalysis").innerHTML = "";
  }
  loader.$("cmpLeft").addEventListener("change", renderCmp);
  loader.$("cmpRight").addEventListener("change", renderCmp);
  renderCmp();
}

function openNextOrderModal() {
  const defs = state.trainingDefs.defense_stats || {}, world = state.trainingDefs.world_lore_rules || {};
  const zones = {};
  state.creatures.forEach(c => { const z = (c.climate && c.climate.zone) || "Unknown"; zones[z] = zones[z] || { total: 0, found: 0 }; zones[z].total++; if (c.discovery_status === "discovered") zones[z].found++; });
  openModal("World Rules, Defenses &amp; Next Order Mechanics", `
    <div class="space-y-3 text-xs text-slate-300">
      <div class="bg-emerald-500/10 border border-emerald-400/40 rounded-xl p-3 space-y-1">
        <div class="font-semibold text-emerald-200 uppercase">Discovery Progress by Climate Zone</div>
        ${Object.entries(zones).sort().map(([z, d]) => `<div class="flex items-center gap-2"><span class="w-40 shrink-0 text-slate-300">${escapeHtml(z)}</span><div class="flex-1 h-2 bg-[#1a2233] rounded-full overflow-hidden"><div class="h-full bg-gradient-to-r from-emerald-500 to-sky-400" style="width:${Math.round((d.found / d.total) * 100)}%"></div></div><span class="text-[11px] text-slate-400 w-14 text-right">${d.found}/${d.total}</span></div>`).join("")}
      </div>
      <div class="bg-amber-500/10 border border-amber-400/40 rounded-xl p-3 space-y-2">
        <div class="font-semibold text-amber-200 uppercase">Locked World &amp; Skill Rules</div>
        ${Object.entries(world).map(([k,v])=>`<div><b class="text-amber-100">${escapeHtml(k.replace(/_/g," "))}:</b> ${escapeHtml(v)}</div>`).join("")}
      </div>
      <div class="bg-[#0d111a] border border-[#263148] rounded-xl p-3 space-y-1.5">
        <div class="font-semibold text-sky-200 uppercase mb-1">Defense &amp; Resistance Mechanics (Bleed / Poison / Curse)</div>
        ${Object.entries(defs).map(([k,v])=>`<div><b class="text-sky-100">${escapeHtml(k)}:</b> ${escapeHtml(v)}</div>`).join("")}
      </div>
    </div>
  `);
}

function openPromptsModal() {
  const curC = getCreature(state.selectedSpecies) || state.creatures[0];
  const curS = getSkill(state.selectedSkillId) || state.skills[0];
  const curE = getEquip(state.selectedEquipId) || state.equipment[0];
  openModal("LLM Prompt Templates (Live Inspiration-Driven)", `
    <div class="bg-[#0d111a] border border-[#273046] rounded-xl p-3 text-xs text-slate-300 space-y-1">
      <p><b class="text-amber-200">How to use:</b> open a template below to see what it makes, which files to give the LLM, and the prompt itself. Every prompt is one-shot: a YOUR TASK header up top (no clarifying questions), the locked world rules + file references in the middle, and the strict JSON-or-nothing contract at the end.</p>
      <p><b class="text-emerald-200">Fastest workflow:</b> select a species / skill / item in the app first, then use one of the live buttons — the prompt arrives pre-loaded with it as the inspiration example.</p>
      <p><b class="text-rose-200">If the model replies with prose/analysis instead of JSON:</b> reply &ldquo;Output only the JSON object, no commentary&rdquo;, or paste the whole reply into the <b>Salvage a chatty reply</b> tool at the bottom — it extracts and validates the JSON for you.</p>
    </div>
    <div class="flex flex-wrap gap-1.5">
      <button id="btnCopyLiveC" class="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-semibold">Copy Prompt Using ${escapeHtml(curC?.species || "Creature")}</button>
      <button id="btnCopyLiveS" class="px-2.5 py-1.5 rounded-lg bg-sky-500/20 border border-sky-400/40 text-sky-200 text-xs font-semibold">Copy Prompt Using ${escapeHtml(curS?.name || "Skill")}</button>
      <button id="btnCopyLiveE" class="px-2.5 py-1.5 rounded-lg bg-violet-500/20 border border-violet-400/40 text-violet-200 text-xs font-semibold">Copy Equipment Prompt Using ${escapeHtml(curE?.name || "Equipment")}</button>
      <button id="btnDlPrompts" class="px-3 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-semibold">Download expand_prompts.md</button>
    </div>
    <div class="space-y-1.5">
      ${promptTemplates().map((t, i) => t.use ? `
      <details class="bg-[#0d111a] border border-[#273046] rounded-xl">
        <summary class="px-3 py-2 text-xs font-semibold text-amber-200 cursor-pointer select-none">${escapeHtml(t.title)}</summary>
        <div class="px-3 pb-3 space-y-2 text-xs">
          <div class="rounded-lg bg-[#10141f] border border-[#1f2941] p-2.5 space-y-1">
            <div><span class="text-slate-500">Makes:</span> <span class="text-slate-200">This will help you make ${escapeHtml(t.use.makes)}.</span></div>
            <div><span class="text-slate-500">Give the LLM these files:</span> <span class="text-sky-200 font-mono text-[11px]">${escapeHtml(t.use.files)}</span></div>
            <div><span class="text-slate-500">Then:</span> <span class="text-slate-300">${escapeHtml(t.use.how)}</span></div>
          </div>
          <pre class="bg-[#0b0d12] border border-[#273046] rounded-xl p-3 text-[11px] text-slate-200 overflow-auto max-h-[40vh] whitespace-pre-wrap font-mono">${escapeHtml(t.filled)}</pre>
          <button class="btn-copy-template px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[11px] font-semibold" data-tpl-idx="${i}">Copy this prompt</button>
        </div>
      </details>` : `
      <details class="bg-[#0d111a] border border-[#273046] rounded-xl">
        <summary class="px-3 py-2 text-xs font-semibold text-slate-300 cursor-pointer select-none">${escapeHtml(t.title)} <span class="text-slate-500 font-normal">(prepended to every template below — copy a template instead)</span></summary>
        <pre class="mx-3 mb-3 bg-[#0b0d12] border border-[#273046] rounded-xl p-3 text-[11px] text-slate-200 overflow-auto max-h-[30vh] whitespace-pre-wrap font-mono">${escapeHtml(t.filled)}</pre>
      </details>`).join("")}
    </div>
    <details class="bg-[#0d111a] border border-[#273046] rounded-xl" id="fixReplyBox">
      <summary class="px-3 py-2 text-xs font-semibold text-sky-200 cursor-pointer select-none">Salvage a chatty reply (extract the JSON)</summary>
      <div class="px-3 pb-3 space-y-2 text-xs">
        <p class="text-slate-400">Paste the model's full reply below — analysis, prose, markdown fences and all. This finds the first complete <code>{...}</code> block, parses it, and runs Data Health validation on it before you import.</p>
        <textarea id="fixReplyInput" rows="6" class="w-full px-2.5 py-2 rounded-lg bg-[#0b0d12] border border-[#2d3852] text-slate-100 font-mono text-[11px]" placeholder="Paste the LLM reply here..."></textarea>
        <div class="flex flex-wrap gap-1.5">
          <button id="btnFixReplyRun" class="px-2.5 py-1 rounded-lg bg-sky-500/20 border border-sky-400/40 text-sky-200 text-[11px] font-semibold">Extract &amp; validate</button>
          <button id="btnFixReplyCopy" class="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[11px] font-semibold" disabled>Copy JSON</button>
          <button id="btnFixReplyImport" class="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[11px] font-semibold" disabled>Open in Import diff</button>
        </div>
        <div id="fixReplyOut" class="text-[11px] text-slate-300"></div>
      </div>
    </details>
  `);
  bindSalvageTool();
  loader.$("btnDlPrompts").addEventListener("click", () => downloadText("expand_prompts.md", `${EXPAND_PROMPTS_MD}\n---\n\n## Output Contract (strict — the studio appends this to every copy it makes)\n\n\`\`\`text\n${outputContract()}\n\`\`\`\n`));
  const copyTxt = (t, label) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(t).then(() => showToast(`Copied ${label} inspiration prompt!`, "success")).catch(() => { downloadText("live_prompt.txt", t); });
    } else {
      downloadText("live_prompt.txt", t);
    }
  };
  loader.$("btnCopyLiveC").addEventListener("click", () => {
    const prompt = `${taskHeader("Design ONE new ASCEND Bestiary creature (or variant/evolution) inspired by the CURRENT INSPIRATION entry below. Keep the Wild vs. Raised rule intact, include all 14 defense_stats, and use only valid ASCEND stats. Reply with the new creature's JSON object only.")}${promptRulesBlock("data/creatures.json")}Create a new ASCEND Bestiary creature (or variant/evolution) inspired by our current entry below. Keep the Wild vs. Raised rule intact (do not change without asking), include all 14 defense_stats, and use only valid ASCEND stats.\n\nCURRENT INSPIRATION (${curC.species}):\n${JSON.stringify(curC, null, 2)}\n\nOutput ONLY valid JSON:\n\n${outputContract()}`;
    copyTxt(prompt, curC.species);
  });
  loader.$("btnCopyLiveS").addEventListener("click", () => {
    const prompt = `${taskHeader("Design ONE new ASCEND skill inspired by the CURRENT INSPIRATION skill below. Pure Active skills have damage_types/base_power/cost and NO stat_buffs; Passive skills have stat_buffs; Active + Passive has both. Reply with the new skill's JSON object only.")}${promptRulesBlock("data/skills.json")}Create a new ASCEND skill inspired by '${curS.name}'. Remember: Pure Active skills have damage_types/base_power/cost and NO stat_buffs; Passive skills have stat_buffs; Active + Passive has both.\n\nCURRENT INSPIRATION (${curS.name}):\n${JSON.stringify(curS, null, 2)}\n\nOutput ONLY valid JSON:\n\n${outputContract()}`;
    copyTxt(prompt, curS.name);
  });
  loader.$("btnCopyLiveE").addEventListener("click", () => {
    const eqName = curE?.name || "Spear of Dawn";
    const prompt = `${taskHeader("Design ONE new ASCEND weapon, armor, or accessory for equipment.json inspired by the CURRENT INSPIRATION entry below. Keep the armor shape: highest VS Slash, roughly equal Physical DEF and VS Thrust, lowest VS Strike. Equipment buffs apply in combat only and never count toward evolution requirements. Reply with the new item's JSON object only.")}${promptRulesBlock("data/equipment.json")}Create a new ASCEND weapon, armor, or accessory for equipment.json, inspired by the entry below. Keep the style and balance of our existing gear. Remember the armor shape: highest VS Slash, roughly equal Physical DEF and VS Thrust, lowest VS Strike. Equipment/armor buffs apply in combat only and do NOT count toward evolution requirements (skills do).\n\nCURRENT INSPIRATION (${eqName}):\n${JSON.stringify(curE, null, 2)}\n\nOutput ONLY valid JSON for one object in equipment.json:\n\n${outputContract()}`;
    copyTxt(prompt, eqName);
  });
  document.querySelectorAll(".btn-copy-template").forEach(b => b.addEventListener("click", () => {
    const t = promptTemplates()[Number(b.dataset.tplIdx)];
    copyTxt(t.filled, t.title);
  }));
}

const SAVE_SLOT_COUNT = 5;
const saveSlotKey = n => `ascend_save_slot_${n}`;
// Slots live in IndexedDB (no quota ceiling) WITH base64 portraits included —
// restoring a slot brings the pictures back too. Legacy localStorage slots
// (images stripped) migrate in on first open.
function readSaveSlot(n) {
  try {
    const raw = localStorage.getItem(saveSlotKey(n));
    if (!raw) return null;
    const d = JSON.parse(raw);
    return { data: d, meta: d.slot_meta || { at: d.exported_at || null, creatures: Array.isArray(d.creatures) ? d.creatures.length : null } };
  } catch (e) { return null; }
}
function slotSummary(meta) {
  const when = meta && meta.at ? new Date(meta.at).toLocaleString() : "unknown date";
  const n = meta && typeof meta.creatures === "number" ? ` · ${meta.creatures} species` : "";
  return `${when}${n}`;
}
function openSaveSlotsModal() {
  const legacy = {};
  for (let i = 1; i <= SAVE_SLOT_COUNT; i++) { const s = readSaveSlot(i); if (s) { legacy[i] = s.data; try { localStorage.removeItem(saveSlotKey(i)); } catch (e) {} } }
  const loadSlot = (n, cb) => idbKvGet(`save_slot_${n}`, v => { if (v) return cb(v); if (legacy[n]) { idbKvPut(`save_slot_${n}`, legacy[n]); return cb(legacy[n]); } cb(null); });
  openModal("Save Slots", `<div class="text-xs text-slate-400 py-4 text-center">Loading slots&hellip;</div>`);
  const loaded = {}; let pending = SAVE_SLOT_COUNT;
  const renderSlots = () => {
    if (document.getElementById("modalTitle").textContent !== "Save Slots") return;
    const rows = [];
    for (let i = 1; i <= SAVE_SLOT_COUNT; i++) {
      const slot = loaded[i] ? { data: loaded[i], meta: loaded[i].slot_meta || { at: loaded[i].exported_at || null, creatures: Array.isArray(loaded[i].creatures) ? loaded[i].creatures.length : null } } : null;
      rows.push(`
      <div class="bg-[#0d111a] border border-[#273046] rounded-xl p-3 space-y-1.5">
        <div class="flex items-center justify-between gap-2">
          <div class="font-semibold ${slot ? "text-sky-200" : "text-slate-500"}">Slot ${i}</div>
          <div class="text-[11px] text-slate-400">${slot ? escapeHtml(slotSummary(slot.meta)) : "empty"}</div>
        </div>
        ${slot && slot.meta && slot.meta.name ? `<div class="text-xs text-amber-200">&ldquo;${escapeHtml(slot.meta.name)}&rdquo;</div>` : ""}
        <div class="flex flex-wrap gap-1.5">
          <button data-slot="${i}" class="slotSave px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-medium">${slot ? "Overwrite" : "Save here"}</button>
          <button data-slot="${i}" class="slotLoad px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-medium" ${slot ? "" : "disabled"}>Restore</button>
          <button data-slot="${i}" class="slotExport px-2.5 py-1 rounded-lg bg-[#161e2f] border border-[#2f3c59] text-slate-300 text-xs" ${slot ? "" : "disabled"}>Download</button>
          <button data-slot="${i}" class="slotDelete px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-400/30 text-rose-200 text-xs" ${slot ? "" : "disabled"}>Delete</button>
        </div>
      </div>`);
    }
    openModal("Save Slots", `
    <p class="text-xs text-slate-400 mb-3">Named snapshots of the whole workspace &mdash; stored in this browser <b>with portraits</b> (IndexedDB, no size ceiling). The auto-save keeps working independently; these slots are manual checkpoints you can jump back to.</p>
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">${rows.join("")}</div>
  `);
    const nameFor = def => prompt("Name this snapshot (optional):", def || "") ?? "";
    document.querySelectorAll(".slotSave").forEach(b => b.addEventListener("click", () => {
      const n = Number(b.dataset.slot);
      const existing = loaded[n] ? { meta: loaded[n].slot_meta } : null;
      const label = nameFor(existing && existing.meta && existing.meta.name ? existing.meta.name : "");
      const payload = buildSavePayload();
      payload.slot_meta = { name: label, at: new Date().toISOString(), creatures: state.creatures.length };
      idbKvPut(`save_slot_${n}`, payload, ok => {
        if (ok) { showToast(`Workspace saved to slot ${n} (portraits included).`, "success"); openSaveSlotsModal(); }
        else showToast(`Slot save failed (IndexedDB unavailable?): ${payload.creatures.length} creatures too large to store.`, "error");
      });
    }));
    document.querySelectorAll(".slotLoad").forEach(b => b.addEventListener("click", () => {
      const n = Number(b.dataset.slot);
      const slot = loaded[n]; if (!slot) return;
      const meta = slot.slot_meta || { at: slot.exported_at, creatures: Array.isArray(slot.creatures) ? slot.creatures.length : null };
      confirmModal(`Restore slot ${n}?`, `Replaces the current workspace with the snapshot from ${escapeHtml(slotSummary(meta))} (undoable).`, () => {
        try {
          const d = JSON.parse(JSON.stringify(slot));
          delete d.slot_meta;
          pushUndoSnapshot("Restore slot");
          idbSave(d);
          try { localStorage.setItem(SAVE_KEY, JSON.stringify(window.ASCEND_RULES.stripForLocal(d))); } catch (e) { idbQuotaFallback(); }
          showToast(`Slot ${n} restored — reloading the page.`, "success");
          setTimeout(() => location.reload(), 600);
        } catch (e) { showToast(`Restore failed: ${e.message || e}`, "error"); }
      });
    }));
    document.querySelectorAll(".slotExport").forEach(b => b.addEventListener("click", () => {
      const n = Number(b.dataset.slot);
      if (!loaded[n]) return;
      downloadText(`ascend_slot_${n}.json`, JSON.stringify(loaded[n], null, 2));
    }));
    document.querySelectorAll(".slotDelete").forEach(b => b.addEventListener("click", () => {
      const n = Number(b.dataset.slot);
      if (!loaded[n]) return;
      const meta = loaded[n].slot_meta || { at: loaded[n].exported_at, creatures: Array.isArray(loaded[n].creatures) ? loaded[n].creatures.length : null };
      confirmModal(`Delete slot ${n}?`, `Removes the snapshot from ${escapeHtml(slotSummary(meta))}. This cannot be undone.`, () => {
        idbKvPut(`save_slot_${n}`, null, () => { showToast(`Slot ${n} deleted.`, "info"); openSaveSlotsModal(); });
      });
    }));
  };
  for (let i = 1; i <= SAVE_SLOT_COUNT; i++) loadSlot(i, v => { loaded[i] = v; if (--pending === 0) renderSlots(); });
}

function handleImportFiles(files) {
  if (!files.length) return;
  if (files.length === 1) {
    const r = new FileReader();
    r.onload = () => { try { openImportDiffModal(JSON.parse(r.result)); } catch (err) { showToast("Failed to parse JSON.", "error"); } };
    r.readAsText(files[0]); return;
  }
  let done = 0;
  const merged = { schema:4, creatures: [], evolutions: [], skills: [], equipment: [], titles: [], specimenRecords: [] };
  const seen = { creatures: new Set(), evolutions: new Set(), skills: new Set(), equipment: new Set(), titles: new Set(), specimenRecords: new Set() };
  const keyOf = { creatures: c => c.species, evolutions: e => e.node_id, skills: s => s.skill_id, equipment: e => e.equip_id, titles: t => t.title_id, specimenRecords: r => r.specimen_id };
  const addRecords = (kind, records) => (records || []).forEach(record => {
    const key = keyOf[kind](record);
    if (key && !seen[kind].has(key)) { seen[kind].add(key); merged[kind].push(record); }
  });
  files.forEach(file => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (Array.isArray(data)) {
          const first = data[0] || {};
          if ("species" in first) addRecords("creatures", migrateDataset({ creatures:data }, { importing:true }).creatures);
          else if ("source_species" in first) addRecords("evolutions", data);
          else if ("skill_id" in first) addRecords("skills", data);
          else if ("equip_id" in first) addRecords("equipment", data);
          else if ("title_id" in first) addRecords("titles", data);
          else if ("specimen_id" in first) addRecords("specimenRecords", migrateDataset({ specimenRecords:data }, { importing:true }).specimenRecords);
        } else if (data && typeof data === "object") {
          migrateDataset(data, { importing:true });
          ["creatures","evolutions","skills","equipment","titles","specimenRecords"].forEach(kind => {
            if (Array.isArray(data[kind])) addRecords(kind, data[kind]);
          });
          if (data.trainingDefs) merged.trainingDefs = data.trainingDefs;
          if (Array.isArray(data.regions)) merged.regions = data.regions;
        }
      } catch (err) { showToast(`Failed to parse ${file.name}.`, "error"); }
      if (++done === files.length) {
        const plan = { schema:4 };
        ["creatures","evolutions","skills","equipment","titles","specimenRecords"].forEach(kind => { if (merged[kind].length) plan[kind] = merged[kind]; });
        if (merged.trainingDefs) plan.trainingDefs = merged.trainingDefs;
        if (merged.regions) plan.regions = merged.regions;
        Object.keys(plan).length > 1 ? openImportDiffModal(plan) : showToast("No importable datasets found in those files.", "error");
      }
    };
    reader.readAsText(file);
  });
}

function openImportExportModal() {
  openModal("Import / Export All Project Files", `
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
      <div class="bg-[#0d111a] border border-[#273046] rounded-xl p-3.5 space-y-2">
        <div class="font-semibold text-amber-200">Export Files</div>
        <button id="expCreatures" class="w-full py-2 rounded-lg bg-[#161e2f] border border-[#2f3c59] text-slate-100">Download creatures.json (${state.creatures.length})</button>
        <button id="expEvolutions" class="w-full py-2 rounded-lg bg-[#161e2f] border border-[#2f3c59] text-slate-100">Download evolutions.json (${state.evolutions.length})</button>
        <button id="expSkills" class="w-full py-2 rounded-lg bg-[#161e2f] border border-[#2f3c59] text-slate-100">Download skills.json (${state.skills.length})</button>
        <button id="expEquip" class="w-full py-2 rounded-lg bg-[#161e2f] border border-[#2f3c59] text-slate-100">Download equipment.json (${state.equipment.length})</button>
        <button id="expTitles" class="w-full py-2 rounded-lg bg-[#161e2f] border border-[#2f3c59] text-slate-100">Download titles.json (${state.titles.length})</button>
        <button id="expTrainDefs" class="w-full py-2 rounded-lg bg-[#161e2f] border border-[#2f3c59] text-slate-100">Download training_definitions.json</button>
        <button id="expBundle" class="w-full py-2 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-100 font-semibold">Download full bundle (schema 4)</button>
        <button id="expFilteredJson" class="w-full py-2 rounded-lg bg-[#161e2f] border border-[#2f3c59] text-slate-100" title="Export only the species matching the current search + tier/rarity/lineage filters">Download filtered selection (JSON)</button>
        <button id="expRosterCsv" class="w-full py-2 rounded-lg bg-[#161e2f] border border-[#2f3c59] text-slate-100" title="Spreadsheet-friendly CSV of the roster">Download roster CSV</button>
        <button id="btnRestoreBackup" class="w-full py-2 rounded-lg bg-sky-500/10 border border-sky-400/30 text-sky-200" title="Restore the automatic snapshot taken before the last import">Restore pre-import backup</button>
      </div>
      <div class="bg-[#0d111a] border border-[#273046] rounded-xl p-3.5 space-y-2.5">
        <div class="font-semibold text-sky-200">Import JSON</div>
        <p class="text-slate-400">Auto-detects creatures, evolutions, skills, equipment, titles, specimen records, and training definitions JSON.</p>
        <button id="btnTriggerImport" class="w-full py-2.5 rounded-lg bg-sky-500/20 border border-sky-400/40 text-sky-100 font-semibold">Choose JSON File to Import</button>
        <button id="btnResetDefaults" class="w-full py-2 rounded-lg bg-rose-500/15 border border-rose-400/30 text-rose-200">Reset to Factory Data</button>
      </div>
    </div>
  `);
  loader.$("expCreatures").addEventListener("click", () => downloadText("creatures.json", JSON.stringify(state.creatures, null, 2)));
  loader.$("expEvolutions").addEventListener("click", () => downloadText("evolutions.json", JSON.stringify(state.evolutions, null, 2)));
  loader.$("expSkills").addEventListener("click", () => downloadText("skills.json", JSON.stringify(state.skills, null, 2)));
  loader.$("expEquip").addEventListener("click", () => downloadText("equipment.json", JSON.stringify(state.equipment, null, 2)));
  loader.$("expTitles").addEventListener("click", () => downloadText("titles.json", JSON.stringify(state.titles, null, 2)));
  loader.$("expTrainDefs").addEventListener("click", () => downloadText("training_definitions.json", JSON.stringify(state.trainingDefs, null, 2)));
  loader.$("expBundle").addEventListener("click", () => {
    const backup = buildSavePayload();
    backup.exported_at = new Date().toISOString();
    downloadText("ascend_bundle.json", JSON.stringify(backup, null, 2));
  });
  loader.$("expFilteredJson").addEventListener("click", () => {
    const sel = getFilteredCreatures();
    if (!sel.length) { showToast("No species match the current filters.", "warn"); return; }
    downloadText("ascend_filtered_selection.json", JSON.stringify({ schema: 4, exported_at: new Date().toISOString(), creatures: cloneDeep(sel) }, null, 2));
    showToast(`Exported ${sel.length} filtered species.`, "success");
  });
  loader.$("expRosterCsv").addEventListener("click", () => {
    downloadText("ascend_roster.csv", rosterCsvText());
    showToast("Roster CSV exported (" + state.creatures.length + " species).", "success");
  });
  loader.$("btnRestoreBackup").addEventListener("click", () => {
    try {
      const open = indexedDB.open("ascend_images", 1);
      open.onupgradeneeded = () => { const db = open.result; if (!db.objectStoreNames.contains("kv")) db.createObjectStore("kv"); };
      open.onsuccess = () => {
        const db = open.result;
        const rq = db.transaction("kv", "readonly").objectStore("kv").get("pre_import_backup");
        rq.onsuccess = () => {
          const snap = rq.result;
          if (!snap) { showToast("No pre-import backup stored yet.", "warn"); return; }
          confirmModal("Restore pre-import backup?", `Snapshot taken ${new Date(snap.at).toLocaleString()} — replaces the current dataset (undoable).`, () => {
            pushUndoSnapshot("Restore backup");
            state.creatures = cloneDeep(snap.creatures || []);
            state.evolutions = cloneDeep(snap.evolutions || []);
            state.skills = cloneDeep(snap.skills || []);
            state.equipment = cloneDeep(snap.equipment || []);
            state.trainingDefs = cloneDeep(snap.trainingDefs || state.trainingDefs);
            state.regions = cloneDeep(snap.regions || []);
            state.titles = cloneDeep(snap.titles || []);
            state.specimenRecords = cloneDeep(snap.specimenRecords || []);
            if (snap.nodePositions && typeof snap.nodePositions === "object") state.nodePositions = cloneDeep(snap.nodePositions);
            if (snap.skillMapPositions && typeof snap.skillMapPositions === "object") state.skillMapPositions = cloneDeep(snap.skillMapPositions);
            state.skillMapCamera = cloneDeep(snap.skillMapCamera || state.skillMapCamera);
            state.skillMapSelectedId = snap.skillMapSelectedId || null;
            state.selectedSpecies = snap.selectedSpecies || state.creatures[0]?.species || null;
            state.selectedSkillId = snap.selectedSkillId || null;
            state.selectedEquipId = snap.selectedEquipId || null;
            state.collapsedRoots = cloneDeep(snap.collapsedRoots || []);
            if (typeof snap.showAllCodex === "boolean") state.showAllCodex = snap.showAllCodex;
            if (Array.isArray(snap.pinned)) state.pinned = cloneDeep(snap.pinned);
            if (Array.isArray(snap.recent)) state.recent = cloneDeep(snap.recent);
            if (Array.isArray(snap.history)) state.history = cloneDeep(snap.history);
            if (snap.lang) state.lang = snap.lang;
            if (snap.season) state.season = snap.season;
            if (Array.isArray(snap.cameraPresets)) state.cameraPresets = cloneDeep(snap.cameraPresets);
            if (Array.isArray(snap.goldenSet)) state.goldenSet = cloneDeep(snap.goldenSet);
            if (Array.isArray(snap.trainingJournal)) state.trainingJournal = cloneDeep(snap.trainingJournal);
            if (Array.isArray(snap.savedTeams)) state.savedTeams = cloneDeep(snap.savedTeams);
            if (snap.creatureVersions && typeof snap.creatureVersions === "object") state.creatureVersions = cloneDeep(snap.creatureVersions);
            if (snap.dpoRejectedEdits && typeof snap.dpoRejectedEdits === "object") state.dpoRejectedEdits = cloneDeep(snap.dpoRejectedEdits);
            if (snap.specimens && typeof snap.specimens === "object") state.specimens = cloneDeep(snap.specimens);
            if (snap.workspaceExtras && typeof snap.workspaceExtras === "object") state.workspaceExtras = cloneDeep(snap.workspaceExtras);
            if (snap.promptAspectSettings && typeof snap.promptAspectSettings === "object") state.promptAspectSettings = normalizePromptAspectSettings(snap.promptAspectSettings);
            if (Array.isArray(snap.promptContextProfiles)) state.promptContextProfiles = normalizePromptContextProfiles(snap.promptContextProfiles);
            if (snap.promptSpeciesOverrides && typeof snap.promptSpeciesOverrides === "object") state.promptSpeciesOverrides = cloneDeep(snap.promptSpeciesOverrides);
            if (Array.isArray(snap.promptContextHistory)) state.promptContextHistory = cloneDeep(snap.promptContextHistory).slice(0, 100);
            if (snap.promptSourcePriority && typeof snap.promptSourcePriority === "object") state.promptSourcePriority = normalizePromptSourcePriority(snap.promptSourcePriority);
            if (snap.promptProficiencyScope) state.promptProficiencyScope = snap.promptProficiencyScope;
            if (snap.promptPanelScopes && typeof snap.promptPanelScopes === "object") state.promptPanelScopes = cloneDeep(snap.promptPanelScopes);
            if (Array.isArray(snap.promptCustomAspects)) {
              state.promptCustomAspects = [];
              snap.promptCustomAspects.forEach(aspect => { try { registerPromptCustomAspect(aspect?.label, aspect?.description, aspect?.key, aspect?.aliases || []); } catch (e) {} });
            }
            if (typeof snap.edgeLabels === "boolean") state.edgeLabels = snap.edgeLabels;
            if (typeof snap.nodePowerSize === "boolean") state.nodePowerSize = snap.nodePowerSize;
            if (typeof snap.densityHeat === "boolean") state.densityHeat = snap.densityHeat;
            if (typeof snap.layoutLock === "boolean") state.layoutLock = snap.layoutLock;
            if (snap.ui) {
              if (snap.ui.viewMode) state.viewMode = snap.ui.viewMode;
              if (typeof snap.ui.zoom === "number") state.zoom = snap.ui.zoom;
              if (snap.ui.pan) state.pan = cloneDeep(snap.ui.pan);
              if (typeof snap.ui.showPortraits === "boolean") state.showPortraits = snap.ui.showPortraits;
              if (typeof snap.ui.playerPreview === "boolean") state.playerPreview = snap.ui.playerPreview;
              if (snap.ui.theme) state.theme = snap.ui.theme;
              if (typeof snap.ui.envOverlay === "boolean") state.envOverlay = snap.ui.envOverlay;
              if (snap.ui.filters) Object.assign(state, snap.ui.filters);
            }
            if (Array.isArray(snap.historyRing)) state.historyRing = cloneDeep(snap.historyRing);
            if (window.ASCEND_I18N) window.ASCEND_I18N.setLang(state.lang || "en");
            applyTheme(state.theme);
            setImportBaseline();
            saveStateLocal(); closeModal(); renderAll(); mergeImagesFromIdb();
            showToast("Full pre-import workspace backup restored.", "success");
          });
        };
      };
    } catch (e) { showToast("Backup restore unavailable in this browser.", "warn"); }
  });
  loader.$("btnTriggerImport").addEventListener("click", () => loader.$("fileImportInput").click());
  loader.$("btnResetDefaults").addEventListener("click", () => confirmModal("Reset to factory data?", "This replaces all current creatures, paths, skills and equipment with the bundled defaults. You can undo afterwards.", () => {
    pushUndoSnapshot("Reset");
    state.creatures = JSON.parse(JSON.stringify(window.ASCEND_DATA.creatures)); state.evolutions = JSON.parse(JSON.stringify(window.ASCEND_DATA.evolutions));
    state.skills = JSON.parse(JSON.stringify(window.ASCEND_DATA.skills)); state.equipment = JSON.parse(JSON.stringify(window.ASCEND_DATA.equipment));
    state.titles = JSON.parse(JSON.stringify(window.ASCEND_DATA.titles || [])); state.specimenRecords = [];
    state.nodePositions = {}; computeAutoLayout(); renderAll(); showToast("Reset to factory data.", "success");
  }));
}

function downloadText(fn, content) {
  const b = new Blob([content], { type: "text/plain;charset=utf-8" }), u = URL.createObjectURL(b), a = document.createElement("a");
  a.href = u; a.download = fn; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(u);
}

function downloadCardPng(c) {
  let url;
  try { url = URL.createObjectURL(new Blob([printableCardSvg(c)], { type: "image/svg+xml;charset=utf-8" })); }
  catch (e) { showToast("PNG export failed — use Card SVG instead.", "warn"); return; }
  const img = new Image();
  img.onload = () => {
    try {
      const cv = document.createElement("canvas");
      cv.width = 880; cv.height = 1240;
      const ctx = cv.getContext("2d");
      if (!ctx) throw new Error("no 2d context");
      ctx.drawImage(img, 0, 0, cv.width, cv.height);
      cv.toBlob(b => {
        if (!b) { showToast("PNG encoding failed — use Card SVG instead.", "warn"); return; }
        const u = URL.createObjectURL(b), a = document.createElement("a");
        a.href = u; a.download = `card_${c.species.replace(/\s+/g, "_")}.png`;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(u), 2000);
        showToast("Printable card PNG downloaded.", "success");
      }, "image/png");
    } catch (e) { showToast("PNG export not supported here — use Card SVG instead.", "warn"); }
    URL.revokeObjectURL(url);
  };
  img.onerror = () => { URL.revokeObjectURL(url); showToast("PNG export failed — use Card SVG instead.", "warn"); };
  img.src = url;
}

function zoomAroundPoint(newZoom, cx, cy) {
  const vw = loader.$("viewWeb"), r = vw.getBoundingClientRect(), mx = cx - r.left, my = cy - r.top;
  const clamped = Math.max(0.25, Math.min(2.2, Number(newZoom.toFixed(3))));
  const wx = (mx - state.pan.x) / state.zoom, wy = (my - state.pan.y) / state.zoom;
  state.zoom = clamped; state.pan.x = mx - wx * clamped; state.pan.y = my - wy * clamped;
  loader.$("webStage").style.transform = `translate(${state.pan.x}px, ${state.pan.y}px) scale(${state.zoom})`;
  loader.$("zoomLevelLabel").textContent = `${Math.round(state.zoom * 100)}%`;
  updateMinimap();
}

// One delegated listener per index list (codex / skills / equipment) instead of
// re-binding every card on each render.
function bindIndexDelegation() {
  const bindList = (id, sel, fn) => {
    const el = loader.$(id);
    if (!el || el._delegated) return;
    el._delegated = true;
    el.addEventListener("click", e => { const b = e.target.closest(sel); if (b && el.contains(b)) fn(b); });
  };
  bindList("codexIndexList", ".codex-idx-btn", b => selectSpecies(b.dataset.species));
  bindList("skillsIndexList", ".skill-idx-btn", b => { state.selectedSkillId = b.dataset.skillId; state.skillPreviewLevel = 1; saveStateLocal(); renderSkillsPage(); });
  bindList("equipIndexList", ".eq-idx-btn", b => { state.selectedEquipId = b.dataset.eqId; renderEquipmentPage(); });
}

function initEvents() {
  bindIndexDelegation();
  loader.$("btnViewWeb").addEventListener("click", () => { state.viewMode = "web"; syncHash(); renderAll(); });
  loader.$("btnViewCodex").addEventListener("click", () => { state.viewMode = "codex"; syncHash(); renderAll(); });
  loader.$("btnViewSkills").addEventListener("click", () => { state.viewMode = "skills"; syncHash(); renderAll(); });
  loader.$("btnViewSkillMap").addEventListener("click", () => { state.viewMode = "skillmap"; syncHash(); renderAll(); });
  loader.$("btnViewEquip").addEventListener("click", () => { state.viewMode = "equip"; syncHash(); renderAll(); });

  // Choose Random Card Button
  loader.$("btnRandomCard").addEventListener("click", () => {
    const pool = state.creatures.filter(c => !shouldHideSecret(c));
    if (!pool.length) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (state.viewMode === "skills" || state.viewMode === "equip" || state.viewMode === "skillmap") state.viewMode = "codex";
    selectSpecies(pick.species);
    showToast(`Randomly selected: ${pick.species} (Tier ${pick.tier})`, "info");
  });

  loader.$("btnTogglePreview").addEventListener("click", () => { state.playerPreview = !state.playerPreview; renderAll(); });
  loader.$("btnToggleImages").addEventListener("click", () => { state.showPortraits = !state.showPortraits; renderAll(); });
  loader.$("btnCompare").addEventListener("click", () => openCompareModal());
  loader.$("btnNextOrderGuide").addEventListener("click", openNextOrderModal);
  loader.$("btnPrompts").addEventListener("click", openPromptsModal);
  loader.$("btnImportExport").addEventListener("click", openImportExportModal);
  loader.$("btnCloseModal").addEventListener("click", closeModal);
  loader.$("modalBackdrop").addEventListener("click", (e) => { if (e.target.id === "modalBackdrop") closeModal(); });

  [["btnToolsMenu", "toolsMenuPanel"], ["btnStudioMenu", "studioMenuPanel"], ["btnMapMenu", "mapMenuPanel"]].forEach(([btnId, panelId]) => {
    const btn = loader.$(btnId), panel = loader.$(panelId);
    if (!btn || !panel) return;
    const isMapMenu = panelId === "mapMenuPanel";
    if (isMapMenu && panel.parentElement !== document.body) {
      panel.classList.add("hdr-menu-portal");
      document.documentElement.appendChild(panel);
    }
    const showMenu = focusLast => {
      openHeaderMenu(btn, panel, focusLast);
      if (isMapMenu) positionMapMenuPanel(btn, panel);
    };
    btn.addEventListener("click", e => {
      e.stopPropagation();
      const wasOpen = !panel.classList.contains("hidden");
      if (wasOpen) closeHeaderMenus();
      else showMenu(false);
    });
    btn.addEventListener("keydown", e => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        showMenu(e.key === "ArrowUp");
      } else if (e.key === "Escape" && !panel.classList.contains("hidden")) {
        e.preventDefault();
        e.stopPropagation();
        closeHeaderMenus(true);
      }
    });
    panel.addEventListener("keydown", e => {
      const items = Array.from(panel.querySelectorAll(".hdr-menu-item:not([disabled])"));
      const index = items.indexOf(document.activeElement);
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closeHeaderMenus(true);
        return;
      }
      if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Home" || e.key === "End") {
        e.preventDefault();
        e.stopPropagation();
        if (!items.length) return;
        let next = index < 0 ? 0 : index;
        if (e.key === "ArrowDown") next = (next + 1) % items.length;
        if (e.key === "ArrowUp") next = (next - 1 + items.length) % items.length;
        if (e.key === "Home") next = 0;
        if (e.key === "End") next = items.length - 1;
        items[next].focus();
      }
    });
    panel.addEventListener("click", e => {
      if (e.target.closest(".hdr-menu-item")) closeHeaderMenus(true);
    }, true);
  });
  document.addEventListener("click", e => {
    const openPanel = document.querySelector(".hdr-menu-panel:not(.hidden)");
    if (!e.target.closest(".hdr-menu") && !(openPanel && openPanel.contains(e.target))) closeHeaderMenus();
  });
  document.addEventListener("focusin", e => {
    const openPanel = document.querySelector(".hdr-menu-panel:not(.hidden)");
    const trigger = openPanel && document.querySelector(`.hdr-menu > button[aria-controls="${openPanel.id}"]`);
    if (openPanel && !openPanel.contains(e.target) && !(trigger && trigger.contains(e.target))) closeHeaderMenus();
  });
  const repositionMapMenu = () => {
    const panel = loader.$("mapMenuPanel");
    if (panel && !panel.classList.contains("hidden")) positionMapMenuPanel(loader.$("btnMapMenu"), panel);
  };
  window.addEventListener("resize", repositionMapMenu);
  window.addEventListener("scroll", repositionMapMenu, true);

  bindRecentSearches(loader.$("searchInput"));

  loader.$("btnAddNewRoot").addEventListener("click", openAddRootModal);
  loader.$("btnAddPathExisting").addEventListener("click", openAddPathExistingModal);
  loader.$("btnAddCreature").addEventListener("click", openNewCreatureModal);
  loader.$("btnAddSkill").addEventListener("click", () => openSkillModal(null));
  loader.$("btnAddEquip").addEventListener("click", () => openEquipModal(null));
  loader.$("btnUndoShift").addEventListener("click", undoAction);

  loader.$("searchInput").addEventListener("input", debounce(e => { state.searchQuery = e.target.value; scheduleRender(); }, 150));
  loader.$("filterTier").addEventListener("change", e => { state.filterTier = e.target.value; renderAll(); });
  loader.$("filterRarity").addEventListener("change", e => { state.filterRarity = e.target.value; renderAll(); });
  loader.$("filterRank").addEventListener("change", e => { state.filterRank = e.target.value; renderAll(); });
  loader.$("filterRoot").addEventListener("change", e => { state.filterRoot = e.target.value; renderAll(); });

  loader.$("skillSearchInput").addEventListener("input", debounce(e => { state.skillSearch = e.target.value; scheduleRender(); }, 150));
  loader.$("filterSkillTag").addEventListener("change", e => { state.filterSkillTag = e.target.value; renderSkillsPage(); });
  loader.$("filterSkillRank").addEventListener("change", e => { state.filterSkillRank = e.target.value; renderSkillsPage(); });
  loader.$("filterSkillAct").addEventListener("change", e => { state.filterSkillAct = e.target.value; renderSkillsPage(); });

  loader.$("equipSearchInput").addEventListener("input", debounce(e => { state.equipSearch = e.target.value; scheduleRender(); }, 150));
  loader.$("filterEquipSlot").addEventListener("change", e => { state.filterEquipSlot = e.target.value; renderEquipmentPage(); });

  // Ctrl/Cmd-drag on the background = marquee multi-select (A6)
  function startMarqueeSelect(ev) {
    const vw = loader.$("viewWeb");
    const rect = document.createElement("div");
    rect.id = "marqueeRect";
    rect.style.cssText = "position:fixed;z-index:40;border:1px solid #38bdf8;background:rgba(56,189,248,0.12);pointer-events:none;";
    document.body.appendChild(rect);
    const sxp = ev.clientX, syp = ev.clientY;
    const move = e => {
      const x = Math.min(sxp, e.clientX), y = Math.min(syp, e.clientY);
      rect.style.left = x + "px"; rect.style.top = y + "px";
      rect.style.width = Math.abs(e.clientX - sxp) + "px"; rect.style.height = Math.abs(e.clientY - syp) + "px";
    };
    const up = e => {
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up);
      rect.remove();
      const x0 = (Math.min(sxp, e.clientX) - state.pan.x) / state.zoom, y0 = (Math.min(syp, e.clientY) - state.pan.y) / state.zoom;
      const x1 = (Math.max(sxp, e.clientX) - state.pan.x) / state.zoom, y1 = (Math.max(syp, e.clientY) - state.pan.y) / state.zoom;
      if (x1 - x0 < 6 && y1 - y0 < 6) return;
      const hits = state.creatures.filter(c => { const p = state.nodePositions[c.species]; return p && p.x + 164 >= x0 && p.x <= x1 && p.y + 60 >= y0 && p.y <= y1; }).map(c => c.species);
      if (e.shiftKey) hits.forEach(s => { if (!state.selectedSet.includes(s)) state.selectedSet.push(s); });
      else state.selectedSet = hits;
      renderWeb();
      showToast(hits.length ? `${hits.length} species selected — drag to move, or use Bulk Edit.` : "Marquee selected no species.", hits.length ? "info" : "warn");
    };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  }

  // Minimap click/drag navigates the viewport (A5)
  const mmEl = loader.$("minimap");
  if (mmEl && !mmEl.dataset.navBound) {
    mmEl.dataset.navBound = "1";
    const mmJump = e => {
      const r = mmEl.getBoundingClientRect();
      const fx = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      const fy = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
      const vw = loader.$("viewWeb");
      state.pan.x = vw.clientWidth / 2 - fx * 4000 * state.zoom;
      state.pan.y = vw.clientHeight / 2 - fy * 3000 * state.zoom;
      loader.$("webStage").style.transform = `translate(${state.pan.x}px, ${state.pan.y}px) scale(${state.zoom})`;
      updateMinimap();
    };
    mmEl.addEventListener("pointerdown", e => { e.preventDefault(); mmEl.setPointerCapture && mmEl.setPointerCapture(e.pointerId); mmJump(e); const mv = ev => mmJump(ev); const up = () => { mmEl.removeEventListener("pointermove", mv); mmEl.removeEventListener("pointerup", up); }; mmEl.addEventListener("pointermove", mv); mmEl.addEventListener("pointerup", up); });
  }

  loader.$("btnZoomIn").addEventListener("click", () => { const r = loader.$("viewWeb").getBoundingClientRect(); zoomAroundPoint(state.zoom * 1.1, r.left + r.width/2, r.top + r.height/2); });
  loader.$("btnZoomOut").addEventListener("click", () => { const r = loader.$("viewWeb").getBoundingClientRect(); zoomAroundPoint(state.zoom / 1.1, r.left + r.width/2, r.top + r.height/2); });
  loader.$("btnResetLayout").addEventListener("click", () => { computeAutoLayout(); state.edgeAnimate = true; state.pan = { x: 40, y: 40 }; state.zoom = 0.9; renderWeb(); });

  const vw = loader.$("viewWeb");
  let pan = false, sx = 0, sy = 0, ox = 0, oy = 0;
  vw.addEventListener("pointerdown", e => { if (e.target.closest(".web-node") || e.target.closest(".evo-edge-group")) return; if ((e.ctrlKey || e.metaKey) && !e.altKey) { startMarqueeSelect(e); return; } pan = true; sx = e.clientX; sy = e.clientY; ox = state.pan.x; oy = state.pan.y; });
  window.addEventListener("pointermove", e => { if (!pan) return; state.pan.x = ox + (e.clientX - sx); state.pan.y = oy + (e.clientY - sy); loader.$("webStage").style.transform = `translate(${state.pan.x}px, ${state.pan.y}px) scale(${state.zoom})`; updateMinimap(); });
  window.addEventListener("pointerup", () => { pan = false; });
  vw.addEventListener("wheel", e => { e.preventDefault(); zoomAroundPoint(state.zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08), e.clientX, e.clientY); }, { passive: false });
  vw.addEventListener("dblclick", e => { if (e.target.closest(".web-node") || e.target.closest(".evo-edge-group") || e.target.closest(".region-blob") || e.target.closest(".minimap")) return; fitToScreen(); showToast("Fit all species to screen.", "info"); });

  let dragDepth = 0;
  const dropOverlay = document.createElement("div");
  dropOverlay.id = "dropOverlay";
  dropOverlay.className = "hidden";
  dropOverlay.setAttribute("aria-hidden", "true");
  dropOverlay.style.cssText = "position:fixed;inset:0;z-index:100;display:none;align-items:center;justify-content:center;background:rgba(9,11,16,.82);border:3px dashed rgba(251,191,36,.5);pointer-events:none;";
  dropOverlay.innerHTML = `<div class="text-center"><div class="text-amber-200 font-semibold text-lg">Drop JSON to import</div><div class="text-xs text-slate-400 mt-1">creatures / evolutions / skills / equipment / training definitions &mdash; or a full backup</div></div>`;
  document.body.appendChild(dropOverlay);
  const dropShow = v => { dropOverlay.classList.toggle("hidden", !v); dropOverlay.style.display = v ? "flex" : "none"; };
  document.addEventListener("dragenter", e => { if (e.dataTransfer && [...(e.dataTransfer.types || [])].includes("Files")) { dragDepth++; dropShow(true); } });
  document.addEventListener("dragover", e => { if (dragDepth) e.preventDefault(); });
  document.addEventListener("dragleave", () => { if (dragDepth > 0) dragDepth--; if (!dragDepth) dropShow(false); });
  document.addEventListener("drop", e => {
    if (!dragDepth) return;
    dragDepth = 0; dropShow(false); e.preventDefault();
    const files = [...(e.dataTransfer ? e.dataTransfer.files : [])].filter(f => /\.json$/i.test(f.name) || f.type === "application/json");
    if (!files.length) { showToast("Drop a .json file to import.", "warn"); return; }
    if (files.length === 1 && /backup/i.test(files[0].name)) {
      const r = new FileReader();
      r.onload = () => {
        try {
          const d = JSON.parse(r.result);
          if (!d || (!Array.isArray(d.creatures) && !Array.isArray(d.creatureRecords))) throw new Error("no creature records found");
          pushUndoSnapshot("Restore Backup");
          localStorage.setItem(SAVE_KEY, JSON.stringify(d));
          if (d.ascend_tinder) { try { const inc = JSON.parse(JSON.stringify(d.ascend_tinder)); delete inc.webApiKey; const cur = JSON.parse(localStorage.getItem("ascend_tinder") || "{}"); if (cur.webApiKey) inc.webApiKey = cur.webApiKey; localStorage.setItem("ascend_tinder", JSON.stringify(inc)); } catch (err) {} }
          showToast("Backup restored — reloading the page.", "success");
          setTimeout(() => location.reload(), 600);
        } catch (err) { showToast(`Not a full backup (${err.message || err}) — opening dataset import instead.`, "warn"); handleImportFiles([files[0]]); }
      };
      r.readAsText(files[0]);
      return;
    }
    handleImportFiles(files);
  });

  loader.$("fileImportInput").addEventListener("change", e => { const files = [...e.target.files]; e.target.value = ""; if (files.length) handleImportFiles(files); });

  loader.$("portraitUploadInput").addEventListener("change", e => {
    const f = e.target.files[0], sp = e.target.dataset.targetSpecies; if (!f || !sp) return;
    const r = new FileReader(); r.onload = () => { const c = getCreature(sp); if (c) { downscaleImage(r.result, small => { pushUndoSnapshot("Add Image"); appendCreatureImage(c, small); saveStateLocal(); renderAll(); showToast("Image added (downscaled to 256px).", "success"); }); } }; r.readAsDataURL(f); e.target.value = "";
  });
}

document.addEventListener("DOMContentLoaded", () => {
  if (window.ASCEND_I18N) { window.ASCEND_I18N.setLang(state.lang || "en"); window.ASCEND_I18N.applyChrome(id => loader.$(id)); }
  if (!Object.keys(state.nodePositions).length) { computeAutoLayout(); state.edgeAnimate = true; }
  initEvents();
  initExtraEvents();
  applyTheme(state.theme);
  renderAll();
  applyHash();
  setImportBaseline();
  state.integritySaveSnapshot = saveRiskSnapshot();
});

// URL hash deep-links: #s=<species>&v=<view> restores selection + view (A2)
function syncHash() {
  const h = `#s=${encodeURIComponent(state.selectedSpecies || "")}&v=${state.viewMode || "web"}`;
  if (location.hash !== h) { try { history.replaceState(null, "", h); } catch (e) { location.hash = h; } }
}
function applyHash() {
  const m = (location.hash || "").match(/s=([^&]+)(&v=([a-z]+))?/);
  if (!m) return;
  if (m[3] && ["web", "codex", "skills", "skillmap", "equip", "fallen"].includes(m[3])) state.viewMode = m[3];
  const sp = decodeURIComponent(m[1]);
  if (sp && getCreature(sp)) selectSpecies(sp); else renderAll();
}

// =========================================================================
// NEW FEATURES: undo/redo, chrome, minimap, tooltips, radar, validation,
// simulator, import diff, fallen gallery, bulk edit, clone, inline bio,
// prompts, theme, keyboard shortcuts
// =========================================================================

let rafPending = false;
function scheduleRender() {
  if (rafPending) return;
  rafPending = true;
  requestAnimationFrame(() => { rafPending = false; renderAll(); });
}

function snapshotCurrent() { return captureUndoSnapshot("current"); }
function restoreSnapshot(s) {
  if (Array.isArray(s.creatures)) state.creatures = cloneDeep(s.creatures);
  if (Array.isArray(s.evolutions)) state.evolutions = cloneDeep(s.evolutions);
  if (Array.isArray(s.skills)) state.skills = cloneDeep(s.skills);
  if (Array.isArray(s.equipment)) state.equipment = cloneDeep(s.equipment);
  if (Array.isArray(s.titles)) state.titles = cloneDeep(s.titles);
  if (Array.isArray(s.specimenRecords)) state.specimenRecords = cloneDeep(s.specimenRecords);
  if (Array.isArray(s.regions)) state.regions = cloneDeep(s.regions);
  if (s.trainingDefs && typeof s.trainingDefs === "object") state.trainingDefs = cloneDeep(s.trainingDefs);
  if (s.nodePositions && typeof s.nodePositions === "object") state.nodePositions = cloneDeep(s.nodePositions);
  if (s.skillMapPositions && typeof s.skillMapPositions === "object") state.skillMapPositions = cloneDeep(s.skillMapPositions);
  if (s.skillMapCamera) state.skillMapCamera = cloneDeep(s.skillMapCamera);
  if (Object.prototype.hasOwnProperty.call(s, "skillMapSelectedId")) state.skillMapSelectedId = s.skillMapSelectedId;
  if (Object.prototype.hasOwnProperty.call(s, "selectedSpecies")) state.selectedSpecies = s.selectedSpecies;
  if (Object.prototype.hasOwnProperty.call(s, "selectedSkillId")) state.selectedSkillId = s.selectedSkillId;
  if (Object.prototype.hasOwnProperty.call(s, "selectedEquipId")) state.selectedEquipId = s.selectedEquipId;
  if (Array.isArray(s.collapsedRoots)) state.collapsedRoots = cloneDeep(s.collapsedRoots);
  if (typeof s.showAllCodex === "boolean") state.showAllCodex = s.showAllCodex;
  if (Array.isArray(s.pinned)) state.pinned = cloneDeep(s.pinned);
  if (Array.isArray(s.recent)) state.recent = cloneDeep(s.recent);
  if (Array.isArray(s.history)) state.history = cloneDeep(s.history);
  if (s.lang) state.lang = s.lang;
  if (s.season) state.season = s.season;
  if (Array.isArray(s.cameraPresets)) state.cameraPresets = cloneDeep(s.cameraPresets);
  if (Array.isArray(s.goldenSet)) state.goldenSet = cloneDeep(s.goldenSet);
  if (Array.isArray(s.trainingJournal)) state.trainingJournal = cloneDeep(s.trainingJournal);
  if (Array.isArray(s.savedTeams)) state.savedTeams = cloneDeep(s.savedTeams);
  if (s.creatureVersions && typeof s.creatureVersions === "object") state.creatureVersions = cloneDeep(s.creatureVersions);
  if (s.dpoRejectedEdits && typeof s.dpoRejectedEdits === "object") state.dpoRejectedEdits = cloneDeep(s.dpoRejectedEdits);
  if (s.specimens && typeof s.specimens === "object") state.specimens = cloneDeep(s.specimens);
  if (s.workspaceExtras && typeof s.workspaceExtras === "object") state.workspaceExtras = cloneDeep(s.workspaceExtras);
  if (s.promptAspectSettings) state.promptAspectSettings = normalizePromptAspectSettings(s.promptAspectSettings);
  if (Array.isArray(s.promptContextProfiles)) state.promptContextProfiles = normalizePromptContextProfiles(s.promptContextProfiles);
  if (s.promptSpeciesOverrides) state.promptSpeciesOverrides = cloneDeep(s.promptSpeciesOverrides);
  if (Array.isArray(s.promptContextHistory)) state.promptContextHistory = cloneDeep(s.promptContextHistory).slice(0, 100);
  if (s.promptSourcePriority) state.promptSourcePriority = normalizePromptSourcePriority(s.promptSourcePriority);
  if (s.promptProficiencyScope) state.promptProficiencyScope = s.promptProficiencyScope;
  if (s.promptPanelScopes) state.promptPanelScopes = cloneDeep(s.promptPanelScopes);
  if (Array.isArray(s.promptCustomAspects)) {
    state.promptCustomAspects = [];
    s.promptCustomAspects.forEach(aspect => { try { registerPromptCustomAspect(aspect?.label, aspect?.description, aspect?.key, aspect?.aliases || []); } catch (e) {} });
  }
  if (typeof s.edgeLabels === "boolean") state.edgeLabels = s.edgeLabels;
  if (typeof s.nodePowerSize === "boolean") state.nodePowerSize = s.nodePowerSize;
  if (typeof s.densityHeat === "boolean") state.densityHeat = s.densityHeat;
  if (typeof s.layoutLock === "boolean") state.layoutLock = s.layoutLock;
  if (s.ui) {
    if (s.ui.viewMode) state.viewMode = s.ui.viewMode;
    if (typeof s.ui.zoom === "number") state.zoom = s.ui.zoom;
    if (s.ui.pan) state.pan = cloneDeep(s.ui.pan);
    if (typeof s.ui.showPortraits === "boolean") state.showPortraits = s.ui.showPortraits;
    if (typeof s.ui.playerPreview === "boolean") state.playerPreview = s.ui.playerPreview;
    if (s.ui.theme) state.theme = s.ui.theme;
    if (typeof s.ui.envOverlay === "boolean") state.envOverlay = s.ui.envOverlay;
    if (s.ui.filters) Object.assign(state, s.ui.filters);
  }
  if (window.ASCEND_I18N) window.ASCEND_I18N.setLang(state.lang || "en");
  applyTheme(state.theme);
  setImportBaseline();
  saveStateLocal(); renderAll();
}
function undoAction() {
  const s = state.undoStack.pop(); if (!s) return;
  state.redoStack.push(snapshotCurrent());
  restoreSnapshot(s);
  updateUndoButton(); updateRedoButton();
  showToast(`Undid: ${s.label}`, "info");
}
function redoAction() {
  const s = state.redoStack.pop(); if (!s) return;
  state.undoStack.push(snapshotCurrent());
  restoreSnapshot(s);
  updateUndoButton(); updateRedoButton();
  showToast(`Redone: ${s.label}`, "info");
}
function updateRedoButton() {
  const b = loader.$("btnRedoShift");
  if (!b) return;
  b.disabled = state.redoStack.length === 0;
}

function computeLineageSet(sp) {
  const set = new Set([sp]);
  const upWalk = (s) => {
    getIncomingPaths(s).forEach(p => {
      if (!set.has(p.source_species)) { set.add(p.source_species); upWalk(p.source_species); }
    });
  };
  upWalk(sp);
  const q = [sp], seenD = new Set([sp]);
  while (q.length) {
    const s = q.shift();
    getOutgoingPaths(s).forEach(p => {
      if (!seenD.has(p.target_species)) { seenD.add(p.target_species); set.add(p.target_species); q.push(p.target_species); }
    });
  }
  return set;
}

// --- Web node hover tooltip ---
let tipEl = null;
function hideTooltip() { if (tipEl) tipEl.style.display = "none"; }
function bindTooltips(nodesLayer) {
  nodesLayer.onmousemove = (e) => {
    const node = e.target.closest(".web-node");
    if (!node) { hideTooltip(); return; }
    const c = getCreature(node.dataset.species);
    if (!c) return;
    if (!tipEl) { tipEl = document.createElement("div"); tipEl.className = "web-tooltip"; document.body.appendChild(tipEl); }
    tipEl.innerHTML = `<b>${shouldHideSecret(c) ? "???" : escapeHtml(c.species)}</b><br/>Tier ${escapeHtml(String(c.tier))} · ${escapeHtml(c.rarity)} · Rank ${escapeHtml(dangerLabel(c.danger_rank))}<br/><span class="text-slate-400">${escapeHtml(c.habitat)}</span>`;
    tipEl.style.display = "block";
    tipEl.style.left = Math.min(window.innerWidth - 230, e.clientX + 14) + "px";
    tipEl.style.top = (e.clientY + 16) + "px";
  };
  nodesLayer.onmouseleave = hideTooltip;
}

// --- Minimap ---
function updateMinimap() {
  const mm = loader.$("minimap");
  if (!mm) return;
  if (state.viewMode !== "web") { mm.classList.add("hidden"); return; }
  mm.classList.remove("hidden");
  const sx = 170 / 4000, sy = 120 / 3000;
  let dots = "";
  Object.entries(state.nodePositions).forEach(([sp, p]) => {
    const sel = sp === state.selectedSpecies;
    dots += `<circle class="${sel ? "mm-pulse" : ""}" cx="${(p.x * sx).toFixed(1)}" cy="${(p.y * sy).toFixed(1)}" r="${sel ? 3.2 : 2}" fill="${sel ? "#fbbf24" : "#64748b"}" />`;
  });
  const r = loader.$("viewWeb").getBoundingClientRect();
  const vx = (-state.pan.x / state.zoom) * sx, vy = (-state.pan.y / state.zoom) * sy;
  const vw2 = (r.width / state.zoom) * sx, vh2 = (r.height / state.zoom) * sy;
  mm.querySelector("svg").innerHTML = `${dots}<rect x="${vx.toFixed(1)}" y="${vy.toFixed(1)}" width="${Math.max(2, vw2).toFixed(1)}" height="${Math.max(2, vh2).toFixed(1)}" fill="rgba(251,191,36,0.08)" stroke="#fbbf24" stroke-width="1" />`;
}

function zoomBoundsTo(speciesSet) {
  const pts = [...speciesSet].map(s => state.nodePositions[s]).filter(Boolean);
  if (!pts.length) return;
  const minX = Math.min(...pts.map(p => p.x)) - 60, maxX = Math.max(...pts.map(p => p.x + 170)) + 60;
  const minY = Math.min(...pts.map(p => p.y)) - 60, maxY = Math.max(...pts.map(p => p.y + 74)) + 60;
  const r = loader.$("viewWeb").getBoundingClientRect();
  const z = Math.max(0.25, Math.min(2.2, Math.min(r.width / (maxX - minX), r.height / (maxY - minY))));
  state.zoom = Number(z.toFixed(3));
  state.pan.x = r.width / 2 - ((minX + maxX) / 2) * state.zoom;
  state.pan.y = r.height / 2 - ((minY + maxY) / 2) * state.zoom;
  loader.$("webStage").style.transform = `translate(${state.pan.x}px, ${state.pan.y}px) scale(${state.zoom})`;
  loader.$("zoomLevelLabel").textContent = `${Math.round(state.zoom * 100)}%`;
  updateMinimap();
}
function fitToScreen() { zoomBoundsTo(new Set(state.creatures.map(c => c.species))); }

// --- List caps & empty states ---
function capSlice(list, st, key) { return list.length > 200 && !st[key] ? list.slice(0, 200) : list; }
function capButtonHtml(key, total) {
  if (total <= 200 || state[key]) return "";
  return `<button class="cap-btn w-full py-2 rounded-lg text-xs bg-[#161e2f] border border-[#2f3c59] text-slate-300 hover:border-amber-400/50" data-cap-key="${key}">Show all ${total} (showing first 200)</button>`;
}
function emptyStateHtml(title, sub) {
  return `<div class="empty-state"><div class="text-2xl mb-1">&#128218;</div><div class="text-sm font-semibold text-slate-300">${escapeHtml(title)}</div><div class="text-xs mt-1">${escapeHtml(sub)}</div></div>`;
}

// --- Confirm dialog ---
function confirmModal(title, msg, onOk) {
  openModal(title, `
    <p class="text-sm text-slate-300">${msg}</p>
    <div class="flex justify-end gap-2"><button id="btnCancelModal" class="px-3 py-1.5 rounded-lg border border-[#2f3b56] text-slate-300 text-xs">Cancel</button><button id="btnConfirmOk" class="px-4 py-1.5 rounded-lg bg-rose-500/25 border border-rose-400/50 text-rose-100 font-semibold text-xs">Confirm</button></div>
  `);
  loader.$("btnCancelModal").addEventListener("click", closeModal);
  loader.$("btnConfirmOk").addEventListener("click", () => { closeModal(); onOk(); });
}

// --- Stat radar chart ---
function radarLabelMeta(i, n, cx, cy, r) {
  const a = (Math.PI * 2 * i) / n - Math.PI / 2;
  const c = Math.cos(a);
  const pad = c > 0.35 ? 5 : c < -0.35 ? -5 : 0;
  return { x: cx + c * r + pad, y: cy + Math.sin(a) * r, anchor: c > 0.35 ? "start" : c < -0.35 ? "end" : "middle" };
}
function radarRingTicks(cx, cy, R) {
  return [0.25, 0.5, 0.75].map(f => `<text x="${(cx + 4).toFixed(1)}" y="${(cy - R * f + 3).toFixed(1)}" font-size="7.5" fill="#52607d">${Math.round(f * 100)}</text>`).join("");
}
let radarPrevShapes = null;
function radarMorphAnim(pts, key) {
  if (!radarPrevShapes || !radarPrevShapes[key] || radarPrevShapes[key] === pts) return "";
  return `<animate attributeName="points" dur="0.4s" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines="0.22 0.61 0.36 1" from="${radarPrevShapes[key]}" to="${pts}"/>`;
}
function renderRadarSvg(creature) {
  const stats = creature.base_stats || {};
  if (Object.keys(stats).length < 3) return "";
  const totals = computeCombinedStats(stats, creature.species_skills, creature.species), current = {}, charts = [];
  RADAR_GROUPS.forEach(group => {
    const keys = group.keys, n = keys.length, size = 126, cx = 63, cy = 63, R = 34;
    const axisMax = {};
    keys.forEach(k => { axisMax[k] = Math.max(1, Number(stats[k]) || 0, ...state.creatures.map(x => Number((x.base_stats || {})[k]) || 0)); });
    const norm = (k, v) => Math.max(0, Math.min(1, (Number(v) || 0) / axisMax[k]));
    const pt = (i, value, k) => {
      const ang = (Math.PI * 2 * i / n) - Math.PI / 2, rr = norm(k, value) * R;
      return [cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr];
    };
    const basePts = keys.map((k, i) => pt(i, stats[k], k));
    const totalPts = keys.map((k, i) => pt(i, totals[k]?.total ?? stats[k], k));
    const shapeBase = basePts.map(p => p.map(v => v.toFixed(1)).join(",")).join(" ");
    const shapeTotal = totalPts.map(p => p.map(v => v.toFixed(1)).join(",")).join(" ");
    current[group.key + "Base"] = shapeBase; current[group.key + "Total"] = shapeTotal;
    const rings = [0.25, 0.5, 0.75, 1].map(f => '<polygon points="' + keys.map((_, i) => {
      const ang = (Math.PI * 2 * i / n) - Math.PI / 2;
      return (cx + Math.cos(ang) * R * f).toFixed(1) + "," + (cy + Math.sin(ang) * R * f).toFixed(1);
    }).join(" ") + '" fill="none" stroke="' + (f === 1 ? "#2d3852" : "#232c42") + '" stroke-width="0.8"/>').join("");
    const axes = keys.map((k, i) => {
      const ang = (Math.PI * 2 * i / n) - Math.PI / 2;
      return '<line x1="' + cx + '" y1="' + cy + '" x2="' + (cx + Math.cos(ang) * R).toFixed(1) + '" y2="' + (cy + Math.sin(ang) * R).toFixed(1) + '" stroke="' + ((Number(stats[k]) || 0) > 0 ? "#2d3852" : "#222b41") + '" stroke-width="0.8"/>';
    }).join("");
    const labels = keys.map((k, i) => {
      const m = radarLabelMeta(i, n, cx, cy, R + 10);
      const v = Number(stats[k]) || 0, tv = totals[k]?.total ?? v;
      const label = k === "MaxHealth" ? "HP" : k === "MaxStamina" ? "Sta" : k === "MaxMana" ? "MP" : k === "MaxBlood" ? "Blood" : k === "MaxSoul" ? "Soul" : k === "MaxAura" ? "Aura" : k;
      return '<text x="' + m.x.toFixed(1) + '" y="' + (m.y + 2.5).toFixed(1) + '" text-anchor="' + m.anchor + '" font-size="7.5" font-weight="' + (v > 0 ? 600 : 400) + '" fill="' + (v > 0 ? "#cbd5e1" : "#5b6b8c") + '"><title>' + escapeHtml(k) + ': base ' + v + ' · with skills ' + tv + ' · roster max ' + axisMax[k] + '</title>' + label + '</text>';
    }).join("");
    const dots = (pts, color) => pts.map(p => '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="1.8" fill="' + color + '"/>').join("");
    charts.push('<div class="radar-group-chart rounded-lg border border-[#273046] bg-[#0a0f19] p-1 min-w-0"><div class="text-center text-[10px] font-bold uppercase tracking-wide text-slate-300">' + group.label + '</div><svg viewBox="0 0 ' + size + ' ' + size + '" class="w-full h-auto" role="img" aria-label="' + group.label + ' stat radar">' + rings + radarRingTicks(cx, cy, R) + axes + '<polygon points="' + shapeBase + '" fill="rgba(245,158,11,0.16)" stroke="#f59e0b" stroke-width="1.4" stroke-linejoin="round">' + radarMorphAnim(shapeBase, group.key + "Base") + '</polygon>' + dots(basePts, "#f59e0b") + '<polygon points="' + shapeTotal + '" fill="rgba(52,211,153,0.13)" stroke="#34d399" stroke-width="1.4" stroke-linejoin="round">' + radarMorphAnim(shapeTotal, group.key + "Total") + '</polygon>' + dots(totalPts, "#34d399") + labels + '</svg><div class="text-center text-[8px] text-slate-500">per-stat roster scale</div></div>');
  });
  radarPrevShapes = current;
  return '<div class="radar-profile-set bg-[#0d111a] border border-[#263148] rounded-xl p-2.5"><div class="flex items-center justify-between mb-2"><span class="text-[10px] font-semibold uppercase tracking-widest text-slate-500">Stat Profiles</span><span class="text-[9px] text-slate-600">independent scales</span></div><div class="grid grid-cols-3 gap-1.5">' + charts.join("") + '</div><div class="flex justify-center gap-4 mt-2 text-[9px] text-slate-500"><span><i class="inline-block w-2 h-2 rounded-full bg-amber-400 mr-1"></i>Base</span><span><i class="inline-block w-2 h-2 rounded-full bg-emerald-400 mr-1"></i>With skills</span></div></div>';
}
// --- Helpers used by rendered entries ---
function findSkillByNameOrId(s) {
  const t = String(s).trim().toLowerCase();
  return state.skills.find(sk => sk.skill_id.toLowerCase() === t) || state.skills.find(sk => sk.name.toLowerCase() === t) || null;
}
function countPathConditions(p) {
  const r = p.requirements || {};
  return (r.level != null ? 1 : 0) + Object.keys(r.combat_stats || {}).length + Object.keys(r.defense_stats || {}).length + Object.keys(r.care_stats || {}).length
    + ((r.battles && (r.battles.battles_won != null || r.battles.win_rate != null)) ? 1 : 0) + (r.age_days != null ? 1 : 0)
    + (r.time_of_day && r.time_of_day !== "any" ? 1 : 0) + (r.environment && r.environment !== "any" ? 1 : 0)
    + (r.item_trigger ? 1 : 0) + (r.skills || []).length + (r.special_conditions || []).length;
}
function linkifySpecies(text) {
  let out = escapeHtml(text);
  state.creatures.map(c => c.species).sort((a, b) => b.length - a.length).forEach(n => {
    const esc = escapeHtml(n).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp(`\\b${esc}\\b`), `<button class="btn-jump-species text-amber-200 underline decoration-amber-400/40" data-species="${escapeHtml(n)}">${escapeHtml(n)}</button>`);
  });
  return out;
}

// --- Inline Species field editing (bio + ecology tiles) ---
function bindInlineBio(container) {
  container.querySelectorAll("[data-inline-bio]").forEach(el => {
    el.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); el.blur(); } });
    el.addEventListener("blur", () => {
      const c = getCreature(el.dataset.inlineBio); if (!c) return;
      const txt = el.textContent.trim();
      if (txt && txt !== c.flavor_bio) { pushUndoSnapshot("Edit Bio"); c.flavor_bio = txt; saveStateLocal(); renderAll(); showToast("Species Bio updated.", "success"); }
      else if (!txt) { el.textContent = c.flavor_bio; }
    });
  });
  container.querySelectorAll("[data-inline-field]").forEach(el => {
    el.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); el.blur(); } });
    el.addEventListener("blur", () => {
      const c = getCreature(el.dataset.inlineSpecies); if (!c) return;
      const field = el.dataset.inlineField;
      const raw = el.textContent.trim();
      const wasNum = typeof c[field] === "number";
      let val = raw;
      if (wasNum) { val = Number(raw); if (!Number.isFinite(val)) { el.textContent = String(c[field] ?? "?"); return; } }
      else if (!raw) { el.textContent = String(c[field] ?? "—"); return; }
      if (val === c[field]) return;
      pushUndoSnapshot(`Edit ${field}`);
      c[field] = val;
      saveStateLocal(); renderAll(); showToast(`${field.replace(/_/g, " ")} updated.`, "success");
    });
  });
}

// --- Clone ---
function cloneCreature(c) {
  const base = c.species + " Copy";
  let name = base, i = 2;
  while (getCreature(name)) { name = base + " " + i++; }
  pushUndoSnapshot("Clone");
  const copy = JSON.parse(JSON.stringify(c));
  copy.species = name; copy.names = { en: name, jp: "" }; copy.images = []; copy.discovery_status = "discovered"; copy.prime_example = false;
  state.creatures.push(copy);
  state.nodePositions[name] = freeNodePosition();
  saveStateLocal(); selectSpecies(name);
  showToast(`Cloned to "${name}".`, "success");
}

// --- Validation / Data Health lint ---
function validateDataset(creatures, evolutions, skills, equipment, tdefs, titleDefs = state.titles, specimenRecords = state.specimenRecords) {
  const issues = [];
  const defKeys = Object.keys(tdefs?.defense_stats || {});
  const validSkillTags = new Set([
    ...Object.keys(tdefs?.skill_tags || {}),
    ...skills.flatMap(skill => Array.isArray(skill?.tags) ? skill.tags : [])
  ]);
  (window.ASCEND_RULES.statRangeIssues || (() => []))(creatures).forEach(msg => issues.push({ sev: "error", area: "Stats", msg }));
  const seenSp = new Set();
  const seenEn = new Map();
  const regionIds = new Set((state.regions || []).map(r => r.region_id));
  creatures.forEach(c => {
    if (seenSp.has(c.species)) issues.push({ sev: "error", area: "Creature", msg: `Duplicate species name: "${c.species}"` });
    seenSp.add(c.species);
    const en = c.names && c.names.en;
    if (en) { if (seenEn.has(en) && seenEn.get(en) !== c.species) issues.push({ sev: "warn", area: "Creature", msg: `Display name "${en}" used by both ${seenEn.get(en)} and ${c.species}` }); else seenEn.set(en, c.species); }
    if (!(Array.isArray(c.region_ids) && c.region_ids.length)) issues.push({ sev: "warn", area: "Creature", msg: `${c.species}: no region_ids (renders outside every region blob)` });
    (c.region_ids || []).forEach(r => { if (regionIds.size && !regionIds.has(r)) issues.push({ sev: "warn", area: "Creature", msg: `${c.species}: unknown region_id "${r}"` }); });
    if (!(Number(c.tier) >= 1)) issues.push({ sev: "error", area: "Creature", msg: `${c.species}: Tier 0 is banned (tier must be >= 1)` });
    const missing = defKeys.filter(k => !(k in (c.defense_stats || {})));
    if (missing.length) issues.push({ sev: "warn", area: "Creature", msg: `${c.species}: missing ${missing.length} defense stat(s): ${missing.join(", ")}` });
    (c.species_skills || []).forEach(e => { if (!skills.some(s => s.skill_id === e.skill_id)) issues.push({ sev: "error", area: "Creature", msg: `${c.species}: unknown skill_id "${e.skill_id}"` }); });
    const seenProficiencies = new Set();
    (c.proficiency_grants || []).forEach((g, i) => {
      const tag = String(g?.tag || "");
      const level = g?.levels;
      if (!validSkillTags.has(tag)) issues.push({ sev: "error", area: "Creature", msg: `${c.species}: proficiency grant #${i + 1} has invalid skill tag "${tag}"` });
      if (!Number.isFinite(Number(level)) || level < 1 || level > 20 || Math.abs(Number(level) * 100 - Math.round(Number(level) * 100)) > 1e-6) issues.push({ sev: "error", area: "Creature", msg: `${c.species}: ${tag || `proficiency grant #${i + 1}`} level must be between 1.00 and 20.00 with at most two decimal places` });
      ["learning_bonus_percent", "resource_cost_percent", "power_effect_buff_percent"].forEach(field => {
        const value = g?.[field] === undefined || g?.[field] === null ? 0 : Number(g[field]);
        if (!Number.isFinite(value)) issues.push({ sev: "error", area: "Creature", msg: `${c.species}: ${tag || `proficiency grant #${i + 1}`} ${field} must be a finite number` });
      });
      if (tag && validSkillTags.has(tag)) {
        if (seenProficiencies.has(tag)) issues.push({ sev: "error", area: "Creature", msg: `${c.species}: duplicate proficiency skill tag "${tag}"` });
        seenProficiencies.add(tag);
      }
    });
    if (c.tool_use) {
      if (!["None", "Crude", "Simple", "Skilled", "Expert", "Master"].includes(c.tool_use.capability)) issues.push({ sev: "warn", area: "Creature", msg: `${c.species}: tool_use.capability "${c.tool_use.capability}" is not one of None/Crude/Simple/Skilled/Expert/Master` });
      if (!c.tool_use.max_complexity) issues.push({ sev: "warn", area: "Creature", msg: `${c.species}: tool_use.max_complexity is empty (describe the most complex tool it can use or fashion)` });
    }
  });
  const seenIds = new Set();
  evolutions.forEach(p => {
    if (seenIds.has(p.node_id)) issues.push({ sev: "warn", area: "Path", msg: `Duplicate node_id: "${p.node_id}"` });
    seenIds.add(p.node_id);
    if (!creatures.some(c => c.species === p.source_species)) issues.push({ sev: "error", area: "Path", msg: `${p.node_id}: source species "${p.source_species}" does not exist (dangling path)` });
    if (!creatures.some(c => c.species === p.target_species)) issues.push({ sev: "error", area: "Path", msg: `${p.node_id}: target species "${p.target_species}" does not exist (dangling path)` });
    if (!p.evolution_lore) issues.push({ sev: "warn", area: "Path", msg: `${p.node_id}: missing evolution_lore (world rule: separate Origin Bio)` });
  });
  const titleIds = new Set();
  (titleDefs || []).forEach((t, i) => {
    if (!t || !t.title_id || !t.name) {
      issues.push({ sev: "error", area: "Title", msg: "Title #" + (i + 1) + " is missing title_id or name" });
      return;
    }
    if (titleIds.has(t.title_id)) issues.push({ sev: "error", area: "Title", msg: 'Duplicate title_id "' + t.title_id + '"' });
    titleIds.add(t.title_id);
    (t.granted_skill_ids || []).forEach(id => {
      if (!skills.some(skill => skill.skill_id === id)) issues.push({ sev: "error", area: "Title", msg: t.title_id + ': unknown granted skill_id "' + id + '"' });
    });
    (t.eligible_species || []).forEach(species => {
      if (!creatures.some(c => c.species === species)) issues.push({ sev: "error", area: "Title", msg: t.title_id + ': unknown eligible species "' + species + '"' });
    });
    (t.acquisition?.conditions || []).forEach(condition => {
      if (condition.metric === "species_kills" && !condition.target_species) {
        issues.push({ sev: "error", area: "Title", msg: t.title_id + ": species_kills condition requires target_species" });
      }
      if (condition.target_species && !creatures.some(c => c.species === condition.target_species)) {
        issues.push({ sev: "error", area: "Title", msg: t.title_id + ': condition targets unknown species "' + condition.target_species + '"' });
      }
    });
  });
  const specimenIds = new Set();
  (specimenRecords || []).forEach(record => {
    if (!record.specimen_id || specimenIds.has(record.specimen_id)) {
      issues.push({ sev: "error", area: "Specimen", msg: 'Missing or duplicate specimen_id "' + (record.specimen_id || "") + '"' });
    }
    specimenIds.add(record.specimen_id);
    if (!creatures.some(c => c.species === record.species)) {
      issues.push({ sev: "error", area: "Specimen", msg: (record.name || record.specimen_id) + ': unknown species "' + record.species + '"' });
    }
    (record.earned_title_ids || []).forEach(id => {
      if (!titleIds.has(id)) issues.push({ sev: "warn", area: "Specimen", msg: (record.name || record.specimen_id) + ': earned title "' + id + '" is not in the catalog' });
    });
  });
  skills.forEach(s => {
    const hasBuffs = Object.keys(s.stat_buffs?.flat || {}).length > 0 || Object.keys(s.stat_buffs?.percent || {}).length > 0;
    if (s.activation === "Active" && hasBuffs) issues.push({ sev: "error", area: "Skill", msg: `${s.name}: Pure Active skills must have empty stat_buffs (world rule)` });
    if (s.activation === "Passive" && (s.base_power || 0) > 0) issues.push({ sev: "error", area: "Skill", msg: `${s.name}: Pure Passive skills must not have base_power (world rule)` });
    if (s.activation !== "Passive" && !(s.damage_types || []).length) issues.push({ sev: "error", area: "Skill", msg: `${s.name}: Active skills must declare at least one damage type (duel simulator cannot score it)` });
    if (s.milestone_evolution?.evolves_to && !skills.some(x => x.name === s.milestone_evolution.evolves_to)) issues.push({ sev: "warn", area: "Skill", msg: `${s.name}: milestone evolves to unknown skill "${s.milestone_evolution.evolves_to}"` });
  });
  equipment.forEach(eq => {
    const d = eq.defense_bonuses || {};
    if (eq.slot === "Armor" && "VS Slash" in d && "VS Strike" in d && d["VS Slash"] < d["VS Strike"]) issues.push({ sev: "warn", area: "Equipment", msg: `${eq.name}: armor usually has VS Slash highest and VS Strike lowest` });
  });
  creatures.forEach(c => {
    if (!c.climate) issues.push({ sev: "warn", area: "Climate", msg: `${c.species}: missing climate block (temp_min_c/temp_max_c/zone)` });
    else if (!(Number(c.climate.temp_min_c) <= Number(c.climate.temp_max_c))) issues.push({ sev: "error", area: "Climate", msg: `${c.species}: climate temp_min_c (${c.climate.temp_min_c}) exceeds temp_max_c (${c.climate.temp_max_c})` });
    const vf = c.variant_flags || {};
    evolutions.forEach(p => {
      const pv = p.variant_flags || {};
      if (p.target_species !== c.species) return;
      if (pv.is_redemption && c.rarity === "Fallen") issues.push({ sev: "error", area: "Path", msg: `${p.node_id}: redemption paths must target a non-Fallen species (target rarity is ${c.rarity})` });
    });
    if (vf.is_redemption) issues.push({ sev: "warn", area: "Creature", msg: `${c.species}: variant_flags.is_redemption belongs on evolution paths, not creatures` });
  });
  evolutions.forEach(p => {
    const pv = p.variant_flags || {};
    if (pv.blessing_required && (!pv.blessing_patron || pv.blessing_patron === "none")) issues.push({ sev: "error", area: "Path", msg: `${p.node_id}: blessing_required is true but blessing_patron is missing/"none"` });
  });
  const byTier = {};
  creatures.forEach(c => { (byTier[c.tier] = byTier[c.tier] || []).push(c); });
  Object.entries(byTier).forEach(([tier, group]) => {
    if (group.length < 2) return;
    const statKeys = Object.keys(group[0].base_stats || {});
    for (let i = 0; i < group.length; i++) for (let j = 0; j < group.length; j++) {
      if (i === j) continue;
      const a = group[i], b = group[j];
      const dominated = statKeys.length && statKeys.every(k => (Number(a.base_stats[k]) || 0) <= (Number(b.base_stats[k]) || 0)) && statKeys.some(k => (Number(a.base_stats[k]) || 0) < (Number(b.base_stats[k]) || 0));
      if (dominated) { issues.push({ sev: "warn", area: "Balance", msg: `${a.species}: strictly dominated by same-tier ${b.species} on base stats (power creep)` }); break; }
    }
  });
  if (creatures.length > 1) {
    const vec = c => COMBAT_STAT_KEYS.map(k => Number((c.base_stats || {})[k]) || 0);
    const mag = v => Math.hypot(...v) || 1;
    for (let i = 0; i < creatures.length; i++) for (let j = i + 1; j < creatures.length; j++) {
      const a = creatures[i], b = creatures[j];
      if (a.tier !== b.tier) continue;
      const va = vec(a), vb = vec(b);
      const cos = va.reduce((s, x, idx) => s + x * vb[idx], 0) / (mag(va) * mag(vb));
      if (cos > 0.995) { issues.push({ sev: "warn", area: "Balance", msg: `${a.species} and ${b.species}: near-identical same-tier stat vectors (cosine ${cos.toFixed(4)})` }); }
      else if (cos > 0.98) { issues.push({ sev: "warn", area: "Balance", msg: `${a.species} and ${b.species}: echo — very similar same-tier stat shapes (cosine ${cos.toFixed(3)}), consider differentiating` }); }
    }
  }
  const tmeans = {}, tlists = {};
  creatures.forEach(c => { const t = Number(c.tier) || 1; (tlists[t] = tlists[t] || []).push(powerScore(c)); });
  Object.entries(tlists).forEach(([t, arr]) => tmeans[t] = arr.reduce((a, b) => a + b, 0) / arr.length);
  creatures.forEach(c => {
    const t = Number(c.tier) || 1, peers = tlists[t] || [];
    if (peers.length >= 3) {
      const mean = tmeans[t], sd = Math.sqrt(peers.reduce((a, b) => a + (b - mean) ** 2, 0) / peers.length) || 1;
      const resid = powerScore(c) - mean;
      if (Math.abs(resid) > 2 * sd) issues.push({ sev: "warn", area: "Balance", msg: `${c.species}: power P${powerScore(c)} is a regression outlier for Tier ${t} (peer mean ${Math.round(mean)})` });
    }
    const bio = (c.flavor_bio || "") + " " + (c.wild_vs_raised_note || "");
    const mentioned = creatures.filter(o => o.species !== c.species && bio.includes(o.species));
    mentioned.forEach(o => { const p = duelEstimate(c, o); if (p <= 40) issues.push({ sev: "warn", area: "Lore", msg: `${c.species}'s bio mentions ${o.species} as prey/foe, but ${c.species} only wins ${p}% of duels against it` }); });
  });
  window.ASCEND_RULES.findEvolutionCycles(evolutions).forEach(cy => issues.push({ sev: "error", area: "Graph", msg: `Evolution cycle detected: ${cy.join(" -> ")}` }));
  window.ASCEND_RULES.findUnreachableSpecies(creatures, evolutions).forEach(sp => issues.push({ sev: "warn", area: "Graph", msg: `${sp}: unreachable from any Tier 1 root — nothing evolves into it` }));
  const tierOf = new Map(creatures.map(c => [c.species, Number(c.tier) || 1]));
  evolutions.forEach(p => {
    const st = tierOf.get(p.source_species), tt = tierOf.get(p.target_species);
    if (st !== undefined && tt !== undefined && st >= tt) issues.push({ sev: "warn", area: "Graph", msg: `Tier inversion: ${p.source_species} (T${st}) evolves into ${p.target_species} (T${tt})` });
  });
  const hasIncoming = new Set(evolutions.map(p => p.target_species));
  creatures.forEach(c => { if ((Number(c.tier) || 1) > 1 && !hasIncoming.has(c.species)) issues.push({ sev: "warn", area: "Graph", msg: `${c.species}: orphan species (Tier > 1, nothing evolves into it)` }); });
  const schemas = (window.ASCEND_DATA || {}).schemas || {};
  [["creatures", creatures], ["evolutions", evolutions], ["skills", skills], ["equipment", equipment]].forEach(([k, arr]) => {
    const sch = schemas[k];
    if (sch) arr.forEach((entry, i) => window.ASCEND_RULES.validateAgainstSchema(entry, sch.items, `${k}[${i}]`).forEach(m => issues.push({ sev: "error", area: "Schema", msg: m })));
  });
  const tierGroups = {};
  creatures.forEach(c => { const t = Math.round(Number(c.tier) || 1); (tierGroups[t] = tierGroups[t] || []).push(c); });
  Object.entries(tierGroups).forEach(([t, group]) => {
    if (group.length < 3) return;
    const ps = group.map(powerScore);
    const avg = ps.reduce((a, b) => a + b, 0) / ps.length;
    group.forEach((c, i) => {
      if (ps[i] > avg * 1.8) issues.push({ sev: "warn", area: "Balance", msg: `${c.species} (T${t}) power ${ps[i]} is far above the T${t} average of ${Math.round(avg)} — likely overtuned for its tier` });
      if (ps[i] * 1.8 < avg) issues.push({ sev: "warn", area: "Balance", msg: `${c.species} (T${t}) power ${ps[i]} is far below the T${t} average of ${Math.round(avg)} — likely undertuned for its tier` });
    });
  });
  window.ASCEND_RULES.dangerBandCheck(creatures, powerScore).forEach(w => {
    issues.push({ sev: "warn", area: "Balance", msg: `${w.species} is ${w.direction === "over" ? "above" : "below"} its ${w.danger_rank} power band (power ${w.power}, expected ${w.expected[0]}–${w.expected[1]}) — same-rank monsters should be similar power. Try the Tinder's Balance mode.` });
  });
  return issues;
}
function validateAll() { return validateDataset(state.creatures, state.evolutions, state.skills, state.equipment, state.trainingDefs); }
function autoFixLintIssues() {
  const fixes = [];
  state.creatures.forEach(c => {
    if (!c.names || typeof c.names !== "object") c.names = {};
    if (!c.names.en) { c.names.en = c.species; fixes.push(`${c.species}: backfilled names.en`); }
    if (!Array.isArray(c.region_ids) || !c.region_ids.length) { c.region_ids = ["everywhere"]; fixes.push(`${c.species}: region_ids set to ["everywhere"]`); }
    if (!c.growth_curve) { c.growth_curve = "balanced"; fixes.push(`${c.species}: growth_curve defaulted to "balanced"`); }
    if (c.starred === undefined) { c.starred = false; fixes.push(`${c.species}: starred flag added`); }
    if (!c.danger_rank) { c.danger_rank = "C"; fixes.push(`${c.species}: danger_rank defaulted to "C"`); }
    if (!RARITY_OPTIONS.includes(c.rarity)) { c.rarity = "Rare"; fixes.push(`${c.species}: rarity defaulted to "Rare"`); }
    if (!c.tool_use || typeof c.tool_use !== "object") { c.tool_use = { capability: "None", max_complexity: "none observed" }; fixes.push(`${c.species}: tool_use block added`); }
    else if (!c.tool_use.max_complexity) { c.tool_use.max_complexity = "none observed"; fixes.push(`${c.species}: tool_use.max_complexity filled`); }
    if (!c.climate || typeof c.climate !== "object") { c.climate = { temp_min_c: -10, temp_max_c: 35, zone: "Any climate" }; fixes.push(`${c.species}: climate block defaulted`); }
    else if (!(Number(c.climate.temp_min_c) <= Number(c.climate.temp_max_c))) { const t = c.climate.temp_min_c; c.climate.temp_min_c = c.climate.temp_max_c; c.climate.temp_max_c = t; fixes.push(`${c.species}: climate temps swapped into order`); }
    if (!c.stat_provenance) { c.stat_provenance = "estimated"; fixes.push(`${c.species}: stat_provenance marked "estimated"`); }
    const skillIds = new Set(state.skills.map(s => s.skill_id));
    const beforeSk = JSON.stringify(c.species_skills || []);
    const cleanedSk = (c.species_skills || []).filter(e => skillIds.has(e.skill_id));
    if (cleanedSk.length !== (c.species_skills || []).length) { c.species_skills = cleanedSk; fixes.push(`${c.species}: removed unknown skill_id reference(s)`); }
    if (Array.isArray(c.region_ids) && state.regions.length) {
      const regionIds = new Set(state.regions.map(r => r.region_id));
      const cleaned = c.region_ids.filter(r => regionIds.has(r) || r === "everywhere");
      if (cleaned.length !== c.region_ids.length) { c.region_ids = cleaned; fixes.push(`${c.species}: removed unknown region_id reference(s)`); }
    }
  });
  return fixes;
}
function workspaceIntegrityIssues(creatures = state.creatures, evolutions = state.evolutions, skills = state.skills, titles = state.titles, specimenRecords = state.specimenRecords, regions = state.regions) {
  const issues = [], report = (sev, area, msg) => issues.push({sev,area,msg});
  const check = (items, field, label) => { const seen = new Map(); (items||[]).forEach((item,i) => { const id=item&&item[field]; if(typeof id!=="string"||!id.trim()) report("error",label,label+" #"+(i+1)+" missing "+field); else if(seen.has(id)) report("error",label,"Duplicate "+field+" "+id+" at records "+(seen.get(id)+1)+" and "+(i+1)); else seen.set(id,i); }); };
  check(creatures,"id","Creature"); check(evolutions,"node_id","Evolution"); check(skills,"skill_id","Skill"); check(state.equipment,"equip_id","Equipment"); check(titles,"title_id","Title"); check(specimenRecords,"specimen_id","Specimen"); check(regions,"region_id","Region");
  const species=new Set((creatures||[]).map(c=>c&&c.species).filter(Boolean)), skillIds=new Set((skills||[]).map(s=>s&&s.skill_id).filter(Boolean)), titleIds=new Set((titles||[]).map(t=>t&&t.title_id).filter(Boolean)), regionIds=new Set((regions||[]).map(r=>r&&r.region_id).filter(Boolean)), assets=new Map();
  (creatures||[]).forEach(c=>{ const imgs=Array.isArray(c.images)?c.images:[], ids=Array.isArray(c.image_asset_ids)?c.image_asset_ids:[], fps=Array.isArray(c.image_asset_fingerprints)?c.image_asset_fingerprints:[]; if(imgs.length!==ids.length)report("error","Images",(c.species||"Unnamed")+": "+imgs.length+" images but "+ids.length+" asset IDs"); if(fps.length&&fps.length!==ids.length)report("warn","Images",(c.species||"Unnamed")+": fingerprint count differs from asset IDs"); ids.forEach((id,i)=>{if(!id)report("error","Images",c.species+": image #"+(i+1)+" has no asset ID");else if(assets.has(id))report("error","Images","Duplicate asset ID "+id+" on "+assets.get(id)+" and "+c.species);else assets.set(id,c.species);if(!imgs[i])report("warn","Images",c.species+": asset "+id+" has no image bytes (may be awaiting recovery)");}); (c.species_skills||[]).forEach(x=>{if(x.skill_id&&!skillIds.has(x.skill_id))report("error","Relationships",c.species+": missing skill "+x.skill_id);}); (c.region_ids||[]).forEach(id=>{if(id!=="everywhere"&&regionIds.size&&!regionIds.has(id))report("warn","Relationships",c.species+": missing region "+id);}); });
  (evolutions||[]).forEach(p=>{if(!species.has(p.source_species))report("error","Relationships",(p.node_id||"Path")+": missing source species "+p.source_species);if(!species.has(p.target_species))report("error","Relationships",(p.node_id||"Path")+": missing target species "+p.target_species);});
  (titles||[]).forEach(t=>{(t.granted_skill_ids||[]).forEach(id=>{if(!skillIds.has(id))report("error","Relationships",t.title_id+": missing granted skill "+id);});(t.eligible_species||[]).forEach(name=>{if(!species.has(name))report("warn","Relationships",t.title_id+": missing eligible species "+name);});});
  (specimenRecords||[]).forEach(r=>{if(!species.has(r.species))report("error","Relationships",(r.specimen_id||"Specimen")+": missing species "+r.species);(r.earned_title_ids||[]).forEach(id=>{if(!titleIds.has(id))report("warn","Relationships",r.specimen_id+": missing earned title "+id);});});
  Object.keys(state.nodePositions||{}).forEach(name=>{if(!species.has(name))report("warn","Orphans","Node position for missing species "+name);}); return issues;
}
function summarizeImportRisk(plan) {
  const keys={creatures:x=>x.id||x.species,evolutions:x=>x.node_id,skills:x=>x.skill_id,equipment:x=>x.equip_id,titles:x=>x.title_id,specimenRecords:x=>x.specimen_id,regions:x=>x.region_id||x.id||x.name}; let added=0,removed=0,changed=0,imageClears=0; const stats=[];
  Object.entries(plan||{}).forEach(([kind,incoming])=>{if(!Array.isArray(incoming)||!Array.isArray(state[kind]))return;const key=keys[kind]|| (x=>x&& (x.id||x.name||JSON.stringify(x)));const before=state[kind],old=new Map(before.map(x=>[key(x),x])),next=new Map(incoming.map(x=>[key(x),x]));const a=incoming.filter(x=>!old.has(key(x))).length,r=before.filter(x=>!next.has(key(x))).length,c=incoming.filter(x=>old.has(key(x))&&JSON.stringify(old.get(key(x)))!==JSON.stringify(x)).length;added+=a;removed+=r;changed+=c;if(kind==="creatures")incoming.forEach(x=>{const prev=old.get(key(x));if(prev&&prev.images&&prev.images.length&&(!x.images||!x.images.length))imageClears++;});if(a||r||c)stats.push({kind,added:a,removed:r,changed:c});});
  const scale=Math.max(1,Object.values(plan||{}).reduce((n,x)=>n+(Array.isArray(x)?x.length:0),0)), destructive=Math.max(3,Math.ceil((state.creatures||[]).length*.1)), change=Math.max(12,Math.ceil(scale*.25)); return {added,removed,changed,imageClears,stats,suspicious:removed>=destructive||changed>=change||added>=change||imageClears>0};
}
async function readWorkspaceImageIndex(){return new Promise(resolve=>{try{if(!window.indexedDB)return resolve({available:false,orphaned:[]});const req=indexedDB.open("ascend_studio",1);req.onerror=()=>resolve({available:false,orphaned:[]});req.onsuccess=()=>{const db=req.result;try{const get=db.transaction("kv","readonly").objectStore("kv").get("images");get.onsuccess=()=>{const map=get.result||{},live=new Set((state.creatures||[]).flatMap(c=>c.image_asset_ids||[])),orphaned=Object.keys(map).filter(k=>k.startsWith("asset:")&&!k.startsWith("asset:undo:")&&!live.has(k.slice(6)));db.close();resolve({available:true,orphaned});};get.onerror=()=>{db.close();resolve({available:false,orphaned:[]});};}catch(e){try{db.close();}catch(_){}resolve({available:false,orphaned:[]});}};}catch(e){resolve({available:false,orphaned:[]});}});}
async function openWorkspaceIntegrityDashboard(){const issues=workspaceIntegrityIssues(),idx=await readWorkspaceImageIndex(),all=issues.concat(idx.orphaned.map(id=>({sev:"warn",area:"Orphaned image",msg:"IndexedDB image asset "+id+" is not referenced by a live creature"}))),errors=all.filter(x=>x.sev==="error").length,warns=all.filter(x=>x.sev==="warn").length;openModal("Workspace Data Integrity",'<p class="text-xs text-slate-400">Read-only scan of record IDs, image identity, references, and orphaned data. No data is changed or deleted.</p><div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs"><div class="rounded-lg border border-[#2f3b56] p-2">Creatures <b class="block text-lg">'+state.creatures.length+'</b></div><div class="rounded-lg border border-[#2f3b56] p-2">Images <b class="block text-lg">'+state.creatures.reduce((n,c)=>n+(c.images||[]).length,0)+'</b></div><div class="rounded-lg border border-rose-400/40 p-2">Errors <b class="block text-lg text-rose-200">'+errors+'</b></div><div class="rounded-lg border border-amber-400/40 p-2">Warnings <b class="block text-lg text-amber-200">'+warns+'</b></div></div><p class="text-[11px] text-slate-400">'+(idx.available?idx.orphaned.length+" orphaned IndexedDB image asset(s).":"IndexedDB image scan unavailable.")+'</p>'+(all.length?'<div class="space-y-1.5 max-h-[48vh] overflow-y-auto">'+all.map(x=>'<div class="rounded-lg border px-3 py-2 text-xs '+(x.sev==="error"?"border-rose-500/40 bg-rose-500/10 text-rose-100":"border-amber-500/40 bg-amber-500/10 text-amber-100")+'"><b>'+escapeHtml(x.area)+':</b> '+escapeHtml(x.msg)+'</div>').join("")+'</div>':'<div class="rounded-lg border border-emerald-400/30 bg-emerald-500/10 p-3 text-xs text-emerald-100">No integrity issues detected.</div>')+'<div class="flex justify-end gap-2"><button id="btnIntegrityClose" class="px-3 py-1.5 rounded-lg border border-[#2f3b56] text-xs">Close</button><button id="btnIntegrityRefresh" class="px-3 py-1.5 rounded-lg bg-sky-500/20 border border-sky-400/40 text-xs">Rescan</button></div>');loader.$("btnIntegrityClose")?.addEventListener("click",closeModal);loader.$("btnIntegrityRefresh")?.addEventListener("click",openWorkspaceIntegrityDashboard);return {issues:all,errors,warnings:warns};}
function openLintModal() {
  const issues = validateAll();
  const errs = issues.filter(i => i.sev === "error"), warns = issues.filter(i => i.sev === "warn");
  const bandOffenders = [...new Set(window.ASCEND_RULES.dangerBandCheck(state.creatures, powerScore).map(w => w.species))];
  openModal("Data Health", `
    <div class="flex gap-2 text-xs">
      <span class="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-200 font-semibold">${errs.length} errors</span>
      <span class="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-200 font-semibold">${warns.length} warnings</span>
    </div>
    ${issues.length === 0 ? emptyStateHtml("All clear.", "No duplicates, dangling paths, orphan skills, or world-rule violations found.") :
    `<div class="space-y-1.5 max-h-[55vh] overflow-y-auto">${issues.map(i => `<div class="rounded-lg border px-3 py-2 text-xs ${i.sev === "error" ? "border-rose-500/40 bg-rose-500/10 text-rose-100" : "border-amber-500/40 bg-amber-500/10 text-amber-100"}"><b>${escapeHtml(i.area)}:</b> ${escapeHtml(i.msg)}</div>`).join("")}</div>`}
    ${bandOffenders.length ? `<button id="btnLintBalanceQueue" class="w-full mt-2 px-3 py-2 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-100 text-xs font-semibold" title="Opens the Monster Tinder in balance mode and queues every out-of-band monster — approve or reject each card to advance to the next">&#9878; Queue balance drafts for ${bandOffenders.length} out-of-band monster${bandOffenders.length === 1 ? "" : "s"}&hellip;</button>` : ""}
    <div class="flex justify-end gap-2 mt-3"><button id="btnLintAutoFix" class="px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-100 text-xs font-semibold" title="Backfills missing names/regions/growth curves, adds starred flags, defaults rarity/danger/tool_use/climate, swaps inverted climate temps, strips unknown skill/region references. Undoable.">Auto-fix safe issues</button><button id="btnLintRecheck" class="px-3 py-1.5 rounded-lg border border-[#2f3b56] text-slate-300 text-xs">Re-run lint</button></div>
    <div id="storageUsage" class="text-[11px] text-slate-500 mt-2">Storage usage: checking&hellip;</div>
  `);
  try {
    if (navigator.storage && navigator.storage.estimate) {
      navigator.storage.estimate().then(est => {
        const el = loader.$("storageUsage");
        if (el && est) el.textContent = `Storage usage: ~${(est.usage / 1048576).toFixed(1)} MB used of ~${Math.round((est.quota || 0) / 1048576)} MB available (includes portraits in IndexedDB).`;
      }).catch(() => {});
    } else {
      const el = loader.$("storageUsage");
      if (el) el.textContent = "Storage usage: not reportable in this browser.";
    }
  } catch (e) {}
  loader.$("btnLintRecheck").addEventListener("click", () => { closeModal(); openLintModal(); });
  const qBtn = loader.$("btnLintBalanceQueue");
  if (qBtn) qBtn.addEventListener("click", () => tinderBalanceQueueStart(bandOffenders));
  loader.$("btnLintAutoFix").addEventListener("click", () => {
    pushUndoSnapshot("Auto-fix lint");
    const fixes = autoFixLintIssues();
    saveStateLocal(); closeModal(); renderAll();
    showToast(fixes.length ? `Applied ${fixes.length} fix(es) — undo available.` : "Nothing to auto-fix — remaining issues need manual edits.", fixes.length ? "success" : "info");
  });
}

// --- Import diff preview ---
function diffArraySummary(oldArr, newArr, keyFn) {
  const oldMap = new Map(oldArr.map(x => [keyFn(x), x]));
  const newMap = new Map(newArr.map(x => [keyFn(x), x]));
  const added = newArr.filter(x => !oldMap.has(keyFn(x)));
  const removed = oldArr.filter(x => !newMap.has(keyFn(x)));
  const changed = newArr.filter(x => { const o = oldMap.get(keyFn(x)); return o && JSON.stringify(o) !== JSON.stringify(x); });
  return { added, removed, changed, unchanged: newArr.length - added.length - changed.length };
}
function flatDiffObj(oldObj, newObj, prefix, out) {
  out = out || []; prefix = prefix || "";
  const isObj = v => v && typeof v === "object";
  const o = isObj(oldObj) ? oldObj : {}, n = isObj(newObj) ? newObj : {};
  new Set([...Object.keys(o), ...Object.keys(n)]).forEach(k => {
    const p = prefix ? `${prefix}.${k}` : k;
    const ov = o[k], nv = n[k];
    if (JSON.stringify(ov) === JSON.stringify(nv)) return;
    if (isObj(ov) && isObj(nv) && !Array.isArray(ov) && !Array.isArray(nv)) flatDiffObj(ov, nv, p, out);
    else out.push({ path: p, old: ov, new: nv });
  });
  return out;
}
function openFieldDiffModal(kind, changedRecords, keyFn, keyOf) {
  const blocks = changedRecords.slice(0, 20).map(rec => {
    const key = keyOf(rec);
    const old = (state[kind] || []).find(x => keyFn(x) === key);
    const diffs = flatDiffObj(old, rec);
    const rows = diffs.map(d => {
      const fmt = v => escapeHtml(typeof v === "string" ? v : JSON.stringify(v) ?? "undefined");
      return `<tr class="border-t border-[#1e2638]"><td class="py-0.5 pr-2 text-slate-300 align-top">${escapeHtml(d.path)}</td><td class="py-0.5 pr-2 text-rose-300 align-top break-words">${fmt(d.old)}</td><td class="py-0.5 text-emerald-300 align-top break-words">${fmt(d.new)}</td></tr>`;
    }).join("");
    return `<div class="bg-[#0d111a] border border-[#273046] rounded-lg p-2.5 space-y-1"><div class="font-semibold text-amber-200">${escapeHtml(String(key))}</div>${rows ? `<table class="w-full text-[11px]"><thead><tr class="text-slate-500 text-left"><th class="pr-2 font-normal">field</th><th class="pr-2 font-normal">current</th><th class="font-normal">incoming</th></tr></thead><tbody>${rows}</tbody></table>` : `<div class="text-[11px] text-slate-400">No scalar differences (structure-only change).</div>`}</div>`;
  }).join("");
  const more = changedRecords.length > 20 ? `<div class="text-[11px] text-slate-400">…and ${changedRecords.length - 20} more changed ${escapeHtml(kind)}.</div>` : "";
  openModal(`Changed fields — ${kind}`, `<div class="space-y-2 text-xs">${blocks}${more}</div>`);
}
function detectImportPlan(d) {
  if (d && [2,3,4].includes(Number(d.schema)) && (Array.isArray(d.creatures)||Array.isArray(d.titles)||Array.isArray(d.specimenRecords))) {
    d = cloneDeep(d);
    migrateDataset(d, { importing:true });
    const plan={};
    const arrayFields = ["creatures","evolutions","skills","equipment","titles","specimenRecords","regions","pinned","recent","cameraPresets","goldenSet","trainingJournal","savedTeams","promptContextHistory","promptCustomAspects","historyRing"];
    arrayFields.forEach(k => { if (Array.isArray(d[k])) plan[k] = d[k]; });
    const workspaceFields = ["trainingDefs","nodePositions","skillMapPositions","skillMapCamera","skillMapSelectedId","selectedSpecies","selectedSkillId","selectedEquipId","collapsedRoots","showAllCodex","history","lang","season","creatureVersions","dpoRejectedEdits","specimens","promptAspectSettings","promptContextProfiles","promptSpeciesOverrides","promptSourcePriority","promptProficiencyScope","promptPanelScopes","edgeLabels","nodePowerSize","densityHeat","layoutLock","ui","undoTop","workspaceExtras"];
    workspaceFields.forEach(k => { if (Object.prototype.hasOwnProperty.call(d, k)) plan[k] = d[k]; });
    const recognized = new Set(["schema","format_version","exported_at","saved_at", ...arrayFields, ...workspaceFields]);
    const extras = Object.fromEntries(Object.entries(d).filter(([k]) => !recognized.has(k)));
    if (Object.keys(extras).length) plan.workspaceExtras = mergeImportedObject(d.workspaceExtras || {}, extras);
    return { plan };
  }
  if (Array.isArray(d) && d[0]?.species) return { plan: { creatures: migrateDataset({ creatures: cloneDeep(d) }, { importing:true }).creatures } };
  if (Array.isArray(d) && d[0]?.source_species) return { plan: { evolutions: d } };
  if (Array.isArray(d) && d[0]?.skill_id) return { plan: { skills: d } };
  if (Array.isArray(d) && d[0]?.equip_id) return { plan: { equipment: d } };
  if (Array.isArray(d) && d[0]?.title_id) return { plan: { titles: d } };
  if (Array.isArray(d) && d[0]?.specimen_id) return { plan: { specimenRecords: migrateDataset({specimenRecords:cloneDeep(d)}, { importing:true }).specimenRecords } };
  if (d && d.next_order_rules) return { plan: { trainingDefs: d } };
  return null;
}
function schemaIssueCounts(plan) {
  const schemas = (window.ASCEND_DATA && window.ASCEND_DATA.schemas) || {};
  const map = { creatures: "creatures", evolutions: "evolutions", skills: "skills", equipment: "equipment", titles: "titles" };
  const out = {};
  Object.entries(map).forEach(([k, f]) => {
    const fileSchema = schemas[f], entry = fileSchema && fileSchema.items;
    if (!entry || !Array.isArray(plan[k])) return;
    let bad = 0, first = [];
    plan[k].forEach(rec => {
      const v = window.ASCEND_RULES.validateAgainstSchema(rec, entry, k);
      if (v.length) { bad++; if (first.length < 2) first = first.concat(v.slice(0, 2)); }
    });
    if (bad) out[k] = { bad, first };
  });
  return out;
}
function mergeImportedObject(existing, incoming) {
  if (incoming === null || incoming === undefined || typeof incoming !== "object" || Array.isArray(incoming)) return cloneDeep(incoming);
  const out = existing && typeof existing === "object" && !Array.isArray(existing) ? cloneDeep(existing) : {};
  Object.entries(incoming).forEach(([key, value]) => {
    if (value && typeof value === "object" && !Array.isArray(value)) out[key] = mergeImportedObject(out[key], value);
    else out[key] = cloneDeep(value);
  });
  return out;
}
function openImportDiffModal(d) {
  const det = detectImportPlan(d);
  const knownWorkspaceKeys = ["schema", "format_version", "exported_at", "saved_at", "creatures", "evolutions", "skills", "equipment", "trainingDefs", "regions", "titles", "specimenRecords", "next_order_rules", "nodePositions", "skillMapPositions", "skillMapCamera", "skillMapSelectedId", "selectedSpecies", "selectedSkillId", "selectedEquipId", "collapsedRoots", "showAllCodex", "pinned", "recent", "history", "lang", "season", "cameraPresets", "goldenSet", "trainingJournal", "savedTeams", "creatureVersions", "dpoRejectedEdits", "specimens", "promptAspectSettings", "promptContextProfiles", "promptSpeciesOverrides", "promptContextHistory", "promptSourcePriority", "promptProficiencyScope", "promptPanelScopes", "promptCustomAspects", "edgeLabels", "nodePowerSize", "densityHeat", "layoutLock", "ui", "historyRing", "undoTop", "workspaceExtras"];
  const unknownKeys = d && typeof d === "object" && !Array.isArray(d)
    ? Object.keys(d).filter(k => !knownWorkspaceKeys.includes(k))
    : [];
  if (!det) { showToast("Unrecognized JSON structure — expected creatures/evolutions/skills/equipment/titles arrays, training definitions, or a schema-2/3/4 bundle.", "error"); return; }
  const keyFns = { creatures: c => c.id || c.species, evolutions: e => e.node_id, skills: s => s.skill_id, equipment: e => e.equip_id, titles: t => t.title_id, specimenRecords: s => s.specimen_id, regions: r => r.region_id || r.id || r.name, promptCustomAspects: a => a.key || a.id || a.label, promptContextProfiles: p => p.id || p.name, cameraPresets: p => p.id || p.name, savedTeams: t => t.id || t.team_id || t.name, trainingJournal: e => e.id || e.entry_id || e.timestamp || JSON.stringify(e), promptContextHistory: e => e.id || e.timestamp || JSON.stringify(e), historyRing: e => e.id || e.timestamp || JSON.stringify(e) };
  const schemaIssues = schemaIssueCounts(det.plan);
  const importRisk = summarizeImportRisk(det.plan);
  const changedByKind = {};
  const potentialLoss = { records: 0, fields: 0, images: 0 };
  const fallbackKey = item => item && typeof item === "object" ? (item.id || item.key || item.name || item.species || item.specimen_id || item.timestamp || JSON.stringify(item)) : String(item);
  const sections = Object.entries(det.plan).map(([k, v]) => {
    if (k === "trainingDefs") return `<div class="bg-[#0d111a] border border-[#273046] rounded-lg p-2.5 text-xs"><div class="font-semibold text-slate-100">trainingDefs</div><div class="text-[11px] text-slate-400 mt-1">Merge preserves definitions absent from the import; Replace swaps the complete definition set.</div></div>`;
    if (!Array.isArray(v)) {
      const count = v && typeof v === "object" ? Object.keys(v).length : 1;
      return `<div class="bg-[#0d111a] border border-[#273046] rounded-lg p-2.5 text-xs"><div class="font-semibold text-slate-100">${escapeHtml(k)}</div><div class="text-[11px] text-slate-400 mt-1">Workspace data (${count} top-level entr${count === 1 ? "y" : "ies"}). Merge preserves keys omitted from this import.</div></div>`;
    }
    const keyFn = keyFns[k] || fallbackKey;
    const s = diffArraySummary(state[k], v, keyFn);
    potentialLoss.records += s.removed.length;
    if (k === "creatures") {
      const current = Array.isArray(state.creatures) ? state.creatures : [];
      v.forEach(record => {
        const old = current.find(item => keyFns.creatures(item) === keyFns.creatures(record));
        if (!old) return;
        potentialLoss.fields += flatDiffObj(old, record).filter(change => change.new === undefined).length;
        if (Array.isArray(old.images) && old.images.length && (!Array.isArray(record.images) || !record.images.length)) potentialLoss.images++;
      });
    }
    changedByKind[k] = s.changed;
    const issues = k !== "trainingDefs" && k !== "equipment"
      ? validateDataset(k === "creatures" ? v : state.creatures, k === "evolutions" ? v : state.evolutions, k === "skills" ? v : state.skills, state.equipment, state.trainingDefs, k === "titles" ? v : state.titles, k === "specimenRecords" ? v : state.specimenRecords).filter(i => i.sev === "error")
      : [];
    const sch = schemaIssues[k];
    return `<div class="bg-[#0d111a] border border-[#273046] rounded-lg p-2.5 text-xs space-y-1">
      <div class="font-semibold text-slate-100">${escapeHtml(k)} (${v.length})</div>
      <div class="flex gap-2 flex-wrap text-[11px]">
        <span class="text-emerald-300">+${s.added.length} added</span>
        <span class="text-rose-300">-${s.removed.length} removed</span>
        <span class="text-amber-300">~${s.changed.length} changed</span>
        <span class="text-slate-500">${s.unchanged} unchanged</span>
      </div>
      ${issues.length ? `<div class="text-rose-300">&#9888; ${issues.length} validation error(s) in incoming data (first 3): <ul class="list-disc ml-4">${issues.slice(0, 3).map(i => `<li>${escapeHtml(i.msg)}</li>`).join("")}</ul></div>` : ""}
      ${sch ? `<div class="text-amber-300">&#9888; ${sch.bad} record(s) violate the ${escapeHtml(k)} schema (first issues): ${escapeHtml(sch.first.join(" | "))}</div>` : ""}
      ${s.changed.length ? `<button data-kind="${escapeHtml(k)}" class="btnFieldDiff text-[11px] text-sky-300 underline hover:text-sky-200">View changed fields (${s.changed.length})&hellip;</button>` : ""}
    </div>`;
  }).join("");
  const riskNote = importRisk.suspicious ? `<div class="rounded-lg border border-rose-400/50 bg-rose-500/10 px-3 py-2 text-xs text-rose-100"><b>High-impact import — review required</b><div class="mt-1">${importRisk.added} added · ${importRisk.removed} removed · ${importRisk.changed} changed · ${importRisk.imageClears} image set(s) cleared.</div><label class="mt-2 flex items-start gap-2"><input id="confirmImportRisk" type="checkbox" class="mt-0.5 accent-rose-400"><span>I reviewed the change counts and intentionally want to apply this import. I understand Replace mode may remove records and Merge may update matching fields.</span></label></div>` : ""; 
  const unknownNote = unknownKeys.length ? `<div class="text-[11px] text-sky-200 rounded-lg bg-sky-500/10 border border-sky-400/30 px-2.5 py-1.5">Unrecognized top-level fields will be preserved in extra workspace data: ${escapeHtml(unknownKeys.join(", "))}</div>` : "";
  const lossNote = potentialLoss.records || potentialLoss.fields || potentialLoss.images
    ? `<div class="text-[11px] text-amber-200 rounded-lg bg-[#2a1f12] border border-amber-400/40 px-2.5 py-2"><b>Potential Data Loss (Replace mode only)</b><div class="mt-1">${potentialLoss.records} existing records absent from this import · ${potentialLoss.fields} omitted fields in matching creatures · ${potentialLoss.images} creatures with images omitted or cleared.</div><div class="text-amber-100/70 mt-1">Merge mode preserves omitted fields and unrelated records. Replace mode intentionally applies these removals.</div></div>`
    : "";
  openModal("Import Preview", `
    <p class="text-xs text-slate-400">Preview is read-only. A full safety backup is stored before applying. Merge is the safe default: matching records update only supplied fields; missing fields and unrelated records are preserved.</p>
    <label class="block text-xs text-slate-300">Import behavior
      <select id="importMode" class="ml-2 px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100">
        <option value="merge" selected>Merge / update matching records (recommended)</option>
        <option value="add">Add new records only</option>
        <option value="replace">Replace imported collections entirely</option>
      </select>
    </label>
    ${unknownNote}
    ${riskNote}
    ${lossNote}
    <div class="space-y-2">${sections}</div>
    <div class="flex justify-end gap-2"><button id="btnCancelModal" class="px-3 py-1.5 rounded-lg border border-[#2f3b56] text-slate-300 text-xs">Cancel</button><button id="btnApplyImport" class="px-4 py-1.5 rounded-lg bg-sky-500/25 border border-sky-400/50 text-sky-100 font-semibold text-xs">Apply Import</button></div>
  `);
  loader.$("btnCancelModal").addEventListener("click", closeModal);
  if (importRisk.suspicious) { const apply = loader.$("btnApplyImport"); apply.disabled = true; apply.classList.add("opacity-35","cursor-not-allowed"); loader.$("confirmImportRisk")?.addEventListener("change", e => { apply.disabled = !e.target.checked; apply.classList.toggle("opacity-35",apply.disabled); apply.classList.toggle("cursor-not-allowed",apply.disabled); }); }
  document.querySelectorAll(".btnFieldDiff").forEach(b => b.addEventListener("click", () => {
    const k = b.dataset.kind;
    const keyFn = keyFns[k] || fallbackKey;
    openFieldDiffModal(k, changedByKind[k] || [], keyFn, keyFn);
  }));
  loader.$("btnApplyImport").addEventListener("click", () => {
    const applyButton = loader.$("btnApplyImport");
    if (applyButton.disabled) return;
    applyButton.disabled = true;
    applyButton.textContent = "Saving recovery point…";
    const cancelButton = loader.$("btnCancelModal");
    if (cancelButton) cancelButton.disabled = true;
    storePreImportBackup(ok => {
      if (!loader.$("btnApplyImport")) return;
      if (!ok) {
        applyButton.disabled = false;
        applyButton.textContent = "Apply Import";
        if (cancelButton) cancelButton.disabled = false;
        showToast("Import cancelled: the full recovery backup could not be saved. Keep the current workspace unchanged and check browser storage.", "error");
        return;
      }
      pushUndoSnapshot("Import");
      const mode = loader.$("importMode")?.value || "merge";
      Object.entries(det.plan).forEach(([k, incoming]) => {
        if (!Array.isArray(incoming)) {
          state[k] = mode === "replace" ? cloneDeep(incoming) : mergeImportedObject(state[k] || {}, incoming);
          return;
        }
        if (mode === "replace") { state[k] = cloneDeep(incoming); return; }
        const keyFn = keyFns[k] || fallbackKey;
        const current = Array.isArray(state[k]) ? state[k] : [];
        if (mode === "add") {
          const seen = new Set(current.map(keyFn));
          incoming.forEach(item => { const key = keyFn(item); if (!seen.has(key)) { current.push(cloneDeep(item)); seen.add(key); } });
          state[k] = current;
          return;
        }
        const incomingByKey = new Map(incoming.map(item => [keyFn(item), item]));
        const existingKeys = new Set(current.map(keyFn));
        const merged = current.map(item => {
          const incomingRecord = incomingByKey.get(keyFn(item));
          if (!incomingRecord) return item;
          const next = mergeImportedObject(item, incomingRecord);
          if (k === "creatures" && next.species && next.species !== item.species) applySpeciesRename(item, next.species);
          return next;
        });
        incoming.forEach(item => { if (!existingKeys.has(keyFn(item))) { merged.push(cloneDeep(item)); existingKeys.add(keyFn(item)); } });
        state[k] = merged;
      });
      if (det.plan.creatures) {
        if (mode === "replace") {
          const liveSpecies = new Set(state.creatures.map(c => c.species));
          Object.keys(state.nodePositions || {}).forEach(species => { if (!liveSpecies.has(species)) delete state.nodePositions[species]; });
        }
        state.creatures.forEach(c => { if (!state.nodePositions[c.species]) state.nodePositions[c.species] = freeNodePosition(); });
      }
      setImportBaseline();
      saveStateLocal(); closeModal(); renderAll();
      showToast("Import applied — a full recovery point was saved before changes.", "success");
    });
  });
}
function storePreImportBackup(callback) {
  let settled = false;
  const done = ok => { if (settled) return; settled = true; if (typeof callback === "function") callback(ok); };
  try {
    if (!window.indexedDB) { done(false); return; }
    const snapshot = Object.assign({ at: new Date().toISOString() }, cloneDeep(buildSavePayload()));
    const open = indexedDB.open("ascend_images", 1);
    open.onupgradeneeded = () => { if (!open.result.objectStoreNames.contains("kv")) open.result.createObjectStore("kv"); };
    open.onerror = () => done(false);
    open.onblocked = () => done(false);
    open.onsuccess = () => {
      const db = open.result;
      let tx;
      try {
        tx = db.transaction("kv", "readwrite");
        tx.oncomplete = () => { try { db.close(); } catch (e) {} done(true); };
        tx.onerror = () => { try { db.close(); } catch (e) {} done(false); };
        tx.onabort = () => { try { db.close(); } catch (e) {} done(false); };
        tx.objectStore("kv").put(snapshot, "pre_import_backup");
      } catch (e) { try { if (tx) tx.abort(); db.close(); } catch (ignored) {} done(false); }
    };
  } catch (e) { done(false); }
}

// --- Fallen gallery ---
function renderFallenGallery() {
  const grid = loader.$("fallenGrid");
  const fallen = state.creatures.filter(c => c.rarity === "Fallen" || (c.tags || []).includes("Fallen") || getIncomingPaths(c.species).some(p => p.variant_flags?.is_bad_evolution));
  loader.$("fallenCountBadge").textContent = `${fallen.length} forms`;
  grid.innerHTML = fallen.length === 0 ? emptyStateHtml("No Fallen forms recorded.", "Neglect paths (is_bad_evolution) and Fallen-rarity creatures appear here.") : fallen.map(c => `
    <button class="fallen-card text-left rounded-xl border border-rose-500/30 bg-[#160f14] p-3 hover:border-rose-400/60 transition" data-species="${escapeHtml(c.species)}">
      <div class="flex items-center gap-2.5">${renderPortraitHtml(c, "w-12 h-12")}
        <div class="min-w-0"><div class="text-sm font-semibold text-rose-100 truncate">${shouldHideSecret(c) ? "???" : escapeHtml(c.species)}</div>
        <div class="text-[10px] text-slate-400">Tier ${escapeHtml(String(c.tier))} · ${escapeHtml(c.rarity)} · Rank ${escapeHtml(dangerLabel(c.danger_rank))}</div></div>
      </div>
      <p class="text-[11px] text-slate-400 mt-2">${escapeHtml(c.flavor_bio)}</p>${c.appearance ? `<p class="text-[11px] text-slate-300 mt-1"><b class="text-amber-200">Appearance:</b> ${escapeHtml(c.appearance)}</p>` : ""}
    </button>`).join("");
  grid.querySelectorAll(".fallen-card").forEach(b => b.addEventListener("click", () => { state.viewMode = "codex"; selectSpecies(b.dataset.species); }));
}

// --- Bulk edit ---
function openBulkEditModal() {
  const targets = state.selectedSet.length ? [...state.selectedSet] : (state.selectedSpecies ? [state.selectedSpecies] : []);
  if (!targets.length) { showToast("Select creatures first (shift-click nodes on the web).", "warn"); return; }
  const tagOpts = [...new Set(state.creatures.flatMap(c => c.tags || []))].sort();
  openModal(`Bulk Edit (${targets.length} selected)`, `
    <p class="text-xs text-slate-400">Applies to: <b class="text-slate-200">${targets.map(escapeHtml).join(", ")}</b>. Shift-click more nodes on the Evolution Web to change the selection.</p>
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
      <div><label class="block text-slate-400 mb-1">Add Tags (comma-sep)</label><input id="beAddTags" type="text" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" /></div>
      <div><label class="block text-slate-400 mb-1">Remove Tag</label><select id="beRemoveTag" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100"><option value="">— none —</option>${tagOpts.map(t => `<option>${escapeHtml(t)}</option>`).join("")}</select></div>
      <div><label class="block text-slate-400 mb-1">Stat</label><select id="beStat" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100">${ALL_STAT_KEYS.map(s => `<option>${s}</option>`).join("")}</select></div>
      <div><label class="block text-slate-400 mb-1">Stat Delta</label><input id="beDelta" type="number" value="1" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" /></div>
      <div><label class="block text-slate-400 mb-1">Set Rarity</label><select id="beRarity" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100"><option value="">— unchanged —</option>${RARITY_OPTIONS.map(r => `<option>${r}</option>`).join("")}</select></div>
      <div><label class="block text-slate-400 mb-1">Set Danger Rank</label><input id="beRank" type="text" placeholder="e.g. B" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" /></div>
    </div>
    <div class="flex justify-end gap-2"><button id="btnCancelModal" class="px-3 py-1.5 rounded-lg border border-[#2f3b56] text-slate-300 text-xs">Cancel</button><button id="btnApplyBulk" class="px-4 py-1.5 rounded-lg bg-violet-500/25 border border-violet-400/50 text-violet-100 font-semibold text-xs">Apply to ${targets.length}</button></div>
    <div id="bePreview" class="text-[11px] text-slate-400 rounded-lg bg-[#0d111a] border border-[#273046] px-2.5 py-1.5"></div>
  `);
  loader.$("btnCancelModal").addEventListener("click", closeModal);
  const updPreview = () => {
    const stat = loader.$("beStat").value, delta = Number(loader.$("beDelta").value) || 0;
    const parts = [`Will touch <b class="text-slate-200">${targets.length}</b> species.`];
    if (loader.$("beAddTags").value.trim()) parts.push(`Add tags: ${escapeHtml(loader.$("beAddTags").value.trim())}`);
    if (loader.$("beRemoveTag").value) parts.push(`Remove tag: <b class="text-rose-300">${escapeHtml(loader.$("beRemoveTag").value)}</b>`);
    if (delta) parts.push(`<b class="text-amber-200">${delta > 0 ? "+" : ""}${delta} ${escapeHtml(stat)}</b> to every base_stats block`);
    if (loader.$("beRarity").value) parts.push(`Set rarity: ${escapeHtml(loader.$("beRarity").value)}`);
    if (loader.$("beRank").value.trim()) parts.push(`Set danger rank: ${escapeHtml(loader.$("beRank").value.trim())}`);
    loader.$("bePreview").innerHTML = parts.join(" · ");
  };
  ["beAddTags", "beRemoveTag", "beStat", "beDelta", "beRarity", "beRank"].forEach(id => loader.$(id).addEventListener("input", updPreview));
  updPreview();
  loader.$("btnApplyBulk").addEventListener("click", () => {
    pushUndoSnapshot("Bulk Edit");
    const addTags = loader.$("beAddTags").value.split(",").map(s => s.trim()).filter(Boolean);
    const rmTag = loader.$("beRemoveTag").value, stat = loader.$("beStat").value, delta = Number(loader.$("beDelta").value) || 0;
    const rarity = loader.$("beRarity").value, rank = loader.$("beRank").value.trim();
    targets.forEach(sp => {
      const c = getCreature(sp); if (!c) return;
      c.tags = [...new Set([...(c.tags || []), ...addTags])].filter(t => t !== rmTag);
      if (delta) c.base_stats = { ...(c.base_stats || {}), [stat]: (Number((c.base_stats || {})[stat]) || 0) + delta };
      if (rarity) c.rarity = rarity;
      if (rank) c.danger_rank = rank;
    });
    state.selectedSet = [];
    saveStateLocal(); closeModal(); renderAll();
    showToast(`Bulk edit applied to ${targets.length} creature(s).`, "success");
  });
}

// --- Evolution Simulator ---
function condMet(expr, value) { return window.ASCEND_RULES.condMet(expr, value); }
function readSimSpecimen() {
  const num = id => { const el = document.getElementById(id); return el ? Number(el.value) || 0 : 0; };
  const combat = {}, defense = {}, care = {};
  COMBAT_STAT_KEYS.forEach(k => combat[k] = num("simStat_" + k));
  document.querySelectorAll("#modalBody input[id^='simDef_']").forEach(el => { defense[el.id.slice(7)] = Number(el.value) || 0; });
  ["care_mistakes","weight","discipline","happiness","bonds"].forEach(k => care[k] = num("simCare_" + k));
  const skillIds = new Set([...document.querySelectorAll("#modalBody .simSkill:checked")].map(cb => cb.value));
  const skillNames = new Set([...skillIds].map(id => (getSkill(id)?.name || "").toLowerCase()));
  const conditions = new Set([...document.querySelectorAll("#modalBody .simCond:checked")].map(cb => cb.value));
  const bw = num("simBW"), bt = num("simBT");
  return { level: num("simLevel"), combat, defense, care, battles: { won: bw, total: bt }, age_days: num("simAge"),
    time_of_day: loader.$("simTime").value, environment: loader.$("simEnv").value, item: loader.$("simItem").value.trim(),
    skillIds, skillNames, conditions };
}
function evaluatePath(path, sp) { return window.ASCEND_RULES.evaluatePath(path, sp, { findSkill: findSkillByNameOrId, creatureExists: name => !!getCreature(name) }); }
function openSimulatorModal() {
  const cur = getCreature(state.selectedSpecies) || state.creatures[0];
  const base = computeCombinedStats(cur.base_stats, cur.species_skills, cur.species);
  const statInput = k => `<div><label class="block text-[10px] text-slate-400">${k}</label><input id="simStat_${k}" type="number" value="${base[k]?.total ?? 0}" class="w-full px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100 text-xs" /></div>`;
  const careInput = (k, v) => `<div><label class="block text-[10px] text-slate-400">${k}</label><input id="simCare_${k}" type="number" value="${v}" class="w-full px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100 text-xs" /></div>`;
  openModal("Evolution Simulator (Next Order Quotas)", `
    <div class="flex flex-wrap gap-2 items-end text-xs">
      <div><label class="block text-slate-400 mb-1">Current Species</label><select id="simSpecies" class="px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100 text-xs">${state.creatures.map(c => `<option value="${escapeHtml(c.species)}" ${c.species === cur.species ? "selected" : ""}>${shouldHideSecret(c) ? "???" : primeExampleMark(c) + escapeHtml(c.species)} (T${c.tier})</option>`).join("")}</select></div>
      <div><label class="block text-slate-400 mb-1">Level</label><input id="simLevel" type="number" value="10" class="w-20 px-2 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100 text-xs" /></div>
      <div><label class="block text-slate-400 mb-1">Age (days)</label><input id="simAge" type="number" value="5" class="w-20 px-2 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100 text-xs" /></div>
      <div><label class="block text-slate-400 mb-1">Time</label><select id="simTime" class="px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100 text-xs">${TIME_OF_DAY_OPTIONS.map(t => `<option>${t}</option>`).join("")}</select></div>
      <div><label class="block text-slate-400 mb-1">Environment</label><select id="simEnv" class="px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100 text-xs">${(state.trainingDefs.environments || ["any"]).map(t => `<option>${t}</option>`).join("")}</select></div>
      <div><label class="block text-slate-400 mb-1">Item Held</label><input id="simItem" type="text" placeholder="e.g. holy_relic" class="px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100 text-xs w-40" /></div>
      <label class="text-slate-400">Won <input id="simBW" type="number" value="10" class="w-16 px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" /></label>
      <label class="text-slate-400">Total <input id="simBT" type="number" value="14" class="w-16 px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" /></label>
    </div>
    <div class="grid grid-cols-4 sm:grid-cols-6 gap-1.5">${COMBAT_STAT_KEYS.map(statInput).join("")}</div>
    <div id="simRadarPreview" class="mt-2"></div>
    <div class="grid grid-cols-3 sm:grid-cols-5 gap-1.5">${[["care_mistakes", 2], ["weight", 25], ["discipline", 40], ["happiness", 70], ["bonds", 60]].map(([k, v]) => careInput(k, v)).join("")}</div>
    <details class="text-xs"><summary class="text-slate-400 cursor-pointer">Defense stats (prefilled from species)</summary><div class="grid grid-cols-3 sm:grid-cols-5 gap-1.5 mt-1.5">${Object.keys(cur.defense_stats || {}).map(k => `<div><label class="block text-[10px] text-slate-400">${escapeHtml(k)}</label><input id="simDef_${escapeHtml(k)}" type="number" value="${Number(cur.defense_stats[k]) || 0}" class="w-full px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100 text-xs" /></div>`).join("")}</div></details>
    <details class="text-xs"><summary class="text-slate-400 cursor-pointer">Skills known &amp; feats</summary>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-1 mt-1.5 max-h-40 overflow-y-auto">${state.skills.map(s => `<label class="flex items-center gap-1 text-[11px] text-slate-300"><input type="checkbox" class="simSkill accent-amber-400" value="${escapeHtml(s.skill_id)}" ${(cur.species_skills || []).some(e => e.skill_id === s.skill_id) ? "checked" : ""}/> ${escapeHtml(s.name)}</label>`).join("")}</div>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-1 mt-2 max-h-36 overflow-y-auto">${Object.keys(state.trainingDefs.special_conditions || {}).map(sc => `<label class="flex items-center gap-1 text-[11px] text-slate-300"><input type="checkbox" class="simCond accent-emerald-400" value="${escapeHtml(sc)}"/> ${escapeHtml(sc)}</label>`).join("")}</div>
    </details>
    <div class="flex flex-wrap items-end gap-2 text-xs mb-2"><label class="text-slate-400">Save individual as <input id="simSpecimenName" type="text" value="${escapeHtml(cur.species)} specimen" class="w-44 px-2 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100"/></label><button id="btnSimSaveSpecimen" class="px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-100 font-semibold">Save specimen profile</button></div>
    <div class="flex flex-wrap gap-2 text-xs">
      <button id="btnSimLifecycle" class="px-3 py-1.5 rounded-lg bg-sky-500/20 border border-sky-400/40 text-sky-200 font-semibold">Project Lifecycle (day-by-day)</button>
      <label class="text-slate-400">Stat growth/day <input id="simGrowth" type="number" value="1" class="w-14 px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" /></label>
      <button id="btnSimChallenge" class="px-3 py-1.5 rounded-lg bg-violet-500/20 border border-violet-400/40 text-violet-200 font-semibold">Random Evolution Challenge</button>
    </div>
    <div id="simResults" class="space-y-2"></div>
  `);
  const renderSimRadar = () => {
    const selected = getCreature(loader.$("simSpecies").value) || cur;
    const specimen = readSimSpecimen();
    const preview = Object.assign({}, selected, { base_stats: Object.assign({}, selected.base_stats || {}, specimen.combat), species_skills: [] });
    loader.$("simRadarPreview").innerHTML = renderRadarSvg(preview);
  };
  const rerun = debounce(() => { renderSimResults(); renderSimRadar(); }, 200);
  ["simSpecies","simLevel","simAge","simTime","simEnv","simItem","simBW","simBT"].forEach(id => loader.$(id).addEventListener("change", rerun));
  ["simLevel","simAge","simItem","simBW","simBT"].forEach(id => loader.$(id).addEventListener("input", rerun));
  document.querySelectorAll("#modalBody .simSkill, #modalBody .simCond").forEach(cb => cb.addEventListener("change", rerun));
  document.querySelectorAll("#modalBody input[id^='simStat_'], #modalBody input[id^='simDef_'], #modalBody input[id^='simCare_']").forEach(el => el.addEventListener("input", rerun));
  loader.$("btnSimSaveSpecimen").addEventListener("click",()=>{
    const species=loader.$("simSpecies").value,sp=readSimSpecimen();
    const record=makeSpecimenRecord(loader.$("simSpecimenName").value.trim()||species+" specimen",species);
    record.level=sp.level;record.stat_snapshot={combat:sp.combat,defense:sp.defense,care:sp.care,battles:sp.battles,age_days:sp.age_days,time_of_day:sp.time_of_day,environment:sp.environment,item:sp.item,skill_ids:[...sp.skillIds],special_conditions:[...sp.conditions]};
    pushUndoSnapshot("Save simulator specimen");state.specimenRecords.push(record);saveStateLocal();showToast("Simulator specimen saved to the title registry.","success");openTitleStudioModal("specimens","",record.specimen_id);
  });
  loader.$("btnSimLifecycle").addEventListener("click", runSimLifecycle);
  loader.$("btnSimChallenge").addEventListener("click", runSimChallenge);
  renderSimResults(); renderSimRadar();
}
function runSimLifecycle() {
  const sp0 = readSimSpecimen(), src = loader.$("simSpecies").value, growth = Math.max(0, Number(loader.$("simGrowth").value) || 0);
  const days = 30, timeline = [];
  const sp = cloneDeep(sp0);
  for (let d = 1; d <= days; d++) {
    sp.age_days += 1;
    sp.battles.total += 1;
    if (sp.battles.total > 0 && sp.battles.won / sp.battles.total < 0.999) sp.battles.won += (sp.battles.won / sp.battles.total >= 0.5 ? 1 : 0);
    COMBAT_STAT_KEYS.forEach(k => { sp.combat[k] = (sp.combat[k] || 0) + growth; });
    const qualified = state.evolutions.filter(p => p.source_species === src).map(p => ({ p, r: evaluatePath(p, sp) })).filter(x => x.r.qualified).sort((a, b) => b.p.priority - a.p.priority);
    timeline.push({ day: d, qualified });
  }
  const firstDay = {};
  timeline.forEach(t => t.qualified.forEach(({ p }) => { if (!(p.node_id in firstDay)) firstDay[p.node_id] = { p, day: t.day }; }));
  const rows = Object.values(firstDay).sort((a, b) => a.day - b.day);
  loader.$("simResults").innerHTML = `<div class="bg-[#0d111a] border border-sky-500/40 rounded-xl p-3 text-xs space-y-1.5">
    <div class="font-semibold text-sky-200 uppercase">Lifecycle Projection — ${days} days from ${escapeHtml(src)} (growth +${growth}/day)</div>
    ${rows.length ? rows.map(({ p, day }) => `<div class="flex flex-wrap items-center gap-2"><span class="px-1.5 py-0.5 rounded bg-[#182135] border border-[#2d3b59] text-sky-200">Day ${day}</span><b class="text-slate-100">${escapeHtml(p.target_species)}</b>${difficultyStars(quotaDifficulty(p))}<span class="text-slate-500">prio ${p.priority}</span></div>`).join("") : `<div class="text-slate-400">No path qualifies within ${days} days at this growth rate — raise the growth, level, or battles.</div>`}
    <div class="text-slate-500 text-[11px]">Model: age +1 day, +1 battle/day (win rate held), combat stats +${growth}/day. Wild vs. Raised: wild specimens rarely sustain this care level.</div>
  </div>`;
}
function runSimChallenge() {
  const root = getRootForSpecies(loader.$("simSpecies").value) || loader.$("simSpecies").value;
  const rootTier = (getCreature(root) || {}).tier || 1;
  const baseLvl = Math.max(1, Number(loader.$("simLevel").value) || 10);
  let cur = root, guard = 0;
  const chain = [cur];
  const rngPicks = [];
  while (guard++ < 12) {
    const c = getCreature(cur); if (!c) break;
    const lvl = baseLvl + ((Number(c.tier) || 1) - rootTier) * 8;
    const sp = { level: lvl, combat: {}, defense: c.defense_stats || {}, care: { care_mistakes: 1, weight: 25, discipline: 40, happiness: 70, bonds: 60 }, battles: { won: 10, total: 14 }, age_days: c.tier * 3, time_of_day: "any", environment: "any", item: "", skillIds: new Set((c.species_skills || []).map(e => e.skill_id)), skillNames: new Set((c.species_skills || []).map(e => (getSkill(e.skill_id)?.name || "").toLowerCase())), conditions: new Set() };
    COMBAT_STAT_KEYS.forEach(k => { sp.combat[k] = (Number((c.base_stats || {})[k]) || 5) + c.tier * 3; });
    const qualified = state.evolutions.filter(p => p.source_species === cur).map(p => ({ p, r: evaluatePath(p, sp) })).filter(x => x.r.qualified).sort((a, b) => b.p.priority - a.p.priority);
    if (!qualified.length) break;
    const pick = (Math.random() < 0.7 && qualified.length) ? qualified[0] : qualified[Math.floor(Math.random() * qualified.length)];
    cur = pick.p.target_species;
    chain.push(cur);
    rngPicks.push(`${pick.p.node_id} (prio ${pick.p.priority}, ${pick.r.metCount}/${pick.r.conds.length} met)`);
  }
  loader.$("simResults").innerHTML = `<div class="bg-[#0d111a] border border-violet-500/40 rounded-xl p-3 text-xs space-y-2">
    <div class="font-semibold text-violet-200 uppercase">Random Evolution Challenge</div>
    <div class="flex flex-wrap items-center gap-1.5">${chain.map((s, i) => `${i ? `<span class="text-slate-600">&rarr;</span>` : ""}<span class="px-2 py-0.5 rounded bg-[#182135] border border-[#2d3b59] text-slate-100">${escapeHtml(s)}</span>`).join("")}</div>
    <div class="text-slate-500 text-[11px]">Chain ended after ${chain.length - 1} evolution(s)${chain.length - 1 ? "" : " — no qualifying paths at auto-grown stats"}. 70% of steps took the highest-priority branch; 30% were random.</div>
    ${rngPicks.length ? `<details><summary class="text-slate-400 cursor-pointer">Step log</summary><div class="mt-1 space-y-0.5 text-[11px] text-slate-400">${rngPicks.map(s => `<div>${escapeHtml(s)}</div>`).join("")}</div></details>` : ""}
  </div>`;
}
function renderSimResults() {
  const sp = readSimSpecimen(), src = loader.$("simSpecies").value;
  const paths = state.evolutions.filter(p => p.source_species === src).map(p => ({ p, r: evaluatePath(p, sp) }));
  paths.sort((a, b) => (b.r.qualified - a.r.qualified) || (b.p.priority - a.p.priority));
  loader.$("simResults").innerHTML = paths.length === 0
    ? emptyStateHtml("No evolution paths start from this species.", "Add one with + Add Path to Existing.")
    : paths.map(({ p, r }) => `
      <div class="rounded-xl border p-3 text-xs ${r.qualified ? "border-emerald-500/50 bg-emerald-500/10" : "border-[#273046] bg-[#0d111a]"}">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <b class="text-slate-100">${escapeHtml(p.target_species)}</b>
            <span class="px-1.5 py-0.5 rounded text-[10px] bg-[#182135] text-sky-200 border border-[#2d3b59]">Prio ${p.priority}</span>
            <span class="text-[10px]" title="Quota difficulty (1-5)">${difficultyStars(quotaDifficulty(p))}</span>
            ${p.variant_flags?.is_bad_evolution ? `<span class="px-1.5 py-0.5 rounded text-[10px] badge-Fallen">Fallen path</span>` : ""}
            ${p.dojo_locked ? `<span class="px-1.5 py-0.5 rounded text-[10px] bg-rose-500/20 text-rose-200 border border-rose-400/40">Dojo Locked</span>` : ""}
          </div>
          <span class="${r.qualified ? "text-emerald-300 font-bold" : "text-slate-400"}">${r.metCount}/${r.conds.length} met · quota ${p.required_quota}${r.qualified ? " — QUALIFIES" : ""}</span>
        </div>
        ${(() => { const bn = bottleneckOf(r); return bn && !r.qualified ? `<div class="mt-1 text-[11px] text-amber-300">Bottleneck: ${escapeHtml(bn.label)} <span class="text-slate-500">(hardest condition by weight)</span></div>` : ""; })()}
        <div class="mt-1.5 grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-0.5 text-[11px]">${r.conds.map(c => `<div class="${c.met ? "text-emerald-300" : "text-slate-500"}">${c.met ? "&#10003;" : "&#10007;"} ${escapeHtml(c.label)}</div>`).join("")}</div>
        ${!state.playerPreview ? `<div class="mt-2 flex gap-1.5"><button class="btn-jump-species px-2 py-1 rounded bg-[#161e2f] border border-[#2f3c59] text-slate-200" data-species="${escapeHtml(p.target_species)}">View target entry</button><button class="sim-edit-path px-2 py-1 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200" data-pid="${escapeHtml(p.node_id)}">Edit path</button></div>` : ""}
      </div>`).join("");
  loader.$("simResults").querySelectorAll(".btn-jump-species").forEach(b => b.addEventListener("click", (e) => { e.__jumpHandled = true; closeModal(); state.viewMode = "codex"; selectSpecies(b.dataset.species); }));
  loader.$("simResults").querySelectorAll(".sim-edit-path").forEach(b => b.addEventListener("click", () => { const p = state.evolutions.find(x => x.node_id === b.dataset.pid); if (p) { closeModal(); openEditPathModal(p); } }));
}

// --- Prompt templates ---
function outputContract() {
  return [
    "=== OUTPUT CONTRACT (STRICT) ===",
    "- Your ENTIRE reply must be exactly ONE valid JSON object for ONE record. The first character of the reply must be { and the last must be }.",
    "- No markdown fences, no prose, no analysis, no dataset summaries, no tier rankings, no commentary before or after the JSON.",
    "- Do NOT ask clarifying questions and do NOT offer menus of options (\"I can do A, B, or C — let me know!\"). The task is fully specified; make the best lore-consistent choice and proceed. Asking instead of doing is a FAILURE.",
    "- Describing patterns, factions, or rankings in the data is a FAILURE. If you feel an analysis coming, output the JSON instead.",
    "- Exactly one record is being created or updated. If the input contains more than one, update the FIRST and ignore the rest.",
    "- If you cannot comply, output the input JSON unchanged."
  ].join("\n");
}
function taskHeader(task) {
  return `### YOUR TASK — DO THIS NOW, DO NOT ASK QUESTIONS\n${task}\n\nThis is a fully specified, one-shot task: your complete reply is the JSON object only. Do not ask what to do with the data, do not summarize it, do not offer options — execute the task.\n`;
}
function extractJsonBlock(text) {
  const t = String(text || "");
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/);
  const src = fence ? fence[1] : t;
  const start = src.indexOf("{");
  if (start < 0) return null;
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < src.length; i++) {
    const ch = src[i];
    if (inStr) { if (esc) esc = false; else if (ch === "\\") esc = true; else if (ch === "\"") inStr = false; continue; }
    if (ch === "\"") inStr = true;
    else if (ch === "{") depth++;
    else if (ch === "}") { depth--; if (depth === 0) return src.slice(start, i + 1); }
  }
  return null;
}
function validateExtracted(obj) {
  const issues = [];
  const kind = obj?.species ? "creature" : obj?.skill_id ? "skill" : obj?.node_id ? "evolution path" : obj?.equip_id ? "equipment" : null;
  if (!kind) return { kind: null, issues: [{ sev: "error", msg: "Not a bestiary record — no species / skill_id / node_id / equip_id key." }] };
  if (kind === "creature") {
    const defKeys = Object.keys(state.trainingDefs.defense_stats || {});
    const missing = defKeys.filter(k => !(k in (obj.defense_stats || {})));
    if (missing.length) issues.push({ sev: "warn", msg: `missing ${missing.length} defense stat(s): ${missing.join(", ")}` });
    if (!(Number(obj.tier) >= 1)) issues.push({ sev: "error", msg: "Tier 0 is banned (tier must be >= 1)" });
    (obj.species_skills || []).forEach(e => { if (!getSkill(e.skill_id)) issues.push({ sev: "error", msg: `unknown skill_id "${e.skill_id}"` }); });
    const dup = getCreature(obj.species);
    if (dup) issues.push({ sev: "warn", msg: `"${obj.species}" already exists — importing will overwrite/merge it` });
  } else if (kind === "skill") {
    const hasBuffs = Object.keys(obj.stat_buffs?.flat || {}).length > 0 || Object.keys(obj.stat_buffs?.percent || {}).length > 0;
    if (obj.activation === "Active" && hasBuffs) issues.push({ sev: "error", msg: "Pure Active skills must have empty stat_buffs (world rule)" });
    if (obj.activation === "Passive" && (obj.base_power || 0) > 0) issues.push({ sev: "error", msg: "Pure Passive skills must not have base_power (world rule)" });
  } else if (kind === "evolution path") {
    if (!obj.evolution_lore) issues.push({ sev: "warn", msg: "missing evolution_lore (world rule: separate Origin Bio)" });
    [obj.source_species, obj.target_species].forEach(sp => { if (sp && !getCreature(sp)) issues.push({ sev: "error", msg: `species "${sp}" does not exist (dangling path)` }); });
  }
  return { kind, issues };
}
function bindSalvageTool() {
  const inp = loader.$("fixReplyInput"), out = loader.$("fixReplyOut");
  const btnRun = loader.$("btnFixReplyRun"), btnCopy = loader.$("btnFixReplyCopy"), btnImport = loader.$("btnFixReplyImport");
  let last = null;
  btnRun.addEventListener("click", () => {
    const raw = extractJsonBlock(inp.value);
    if (!raw) { out.innerHTML = `<span class="text-rose-300">No JSON object found in that reply.</span> Make sure the model actually emitted braces — if not, reply to it: &ldquo;Output only the JSON object, no commentary.&rdquo;`; btnCopy.disabled = btnImport.disabled = true; last = null; return; }
    let obj;
    try { obj = JSON.parse(raw); } catch (e) { out.innerHTML = `<span class="text-rose-300">Found a {...} block but it is not valid JSON: ${escapeHtml(e.message)}</span>`; btnCopy.disabled = btnImport.disabled = true; last = null; return; }
    const v = validateExtracted(obj);
    last = obj;
    btnCopy.disabled = false;
    btnImport.disabled = !(v.kind === "creature");
    const errs = v.issues.filter(i => i.sev === "error"), warns = v.issues.filter(i => i.sev === "warn");
    out.innerHTML = `<div class="space-y-1"><div>${errs.length ? `<span class="text-rose-300 font-semibold">${errs.length} error(s)</span>` : `<span class="text-emerald-300 font-semibold">Valid ${escapeHtml(v.kind)}</span>`}${warns.length ? ` · <span class="text-amber-300">${warns.length} warning(s)</span>` : ""}</div>${v.issues.map(i => `<div class="${i.sev === "error" ? "text-rose-300" : "text-amber-300"}">&bull; ${escapeHtml(i.msg)}</div>`).join("")}</div>`;
  });
  btnCopy.addEventListener("click", () => { if (last) copyToClipboard(JSON.stringify(last, null, 2), "extracted JSON"); });
  btnImport.addEventListener("click", () => { if (last) { openImportDiffModal([last]); } });
}

function promptRulesBlock(targetFile) {
  const world = state.trainingDefs.world_lore_rules || {};
  const defKeys = Object.keys(state.trainingDefs.defense_stats || {});
  const files = [
    "- data/creatures.json \u2014 the species roster: species, tier, tags, habitat, climate (temp_min_c/temp_max_c/zone where it can live), base_stats, defense_stats, species_skills, proficiency_grants[{tag,levels}] (species skill-tag bonuses inherited by descendants), tool_use (capability: None/Crude/Simple/Skilled/Expert/Master + max_complexity of what it can use or fashion), prime_example (user-curated boolean; false for new drafts), appearance (factual physical anatomy), image_prompt (full-body artwork), portrait_image_prompt (face/upper-body map portrait), detailed_image_prompt (habitat/action scene), flavor_bio (140-190 word natural-history Species Bio) vs evolution_lore/wild_vs_raised_note; entries may carry an origin block (provenance: human or variant-forge/LLM)",
    "- data/evolutions.json \u2014 evolution paths: node_id, source/target species, requirements (level, combat_stats, care_stats, battles, age_days, time_of_day, skills, defense_stats), required_quota, priority, variant_flags, stat_bonuses, evolution_lore, alternative_evolutions",
    "- data/skills.json \u2014 skills: skill_id, danger_rank (F/D/C/B/A/S/SS/SSS × Low/Mid/High), activation (Active / Passive / Active + Passive), stat_buffs, damage_types, base_power, cost, status_buildup, prerequisites",
    "- data/equipment.json \u2014 weapons/armor/accessories: danger_rank (F/D/C/B/A/S/SS/SSS × Low/Mid/High); defense_bonuses apply in combat only and NEVER count toward evolution requirements",
    "- data/training_definitions.json \u2014 monster/skill tags, special_conditions, environments, blessing_patrons, next_order_rules (required_quota, priority), and the world_lore_rules repeated below"
  ];
  return [
    "=== CRITICAL WORLD-RULE LOCK (from data/training_definitions.json \u2192 world_lore_rules \u2014 obey; do NOT change, contradict, or remove without asking the user first) ===",
    ...Object.entries(world).filter(([k]) => k !== "llm_lock_warning").map(([k, v]) => `- ${k.replace(/_/g, " ")}: ${v}`),
    "- Tier 0 is banned: every creature starts at Tier 1 or higher; tier is fixed per species in data/creatures.json.",
    "- Core ASCEND stats: STR, DEX, AGI, CON, END, INT, WIS, WIL, PER, CHA, LCK, ARC + MaxHealth, MaxStamina, MaxMana.",
    `- The 14 defense_stats (exact keys): ${defKeys.join(", ")}.`,
    "",
    "=== PROJECT FILES (read them first; match their exact JSON shape and key names) ===",
    ...files,
    targetFile ? `PRIMARY TARGET FILE: ${targetFile} \u2014 output ONLY valid JSON matching that file's schema, one object.` : "",
    ""
  ].filter(Boolean).join("\n");
}

const TEMPLATE_USES = {
  1: { task: "Design ONE brand-new Tier 1 root creature for data/creatures.json, using the inspiration entry inside as your reference for stat scale, defense balance, bio tone, and JSON shape. Do not duplicate any existing species name. Reply with the new creature's JSON object only.", makes: "new Tier 1 root species (brand-new starting monsters)", files: "data/creatures.json (roster for tone & stat scale) and data/skills.json (valid skill_ids)", how: "Paste the prompt into the LLM, then copy the returned JSON into data/creatures.json (or use Import / Export). Keep the world-rule block at the top — it locks Tier >= 1 and the Wild vs. Raised rule." },
  2: { task: "Create ONE new evolution path object for data/evolutions.json between two existing species, matching the style, quotas, and split-bio tone of the two example paths (one good path, one Fallen path). Reply with the new path's JSON object only.", makes: "new evolution paths between existing species", files: "data/evolutions.json plus the two species entries from data/creatures.json (source & target)", how: "Merge the returned path object into data/evolutions.json. evolution_lore must explain HOW the source becomes the target — it is a separate bio from the species entry." },
  3: { task: "Rewrite and enrich the ONE creature JSON at the bottom of this prompt so it matches the depth and balance of our roster. Keep its species name and tier unchanged. Fill defense_stats, ecology fields, tool_use, and the Species Bio. Reply with the updated creature JSON only.", makes: "one enriched/revised creature card", files: "data/creatures.json; the species' JSON is already pasted at the bottom of the prompt", how: "Paste exactly ONE creature card in the slot — a batch of cards makes the model write an analysis instead. For a degraded/Fallen version of a healthy creature use Template 4 instead." },
  4: { task: "Create a Fallen (degraded/neglected) variant of the ONE healthy creature JSON at the bottom of this prompt, matching the tone and depth of the real Fallen example inside. New species name, tags include Fallen, stats twisted by the neglect. Reply with the variant's JSON object only.", makes: "one Fallen variant of an existing healthy creature", files: "data/creatures.json; the healthy creature's JSON is already pasted at the bottom of the prompt", how: "Paste exactly ONE healthy creature card in the slot. The variant gets its own species entry in data/creatures.json. For plain enrichment/revision of the same creature use Template 3 instead." },
  5: { task: "Design ONE new skill for data/skills.json following the four blueprint examples inside (Pure Active / Pure Passive / Hybrid / Innate Only — their activation rules are hard constraints). Reply with the new skill's JSON object only.", makes: "new skills (Pure Active, Pure Passive, Hybrid, or Innate Only)", files: "data/skills.json and data/training_definitions.json (for valid tags)", how: "Merge the returned skill into data/skills.json. The four examples inside are the exact blueprints — match the activation rules or Data Health will flag it." },
  6: { task: "Design ONE new weapon, armor, or accessory for data/equipment.json in the style and balance of the example items inside. Reply with the new item's JSON object only.", makes: "new weapons, armor, or accessories", files: "data/equipment.json", how: "Merge the returned item into data/equipment.json. Remember: armor buffs apply in combat only and never count toward evolution requirements." },
  7: { task: "Propose ONE new monster tag for data/training_definitions.json, consistent with the existing monster-tag list inside. Reply with the single key/value JSON object only.", makes: "new monster tags", files: "data/training_definitions.json", how: "Merge the returned key/value pair into data/training_definitions.json so lint, filters and prompts recognize the new tag." },
  8: { task: "Propose ONE new skill tag for data/training_definitions.json, consistent with the existing skill-tag list inside. Reply with the single key/value JSON object only.", makes: "new skill tags", files: "data/training_definitions.json", how: "Merge the returned key/value pair into data/training_definitions.json so lint, filters and prompts recognize the new tag." },
  9: { task: "Propose ONE new special condition (evolution requirement feat, snake_case key) for data/training_definitions.json, consistent with the existing conditions inside. Reply with the single key/value JSON object only.", makes: "new special conditions usable in evolution requirements", files: "data/training_definitions.json and data/evolutions.json (for condition usage)", how: "Merge the returned key/value pair into data/training_definitions.json; the key becomes valid in evolution requirements.special_conditions." }
};
function promptTemplates() {
  const parts = EXPAND_PROMPTS_MD.split(/\n---\n\n(?=## )/);
  const curC = getCreature(state.selectedSpecies) || state.creatures[0];
  return parts.map((p, pi) => {
    const m = p.match(/^## (.+)/);
    let body = p;
    if (m && (m[1].includes("Monster Card") || m[1].includes("Fallen Variant"))) body = p.replace("<PASTE CREATURE JSON HERE>", JSON.stringify(curC, null, 2));
    const fm = m ? m[1].match(/\(`([^`]+)`\)/) : null;
    const target = fm ? `data/${fm[1]}` : "";
    const use = TEMPLATE_USES[pi] || null;
    const filled = use ? `${taskHeader(use.task)}${promptRulesBlock(target)}\n${body}\n\n${outputContract()}` : `${promptRulesBlock(target)}\n${body}\n\n${outputContract()}`;
    return { title: m ? m[1].replace(/^Template \d+: /, "") : "World rules & lock", filled, use, target };
  });
}

// --- Chrome (breadcrumbs, pins, recent, theme) ---
function updateChrome() {
  const bc = loader.$("breadcrumbs");
  if (bc) {
    const chain = [], seen = new Set();
    let sp = state.selectedSpecies, guard = 0;
    while (sp && !seen.has(sp) && guard++ < 20) { seen.add(sp); chain.unshift(sp); const inc = getIncomingPaths(sp); sp = inc.length ? inc[0].source_species : null; }
    bc.innerHTML = chain.map((s, i) => i === chain.length - 1
      ? `<span class="text-amber-200 font-semibold">${escapeHtml(s)}</span>`
      : `<button class="crumb-btn hover:text-amber-200 text-slate-400" data-species="${escapeHtml(s)}">${escapeHtml(s)}</button>`).join(`<span class="text-slate-600 mx-1">&rarr;</span>`);
    bc.querySelectorAll(".crumb-btn").forEach(b => b.addEventListener("click", () => selectSpecies(b.dataset.species)));
  }
  const ps = loader.$("pinnedStrip");
  if (ps) {
    ps.innerHTML = state.pinned.length
      ? state.pinned.map(s => `<button class="pin-btn px-2 py-0.5 rounded text-[11px] bg-amber-500/10 border border-amber-400/30 text-amber-200 hover:bg-amber-500/25" data-species="${escapeHtml(s)}">&#9733; ${escapeHtml(s)} ${primeExampleBadgeHtml(getCreature(s))}</button>`).join("")
      : `<span class="text-[10px] text-slate-500">Pin species with the &#9733; button to keep them here.</span>`;
    ps.querySelectorAll(".pin-btn").forEach(b => b.addEventListener("click", () => selectSpecies(b.dataset.species)));
  }
  const rs = loader.$("recentSelect");
  if (rs) rs.innerHTML = `<option value="">Recent&#8230;</option>` + state.recent.map(s => `<option value="${escapeHtml(s)}">${primeExampleMark(getCreature(s))}${escapeHtml(s)}</option>`).join("");
  const tl = loader.$("themeLabel");
  if (tl) tl.textContent = state.theme === "dark" ? "Dark" : "Light";
  const fl = loader.$("btnFocusLineage");
  if (fl) { fl.classList.toggle("bg-[#1e273b]", state.focusLineage); fl.classList.toggle("rounded", state.focusLineage); }
}
// --- Extra event bindings ---
function initExtraEvents() {
  loader.$("btnThemeToggle").addEventListener("click", () => { applyTheme(THEMES[(THEMES.indexOf(state.theme) + 1) % THEMES.length] || "dark"); saveStateLocal(); updateChrome(); });
  loader.$("btnLint").addEventListener("click", openLintModal);
  loader.$("btnWorkspaceIntegrity").addEventListener("click", openWorkspaceIntegrityDashboard);
  loader.$("btnSimulator").addEventListener("click", openSimulatorModal);
  loader.$("btnFitWeb").addEventListener("click", fitToScreen);
  loader.$("btnFocusLineage").addEventListener("click", () => {
    state.focusLineage = !state.focusLineage;
    if (state.focusLineage) zoomBoundsTo(computeLineageSetCached(state.selectedSpecies));
    renderAll();
  });
  loader.$("btnBulkEdit").addEventListener("click", openBulkEditModal);
  loader.$("btnRedoShift").addEventListener("click", redoAction);
  loader.$("btnViewFallen").addEventListener("click", () => { state.viewMode = "fallen"; syncHash(); renderAll(); });
  loader.$("recentSelect").addEventListener("change", e => { if (e.target.value) selectSpecies(e.target.value); });
  const langSel = loader.$("langSelect"); if (langSel) langSel.addEventListener("change", e => { state.lang = e.target.value; if (window.ASCEND_I18N) { window.ASCEND_I18N.setLang(state.lang); window.ASCEND_I18N.applyChrome(id => loader.$(id)); } renderAll(); });
  const seasonSel = loader.$("seasonSelect"); if (seasonSel) seasonSel.addEventListener("change", e => { state.season = e.target.value; renderAll(); showToast(`Season set to ${e.target.value} — migration zones updated.`, "info"); });
  bindExtensionEvents();

  document.addEventListener("click", e => {
    const cap = e.target.closest(".cap-btn");
    if (cap) { state[cap.dataset.capKey] = true; renderAll(); }
  });

  const mm = loader.$("minimap");
  const mmNav = (e) => {
    const r = mm.getBoundingClientRect();
    const fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
    const vw = loader.$("viewWeb").getBoundingClientRect();
    state.pan.x = vw.width / 2 - fx * 4000 * state.zoom;
    state.pan.y = vw.height / 2 - fy * 3000 * state.zoom;
    loader.$("webStage").style.transform = `translate(${state.pan.x}px, ${state.pan.y}px) scale(${state.zoom})`;
    updateMinimap();
  };
  mm.addEventListener("mousedown", (e) => {
    e.stopPropagation(); mmNav(e);
    const move = ev => mmNav(ev);
    const up = () => { window.removeEventListener("mousemove", move); window.removeEventListener("mouseup", up); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  });

  const insp = loader.$("webInspector"), rz = loader.$("inspectorResize");
  rz.addEventListener("mousedown", (e) => {
    e.preventDefault(); e.stopPropagation();
    const sw = insp.getBoundingClientRect().width, sx0 = e.clientX;
    const move = ev => { const w = Math.min(720, Math.max(320, sw - (ev.clientX - sx0))); insp.style.width = w + "px"; };
    const up = () => { try { localStorage.setItem("ascend_inspector_w", insp.style.width); } catch (e2) {} window.removeEventListener("mousemove", move); window.removeEventListener("mouseup", up); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  });
  try { const w = localStorage.getItem("ascend_inspector_w"); if (w) insp.style.width = w; } catch (e) {}
  const inspectorToggle = loader.$("btnCollapseInspector");
  const syncInspectorToggle = () => {
    const collapsed = insp.classList.contains("inspector-collapsed");
    inspectorToggle.textContent = collapsed ? "›" : "Panel ▸";
    inspectorToggle.title = collapsed ? "Show species details" : "Collapse species details";
    inspectorToggle.setAttribute("aria-label", collapsed ? "Show species details" : "Collapse species details");
    inspectorToggle.setAttribute("aria-expanded", String(!collapsed));
  };
  inspectorToggle.addEventListener("click", () => {
    insp.classList.toggle("inspector-collapsed");
    syncInspectorToggle();
  });
  syncInspectorToggle();

  document.addEventListener("keydown", (e) => {
    const t = e.target;
    const typing = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
    if (e.key === "Escape") { closeHeaderMenus(); if (state.rewireCtx) { clearRewireCtx(); showToast("Rewire cancelled.", "info"); } closeModal(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); e.shiftKey ? redoAction() : undoAction(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") { e.preventDefault(); redoAction(); return; }
    if (typing || e.ctrlKey || e.metaKey) return;
    if (e.key === "/") { e.preventDefault(); loader.$("searchInput").focus(); return; }
    if (e.key.toLowerCase() === "e") { loader.$("btnTogglePreview").click(); return; }
    if (e.key.toLowerCase() === "r") { loader.$("btnRandomCard").click(); return; }
    if (e.key.toLowerCase() === "f") { fitToScreen(); return; }
    if (state.viewMode === "web") {
      const cur = getCreature(state.selectedSpecies);
      if (!cur) return;
      if (e.key === "ArrowUp") { const inc = getIncomingPaths(cur.species); if (inc.length) { e.preventDefault(); selectSpecies(inc[0].source_species); } else if (jumpNearestNode(cur, "up")) e.preventDefault(); }
      else if (e.key === "ArrowDown") { const out = getOutgoingPaths(cur.species); if (out.length) { e.preventDefault(); selectSpecies(out[0].target_species); } else if (jumpNearestNode(cur, "down")) e.preventDefault(); }
      else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        const inc = getIncomingPaths(cur.species), dir = e.key === "ArrowRight" ? 1 : -1;
        if (inc.length) { e.preventDefault(); state.selectedPathIndex = Math.max(0, Math.min(inc.length - 1, state.selectedPathIndex + dir)); renderAll(); }
        else if (jumpNearestNode(cur, e.key === "ArrowRight" ? "right" : "left")) e.preventDefault();
      }
    }
  });

  window.addEventListener("beforeunload", (e) => { if (state.dirty) { e.preventDefault(); e.returnValue = ""; } });
  window.addEventListener("storage", (e) => { if (e.key === "ascend_bestiary_v4") showToast("This dataset was just modified in another tab — reload there to pick up its changes, or keep working here (your next save overwrites the other tab).", "warn"); });
  if (navigator.serviceWorker && typeof navigator.serviceWorker.addEventListener === "function") {
    navigator.serviceWorker.addEventListener("message", (e) => { if (e.data && e.data.type === "ascend-updated") showToast("Studio updated in the background — reload to get the new version.", "info"); });
  }
  window.addEventListener("resize", () => { if (state.viewMode === "web") scheduleMinimap(); });
}
// =========================================================================
// EXTENSIONS: stat analytics, play tools, LLM training data, optimizations
// =========================================================================
function cloneDeep(x) { try { return structuredClone(x); } catch (e) { return JSON.parse(JSON.stringify(x)); } }
function djb2(s) { return window.ASCEND_RULES.djb2(s); }
function copyToClipboard(text, label) {
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(() => showToast(`Copied ${label}.`, "success")).catch(() => downloadText("clipboard.txt", text));
  else downloadText("clipboard.txt", text);
}

// --- Roster-wide stat math ---
function coreStatSum(c) { return COMBAT_STAT_KEYS.reduce((a, k) => a + (Number((c.base_stats || {})[k]) || 0), 0); }
function printableRadarGroupSvg(c, group, x, y, size) {
  const keys = group.keys, n = keys.length, cx = size / 2, cy = size / 2, R = size * 0.27;
  const totals = computeCombinedStats(c.base_stats || {}, c.species_skills, c.species), maxByKey = {};
  keys.forEach(k => { maxByKey[k] = Math.max(1, Number((c.base_stats || {})[k]) || 0, ...state.creatures.map(z => Number((z.base_stats || {})[k]) || 0)); });
  const pt = (i, value, k) => {
    const ang = (Math.PI * 2 * i / n) - Math.PI / 2, rr = Math.max(0.02, Math.min(1, (Number(value) || 0) / maxByKey[k])) * R;
    return [cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr];
  };
  const base = keys.map((k, i) => pt(i, c.base_stats[k], k).map(v => v.toFixed(1)).join(",")).join(" ");
  const total = keys.map((k, i) => pt(i, totals[k]?.total ?? c.base_stats[k], k).map(v => v.toFixed(1)).join(",")).join(" ");
  const rings = [0.25, 0.5, 0.75, 1].map(f => '<circle cx="' + cx + '" cy="' + cy + '" r="' + (R * f) + '" fill="none" stroke="#2d3852" stroke-width="0.7"/>').join("");
  const axes = keys.map((k, i) => { const ang = (Math.PI * 2 * i / n) - Math.PI / 2; return '<line x1="' + cx + '" y1="' + cy + '" x2="' + (cx + Math.cos(ang) * R) + '" y2="' + (cy + Math.sin(ang) * R) + '" stroke="#334155" stroke-width="0.7"/>'; }).join("");
  const labels = keys.map((k, i) => { const m = radarLabelMeta(i, n, cx, cy, R + 9), label = k === "MaxHealth" ? "HP" : k === "MaxStamina" ? "Sta" : k === "MaxMana" ? "MP" : k === "MaxBlood" ? "Blood" : k === "MaxSoul" ? "Soul" : k === "MaxAura" ? "Aura" : k; return '<text x="' + m.x + '" y="' + (m.y + 2) + '" text-anchor="' + m.anchor + '" font-size="6.5" fill="#94a3b8">' + label + '</text>'; }).join("");
  return '<g transform="translate(' + x + ' ' + y + ')"><text x="' + cx + '" y="8" text-anchor="middle" font-size="10" font-weight="bold" fill="#fbbf24" font-family="sans-serif">' + group.label + '</text><g transform="translate(0 10)">' + rings + axes + '<polygon points="' + base + '" fill="rgba(245,158,11,0.16)" stroke="#f59e0b" stroke-width="1.2"/><polygon points="' + total + '" fill="rgba(52,211,153,0.12)" stroke="#34d399" stroke-width="1.2"/>' + labels + '</g></g>';
}
function printableCardSvg(c) {
  const esc = escapeHtml;
  const W = 440, H = 780;
  const stats = Object.entries(c.base_stats || {}).filter(([k]) => COMBAT_STAT_KEYS.includes(k));
  const maxStat = Math.max(60, ...stats.map(([, v]) => Number(v) || 0));
  const statBars = stats.map(([k, v], i) => {
    const y = 268 + i * 20, w = Math.round(180 * ((Number(v) || 0) / maxStat));
    return `<text x="26" y="${y + 11}" font-size="11" fill="#94a3b8" font-family="sans-serif">${esc(k)}</text>` +
      `<rect x="62" y="${y}" width="180" height="12" rx="6" fill="#1a2233"/>` +
      `<rect x="62" y="${y}" width="${Math.max(2, w)}" height="12" rx="6" fill="#f59e0b"/>` +
      `<text x="250" y="${y + 11}" font-size="11" fill="#e2e8f0" font-family="sans-serif">${Number(v) || 0}</text>`;
  }).join("");
  const defs = Object.entries(c.defense_stats || {}).map(Number).filter(x => !isNaN(x));
  const defMean = defs.length ? Math.round(defs.reduce((a, b) => a + b, 0) / defs.length) : 0;
  const defRows = Object.entries(c.defense_stats || {}).sort((a, b) => (Number(b[1]) || 0) - (Number(a[1]) || 0)).slice(0, 4)
    .map(([k, v], i) => { const y = 268 + i * 20; return `<text x="266" y="${y + 11}" font-size="10" fill="#94a3b8" font-family="sans-serif">${esc(k)}</text><text x="404" y="${y + 11}" font-size="11" fill="#7dd3fc" font-family="sans-serif" text-anchor="end">${Number(v) || 0}</text>`; }).join("");
  const bio = String(c.flavor_bio || "");
  const appearanceLine = String(c.appearance || "").trim().slice(0, 76);
  const appearanceSvg = appearanceLine ? `<text x="26" y="114" font-size="9.5" fill="#cbd5e1" font-family="sans-serif">${esc(appearanceLine)}${String(c.appearance || "").trim().length > 76 ? "…" : ""}</text>` : "";
  const bioLines = [];
  { let line = ""; bio.split(/\s+/).forEach(w => { if ((line + " " + w).trim().length > 52) { bioLines.push(line.trim()); line = w; } else line = (line + " " + w); }); if (line.trim()) bioLines.push(line.trim()); }
  const bioSvg = bioLines.slice(0, 4).map((l, i) => `<text x="26" y="${700 + i * 15}" font-size="10.5" fill="#94a3b8" font-family="sans-serif">${esc(l)}${i === 3 && bioLines.length > 4 ? "…" : ""}</text>`).join("");
  const radarCards = RADAR_GROUPS.map((g, i) => printableRadarGroupSvg(c, g, 16 + i * 136, 520, 126)).join("");
  const portrait = (c.images && c.images[0])
    ? `<clipPath id="cardClip"><rect x="286" y="40" width="128" height="128" rx="12"/></clipPath><image x="286" y="40" width="128" height="128" href="${esc(c.images[0])}" preserveAspectRatio="xMidYMid slice" clip-path="url(#cardClip)"/><rect x="286" y="40" width="128" height="128" rx="12" fill="none" stroke="#2e3a54"/>`
    : `<rect x="286" y="40" width="128" height="128" rx="12" fill="#1a2233" stroke="#2e3a54"/><text x="350" y="108" text-anchor="middle" font-size="12" fill="#64748b" font-family="sans-serif">No portrait</text>`;
  const chips = [
    `Tier ${c.tier}`, c.rarity || "", `Danger ${dangerLabel(c.danger_rank)}`, `Power P${powerScore(c)}`, `${c.tool_use?.capability || "—"} tool use`
  ].filter(Boolean);
  const chipSvg = (() => { let x = 26; return chips.map(t => { const w = 12 + t.length * 6.2; const s = `<rect x="${x}" y="178" width="${Math.round(w)}" height="20" rx="10" fill="#182135" stroke="#2d3b59"/><text x="${x + Math.round(w) / 2}" y="192" text-anchor="middle" font-size="10.5" fill="#fbbf24" font-family="sans-serif">${esc(t)}</text>`; x += Math.round(w) + 6; return s; }).join(""); })();
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` +
    `<rect width="${W}" height="${H}" rx="18" fill="#0d111a" stroke="#2e3a54" stroke-width="2"/>` +
    `<text x="26" y="52" font-size="20" font-weight="bold" fill="#fbbf24" font-family="Georgia, serif">${esc(displayName(c))}</text>` +
    (isPrimeExample(c) ? `<text x="26" y="94" font-size="10" font-weight="bold" fill="#fbbf24" font-family="sans-serif">✦ PRIME EXAMPLE</text>` : "") + appearanceSvg +
    `<text x="26" y="72" font-size="11" fill="#94a3b8" font-family="sans-serif">${esc(c.habitat || "")} · ${esc(c.diet || "")} · ${esc(c.size_height || "")}</text>` +
    portrait + chipSvg +
    `<text x="26" y="228" font-size="11" fill="#64748b" font-family="sans-serif">COMBAT STATS</text>` +
    `<text x="266" y="228" font-size="11" fill="#64748b" font-family="sans-serif">TOP DEFENSES</text>` +
    statBars + defRows +
    `<text x="26" y="508" font-size="11" fill="#64748b" font-family="sans-serif">BODY · MIND · POOLS — INDEPENDENT RADAR SCALES</text>` +
    radarCards +
    `<text x="26" y="670" font-size="11" fill="#64748b" font-family="sans-serif">Defense mean ${defMean} · ${esc(c.combat_style || "")}</text>` +
    `<text x="26" y="688" font-size="11" fill="#64748b" font-family="sans-serif">SPECIES BIO</text>` +
    bioSvg +
    `<text x="26" y="${H - 18}" font-size="9" fill="#475569" font-family="sans-serif">ASCEND Bestiary — wild specimens rarely meet full evolution quotas; strong forms are raised.</text>` +
    `</svg>`;
}
function powerScore(c) {
  const pools = POOL_KEYS.reduce((a, k) => a + (Number((c.base_stats || {})[k]) || 0), 0) / 10;
  const defs = Object.values(c.defense_stats || {}).map(Number).filter(x => !isNaN(x));
  const defMean = defs.length ? defs.reduce((a, b) => a + b, 0) / defs.length : 0;
  return Math.round(POWER_COEFF.statSum * coreStatSum(c) + POWER_COEFF.pools * pools + POWER_COEFF.defMean * defMean);
}
function statPercentile(k, v) {
  const vals = state.creatures.map(c => Number((c.base_stats || {})[k]) || 0).filter(x => x > 0);
  if (!vals.length || v <= 0) return 0;
  return Math.round((vals.filter(x => x <= v).length / vals.length) * 100);
}
function tierZ(c) {
  const peers = state.creatures.filter(x => x.tier === c.tier && x.species !== c.species);
  if (peers.length < 2) return null;
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  const sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(x => (x - m) * (x - m)))) || 1; };
  const off = x => coreStatSum(x) / COMBAT_STAT_KEYS.length;
  const dv = x => { const d = Object.values(x.defense_stats || {}).map(Number).filter(y => !isNaN(y)); return d.length ? d.reduce((a, b) => a + b, 0) / d.length : 0; };
  const offP = peers.map(off), defP = peers.map(dv);
  return { off: +(((off(c) - mean(offP)) / sd(offP)).toFixed(2)), def: +(((dv(c) - mean(defP)) / sd(defP)).toFixed(2)) };
}
function quotaDifficulty(p) {
  const req = p.requirements || {};
  let s = 1;
  if (countPathConditions(p) >= 6) s += 1;
  if ((Number(req.level) || 0) >= 15) s += 1; else if ((Number(req.level) || 0) >= 8) s += 0.5;
  if (Object.keys(req.care_stats || {}).length >= 2) s += 0.5;
  if ((req.skills || []).length >= 2) s += 0.5;
  if (p.dojo_locked) s += 0.5;
  if (p.variant_flags?.is_secret) s += 1;
  return Math.max(1, Math.min(5, Math.round(s)));
}
function difficultyStars(n) { return `<span class="text-amber-300">${"&#9733;".repeat(n)}</span><span class="text-slate-600">${"&#9733;".repeat(5 - n)}</span>`; }
function offensiveRating(atk, foe) {
  const skills = (atk.species_skills || []).map(entry => {
    const skill = getSkill(entry.skill_id);
    if (!skill) return null;
    const baseLevel = Math.max(1, Number(entry.level) || 1);
    const effectiveLevel = getEffectiveSpeciesSkillLevel(atk.species, skill, baseLevel);
    return { skill, power: getAdjustedSkillPower(skill, atk.species, baseLevel) };
  }).filter(entry => entry && (entry.skill.base_power || 0) > 0);
  const raw = skills.length ? skills.reduce((sum, entry) => sum + entry.power, 0) / skills.length : (Number((atk.base_stats || {}).STR) || 5) * 3;
  const dtypes = [...new Set(skills.flatMap(entry => entry.skill.damage_types || []))];
  const dvals = Object.values(foe.defense_stats || {}).map(Number).filter(x => !isNaN(x));
  const defMean = dvals.length ? dvals.reduce((a, b) => a + b, 0) / dvals.length : 20;
  let mit = defMean;
  if (dtypes.length) {
    const rel = dtypes.map(t => Number((foe.defense_stats || {})[DAMAGE_TO_DEFENSE[t]]) || defMean);
    mit = rel.reduce((a, b) => a + b, 0) / rel.length;
  }
  const agiA = Number((atk.base_stats || {}).AGI) || 5, agiD = Number((foe.base_stats || {}).AGI) || 5;
  return raw * (200 / (200 + mit)) * (1 + (agiA - agiD) / 100);
}
function tierMeanCreature(tier) {
  const peers = state.creatures.filter(c => Number(c.tier) === Number(tier));
  if (!peers.length) return null;
  const meanOf = (get) => Math.round(peers.reduce((a, x) => a + (Number(get(x)) || 0), 0) / peers.length);
  const base = {}; ALL_STAT_KEYS.forEach(k => { base[k] = meanOf(x => (x.base_stats || {})[k]); });
  const dkeys = Object.keys(peers[0].defense_stats || {});
  const defense = {}; dkeys.forEach(k => { defense[k] = meanOf(x => (x.defense_stats || {})[k]); });
  return { species: `[Tier ${tier} mean]`, tier, base_stats: base, defense_stats: defense, species_skills: [], tags: [], rarity: "Common" };
}
function duelEstimate(a, b) {
  const pa = offensiveRating(a, b), pb = offensiveRating(b, a);
  const hpA = (Number((a.base_stats || {}).MaxHealth) || 60), hpB = (Number((b.base_stats || {}).MaxHealth) || 60);
  const tA = hpB / Math.max(1, pa), tB = hpA / Math.max(1, pb);
  return Math.round(100 / (1 + Math.exp(1.6 * (tA - tB) / Math.max(tA, tB) * 3)));
}
const DAMAGE_TO_DEFENSE = { "Physical - Regular": "Physical DEF", "Physical - Strike": "VS Strike", "Physical - Slash": "VS Slash", "Physical - Thrust": "VS Thrust", "Magic": "Magic DEF", "Fire": "Flame DEF", "Lightning": "Lightning DEF", "Holy": "Holy DEF", "Void": "Void DEF", "Water": "Water DEF", "Bleed": "Bleed Resist", "Poison": "Poison Resist", "Curse": "Curse Resist" };
const ARENA_ARCHETYPES = [
  { name: "Physical", mix: { "Physical - Regular": 1, "Physical - Strike": 1, "Physical - Slash": 1, "Physical - Thrust": 1 } },
  { name: "Elemental", mix: { Fire: 1, Lightning: 1, Water: 1 } },
  { name: "Arcane", mix: { Magic: 1, Holy: 1, Void: 1 } },
  { name: "Status", mix: { Bleed: 1, Poison: 1, Curse: 1 } }
];
function damageCoverageMatrix() {
  return DAMAGE_TYPES.map(dt => {
    const key = DAMAGE_TO_DEFENSE[dt] || "Physical DEF";
    const vals = state.creatures.map(c => Number((c.defense_stats || {})[key]) || 0);
    const sorted = [...vals].sort((a, b) => a - b);
    const avg = vals.reduce((a, b) => a + b, 0) / Math.max(1, vals.length);
    return { dt, key, avg: Math.round(avg), min: sorted[0] || 0, max: sorted[sorted.length - 1] || 0, p25: sorted[Math.floor(sorted.length * 0.25)] || 0, weak: vals.filter(v => v < avg * 0.6).length };
  });
}
function defenseProfile(c) {
  const d = c.defense_stats || {}, num = k => Number(d[k]) || 0;
  const vals = Object.values(d).map(Number).filter(x => !isNaN(x));
  const mean = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  if (mean === 0) return "Unknown";
  if (num("VS Slash") >= mean * 1.25 && num("Physical DEF") >= mean) return "Armored";
  if (num("Magic DEF") >= mean * 1.2) return "Warded";
  if (num("Poise") >= mean * 1.25 || (num("Bleed Resist") + num("Poison Resist") + num("Curse Resist")) / 3 >= mean * 1.25) return "Resilient";
  if (num("Physical DEF") < mean * 0.8 && num("Magic DEF") < mean * 0.85) return "Fragile";
  return "Balanced";
}
function skillValue(sk) {
  const b = sk.stat_buffs || {};
  const flat = Object.values(b.flat || {}).reduce((a, x) => a + (Number(x) || 0), 0);
  const pct = Object.values(b.percent || {}).reduce((a, x) => a + (Number(x) || 0), 0);
  return Math.round(flat + pct * 0.5);
}
function loreCoherence(c) {
  const checks = [];
  const add = (ok, label) => checks.push({ ok: !!ok, label });
  add((c.flavor_bio || "").trim(), "Species Bio present");
  add((c.habitat || "").trim(), "Habitat recorded");
  add((c.tags || []).length > 0, "Tagged");
  add((c.species_skills || []).every(e => getSkill(e.skill_id)), "All species skills exist");
  add(c.climate && Number(c.climate.temp_min_c) <= Number(c.climate.temp_max_c), "Climate range sane");
  const inc = getIncomingPaths(c.species);
  add(c.tier === 1 || inc.every(p => (p.evolution_lore || "").trim()), "Evolution lore on incoming paths");
  const score = checks.length ? checks.filter(x => x.ok).length / checks.length : 1;
  return { score, checks };
}
function statVector(c) { const v = COMBAT_STAT_KEYS.map(k => Number((c.base_stats || {})[k]) || 0); const m = Math.hypot(...v) || 1; return v.map(x => x / m); }
function statSimilarity(a, b) { const va = statVector(a), vb = statVector(b); return va.reduce((s, x, i) => s + x * vb[i], 0); }
function nearDuplicatePairs() {
  const out = [];
  for (let i = 0; i < state.creatures.length; i++) for (let j = i + 1; j < state.creatures.length; j++) {
    const a = state.creatures[i], b = state.creatures[j];
    if (a.tier === b.tier && statSimilarity(a, b) > 0.995) out.push([a.species, b.species]);
  }
  return out;
}

// --- History & trajectories (Stats #15, Training #15) ---
function recordHistory(label) {
  const c = getCreature(state.selectedSpecies); if (!c) return;
  state.history[c.species] = state.history[c.species] || [];
  state.history[c.species].push({ t: new Date().toISOString(), label, stats: cloneDeep(c.base_stats || {}) });
  if (state.history[c.species].length > 20) state.history[c.species].shift();
}
function openHistoryModal(sp) {
  const c = getCreature(sp); if (!c) return;
  const h = state.history[sp] || [];
  const rows = h.length < 2 ? `<div class="text-xs text-slate-400">Only one snapshot recorded — edit stats to build history.</div>` : h.slice(1).map((e, i) => {
    const prev = h[i].stats, diffs = Object.keys(e.stats).filter(k => (Number(prev[k]) || 0) !== (Number(e.stats[k]) || 0))
      .map(k => `<span class="px-1.5 py-0.5 rounded bg-[#182135] border border-[#2d3b59] text-[11px]">${escapeHtml(k)} ${Number(prev[k]) || 0}&rarr;${Number(e.stats[k]) || 0}</span>`).join(" ");
    return `<div class="bg-[#0d111a] border border-[#273046] rounded-lg p-2 text-xs"><div class="flex justify-between text-slate-400 text-[11px]"><span>${escapeHtml(e.label)}</span><span>${escapeHtml(e.t.slice(0, 16).replace("T", " "))}</span></div><div class="flex flex-wrap gap-1 mt-1">${diffs || "<span class='text-slate-500'>no stat change</span>"}</div></div>`;
  }).join("");
  openModal(`Stat History: ${escapeHtml(sp)}`, `<div class="space-y-2">${rows}</div>`);
}

// --- Optimizations ---
const lineageCache = new Map();
function computeLineageSetCached(sp) { if (!sp) return new Set(); if (!lineageCache.has(sp)) lineageCache.set(sp, computeLineageSet(sp)); return lineageCache.get(sp); }
let mmRaf = false;
function scheduleMinimap() { if (mmRaf) return; mmRaf = true; requestAnimationFrame(() => { mmRaf = false; updateMinimap(); }); }
function idbSaveImages(creatures) {
  try {
    if (!window.indexedDB) return;
    const map = {};
    (creatures || []).forEach(c => { if (c.images && c.images.length) map[c.species] = c.images; });
    const req = indexedDB.open("ascend_studio", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("kv");
    req.onsuccess = () => { try { req.result.transaction("kv", "readwrite").objectStore("kv").put(map, "images"); } catch (e) {} };
  } catch (e) {}
}
function idbLoadImages(cb) {
  try {
    if (!window.indexedDB) return cb(null);
    const req = indexedDB.open("ascend_studio", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("kv");
    req.onsuccess = () => {
      const g = req.result.transaction("kv", "readonly").objectStore("kv").get("images");
      g.onsuccess = () => cb(g.result || null);
      g.onerror = () => cb(null);
    };
    req.onerror = () => cb(null);
  } catch (e) { cb(null); }
}
function mergeImagesFromIdb() {
  idbLoadImages(map => {
    if (!map) return;
    let n = 0;
    const restoreImageSet = (creatures, prefix = "") => (creatures || []).forEach(c => {
      const imgs = (c.id && map[prefix + "id:" + c.id]) || map[prefix + "species:" + c.species] || (!prefix ? map[c.species] : null);
      if (!Array.isArray(imgs) || !imgs.length) return;
      const current = Array.isArray(c.images) ? c.images : [];
      const hasEmbeddedBackup = imgs.some(src => typeof src === "string" && src.startsWith("data:"));
      if (!current.length || (hasEmbeddedBackup && !current.some(src => typeof src === "string" && src.startsWith("data:")))) {
        const merged = imgs.slice();
        current.forEach(src => { if (!merged.includes(src)) merged.push(src); });
        c.images = merged;
        n++;
      }
    });
    restoreImageSet(state.creatures);
    const undoTop = state.undoStack?.[state.undoStack.length - 1];
    if (undoTop && Array.isArray(undoTop.creatures)) restoreImageSet(undoTop.creatures, "undo:");
    if (n) {
      const used = new Set();
      state.creatures.forEach(c => ensureCreatureImageAssets(c, used));
      if (undoTop && Array.isArray(undoTop.creatures)) undoTop.creatures.forEach(c => ensureCreatureImageAssets(c, used));
      try { saveStateLocal(); renderAll(); } catch (e) {}
    }
  });
}
function idbPruneImages() {
  try {
    if (!window.indexedDB) return;
    const live = new Set(state.creatures.map(c => c.species));
    const req = indexedDB.open("ascend_studio", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("kv");
    req.onsuccess = () => {
      try {
        const store = req.result.transaction("kv", "readwrite").objectStore("kv");
        const g = store.get("images");
        g.onsuccess = () => {
          const map = g.result;
          if (!map) return;
          const pruned = {};
          Object.keys(map).forEach(sp => { if (live.has(sp)) pruned[sp] = map[sp]; });
          if (Object.keys(pruned).length !== Object.keys(map).length) store.put(pruned, "images");
        };
      } catch (e) {}
    };
  } catch (e) {}
}
function idbQuotaFallback() {
  try {
    localStorage.setItem("ascend_bestiary_v4", JSON.stringify(window.ASCEND_RULES.stripForLocal({ creatures: (state.creatures || []).map(c => Object.assign({}, c, { images: [] })), evolutions: state.evolutions, skills: state.skills, equipment: state.equipment, nodePositions: state.nodePositions, selectedSpecies: state.selectedSpecies, ui: { viewMode: state.viewMode } })));
  } catch (e) {}
  const ind = loader.$("savedIndicator");
  if (ind) { ind.textContent = "Saved (IDB)"; ind.className = "text-[10px] text-sky-300"; }
}
function downscaleImage(dataUrl, cb) {
  try {
    const img = new Image();
    img.onload = () => {
      try {
        const max = 256, scale = Math.min(1, max / Math.max(img.width, img.height));
        const cv = document.createElement("canvas");
        cv.width = Math.max(1, Math.round(img.width * scale)); cv.height = Math.max(1, Math.round(img.height * scale));
        cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
        cb(cv.toDataURL("image/jpeg", 0.85));
      } catch (e) { cb(dataUrl); }
    };
    img.onerror = () => cb(dataUrl);
    img.src = dataUrl;
  } catch (e) { cb(dataUrl); }
}
function idbSave(payload, callback) {
  let settled = false;
  const done = (ok, error = null) => {
    if (settled) return;
    settled = true;
    if (typeof callback === "function") callback({ ok, error });
  };
  try {
    if (!window.indexedDB) { done(false, new Error("IndexedDB is unavailable in this browser or origin.")); return; }
    const req = indexedDB.open("ascend_studio", 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains("kv")) req.result.createObjectStore("kv");
    };
    req.onerror = () => done(false, req.error || new Error("Could not open the browser database."));
    req.onblocked = () => done(false, new Error("The browser database is blocked by another open tab."));
    req.onsuccess = () => {
      const db = req.result;
      let tx;
      try {
        tx = db.transaction("kv", "readwrite");
        tx.oncomplete = () => { try { db.close(); } catch (e) {} done(true); };
        tx.onerror = () => { const error = tx.error || new Error("The browser database rejected the save."); try { db.close(); } catch (e) {} done(false, error); };
        tx.onabort = () => { const error = tx.error || new Error("The browser database aborted the save."); try { db.close(); } catch (e) {} done(false, error); };
        const store = tx.objectStore("kv");
        store.put(payload, "autosave");
        const imageMap = {};
        const indexImages = (creatures, prefix = "") => (creatures || []).forEach(c => {
          if (!c || !Array.isArray(c.images) || !c.images.length) return;
          if (typeof c.id === "string" && c.id) imageMap[prefix + "id:" + c.id] = c.images;
          if (typeof c.species === "string" && c.species) imageMap[prefix + "species:" + c.species] = c.images;
          ensureCreatureImageAssets(c);
          c.images.forEach((source, index) => { const assetId = c.image_asset_ids?.[index]; if (assetId) imageMap["asset:" + prefix + assetId] = source; });
        });
        indexImages(payload.creatures);
        indexImages(payload.undoTop?.creatures, "undo:");
        store.put(imageMap, "images");
      } catch (error) {
        try { if (tx) tx.abort(); } catch (e) {}
        try { db.close(); } catch (e) {}
        done(false, error);
      }
    };
  } catch (error) { done(false, error); }
}
function idbKvPut(key, val, cb) {
  try {
    if (!window.indexedDB) { if (cb) cb(false); return; }
    const req = indexedDB.open("ascend_studio", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("kv");
    req.onsuccess = () => {
      try { req.result.transaction("kv", "readwrite").objectStore("kv").put(val, key); if (cb) cb(true); } catch (e) { if (cb) cb(false); }
    };
    req.onerror = () => { if (cb) cb(false); };
  } catch (e) { if (cb) cb(false); }
}
function idbKvGet(key, cb) {
  try {
    if (!window.indexedDB) { if (cb) cb(null); return; }
    const req = indexedDB.open("ascend_studio", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("kv");
    req.onsuccess = () => {
      try {
        const rq = req.result.transaction("kv", "readonly").objectStore("kv").get(key);
        rq.onsuccess = () => cb(rq.result ?? null);
        rq.onerror = () => cb(null);
      } catch (e) { cb(null); }
    };
    req.onerror = () => cb(null);
  } catch (e) { cb(null); }
}
function idbLoad(cb) {
  try {
    if (!window.indexedDB) return;
    const req = indexedDB.open("ascend_studio", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("kv");
    req.onsuccess = () => {
      const g = req.result.transaction("kv", "readonly").objectStore("kv").get("autosave");
      g.onsuccess = () => cb(g.result || null);
      g.onerror = () => cb(null);
    };
    req.onerror = () => {};
  } catch (e) {}
}

// --- Stat Analytics modal (Stats #5, #6, #10, #14 + Gameplay #7) ---
function histSvg(statKey, hiVal) {
  const vals = state.creatures.map(c => Number((c.base_stats || {})[statKey]) || 0).filter(x => x > 0);
  if (!vals.length) return "";
  const maxV = Math.max(...vals), bins = 14, counts = new Array(bins).fill(0);
  vals.forEach(v => counts[Math.min(bins - 1, Math.floor((v / (maxV + 1)) * bins))]++);
  const maxC = Math.max(...counts), W = 260, H = 70, bw = W / bins;
  const cur = Number((getCreature(state.selectedSpecies)?.base_stats || {})[statKey]) || 0;
  const curX = (cur / (maxV + 1)) * W;
  const bars = counts.map((n, i) => `<rect x="${(i * bw + 1).toFixed(1)}" y="${(H - (n / maxC) * (H - 10)).toFixed(1)}" width="${(bw - 2).toFixed(1)}" height="${((n / maxC) * (H - 10)).toFixed(1)}" fill="#38bdf8" opacity="0.7"/>`).join("");
  return `<svg width="${W}" height="${H}" class="bg-[#0b0d12] rounded border border-[#273046]">${bars}${cur > 0 ? `<line x1="${curX.toFixed(1)}" y1="0" x2="${curX.toFixed(1)}" y2="${H}" stroke="#f59e0b" stroke-width="2"/><text x="${Math.min(W - 30, curX + 3).toFixed(1)}" y="10" font-size="8" fill="#f59e0b">${escapeHtml(state.selectedSpecies || "")}</text>` : ""}</svg>`;
}
function openAnalyticsModal() {
  const matrix = damageCoverageMatrix();
  const profiles = {};
  state.creatures.forEach(c => { const p = defenseProfile(c); profiles[p] = (profiles[p] || 0) + 1; });
  const chains = state.skills.filter(s => s.milestone_evolution?.evolves_to);
  const dupes = nearDuplicatePairs();
  const statSel = `<select id="anaStat" class="px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-200 text-xs">${ALL_STAT_KEYS.map(k => `<option>${k}</option>`).join("")}</select>`;
  openModal("Stat Analytics (Roster-Wide)", `
    <div class="space-y-4 text-xs">
      <div><div class="font-semibold text-sky-200 uppercase mb-1.5">Damage-Type Coverage Matrix (roster defenses)</div>
        <div class="overflow-x-auto"><table class="w-full text-[11px]"><thead><tr class="text-slate-400 border-b border-[#273046]"><th class="text-left py-1">Damage Type</th><th>Defense Key</th><th>Avg</th><th>P25</th><th>Min</th><th>Max</th><th>Weak</th></tr></thead><tbody>
        ${matrix.map(r => `<tr class="border-b border-[#1a2233]"><td class="py-1 text-slate-200">${escapeHtml(r.dt)}</td><td class="text-center text-slate-400">${escapeHtml(r.key)}</td><td class="text-center text-amber-200">${r.avg}</td><td class="text-center text-slate-300">${r.p25}</td><td class="text-center ${r.min < r.avg * 0.5 ? "text-rose-300" : "text-slate-300"}">${r.min}</td><td class="text-center text-emerald-300">${r.max}</td><td class="text-center ${r.weak > 5 ? "text-rose-300" : "text-slate-400"}">${r.weak}</td></tr>`).join("")}
        </tbody></table></div><div class="text-slate-500 mt-1">Weak = species below 60% of the roster average for that defense — immunity/resist gaps.</div></div>
      <div><div class="font-semibold text-violet-200 uppercase mb-1.5">Defense Profile Clusters</div>
        <div class="flex flex-wrap gap-1.5">${Object.entries(profiles).sort((a, b) => b[1] - a[1]).map(([p, n]) => `<span class="px-2 py-0.5 rounded bg-[#182135] border border-[#2d3b59] text-slate-200">${p}: <b class="text-violet-200">${n}</b></span>`).join("")}</div></div>
      <div><div class="font-semibold text-amber-200 uppercase mb-1.5">Stat Distribution (marker = selected species)</div>
        <div class="flex items-center gap-2">${statSel}${histSvg("STR")}</div><div id="anaHistWrap" class="mt-1"></div></div>
      <div><div class="font-semibold text-emerald-200 uppercase mb-1.5">Skill Milestone Chains</div>
        ${chains.length ? `<div class="flex flex-wrap gap-1.5">${chains.map(s => `<button class="ana-chain px-2 py-0.5 rounded bg-[#182135] border border-[#2d3b59] text-emerald-200" data-skill="${escapeHtml(s.skill_id)}">${escapeHtml(s.name)} &rarr; ${escapeHtml(s.milestone_evolution.evolves_to)} (Lv ${s.milestone_evolution.at_level})</button>`).join("")}</div>` : `<div class="text-slate-500">No milestone chains defined.</div>`}</div>
      <div><div class="font-semibold text-rose-200 uppercase mb-1.5">Near-Duplicate Species (cosine &gt; 0.995, same tier)</div>
        ${dupes.length ? `<div class="text-slate-300">${dupes.map(([a, b]) => `${escapeHtml(a)} &harr; ${escapeHtml(b)}`).join(" · ")}</div>` : `<div class="text-slate-500">None — roster is diverse.</div>`}</div>
      ${(() => { const rep = window.ASCEND_RULES.balanceReport(state.creatures, state.evolutions, powerScore); return `
      <div><div class="flex items-center justify-between font-semibold text-emerald-200 uppercase mb-1.5"><span>Balance Report (stat distribution by tier + evolution flow)</span><button id="btnExportBalance" class="px-2 py-0.5 rounded bg-[#161c2c] border border-[#2f3b56] text-slate-300 normal-case hover:border-emerald-400/50" title="Download this report as Markdown">Export .md</button></div>
        <div class="overflow-x-auto"><table class="w-full text-[11px]"><thead><tr class="text-slate-400 border-b border-[#273046]"><th class="text-left py-1">Tier</th><th>Species</th><th>Avg Power</th><th>Min</th><th>Max</th><th>Spread</th></tr></thead><tbody>
        ${rep.tiers.map(t => `<tr class="border-b border-[#1a2233]"><td class="py-1 text-amber-200 font-semibold">T${t.tier}</td><td class="text-center text-slate-300">${t.count}</td><td class="text-center text-amber-200">P${t.avg}</td><td class="text-center text-slate-400">P${t.min}</td><td class="text-center text-emerald-300">P${t.max}</td><td class="text-center ${t.max - t.min > t.avg * 0.6 ? "text-rose-300" : "text-slate-400"}">+${t.max - t.min}</td></tr>`).join("")}
        </tbody></table></div>
        <div class="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div class="bg-[#0d111a] border border-[#273046] rounded-lg p-2"><div class="text-slate-400 mb-1">Most targeted (paths in)</div>${rep.mostTargeted.map(x => `<div class="flex justify-between text-[11px]"><span class="text-slate-200">${escapeHtml(x.species)}</span><span class="text-emerald-300">&larr; ${x.indeg}</span></div>`).join("") || `<div class="text-slate-500">No incoming paths.</div>`}</div>
          <div class="bg-[#0d111a] border border-[#273046] rounded-lg p-2"><div class="text-slate-400 mb-1">Flow gaps</div>
            <div class="text-[11px] text-amber-300">${rep.noIncoming.length ? `${rep.noIncoming.length} non-root species with no way in: ${escapeHtml(rep.noIncoming.join(", "))}` : "Every non-root species is reachable."}</div>
            <div class="text-[11px] text-slate-400 mt-1">${rep.leaves.length} dead-ends (no paths out): ${escapeHtml(rep.leaves.slice(0, 8).join(", "))}${rep.leaves.length > 8 ? "…" : ""}</div>
          </div>
        </div>
        <div class="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div class="bg-[#0d111a] border border-[#273046] rounded-lg p-2"><div class="text-slate-400 mb-1">Rarity shape ${rep.pyramidInverted ? '<span class="text-rose-300">(inverted pyramid — Common should outnumber Rare, Rare outnumber Mythic)</span>' : '<span class="text-emerald-300">(healthy)</span>'}</div>
            <div class="flex flex-wrap gap-1 text-[10px]">${rep.pyramid.map(p => `<span class="px-1.5 py-0.5 rounded bg-[#182135] border border-[#2d3b59] text-slate-200">${p.rarity}: <b>${p.count}</b> (${p.pct}%)</span>`).join("")}</div>
          </div>
          <div class="bg-[#0d111a] border border-[#273046] rounded-lg p-2"><div class="text-slate-400 mb-1">Per-tier rarity coverage</div>
            ${rep.rarityRows.map(r => `<div class="text-[11px] flex gap-2"><span class="text-amber-200 font-semibold w-10">T${r.tier}</span><span class="text-slate-400">C${r.Common} · R${r.Rare} · M${r.Mythic} · F${r.Fallen}</span>${r.noOnRamp ? '<span class="text-rose-300">no Common/Rare on-ramp</span>' : ""}${r.noCeiling ? '<span class="text-amber-300">no Mythic/Fallen ceiling</span>' : ""}</div>`).join("")}
          </div>
        </div></div>`; })()}
    </div>`);
  const upd = () => { loader.$("anaHistWrap").innerHTML = histSvg(loader.$("anaStat").value, 0); };
  loader.$("anaStat").addEventListener("change", upd);
  loader.$("modalBody").querySelectorAll(".ana-chain").forEach(b => b.addEventListener("click", () => { closeModal(); jumpToSkill(b.dataset.skill); }));
  const expBal = loader.$("btnExportBalance");
  if (expBal) expBal.addEventListener("click", () => {
    const rep = window.ASCEND_RULES.balanceReport(state.creatures, state.evolutions, powerScore);
    const lines = [
      "# Balance Report", "",
      "| Tier | Species | Avg Power | Min | Max | Spread |", "|---|---|---|---|---|---|",
      ...rep.tiers.map(t => `| T${t.tier} | ${t.count} | P${t.avg} | P${t.min} | P${t.max} | +${t.max - t.min} |`), "",
      "## Most targeted (paths in)", ...rep.mostTargeted.map(x => `- ${x.species} ← ${x.indeg}`), "",
      `## Flow gaps`, `- non-root species with no way in: ${rep.noIncoming.length ? rep.noIncoming.join(", ") : "none"}`, `- dead-ends (no paths out): ${rep.leaves.length}`, "",
      "## Rarity shape", ...rep.pyramid.map(p => `- ${p.rarity}: ${p.count} (${p.pct}%)`)
    ];
    downloadText("balance_report.md", lines.join("\n"));
    showToast("Balance report exported as Markdown.", "success");
  });
  upd();
}

// --- Gameplay tools modal: encounter generator, variant forge, team builder ---
const RANK_ORDER = ["F", "D", "C", "B", "A", "S", "SS", "SSS"];
function openPlayToolsModal() {
  const envs = state.trainingDefs.environments || ["any"];
  openModal("Play Tools", `
    <div class="space-y-4 text-xs">
      <div class="bg-[#0d111a] border border-[#273046] rounded-xl p-3 space-y-2">
        <div class="font-semibold text-emerald-200 uppercase">Encounter Generator</div>
        <div class="flex flex-wrap gap-2 items-end">
          <div><label class="block text-slate-400">Environment</label><select id="encEnv" class="px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-200">${envs.map(e => `<option>${escapeHtml(e)}</option>`).join("")}</select></div>
          <div><label class="block text-slate-400">Max Danger</label><select id="encRank" class="px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-200">${RANK_ORDER.map(r => `<option>${r}</option>`).join("")}</select></div>
          <button id="btnRollEnc" class="px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-semibold">Roll Encounter</button>
        </div>
        <div id="encResult" class="flex flex-wrap gap-2"></div>
      </div>
      <div class="bg-[#0d111a] border border-[#273046] rounded-xl p-3 space-y-2">
        <div class="font-semibold text-violet-200 uppercase">Variant Forge</div>
        <div class="flex flex-wrap gap-2 items-end">
          <div><label class="block text-slate-400">Base Species</label><select id="vfBase" class="px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-200">${state.creatures.map(c => `<option value="${escapeHtml(c.species)}">${primeExampleMark(c)}${escapeHtml(c.species)}</option>`).join("")}</select></div>
          <div><label class="block text-slate-400">Variant Name</label><input id="vfSuffix" type="text" placeholder="e.g. Ashen" class="px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-200 w-28" /></div>
          <div><label class="block text-slate-400">Stat Deviation %</label><input id="vfDev" type="number" value="15" class="w-16 px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-200" /></div>
          <button id="btnForgeVariant" class="px-3 py-1.5 rounded-lg bg-violet-500/20 border border-violet-400/40 text-violet-200 font-semibold">Forge Variant</button>
        </div>
      </div>
      <div class="bg-[#0d111a] border border-[#273046] rounded-xl p-3 space-y-2">
        <div class="font-semibold text-amber-200 uppercase">Team Builder (Next Order duo)</div>
        <div class="flex flex-wrap gap-2 items-end">
          <select id="tbA" class="px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-200">${state.creatures.map(c => `<option value="${escapeHtml(c.species)}">${primeExampleMark(c)}${escapeHtml(c.species)}</option>`).join("")}</select>
          <select id="tbB" class="px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-200">${state.creatures.map((c, i) => `<option value="${escapeHtml(c.species)}" ${i === 1 ? "selected" : ""}>${primeExampleMark(c)}${escapeHtml(c.species)}</option>`).join("")}</select>
          <button id="btnTeamCheck" class="px-3 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 font-semibold">Analyze Duo</button>
        </div>
        <div id="tbResult"></div>
      </div>
    </div>`);
  loader.$("btnRollEnc").addEventListener("click", () => {
    const env = loader.$("encEnv").value.toLowerCase(), maxRank = loader.$("encRank").value;
    const pool = state.creatures.filter(c => !shouldHideSecret(c) && RANK_ORDER.indexOf(window.ASCEND_RULES.normalizeDangerRank(c.danger_rank).rank) <= RANK_ORDER.indexOf(maxRank))
      .filter(c => env === "any" || (c.habitat || "").toLowerCase().includes(env.split("_")[0]) || ((c.climate?.zone || "").toLowerCase().includes(env.split("_")[0])));
    const weights = { Common: 5, Rare: 3, Mythic: 2, Fallen: 2 };
    const bag = [];
    (pool.length ? pool : state.creatures).forEach(c => { for (let i = 0; i < (weights[c.rarity] || 2); i++) bag.push(c); });
    const picks = [];
    for (let i = 0; i < Math.min(3, bag.length); i++) picks.push(bag[Math.floor(Math.random() * bag.length)]);
    loader.$("encResult").innerHTML = picks.map(c => `<div class="bg-[#121725] border border-[#252f47] rounded-lg p-2 flex items-center gap-2">${renderPortraitHtml(c, "w-9 h-9")}<div><b class="text-slate-100">${escapeHtml(c.species)}</b><div class="text-slate-400 text-[11px]">${escapeHtml(c.climate?.zone || "")} · ${c.climate ? `${c.climate.temp_min_c}..${c.climate.temp_max_c}&deg;C` : ""}</div></div></div>`).join("");
  });
  loader.$("btnForgeVariant").addEventListener("click", () => {
    const base = getCreature(loader.$("vfBase").value), suffix = loader.$("vfSuffix").value.trim() || "Variant";
    const dev = Math.abs(Number(loader.$("vfDev").value) || 15) / 100;
    let name = `${base.species} ${suffix}`, n = 2;
    while (getCreature(name)) name = `${base.species} ${suffix} ${n++}`;
    pushUndoSnapshot("Forge Variant");
    const v = cloneDeep(base);
    v.species = name; v.names = { en: name, jp: "" }; v.images = []; v.discovery_status = "discovered"; v.rarity = base.rarity === "Fallen" ? "Fallen" : "Rare";
    v.tags = [...new Set([...(base.tags || []), "Variant"])];
    v.origin = { source: "variant-forge", base: base.species, at: new Date().toISOString() };
    Object.keys(v.base_stats || {}).forEach(k => { const x = Number(v.base_stats[k]) || 0; v.base_stats[k] = Math.max(1, Math.round(x * (1 + (Math.random() * 2 - 1) * dev))); });
    Object.keys(v.defense_stats || {}).forEach(k => { const x = Number(v.defense_stats[k]) || 0; v.defense_stats[k] = Math.max(0, Math.round(x * (1 + (Math.random() * 2 - 1) * dev))); });
    v.flavor_bio = `A variant of ${base.species}: ${base.flavor_bio || ""}`; v.prime_example = false; v.appearance = "";
    state.creatures.push(v);
    saveStateLocal(); closeModal(); renderAll(); selectSpecies(name);
    showToast(`Forged variant "${name}".`, "success");
  });
  const analyzeTeam = () => {
    const a = getCreature(loader.$("tbA").value), b = getCreature(loader.$("tbB").value);
    if (!a || !b) return;
    const skills = (a && b) ? [...(a.species_skills || []), ...(b.species_skills || [])].map(e => getSkill(e.skill_id)).filter(Boolean) : [];
    const covered = new Set(skills.flatMap(s => s.damage_types || []));
    const matrix = damageCoverageMatrix();
    const gaps = matrix.filter(r => !covered.has(r.dt) && r.p25 > 0);
    const cli = Math.max(Number(a.climate?.temp_min_c) || -30, Number(b.climate?.temp_min_c) || -30);
    const chi = Math.min(Number(a.climate?.temp_max_c) || 95, Number(b.climate?.temp_max_c) || 95);
    loader.$("tbResult").innerHTML = `<div class="bg-[#121725] border border-[#252f47] rounded-lg p-2 space-y-1">
      <div><span class="text-slate-400">Damage types covered:</span> ${covered.size ? [...covered].map(t => `<span class="px-1.5 py-0.5 rounded bg-[#182135] border border-[#2d3b59] text-emerald-200 text-[11px]">${escapeHtml(t)}</span>`).join(" ") : "<span class='text-rose-300'>none (no offensive skills)</span>"}</div>
      <div><span class="text-slate-400">Shared blind spots:</span> ${gaps.length ? gaps.map(r => `<span class="px-1.5 py-0.5 rounded bg-rose-500/10 border border-rose-500/40 text-rose-200 text-[11px]">${escapeHtml(r.dt)}</span>`).join(" ") : "<span class='text-emerald-300'>none</span>"}</div>
      <div><span class="text-slate-400">Shared livable range:</span> ${cli <= chi ? `<b class="text-sky-200">${cli}..${chi}&deg;C</b>` : `<b class="text-rose-300">incompatible climates</b>`}</div>
      <div><span class="text-slate-400">Combined power:</span> <b class="text-amber-200">${powerScore(a) + powerScore(b)}</b></div>
    </div>`;
  };
  loader.$("btnTeamCheck").addEventListener("click", analyzeTeam);
  analyzeTeam();
}

// --- Gameplay: future tree, quest export, training plan, wiki ---
function descendantTree(sp, depth = 0, seen = new Set()) {
  if (depth > 4 || seen.has(sp)) return [];
  seen.add(sp);
  return getOutgoingPaths(sp).map(p => ({ path: p, children: descendantTree(p.target_species, depth + 1, seen) }));
}
function openFutureTreeModal(sp) {
  const tree = descendantTree(sp);
  const render = (nodes, indent) => nodes.map(({ path, children }) => `
    <div style="margin-left:${indent * 16}px" class="flex items-center gap-2 py-0.5">
      <span class="text-slate-500">&rdquor;</span>
      <button class="ft-jump px-2 py-0.5 rounded bg-[#182135] border border-[#2d3b59] text-slate-200 hover:text-amber-200" data-species="${escapeHtml(path.target_species)}">${escapeHtml(path.target_species)}</button>
      ${difficultyStars(quotaDifficulty(path))}
      <span class="text-slate-500 text-[11px]">prio ${path.priority}${path.variant_flags?.is_bad_evolution ? " · Fallen" : ""}</span>
    </div>${render(children, indent + 1)}`).join("");
  openModal(`Future Tree: ${escapeHtml(sp)}`, `<div class="text-xs space-y-0.5">${tree.length ? render(tree, 0) : emptyStateHtml("No outgoing evolution paths.", "This species is a leaf in the web.")}</div><div class="text-slate-500 text-[11px] mt-2">Stars = quota difficulty (1-5). Click to jump.</div>`);
  loader.$("modalBody").querySelectorAll(".ft-jump").forEach(b => b.addEventListener("click", () => { closeModal(); selectSpecies(b.dataset.species); }));
}
function lineageChain(sp) {
  const chain = [], seen = new Set();
  let cur = sp, guard = 0;
  while (cur && !seen.has(cur) && guard++ < 20) { seen.add(cur); chain.unshift(cur); const inc = getIncomingPaths(cur); cur = inc.length ? inc[0].source_species : null; }
  return chain;
}
function exportQuestLine(sp) {
  const chain = lineageChain(sp);
  const lines = [`TAMER QUEST LINE: ${chain[chain.length - 1]}`, `Lineage: ${chain.join(" -> ")}`, ""];
  for (let i = 1; i < chain.length; i++) {
    const p = getIncomingPaths(chain[i]).find(x => x.source_species === chain[i - 1]);
    if (!p) continue;
    const req = p.requirements || {};
    lines.push(`--- Stage ${i}: Raise ${chain[i - 1]} into ${chain[i]} (difficulty ${quotaDifficulty(p)}/5) ---`);
    lines.push(`Reach level ${req.level ?? 1}, age ${req.age_days ?? 0}+ days.`);
    Object.entries(req.combat_stats || {}).forEach(([k, v]) => lines.push(`Train ${k} to ${v}.`));
    Object.entries(req.care_stats || {}).forEach(([k, v]) => lines.push(`Keep ${k} at ${v}.`));
    if (req.battles) lines.push(`Fight ${req.battles.battles_total ?? 0} battles, win ${req.battles.battles_won ?? 0} (WR >= ${Math.round((req.battles.win_rate ?? 0) * 100)}%).`);
    if ((req.skills || []).length) lines.push(`Master skills: ${(req.skills || []).join(", ")}.`);
    if ((req.special_conditions || []).length) lines.push(`Feats: ${(req.special_conditions || []).join(", ")}.`);
    lines.push(`Lore: ${p.evolution_lore || ""}`, "");
  }
  downloadText(`quest_line_${sp.replace(/\s+/g, "_")}.txt`, lines.join("\n"));
  showToast("Quest line downloaded.", "success");
}
function openTrainingPlanModal(sp) {
  const inc = getIncomingPaths(sp), idx = Math.min(state.selectedPathIndex, Math.max(0, inc.length - 1)), p = inc[idx];
  if (!p) { showToast("No incoming path to plan for.", "warn"); return; }
  const req = p.requirements || {};
  const plan = [`TRAINING PLAN: ${p.source_species} -> ${p.target_species}`, `Difficulty ${quotaDifficulty(p)}/5 · meet ${p.required_quota} of ${countPathConditions(p)} conditions`, "",
    `1. Level: grind to ${req.level ?? 1}+ (currently the level gate).`,
    `2. Combat stats: ${Object.entries(req.combat_stats || {}).map(([k, v]) => `${k} ${v}`).join("; ") || "none required"}.`,
    `3. Defense reqs: ${Object.entries(req.defense_stats || {}).map(([k, v]) => `${k} ${v}`).join("; ") || "none (armor buffs do NOT count)"}.`,
    `4. Care: ${Object.entries(req.care_stats || {}).map(([k, v]) => `${k} ${v}`).join("; ") || "no care constraints"}.`,
    `5. Battles: ${req.battles ? `${req.battles.battles_won ?? 0}W/${req.battles.battles_total ?? 0}T (WR >= ${Math.round((req.battles.win_rate ?? 0) * 100)}%)` : "none required"}.`,
    `6. Skills to train: ${(req.skills || []).join(", ") || "none"}.`,
    `7. Feats: ${(req.special_conditions || []).join(", ") || "none"}.`,
    `8. Environment/time: ${req.environment || "any"} · ${req.time_of_day || "any"}${req.item_trigger ? ` · hold ${req.item_trigger.item || req.item_trigger}` : ""}.`,
    "", `Tip: prioritize the conditions the Simulator marks unmet — only ${p.required_quota} are needed.`].join("\n");
  openModal(`Training Plan: ${escapeHtml(p.source_species)} &rarr; ${escapeHtml(p.target_species)}`, `<pre class="bg-[#0b0d12] border border-[#273046] rounded-xl p-3 text-[11px] text-slate-200 whitespace-pre-wrap font-mono">${escapeHtml(plan)}</pre><div class="flex justify-end gap-2"><button id="btnCopyPlan" class="px-3 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-semibold">Copy Plan</button><button id="btnDlPlan" class="px-3 py-1.5 rounded-lg bg-[#161c2c] border border-[#2e3a54] text-slate-200 text-xs">Download</button></div>`);
  loader.$("btnCopyPlan").addEventListener("click", () => copyToClipboard(plan, "training plan"));
  loader.$("btnDlPlan").addEventListener("click", () => downloadText(`training_plan_${p.node_id}.txt`, plan));
}
function wikiPageHtml(c, fullDoc = false) {
  const inc = getIncomingPaths(c.species), out = getOutgoingPaths(c.species);
  const statsRows = Object.entries(c.base_stats || {}).map(([k, v]) => `<tr><td class="pr-3 text-slate-400">${escapeHtml(k)}</td><td class="font-bold text-amber-200">${v}</td><td class="text-slate-500 text-[10px]">${statPercentile(k, Number(v))}th pct</td></tr>`).join("");
  const defRows = Object.entries(c.defense_stats || {}).map(([k, v]) => `<tr><td class="pr-3 text-slate-400">${escapeHtml(k)}</td><td class="font-bold text-sky-200">${v}</td></tr>`).join("");
  return `<div class="bg-[#0d111a] border border-[#273046] rounded-xl p-4 space-y-2 text-xs">
    <div class="flex items-center gap-3">${renderPortraitHtml(c, "w-14 h-14")}<div><div class="font-display text-lg font-bold text-amber-100">${escapeHtml(c.species)}</div><div class="text-slate-400">Tier ${c.tier} · ${escapeHtml(c.rarity)} · Danger ${escapeHtml(dangerLabel(c.danger_rank))} · Power ${powerScore(c)} · ${escapeHtml(defenseProfile(c))}</div></div></div>
    <div class="text-slate-300 italic">${escapeHtml(c.flavor_bio || "")}</div>
    <div class="grid grid-cols-2 gap-2 text-[11px]">
      <div><span class="text-slate-400">Habitat:</span> ${escapeHtml(c.habitat || "-")}</div>
      <div><span class="text-slate-400">Climate:</span> ${c.climate ? `${escapeHtml(c.climate.zone)} (${c.climate.temp_min_c}..${c.climate.temp_max_c}&deg;C)` : "-"}</div>
      <div><span class="text-slate-400">Diet:</span> ${escapeHtml(c.diet || "-")}</div>
      <div><span class="text-slate-400">Behavior:</span> ${escapeHtml(c.behavior || "-")}</div>
      <div><span class="text-slate-400">Combat style:</span> ${escapeHtml(c.combat_style || "-")}</div>
      <div><span class="text-slate-400">Size:</span> ${escapeHtml(c.size_height || "-")}</div>
    </div>
    <div class="grid grid-cols-2 gap-3"><div><div class="text-amber-300 font-semibold mb-1">Base Stats</div><table>${statsRows}</table></div><div><div class="text-sky-300 font-semibold mb-1">Defenses &amp; Resistances</div><table>${defRows}</table></div></div>
    <div><span class="text-slate-400">Species skills:</span> ${(c.species_skills || []).map(e => { const s = getSkill(e.skill_id); return s ? `<span class="px-1.5 py-0.5 rounded bg-[#182135] border border-[#2d3b59] text-emerald-200 text-[11px] mr-1">${escapeHtml(s.name)} Lv${e.level}</span>` : ""; }).join("") || "<span class='text-slate-500'>none</span>"}</div>
    ${inc.length ? `<div><span class="text-slate-400">Evolves from:</span> ${inc.map(p => `<span class="text-amber-200">${escapeHtml(p.source_species)}</span>`).join(", ")}</div>` : ""}
    ${out.length ? `<div><span class="text-slate-400">Evolves into:</span> ${out.map(p => `<span class="text-amber-200">${escapeHtml(p.target_species)}</span>`).join(", ")}</div>` : ""}
    ${inc.length ? `<div class="border-l-2 border-amber-400/40 pl-2 text-slate-300 italic">${linkifySpecies(inc[Math.min(state.selectedPathIndex, inc.length - 1)].evolution_lore || "")}</div>` : ""}
  </div>${fullDoc ? "" : `<div class="flex justify-end"><button id="btnWikiDl" class="px-3 py-1.5 rounded-lg bg-sky-500/20 border border-sky-400/40 text-sky-200 text-xs font-semibold">Download Full Wiki (all species)</button></div>`}`;
}
function openWikiModal(sp) {
  const c = getCreature(sp) || getCreature(state.selectedSpecies);
  openModal(`Lore Wiki: ${escapeHtml(c.species)}`, wikiPageHtml(c));
  const dl = loader.$("btnWikiDl");
  if (dl) dl.addEventListener("click", () => {
    const doc = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>ASCEND Bestiary Wiki</title><style>body{background:#0b0d12;color:#e2e8f0;font-family:Georgia,serif;max-width:900px;margin:2rem auto;padding:0 1rem}div.page{border:1px solid #273046;border-radius:12px;padding:16px;margin-bottom:16px}</style></head><body><h1>ASCEND Bestiary Wiki</h1>${state.creatures.map(cc => `<div class="page">${wikiPageHtml(cc, true)}</div>`).join("")}</body></html>`;
    downloadText("ascend_wiki.html", doc);
    showToast("Full wiki downloaded.", "success");
  });
}

// --- Stat Analytics header modal end ---

// --- Simulator: difficulty stars, bottleneck, lifecycle projection, random challenge ---
function condWeight(c) {
  const l = c.label || "";
  if (/^Level/.test(l)) return 40 + (Number(l.match(/\d+/)?.[0]) || 0);
  if (/Feat:/.test(l)) return 30;
  if (/Skill:/.test(l)) { const name = l.replace("Skill: ", ""); const m = findSkillByNameOrId(name); if (m && (m.learning_rank === "Rare" || m.learning_rank === "Mythic")) return 28; return 20; }
  if (/care_mistakes/i.test(l)) return 22;
  if (/WR/.test(l) || /Battles/.test(l)) return 15;
  if (/^Age/.test(l)) return 8;
  if (/Env|Time|Item/.test(l)) return 25;
  return 10;
}
function bottleneckOf(r) {
  const unmet = r.conds.filter(c => !c.met);
  const pool = unmet.length ? unmet : r.conds;
  if (!pool.length) return null;
  return [...pool].sort((a, b) => condWeight(b) - condWeight(a))[0];
}

// --- LLM Training Data Studio ---
const INSTRUCTION_STYLES = [
  (kind, hint) => `Design a new ASCEND ${kind}${hint} for this game's bestiary. Follow every world rule exactly (Wild vs. Raised, Tier 0 banned, skills-vs-armor, active/passive skill shape, separate bios). Output ONLY one valid JSON object.`,
  (kind, hint) => `As a game designer, create a balanced ${kind}${hint} that matches the roster's power curve and tone. Respond with a single JSON object only.`,
  (kind, hint) => `Generate a ${kind}${hint} fitting the ASCEND dark-fantasy world. Match existing schema keys exactly. JSON only, no commentary.`,
];
function promptHash() { return djb2(promptRulesBlock("") + EXPAND_PROMPTS_MD).toString(16); }
function evalSplit(c) { return window.ASCEND_RULES.evalSplit(c); }
function entryOrigin(c) { return c.origin?.source || "human"; }
function inferSchema(samples) { return window.ASCEND_RULES.inferSchema(samples); }
function stripInternal(c) { const x = cloneDeep(c); delete x._critique; return x; }
function estTokens(s) { return Math.ceil(String(s || "").length / 4); }
function originWeight(c) { return entryOrigin(c) === "human" ? 1 : (entryOrigin(c) === "generated" ? 0.5 : 0.75); }
function sftRecords(kind, opts = {}) {
  const hash = promptHash();
  const rules = promptRulesBlock("data/creatures.json") + (opts.strict ? `\n\n${outputContract()}` : "");
  const fmt = opts.format || "messages";
  const wrap = (instruction, output, entry, kindLabel, si) => {
    const meta = { kind: kindLabel, style: si, power_score: powerScore(entry), lore_coherence: +loreCoherence(entry).score.toFixed(2), origin: entryOrigin(entry), weight: originWeight(entry), prompt_hash: hash, split: evalSplit(entry) ? "eval" : "train" };
    if (fmt === "anthropic") return { system: rules, messages: [{ role: "user", content: instruction }, { role: "assistant", content: output }], meta };
    if (fmt === "bedrock") return { prompt: `Instruction: ${rules}\n\n${instruction}\n\nResponse:`, completion: output, meta };
    return { messages: [{ role: "system", content: rules }, { role: "user", content: instruction }, { role: "assistant", content: output }], meta };
  };
  const mk = (entry, kindLabel, hint) => INSTRUCTION_STYLES.map((style, si) => wrap(style(kindLabel, hint), JSON.stringify(stripInternal(entry), null, 2), entry, kindLabel, si));
  let recs = [];
  if (kind === "creatures") recs = state.creatures.flatMap(c => mk(c, "creature", ` (Tier ${c.tier}, tags: ${(c.tags || []).slice(0, 3).join("/")})`));
  else if (kind === "skills") recs = state.skills.flatMap(s => mk(s, "skill", ` (${s.activation})`));
  else if (kind === "evolutions") recs = state.evolutions.flatMap(p => mk(p, "evolution path", ` (${p.source_species} -> ${p.target_species})`));
  else if (kind === "equipment") recs = state.equipment.flatMap(e => mk(e, "equipment piece", ` (${e.slot})`));
  else if (kind === "attributes") recs = state.creatures.map(c => wrap(`Design a ${c.rarity} Tier ${c.tier} creature from ${(c.region_ids || []).join("/") || "any region"} with these species skills: ${(c.species_skills || []).map(s => (getSkill(s.skill_id) || {}).name || s.skill_id).join(", ")}. Output the full creature JSON.`, JSON.stringify(stripInternal(c), null, 2), c, "creature-attribute-conditioned", 0));
  if (opts.goldenOnly) recs = recs.filter(r => state.goldenSet.includes(getGoldenKey(r)));
  if (opts.curriculum && kind === "creatures") {
    const tierOf = r => { const c = state.creatures.find(x => x.species === getGoldenKey(r)); return c ? Number(c.tier) || 1 : 99; };
    recs = recs.slice().sort((a, b) => tierOf(a) - tierOf(b));
  }
  return recs;
}
function getGoldenKey(r) {
  const out = r.completion || (r.messages || []).slice(-1)[0]?.content || "";
  try { return JSON.parse(out).species || ""; } catch (e) { return ""; }
}
function dpoPairs() {
  const hash = promptHash();
  return state.creatures.map(c => {
    const rejected = cloneDeep(c);
    COMBAT_STAT_KEYS.forEach(k => { if (rejected.base_stats?.[k] != null) rejected.base_stats[k] = Math.max(1, Math.round((Number(rejected.base_stats[k]) || 5) * 0.35)); });
    rejected.defense_stats = {};
    rejected.species = c.species + " (weak draft)";
    const override = (state.dpoRejectedEdits || {})[c.species];
    const rejectedOut = override || JSON.stringify(rejected, null, 2);
    return { prompt: INSTRUCTION_STYLES[0]("creature", ` (Tier ${c.tier})`), chosen: stripInternal(c), rejected: override ? JSON.parse(override) : rejected, meta: { violations: ["defense_stats removed (world-rule violation)", "core stats scaled to 35% (power-curve violation)"], prompt_hash: hash, split: evalSplit(c) ? "eval" : "train", edited: !!override } };
  });
}
function negativeExamples() {
  const issues = validateAll();
  const bySpecies = {};
  issues.forEach(i => { const m = i.msg.match(/^([^:]+):/); const key = m ? m[1] : i.area; bySpecies[key] = bySpecies[key] || []; bySpecies[key].push(i.msg); });
  const recs = [];
  Object.entries(bySpecies).forEach(([name, msgs]) => {
    const c = state.creatures.find(x => x.species === name);
    if (c) recs.push({ entry: stripInternal(c), issues: msgs, label: "reject" });
    else recs.push({ subject: name, issues: msgs, label: "reject" });
  });
  state.creatures.filter(c => c.rarity === "Fallen").forEach(c => recs.push({ entry: stripInternal(c), issues: ["Fallen form — valid as negative/neglect exemplar"], label: "reject-exemplar" }));
  return recs;
}
function critiquePrompt(c) {
  return `${promptRulesBlock("data/creatures.json")}Critique the creature entry below against every world rule above, then output a revised version. Structure your answer as:\nVIOLATIONS: (numbered list, or 'none')\nBALANCE NOTES: (power-score vs tier peers)\nREVISED JSON:\n{...}\n\nENTRY (${c.species}):\n${JSON.stringify(stripInternal(c), null, 2)}`;
}
function openTrainingDataModal() {
  const hash = promptHash();
  const origins = {};
  state.creatures.forEach(c => { const o = entryOrigin(c); origins[o] = (origins[o] || 0) + 1; });
  const evalN = state.creatures.filter(evalSplit).length;
  openModal("LLM Training Data Studio — Step-by-Step Guide", `
    <div class="space-y-3 text-xs">
      <div class="bg-[#0d111a] border border-[#273046] rounded-xl p-3">
        <div class="font-semibold text-slate-100 text-sm mb-1">How to fine-tune a model on your bestiary</div>
        <div class="text-slate-400 leading-relaxed">This page turns your world data into a fine-tuning dataset and walks you through the whole pipeline: export records &rarr; hold out eval data &rarr; run supervised fine-tuning &rarr; add preference data &rarr; verify with a judge model. Do the steps in order. Nothing leaves your machine — every button downloads or copies a file you feed to your own training run.</div>
      </div>

      <div class="bg-[#0d111a] border border-[#273046] rounded-xl p-3 space-y-2">
        <div class="font-semibold text-sky-200 uppercase">Step 1 — Know your provenance</div>
        <div class="flex flex-wrap gap-1.5">
          <span class="px-2 py-0.5 rounded bg-[#182135] border border-[#2d3b59] text-slate-200">prompt_hash: <b class="text-sky-200">${hash}</b></span>
          <span class="px-2 py-0.5 rounded bg-[#182135] border border-[#2d3b59] text-slate-200">schema: 3 bundle</span>
          ${Object.entries(origins).map(([o, n]) => `<span class="px-2 py-0.5 rounded bg-[#182135] border border-[#2d3b59] text-slate-200">origin ${escapeHtml(o)}: <b class="text-violet-200">${n}</b></span>`).join("")}
          <span class="px-2 py-0.5 rounded bg-[#182135] border border-[#2d3b59] text-slate-200">held-out eval: <b class="text-amber-200">${evalN}</b> species (djb2 % 10 == 0)</span>
        </div>
        <div class="text-slate-400 leading-relaxed"><b class="text-slate-200">What this means:</b> <b>prompt_hash</b> fingerprints the exact rule block + prompt pack baked into every record. If you ever change the world rules, the hash changes — old and new datasets are then visibly different versions, and you should not mix them in one training run. <b>origin</b> counts how many species were authored by hand vs. generated or imported, so a fine-tune can be weighted toward human data. Every export embeds power_score, lore_coherence, origin and this hash so any trained model can be traced back to the exact data that made it.</div>
      </div>

      <div class="bg-[#0d111a] border border-[#273046] rounded-xl p-3 space-y-2">
        <div class="font-semibold text-emerald-200 uppercase">Step 2 — Export supervised fine-tuning (SFT) data</div>
        <div class="text-slate-400 leading-relaxed"><b class="text-slate-200">What to do:</b> download one JSONL per dataset. Each line is a chat-format record: a system prompt (the locked world rules), a user instruction ("Design a Tier 3 forest predator..."), and an assistant reply that is the actual JSON from your data — i.e. examples of <i>correct</i> output. <b class="text-slate-200">Why:</b> SFT teaches the model the format, tier math, and rule constraints by imitation; it is always the first stage. <b class="text-slate-200">Settings that work:</b> 2&ndash;3 epochs, learning rate 1e-5&ndash;2e-5 (full fine-tune) or 1e-4 (LoRA), and stop when eval loss flattens — your dataset is small (63 species), so more epochs just memorizes. Pick the export format your trainer expects (OpenAI messages / Anthropic / Bedrock); <b>curriculum order</b> sorts creatures tier-ascending (helps some trainers learn simple forms first); <b>augmented.jsonl</b> adds attribute-conditioned prompts (tier + region + skills) mapped to real entries so the model learns to hit specs, not just mimic whole-file prompts; the <b>golden set</b> is your hand-picked best records, exported alone for a clean final epoch at low learning rate.</div>
        <div class="flex flex-wrap gap-1.5">
          <button id="tdSftC" class="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-semibold">SFT: creatures.jsonl</button>
          <button id="tdSftE" class="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-semibold">SFT: evolutions.jsonl</button>
          <button id="tdSftS" class="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-semibold">SFT: skills.jsonl</button>
          <button id="tdSftQ" class="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-semibold">SFT: equipment.jsonl</button>
          <button id="tdSftA" class="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-semibold" title="Synthetic augmentation: attribute-conditioned prompts (tier/region/skills) mapped to real entries">SFT: augmented.jsonl</button>
        </div>
        <div class="flex flex-wrap gap-3 text-slate-300">
          <label class="flex items-center gap-1.5"><input type="checkbox" id="tdDiversity" class="accent-emerald-400" checked/> Instruction-diversity (&times;3 phrasings)</label>
          <label class="flex items-center gap-1.5"><input type="checkbox" id="tdCurriculum" class="accent-emerald-400" title="Sort creature records tier-ascending"/> Curriculum order</label>
          <label class="flex items-center gap-1.5">Format
            <select id="tdFormat" class="px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-200"><option value="messages">OpenAI messages</option><option value="anthropic">Anthropic</option><option value="bedrock">Bedrock/SageMaker</option></select>
          </label>
          <label class="flex items-center gap-1.5" title="Append the strict JSON-or-nothing output contract to the system prompt of every exported record"><input type="checkbox" id="tdStrict" class="accent-emerald-400" checked/> JSON-or-nothing contract</label>
          <span id="tdTokenEst" class="text-slate-500"></span>
        </div>
        <div class="text-slate-500">Golden set: <b id="tdGoldenCount" class="text-amber-200">${state.goldenSet.length}</b> hand-picked records export separately and skip bulk export quality weighting.</div>
      </div>

      <div class="bg-[#0d111a] border border-[#273046] rounded-xl p-3 space-y-2">
        <div class="font-semibold text-sky-200 uppercase">Step 3 — Respect the eval split</div>
        <div class="text-slate-400 leading-relaxed">Roughly every 10th species is flagged as held-out eval data and is <i>excluded from training</i> — the split is chosen by a deterministic hash of the species name, so it stays the same across exports and model versions. Train on the rest, then measure on the held-out set: generate JSON for those species with the fine-tuned model and diff against the real entries. Good targets: valid JSON 100% of the time, exact tier &amp; stat-shape match, and no rule violations (that is what the lint checks in Data Health measure too). If eval accuracy is perfect but free-form generations drift, you are memorizing — add the DPO stage below.</div>
      </div>

      <div class="bg-[#0d111a] border border-[#273046] rounded-xl p-3 space-y-2">
        <div class="font-semibold text-amber-200 uppercase">Step 4 — Add preference data (DPO)</div>
        <div class="text-slate-400 leading-relaxed"><b class="text-slate-200">What to do:</b> export the DPO pairs and run a preference stage after SFT. Each pair contains a <b>chosen</b> record (your real, rule-abiding creature) and a <b>rejected</b> one (a plausible draft that violates a locked rule — banned Tier 0, wrong skill shape, skills-vs-armor violation). <b class="text-slate-200">Why:</b> SFT only shows the model what right looks like; DPO teaches it to prefer right over wrong when the two are close. Typical settings: 1 epoch, beta 0.1&ndash;0.3, and keep the SFT checkpoint as reference model.</div>
        <div class="flex flex-wrap gap-1.5">
          <button id="tdDpo" class="px-2.5 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 font-semibold">DPO pairs (chosen vs rule-violating draft)</button>
          <button id="tdNeg" class="px-2.5 py-1.5 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-200 font-semibold">Negative examples (lint failures + Fallen)</button>
        </div>
        <div class="text-slate-500">Negative examples are lint-failing drafts and Fallen-rarity edge cases. Use them as extra rejected samples in DPO, or train a small classifier on them to pre-screen generations before they reach your world.</div>
      </div>

      <div class="bg-[#0d111a] border border-[#273046] rounded-xl p-3 space-y-2">
        <div class="font-semibold text-violet-200 uppercase">Step 5 — Constrain output &amp; sample new species</div>
        <div class="flex flex-wrap gap-1.5 items-end">
          <select id="tdSchemaFile" class="px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-200"><option value="creatures">data/creatures.json</option><option value="evolutions">data/evolutions.json</option><option value="skills">data/skills.json</option><option value="equipment">data/equipment.json</option></select>
          <button id="tdSchema" class="px-2.5 py-1.5 rounded-lg bg-violet-500/20 border border-violet-400/40 text-violet-200 font-semibold">Copy JSON Schema</button>
          <button id="tdInterp" class="px-2.5 py-1.5 rounded-lg bg-violet-500/20 border border-violet-400/40 text-violet-200 font-semibold">Interpolation Sampler</button>
        </div>
        <div class="text-slate-400 leading-relaxed">Paste the copied JSON Schema into your inference server's structured-output / function-calling mode so the model <i>cannot</i> emit malformed JSON. Keep temperature low (0.2&ndash;0.7) for canon-consistent creatures. The Interpolation Sampler generates prompts for genuinely <i>new</i> species: pick two endpoints, slide t, and the model must invent everything else to justify the fixed stat vector — a good acceptance test for whether the fine-tune learned stat-shape reasoning instead of memorizing names.</div>
        <div id="tdExtra"></div>
      </div>

      <div class="bg-[#0d111a] border border-[#273046] rounded-xl p-3 space-y-2">
        <div class="font-semibold text-sky-200 uppercase">Step 6 — Judge every generation before it enters the world</div>
        <div class="flex flex-wrap gap-1.5">
          <button id="tdCritique" class="px-2.5 py-1.5 rounded-lg bg-violet-500/20 border border-violet-400/40 text-violet-200 font-semibold">Copy Critique Prompt (selected)</button>
          <button id="tdTraj" class="px-2.5 py-1.5 rounded-lg bg-sky-500/20 border border-sky-400/40 text-sky-200 font-semibold">Export Session Trajectories</button>
          <button id="tdHarness" class="px-2.5 py-1.5 rounded-lg bg-sky-500/20 border border-sky-400/40 text-sky-200 font-semibold" title="Download an eval harness: prompts + expected JSON + lint checks for the held-out species">Export Eval Harness</button>
          <button id="tdGoldenAdd" class="px-2.5 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 font-semibold" title="Add the currently selected species to the golden set">Golden Set + Selected</button>
          <button id="tdGolden" class="px-2.5 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 font-semibold">Export Golden Set</button>
          <button id="tdDpoEdit" class="px-2.5 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 font-semibold" title="Hand-edit the rejected drafts used in DPO pairs">Edit DPO Rejected Drafts</button>
          <button id="tdJournal" class="px-2.5 py-1.5 rounded-lg bg-violet-500/20 border border-violet-400/40 text-violet-200 font-semibold" title="Keep a training-run journal stored alongside the prompt hash">Training Journal</button>
          <button id="tdModelCard" class="px-2.5 py-1.5 rounded-lg bg-violet-500/20 border border-violet-400/40 text-violet-200 font-semibold" title="Download a model-card markdown generated from dataset stats">Model Card (MD)</button>
        </div>
        <div class="text-slate-400 leading-relaxed"><b class="text-slate-200">What to do:</b> give the critique prompt (plus a candidate creature's JSON) to any strong model and let it score rule compliance, lore coherence and stat sanity against the checklist. Accept only candidates that pass; feed failures back as new negative examples (Step 4) — that loop is what makes each training round better than the last. <b class="text-slate-200">Trajectories:</b> your own edits this session are recorded as step-by-step (state &rarr; action &rarr; result) traces; export them to train on <i>how a human curator fixes drafts</i>, which is often more valuable than the final data alone.</div>
      </div>

      <div class="bg-[#0d111a] border border-[#273046] rounded-xl p-3">
        <div class="font-semibold text-slate-100 uppercase mb-1">Recommended pipeline at a glance</div>
        <div class="text-slate-400 leading-relaxed">1. Export SFT JSONL &rarr; 2. fine-tune 2&ndash;3 epochs &rarr; 3. score held-out species &rarr; 4. DPO on pairs + negatives &rarr; 5. re-score &rarr; 6. generate candidates with schema mode &rarr; 7. judge with the critique prompt &rarr; 8. import winners through the normal diff-preview import (lint runs automatically) &rarr; 9. re-export with the new prompt_hash and start the next round.</div>
      </div>
    </div>`);
  const dlSft = (kind, fname, opts = {}) => {
    let recs = sftRecords(kind, { format: loader.$("tdFormat").value, curriculum: loader.$("tdCurriculum").checked, strict: loader.$("tdStrict").checked, ...opts });
    if (!loader.$("tdDiversity").checked && !opts.keepStyles) recs = recs.filter(r => (r.meta.style ?? 0) === 0);
    const text = recs.map(r => JSON.stringify(r)).join("\n");
    downloadText(fname, text);
    showToast(`${fname}: ${recs.length} records, ~${estTokens(text).toLocaleString()} tokens.`, "success");
  };
  const updTokenEst = () => { loader.$("tdTokenEst").textContent = `~${estTokens(JSON.stringify(sftRecords("creatures", { format: loader.$("tdFormat").value, strict: loader.$("tdStrict").checked }))).toLocaleString()} tokens in creatures export`; };
  updTokenEst();
  loader.$("tdFormat").addEventListener("change", updTokenEst);
  loader.$("tdSftC").addEventListener("click", () => dlSft("creatures", "sft_creatures.jsonl"));
  loader.$("tdSftE").addEventListener("click", () => dlSft("evolutions", "sft_evolutions.jsonl"));
  loader.$("tdSftS").addEventListener("click", () => dlSft("skills", "sft_skills.jsonl"));
  loader.$("tdSftQ").addEventListener("click", () => dlSft("equipment", "sft_equipment.jsonl"));
  loader.$("tdSftA").addEventListener("click", () => dlSft("attributes", "sft_augmented.jsonl", { keepStyles: true }));
  loader.$("tdHarness").addEventListener("click", () => {
    const cases = state.creatures.filter(evalSplit).map(c => ({
      id: c.species, prompt: INSTRUCTION_STYLES[0]("creature", ` (Tier ${c.tier})`),
      expected: stripInternal(c),
      checks: ["valid-json", "schema-match", "tier-match", "world-rule-lint", "power-within-20pct"]
    }));
    downloadText("eval_harness.json", JSON.stringify({ prompt_hash: hash, split_rule: "djb2(species) % 10 == 0", runner_hint: "generate with schema mode, run validateDataset() from the studio's lint rules, diff stats vs expected", cases }, null, 2));
    showToast(`eval_harness.json: ${cases.length} held-out cases.`, "success");
  });
  loader.$("tdGoldenAdd").addEventListener("click", () => {
    const c = getCreature(state.selectedSpecies); if (!c) return;
    if (!state.goldenSet.includes(c.species)) state.goldenSet.push(c.species);
    saveStateLocal(); loader.$("tdGoldenCount").textContent = state.goldenSet.length;
    showToast(`${displayName(c)} added to golden set (${state.goldenSet.length}).`, "success");
  });
  loader.$("tdGolden").addEventListener("click", () => {
    const recs = sftRecords("creatures", { format: loader.$("tdFormat").value, strict: loader.$("tdStrict").checked, goldenOnly: true, keepStyles: true });
    downloadText("golden_set.jsonl", recs.map(r => JSON.stringify(r)).join("\n"));
    showToast(`golden_set.jsonl: ${recs.length} records from ${state.goldenSet.length} species.`, state.goldenSet.length ? "success" : "warn");
  });
  loader.$("tdDpoEdit").addEventListener("click", openDpoEditorModal);
  loader.$("tdJournal").addEventListener("click", openTrainingJournalModal);
  loader.$("tdModelCard").addEventListener("click", () => {
    const powers = state.creatures.map(powerScore);
    const md = `# ASCEND Bestiary Fine-Tune — Model Card\n\n- **Dataset**: ${state.creatures.length} creatures, ${state.evolutions.length} paths, ${state.skills.length} skills, ${state.equipment.length} equipment\n- **prompt_hash**: \`${hash}\` (world rules + prompt pack fingerprint — do not mix datasets across hashes)\n- **Origins**: ${Object.entries(origins).map(([o, n]) => `${o}=${n}`).join(", ")} (quality weights: human=1.0, generated=0.5, other=0.75)\n- **Eval split**: ${evalN} held-out species (djb2 % 10 == 0); harness in eval_harness.json\n- **Golden set**: ${state.goldenSet.length} hand-picked records\n- **Power score range**: P${Math.min(...powers)}–P${Math.max(...powers)} (mean ${Math.round(powers.reduce((a, b) => a + b, 0) / powers.length)})\n- **Schemas**: creatures/skills/evolutions/equipment inferred via JSON Schema export\n- **Known negatives**: lint failures + Fallen exemplars (negative_examples.jsonl); DPO pairs in dpo_pairs.jsonl\n- **Intended use**: generate new bestiary entries that comply with the locked world rules (Wild vs. Raised, Tier 0 banned, skill shape, skills-vs-armor rule)\n- **Limitations**: small dataset (~63 examples per kind); prone to memorization — keep temperature 0.2–0.7 and verify with the critique prompt\n`;
    downloadText("model_card.md", md);
    showToast("model_card.md downloaded.", "success");
  });
  loader.$("tdDpo").addEventListener("click", () => { downloadText("dpo_pairs.jsonl", dpoPairs().map(r => JSON.stringify(r)).join("\n")); showToast(`dpo_pairs.jsonl: ${state.creatures.length} pairs.`, "success"); });
  loader.$("tdNeg").addEventListener("click", () => { const n = negativeExamples(); downloadText("negative_examples.jsonl", n.map(r => JSON.stringify(r)).join("\n")); showToast(`negative_examples.jsonl: ${n.length} records.`, "success"); });
  loader.$("tdSchema").addEventListener("click", () => {
    const f = loader.$("tdSchemaFile").value;
    const src = f === "creatures" ? state.creatures : f === "evolutions" ? state.evolutions : f === "skills" ? state.skills : state.equipment;
    const committed = (window.ASCEND_DATA?.schemas || {})[f];
    copyToClipboard(JSON.stringify(committed || inferSchema(src), null, 2), `schema for data/${f}.json`);
  });
  loader.$("tdCritique").addEventListener("click", () => { const c = getCreature(state.selectedSpecies) || state.creatures[0]; copyToClipboard(critiquePrompt(c), "critique prompt"); });
  loader.$("tdTraj").addEventListener("click", () => {
    const traj = (state.trajectories || []).map(t => JSON.stringify({ ...t, prompt_hash: hash }));
    downloadText("session_trajectories.jsonl", traj.join("\n") || "");
    showToast(traj.length ? `session_trajectories.jsonl: ${traj.length} steps.` : "No edits recorded this session.", traj.length ? "success" : "warn");
  });
  loader.$("tdInterp").addEventListener("click", () => openInterpModal());
}
function openDpoEditorModal() {
  const pairs = dpoPairs();
  openModal("Edit DPO Rejected Drafts", `
    <div class="text-xs text-slate-400 mb-2">Each pair's <b class="text-amber-200">rejected</b> draft is what the model must learn to prefer <i>against</i>. Edit the JSON below per species — saved edits are marked in the exported pairs (meta.edited=true).</div>
    <div class="space-y-2 max-h-[55vh] overflow-y-auto">
      ${pairs.map(p => `<div class="bg-[#0d111a] border border-[#273046] rounded-lg p-2"><div class="flex items-center gap-2 mb-1"><span class="text-slate-200 font-semibold">${escapeHtml(String(p.chosen.species))}</span>${p.meta.edited ? '<span class="text-[9px] px-1.5 rounded bg-amber-500/20 text-amber-200 border border-amber-400/40">edited</span>' : ""}</div><textarea data-dpo="${escapeHtml(String(p.chosen.species))}" rows="4" class="w-full px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] font-mono text-[10px] text-slate-200">${escapeHtml(typeof p.rejected === "string" ? p.rejected : JSON.stringify(p.rejected, null, 2))}</textarea></div>`).join("")}
    </div>
    <div class="flex justify-end gap-2 mt-2"><button id="btnDpoSave" class="px-4 py-1.5 rounded-lg bg-emerald-500/25 border border-emerald-400/50 text-emerald-100 text-xs font-semibold">Save Edits</button></div>`);
  loader.$("btnDpoSave").addEventListener("click", () => {
    const edits = {};
    loader.$("modalBody").querySelectorAll("[data-dpo]").forEach(t => {
      const sp = t.dataset.dpo;
      try { JSON.parse(t.value); edits[sp] = t.value; } catch (e) { showToast(`Rejected draft for ${sp} is not valid JSON — left unchanged.`, "warn"); }
    });
    state.dpoRejectedEdits = edits; saveStateLocal(); closeModal();
    showToast(`Saved ${Object.keys(edits).length} rejected-draft edits.`, "success");
  });
}
function openTrainingJournalModal() {
  const entries = state.trainingJournal || [];
  openModal("Training Run Journal", `
    <div class="text-xs text-slate-400 mb-2">Log each fine-tuning run (loss, settings, observations). Entries are stored with the current prompt_hash so runs stay comparable. <b class="text-sky-200">prompt_hash: ${promptHash()}</b></div>
    <div class="space-y-1.5 max-h-[30vh] overflow-y-auto mb-2 text-xs">
      ${entries.slice().reverse().map(e => `<div class="bg-[#0b0e17] border border-[#273046] rounded-lg px-2.5 py-1.5"><span class="text-slate-500 text-[10px]">${new Date(e.at).toLocaleString()} · hash ${String(e.hash).slice(0, 8)}</span><div class="text-slate-200 whitespace-pre-wrap">${escapeHtml(e.note)}</div></div>`).join("") || '<div class="text-slate-500">No journal entries yet.</div>'}
    </div>
    <textarea id="tjNote" rows="3" class="w-full px-3 py-2 rounded-lg bg-[#0b0d12] border border-[#2d3852] text-slate-100 text-xs" placeholder="e.g. epoch 3, lr 1.5e-5, eval loss 0.42 — tier-5 creatures drift toward over-HP"></textarea>
    <div class="flex justify-end gap-2 mt-2"><button id="btnTjSave" class="px-4 py-1.5 rounded-lg bg-sky-500/25 border border-sky-400/50 text-sky-100 text-xs font-semibold">Add Entry</button></div>`);
  loader.$("btnTjSave").addEventListener("click", () => {
    const note = (loader.$("tjNote").value || "").trim();
    if (!note) { showToast("Nothing to log.", "warn"); return; }
    state.trainingJournal = state.trainingJournal || [];
    state.trainingJournal.push({ at: new Date().toISOString(), hash: promptHash(), note });
    saveStateLocal(); closeModal(); openTrainingJournalModal();
  });
}
function openInterpModal() {
  const opts = state.creatures.map(c => `<option value="${escapeHtml(c.species)}">${primeExampleMark(c)}${escapeHtml(c.species)}</option>`).join("");
  openModal("Stat-Space Interpolation Sampler", `
    <div class="flex flex-wrap gap-2 items-end text-xs">
      <div><label class="block text-slate-400">Species A</label><select id="ipA" class="px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-200">${opts}</select></div>
      <div><label class="block text-slate-400">Species B</label><select id="ipB" class="px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-200">${state.creatures.map((c, i) => `<option value="${escapeHtml(c.species)}" ${i === 1 ? "selected" : ""}>${primeExampleMark(c)}${escapeHtml(c.species)}</option>`).join("")}</select></div>
      <div><label class="block text-slate-400">t (A&rarr;B)</label><input id="ipT" type="range" min="0" max="100" value="50" class="w-32" /></div>
      <button id="ipCopy" class="px-3 py-1.5 rounded-lg bg-violet-500/20 border border-violet-400/40 text-violet-200 font-semibold">Copy Sampler Prompt</button>
    </div>
    <pre id="ipOut" class="bg-[#0b0d12] border border-[#273046] rounded-xl p-3 text-[11px] text-slate-200 overflow-x-auto max-h-[45vh] whitespace-pre-wrap font-mono"></pre>`);
  const upd = () => {
    const a = getCreature(loader.$("ipA").value), b = getCreature(loader.$("ipB").value), t = Number(loader.$("ipT").value) / 100;
    const mid = {};
    ALL_STAT_KEYS.forEach(k => {
      const va = Number((a.base_stats || {})[k]), vb = Number((b.base_stats || {})[k]);
      if (va != null || vb != null) mid[k] = Math.round(((va || 0) * (1 - t) + (vb || 0) * t) * 10) / 10;
    });
    const prompt = `${promptRulesBlock("data/creatures.json")}Design the creature that sits at t=${t.toFixed(2)} on the stat-space line between two known species. Its stats are fixed below — invent species name, tags, ecology, bios, defenses and skills that justify exactly this vector. Output ONLY valid JSON.\n\nFIXED STAT VECTOR:\n${JSON.stringify(mid, null, 2)}\n\nENDPOINTS:\nA: ${a.species} ${JSON.stringify(a.base_stats || {})}\nB: ${b.species} ${JSON.stringify(b.base_stats || {})}`;
    loader.$("ipOut").textContent = prompt;
    loader.$("ipCopy").onclick = () => copyToClipboard(prompt, "interpolation prompt");
  };
  ["ipA", "ipB", "ipT"].forEach(id => loader.$(id).addEventListener("input", upd));
  upd();
}

// =========================================================================
// BALANCE & SIMULATION LAB (#21-#28) + creature versioning (#30)
// =========================================================================
function tierPowerTargets() {
  const byTier = {};
  state.creatures.forEach(c => { (byTier[c.tier] = byTier[c.tier] || []).push(powerScore(c)); });
  return Object.fromEntries(Object.entries(byTier).map(([t, arr]) => [t, Math.round(arr.reduce((a, b) => a + b, 0) / arr.length)]));
}
function autoScaledStats(c, targets) {
  const target = targets[c.tier];
  if (!target) return null;
  const f = target / Math.max(1, powerScore(c));
  const nb = JSON.parse(JSON.stringify(c.base_stats || {}));
  Object.keys(nb).forEach(k => { nb[k] = Math.max(1, Math.round((Number(nb[k]) || 0) * f * 10) / 10); });
  return { stats: nb, from: powerScore(c), to: target, factor: f };
}
function threatStars(c) {
  const z = tierZ(c) || { off: 0, def: 0 };
  return Math.max(1, Math.min(5, Math.round(1 + ((Number(c.tier) || 1) - 1) * 0.65 + z.off * 0.5)));
}
function winRateTable(n, rng = Math.random) {
  const pool = state.creatures.filter(c => !shouldHideSecret(c));
  const wins = {}, fights = {};
  for (let i = 0; i < n; i++) {
    const a = pool[Math.floor(rng() * pool.length)], b = pool[Math.floor(rng() * pool.length)];
    if (a.species === b.species) continue;
    fights[a.species] = (fights[a.species] || 0) + 1; fights[b.species] = (fights[b.species] || 0) + 1;
    const w = duelEstimate(a, b) >= 50 ? a : b;
    wins[w.species] = (wins[w.species] || 0) + 1;
  }
  return Object.keys(fights).map(sp => ({ sp, wr: Math.round((wins[sp] || 0) / fights[sp] * 100), n: fights[sp] })).sort((a, b) => b.wr - a.wr);
}
function foodChainOf(sp) {
  const c = getCreature(sp); if (!c) return { beats: [], loses: [] };
  const beats = [], loses = [];
  state.creatures.forEach(o => {
    if (o.species === sp || shouldHideSecret(o)) return;
    const p = duelEstimate(c, o);
    if (p >= 65) beats.push({ sp: o.species, p });
    else if (p <= 35) loses.push({ sp: o.species, p: 100 - p });
  });
  return { beats: beats.sort((a, b) => b.p - a.p), loses: loses.sort((a, b) => a.p - b.p) };
}
function cheapestRoute(src, dst) {
  if (src === dst) return { path: [src], cost: 0 };
  const dist = { [src]: 0 }, prev = {}, pq = [[0, src]];
  while (pq.length) {
    pq.sort((a, b) => a[0] - b[0]);
    const [d, u] = pq.shift();
    if (u === dst) break;
    if (d > (dist[u] ?? Infinity)) continue;
    getOutgoingPaths(u).forEach(e => {
      const req = e.requirements || {};
      const w = 10 * quotaDifficulty(e) + (Number(req.level) || 0) + (req.battles ? 5 : 0) + (req.item_trigger ? 8 : 0);
      const nd = d + w;
      if (nd < (dist[e.target_species] ?? Infinity)) { dist[e.target_species] = nd; prev[e.target_species] = u; pq.push([nd, e.target_species]); }
    });
  }
  if (dist[dst] == null) return null;
  const path = [dst]; let cur = dst;
  while (prev[cur]) { cur = prev[cur]; path.unshift(cur); }
  return { path, cost: dist[dst] };
}
function teamRating(species) {
  const cs = species.map(getCreature).filter(Boolean);
  if (!cs.length) return 0;
  const avgP = cs.reduce((a, c) => a + powerScore(c), 0) / cs.length;
  const cov = new Set(cs.flatMap(c => (c.species_skills || []).map(s => (getSkill(s.skill_id) || {}).damage_types || []).flat())).size;
  const zones = new Set(cs.map(c => (c.climate || {}).zone)).size;
  return Math.round(avgP + cov * 6 + zones * 8);
}
function biomeHeatRows() {
  const zones = {};
  state.creatures.forEach(c => {
    const z = (c.climate || {}).zone || "Any climate";
    (zones[z] = zones[z] || []).push(c);
  });
  return Object.entries(zones).map(([z, cs]) => {
    const avgP = Math.round(cs.reduce((a, c) => a + powerScore(c), 0) / cs.length);
    const tiers = [...new Set(cs.map(c => Number(c.tier) || 1))].sort((a, b) => a - b);
    const missing = [1, 2, 3, 4, 5, 6, 7].filter(t => !tiers.includes(t));
    return { z, n: cs.length, avgP, tiers, missing };
  }).sort((a, b) => b.avgP - a.avgP);
}
function saveCreatureVersion(c) {
  const arr = state.creatureVersions[c.species] = state.creatureVersions[c.species] || [];
  arr.push({ v: arr.length + 1, at: new Date().toISOString(), base_stats: JSON.parse(JSON.stringify(c.base_stats || {})), defense_stats: JSON.parse(JSON.stringify(c.defense_stats || {})), power: powerScore(c) });
  saveStateLocal();
  showToast(`${displayName(c)} saved as version ${arr.length}.`, "success");
}
function openBalanceLabModal() {
  const targets = tierPowerTargets();
  openModal("Balance & Simulation Lab", `
    <div class="space-y-3 text-xs">
      <div class="bg-[#0d111a] border border-[#273046] rounded-xl p-3 space-y-2">
        <div class="font-semibold text-emerald-200 uppercase">Auto-Balance to Tier Targets</div>
        <div class="text-slate-400">Scales a species' base stats so its power score matches the roster-wide average for its tier. Real edit — undo with Ctrl+Z.</div>
        <div class="flex flex-wrap gap-1.5 items-end">
          <select id="balSp" class="px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-200">${state.creatures.map(c => `<option value="${escapeHtml(c.species)}" ${c.species === state.selectedSpecies ? "selected" : ""}>${primeExampleMark(c)}${escapeHtml(displayName(c))} (P${powerScore(c)}, T${c.tier} target ${targets[c.tier] || "?"})</option>`).join("")}</select>
          <button id="btnAutoBalOne" class="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-semibold">Balance This Species</button>
          <button id="btnAutoBalAll" class="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-semibold">Balance Whole Roster</button>
        </div>
        <div id="balRadarPreview" class="mt-2"></div><div id="balOut" class="text-slate-300"></div>
      </div>
      <div class="bg-[#0d111a] border border-[#273046] rounded-xl p-3 space-y-2">
        <div class="font-semibold text-sky-200 uppercase">Monte Carlo Season Simulator</div>
        <div class="text-slate-400">Runs random matchups weighted by rarity and reports win rates — find overtuned and forgotten species.</div>
        <div class="flex gap-1.5 items-end"><select id="mcN" class="px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-200"><option>200</option><option selected>500</option><option>1000</option></select><input id="mcSeed" type="number" placeholder="seed (optional)" title="Same seed + same roster = identical season. Leave empty for a random draw each run." class="w-28 px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-200" /><button id="btnMcRun" class="px-2.5 py-1.5 rounded-lg bg-sky-500/20 border border-sky-400/40 text-sky-200 font-semibold">Run Season</button></div>
        <div id="mcOut" class="overflow-x-auto"></div>
      </div>
      <div class="bg-[#0d111a] border border-[#273046] rounded-xl p-3 space-y-2">
        <div class="font-semibold text-rose-200 uppercase">Food Chain</div>
        <div class="flex gap-1.5 items-end"><select id="fcSp" class="px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-200">${state.creatures.map(c => `<option value="${escapeHtml(c.species)}">${primeExampleMark(c)}${escapeHtml(displayName(c))}</option>`).join("")}</select><button id="btnFcRun" class="px-2.5 py-1.5 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-200 font-semibold">Analyze</button></div>
        <div id="fcOut" class="text-slate-300"></div>
      </div>
      <div class="bg-[#0d111a] border border-[#273046] rounded-xl p-3 space-y-2">
        <div class="font-semibold text-amber-200 uppercase">Threat Budget Encounter Builder</div>
        <div class="text-slate-400">Builds an encounter worth a target number of difficulty stars (1&ndash;15) using rarity-weighted picks.</div>
        <div class="flex gap-1.5 items-end"><input id="tbBudget" type="number" min="1" max="15" value="8" class="w-16 px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-200" /><button id="btnTbBuild" class="px-2.5 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 font-semibold">Build Encounter</button></div>
        <div id="tbBudgetOut" class="text-slate-300"></div>
      </div>
      <div class="bg-[#0d111a] border border-[#273046] rounded-xl p-3 space-y-2">
        <div class="font-semibold text-violet-200 uppercase">What-If Sandbox (preview only)</div>
        <div class="flex flex-wrap gap-3 text-slate-300">
          <label>HP <input id="wiHp" type="range" min="50" max="150" value="100" class="w-28" /> <span id="wiHpV">100%</span></label>
          <label>Combat <input id="wiCombat" type="range" min="50" max="150" value="100" class="w-28" /> <span id="wiCombatV">100%</span></label>
          <label>Defenses <input id="wiDef" type="range" min="50" max="150" value="100" class="w-28" /> <span id="wiDefV">100%</span></label>
        </div>
        <div id="wiOut" class="overflow-x-auto"></div>
        <div class="text-slate-500">Nothing is applied — this previews how a global change would reshape power scores.</div>
      </div>
      <div class="bg-[#0d111a] border border-[#273046] rounded-xl p-3 space-y-2">
        <div class="font-semibold text-sky-200 uppercase">Evolution Route Optimizer</div>
        <div class="flex flex-wrap gap-1.5 items-end">
          <select id="roA" class="px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-200">${state.creatures.map(c => `<option value="${escapeHtml(c.species)}">${primeExampleMark(c)}${escapeHtml(displayName(c))}</option>`).join("")}</select>
          <select id="roB" class="px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-200">${state.creatures.map((c, i) => `<option value="${escapeHtml(c.species)}" ${i === 2 ? "selected" : ""}>${primeExampleMark(c)}${escapeHtml(displayName(c))}</option>`).join("")}</select>
          <button id="btnRoRun" class="px-2.5 py-1.5 rounded-lg bg-sky-500/20 border border-sky-400/40 text-sky-200 font-semibold">Cheapest Route</button>
        </div>
        <div id="roOut" class="text-slate-300"></div>
      </div>
      <div class="bg-[#0d111a] border border-[#273046] rounded-xl p-3 space-y-2">
        <div class="font-semibold text-emerald-200 uppercase">Team Ladder</div>
        <div class="flex gap-1.5 items-end">
          <input id="tlName" class="flex-1 px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-200" placeholder="Team name" />
          <input id="tlSpecies" class="flex-1 px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-200" placeholder="Species, comma-separated" />
          <button id="btnTlAdd" class="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-semibold">Rate &amp; Save</button>
        </div>
        <div id="tlOut" class="space-y-1"></div>
      </div>
      <div class="bg-[#0d111a] border border-[#273046] rounded-xl p-3 space-y-2">
        <div class="font-semibold text-violet-200 uppercase">Biome Heatmap</div>
        <div id="bhOut" class="space-y-1"></div>
      </div>
      <div class="bg-[#0d111a] border border-[#273046] rounded-xl p-3 space-y-2">
        <div class="font-semibold text-amber-200 uppercase">Lineage Power Table</div>
        <div class="text-slate-400">Species grouped by evolution root — spot lineages that dominate or lag the roster.</div>
        <div id="lpOut" class="overflow-x-auto"></div>
      </div>
    </div>`);
  const renderBalanceRadar = () => { const c = getCreature(loader.$("balSp").value); if (c) loader.$("balRadarPreview").innerHTML = renderRadarSvg(c); };
  loader.$("balSp").addEventListener("change", renderBalanceRadar);
  const lineageRows = (() => {
    const groups = new Map();
    state.creatures.forEach(c => { const root = getRootForSpecies(c.species) || c.species; if (!groups.has(root)) groups.set(root, []); groups.get(root).push(c); });
    const rosterAvg = state.creatures.reduce((a, c) => a + powerScore(c), 0) / Math.max(1, state.creatures.length);
    return Array.from(groups.entries()).map(([root, members]) => {
      const avg = members.reduce((a, c) => a + powerScore(c), 0) / members.length;
      const tiers = [...new Set(members.map(c => Math.round(Number(c.tier) || 1)))].sort((a, b) => a - b);
      const chain = cheapestRoute(root, members.reduce((best, c) => powerScore(c) > powerScore(best) ? c : best, members[0]).species);
      return { root, n: members.length, avg: Math.round(avg), delta: Math.round(avg - rosterAvg), tiers, deepest: chain ? chain.path.length - 1 : 0, members };
    }).sort((a, b) => b.avg - a.avg);
  })();
  loader.$("lpOut").innerHTML = `<table class="w-full text-left"><thead><tr class="text-slate-500"><th class="pr-2">Root lineage</th><th class="pr-2">n</th><th class="pr-2">avg P</th><th class="pr-2">&Delta; roster</th><th class="pr-2">tiers</th><th>depth</th></tr></thead><tbody>${lineageRows.map(r => `<tr class="border-t border-[#1c2436]"><td class="py-0.5 pr-2"><button class="btn-jump-species underline decoration-transparent hover:decoration-current text-left text-slate-200">${escapeHtml(displayName(getCreature(r.root) || { species: r.root }))}</button></td><td class="pr-2 text-slate-400">${r.n}</td><td class="pr-2 text-amber-200">P${r.avg}</td><td class="pr-2 ${r.delta > 0 ? "text-emerald-300" : r.delta < 0 ? "text-rose-300" : "text-slate-500"}">${r.delta >= 0 ? "+" : ""}${r.delta}</td><td class="pr-2 text-slate-400">${r.tiers.join("&rarr;")}</td><td class="text-slate-400">${r.deepest}</td></tr>`).join("")}</tbody></table>`;
  const bh = biomeHeatRows();
  const maxP = Math.max(...bh.map(r => r.avgP), 1);
  loader.$("bhOut").innerHTML = bh.map(r => `<div class="flex items-center gap-2"><span class="w-32 truncate text-slate-300">${escapeHtml(r.z)}</span><div class="flex-1 h-4 rounded bg-[#0b0e17] overflow-hidden"><div style="width:${Math.round(r.avgP / maxP * 100)}%; background: linear-gradient(90deg,#7c3aed,#ec4899);" class="h-full"></div></div><span class="text-slate-400 w-40 text-right">n=${r.n} · P${r.avgP} · gaps T${r.missing.join(",") || "none"}</span></div>`).join("");
  loader.$("btnAutoBalOne").addEventListener("click", () => {
    const c = getCreature(loader.$("balSp").value); if (!c) return;
    const plan = autoScaledStats(c, targets); if (!plan) return;
    pushUndoSnapshot("Auto-Balance");
    c.base_stats = plan.stats; saveStateLocal(); renderAll();
    loader.$("balOut").innerHTML = `<span class="text-emerald-300">${escapeHtml(displayName(c))}: P${plan.from} &rarr; ~P${plan.to} (factor ${plan.factor.toFixed(2)}). Undo with Ctrl+Z.</span>`;
  });
  loader.$("btnAutoBalAll").addEventListener("click", () => {
    pushUndoSnapshot("Auto-Balance All");
    let n = 0;
    state.creatures.forEach(c => { const plan = autoScaledStats(c, targets); if (plan) { c.base_stats = plan.stats; n++; } });
    saveStateLocal(); renderAll();
    loader.$("balOut").innerHTML = `<span class="text-emerald-300">Balanced ${n} species to tier averages. Undo with Ctrl+Z.</span>`;
  });
  loader.$("btnAutoBalOne").addEventListener("click", renderBalanceRadar);
  loader.$("btnAutoBalAll").addEventListener("click", renderBalanceRadar);
  renderBalanceRadar();
  loader.$("btnMcRun").addEventListener("click", () => {
    const seedVal = loader.$("mcSeed").value.trim();
    const rng = seedVal !== "" ? (window.ASCEND_RULES.seededRandom || (() => Math.random()))(Number(seedVal)) : Math.random;
    const rows = winRateTable(Number(loader.$("mcN").value), rng);
    const top = rows.slice(0, 8), bot = rows.slice(-8).reverse();
    loader.$("mcOut").innerHTML = `${seedVal !== "" ? `<div class="text-slate-500 mb-1">seed ${escapeHtml(seedVal)} — rerun reproduces this season</div>` : ""}<div class="grid grid-cols-2 gap-3"><div><div class="text-emerald-300 font-semibold mb-1">Apex (win &gt; 70%)</div>${top.map(r => `<div class="flex justify-between ${r.wr >= 70 ? "text-emerald-300" : "text-slate-400"}"><button class="btn-jump-species underline decoration-transparent hover:decoration-current text-left">${escapeHtml(r.sp)}</button><span>${r.wr}% of ${r.n}</span></div>`).join("")}</div><div><div class="text-rose-300 font-semibold mb-1">Bottom (win &lt; 45%)</div>${bot.map(r => `<div class="flex justify-between ${r.wr <= 45 ? "text-rose-300" : "text-slate-400"}"><button class="btn-jump-species underline decoration-transparent hover:decoration-current text-left">${escapeHtml(r.sp)}</button><span>${r.wr}% of ${r.n}</span></div>`).join("")}</div></div>`;
  });
  loader.$("btnFcRun").addEventListener("click", () => {
    const sp = loader.$("fcSp").value, fc = foodChainOf(sp);
    loader.$("fcOut").innerHTML = `<div class="grid grid-cols-2 gap-3"><div><div class="text-emerald-300 font-semibold mb-1">Beats (${fc.beats.length})</div>${fc.beats.slice(0, 10).map(b => `<div class="flex justify-between text-slate-400"><button class="btn-jump-species underline decoration-transparent hover:decoration-current text-left">${escapeHtml(b.sp)}</button><span>${b.p}%</span></div>`).join("") || "—"}</div><div><div class="text-rose-300 font-semibold mb-1">Loses to (${fc.loses.length})</div>${fc.loses.slice(0, 10).map(b => `<div class="flex justify-between text-slate-400"><button class="btn-jump-species underline decoration-transparent hover:decoration-current text-left">${escapeHtml(b.sp)}</button><span>${b.p}%</span></div>`).join("") || "—"}</div></div>`;
  });
  loader.$("btnTbBuild").addEventListener("click", () => {
    const budget = Math.max(1, Math.min(15, Number(loader.$("tbBudget").value) || 8));
    const pool = state.creatures.filter(c => !shouldHideSecret(c));
    const weights = state.trainingDefs.rarity_weights || {};
    const picks = []; let sum = 0;
    for (let guard = 0; guard < 200 && sum < budget; guard++) {
      const totalW = pool.reduce((a, c) => a + (weights[c.rarity] || 20), 0);
      let roll = Math.random() * totalW, pick = pool[0];
      for (const c of pool) { roll -= (weights[c.rarity] || 20); if (roll <= 0) { pick = c; break; } }
      if (picks.includes(pick)) continue;
      picks.push(pick); sum += threatStars(pick);
    }
    loader.$("tbBudgetOut").innerHTML = picks.length ? picks.map(c => `<div class="flex justify-between text-slate-300"><button class="btn-jump-species underline decoration-transparent hover:decoration-current text-left">${escapeHtml(displayName(c))} <span class="text-slate-500">T${c.tier} ${escapeHtml(c.rarity)}</span></button><span>${difficultyStars(threatStars(c))} (${threatStars(c)})</span></div>`).join("") + `<div class="text-amber-300 mt-1">Total threat: ${sum} / budget ${budget}</div>` : "Could not build an encounter.";
  });
  const wiUpdate = () => {
    const hp = Number(loader.$("wiHp").value), cb = Number(loader.$("wiCombat").value), df = Number(loader.$("wiDef").value);
    loader.$("wiHpV").textContent = hp + "%"; loader.$("wiCombatV").textContent = cb + "%"; loader.$("wiDefV").textContent = df + "%";
    const rows = state.creatures.slice(0, 10).map(c => {
      const nb = JSON.parse(JSON.stringify(c.base_stats || {}));
      Object.keys(nb).forEach(k => { const v = Number(nb[k]) || 0; nb[k] = k.startsWith("Max") ? Math.round(v * hp / 100) : Math.round(v * cb / 100); });
      const nd = JSON.parse(JSON.stringify(c.defense_stats || {}));
      Object.keys(nd).forEach(k => { nd[k] = Math.round((Number(nd[k]) || 0) * df / 100); });
      const after = powerScore({ ...c, base_stats: nb, defense_stats: nd });
      return `<tr><td class="px-2 py-0.5">${escapeHtml(displayName(c))}</td><td class="px-2 text-violet-300">P${powerScore(c)} &rarr; P${after}</td><td class="px-2 ${after > powerScore(c) ? "text-emerald-300" : "text-rose-300"}">${after > powerScore(c) ? "+" : ""}${after - powerScore(c)}</td></tr>`;
    }).join("");
    loader.$("wiOut").innerHTML = `<table class="w-full text-left"><tbody>${rows}</tbody></table>`;
  };
  ["wiHp", "wiCombat", "wiDef"].forEach(id => loader.$(id).addEventListener("input", wiUpdate));
  wiUpdate();
  loader.$("btnRoRun").addEventListener("click", () => {
    const r = cheapestRoute(loader.$("roA").value, loader.$("roB").value);
    loader.$("roOut").innerHTML = r ? `<div class="text-sky-200">Cost ${r.cost}: ${r.path.map(escapeHtml).join(" &rarr; ")}</div>` : `<div class="text-rose-300">No evolution route exists between those species.</div>`;
  });
  const renderLadder = () => {
    const sorted = state.savedTeams.map(t => ({ ...t, rating: teamRating(t.species) })).sort((a, b) => b.rating - a.rating);
    loader.$("tlOut").innerHTML = sorted.length ? sorted.map((t, i) => `<div class="flex items-center gap-2 bg-[#0b0e17] border border-[#273046] rounded-lg px-2 py-1"><span class="text-amber-300 w-6">#${i + 1}</span><span class="flex-1 truncate text-slate-200">${escapeHtml(t.name)}: <span class="text-slate-400">${t.species.map(escapeHtml).join(", ")}</span></span><span class="text-emerald-300">${t.rating}</span><button data-tldel="${t.name}" class="text-rose-300 px-1">&times;</button></div>`).join("") : `<div class="text-slate-500">No teams saved yet.</div>`;
    loader.$("tlOut").querySelectorAll("[data-tldel]").forEach(b => b.addEventListener("click", () => { state.savedTeams = state.savedTeams.filter(t => t.name !== b.dataset.tldel); saveStateLocal(); renderLadder(); }));
  };
  loader.$("btnTlAdd").addEventListener("click", () => {
    const name = (loader.$("tlName").value || "").trim() || `Team ${state.savedTeams.length + 1}`;
    const species = loader.$("tlSpecies").value.split(",").map(s => s.trim()).filter(s => getCreature(s));
    if (!species.length) { showToast("No valid species names found.", "warn"); return; }
    state.savedTeams = state.savedTeams.filter(t => t.name !== name);
    state.savedTeams.push({ name, species }); saveStateLocal(); renderLadder();
  });
  renderLadder();
}
function openVersionsModal(sp) {
  const c = getCreature(sp); if (!c) return;
  const versions = state.creatureVersions[sp] || [];
  const statDeltaRows = (prev) => {
    const keys = Array.from(new Set([...Object.keys(prev?.base_stats || {}), ...Object.keys(c.base_stats || {})]));
    return keys.map(k => {
      const a = Number((prev?.base_stats || {})[k]) || 0, b = Number((c.base_stats || {})[k]) || 0;
      const d = b - a;
      return `<span class="px-1.5 py-0.5 rounded ${d > 0 ? "text-emerald-300" : d < 0 ? "text-rose-300" : "text-slate-500"}">${k} ${a}&rarr;${b} (${d >= 0 ? "+" : ""}${d})</span>`;
    }).join(" ");
  };
  openModal(`Versions — ${escapeHtml(displayName(c))}`, `
    <div class="space-y-1.5 text-xs">
      ${versions.length ? versions.slice().reverse().map((v, i) => `<div class="bg-[#0b0e17] border border-[#273046] rounded-lg px-2.5 py-1.5"><div class="flex items-center gap-2"><span class="text-amber-300 font-semibold">v${v.v}</span><span class="text-slate-500 text-[10px]">${new Date(v.at).toLocaleString()}</span><span class="flex-1 text-slate-300">P${v.power} &rarr; now P${powerScore(c)} (${v.power - powerScore(c) >= 0 ? "+" : ""}${powerScore(c) - v.power})</span><button data-vdiff="${v.v}" class="px-2 py-0.5 rounded bg-violet-500/20 border border-violet-400/40 text-violet-200">Diff</button><button data-vrestore="${v.v}" class="px-2 py-0.5 rounded bg-sky-500/20 border border-sky-400/40 text-sky-200">Restore</button></div><div data-vdiffout="${v.v}" class="hidden mt-1.5 flex flex-wrap gap-1 text-[10px] font-mono">${statDeltaRows(i === versions.length - 1 ? { base_stats: {} } : versions[i + 1])}</div></div>`).join("") : `<div class="text-slate-500">No versions saved. Use "Save Version" in the inspector to snapshot a species before big edits.</div>`}
    </div>`);
  loader.$("modalBody").querySelectorAll("[data-vdiff]").forEach(b => b.addEventListener("click", () => {
    const out = loader.$("modalBody").querySelector(`[data-vdiffout="${b.dataset.vdiff}"]`);
    if (out) out.classList.toggle("hidden");
  }));
  loader.$("modalBody").querySelectorAll("[data-vrestore]").forEach(b => b.addEventListener("click", () => {
    const v = versions.find(x => x.v === Number(b.dataset.vrestore)); if (!v) return;
    pushUndoSnapshot("Restore Version");
    c.base_stats = JSON.parse(JSON.stringify(v.base_stats)); c.defense_stats = JSON.parse(JSON.stringify(v.defense_stats));
    saveStateLocal(); closeModal(); renderAll(); showToast(`Restored ${sp} to v${v.v}.`, "success");
  }));
}

// =========================================================================
// SPECIES INTEL (info ideas 1-25), MAP TOOLS (26-50), STAT MECHANICS (51-75),
// INTERACTIONS (76-100) — UI + logic
// =========================================================================
const STAT_WEIGHTS = { STR: 0.25, DEX: 0.2, AGI: 0.2, CON: 0.15, END: 0.1, MaxHealth: 0.04, MaxStamina: 0.03, MaxMana: 0.03 };
function derivedStats(c) {
  const s = c.base_stats || {};
  return {
    crit: Math.round(5 + (Number(s.DEX) || 0) * 0.4),
    dodge: Math.round((Number(s.AGI) || 0) * 0.8),
    block: Math.round((Number(s.CON) || 0) * 0.5),
    initiative: Math.round((Number(s.AGI) || 0) * 1.5 + (Number(s.DEX) || 0) * 0.5),
  };
}
function effStat(k, v) {
  const vals = state.creatures.map(c => Number((c.base_stats || {})[k]) || 0).filter(x => x > 0).sort((a, b) => a - b);
  const cap = (vals[Math.floor(vals.length / 2)] || v) * 2;
  return v <= cap ? v : cap + (v - cap) * 0.5;
}
function stageOf(c, ageDays) {
  const m = c.maturity_days || 20, life = (c.life_expectancy_years || 50) * 365;
  const t = Number(ageDays) || 0;
  if (t < m) return { stage: "juvenile", mult: 0.55 + 0.45 * (t / m) };
  if (t < life * 0.7) return { stage: "adult", mult: 1 };
  return { stage: "elder", mult: 1 + Math.min(0.15, (t - life * 0.7) / life * 0.3) };
}
function exposureScore(c) {
  const aff = (state.trainingDefs.damage_affinities || {});
  let score = 0;
  DAMAGE_TYPES.forEach(dt => {
    const short = dt.split(" ")[0];
    const row = aff[short] || aff[dt];
    if (row) { const v = row[short] ?? row[dt] ?? 1; if (v > 1) score += (v - 1) * 25; }
  });
  const dvals = Object.values(c.defense_stats || {}).map(Number).filter(x => !isNaN(x));
  const defMean = dvals.length ? dvals.reduce((a, b) => a + b, 0) / dvals.length : 20;
  return { exposure: Math.round(score + Math.max(0, 25 - defMean)), defMean: Math.round(defMean) };
}
function weightedPercentile(c) {
  const entries = Object.entries(STAT_WEIGHTS);
  const vals = state.creatures.map(x => entries.reduce((a, [k, w]) => a + w * (Number((x.base_stats || {})[k]) || 0), 0));
  const mine = entries.reduce((a, [k, w]) => a + w * (Number((c.base_stats || {})[k]) || 0), 0);
  return Math.round((vals.filter(v => v <= mine).length / Math.max(1, vals.length)) * 100);
}
function efficiencyScore(c) {
  const inc = getIncomingPaths(c.species);
  const q = inc.length ? inc.reduce((a, p) => a + quotaDifficulty(p), 0) / inc.length : 1;
  return Math.round(powerScore(c) / Math.max(1, q));
}
function tradeValue(c) {
  const rw = { Common: 10, Uncommon: 25, Rare: 60, Mythic: 150, Fallen: 90 }[c.rarity] || 10;
  return Math.round(rw * (1 + powerScore(c) / 100) * (1 - (c.trainer_difficulty || 1) * 0.05));
}
function completenessScore(c) {
  const keys = ["flavor_bio", "appearance", "habitat", "diet", "behavior", "combat_style", "danger_rank", "defense_stats", "species_skills", "wild_vs_raised_note", "climate", "diet_web", "reproduction", "taming", "origin_myth", "vocalization", "fear_triggers", "anatomy", "weather_affinity", "migration", "notes"];
  const filled = keys.filter(k => { const v = c[k]; return Array.isArray(v) ? v.length > 0 : typeof v === "object" && v ? Object.keys(v).length > 0 : v != null && v !== ""; }).length;
  return Math.round(filled / keys.length * 100);
}
function confusableWith(c) {
  return state.creatures.filter(o => o.species !== c.species && o.tier === c.tier && statSimilarity(c, o) > 0.96).slice(0, 3).map(o => o.species);
}
function strengthsWeaknessesText(c) {
  const dtypes = [...new Set((c.species_skills || []).map(s => (getSkill(s.skill_id) || {}).damage_types || []).flat())];
  const aff = state.trainingDefs.damage_affinities || {};
  const strong = dtypes.filter(t => ((aff[t] || {})[t] ?? 1) > 1 || Object.values(aff[t] || {}).some(v => v > 1));
  const defRow = Object.entries(c.defense_stats || {});
  const lowDef = defRow.sort((a, b) => Number(a[1]) - Number(b[1])).slice(0, 2).map(([k]) => k);
  return `Hits hardest with ${strong.length ? strong.join(" / ") : "basic attacks"}; weakest defenses are ${lowDef.join(" & ") || "even across the board"}.`;
}
function dietWebHtml(c) {
  const link = sp => getCreature(sp) ? `<button class="intel-link" data-jump="${escapeHtml(sp)}">${escapeHtml(displayName(getCreature(sp)))}</button>` : escapeHtml(sp);
  const dw = c.diet_web || {};
  return `<div class="text-[11px] text-slate-400">Prey: ${dw.prey?.length ? dw.prey.map(link).join(", ") : "—"} · Predators: ${dw.predators?.length ? dw.predators.map(link).join(", ") : "—"}</div>`;
}
function zRadarSvg(c) {
  const peers = state.creatures.filter(x => x.tier === c.tier);
  const mean = k => peers.reduce((sum, x) => sum + (Number((x.base_stats || {})[k]) || 0), 0) / Math.max(1, peers.length);
  const sd = k => { const m = mean(k); return Math.sqrt(peers.reduce((sum, x) => sum + ((Number((x.base_stats || {})[k]) || 0) - m) ** 2, 0) / Math.max(1, peers.length)) || 1; };
  const charts = [];
  RADAR_GROUPS.forEach(group => {
    const keys = group.keys, n = keys.length, size = 126, cx = 63, cy = 63, R = 32;
    const zs = keys.map(k => Math.max(-2.5, Math.min(2.5, ((Number((c.base_stats || {})[k]) || 0) - mean(k)) / sd(k))));
    const scale = Math.max(1, ...zs.map(z => Math.abs(z)));
    const pt = (i, z) => {
      const ang = (Math.PI * 2 * i / n) - Math.PI / 2, rr = (z + scale) / (2 * scale) * R;
      return [cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr];
    };
    const poly = zs.map((z, i) => pt(i, z).map(v => v.toFixed(1)).join(",")).join(" ");
    const rings = [0.25, 0.5, 0.75, 1].map(f => '<circle cx="' + cx + '" cy="' + cy + '" r="' + (R * f).toFixed(1) + '" fill="none" stroke="#263249" stroke-width="0.8"/>').join("");
    const axes = keys.map((k, i) => {
      const ang = (Math.PI * 2 * i / n) - Math.PI / 2;
      return '<line x1="' + cx + '" y1="' + cy + '" x2="' + (cx + Math.cos(ang) * R).toFixed(1) + '" y2="' + (cy + Math.sin(ang) * R).toFixed(1) + '" stroke="#334155" stroke-width="0.8"/>';
    }).join("");
    const labels = keys.map((k, i) => {
      const m = radarLabelMeta(i, n, cx, cy, R + 10);
      const label = k === "MaxHealth" ? "HP" : k === "MaxStamina" ? "Sta" : k === "MaxMana" ? "MP" : k === "MaxBlood" ? "Blood" : k === "MaxSoul" ? "Soul" : k === "MaxAura" ? "Aura" : k;
      return '<text x="' + m.x.toFixed(1) + '" y="' + (m.y + 2.5).toFixed(1) + '" text-anchor="' + m.anchor + '" font-size="7.5" fill="#94a3b8">' + label + '</text>';
    }).join("");
    const dots = zs.map((z, i) => {
      const p = pt(i, z);
      return '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="1.8" fill="#38bdf8"/>';
    }).join("");
    charts.push('<div class="radar-group-chart rounded-lg border border-[#273046] bg-[#0a0f19] p-1 min-w-0"><div class="text-center text-[10px] font-bold uppercase tracking-wide text-slate-300">' + group.label + '</div><svg viewBox="0 0 ' + size + ' ' + size + '" class="w-full h-auto" role="img" aria-label="' + group.label + ' tier z-score radar">' + rings + axes + '<circle cx="' + cx + '" cy="' + cy + '" r="1.8" fill="#64748b"/><polygon points="' + poly + '" fill="rgba(56,189,248,0.22)" stroke="#38bdf8" stroke-width="1.5"/>' + dots + labels + '</svg><div class="text-center text-[8px] text-slate-500">±' + scale.toFixed(1) + 'σ scale</div></div>');
  });
  return '<div class="radar-z-set space-y-1"><div class="text-[10px] text-slate-500">Deviation from tier peers · each group auto-scales independently</div><div class="grid grid-cols-3 gap-1.5">' + charts.join("") + '</div></div>';
}
function growthPreviewSvg(c) {
  const curves = { early: t => 1 - Math.pow(1 - t, 2), balanced: t => t, late: t => Math.pow(t, 2) };
  const f = curves[c.growth_curve] || curves.balanced;
  const w = 220, h = 70, pts = [];
  for (let lv = 1; lv <= 30; lv++) { const t = lv / 30; pts.push(`${(w * t).toFixed(1)},${(h - 6 - f(t) * (h - 14)).toFixed(1)}`); }
  const stages = [["juvenile", c.maturity_days || 20], ["adult", 0], ["elder", (c.life_expectancy_years || 50) * 365 * 0.7]];
  return `<svg width="${w}" height="${h}" class="mx-auto"><polyline points="${pts.join(" ")}" fill="none" stroke="#34d399" stroke-width="2" /><line x1="0" y1="${h - 6}" x2="${w}" y2="${h - 6}" stroke="#243050" /></svg><div class="text-[10px] text-slate-500 text-center">Growth curve: <b class="text-emerald-300">${c.growth_curve || "balanced"}</b> — matures at ~${c.maturity_days || 20}d, elder past ~${Math.round((c.life_expectancy_years || 50) * 365 * 0.7)}d</div>`;
}
function statHistoryReplay(c) {
  const hist = (state.history || {})[c.species] || [];
  if (hist.length < 2) return `<div class="text-[10px] text-slate-500">Edit this species a few times to build a replayable stat history (currently ${hist.length} snapshots).</div>`;
  const powers = hist.map(h => h.power ?? h.power_score ?? 0);
  const w = 220, h = 54, mx = Math.max(...powers, 1);
  const pts = powers.map((p, i) => `${(w * i / Math.max(1, powers.length - 1)).toFixed(1)},${(h - 6 - (p / mx) * (h - 12)).toFixed(1)}`).join(" ");
  return `<svg width="${w}" height="${h}" class="mx-auto"><polyline points="${pts}" fill="none" stroke="#fbbf24" stroke-width="2" /></svg><div class="text-[10px] text-slate-500 text-center">${hist.length} snapshots · power ${powers[0]} → ${powers[powers.length - 1]}</div>`;
}
function speciesIntelHtml(c) {
  const dv = derivedStats(c), ex = exposureScore(c), comp = completenessScore(c);
  const rep = c.reproduction || {}, tam = c.taming || {}, act = c.activity_budget || {}, voc = c.vocalization || {}, wthr = c.weather_affinity || {};
  const pop = Object.entries(c.population || {}).map(([r, v]) => `${escapeHtml((state.regions.find(x => x.region_id === r) || {}).name || r)}: ${v}`).join(", ") || "unknown";
  const tile = (label, val) => `<div class="bg-[#0d111a] border border-[#273046] rounded-lg p-2"><div class="text-[9px] uppercase tracking-wider text-slate-500">${label}</div><div class="text-[11px] text-slate-200">${val}</div></div>`;
  const iedit = (c, field, fallback = "?") => `<span contenteditable="true" data-inline-field="${field}" data-inline-species="${escapeHtml(c.species)}" title="Click to edit — saves on blur" class="cursor-text hover:bg-[#1a2233]/60 rounded px-0.5 -mx-0.5">${escapeHtml(String(c[field] ?? fallback))}</span>`;
  const chips = `<div class="flex flex-wrap gap-1.5 text-[10px]">
    <span class="px-2 py-0.5 rounded bg-[#182135] border border-[#2d3b59] text-slate-300">Role: <b class="text-sky-200">${escapeHtml(c.role || "striker")}</b></span>
    <span class="px-2 py-0.5 rounded bg-[#182135] border border-[#2d3b59] text-slate-300">Faction: <b class="text-violet-200">${escapeHtml(c.faction || "Unaligned")}</b></span>
    <span class="px-2 py-0.5 rounded bg-[#182135] border border-[#2d3b59] text-slate-300">Trade value: <b class="text-amber-200">${tradeValue(c)}</b></span>
    <span class="px-2 py-0.5 rounded bg-[#182135] border border-[#2d3b59] text-slate-300">Efficiency: <b class="text-emerald-200">${efficiencyScore(c)}</b> P/quota</span>
    <span class="px-2 py-0.5 rounded bg-[#182135] border border-[#2d3b59] text-slate-300">W-Percentile: <b class="text-sky-200">${weightedPercentile(c)}%</b></span>
    <span class="px-2 py-0.5 rounded bg-[#182135] border border-[#2d3b59] text-slate-300">Exposure: <b class="${ex.exposure > 40 ? "text-rose-300" : "text-emerald-200"}">${ex.exposure}</b></span>
    <span class="px-2 py-0.5 rounded bg-[#182135] border border-[#2d3b59] text-slate-300">Info completeness: <b class="${comp > 85 ? "text-emerald-200" : comp > 60 ? "text-amber-200" : "text-rose-300"}">${comp}%</b></span>
    <span class="px-2 py-0.5 rounded bg-[#182135] border border-[#2d3b59] text-slate-300">Stats: <b class="text-slate-400">${escapeHtml(c.stat_provenance || "estimated")}</b></span>
  </div>`;
  return `<div class="mt-3 pt-3 border-t border-[#273046] space-y-2" id="speciesIntel">
    <div class="font-semibold text-slate-100 text-xs uppercase tracking-wider">Species Intel</div>
    ${chips}
    <details class="bg-[#0d111a] border border-[#273046] rounded-xl p-2.5"><summary class="text-xs font-semibold text-sky-200 cursor-pointer">Ecology &amp; Life History</summary>
      <div class="grid grid-cols-2 sm:grid-cols-3 gap-1.5 mt-2">
        ${tile("Lifespan", `${iedit(c, "life_expectancy_years", "?")} yrs · matures ${iedit(c, "maturity_days", "?")}d`)}
        ${tile("Reproduction", `${escapeHtml(rep.season || "—")} · clutch ${rep.clutch_size ?? "?"} · ${rep.parental_care ? "parental" : "scatter"}`)}
        ${tile("Activity", `hunt ${act.hunt ?? "?"}% / rest ${act.rest ?? "?"}% · ${escapeHtml(act.active_hours || "—")}`)}
        ${tile("Territory", `${iedit(c, "territory_km2", "?")} km² · ${iedit(c, "altitude_band", "—")}`)}
        ${tile("Trainer difficulty", `${"\u2605".repeat(c.trainer_difficulty || 1)}${"\u2605".repeat(5 - (c.trainer_difficulty || 1))} (${iedit(c, "trainer_difficulty", "1")})`)}
        ${tile("Taming", `${escapeHtml(tam.method || "—")} (${escapeHtml(tam.item || "—")})`)}
        ${tile("Population", pop)}
        ${tile("Weather", `thrives: ${escapeHtml((wthr.thrives || []).join("/") || "—")} · weak: ${escapeHtml((wthr.weakened || []).join("/") || "—")}`)}
        ${tile("Stealth footprint", `${iedit(c, "stealth_footprint", "?")}/10`)}
        ${tile("Anatomy", escapeHtml((c.anatomy || []).join(", ") || "—"))}
        ${tile("Vocalization", `${escapeHtml(voc.language || "—")}${voc.pack_coordination ? " · coordinates" : ""}`)}
        ${tile("Pack size", iedit(c, "pack_size", "1"))}
        ${tile("Tool use", `${escapeHtml(c.tool_use?.capability || "—")} · <span title="${escapeHtml(c.tool_use?.notes || "")}">${escapeHtml(c.tool_use?.max_complexity || "—")}</span>`)}
      </div>
      <div class="mt-2 space-y-1 text-[11px] text-slate-400">
        <div><b class="text-slate-300">Diet web:</b> ${dietWebHtml(c)}</div>
        <div><b class="text-slate-300">Symbionts:</b> ${(c.symbionts || []).map(s => `${escapeHtml(s.species)} (${escapeHtml(s.effect)})`).join("; ") || "none known"}</div>
        <div><b class="text-slate-300">Rivals:</b> ${(c.rivals || []).map(r => getCreature(r) ? `<button class="intel-link" data-jump="${escapeHtml(r)}">${escapeHtml(displayName(getCreature(r)))}</button>` : escapeHtml(r)).join(", ") || "none"}</div>
        <div><b class="text-slate-300">Fear triggers:</b> ${escapeHtml((c.fear_triggers || []).join("; ") || "—")}</div>
        <div><b class="text-slate-300">Combos:</b> ${(c.combo_with || []).map(k => `<b class="text-amber-200">${escapeHtml(k.species)}</b> — ${escapeHtml(k.effect)}`).join("; ") || "none"}</div>
      </div>
    </details>
    <details class="bg-[#0d111a] border border-[#273046] rounded-xl p-2.5"><summary class="text-xs font-semibold text-violet-200 cursor-pointer">Lore, Rumors &amp; Named Specimens</summary>
      <div class="mt-2 space-y-1 text-[11px] text-slate-400">
        <div><b class="text-slate-300">Origin myth:</b> ${escapeHtml(c.origin_myth || "—")}</div>
        <div><b class="text-slate-300">Rumors:</b> ${(c.rumors || []).map(r => `<div class="italic">&ldquo;${escapeHtml(r)}&rdquo;</div>`).join("") || "—"}</div>
        <div><b class="text-slate-300">Named specimens:</b> ${(c.named_specimens || []).map(s => `<b class="text-amber-200">${escapeHtml(s.name)}</b> — ${escapeHtml(s.note)}`).join("<br>") || "—"}</div>
        <div><b class="text-slate-300">Normal Titles:</b> ${titlesEligibleForSpecies(c.species).filter(t=>!t.hidden).map(t=>escapeHtml(t.name)).join(", ")||"No public titles defined"} · <button id="btnSpeciesTitles" class="text-violet-300 underline">Manage specimen titles (${state.specimenRecords.filter(r=>r.species===c.species).length} tracked)</button></div>
        <div><b class="text-slate-300">Strengths &amp; weaknesses:</b> ${escapeHtml(strengthsWeaknessesText(c))}</div>
        <div><b class="text-slate-300">Confusable with:</b> ${confusableWith(c).map(sp => `<button class="intel-link" data-jump="${escapeHtml(sp)}">${escapeHtml(displayName(getCreature(sp)))}</button>`).join(", ") || "distinctive"}</div>
      </div>
    </details>
    <details class="bg-[#0d111a] border border-[#273046] rounded-xl p-2.5"><summary class="text-xs font-semibold text-emerald-200 cursor-pointer">Derived Stats &amp; Shapes</summary>
      <div class="grid grid-cols-4 gap-1.5 mt-2 text-center">
        ${tile("Crit", dv.crit + "%")}${tile("Dodge", dv.dodge + "%")}${tile("Block", dv.block)}${tile("Initiative", dv.initiative)}
      </div>
      <div class="grid grid-cols-1 gap-2 mt-2">${zRadarSvg(c)}${growthPreviewSvg(c)}</div>
      <div class="mt-1">${statHistoryReplay(c)}</div>
      <details class="mt-1 text-[11px] text-slate-400"><summary class="cursor-pointer">Power score decomposition</summary>
        <div class="mt-1 font-mono">${POWER_COEFF.statSum} &times; stat-sum (${coreStatSum(c)}) + ${POWER_COEFF.pools} &times; pools/10 + ${POWER_COEFF.defMean} &times; def-mean (${Math.round(Object.values(c.defense_stats || {}).reduce((a, b) => a + Number(b || 0), 0) / Math.max(1, Object.keys(c.defense_stats || {}).length))}) = <b class="text-amber-200">P${powerScore(c)}</b><br>Soft caps: stats past 2&times; the roster median count at half value in duels (see deep duel).</div>
      </details>
    </details>
    <div class="flex flex-wrap gap-1.5">
      <button id="btnAllocate" class="px-2.5 py-1 rounded-lg text-[11px] bg-sky-500/20 border border-sky-400/40 text-sky-200 font-semibold">Stat Allocator</button>
      <button id="btnResourceRules" class="px-2.5 py-1 rounded-lg text-[11px] bg-rose-500/20 border border-rose-400/40 text-rose-200 font-semibold">Resource Rules</button>
      <button id="btnRollIv" class="px-2.5 py-1 rounded-lg text-[11px] bg-violet-500/20 border border-violet-400/40 text-violet-200 font-semibold" title="Roll per-specimen individual values (±5%)">Roll Specimen IVs</button>
      <button id="btnBondWith" class="px-2.5 py-1 rounded-lg text-[11px] bg-amber-500/20 border border-amber-400/40 text-amber-200 font-semibold">Pair-Bond With&hellip;</button>
      <button id="btnDeepDuel" class="px-2.5 py-1 rounded-lg text-[11px] bg-rose-500/20 border border-rose-400/40 text-rose-200 font-semibold">Deep Duel vs&hellip;</button>
    </div>
  </div>`;
}
function bindSpeciesIntel(container, c) {
  container.querySelectorAll(".intel-link[data-jump]").forEach(b => b.addEventListener("click", () => selectSpecies(b.dataset.jump)));
  const al = container.querySelector("#btnAllocate"); if (al) al.addEventListener("click", () => openAllocatorModal(c));
  const rr = container.querySelector("#btnResourceRules"); if (rr) rr.addEventListener("click", () => openResourceRulesModal(c));
  const iv = container.querySelector("#btnRollIv"); if (iv) iv.addEventListener("click", () => {
    const mods = {}; Object.keys(c.base_stats || {}).forEach(k => { mods[k] = +(0.95 + Math.random() * 0.1).toFixed(3); });
    state.specimens = state.specimens || {}; state.specimens[c.species] = mods; saveStateLocal();
    showToast(`Specimen IVs rolled for ${displayName(c)}: ${Object.entries(mods).map(([k, v]) => `${k}×${v}`).join(", ")}`, "success");
  });
  const bw = container.querySelector("#btnBondWith"); if (bw) bw.addEventListener("click", openBondModal);
  const dd = container.querySelector("#btnDeepDuel"); if (dd) dd.addEventListener("click", openDeepDuelModal);
  const titleBtn = container.querySelector("#btnSpeciesTitles"); if (titleBtn) titleBtn.addEventListener("click",()=>openTitleStudioModal("specimens"));
}
// --- deep duel (stamina, mana, initiative, status, soft caps, interactions) ---
const deepDuelCore = (window.ASCEND_BATTLE && window.ASCEND_BATTLE.createDeepDuel) ? window.ASCEND_BATTLE.createDeepDuel({
  effStat: (c, k) => effStat(k, Math.round((Number((c.base_stats || {})[k]) || 0) * ((state.specimens || {})[c.species]?.[k] || 1))),
  initiativeOf: c => derivedStats(c).initiative,
  offensiveRating,
  skillDamageTypes: c => (c.species_skills || []).map(s => (getSkill(s.skill_id) || {}).damage_types || []).flat(),
  skillResourceCosts: c => (c.species_skills || []).map(s => { const skill = getSkill(s.skill_id); return skill && skill.activation !== "Passive" && skill.resource_cost ? { name: skill.name, cost: skill.resource_cost, base_power: skill.base_power || 0 } : null; }).filter(Boolean),
  factionStance: (fa, fb) => (state.trainingDefs.faction_matrix || {})[fa]?.[fb],
  random: Math.random
}) : null;
function deepDuel(a, b, opts = {}) { return deepDuelCore(a, b, opts); }
function openDeepDuelModal() {
  const a = getCreature(state.selectedSpecies) || state.creatures[0];
  const opts = state.creatures.map(c => `<option value="${escapeHtml(c.species)}">${primeExampleMark(c)}${escapeHtml(displayName(c))}</option>`).join("");
  openModal(`Deep Duel — ${escapeHtml(displayName(a))}`, `
    <div class="flex flex-wrap gap-2 items-end text-xs">
      <select id="ddFoe" class="px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-200">${opts}</select>
      <button id="btnDdRun" class="px-2.5 py-1.5 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-200 font-semibold">Fight (30 turns max)</button>
      <button id="btnDdLog" class="px-2.5 py-1.5 rounded-lg bg-[#161c2c] border border-[#2f3b56] text-slate-300 hover:border-amber-400/50 transition" title="Download the last fight's turn-by-turn log as markdown">Download log</button>
    </div>
    <div class="flex flex-wrap gap-3 text-[11px] text-slate-300">
      ${["pack", "rivalry", "factions", "bond", "herd", "crossTier"].map(k => `<label class="flex items-center gap-1"><input type="checkbox" id="dd_${k}" checked/> ${k}</label>`).join("")}
      <label class="flex items-center gap-1"><input type="checkbox" id="dd_homeTurf"/> home turf</label>
      <select id="ddEnv" class="px-1.5 py-0.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-200" title="Arena climate — home turf bonus goes to the fighter whose zone matches"><option value="">arena: none</option>${[...new Set(state.creatures.map(c => (c.climate || {}).zone).filter(Boolean))].map(z => `<option>${escapeHtml(z)}</option>`).join("")}</select>
    </div>
    <pre id="ddOut" class="bg-[#0b0d12] border border-[#273046] rounded-xl p-3 text-[11px] text-slate-200 whitespace-pre-wrap">Pick a foe and fight. Uses stamina + mana economy, initiative, statuses (poison/burn/freeze/curse, now with durations), soft-capped stats, pack/rival/faction/bond modifiers and a cross-tier underdog bonus.</pre>`);
  loader.$("btnDdRun").addEventListener("click", () => {
    const b = getCreature(loader.$("ddFoe").value); if (!b) return;
    const o = {}; ["pack", "rivalry", "factions", "bond", "herd", "crossTier"].forEach(k => o[k] = loader.$("dd_" + k).checked);
    if (loader.$("dd_homeTurf").checked) { o.homeTurf = true; o.environment = loader.$("ddEnv").value; }
    const r = deepDuel(a, b, o);
    openDeepDuelModal.lastResult = { a, b, o, r };
    loader.$("ddOut").textContent = `WINNER: ${r.winner}${r.stalemate ? " (stalemate after 30 turns — resolved by HP ratio)" : ""}\n${a.species}: ${r.hpA} HP left\n${b.species}: ${r.hpB} HP left\n\nFast estimate says ${duelEstimate(a, b)}% for ${a.species}; deep duel adds stamina/mana attrition, initiative, statuses and interaction modifiers.\n\n${r.log.join("\n")}`;
  });
  loader.$("btnDdLog").addEventListener("click", () => {
    const last = openDeepDuelModal.lastResult;
    if (!last) { showToast("Fight a duel first — the log records the last battle.", "info"); return; }
    const { a: la, b: lb, o, r } = last;
    const lines = [
      `## Deep Duel — ${la.species} vs ${lb.species}`, "",
      `- winner: **${r.winner}**`,
      `- ${la.species}: ${r.hpA} HP left · ${lb.species}: ${r.hpB} HP left`,
      `- modifiers: ${Object.entries(o).filter(([, v]) => v).map(([k]) => k).join(", ") || "none"}`,
      `- fast estimate: ${duelEstimate(la, lb)}% for ${la.species}`, "",
      "### Combat log", "",
      "```", ...r.log, "```"
    ];
    downloadText(`deep_duel_${la.species}_vs_${lb.species}.md`.replace(/\s+/g, "_"), lines.join("\n"));
    showToast("Duel log downloaded.", "success");
  });
}
function openBondModal() {
  const a = getCreature(state.selectedSpecies); if (!a) return;
  const candidates = state.creatures.filter(c => c.species !== a.species);
  openModal(`Pair-Bond — ${escapeHtml(displayName(a))}`, `
    <div class="text-xs text-slate-400 mb-2">Bonded duos fight with +8% effectiveness together and coordinate better in the team builder. Both entries store the bond.</div>
    <select id="bondSp" class="w-full px-2 py-1.5 rounded-lg bg-[#0b0d12] border border-[#2d3852] text-slate-200 text-xs">${candidates.map(c => `<option value="${escapeHtml(c.species)}">${escapeHtml(displayName(c))} ${c.pair_bond ? "(already bonded to " + escapeHtml(c.pair_bond) + ")" : ""}</option>`).join("")}</select>
    <div class="flex justify-end gap-2 mt-2"><button id="btnBondConfirm" class="px-4 py-1.5 rounded-lg bg-amber-500/25 border border-amber-400/50 text-amber-100 text-xs font-semibold">Form Bond</button></div>`);
  loader.$("btnBondConfirm").addEventListener("click", () => {
    const b = getCreature(loader.$("bondSp").value); if (!b) return;
    pushUndoSnapshot("Pair Bond");
    a.pair_bond = b.species; b.pair_bond = a.species;
    saveStateLocal(); closeModal(); renderAll(); showToast(`${displayName(a)} and ${displayName(b)} are now pair-bonded.`, "success");
  });
}
function openResourceRulesModal(c) {
  c.resource_rules = c.resource_rules || {};
  openModal('Resource Rules — ' + escapeHtml(displayName(c)), `<p class="text-xs text-slate-400 mb-2">Edit species-specific Blood hunger, Soul, and Aura settings as JSON.</p><textarea id="rrJson" rows="18" class="w-full font-mono text-xs p-2 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100"></textarea><button id="btnSaveResourceRules" class="mt-2 px-4 py-1.5 rounded-lg bg-rose-500/25 border border-rose-400/50 text-rose-100 text-xs">Save Rules</button>`);
  loader.$('rrJson').value = JSON.stringify(c.resource_rules, null, 2);
  loader.$('btnSaveResourceRules').addEventListener('click', () => { let v; try { v=JSON.parse(loader.$('rrJson').value || '{}'); } catch(e) { showToast('Invalid JSON: '+e.message,'error'); return; } if(!v || typeof v!=='object' || Array.isArray(v)){showToast('Rules must be an object.','error');return;} pushUndoSnapshot('Edit Resource Rules'); c.resource_rules=v; saveStateLocal(); closeModal(); renderAll(); showToast('Resource rules saved.','success'); });
}
function openAllocatorModal(c) {
  // Always expose the complete ASCEND stat sheet; absent species keys are valid zero-value stats.
  const keys = ALL_STAT_KEYS;
  const sliders = keys.map(k => `<div><label class="block text-[10px] text-slate-400">${k}: <span id="al_${k}v">${c.base_stats[k]}</span></label><div class="flex items-center gap-1.5"><input id="al_${k}" type="range" min="0" max="${Math.max(60, Math.ceil((Number(c.base_stats[k]) || 0) * 2))}" value="${Number(c.base_stats[k]) || 0}" class="w-full" /><input id="al_${k}n" type="number" min="0" max="255" value="${Number(c.base_stats[k]) || 0}" class="w-16 px-1.5 py-0.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100 text-xs" aria-label="${k} exact value" /></div></div>`).join("");
  openModal(`Stat Allocator — ${escapeHtml(displayName(c))}`, `
    <div class="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">${sliders}</div>
    <div id="alOut" class="text-xs text-slate-300 mt-2"></div>
    <div class="text-[10px] text-slate-500 mt-1">Soft cap: any stat pushed past 2&times; the roster median counts at half value in deep duels — the slider max is 2&times; the current value.</div>
    <div class="flex justify-end gap-2 mt-2"><button id="btnAlApply" class="px-4 py-1.5 rounded-lg bg-sky-500/25 border border-sky-400/50 text-sky-100 text-xs font-semibold">Apply (undoable)</button></div>`);
  const upd = () => {
    const nb = {}; keys.forEach(k => { nb[k] = Number(loader.$("al_" + k).value); loader.$("al_" + k + "v").textContent = nb[k]; const num = loader.$("al_" + k + "n"); if (num && document.activeElement !== num) num.value = nb[k]; });
    const after = powerScore({ ...c, base_stats: nb });
    const z = tierZ({ ...c, base_stats: nb }) || { off: 0 };
    loader.$("alOut").innerHTML = `Power: P${powerScore(c)} &rarr; <b class="text-amber-200">P${after}</b> · tier-Z offense: <b class="${(z.off || 0) > 1 ? "text-rose-300" : "text-emerald-200"}">${z.off ?? 0}</b> · duel% vs tier mean: ${duelEstimate({ ...c, base_stats: nb }, tierMeanCreature(c.tier) || c)}%`;
  };
  keys.forEach(k => {
    loader.$("al_" + k).addEventListener("input", upd);
    loader.$("al_" + k + "n").addEventListener("input", () => {
      const v = Math.min(255, Math.max(0, Number(loader.$("al_" + k + "n").value) || 0));
      const slider = loader.$("al_" + k);
      slider.value = v;
      if (Number(slider.max) < v) slider.max = v;
      upd();
    });
  });
  upd();
  loader.$("btnAlApply").addEventListener("click", () => {
    pushUndoSnapshot("Allocate Stats");
    keys.forEach(k => { c.base_stats[k] = Number(loader.$("al_" + k).value); });
    saveStateLocal(); closeModal(); renderAll(); showToast("Stats applied.", "success");
  });
}
function openBookmarksDrawer() {
  const starred = state.creatures.filter(c => c.starred);
  openModal("Bookmarks", `
    <div class="space-y-1.5 text-xs">${starred.length ? starred.map(c => `<div class="flex items-center gap-2 bg-[#0b0e17] border border-[#273046] rounded-lg px-2.5 py-1.5"><span class="flex-1">${escapeHtml(displayName(c))} <span class="text-slate-500">T${c.tier}</span></span><button data-bmjump="${escapeHtml(c.species)}" class="px-2 py-0.5 rounded bg-sky-500/20 border border-sky-400/40 text-sky-200">Jump</button><button data-bmun="${escapeHtml(c.species)}" class="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-400/40 text-rose-200">Unstar</button></div>`).join("") : '<div class="text-slate-500">No bookmarks — right-click a node and choose Star.</div>'}</div>`);
  loader.$("modalBody").querySelectorAll("[data-bmjump]").forEach(b => b.addEventListener("click", () => { closeModal(); selectSpecies(b.dataset.bmjump); }));
  loader.$("modalBody").querySelectorAll("[data-bmun]").forEach(b => b.addEventListener("click", () => { const c = getCreature(b.dataset.bmun); if (c) { c.starred = false; saveStateLocal(); renderAll(); } closeModal(); openBookmarksDrawer(); }));
}
function relaxLayout() {
  const sps = Object.keys(state.nodePositions);
  const children = {}; state.evolutions.forEach(e => { (children[e.source_species] = children[e.source_species] || []).push(e.target_species); });
  for (let iter = 0; iter < 60; iter++) {
    sps.forEach(a => {
      const pa = state.nodePositions[a]; if (!pa) return;
      sps.forEach(b => {
        if (a === b) return; const pb = state.nodePositions[b]; if (!pb) return;
        const dx = pa.x - pb.x, dy = pa.y - pb.y, d2 = dx * dx + dy * dy || 1;
        if (d2 < 210 * 210) { const f = 1.2 / Math.sqrt(d2); pa.x += dx * f; pa.y += dy * f; }
      });
      (children[a] || []).forEach(t => { const pt = state.nodePositions[t]; if (!pt) return; pa.x += (pt.x - 214 - pa.x) * 0.03; pa.y += (pt.y - pa.y) * 0.02; });
    });
  }
  sps.forEach(s => { const p = state.nodePositions[s]; p.x = Math.round(p.x); p.y = Math.round(p.y); });
  saveStateLocal(); renderWeb(); showToast("Layout relaxed — siblings spread, lineages pulled together.", "success");
}
function layoutTierShelves() {
  const byTier = {};
  state.creatures.forEach(c => { (byTier[Number(c.tier) || 1] = byTier[Number(c.tier) || 1] || []).push(c.species); });
  Object.keys(byTier).map(Number).sort((a, b) => a - b).forEach(t => {
    byTier[t].forEach((sp, i) => { state.nodePositions[sp] = { x: 60 + i * 250, y: 60 + (t - 1) * 190 }; });
  });
  saveStateLocal(); renderWeb(); showToast("Tier shelves layout applied.", "success");
}
function layoutRankLadder() {
  const R = window.ASCEND_RULES;
  const grid = {};
  state.creatures.forEach(c => {
    const n = R.normalizeDangerRank(c.danger_rank);
    const key = `${n.rank}|${n.band}`;
    (grid[key] = grid[key] || []).push(c.species);
  });
  R.DANGER_RANKS.forEach((rank, ri) => {
    R.DANGER_BANDS.forEach((band, bi) => {
      const sps = (grid[`${rank}|${band}`] || []).sort((a, b) => powerScore(getCreature(a)) - powerScore(getCreature(b)));
      sps.forEach((sp, i) => { state.nodePositions[sp] = { x: 60 + ri * 1300 + (i % 5) * 250, y: 60 + bi * 190 + Math.floor(i / 5) * 130 }; });
    });
  });
  saveStateLocal(); renderWeb(); showToast("Rank ladder layout applied — columns F→SS, Low/Mid/High rows, sorted by power.", "success");
}
function layoutPowerAxis() {
  const sorted = [...state.creatures].sort((a, b) => powerScore(a) - powerScore(b));
  const pmin = sorted.length ? powerScore(sorted[0]) : 0, pmax = sorted.length ? powerScore(sorted[sorted.length - 1]) : 1;
  const span = Math.max(1200, sorted.length * 260);
  const lanes = 4;
  const laneNext = new Array(lanes).fill(-Infinity);
  sorted.forEach((c, i) => {
    const t = (powerScore(c) - pmin) / ((pmax - pmin) || 1);
    const lane = i % lanes;
    let x = 60 + t * (span - 164);
    x = Math.max(x, laneNext[lane] + 20);
    laneNext[lane] = x + 164;
    state.nodePositions[c.species] = { x: Math.round(x), y: 60 + lane * 160 };
  });
  saveStateLocal(); renderWeb(); showToast("Power axis layout applied — weakest left, strongest right.", "success");
}
function layoutByRegion() {
  const byRegion = {};
  state.creatures.forEach(c => { const r = (c.region_ids || [])[0] || "everywhere"; (byRegion[r] = byRegion[r] || []).push(c.species); });
  Object.entries(byRegion).forEach(([r, sps], ri) => {
    sps.forEach((sp, i) => { state.nodePositions[sp] = { x: 60 + (ri % 4) * 1300 + (i % 5) * 250, y: 60 + Math.floor(ri / 4) * 700 + Math.floor(i / 5) * 130 }; });
  });
  saveStateLocal(); renderWeb(); showToast("Region clusters layout applied.", "success");
}
function layoutRadial() {
  const roots = getAllRoots(); const cx = 1800, cy = 1500;
  roots.forEach((r, ri) => {
    const ang = (2 * Math.PI * ri) / Math.max(1, roots.length);
    const descend = sp => { const arr = [sp]; (getOutgoingPaths(sp).map(e => e.target_species)).forEach(t => arr.push(...descend(t))); return arr; };
    const members = descend(r);
    members.forEach((sp, mi) => {
      const t = (mi + 1) / (members.length + 1);
      const rad = 200 + t * 900;
      state.nodePositions[sp] = { x: Math.round(cx + rad * Math.cos(ang + (t - 0.5) * 0.5)), y: Math.round(cy + rad * Math.sin(ang + (t - 0.5) * 0.5)) };
    });
  });
  saveStateLocal(); renderWeb(); showToast("Radial lineage layout applied.", "success");
}
function posterSvg() {
  const parts = [`<svg xmlns="http://www.w3.org/2000/svg" width="4000" height="3000"><rect width="4000" height="3000" fill="#0b0d12"/>`];
  state.regions.forEach(r => { const nodes = state.creatures.filter(c => (c.region_ids || []).includes(r.region_id)).map(c => state.nodePositions[c.species]).filter(Boolean); if (!nodes.length) return; const x0 = Math.min(...nodes.map(p => p.x)) - 30, y0 = Math.min(...nodes.map(p => p.y)) - 30, x1 = Math.max(...nodes.map(p => p.x + 164)) + 30, y1 = Math.max(...nodes.map(p => p.y + 74)) + 30; parts.push(`<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="none" stroke="#334155" stroke-dasharray="6 5" rx="20"/><text x="${x0 + 14}" y="${y0 - 8}" fill="#64748b" font-size="22">${escapeHtml(r.name)}</text>`); });
  state.evolutions.forEach(e => { const p1 = state.nodePositions[e.source_species], p2 = state.nodePositions[e.target_species]; if (p1 && p2) parts.push(`<line x1="${p1.x + 164}" y1="${p1.y + 37}" x2="${p2.x}" y2="${p2.y + 37}" stroke="#475569" stroke-width="2"/>`); });
  state.creatures.forEach(c => { const p = state.nodePositions[c.species]; if (p) parts.push(`<rect x="${p.x}" y="${p.y}" width="164" height="74" rx="12" fill="#151b29" stroke="#334155"/><text x="${p.x + 10}" y="${p.y + 28}" fill="#e2e8f0" font-size="15" font-weight="bold">${escapeHtml(displayName(c))}</text><text x="${p.x + 10}" y="${p.y + 50}" fill="#94a3b8" font-size="12">T${c.tier} · P${powerScore(c)} · ${escapeHtml(c.rarity)}</text>`); });
  parts.push(`<text x="60" y="2960" fill="#f59e0b" font-size="30" font-weight="bold">ASCEND Bestiary — ${state.creatures.length} species · ${state.evolutions.length} paths</text></svg>`);
  downloadText("bestiary_poster.svg", parts.join(""));
  showToast("bestiary_poster.svg downloaded.", "success");
}
function interactionMatrixModal() {
  const a = getCreature(state.selectedSpecies) || state.creatures[0];
  const rows = state.creatures.filter(c => c.species !== a.species).map(c => {
    const duel = duelEstimate(a, c);
    const rival = (a.rivals || []).includes(c.species);
    const symb = (a.symbionts || []).some(s => s.species === c.species);
    const combo = (a.combo_with || []).some(k => k.species === c.species);
    const stance = ((state.trainingDefs.faction_matrix || {})[a.faction] || {})[c.faction] || "neutral";
    const cls = duel >= 65 ? "text-emerald-300" : duel <= 35 ? "text-rose-300" : "text-slate-300";
    return `<tr class="border-t border-[#1e2638]"><td class="px-2 py-1">${escapeHtml(displayName(c))}</td><td class="px-2 ${cls}">${duel}%</td><td class="px-2">${rival ? '<b class="text-rose-300">rival</b>' : ""}</td><td class="px-2">${symb ? '<b class="text-emerald-300">symbiont</b>' : ""}</td><td class="px-2">${combo ? '<b class="text-amber-200">combo</b>' : ""}</td><td class="px-2 ${stance === "hostile" ? "text-rose-300" : "text-slate-400"}">${escapeHtml(stance)}</td><td class="px-2 text-slate-500">${escapeHtml(c.faction || "Unaligned")}</td></tr>`;
  }).join("");
  openModal(`Interaction Matrix — ${escapeHtml(displayName(a))}`, `<div class="overflow-x-auto max-h-[60vh]"><table class="text-xs w-full text-left"><thead><tr class="text-slate-400"><th class="px-2 py-1">Species</th><th class="px-2">Duel %</th><th class="px-2">Rival</th><th class="px-2">Symbiosis</th><th class="px-2">Combo</th><th class="px-2">Stance</th><th class="px-2">Faction</th></tr></thead><tbody>${rows}</tbody></table></div>`);
}
function openEcosystemLab() {
  // keystone, ecosystem pressure, migration collisions, territory capture, invasion, champions
  const predatorsOf = sp => state.creatures.filter(c => (c.diet_web || {}).predators?.includes(sp));
  const keystones = state.creatures.filter(c => { const preds = predatorsOf(c.species); return preds.length >= 2 && (c.diet_web || {}).prey?.length; }).slice(0, 6);
  const press = {};
  state.creatures.forEach(c => { const r = (c.region_ids || [])[0] || "everywhere"; const p = press[r] = press[r] || { pred: 0, prey: 0 }; if ((c.diet_web || {}).predators?.length) p.prey++; if ((c.diet_web || {}).prey?.length) p.pred++; });
  const pressures = Object.entries(press).map(([r, p]) => ({ r, ratio: p.prey / Math.max(1, p.pred) })).sort((a, b) => a.ratio - b.ratio);
  const winter = {};
  state.creatures.forEach(c => { const z = (c.migration || {}).winter || "Any climate"; (winter[z] = winter[z] || []).push(c); });
  const collisions = Object.entries(winter).filter(([z, cs]) => cs.length >= 6).map(([z, cs]) => ({ z, pairs: Math.floor(cs.length * (cs.length - 1) / 2), n: cs.length }));
  const regionControl = {};
  state.regions.forEach(r => { regionControl[r.region_id] = { name: r.name, champ: null, champP: 0 }; });
  state.creatures.forEach(c => { (c.region_ids || []).forEach(rid => { const rc = regionControl[rid]; if (rc && powerScore(c) > rc.champP) { rc.champ = c; rc.champP = powerScore(c); } }); });
  openModal("Ecosystem Lab", `
    <div class="space-y-3 text-xs">
      <div class="bg-[#0d111a] border border-[#273046] rounded-xl p-3">
        <div class="font-semibold text-amber-200 uppercase mb-1">Keystone Species</div>
        <div class="text-slate-400 mb-1">Species that 2+ predators feed on — removing one starves the chain.</div>
        ${keystones.length ? keystones.map(c => `<div class="flex justify-between text-slate-300"><span>${escapeHtml(displayName(c))}</span><span class="text-slate-500">${predatorsOf(c.species).length} predators rely on it</span></div>`).join("") : '<div class="text-slate-500">No keystone pressures detected.</div>'}
      </div>
      <div class="bg-[#0d111a] border border-[#273046] rounded-xl p-3">
        <div class="font-semibold text-rose-200 uppercase mb-1">Ecosystem Pressure (predator:prey ratio)</div>
        ${pressures.map(p => `<div class="flex justify-between ${p.ratio < 0.5 ? "text-rose-300" : "text-slate-300"}"><span>${escapeHtml((state.regions.find(x => x.region_id === p.r) || {}).name || p.r)}</span><span>${p.ratio.toFixed(2)} ${p.ratio < 0.5 ? "— collapsing: too few prey" : ""}</span></div>`).join("")}
      </div>
      <div class="bg-[#0d111a] border border-[#273046] rounded-xl p-3">
        <div class="font-semibold text-sky-200 uppercase mb-1">Winter Migration Collisions</div>
        ${collisions.map(c => `<div class="flex justify-between text-slate-300"><span>${escapeHtml(c.z)}</span><span>${c.n} species share this winter zone → ~${c.pairs} potential encounters</span></div>`).join("")}
      </div>
      <div class="bg-[#0d111a] border border-[#273046] rounded-xl p-3">
        <div class="font-semibold text-violet-200 uppercase mb-1">Regional Champions</div>
        ${Object.values(regionControl).filter(r => r.champ).map(r => `<div class="flex justify-between text-slate-300"><span>${escapeHtml(r.name)}</span><span><b class="text-amber-200">${escapeHtml(displayName(r.champ))}</b> P${r.champP}</span></div>`).join("")}
        <div class="text-slate-500 mt-1">Challengers must beat the champion's stat profile — use Deep Duel to test a challenger.</div>
      </div>
      <div class="bg-[#0d111a] border border-[#273046] rounded-xl p-3 space-y-2">
        <div class="font-semibold text-emerald-200 uppercase">Invasion Sandbox (preview only)</div>
        <div class="flex gap-1.5 items-end">
          <select id="invSp" class="px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-200">${state.creatures.map(c => `<option value="${escapeHtml(c.species)}">${primeExampleMark(c)}${escapeHtml(displayName(c))}</option>`).join("")}</select>
          <select id="invRg" class="px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-200">${state.regions.map(r => `<option value="${escapeHtml(r.region_id)}">${escapeHtml(r.name)}</option>`).join("")}</select>
          <button id="btnInvRun" class="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-semibold">Simulate Invasion</button>
        </div>
        <div id="invOut" class="text-slate-300"></div>
      </div>
    </div>`);
  loader.$("btnInvRun").addEventListener("click", () => {
    const inv = getCreature(loader.$("invSp").value); if (!inv) return;
    const natives = state.creatures.filter(c => (c.region_ids || []).includes(loader.$("invRg").value) && c.species !== inv.species);
    const displaced = natives.filter(n => duelEstimate(inv, n) >= 65);
    loader.$("invOut").innerHTML = natives.length ? `<div class="text-emerald-300">${escapeHtml(displayName(inv))} would displace ${displaced.length}/${natives.length} natives:</div><div class="text-slate-400">${displaced.map(n => escapeHtml(displayName(n))).join(", ") || "no native loses to it directly"}</div>` : "<div class='text-slate-500'>Region has no native species data.</div>";
  });
}

// =========================================================================
// UX: command palette, batch import, column view, history ring, themes,
// field guide, shareable snapshot, changelog, onboarding tour (#41-#50)
// =========================================================================
const COMMANDS = () => [
  { label: "Go: Evolution Web", fn: () => { state.viewMode = "web"; renderAll(); } },
  { label: "Go: Codex Book", fn: () => { state.viewMode = "codex"; renderAll(); } },
  { label: "Go: Skills", fn: () => { state.viewMode = "skills"; renderAll(); } },
  { label: "Go: Equipment", fn: () => { state.viewMode = "equip"; renderAll(); } },
  { label: "Go: Fallen Gallery", fn: () => { state.viewMode = "fallen"; renderAll(); } },
  { label: "Open: Stat Analytics", fn: openAnalyticsModal },
  { label: "Open: Play Tools", fn: openPlayToolsModal },
  { label: "Open: Balance Lab", fn: openBalanceLabModal },
  { label: "Open: Training Data Studio", fn: openTrainingDataModal },
  { label: "Open: Evolution Simulator", fn: openSimulatorModal },
  { label: "Open: Data Health Lint", fn: openLintModal },
  { label: "Open: Export Center", fn: openExportCenterModal },
  { label: "Open: Autosave History", fn: openAutosaveHistoryModal },
  { label: "Open: Column Lineage View", fn: openColumnViewModal },
  { label: "Open: Camera Presets", fn: openCameraPresetsModal },
  { label: "Toggle: Env Overlay", fn: () => loader.$("btnEnvOverlay").click() },
  { label: "Toggle: Diff View", fn: () => loader.$("btnDiffView").click() },
  { label: "Toggle: Focus Lineage", fn: () => loader.$("btnFocusLineage").click() },
  { label: "Fit Web to Screen", fn: fitToScreen },
  { label: "Cycle Theme", fn: () => loader.$("btnThemeToggle").click() },
  { label: "New Creature", fn: openNewCreatureModal },
  { label: "Bulk Edit", fn: openBulkEditModal },
  { label: "Start Onboarding Tour", fn: startTour },
  ...state.creatures.map(c => ({ label: `Species: ${c.species} (T${c.tier} · ${c.rarity})`, fn: () => { state.viewMode = "web"; selectSpecies(c.species); } })),
  ...state.skills.map(s => ({ label: `Skill: ${s.name} (${s.activation})`, fn: () => { closeModal(); jumpToSkill(s.skill_id); } })),
  ...state.evolutions.map(e => ({ label: `Path: ${e.source_species} → ${e.target_species}`, fn: () => { state.viewMode = "web"; selectSpecies(e.source_species); const inc = getIncomingPaths(e.source_species); const i = inc.findIndex(p => p.node_id === e.node_id); if (i >= 0) { state.selectedPathIndex = i; renderAll(); } } })),
];
function openCommandPalette() {
  const old = document.getElementById("cmdPalette");
  if (old) { old.remove(); return; }
  const returnFocus = document.activeElement;
  const pal = document.createElement("div");
  pal.id = "cmdPalette";
  pal.setAttribute("role", "dialog");
  pal.setAttribute("aria-modal", "true");
  pal.setAttribute("aria-label", "Command palette");
  pal.innerHTML = '<div class="cmd-box"><input id="cmdInput" type="text" placeholder="Type a command..." aria-label="Search commands" aria-autocomplete="list" aria-controls="cmdList" /><div id="cmdList" role="listbox" aria-label="Commands"></div></div>';
  document.body.appendChild(pal);

  const inp = pal.querySelector("#cmdInput");
  const list = pal.querySelector("#cmdList");
  let matches = [];
  let activeIndex = 0;
  const close = restoreFocus => {
    pal.remove();
    if (restoreFocus && returnFocus && returnFocus.isConnected && typeof returnFocus.focus === "function") returnFocus.focus();
  };
  const run = command => {
    close(false);
    if (command && typeof command.fn === "function") command.fn();
  };
  const setActive = index => {
    if (!matches.length) {
      inp.removeAttribute("aria-activedescendant");
      activeIndex = 0;
      return;
    }
    activeIndex = (index + matches.length) % matches.length;
    const options = list.querySelectorAll('[role="option"]');
    options.forEach((option, i) => {
      const selected = i === activeIndex;
      option.classList.toggle("cmd-active", selected);
      option.setAttribute("aria-selected", selected ? "true" : "false");
    });
    const active = options[activeIndex];
    if (active) {
      inp.setAttribute("aria-activedescendant", active.id);
      if (typeof active.scrollIntoView === "function") active.scrollIntoView({ block: "nearest" });
    }
  };
  const renderList = query => {
    const all = COMMANDS();
    matches = all.filter(command => command.label.toLowerCase().includes((query || "").toLowerCase()));
    activeIndex = 0;
    list.innerHTML = matches.map((command, i) =>
      '<button id="cmd-option-' + i + '" type="button" role="option" aria-selected="' + (i === 0 ? "true" : "false") + '" tabindex="-1" class="cmd-item ' + (i === 0 ? "cmd-active" : "") + '" data-i="' + all.indexOf(command) + '">' + escapeHtml(command.label) + '</button>'
    ).join("") || '<div class="cmd-item text-slate-500" role="status">No matching command</div>';
    list.querySelectorAll('[role="option"]').forEach((button, i) => {
      button.addEventListener("click", () => run(matches[i]));
    });
    setActive(0);
  };

  renderList("");
  inp.addEventListener("input", () => renderList(inp.value));
  inp.addEventListener("keydown", e => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close(true);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive(activeIndex + 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive(activeIndex - 1);
    } else if (e.key === "Home") {
      e.preventDefault();
      setActive(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActive(matches.length - 1);
    } else if (e.key === "Enter") {
      if (matches[activeIndex]) {
        e.preventDefault();
        run(matches[activeIndex]);
      }
    } else if (e.key === "Tab") {
      e.preventDefault();
      inp.focus();
    }
  });
  pal.addEventListener("click", e => {
    if (e.target === pal) close(true);
  });
  inp.focus();
}
function openColumnViewModal(startSp) {
  const roots = getAllRoots();
  const line = sp => { const chain = [], seen = new Set(); let cur = sp, g = 0; while (cur && !seen.has(cur) && g++ < 30) { seen.add(cur); chain.unshift(cur); cur = (getIncomingPaths(cur)[0] || {}).source_species; } return chain; };
  let lineage = line(startSp && getCreature(startSp) ? startSp : roots[0]);
  const render = () => {
    const root = lineage[0];
    const tiers = {};
    const collect = sp => { const c = getCreature(sp); if (!c) return; (tiers[Number(c.tier) || 1] = tiers[Number(c.tier) || 1] || []).push(sp); getOutgoingPaths(sp).map(e => e.target_species).filter(t => line(t)[0] === root).forEach(collect); };
    collect(root);
    openModal("Column Lineage View", `<div id="colWrap" class="flex gap-2 overflow-x-auto pb-2 text-xs">${Object.keys(tiers).map(Number).sort((a, b) => a - b).map(t => `<div class="min-w-[170px]"><div class="font-semibold text-amber-200 uppercase mb-1">Tier ${t}</div><div class="space-y-1">${tiers[t].map(sp => `<button data-colsp="${escapeHtml(sp)}" class="w-full text-left px-2 py-1.5 rounded-lg border ${sp === state.selectedSpecies ? "bg-amber-500/15 border-amber-400/50" : "bg-[#121725] border-[#222c42] hover:border-[#39496b]"}">${escapeHtml(displayName(getCreature(sp)))}</button>`).join("")}</div></div>`).join("")}</div><div class="text-[11px] text-slate-500 mt-1">Click a species to select it and re-column from there. Lineage: ${escapeHtml(root)}.</div>`);
    loader.$("modalBody").querySelectorAll("[data-colsp]").forEach(b => b.addEventListener("click", () => { const sp = b.dataset.colsp; selectSpecies(sp); lineage = line(sp); closeModal(); render(); }));
  };
  render();
}
function historyRingCap() { return Math.min(60, Math.max(3, Math.round(Number(state.historyCap)) || 15)); }
function pushHistoryRing() {
  try {
    state.historyRing = state.historyRing || [];
    state.historyRing.push({ at: new Date().toISOString(), creatures: JSON.parse(JSON.stringify(state.creatures)), evolutions: JSON.parse(JSON.stringify(state.evolutions)) });
    while (state.historyRing.length > historyRingCap()) state.historyRing.shift();
  } catch (e) {}
}
function openAutosaveHistoryModal() {
  let ring = state.historyRing || [];
  openModal("Autosave History", `
    <div class="flex items-center gap-2 text-xs text-slate-400 mb-2"><span>Rolling snapshots of the last saves (creatures + evolutions). Restore any point — undoable.</span><span class="ml-auto">Keep <input id="historyCapInput" type="number" min="3" max="60" value="${historyRingCap()}" class="w-14 px-1.5 py-0.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" /> snapshots</span><button id="btnClearHistoryRing" class="px-2 py-0.5 rounded bg-rose-500/15 border border-rose-400/30 text-rose-200">Clear</button></div>
    <div class="space-y-1.5 max-h-[55vh] overflow-y-auto">
      ${ring.slice().reverse().map((s, i) => `<div class="flex items-center gap-2 bg-[#0b0e17] border border-[#273046] rounded-lg px-2.5 py-1.5 text-xs"><span class="flex-1 text-slate-300">${new Date(s.at).toLocaleString()} <span class="text-slate-500">· ${s.creatures.length} species</span></span><button data-hr="${ring.length - 1 - i}" class="px-2 py-0.5 rounded bg-sky-500/20 border border-sky-400/40 text-sky-200">Restore</button></div>`).join("") || '<div class="text-slate-500 text-xs">No snapshots yet — they accumulate as you edit.</div>'}
    </div>`);
  const capInp = loader.$("historyCapInput");
  if (capInp) capInp.addEventListener("change", () => { state.historyCap = Math.min(60, Math.max(3, Math.round(Number(capInp.value)) || 15)); while ((state.historyRing || []).length > state.historyCap) state.historyRing.shift(); saveStateLocal(); openAutosaveHistoryModal(); });
  const clr = loader.$("btnClearHistoryRing");
  if (clr) clr.addEventListener("click", () => { state.historyRing = []; saveStateLocal(); openAutosaveHistoryModal(); showToast("Autosave history cleared.", "info"); });
  loader.$("modalBody").querySelectorAll("[data-hr]").forEach(b => b.addEventListener("click", () => {
    const s = ring[Number(b.dataset.hr)]; if (!s) return;
    pushUndoSnapshot("Restore Autosave");
    state.creatures = JSON.parse(JSON.stringify(s.creatures)); state.evolutions = JSON.parse(JSON.stringify(s.evolutions));
    state.nodePositions = {}; computeAutoLayout();
    saveStateLocal(); closeModal(); renderAll(); showToast("Autosave restored.", "success");
  }));
}
const THEMES = ["dark", "light", "system", "contrast"];
function applyTheme(t) {
  state.theme = t;
  const effective = t === "system" ? (window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark") : t;
  document.documentElement.classList.toggle("light", effective === "light");
  document.documentElement.classList.toggle("high-contrast", t === "contrast");
  const btn = loader.$("btnThemeToggle");
  if (btn) { const lbl = btn.querySelector("#themeLabel"); if (lbl) lbl.textContent = { dark: "Dark", light: "Light", system: "System", contrast: "HC" }[t] || t; else btn.textContent = "Theme: " + ({ dark: "Dark", light: "Light", system: "System", contrast: "HC" }[t] || t); }
}

function printRadarHtml(c) {
  const totals = computeCombinedStats(c.base_stats || {}, c.species_skills, c.species);
  const cards = RADAR_GROUPS.map(group => {
    const keys = group.keys, n = keys.length, size = 132, cx = 66, cy = 66, R = 35, maxByKey = {};
    keys.forEach(k => { maxByKey[k] = Math.max(1, Number((c.base_stats || {})[k]) || 0, ...state.creatures.map(x => Number((x.base_stats || {})[k]) || 0)); });
    const pt = (i, value, k) => {
      const ang = (Math.PI * 2 * i / n) - Math.PI / 2, r = Math.max(0.02, Math.min(1, (Number(value) || 0) / maxByKey[k])) * R;
      return [cx + Math.cos(ang) * r, cy + Math.sin(ang) * r];
    };
    const base = keys.map((k, i) => pt(i, c.base_stats[k], k).map(v => v.toFixed(1)).join(",")).join(" ");
    const total = keys.map((k, i) => pt(i, totals[k]?.total ?? c.base_stats[k], k).map(v => v.toFixed(1)).join(",")).join(" ");
    const rings = [0.25, 0.5, 0.75, 1].map(f => '<circle cx="' + cx + '" cy="' + cy + '" r="' + (R * f) + '" fill="none" stroke="#d8cba8" stroke-width="0.7"/>').join("");
    const axes = keys.map((k, i) => {
      const ang = (Math.PI * 2 * i / n) - Math.PI / 2;
      return '<line x1="' + cx + '" y1="' + cy + '" x2="' + (cx + Math.cos(ang) * R) + '" y2="' + (cy + Math.sin(ang) * R) + '" stroke="#c9b991" stroke-width="0.7"/>';
    }).join("");
    const labels = keys.map((k, i) => {
      const m = radarLabelMeta(i, n, cx, cy, R + 9), label = k === "MaxHealth" ? "HP" : k === "MaxStamina" ? "Sta" : k === "MaxMana" ? "MP" : k === "MaxBlood" ? "Blood" : k === "MaxSoul" ? "Soul" : k === "MaxAura" ? "Aura" : k;
      return '<text x="' + m.x + '" y="' + (m.y + 2) + '" text-anchor="' + m.anchor + '" font-size="7" fill="#675b46">' + label + '</text>';
    }).join("");
    return '<div class="radar-print-card"><b>' + group.label + '</b><svg viewBox="0 0 ' + size + ' ' + size + '" role="img" aria-label="' + group.label + ' stat radar">' + rings + axes + '<polygon points="' + base + '" fill="#f59e0b" fill-opacity=".14" stroke="#c17b12" stroke-width="1.4"/><polygon points="' + total + '" fill="#10b981" fill-opacity=".12" stroke="#16865f" stroke-width="1.4"/>' + labels + '</svg></div>';
  }).join("");
  return '<div class="radar-print-grid">' + cards + '</div><div class="radar-print-legend">Amber = base · Green = with skills · each stat uses its own roster-max scale</div>';
}
function fieldGuideHtml() {
  const pages = state.creatures.map(c => {
    const possibleTitles = titlesEligibleForSpecies(c.species).filter(t=>!t.hidden).map(t => escapeHtml(t.name)).join(", ") || "No public titles defined";
    const stats = COMBAT_STAT_KEYS.map(k => `<tr><td>${k}</td><td>${Number((c.base_stats || {})[k]) || 0}</td></tr>`).join("");
    const defs = Object.entries(c.defense_stats || {}).map(([k, v]) => `<tr><td>${escapeHtml(k)}</td><td>${v}</td></tr>`).join("");
    return `<section class="page"><div class="head"><h2>${escapeHtml(displayName(c))} ${primeExampleBadgeHtml(c)}</h2><div class="sub">Tier ${c.tier} · ${escapeHtml(c.rarity)} · Danger ${escapeHtml(dangerLabel(c.danger_rank))} · ${(c.climate || {}).zone || "Any climate"} · ${((c.climate || {}).temp_min_c ?? "?")}&ndash;${((c.climate || {}).temp_max_c ?? "?")}&deg;C</div></div><p class="bio">${escapeHtml(c.flavor_bio || "")}</p><p class="titles"><b>Possible Normal Titles:</b> ${possibleTitles}</p>${c.appearance ? `<p class="appearance"><b>Appearance:</b> ${escapeHtml(c.appearance)}</p>` : ""}<table><tr><th>Stat</th><th>Value</th></tr>${stats}${defs ? `<tr><th colspan="2">Defenses</th></tr>${defs}` : ""}</table>${printRadarHtml(c)}<p class="habitat"><b>Habitat:</b> ${escapeHtml(c.habitat || "—")} · <b>Regions:</b> ${(c.region_ids || []).map(r => { const reg = state.regions.find(x => x.region_id === r); return reg ? escapeHtml(reg.name) : escapeHtml(r); }).join(", ") || "Migratory"}</p></section>`;
  }).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><title>ASCEND Field Guide</title><style>body{font-family:Georgia,serif;background:#f5f0e6;color:#2b2118;max-width:800px;margin:0 auto;padding:24px}.page{page-break-after:always;border:1px solid #b8a888;border-radius:8px;padding:18px;margin-bottom:18px;background:#fffdf7}.head h2{margin:0;font-variant:small-caps}.prime-example-badge{display:inline-flex;padding:2px 6px;border:1px solid #b7791f;border-radius:999px;background:#fff0c2;color:#815500;font:700 9px/1.35 system-ui,sans-serif}.sub{color:#7a6a4f;font-size:12px;margin-top:2px}.bio{font-style:italic}.appearance{font-size:12px;color:#4b5563;margin:4px 0 8px}.titles{font-size:11px;color:#75654d;margin:5px 0}table{border-collapse:collapse;font-size:13px}td,th{border:1px solid #d8cba8;padding:2px 10px;text-align:left}th{background:#efe6cf}.radar-print-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:12px 0}.radar-print-card{border:1px solid #d8cba8;border-radius:6px;padding:6px;text-align:center;min-width:0}.radar-print-card b{display:block;font-size:11px;margin-bottom:4px}.radar-print-card svg{width:100%;max-width:145px;height:auto}.radar-print-legend{font-size:9px;color:#7a6a4f;text-align:center;margin-bottom:8px}.habitat{font-size:12px;color:#5a4a33}@media print{body{background:#fff;padding:0}}</style></head><body><h1>ASCEND Field Guide</h1><p>${state.creatures.length} species — print this page to PDF (Ctrl+P) for a physical copy.</p>${pages}</body></html>`;
}
function shareSnapshotHtml() {
  const payload = JSON.stringify({ creatures: state.creatures, evolutions: state.evolutions, skills: state.skills, equipment: state.equipment, titles: (state.titles || []).filter(t => !t.hidden), exported_at: new Date().toISOString() });
  return `<!doctype html><html><head><meta charset="utf-8"><title>ASCEND Bestiary — Read-Only Snapshot</title><style>body{background:#0b0d12;color:#e2e8f0;font-family:system-ui,sans-serif;margin:0;padding:20px}#list{max-width:300px;float:left}#list button{display:block;width:100%;text-align:left;margin:2px 0;padding:6px 10px;background:#121725;border:1px solid #222c42;color:#e2e8f0;border-radius:8px;cursor:pointer}#detail{margin-left:320px;border:1px solid #222c42;border-radius:12px;padding:16px;min-height:300px}td{padding:2px 12px 2px 0;color:#94a3b8}</style></head><body><h2>ASCEND Bestiary — Read-Only Snapshot</h2><div id="list"></div><div id="detail"><i>Pick a species…</i></div><script>const D=${payload};const L=document.getElementById("list"),Dt=document.getElementById("detail");D.creatures.forEach(c=>{const b=document.createElement("button");b.textContent=(c.prime_example?"✦ PRIME · ":"")+"T"+c.tier+" · "+c.species;b.onclick=()=>{const rows=Object.entries(c.base_stats||{}).map(([k,v])=>"<tr><td>"+k+"</td><td>"+v+"</td></tr>").join("");Dt.innerHTML="<h3>"+(c.prime_example?"✦ PRIME EXAMPLE · ":"")+c.species+" (Tier "+c.tier+", "+c.rarity+")</h3><p>"+(c.flavor_bio||"")+"</p>"+(c.appearance?"<p><b>Appearance:</b> "+c.appearance+"</p>":"")+"<table>"+rows+"</table><p><small>"+(c.habitat||"")+" · "+((c.climate||{}).zone||"")+" "+((c.climate||{}).temp_min_c??"?")+"–"+((c.climate||{}).temp_max_c??"?")+"°C</small></p>";};L.appendChild(b);});</script></body></html>`;
}
function changelogMarkdown() {
  const groups = {};
  (state.trajectories || []).forEach(t => { const k = t.label || t.action || "edit"; (groups[k] = groups[k] || []).push(t); });
  const lines = [`# Change Log`, ``, `Generated ${new Date().toISOString()} · prompt_hash \`${promptHash()}\``, ``];
  Object.entries(groups).forEach(([k, ts]) => {
    lines.push(`## ${k} (${ts.length})`);
    ts.slice(-10).forEach(t => lines.push(`- ${new Date(t.at || Date.now()).toLocaleString()} — ${t.detail || t.summary || JSON.stringify(t).slice(0, 120)}`));
    lines.push("");
  });
  return lines.join("\n");
}
const TOUR_STEPS = [
  { sel: "btnViewWeb", text: "The Evolution Web is your main canvas — every species is a card, every arrow an evolution path. Scroll to zoom, drag to pan, right-click any card for actions." },
  { sel: "searchInput", text: "Search matches stats, skills and habitats — matching nodes glow in the web." },
  { sel: "inspectorContent", text: "The inspector shows the selected species: radar chart, percentiles, climate range, difficulty stars and tool buttons (versions, history, quest line, wiki)." },
  { sel: "btnSimulator", text: "The Simulator checks a live specimen against every evolution path's quota, with day-by-day lifecycle projection." },
  { sel: "btnBalanceLab", text: "The Balance Lab auto-balances tiers, simulates seasons, builds food chains and what-if previews." },
  { sel: "btnTrainingData", text: "The Training Data studio walks you through fine-tuning an LLM on this world, step by step." },
  { sel: "btnExportCenter", text: "The Export Center bundles field guides, read-only snapshots and the full data export." },
];
function startTour() {
  state.tourStep = 0; renderTourStep();
}
function renderTourStep() {
  const old = document.getElementById("tourOverlay"); if (old) old.remove();
  if (state.tourStep < 0 || state.tourStep >= TOUR_STEPS.length) {
    state.tourStep = -1; state.tourDone = true; saveStateLocal(); return;
  }
  const step = TOUR_STEPS[state.tourStep];
  const el = document.getElementById(step.sel) || document.querySelector("." + step.sel);
  if (el) el.scrollIntoView({ block: "center" });
  const ov = document.createElement("div");
  ov.id = "tourOverlay";
  ov.innerHTML = `<div class="tour-tip"><div class="text-[11px] text-amber-300 uppercase tracking-wider font-semibold">Tour ${state.tourStep + 1}/${TOUR_STEPS.length}</div><div class="text-xs text-slate-200 my-1.5">${step.text}</div><div class="flex gap-2 justify-end"><button id="tourSkip" class="px-2.5 py-1 rounded-lg border border-[#2f3b56] text-slate-300 text-xs">Skip</button><button id="tourNext" class="px-3 py-1 rounded-lg bg-amber-500/25 border border-amber-400/50 text-amber-100 text-xs font-semibold">${state.tourStep === TOUR_STEPS.length - 1 ? "Finish" : "Next"}</button></div></div>`;
  document.body.appendChild(ov);
  if (el) { el.classList.add("tour-highlight"); const r = el.getBoundingClientRect(); ov.querySelector(".tour-tip").style.top = Math.min(window.innerHeight - 160, r.bottom + 10) + "px"; ov.querySelector(".tour-tip").style.left = Math.max(8, Math.min(window.innerWidth - 340, r.left)) + "px"; }
  ov.querySelector("#tourSkip").addEventListener("click", () => { el && el.classList.remove("tour-highlight"); state.tourStep = TOUR_STEPS.length; renderTourStep(); });
  ov.querySelector("#tourNext").addEventListener("click", () => { el && el.classList.remove("tour-highlight"); state.tourStep++; renderTourStep(); });
}

const TITLE_METRICS = [
  ["monsters_killed","Monsters defeated"],["poison_uses","Poison technique uses"],["thread_uses","Thread technique uses"],
  ["surprise_attacks","Surprise attacks"],["healing_actions","Healing actions"],["rescues","Rescues completed"],
  ["allies_protected","Allies protected"],["poison_ingestions","Poisonous substances consumed"],["drakes_killed","Drakes defeated"],
  ["species_kills","Specific species defeated"]
];
const TITLE_EFFECT_TYPES = [
  ["stat_flat","Flat stat bonus"],["stat_percent","Stat bonus (%)"],["damage_bonus_percent","Damage bonus (%)"],
  ["resistance_bonus_percent","Resistance bonus (%)"],["skill_power_percent","Skill power bonus (%)"]
];
function titleMetricLabel(key) { return (TITLE_METRICS.find(x => x[0] === key) || [key, key.replace(/_/g," ")])[1]; }
function titleEffectLabel(effect) {
  const type = (TITLE_EFFECT_TYPES.find(x => x[0] === effect.type) || [effect.type, effect.type])[1];
  const trigger = { always:"always", first_strike:"on first strike", vs_monsters:"against monsters" }[effect.trigger || "always"];
  const unit = effect.type === "stat_flat" ? "" : "%";
  return (Number(effect.value) > 0 ? "+" : "") + Number(effect.value || 0) + unit + " " + type.toLowerCase() + " · " + (effect.target || "all") + " · " + trigger;
}
function getTitleDefinition(id) { return (state.titles || []).find(t => t.title_id === id) || null; }
function titlesEligibleForSpecies(species) {
  return (state.titles || []).filter(t => !Array.isArray(t.eligible_species) || !t.eligible_species.length || t.eligible_species.includes(species));
}
function makeSpecimenRecord(name, species) {
  const now = new Date().toISOString(), base = String(species || "creature").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"") || "creature";
  let id = base + "-" + Date.now().toString(36), suffix = 2;
  while ((state.specimenRecords || []).some(r => r.specimen_id === id)) id = base + "-" + Date.now().toString(36) + "-" + suffix++;
  return { specimen_id:id, name:String(name || species || "Unnamed specimen").trim() || "Unnamed specimen", species:String(species || ""),
    level:1, metrics:{monsters_killed:0,poison_uses:0,thread_uses:0,surprise_attacks:0,healing_actions:0,rescues:0,allies_protected:0,poison_ingestions:0,drakes_killed:0,by_species:{}},
    earned_title_ids:[], acquired_skill_ids:[], title_awards:{}, event_log:[], stat_snapshot:{}, created_at:now, updated_at:now };
}
function getTitleMetricValue(condition, record) {
  const metrics = record && record.metrics || {};
  if (condition.metric === "species_kills") return Math.max(0,Number((metrics.by_species || {})[condition.target_species || ""]) || 0);
  return Math.max(0,Number(metrics[condition.metric]) || 0);
}
function titleConditionMet(condition, record) {
  const actual=getTitleMetricValue(condition,record), target=Math.max(0,Number(condition.value)||0);
  switch(condition.operator||">=") { case ">":return actual>target; case "=":return actual===target; case "<=":return actual<=target; case "<":return actual<target; default:return actual>=target; }
}
function evaluateTitleForSpecimen(title, record) {
  const conditions=(title?.acquisition?.conditions||[]).map(condition=>({condition,actual:getTitleMetricValue(condition,record),met:titleConditionMet(condition,record)}));
  const any=title?.acquisition?.logic==="any", complete=conditions.length>0&&(any?conditions.some(c=>c.met):conditions.every(c=>c.met));
  const ratios=conditions.map(c=>c.met?1:Math.min(.99,c.actual/Math.max(1,Number(c.condition.value)||1)));
  const progress=conditions.length?Math.round(100*(any?Math.max(...ratios):ratios.reduce((a,b)=>a+b,0)/ratios.length)):0;
  return {conditions,complete,progress,metCount:conditions.filter(c=>c.met).length,total:conditions.length};
}
function specimenEarnedTitleIds(record) { return [...new Set(record?.earned_title_ids||[])]; }
function specimenAcquiredSkills(record) {
  const ids=new Set(record?.acquired_skill_ids||[]);
  specimenEarnedTitleIds(record).forEach(id=>{
    const award=record?.title_awards?.[id],title=getTitleDefinition(id);
    const grants=Array.isArray(award?.granted_skill_ids)?award.granted_skill_ids:(title?.granted_skill_ids||[]);
    grants.forEach(skillId=>ids.add(skillId));
  });
  return [...ids].map(id=>state.skills.find(skill=>skill.skill_id===id)).filter(Boolean);
}
function specimenTitleEffects(record) {
  const totals=new Map();
  specimenEarnedTitleIds(record).forEach(id=>{
    const award=record?.title_awards?.[id],title=getTitleDefinition(id);
    const effects=Array.isArray(award?.effects)?award.effects:(title?.effects||[]);
    effects.forEach(effect=>{
      const key=[effect.type,effect.target||"all",effect.trigger||"always"].join("|");
      const current=totals.get(key)||{type:effect.type,target:effect.target||"all",trigger:effect.trigger||"always",value:0,titles:[]};
      current.value+=Number(effect.value)||0;current.titles.push(award?.title_name||title?.name||id);totals.set(key,current);
    });
  });
  return [...totals.values()];
}
function titleConditionSummary(condition) {
  return titleMetricLabel(condition.metric)+(condition.metric==="species_kills"&&condition.target_species?" · "+condition.target_species:"")+" "+(condition.operator||">=")+" "+condition.value;
}
function titleConditionRow(condition) {
  const metric=condition.metric||"monsters_killed",op=condition.operator||">=",value=condition.value??1;
  const opts=TITLE_METRICS.map(x=>'<option value="'+x[0]+'" '+(metric===x[0]?"selected":"")+'>'+escapeHtml(x[1])+'</option>').join("");
  return '<div class="ts-condition-row grid grid-cols-1 sm:grid-cols-[1.3fr_.5fr_.6fr_1fr_auto] gap-1.5 items-center rounded bg-[#0b0f18] p-2"><select class="ts-cond-metric w-full">'+opts+'</select>'
    +'<select class="ts-cond-op w-full"><option value=">=" '+(op===">="?"selected":"")+'>&gt;=</option><option value=">" '+(op===">"?"selected":"")+'>&gt;</option><option value="=" '+(op==="="?"selected":"")+'>&#61;</option><option value="<=" '+(op==="<="?"selected":"")+'>&lt;=</option><option value="<" '+(op==="<"?"selected":"")+'>&lt;</option></select>'
    +'<input class="ts-cond-value w-full" type="number" min="0" step="1" value="'+escapeHtml(value)+'"/>'
    +'<input class="ts-cond-target w-full" value="'+escapeHtml(condition.target_species||"")+'" placeholder="Target species"/>'
    +'<button type="button" class="ts-remove px-2 py-1 border border-rose-500/30 text-rose-300 rounded">×</button></div>';
}
function titleEffectRow(effect) {
  effect=effect||{};
  const type=effect.type||"damage_bonus_percent",trigger=effect.trigger||"always";
  const types=TITLE_EFFECT_TYPES.map(x=>'<option value="'+x[0]+'" '+(type===x[0]?"selected":"")+'>'+escapeHtml(x[1])+'</option>').join("");
  return '<div class="ts-effect-row grid grid-cols-1 sm:grid-cols-[1.1fr_1fr_.6fr_1fr_auto] gap-1.5 items-center rounded bg-[#0b0f18] p-2"><select class="ts-effect-type w-full">'+types+'</select>'
    +'<input class="ts-effect-target w-full" value="'+escapeHtml(effect.target||"all")+'" placeholder="Target"/>'
    +'<input class="ts-effect-value w-full" type="number" step="0.01" value="'+escapeHtml(effect.value??0)+'"/>'
    +'<select class="ts-effect-trigger w-full"><option value="always" '+(trigger==="always"?"selected":"")+'>Always</option><option value="first_strike" '+(trigger==="first_strike"?"selected":"")+'>First strike</option><option value="vs_monsters" '+(trigger==="vs_monsters"?"selected":"")+'>Vs monsters</option></select>'
    +'<button type="button" class="ts-remove px-2 py-1 border border-rose-500/30 text-rose-300 rounded">×</button></div>';
}
function titlePromptText() {
  return "# ASCEND Normal Title Draft\n\nCreate one Normal (non-Ruler) title. Return one JSON object matching data/schemas/titles.schema.json. Use a unique snake_case title_id, an achievement-based requirement with ALL/ANY logic, only existing skill_id values, optional species eligibility, and typed effects with explicit targets/triggers. An empty effects array is valid. Do not delete or replace earlier titles in a progression family. Numeric balance values are proposals, not canon defaults.\n\nSupported metrics:\n"+TITLE_METRICS.map(x=>"- "+x[0]+": "+x[1]).join("\n")+"\n\nExisting skills:\n"+state.skills.map(x=>"- "+x.skill_id+" ("+x.name+")").join("\n")+"\n\nSchema:\n"+JSON.stringify(window.ASCEND_DATA.schemas?.titles?.items||{},null,2)+"\n\nExisting titles:\n"+JSON.stringify(state.titles,null,2);
}
function openTitleStudioModal(tab, selectedTitleId, selectedSpecimenId) {
  tab=tab||"catalog";state.titles=Array.isArray(state.titles)?state.titles:[];state.specimenRecords=Array.isArray(state.specimenRecords)?state.specimenRecords:[];
  const speciesOptions=state.creatures.map(c=>'<option value="'+escapeHtml(c.species)+'">'+escapeHtml(displayName(c))+'</option>').join("");
  if(tab==="catalog") {
    const blankTitle={title_id:"",name:"",description:"",title_group:"General",rarity:"Common",hidden:false,eligible_species:[],progression_group:"",progression_rank:1,acquisition:{logic:"all",conditions:[]},granted_skill_ids:[],effects:[]};
    const title=selectedTitleId==="__new__"?blankTitle:(state.titles.find(t=>t.title_id===selectedTitleId)||state.titles[0]||blankTitle);
    const titleOptions=state.titles.slice().sort((a,b)=>a.name.localeCompare(b.name)).map(t=>'<option value="'+escapeHtml(t.title_id)+'" '+(t.title_id===title.title_id?"selected":"")+'>'+escapeHtml(t.name)+'</option>').join("");
    const conds=title.acquisition?.conditions||[],effects=title.effects||[];
    const titleAwardCounts=state.titles.map(t=>({name:t.name,count:state.specimenRecords.filter(r=>(r.earned_title_ids||[]).includes(t.title_id)).length})).sort((a,b)=>b.count-a.count);
    const totalTitleAwards=titleAwardCounts.reduce((sum,t)=>sum+t.count,0);
    const topAwardedTitle=titleAwardCounts.find(t=>t.count>0);
    const highImpactTitles=state.titles.filter(t=>(t.effects||[]).some(e=>Math.abs(Number(e.value)||0)>=50));
    const html='<div class="space-y-3 text-xs">'
      +'<div class="flex flex-wrap justify-between gap-2"><span class="text-slate-400">'+state.titles.length+' definitions · '+state.titles.filter(t=>t.hidden).length+' hidden · '+totalTitleAwards+' awards across '+state.specimenRecords.length+' specimens</span><div class="flex gap-1.5"><button id="tsNew" class="px-2 py-1.5 rounded border border-amber-400/30 text-amber-200">New title</button><button id="tsSpecimens" class="px-2 py-1.5 rounded border border-violet-400/30 text-violet-200">Specimen registry</button></div></div>'
      +'<div class="rounded-lg border border-[#273046] bg-[#0d111a] px-2.5 py-2 text-[10px] text-slate-400">Catalog balance: '+(topAwardedTitle?'Most awarded: '+escapeHtml(topAwardedTitle.name)+' ('+topAwardedTitle.count+')':'No awards recorded yet')+'. '+(highImpactTitles.length?'Review high-magnitude values (±50% or more) on: '+highImpactTitles.map(t=>escapeHtml(t.name)).join(", "):'No unusually large percentage effects flagged.')+'</div>'
      +'<label class="block text-slate-400">Select definition<select id="tsSelect" class="mt-1 w-full px-2 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100">'+(titleOptions||'<option>No titles yet</option>')+'</select></label>'
      +'<div class="grid grid-cols-1 sm:grid-cols-2 gap-2"><label class="block text-slate-400">Title ID<input id="tsId" value="'+escapeHtml(title.title_id)+'" class="mt-1 w-full px-2 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100"/></label><label class="block text-slate-400">Name<input id="tsName" value="'+escapeHtml(title.name)+'" class="mt-1 w-full px-2 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100"/></label>'
      +'<label class="block text-slate-400">Group<input id="tsGroup" value="'+escapeHtml(title.title_group||"General")+'" class="mt-1 w-full px-2 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100"/></label><label class="block text-slate-400">Rarity<select id="tsRarity" class="mt-1 w-full px-2 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100">'+RARITY_OPTIONS.map(r=>'<option '+(r===(title.rarity||"Common")?"selected":"")+'>'+r+'</option>').join("")+'</select></label></div>'
      +'<label class="block text-slate-400">Description<textarea id="tsDescription" rows="2" class="mt-1 w-full px-2 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100">'+escapeHtml(title.description||"")+'</textarea></label>'
      +'<div class="grid grid-cols-1 sm:grid-cols-3 gap-2"><label class="block text-slate-400">Progression family<input id="tsProgGroup" value="'+escapeHtml(title.progression_group||"")+'" class="mt-1 w-full px-2 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100"/></label><label class="block text-slate-400">Rank<input id="tsProgRank" type="number" min="1" value="'+escapeHtml(title.progression_rank??1)+'" class="mt-1 w-full px-2 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100"/></label><label class="block text-slate-400">Eligible species <span class="text-slate-600">(blank = all)</span><input id="tsEligible" value="'+escapeHtml((title.eligible_species||[]).join(", "))+'" placeholder="Goblin, Hobgoblin" class="mt-1 w-full px-2 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100"/></label></div>'
      +'<label class="flex gap-2 items-center text-slate-300"><input id="tsHidden" type="checkbox" '+(title.hidden?"checked":"")+'/> Hidden until unlocked</label>'
      +'<section class="rounded-lg border border-[#273046] p-2.5 space-y-2"><div class="flex flex-wrap justify-between gap-2"><b class="text-emerald-200">Acquisition requirements</b><div><select id="tsLogic" class="px-2 py-1 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100"><option value="all" '+(title.acquisition?.logic!=="any"?"selected":"")+'>ALL (AND)</option><option value="any" '+(title.acquisition?.logic==="any"?"selected":"")+'>ANY (OR)</option></select> <button id="tsAddCondition" class="px-2 py-1 rounded border border-emerald-400/30 text-emerald-200">+ Requirement</button></div></div><div id="tsConditions" class="space-y-1.5">'+conds.map(titleConditionRow).join("")+'</div><p class="text-[10px] text-slate-500">For a species-specific kill count, choose Specific species defeated and enter the target species.</p></section>'
      +'<label class="block text-slate-400">Granted skill IDs <input id="tsSkills" value="'+escapeHtml((title.granted_skill_ids||[]).join(", "))+'" placeholder="shadow_stalker, venom_glands" class="mt-1 w-full px-2 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100"/></label>'
      +'<section class="rounded-lg border border-[#273046] p-2.5 space-y-2"><div class="flex justify-between"><b class="text-violet-200">Effects</b><button id="tsAddEffect" class="px-2 py-1 rounded border border-violet-400/30 text-violet-200">+ Effect</button></div><div id="tsEffects" class="space-y-1.5">'+effects.map(titleEffectRow).join("")+'</div><p class="text-[10px] text-slate-500">Effects accept negative or positive values. Triggers are tracked but do not modify species-template battle scores.</p></section>'
      +'<div class="flex flex-wrap justify-between gap-2"><div class="flex gap-1.5"><button id="tsSave" class="px-3 py-1.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-100">Save title</button>'+(title.title_id?'<button id="tsDelete" class="px-3 py-1.5 rounded border border-rose-400/30 text-rose-200">Delete</button>':"")+'</div><div class="flex gap-1.5"><button id="tsExport" class="px-2.5 py-1.5 rounded border border-[#35415c] text-slate-300">Export JSON</button><button id="tsAi" class="px-2.5 py-1.5 rounded border border-[#35415c] text-slate-300">AI draft prompt</button></div></div>'
      +'<p class="text-[10px] text-slate-500">Titles are achievements, not skill tags. Earned titles remain on the specimen when later ranks in the same family are awarded. Species restrictions define eligibility only; titles are not automatically inherited through evolution.</p></div>';
    openModal("Normal Titles · Catalog",html);
    const root=loader.$("modalBody");
    root.querySelectorAll(".ts-remove").forEach(btn=>btn.addEventListener("click",()=>btn.closest(".ts-condition-row,.ts-effect-row").remove()));
    loader.$("tsSelect").addEventListener("change",e=>openTitleStudioModal("catalog",e.target.value));
    loader.$("tsNew").addEventListener("click",()=>openTitleStudioModal("catalog","__new__"));
    loader.$("tsSpecimens").addEventListener("click",()=>openTitleStudioModal("specimens"));
    loader.$("tsAddCondition").addEventListener("click",()=>{loader.$("tsConditions").insertAdjacentHTML("beforeend",titleConditionRow());root.querySelectorAll(".ts-remove").forEach(btn=>btn.onclick=()=>btn.closest(".ts-condition-row,.ts-effect-row").remove());});
    loader.$("tsAddEffect").addEventListener("click",()=>{loader.$("tsEffects").insertAdjacentHTML("beforeend",titleEffectRow());root.querySelectorAll(".ts-remove").forEach(btn=>btn.onclick=()=>btn.closest(".ts-condition-row,.ts-effect-row").remove());});
    loader.$("tsExport").addEventListener("click",()=>downloadText("titles.json",JSON.stringify(state.titles,null,2)));
    loader.$("tsAi").addEventListener("click",()=>downloadText("normal_title_draft_prompt.md",titlePromptText()));
    loader.$("tsSave").addEventListener("click",()=>{
      const id=loader.$("tsId").value.trim(),name=loader.$("tsName").value.trim();
      if(!/^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(id)||!name){showToast("Enter a snake_case title ID and display name.","warn");return;}
      const conditions=[...root.querySelectorAll(".ts-condition-row")].map(row=>({metric:row.querySelector(".ts-cond-metric").value,operator:row.querySelector(".ts-cond-op").value,value:Number(row.querySelector(".ts-cond-value").value),target_species:row.querySelector(".ts-cond-target").value.trim()})).filter(c=>Number.isFinite(c.value)&&c.value>=0).map(c=>{if(!c.target_species)delete c.target_species;return c;});
      if(!conditions.length){showToast("Add at least one acquisition requirement.","warn");return;}
      const missingTarget=conditions.find(c=>c.metric==="species_kills"&&!c.target_species);
      if(missingTarget){showToast("Specific species defeated requires a target species.","warn");return;}
      const invalidTarget=conditions.find(c=>c.target_species&&!getCreature(c.target_species));
      if(invalidTarget){showToast("Unknown condition target species: "+invalidTarget.target_species,"error");return;}
      const grants=[...new Set(loader.$("tsSkills").value.split(",").map(x=>x.trim()).filter(Boolean))],unknownSkills=grants.filter(id=>!state.skills.some(skill=>skill.skill_id===id));
      if(unknownSkills.length){showToast("Unknown skill ID(s): "+unknownSkills.join(", "),"error");return;}
      const eligible=[...new Set(loader.$("tsEligible").value.split(",").map(x=>x.trim()).filter(Boolean))],unknownSpecies=eligible.filter(sp=>!getCreature(sp));
      if(unknownSpecies.length){showToast("Unknown eligible species: "+unknownSpecies.join(", "),"error");return;}
      const effects=[...root.querySelectorAll(".ts-effect-row")].map(row=>({type:row.querySelector(".ts-effect-type").value,target:row.querySelector(".ts-effect-target").value.trim()||"all",value:Number(row.querySelector(".ts-effect-value").value),trigger:row.querySelector(".ts-effect-trigger").value})).filter(e=>Number.isFinite(e.value));
      const updated={title_id:id,name,description:loader.$("tsDescription").value.trim(),title_group:loader.$("tsGroup").value.trim()||"General",rarity:loader.$("tsRarity").value,hidden:loader.$("tsHidden").checked,eligible_species:eligible,progression_group:loader.$("tsProgGroup").value.trim(),progression_rank:Math.max(1,Number(loader.$("tsProgRank").value)||1),acquisition:{logic:loader.$("tsLogic").value,conditions},granted_skill_ids:grants,effects,balance_note:title.balance_note||""};
      const existing=state.titles.find(t=>t.title_id===id),oldIndex=state.titles.findIndex(t=>t.title_id===title.title_id);
      if(existing&&existing!==title&&existing.title_id!==title.title_id){showToast("That title ID is already in use.","error");return;}
      if(title.title_id&&title.title_id!==id&&state.specimenRecords.some(r=>(r.earned_title_ids||[]).includes(title.title_id))){showToast("This title ID is already part of a specimen award. Keep it stable so existing ownership is not lost.","error");return;}
      pushUndoSnapshot("Edit titles");if(oldIndex>=0)state.titles[oldIndex]=updated;else state.titles.push(updated);
      saveStateLocal();showToast("Title saved; any previously earned titles remain intact.","success");openTitleStudioModal("catalog",id);
    });
    const del=loader.$("tsDelete");
    if(del)del.addEventListener("click",()=>{if(state.specimenRecords.some(r=>(r.earned_title_ids||[]).includes(title.title_id))){showToast("This title has already been earned. Hide or retire it rather than deleting its history.","warn");return;}confirmModal("Delete title?",'Remove "'+escapeHtml(title.name)+'" from the catalog?',()=>{pushUndoSnapshot("Delete title");state.titles=state.titles.filter(t=>t.title_id!==title.title_id);saveStateLocal();openTitleStudioModal("catalog");});});
    return;
  }
  const record=state.specimenRecords.find(r=>r.specimen_id===selectedSpecimenId)||state.specimenRecords[0]||null;
  const options=state.specimenRecords.map(r=>'<option value="'+escapeHtml(r.specimen_id)+'" '+(r===record?"selected":"")+'>'+escapeHtml(r.name)+" · "+escapeHtml(r.species)+'</option>').join("");
  const owned=new Set(record?specimenEarnedTitleIds(record):[]),acquired=record?specimenAcquiredSkills(record):[],effects=record?specimenTitleEffects(record):[];
  const archivedTitleIds=record?specimenEarnedTitleIds(record).filter(id=>!getTitleDefinition(id)):[];
  const titleRows=record?titlesEligibleForSpecies(record.species).map(t=>{
    const p=evaluateTitleForSpecimen(t,record),has=owned.has(t.title_id);if(t.hidden&&!has&&!p.complete)return "";
    const name=t.hidden&&!has?"Hidden title":escapeHtml(t.name);
    return '<div class="rounded-lg border '+(has?"border-emerald-500/30 bg-emerald-500/5":"border-[#273046] bg-[#0d111a]")+' p-2.5 space-y-1"><div class="flex justify-between gap-2"><div><b>'+name+'</b><div class="text-[10px] text-slate-500">'+escapeHtml(t.title_group||"General")+(t.progression_group?" · "+escapeHtml(t.progression_group)+" #"+(t.progression_rank||1):"")+'</div></div>'+(has?'<span class="text-emerald-300">Earned</span>':p.complete?'<button class="ts-award px-2 py-1 rounded border border-emerald-400/30 text-emerald-200" data-id="'+escapeHtml(t.title_id)+'">Award</button>':'<span class="text-slate-500">'+p.progress+'%</span>')+'</div>'
      +'<div class="text-[10px] text-slate-400">'+(t.hidden&&!has?"Requirements met; this hidden title is now revealed.":escapeHtml(t.description||""))+'</div>'
      +'<div class="h-1 rounded-full bg-[#1d2638] overflow-hidden"><div class="h-full rounded-full '+(has?'bg-emerald-400':'bg-amber-400')+'" style="width:'+p.progress+'%"></div></div>'
      +'<div class="text-[10px] text-slate-500">'+p.conditions.map(c=>(c.met?"✓ ":"○ ")+escapeHtml(titleConditionSummary(c.condition))+" · "+c.actual).join(" / ")+'</div>'
      +(t.granted_skill_ids?.length?'<div class="text-[10px] text-sky-200">Skills: '+t.granted_skill_ids.map(id=>escapeHtml(state.skills.find(s=>s.skill_id===id)?.name||id)).join(", ")+'</div>':"")
      +'<div class="text-[10px] text-violet-200">'+(t.effects?.length?t.effects.map(e=>escapeHtml(titleEffectLabel(e))).join("; "):"No direct effect")+'</div></div>';
  }).filter(Boolean).join(""):"";
  const html='<div class="space-y-3 text-xs"><div class="flex flex-wrap justify-between gap-2"><span class="text-slate-400">'+state.specimenRecords.length+' individual profile(s) · separate from the species IV map</span><button id="tsCatalog" class="px-2.5 py-1.5 rounded border border-amber-400/30 text-amber-200">Title catalog</button></div>'
    +'<div class="grid grid-cols-1 lg:grid-cols-[minmax(180px,.7fr)_2fr] gap-3"><div class="space-y-2"><label class="block text-slate-400">Select specimen<select id="tsRecord" class="mt-1 w-full px-2 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100">'+(options||'<option value="">No specimen profiles</option>')+'</select></label>'
    +'<div class="rounded-lg border border-[#273046] p-2.5 space-y-2"><b class="text-violet-200">Create individual specimen</b><input id="tsNewName" placeholder="Specimen name" class="w-full px-2 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100"/><select id="tsNewSpecies" class="w-full px-2 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100">'+speciesOptions+'</select><button id="tsCreate" class="w-full px-2 py-1.5 rounded border border-violet-400/30 text-violet-200">Create specimen profile</button></div>'
    +(record?'<div class="rounded-lg border border-[#273046] p-2.5"><b>'+escapeHtml(record.name)+'</b><div class="text-slate-400">'+escapeHtml(record.species)+' · Level '+record.level+'</div><div class="text-[10px] text-slate-500">'+owned.size+' earned titles · '+acquired.length+' acquired skills</div><button id="tsExportRecords" class="mt-2 px-2 py-1 rounded border border-[#35415c] text-slate-300">Export specimen JSON</button></div>':"")+'</div>'
    +'<div class="space-y-3">'+(record
      ?'<section class="rounded-lg border border-[#273046] p-2.5 space-y-2"><b class="text-emerald-200">Log an achievement event</b><p class="text-[10px] text-slate-500">Events are entered manually because this editor has no live game event stream. Simulator snapshots can also create a specimen record.</p><div class="grid grid-cols-1 sm:grid-cols-[1.2fr_.5fr_1fr] gap-1.5"><select id="tsMetric" class="w-full px-2 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100">'+TITLE_METRICS.map(m=>'<option value="'+m[0]+'">'+escapeHtml(m[1])+'</option>').join("")+'</select><input id="tsAmount" type="number" min="1" step="1" value="1" class="w-full px-2 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100"/><select id="tsTarget" class="w-full px-2 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100">'+speciesOptions+'</select></div><div class="flex gap-1.5"><input id="tsNote" placeholder="Optional event note" class="min-w-0 flex-1 px-2 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100"/><button id="tsLog" class="px-3 py-1.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-100">Log event</button></div></section>'
      +'<section><b class="text-amber-200">Eligible titles &amp; progress</b><div class="mt-1.5 space-y-1.5 max-h-64 overflow-y-auto">'+(titleRows||'<div class="text-slate-500">No eligible title definitions.</div>')+'</div></section>'
      +(archivedTitleIds.length?'<section class="rounded-lg border border-[#273046] p-2.5"><b class="text-slate-300">Archived title awards</b><div class="mt-1 space-y-1">'+archivedTitleIds.map(id=>{const award=record.title_awards?.[id]||{};return '<div class="text-[11px] text-slate-400">'+escapeHtml(award.title_name||id)+' · archived award · '+escapeHtml(award.acquired_at?new Date(award.acquired_at).toLocaleDateString():"date unavailable")+'</div>';}).join("")+'</div></section>':"")
      +(archivedTitleIds.length?'<section class="rounded-lg border border-[#273046] p-2.5"><b class="text-slate-300">Archived title awards</b><div class="mt-1 space-y-1">'+archivedTitleIds.map(id=>{const award=record.title_awards?.[id]||{};return '<div class="text-[11px] text-slate-400">'+escapeHtml(award.title_name||id)+' · archived award · '+escapeHtml(award.acquired_at?new Date(award.acquired_at).toLocaleDateString():"date unavailable")+'</div>';}).join("")+'</div></section>':"")
      +'<div class="grid grid-cols-1 sm:grid-cols-2 gap-2"><div class="rounded-lg border border-[#273046] p-2.5"><b class="text-sky-200">Acquired skills</b><div class="mt-1 text-[11px] text-slate-400">'+(acquired.map(s=>escapeHtml(s.name)).join(", ")||"None")+'</div></div><div class="rounded-lg border border-[#273046] p-2.5"><b class="text-violet-200">Aggregated effects</b><div class="mt-1 text-[11px] text-slate-400">'+(effects.map(e=>escapeHtml(titleEffectLabel(e))+" ("+escapeHtml(e.titles.join(", "))+")").join("<br>")||"No direct effects")+'</div></div></div>'
      +'<div class="rounded-lg border border-[#273046] p-2.5"><b>Recent event history</b><div class="mt-1 space-y-1 text-[10px] text-slate-500">'+((record.event_log||[]).slice(-8).reverse().map(e=>escapeHtml(new Date(e.at).toLocaleString())+" · "+escapeHtml(titleMetricLabel(e.metric))+" +"+e.amount+(e.target_species?" vs "+escapeHtml(e.target_species):"")+(e.note?" — "+escapeHtml(e.note):"")).join("<br>")||"No events logged.")+'</div></div>'
      +'<p class="text-[10px] text-slate-500">Title effects and title-granted skills are tracked on the individual only. They do not change species innate skills or template combat scores. Earlier titles remain owned when higher progression ranks are earned.</p>'
      :'<div class="rounded-lg border border-[#273046] p-4 text-slate-500">Create or select an individual specimen to track title progress.</div>')+'</div></div></div>';
  openModal("Normal Titles · Specimen Registry",html);
  loader.$("tsCatalog").addEventListener("click",()=>openTitleStudioModal("catalog"));
  loader.$("tsRecord").addEventListener("change",e=>openTitleStudioModal("specimens","",e.target.value));
  loader.$("tsCreate").addEventListener("click",()=>{
    const species=loader.$("tsNewSpecies").value,name=loader.$("tsNewName").value.trim()||species+" specimen";
    pushUndoSnapshot("Create specimen profile");const created=makeSpecimenRecord(name,species);state.specimenRecords.push(created);
    saveStateLocal();openTitleStudioModal("specimens","",created.specimen_id);
  });
  if(record) {
    loader.$("tsExportRecords").addEventListener("click",()=>downloadText("specimen_records.json",JSON.stringify(state.specimenRecords,null,2)));
    loader.$("tsLog").addEventListener("click",()=>{
      const metric=loader.$("tsMetric").value,amount=Number(loader.$("tsAmount").value),target=loader.$("tsTarget").value;
      if(!Number.isFinite(amount)||amount<=0){showToast("Enter an event amount greater than zero.","warn");return;}
      pushUndoSnapshot("Log specimen event");
      if(metric==="species_kills")record.metrics.by_species[target]=(Number(record.metrics.by_species[target])||0)+amount;
      else record.metrics[metric]=(Number(record.metrics[metric])||0)+amount;
      record.event_log.push({at:new Date().toISOString(),metric,amount,target_species:metric==="species_kills"?target:"",note:loader.$("tsNote").value.trim()});
      record.event_log=record.event_log.slice(-100);record.updated_at=new Date().toISOString();saveStateLocal();openTitleStudioModal("specimens","",record.specimen_id);
    });
    loader.$("modalBody").querySelectorAll(".ts-award").forEach(btn=>btn.addEventListener("click",()=>{
      const id=btn.dataset.id,title=getTitleDefinition(id);
      if(!title||record.earned_title_ids.includes(id)||!evaluateTitleForSpecimen(title,record).complete)return;
      pushUndoSnapshot("Award specimen title");record.earned_title_ids.push(id);record.title_awards[id]={acquired_at:new Date().toISOString(),title_name:title.name,granted_skill_ids:[...(title.granted_skill_ids||[])],effects:cloneDeep(title.effects||[])};
      (title.granted_skill_ids||[]).forEach(skillId=>{if(!record.acquired_skill_ids.includes(skillId))record.acquired_skill_ids.push(skillId);});
      record.updated_at=new Date().toISOString();record.event_log.push({at:new Date().toISOString(),metric:"title_awarded",amount:1,note:title.name});
      saveStateLocal();showToast("Awarded "+title.name+" to "+record.name+".","success");openTitleStudioModal("specimens","",record.specimen_id);
    }));
  }
}

function openExportCenterModal() {
  openModal("Export Center", `
    <div class="space-y-2 text-xs">
      <div class="bg-[#0d111a] border border-[#273046] rounded-xl p-3 space-y-1.5">
        <div class="font-semibold text-emerald-200 uppercase">World Data</div>
        <div class="flex flex-wrap gap-1.5">
          <button id="ecBundle" class="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-semibold">Full Bundle (schema 4)</button>
          <button id="ecChangelog" class="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-semibold" title="Markdown change log generated from your session edit history">Change Log (MD)</button>
        </div>
      </div>
      <div class="bg-[#0d111a] border border-[#273046] rounded-xl p-3 space-y-1.5">
        <div class="font-semibold text-sky-200 uppercase">Documents</div>
        <div class="flex flex-wrap gap-1.5">
          <button id="ecGuide" class="px-2.5 py-1.5 rounded-lg bg-sky-500/20 border border-sky-400/40 text-sky-200 font-semibold" title="One page per species — open the download and print to PDF">Field Guide (printable HTML)</button>
          <button id="ecSnapshot" class="px-2.5 py-1.5 rounded-lg bg-sky-500/20 border border-sky-400/40 text-sky-200 font-semibold" title="Single HTML file with embedded data — send to playtesters, no server needed">Shareable Snapshot (read-only)</button>
          <button id="ecWiki" class="px-2.5 py-1.5 rounded-lg bg-sky-500/20 border border-sky-400/40 text-sky-200 font-semibold">Full Wiki (HTML)</button>
          <button id="ecPoster" class="px-2.5 py-1.5 rounded-lg bg-sky-500/20 border border-sky-400/40 text-sky-200 font-semibold" title="High-res SVG of the whole web with region labels">Poster (SVG)</button>
        </div>
      </div>
      <div class="bg-[#0d111a] border border-[#273046] rounded-xl p-3 space-y-1.5">
        <div class="font-semibold text-amber-200 uppercase">Full Backup &amp; Restore</div>
        <div class="text-[11px] text-slate-400">One JSON file with everything: creatures, paths, skills, equipment, regions, training defs, title catalog, individual specimen profiles and earned-title history, notes, history ring, node positions and settings. Restoring replaces the current workspace (undoable until reload).</div>
        <div class="flex flex-wrap gap-1.5">
          <button id="ecFullBackup" class="px-2.5 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 font-semibold">Download Full Backup</button>
          <button id="ecSaveSlots" class="px-2.5 py-1.5 rounded-lg bg-[#161c2c] border border-[#2f3b56] text-slate-300" title="Named manual snapshots stored in this browser">Save Slots&hellip;</button>
          <label class="px-2.5 py-1.5 rounded-lg bg-[#161c2c] border border-[#2f3b56] text-slate-300 cursor-pointer hover:border-amber-400/50 transition">Restore Backup&hellip;<input id="ecFullRestore" type="file" accept="application/json,.json" class="hidden" /></label>
        </div>
      </div>
      <div class="bg-[#0d111a] border border-[#273046] rounded-xl p-3 text-slate-400">
        LLM training exports (SFT, DPO, harness, model card) live in the <button id="ecToTraining" class="text-violet-300 underline">Training Data Studio</button>.
      </div>
    </div>`);
  loader.$("ecFullBackup").addEventListener("click", () => {
    const payload = buildSavePayload();
    payload.ascend_tinder = (() => { try { const t = JSON.parse(localStorage.getItem("ascend_tinder") || "{}"); delete t.webApiKey; return t; } catch (e) { return {}; } })();
    payload.backup_meta = { app: "ascend-bestiary-studio", exported_at: new Date().toISOString(), creatures: state.creatures.length };
    downloadText("ascend_full_backup.json", JSON.stringify(payload, null, 2));
    showToast("Full backup downloaded.", "success");
  });
  loader.$("ecFullRestore").addEventListener("change", e => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const d = JSON.parse(r.result);
        if (!d || (!Array.isArray(d.creatures) && !Array.isArray(d.creatureRecords))) throw new Error("no creature records found");
        pushUndoSnapshot("Restore Backup");
        localStorage.setItem(SAVE_KEY, JSON.stringify(d));
        if (d.ascend_tinder) { try { const inc = JSON.parse(JSON.stringify(d.ascend_tinder)); delete inc.webApiKey; const cur = JSON.parse(localStorage.getItem("ascend_tinder") || "{}"); if (cur.webApiKey) inc.webApiKey = cur.webApiKey; localStorage.setItem("ascend_tinder", JSON.stringify(inc)); } catch (err) {} }
        showToast("Backup restored — reloading the page.", "success");
        setTimeout(() => location.reload(), 600);
      } catch (err) { showToast(`Restore failed: ${err.message || err}`, "error"); }
    };
    r.readAsText(f); e.target.value = "";
  });
  loader.$("ecBundle").addEventListener("click", () => downloadText("ascend_bundle.json", JSON.stringify({ schema:4, exported_at:new Date().toISOString(), creatures:state.creatures, evolutions:state.evolutions, skills:state.skills, equipment:state.equipment, titles:state.titles, specimenRecords:state.specimenRecords, trainingDefs:state.trainingDefs, regions:state.regions }, null, 2)));
  loader.$("ecChangelog").addEventListener("click", () => { downloadText("changelog.md", changelogMarkdown()); showToast("changelog.md downloaded.", "success"); });
  loader.$("ecGuide").addEventListener("click", () => { downloadText("field_guide.html", fieldGuideHtml()); showToast("field_guide.html downloaded — open it and print to PDF.", "success"); });
  loader.$("ecSnapshot").addEventListener("click", () => { downloadText("bestiary_snapshot.html", shareSnapshotHtml()); showToast("bestiary_snapshot.html downloaded — send it to anyone.", "success"); });
  loader.$("ecWiki").addEventListener("click", () => openWikiModal());
  loader.$("ecPoster").addEventListener("click", posterSvg);
  loader.$("ecToTraining").addEventListener("click", () => { closeModal(); openTrainingDataModal(); });
  loader.$("ecSaveSlots").addEventListener("click", openSaveSlotsModal);
}
// --- Monster Tinder: one-press species drafts from a local Ollama server ---
let tinderCfg = null;
function tinderSettings() {
  if (!tinderCfg) {
    tinderCfg = { host: "http://localhost:11434", model: "", temperature: 0.9, deckSize: 2, balanceMode: false, balanceRandom: false, oddMode: false, provider: "ollama", webBaseUrl: "https://api.openai.com/v1", webApiKey: "", webModel: "" };
    try { Object.assign(tinderCfg, JSON.parse(localStorage.getItem("ascend_tinder") || "{}")); } catch (e) {}
  }
  return tinderCfg;
}
function tinderSaveSettings() { try { localStorage.setItem("ascend_tinder", JSON.stringify(tinderCfg)); } catch (e) {} }
function tinderNormalize(c) {
  c.species = String(c.species || "Unnamed Draft").trim();
  c.tier = Math.max(1, Number(c.tier) || 1);
  if (!RARITY_OPTIONS.includes(c.rarity)) c.rarity = "Rare";
  if (typeof c.danger_rank !== "string" || !c.danger_rank) c.danger_rank = "C";
  if (!Array.isArray(c.tags)) c.tags = [];
  if (!c.climate || typeof c.climate !== "object") c.climate = { temp_min_c: -10, temp_max_c: 35, zone: "Any climate" };
  if (!c.base_stats || typeof c.base_stats !== "object") c.base_stats = {};
  if (!c.defense_stats || typeof c.defense_stats !== "object") c.defense_stats = {};
  const defKeys = Object.keys(state.trainingDefs.defense_stats || {});
  const rosterCount = Math.max(1, state.creatures.length);
  defKeys.forEach(k => { if (typeof c.defense_stats[k] !== "number") c.defense_stats[k] = Math.round(state.creatures.reduce((a, x) => a + (Number(x.defense_stats?.[k]) || 0), 0) / rosterCount); });
  if (!Array.isArray(c.species_skills)) c.species_skills = [];
  if (!c.tool_use || typeof c.tool_use !== "object") c.tool_use = { capability: "None", max_complexity: "" };
  if (typeof c.flavor_bio !== "string" || !c.flavor_bio) c.flavor_bio = "An AI-drafted species awaiting lore.";
  if (typeof c.appearance !== "string") c.appearance = "";
  const prior = getCreature(c.species);
  c.prime_example = prior ? isPrimeExample(prior) : false;
  if (!Array.isArray(c.images)) c.images = prior && Array.isArray(prior.images) ? cloneDeep(prior.images) : [];
  if (!Array.isArray(c.variants)) c.variants = prior && Array.isArray(prior.variants) ? cloneDeep(prior.variants) : [];
  const _tprov = tinderSettings();
  c.stat_provenance = `${_tprov.provider === "web" ? "webai-tinder" : "ollama-tinder"} (${(_tprov.provider === "web" ? _tprov.webModel : _tprov.model) || "unknown"})`;
  return c;
}
function tinderPrompt() {
  const defKeys = Object.keys(state.trainingDefs.defense_stats || {});
  const world = state.trainingDefs.world_lore_rules || {};
  const exampleSource = pickTinderShapeExample();
  const example = window.ASCEND_RULES.stripForLocal({ creatures: [JSON.parse(JSON.stringify(exampleSource))] }).creatures[0];
  delete example.origin; example.prime_example = false;
  const exampleHeading = isPrimeExample(exampleSource) ? "=== PRIME EXAMPLE (user-curated shape reference; match its structure and scale, never copy its identity) ===" : "=== SHAPE EXAMPLE (current selection fallback; match its structure and scale) ===";
  const tiers = [...new Set(state.creatures.map(c => Math.max(1, Math.round(Number(c.tier) || 1))))].sort((a, b) => a - b);
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const seed = {
    tier: pick(tiers),
    role: pick(["ambush predator", "armored guardian", "swarm trickster", "arcane artillery", "pack hunter", "scavenger", "support healer", "apex duelist", "burrow engineer", "mimic"]),
    body_plan: pick(["crustacean", "fungal", "serpentine", "avian", "amphibian", "insectoid", "mineral", "spectral", "plantlike", "mammalian"]),
    habitat_hint: pick((state.regions || []).map(r => r.name || r.region || "").filter(Boolean)) || "any"
  };
  return [
    "=== TASK ===",
    "Draft ONE new monster species for this bestiary. Reply with a single JSON object ONLY — no markdown fences, no commentary.",
    "",
    "=== WORLD RULES (obey) ===",
    ...Object.entries(world).filter(([k]) => k !== "llm_lock_warning").map(([k, v]) => `- ${k.replace(/_/g, " ")}: ${v}`),
    "- Tier 0 is banned: tier must be 1 or higher.",
    `- Core stat keys (all 15): ${ALL_STAT_KEYS.join(", ")}.`,
    `- The 14 defense_stats keys (all required, numbers): ${defKeys.join(", ")}.`,
    `- tool_use.capability is one of: None / Crude / Simple / Skilled / Expert / Master.`,
    `- Rarity is one of: ${RARITY_OPTIONS.join(" / ")}.`,
    "- prime_example is user-curated metadata; always set false on a new draft.",
    "- appearance is required: write one concrete visual paragraph (55-90 words) covering silhouette, anatomy, textures, palette, and distinctive features.",
    "",
    exampleHeading,
    JSON.stringify(example),
    "",
    "=== SKILLS CATALOGUE (existing registry: skill_id | name | activation | tags — species_skills must prefer these ids) ===",
    state.skills.map(s => `${s.skill_id} | ${s.name} | ${s.activation} | ${(s.tags || []).join("/")}`).join("\n"),
    "",
    tinderCompanionRules(),
    "",
    "=== CREATIVE SEED (incorporate) ===",
    JSON.stringify(seed),
    "",
    `=== EXISTING SPECIES (do not duplicate any of these ${state.creatures.length} names) ===`,
    state.creatures.map(c => c.species).join(", ")
  ].join("\n");
}
function tinderStreamPreview(text) {
  const t = String(text).replace(/\s+/g, " ").trim();
  return t.length > 480 ? "\u2026" + t.slice(-480) : t;
}
const OLLAMA_TIMEOUT_MS = 120000;
async function ollamaFetch(host, path, body, opts = {}) {
  const timeoutMs = opts.timeoutMs || OLLAMA_TIMEOUT_MS;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(new DOMException("Ollama request timed out after " + Math.round(timeoutMs / 1000) + "s", "TimeoutError")), timeoutMs);
  const onOuterAbort = () => ctrl.abort();
  if (opts.signal) { if (opts.signal.aborted) ctrl.abort(); else opts.signal.addEventListener("abort", onOuterAbort, { once: true }); }
  try {
    const res = await fetch(`${(host || "").replace(/\/+$/, "")}${path}`, {
      method: body ? "POST" : "GET",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal
    });
    if (!res.ok) throw new Error(`Ollama responded HTTP ${res.status}`);
    return res;
  } finally { clearTimeout(timer); if (opts.signal) opts.signal.removeEventListener("abort", onOuterAbort); }
}
function noteTinderError(msg) {
  state.tinderErrors = state.tinderErrors || [];
  state.tinderErrors.unshift({ at: new Date().toISOString(), msg: String(msg).slice(0, 200) });
  state.tinderErrors = state.tinderErrors.slice(0, 10);
}
async function ollamaChat(prompt, opts = {}) {
  const s = tinderSettings();
  if (s.provider === "web") return webChat(prompt, opts);
  const model = opts.model || s.model;
  const temperature = opts.temperature != null ? opts.temperature : (s.temperature || 0.9);
  const t0 = Date.now();
  let text = "";
  const noteHealth = (extra = {}) => { state.tinderHealth = { host: s.host, model, ms: Date.now() - t0, error: null, ...extra }; };
  const attempt = async () => ollamaFetch(s.host, "/api/chat", {
    model, stream: !!opts.streamEl,
    ...(opts.jsonFormat !== false ? { format: "json" } : {}),
    options: { temperature },
    messages: [{ role: "user", content: prompt }]
  }, { signal: opts.signal });
  let res;
  try {
    try { res = await attempt(); }
    catch (err) {
      const transient = err.name !== "AbortError" && !/timed out/i.test(err.message || "");
      if (!transient || !opts.allowRetry) throw err;
      await new Promise(r => setTimeout(r, 1200));
      res = await attempt();
    }
    if (opts.streamEl && res.body && res.body.getReader) {
      const reader = res.body.getReader(), dec = new TextDecoder();
      let buf = "", evalCount = 0, evalDur = 0, droppedChunks = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split("\n"); buf = lines.pop() || "";
        lines.forEach(l => {
          l = l.trim(); if (!l) return;
          try {
            const j = JSON.parse(l);
            const piece = (j.message && j.message.content) || "";
            if (piece) { text += piece; opts.streamEl.hidden = false; opts.streamEl.textContent = tinderStreamPreview(text); }
            if (j.eval_count != null && j.eval_duration != null) { evalCount = j.eval_count; evalDur = j.eval_duration; }
          } catch (e) { droppedChunks++; }
        });
      }
      noteHealth({ ...(evalCount && evalDur ? { tps: Math.round(evalCount / (evalDur / 1e9) * 10) / 10 } : {}), ...(droppedChunks ? { droppedChunks } : {}) });
    } else {
      const data = await res.json();
      text = (data && data.message && data.message.content) || "";
      noteHealth(data && data.eval_count != null && data.eval_duration != null ? { tps: Math.round(data.eval_count / (data.eval_duration / 1e9) * 10) / 10 } : {});
    }
  } catch (err) {
    const msg = String(err.name === "AbortError" ? "stopped by user" : (err.message || err));
    state.tinderHealth = { host: s.host, model, error: msg };
    noteTinderError(msg);
    throw err;
  }
  let out;
  try { out = JSON.parse(text); }
  catch (e) {
    try {
      const repair = await ollamaFetch(s.host, "/api/chat", {
        model, stream: false, format: "json", options: { temperature: 0 },
        messages: [{ role: "user", content: "The following text was meant to be a single JSON object but is malformed. Return ONLY the corrected JSON object \u2014 no commentary, no markdown fences.\n\n" + text.slice(0, 12000) }]
      }, { signal: opts.signal });
      const rd = await repair.json();
      out = JSON.parse(((rd && rd.message && rd.message.content) || "").trim() || text);
    } catch (err2) { throw new Error(`Model reply was not valid JSON and repair failed (${err2.message}). First 120 chars: ${text.slice(0, 120)}`); }
  }
  if (!out || typeof out !== "object" || Array.isArray(out)) throw new Error("Model did not return a JSON object");
  return out;
}
// Plain-text chat for field fills: no JSON format contract — small models are far more
// reliable at returning raw text. Strips code fences, quotes and "Label:" prefixes.
async function ollamaChatText(prompt) {
  const s = tinderSettings();
  if (s.provider === "web") return webChatText(prompt);
  const call = async (temperature) => {
    const res = await ollamaFetch(s.host, "/api/chat", { model: s.model, stream: false, options: { temperature }, messages: [{ role: "user", content: prompt }] });
    const data = await res.json();
    return String((data && data.message && data.message.content) || "").trim();
  };
  let text = "";
  try { text = await call(s.temperature || 0.9); }
  catch (e) { text = await call(0.2); }
  if (!text) text = await call(0.2);
  text = text.replace(/^```[a-z]*\n?/i, "").replace(/```\s*$/, "").trim();
  text = text.replace(/^(?:text|bio|lore|notes|effect|answer)\s*[:：]\s*/i, "").trim();
  if (/^["“'](.*)["”']$/s.test(text)) text = text.replace(/^["“'](.*)["”']$/s, "$1").trim();
  if (!text) throw new Error(`Ollama returned an empty reply (retried at temp 0.2) — raw model output was empty for: "${prompt.slice(0, 90)}…"`);
  return text;
}
// --- Web AI providers (any OpenAI-compatible /chat/completions endpoint: OpenAI, Mistral,
// Groq, OpenRouter, Together, DeepSeek, local LM Studio / vLLM servers...) ---
function tinderWebBase() { const s = tinderSettings(); return (s.webBaseUrl || "").replace(/\/+$/, ""); }
async function webFetch(path, body, opts = {}) {
  const s = tinderSettings();
  const base = tinderWebBase();
  if (!base) throw new Error("Web AI: no API base URL set — pick a provider in the tinder settings");
  const timeoutMs = opts.timeoutMs || OLLAMA_TIMEOUT_MS;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(new DOMException("Web AI request timed out after " + Math.round(timeoutMs / 1000) + "s", "TimeoutError")), timeoutMs);
  const onOuterAbort = () => ctrl.abort();
  if (opts.signal) { if (opts.signal.aborted) ctrl.abort(); else opts.signal.addEventListener("abort", onOuterAbort, { once: true }); }
  try {
    const res = await fetch(`${base}${path}`, {
      method: body ? "POST" : "GET",
      headers: Object.assign({ "Content-Type": "application/json" }, s.webApiKey ? { Authorization: `Bearer ${s.webApiKey}` } : {}),
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal
    });
    if (!res.ok) {
      let detail = "";
      try { detail = (await res.text()).slice(0, 180); } catch (e) {}
      throw new Error(`Web AI responded HTTP ${res.status}${detail ? ` — ${detail}` : ""}`);
    }
    return res;
  } finally { clearTimeout(timer); if (opts.signal) opts.signal.removeEventListener("abort", onOuterAbort); }
}
async function webChatRaw(prompt, temperature, streamEl, signal) {
  const s = tinderSettings();
  const res = await webFetch("/chat/completions", { model: s.webModel, stream: !!streamEl, temperature, messages: [{ role: "user", content: prompt }] }, { signal });
  if (streamEl && res.body && res.body.getReader) {
    const reader = res.body.getReader(), dec = new TextDecoder();
    let buf = "", text = "", droppedChunks = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      const lines = buf.split("\n"); buf = lines.pop() || "";
      lines.forEach(l => {
        l = l.trim(); if (!l.startsWith("data:")) return;
        const payload = l.slice(5).trim();
        if (payload === "[DONE]") return;
        try {
          const j = JSON.parse(payload);
          const ch = (j.choices && j.choices[0]) || {};
          const piece = (ch.delta && ch.delta.content) || (ch.message && ch.message.content) || "";
          if (piece) { text += piece; streamEl.hidden = false; streamEl.textContent = tinderStreamPreview(text); }
        } catch (e) { droppedChunks++; }
      });
    }
    if (droppedChunks) { state.tinderHealth = state.tinderHealth || {}; state.tinderHealth.droppedChunks = (state.tinderHealth.droppedChunks || 0) + droppedChunks; }
    return text;
  }
  const data = await res.json();
  return String((data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || "");
}
async function webChat(prompt, opts = {}) {
  const s = tinderSettings();
  if (!s.webModel) throw new Error("Web AI: pick a model first");
  const temperature = opts.temperature != null ? opts.temperature : (s.temperature || 0.9);
  const t0 = Date.now();
  let text = "";
  const noteHealth = (extra = {}) => { state.tinderHealth = { host: tinderWebBase(), model: s.webModel, ms: Date.now() - t0, error: null, ...extra }; };
  const attempt = async () => webChatRaw(prompt, temperature, opts.streamEl, opts.signal);
  try {
    try { text = await attempt(); }
    catch (err) {
      const transient = err.name !== "AbortError" && !/timed out/i.test(err.message || "");
      if (!transient || !opts.allowRetry) throw err;
      await new Promise(r => setTimeout(r, 1200));
      text = await attempt();
    }
    noteHealth();
  } catch (err) {
    const msg = String(err.name === "AbortError" ? "stopped by user" : (err.message || err));
    state.tinderHealth = { host: tinderWebBase(), model: s.webModel, error: msg };
    noteTinderError(msg);
    throw err;
  }
  let out;
  try { out = JSON.parse(text); }
  catch (e) {
    try {
      const repair = await webChatRaw("The following text was meant to be a single JSON object but is malformed. Return ONLY the corrected JSON object \u2014 no commentary, no markdown fences.\n\n" + text.slice(0, 12000), 0, null, opts.signal);
      out = JSON.parse((repair || "").trim() || text);
    } catch (err2) { throw new Error(`Model reply was not valid JSON and repair failed (${err2.message}). First 120 chars: ${text.slice(0, 120)}`); }
  }
  if (!out || typeof out !== "object" || Array.isArray(out)) throw new Error("Model did not return a JSON object");
  return out;
}
async function webChatText(prompt) {
  const s = tinderSettings();
  const call = async (temperature) => (await webChatRaw(prompt, temperature, null, null)).trim();
  let text = "";
  try { text = await call(s.temperature || 0.9); }
  catch (e) { text = await call(0.2); }
  if (!text) text = await call(0.2);
  text = text.replace(/^```[a-z]*\n?/i, "").replace(/```\s*$/, "").trim();
  text = text.replace(/^(?:text|bio|lore|notes|effect|answer)\s*[:：]\s*/i, "").trim();
  if (/^["“'](.*)["”']$/s.test(text)) text = text.replace(/^["“'](.*)["”']$/s, "$1").trim();
  if (!text) throw new Error(`Web AI returned an empty reply (retried at temp 0.2) — raw model output was empty for: "${prompt.slice(0, 90)}…"`);
  return text;
}
async function tinderProviderText(prompt) {
  const s = tinderSettings();
  return s.provider === "web" ? webChatText(prompt) : ollamaChatText(prompt);
}
function tinderTally() { if (!state.tinderTally) state.tinderTally = { approved: [], rejected: [] }; return state.tinderTally; }
function tinderSkillBlueprints() {
  const active = state.skills.find(s => s.activation === "Active") || state.skills[0];
  const passive = state.skills.find(s => s.activation === "Passive") || state.skills[1] || active;
  const equip = state.equipment || [];
  const weapon = equip.find(e => e.slot === "Weapon") || equip[0];
  const armor = equip.find(e => e.slot === "Armor") || equip[1] || weapon;
  return { active, passive, weapon, armor };
}
function tinderCompanionRules() {
  const bp = tinderSkillBlueprints();
  return [
    "=== COMPANION RECORDS (new skills / equipment for this creature) ===",
    "- Every new skill and equipment record MUST include `danger_rank` in `F|D|C|B|A|S|SS|SSS` + `Low|Mid|High` form (e.g. `C-Mid`). Choose a band from comparable catalogue entries; use `F-Low` only as the explicit placeholder when uncertain.",
    "- `species_skills` must PREFER existing `skill_id`s from the catalogue above (1-2 starter skills, matching the creature's concept).",
    "- Only invent a NEW skill when the concept truly needs one that does not exist: put full `skills.json`-shaped records in a top-level `new_skills` array (blueprints below: Pure Active has NO stat_buffs; Pure Passive has NO base_power/damage_types).",
    "- Optionally attach ONE fitting new item in a top-level `new_equipment` array (full `equipment.json`-shaped record; armor buffs apply in combat only, never toward evolution requirements).",
    "- New ids must be snake_case and must not duplicate the catalogue.",
    "",
    ...((state.tinderCompanionRejects || []).length ? [
      "=== REJECTED ABILITIES (you proposed these before and the user REJECTED them — do NOT include them or near-variants in new_skills/new_equipment; do not build the creature's concept around them) ===",
      ...state.tinderCompanionRejects.map(r => `- ${r}`),
      ""
    ] : []),
    "=== SKILL BLUEPRINT (existing real skill, Active — copy this structure) ===",
    JSON.stringify(bp.active),
    "",
    "=== SKILL BLUEPRINT (existing real skill, Passive) ===",
    JSON.stringify(bp.passive),
    "",
    "=== EQUIPMENT BLUEPRINTS (existing real items — copy this structure) ===",
    JSON.stringify(bp.weapon),
    JSON.stringify(bp.armor),
    "",
    "=== REPLY SHAPE ===",
    "One JSON object: { \"creature\": <the full creature record>, \"new_skills\": <array, may be []>, \"new_equipment\": <array, may be []> }"
  ].join("\n");
}
function tinderAutoAttach(targetFile) {
  const t = targetFile || "";
  const sections = [];
  const keyList = v => Array.isArray(v) ? v : v && typeof v === "object" ? Object.keys(v) : [];
  const names = state.creatures.map(c => c.species);
  const monsterTags = keyList(state.trainingDefs.tags);
  const skillTags = keyList(state.trainingDefs.skill_tags);
  const conditions = keyList(state.trainingDefs.special_conditions);
  const skillRegistry = state.skills.map(s => `${s.skill_id} | ${s.name} | ${s.activation} | ${(s.tags || []).join("/")}`).join("\n");
  const shapeSource = pickTinderShapeExample();
  const creatureExample = window.ASCEND_RULES.stripForLocal({ creatures: [JSON.parse(JSON.stringify(shapeSource))] }).creatures[0];
  delete creatureExample.origin; creatureExample.prime_example = false;
  if (!t || t.includes("creatures")) {
    sections.push(["data/creatures.json — ALL existing species names (do not duplicate any)", names.join(", ")]);
    sections.push([isPrimeExample(shapeSource) ? "data/creatures.json — PRIME EXAMPLE (user-curated shape and stat-scale reference; do not copy species identity)" : "data/creatures.json — LIVE shape example (current selection fallback)", JSON.stringify(creatureExample)]);
    sections.push(["data/skills.json — LIVE skill registry (skill_id | name | activation | tags) — species_skills must prefer these ids", skillRegistry]);
    sections.push(["data/training_definitions.json — LIVE skill tags available for species proficiency_grants", skillTags.join(", ")]);
    sections.push(["SPECIES PROFICIENCY RULE — optional {tag, levels} grants boost matching skill tags; descendants inherit the highest level per tag; the highest matching tag adds to a skill's effective level up to its max_level", "Use exact tags from the live list above. Do not invent tags or grant proficiency by broad category unless that category is an actual skill tag."]);
    sections.push(["COMPANION RECORDS — the creature may attach new skills/equipment via top-level new_skills / new_equipment arrays (blueprints + reply shape below)", tinderCompanionRules()]);
    sections.push(["data/training_definitions.json — LIVE monster tags", monsterTags.join(", ")]);
    sections.push(["data/regions.json — LIVE regions", (state.regions || []).map(r => r.name || r.region_id).join(", ")]);
  }
  if (t.includes("evolutions")) {
    const good = state.evolutions.find(e => e.variant_flags?.is_bad_evolution === false) || state.evolutions[0];
    const bad = state.evolutions.find(e => e.variant_flags?.is_bad_evolution === true) || state.evolutions[1];
    sections.push(["data/creatures.json — ALL species names (source_species/target_species MUST be existing species)", names.join(", ")]);
    sections.push(["data/evolutions.json — LIVE example path (standard)", JSON.stringify(good)]);
    sections.push(["data/evolutions.json — LIVE example path (Fallen/bad)", JSON.stringify(bad)]);
    sections.push(["data/skills.json — LIVE skill names usable in requirements.skills", state.skills.map(s => s.name).join(", ")]);
    sections.push(["data/training_definitions.json — LIVE special_conditions usable in requirements.special_conditions (key — definition)", conditions.map(k => `${k} — ${String((state.trainingDefs.special_conditions || {})[k] || "").slice(0, 120)}`).join("\n")]);
  }
  if (t.includes("skills")) {
    sections.push(["data/skills.json — LIVE skill registry (do not duplicate any skill_id; prerequisites may only use these ids)", skillRegistry]);
    sections.push(["data/training_definitions.json — LIVE skill tags", skillTags.join(", ")]);
  }
  if (t.includes("equipment")) {
    sections.push(["data/equipment.json — LIVE equipment registry (do not duplicate any equip_id)", state.equipment.map(e => `${e.equip_id} | ${e.name} | ${e.slot}`).join("\n")]);
  }
  if (t.includes("training_definitions")) {
    const defs = state.trainingDefs.special_conditions || {};
    sections.push(["data/training_definitions.json — LIVE monster tags (do not duplicate)", monsterTags.join(", ")]);
    sections.push(["data/training_definitions.json — LIVE skill tags (do not duplicate)", skillTags.join(", ")]);
    sections.push(["data/training_definitions.json — LIVE special_conditions (do not duplicate; key — definition)", conditions.map(k => `${k} — ${String(defs[k] || "").slice(0, 120)}`).join("\n")]);
  }
  if (!sections.length) return "";
  return "\n\n=== AUTO-ATTACHED LIVE FILES (current app state — these SUPERSEDE any static lists mentioned above) ===\n" +
    sections.map(([label, body]) => `--- ${label} ---\n${body}`).join("\n\n");
}
function tinderStage(html) { const st = loader.$("tinderStage"); if (st) st.innerHTML = html; }
function tinderTemplates() { return promptTemplates().filter(t => t.use); }
function tinderClassify(rec) {
  if (!rec || typeof rec !== "object" || Array.isArray(rec)) return "unknown";
  if (typeof rec.species === "string") return "creature";
  if (typeof rec.skill_id === "string") return "skill";
  if (typeof rec.equip_id === "string") return "equipment";
  if (typeof rec.node_id === "string") return "evolution";
  const keys = Object.keys(rec);
  if (keys.length === 1 && typeof rec[keys[0]] !== "object") return "trainingdef";
  return "unknown";
}
function tinderNormalizeRecord(raw, companionOf) {
  const kind = tinderClassify(raw);
  let item;
  if (kind === "creature") item = { kind, rec: tinderNormalize(migrateDataset({ creatures: [raw] }).creatures[0]) };
  else if (kind === "skill") { migrateDataset({ skills: [raw] }); item = { kind, rec: raw }; }
  else if (kind === "equipment") { migrateDataset({ equipment: [raw] }); item = { kind, rec: raw }; }
  else item = { kind, rec: raw };
  if (companionOf) item.companionOf = companionOf;
  return item;
}
function tinderSplitCompanions(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return [{ raw }];
  if (!Array.isArray(raw.new_skills) && !Array.isArray(raw.new_equipment)) return [{ raw }];
  const out = [];
  const creature = raw.creature && typeof raw.creature === "object" && !Array.isArray(raw.creature) ? raw.creature
    : raw.species ? Object.assign({}, raw) : null;
  if (creature) {
    delete creature.new_skills; delete creature.new_equipment;
    const cname = creature.species || "the creature";
    (raw.new_skills || []).forEach(s => { if (s && typeof s === "object" && !Array.isArray(s)) out.push({ raw: s, companionOf: cname }); });
    (raw.new_equipment || []).forEach(e => { if (e && typeof e === "object" && !Array.isArray(e)) out.push({ raw: e, companionOf: cname }); });
    out.push({ raw: creature });
  }
  return out.length ? out : [{ raw }];
}
function tinderDup(item) {
  if (!item || !item.rec) return null;
  if (item.kind === "creature") return getCreature(item.rec.species) ? "species name" : null;
  if (item.kind === "skill") return state.skills.some(s => s.skill_id === item.rec.skill_id) ? "skill_id" : null;
  if (item.kind === "equipment") return state.equipment.some(e => e.equip_id === item.rec.equip_id) ? "equip_id" : null;
  if (item.kind === "evolution") return state.evolutions.some(e => e.node_id === item.rec.node_id) ? "node_id" : null;
  if (item.kind === "trainingdef") { const k = Object.keys(item.rec)[0]; return state.trainingDefs[k] !== undefined ? "training-def key" : null; }
  return null;
}
function tinderLabel(item) {
  if (!item || !item.rec) return "?";
  if (item.kind === "oddverdict") return `odd-out: ${item.rec.odd_one || "?"}`;
  return item.rec.species || item.rec.skill_id || item.rec.equip_id || item.rec.node_id || Object.keys(item.rec)[0] || "?";
}
function tinderTargetFile(kind) {
  return { creature: "data/creatures.json", skill: "data/skills.json", equipment: "data/equipment.json", evolution: "data/evolutions.json", trainingdef: "data/training_definitions.json", unknown: "review only" }[kind] || "review only";
}
function tinderBacklogTarget() { const s = tinderSettings(); const n = Math.round(Number(s.deckSize)); return Number.isFinite(n) ? Math.min(10, Math.max(1, n)) : 2; }
function tinderCurrent() { return (state.tinderBacklog || [])[0] || null; }
function tinderPromptFor() {
  const s = tinderSettings();
  const tpls = tinderTemplates();
  const idx = Number.isInteger(s.templateIdx) && s.templateIdx >= 0 && s.templateIdx < tpls.length ? s.templateIdx : -1;
  if (s.balanceMode) {
    let target = null;
    if (Array.isArray(state.balanceQueue) && state.balanceQueue.length) {
      const qsp = state.balanceQueue.find(n => getCreature(n));
      if (qsp) target = getCreature(qsp);
    }
    if (!target) target = s.balanceRandom || !getCreature(state.selectedSpecies)
      ? state.creatures[Math.floor(Math.random() * state.creatures.length)]
      : getCreature(state.selectedSpecies);
    if (!target) return { prompt: tinderPrompt(), tplName: "balance (no creatures — fell back to draft)" };
    const R = window.ASCEND_RULES;
    const key = R.dangerBandKey(target.danger_rank);
    const bands = R.powerBandsByDanger(state.creatures, powerScore);
    const band = bands[key] || { lo: null, hi: null, count: 0 };
    const peers = state.creatures.filter(c => c.species !== target.species && R.dangerBandKey(c.danger_rank) === key)
      .sort((a, b) => powerScore(a) - powerScore(b));
    const midPeer = peers.length ? peers[Math.floor(peers.length / 2)] : null;
    const strip = c => { const x = JSON.parse(JSON.stringify(c)); delete x.origin; delete x.notes; delete x.stat_provenance; return x; };
    const ladder = R.DANGER_RANKS.map(r => `${r}: ${R.DANGER_BANDS.map(b => { const bb = bands[`${r}-${b}`]; return `${b} ${bb ? `${bb.lo}–${bb.hi} (n=${bb.count})` : "(no data)"}`; }).join(", ")}`).join("\n");
    const prompt = [
      "=== TASK ===",
      `Rebalance the ONE existing monster below so its power fits its danger rank band ${key}. Reply with the FULL updated creature JSON object ONLY — no markdown fences, no commentary.`,
      "",
      "=== BALANCE RULE ===",
      "Similar danger rank = similar power. The Low / Mid / High sub-bands under each rank carry the power scale; Tier only tracks evolution progress and must NOT be used to justify stronger stats.",
      "",
      `=== TARGET BAND: ${key} ===`,
      band.lo != null ? `Expected power range: ${band.lo}–${band.hi} (from ${band.count} same-band monsters; band median shown in the ladder below)` : `No same-band data yet — match the closest band in the ladder.`,
      `Current power of the target: ${powerScore(target)}`,
      "",
      "=== POWER LADDER (power ranges derived from this dataset) ===",
      ladder,
      "",
      midPeer ? `=== SAME-BAND REFERENCE (median-powered peer: ${midPeer.species}) ===` : "=== SAME-BAND REFERENCE ===",
      midPeer ? JSON.stringify(strip(midPeer)) : "(none)",
      "",
      "=== CREATURE TO REBALANCE ===",
      JSON.stringify(strip(target)),
      "",
      "=== HARD CONSTRAINTS ===",
      `- Keep unchanged: species, id, tier, danger_rank (stays ${key}), rarity, tags, names, images.`,
      "- You MAY change: base_stats, defense_stats, species_skills (swap skills or adjust entries), climate, habitat, flavor_bio, ecology fields.",
      "- Aim the result at the MIDDLE of the expected power range, not the edge.",
      "- Keep the creature's identity: do not turn a pack ambusher into a fortress unless the band demands it; adjust rather than redesign.",
      `- All 15 stat keys required: ${ALL_STAT_KEYS.join(", ")}. All defense_stats keys required (numbers).`
    ].join("\n");
    return { prompt, tplName: `balance: ${target.species} → ${key}` };
  }
  if (s.oddMode) {
    const R = window.ASCEND_RULES;
    const bands = R.powerBandsByDanger(state.creatures, powerScore);
    const ladder = R.DANGER_RANKS.map(r => `${r}: ${R.DANGER_BANDS.map(b => { const bb = bands[`${r}-${b}`]; return `${b} ${bb ? `${bb.lo}–${bb.hi} (n=${bb.count})` : "(no data)"}`; }).join(", ")}`).join("\n");
    const pool = [...state.creatures];
    const sample = [];
    const used = new Set();
    while (sample.length < Math.min(10, pool.length)) {
      const i = Math.floor(Math.random() * pool.length);
      if (used.has(i)) continue;
      used.add(i);
      sample.push(pool[i]);
    }
    const strip = c => { const x = JSON.parse(JSON.stringify(c)); delete x.origin; delete x.notes; delete x.stat_provenance; return x; };
    const prompt = [
      "=== TASK ===",
      "Below are 10 monster records from ONE bestiary. Exactly one of them does not fit with the rest of the system — power far outside its danger-rank band, behavior/stats incoherent with the world rules, or a near-duplicate of another card in the sample. Identify it and propose a fix.",
      "Reply with a single JSON object ONLY — no markdown fences, no commentary — shaped exactly:",
      '{"odd_one": "<species name of the odd card>", "reason": "<1-3 sentences: why it does not fit>", "fix": { ...the FULL corrected creature record... }}',
      "",
      "=== BALANCE RULE (the system's core law) ===",
      "Similar danger rank = similar power. The Low / Mid / High sub-bands under each rank carry the power scale; Tier only tracks evolution progress.",
      "",
      "=== POWER LADDER (expected power ranges derived from this dataset) ===",
      ladder,
      "",
      "=== THE 10 CARDS ===",
      sample.map(c => JSON.stringify(strip(c))).join("\n"),
      "",
      "=== HARD CONSTRAINTS ===",
      "- odd_one MUST be one of the 10 species names above, copied exactly.",
      "- fix must stay the SAME species (keep species, id, tier, danger_rank, rarity, names, images) unless the misfit IS the rank itself; you MAY change base_stats, defense_stats, species_skills, tags, climate, habitat, flavor_bio to make it fit.",
      "- If the creature's rank is wrong for its power, moving its danger_rank is a valid fix ONLY together with stats that match the new band's range.",
      "- Aim the fixed creature at the MIDDLE of its band's expected range.",
      "- If nothing is badly wrong, pick the weakest offender and keep the fix minimal."
    ].join("\n");
    return { prompt, tplName: "odd-one-out system review" };
  }
  if (s.litePrompt) {
    const defKeys = Object.keys(state.trainingDefs.defense_stats || {});
    const exampleSource = pickTinderShapeExample();
    const example = window.ASCEND_RULES.stripForLocal({ creatures: [JSON.parse(JSON.stringify(exampleSource))] }).creatures[0];
    delete example.origin; example.prime_example = false;
    const prompt = [
      "=== TASK ===",
      "Draft ONE new monster species for this bestiary. Reply with a single JSON object ONLY — no markdown fences, no commentary.",
      "",
      "=== CORE RULES ===",
      "- Tier 0 is banned: tier must be 1 or higher.",
      `- Core stat keys: ${ALL_STAT_KEYS.join(", ")}.`,
      `- All 14 defense_stats keys required (numbers): ${defKeys.join(", ")}.`,
      `- Rarity: one of ${RARITY_OPTIONS.join(" / ")}.`,
      "- prime_example is user-curated metadata; always set false on a new draft.",
      "- appearance is required: write one concrete visual paragraph (55-90 words) covering silhouette, anatomy, textures, palette, and distinctive features.",
      "",
      isPrimeExample(exampleSource) ? "=== PRIME EXAMPLE (user-curated shape reference; match its structure and scale, never copy its identity) ===" : "=== SHAPE EXAMPLE (current selection fallback; match its structure and scale) ===",
      JSON.stringify(example),
      "",
      `=== EXISTING SPECIES (do not duplicate these names) ===`,
      state.creatures.map(c => c.species).join(", ")
    ].join("\n");
    return { prompt, tplName: "lite prompt (context-saver)" };
  }
  return { prompt: idx >= 0 ? tpls[idx].filled + tinderAutoAttach(tpls[idx].target) : tinderPrompt(), tplName: idx >= 0 ? tpls[idx].title : "built-in single-species draft" };
}
function tinderTokenEstimate(prompt) { return Math.round(prompt.length / 4); }
function tinderHealthHtml() {
  const h = state.tinderHealth;
  if (!h) return "";
  const bits = [];
  if (h.host) bits.push(`host <b class="text-slate-300">${escapeHtml(h.host)}</b>`);
  if (h.model) bits.push(`model <b class="text-slate-300">${escapeHtml(h.model)}</b>`);
  if (h.tps) bits.push(`<span class="text-emerald-300">${h.tps} tok/s</span>`);
  if (h.ms) bits.push(`${(h.ms / 1000).toFixed(1)}s`);
  if (h.droppedChunks) bits.push(`<span class="text-amber-300">${h.droppedChunks} malformed stream chunks dropped</span>`);
  if (h.error) bits.push(`<span class="text-rose-300">last error: ${escapeHtml(h.error)}</span>`);
  const errs = state.tinderErrors || [];
  if (errs.length > 1) bits.push(`<span title="${escapeHtml(errs.slice(0, 5).map(e => `${e.at.slice(11, 19)} ${e.msg}`).join("\n"))}" class="text-slate-500 cursor-help">${errs.length} recent errors</span>`);
  return bits.length ? `<span class="text-[10px] text-slate-500"> · ${bits.join(" · ")}</span>` : "";
}
function tinderContextWarning() {
  const s = tinderSettings();
  const est = state.tinderLastEstimate;
  if (!s.contextLength || !est) return "";
  if (est > s.contextLength) return ` <span class="text-rose-300" title="Chars/4 estimate vs the model's /api/show context_length">⚠ prompt ≈ ${est} tok EXCEEDS context ${s.contextLength} — output will be truncated; use the lite prompt or a bigger-context model</span>`;
  if (est > s.contextLength * 0.8) return ` <span class="text-amber-300" title="Chars/4 estimate vs the model's /api/show context_length">⚠ prompt ≈ ${est} tok is near the ${s.contextLength}-token context</span>`;
  return "";
}
function tinderStatus() {
  const el = loader.$("tinderBacklogLine");
  if (!el) return;
  const t = tinderTally(), n = (state.tinderBacklog || []).length;
  let s = `deck: <b class="text-slate-300">${n}</b> ready${state.tinderBusy ? ` · generating next&hellip; <button id="btnTinderStop" class="underline text-rose-300 hover:text-rose-200">stop</button>` : ""} · <span class="text-emerald-300">${t.approved.length} approved</span> · <span class="text-rose-300">${t.rejected.length} rejected</span>${tinderHealthHtml()}${tinderContextWarning()}`;
  if (state.tinderPaused && state.tinderLastError) s += ` · <span class="text-amber-300">paused: ${escapeHtml(state.tinderLastError)}</span>`;
  const la = state.tinderLastApproved;
  if (la && getCreature(la)) s += ` · <button id="btnTinderLocate" class="underline decoration-sky-400/40 hover:text-sky-200 text-sky-300">show ${escapeHtml(la)} on the map</button>`;
  el.innerHTML = s;
}
function tinderPump() {
  if (state.tinderBusy || state.tinderPaused) return;
  if ((state.tinderBacklog || []).length >= tinderBacklogTarget()) return;
  const s = tinderSettings();
  const _hasModel = s.provider === "web" ? !!s.webModel : !!s.model;
  if (!_hasModel) { state.tinderPaused = true; state.tinderLastError = "pick a model and click Connect"; tinderStatus(); tinderShow(); return; }
  state.tinderBusy = true;
  const { prompt, tplName } = tinderPromptFor();
  state.tinderLastEstimate = tinderTokenEstimate(prompt);
  state.tinderLastTplName = tplName;
  state.tinderAbort = new AbortController();
  tinderStatus(); tinderShow();
  ollamaChat(prompt, { streamEl: loader.$("tinderStream"), signal: state.tinderAbort.signal, allowRetry: true }).then(raw => {
    state.tinderBusy = false; state.tinderAbort = null;
    if (s.oddMode && !s.balanceMode) {
      const v = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : null;
      if (v && v.odd_one && v.fix && typeof v.fix === "object" && !Array.isArray(v.fix)) {
        state.tinderLastError = null;
        state.tinderBacklog = state.tinderBacklog || [];
        state.tinderBacklog.push({ kind: "oddverdict", rec: v });
      } else { state.tinderPaused = true; state.tinderLastError = "odd-one-out reply missing odd_one/fix — raw shape: " + (Array.isArray(raw) ? "array" : typeof raw); }
      tinderStatus();
      tinderShow();
      tinderPump();
      return;
    }
    const parts = (Array.isArray(raw) ? raw.map(r => ({ raw: r })) : tinderSplitCompanions(raw))
      .filter(p => p.raw && typeof p.raw === "object" && !Array.isArray(p.raw));
    if (!parts.length) { state.tinderPaused = true; state.tinderLastError = "model returned no usable records"; }
    else {
      state.tinderLastError = null;
      state.tinderBacklog = state.tinderBacklog || [];
      parts.forEach(p => state.tinderBacklog.push(tinderNormalizeRecord(p.raw, p.companionOf)));
    }
    tinderStatus();
    tinderShow();
    tinderPump();
  }).catch(err => {
    state.tinderBusy = false; state.tinderAbort = null;
    state.tinderPaused = true;
    state.tinderLastError = err.name === "AbortError" ? "stopped by user" : String(err.message || err);
    tinderStatus();
    tinderShow();
  });
}
function tinderEnsure() { state.tinderPaused = false; state.tinderLastError = null; tinderStatus(); tinderShow(); tinderPump(); }
function tinderBatchRun(n) {
  state.tinderBatch = { left: Math.max(1, Math.min(50, Number(n) || 10)) };
  tinderStatus();
  tinderBatchStep();
}
function tinderBatchStop(msg) {
  const done = state.tinderBatch ? state.tinderBatch.done || 0 : 0;
  state.tinderBatch = null;
  tinderStatus();
  if (msg !== false) showToast(done ? `Batch finished — ${done} card${done === 1 ? "" : "s"} processed.` : "Batch stopped.", "info");
}
function tinderBatchStep() {
  const b = state.tinderBatch;
  if (!b) return;
  if (b.left <= 0) { tinderBatchStop(); return; }
  const item = tinderCurrent();
  if (!item) {
    if (state.tinderPaused) tinderBatchStop();
    return;
  }
  b.left--; b.done = (b.done || 0) + 1;
  if (tinderDup(item)) { tinderSkip(); tinderStatus(); setTimeout(tinderBatchStep, 120); return; }
  tinderApprove();
  tinderStatus();
  setTimeout(tinderBatchStep, 150);
}
function tinderBatchStatusHtml() {
  const b = state.tinderBatch;
  if (!b) return `<button id="btnTinderBatch" class="px-2.5 py-1 rounded-lg text-[11px] bg-[#161c2c] border border-[#2f3b56] text-slate-300 hover:border-amber-400/50 transition" title="Auto-review: approve non-duplicates, skip duplicates, until the count runs out">Batch: 10</button>`;
  return `<span class="px-2.5 py-1 rounded-lg text-[11px] bg-amber-500/20 border border-amber-400/50 text-amber-100">batch: ${b.left} left · <button id="btnTinderBatchStop" class="underline">stop</button></span>`;
}
function tinderExportSession() {
  const t = tinderTally();
  const s = tinderSettings();
  const lines = [
    "## Monster Tinder session", "",
    `- model: \`${(s.provider === "web" ? s.webModel : s.model) || "unknown"}\` via \`${s.provider === "web" ? tinderWebBase() : s.host}\``,
    `- approved: ${t.approved.length} · rejected: ${t.rejected.length}`, ""
  ];
  if (t.approved.length) { lines.push("### Approved", ""); t.approved.forEach(a => lines.push(`- ${a}`)); lines.push(""); }
  if (t.rejected.length) { lines.push("### Rejected", ""); t.rejected.forEach(r => lines.push(`- ${r}`)); lines.push(""); }
  if ((state.tinderOddLog || []).length) {
    lines.push("### Odd-one-out reviews", "");
    state.tinderOddLog.forEach(o => lines.push(`- ${o.at.slice(0, 16)} — ${o.odd_one}${o.applied ? " (fix applied)" : " (dismissed)"}: ${o.reason}`));
    lines.push("");
  }
  downloadText("tinder_session.md", lines.join("\n"));
  showToast("Session exported as markdown.", "success");
}
function tinderStatChip(label, val, cls) {
  return `<span class="px-1.5 py-0.5 rounded text-[10px] border ${cls}">${escapeHtml(label)}: <b>${escapeHtml(String(val))}</b></span>`;
}
function tinderEvolutionBody(rec) {
  const req = rec.requirements || {}, flags = rec.variant_flags || {};
  const spChip = (name, fallback) => { const c = getCreature(name); return `<span class="px-2 py-1 rounded-lg text-xs font-semibold ${c ? "bg-[#161e2f] border border-[#2d3a55] text-slate-100" : "bg-[#161e2f] border border-dashed border-[#32405e] text-slate-300"}">${escapeHtml(name)}${c ? ` <span class="text-amber-300 text-[10px]">T${c.tier}</span>` : ` <span class="text-slate-500 text-[10px]" title="Not in the roster yet — the creature card should arrive separately">${fallback}</span>`}</span>`; };
  const battles = req.battles || {};
  const skillNames = (req.skills || []).map(s => { const sk = findSkillByNameOrId(s); return sk ? sk.name : s; });
  const flagChips = [
    flags.is_bad_evolution ? `<span class="px-1.5 py-0.5 rounded text-[10px] bg-rose-500/15 text-rose-200 border border-rose-500/30">Fallen path</span>` : "",
    flags.is_class_variant ? `<span class="px-1.5 py-0.5 rounded text-[10px] bg-violet-500/15 text-violet-200 border border-violet-400/30">Class variant</span>` : flags.is_variant ? `<span class="px-1.5 py-0.5 rounded text-[10px] bg-violet-500/15 text-violet-200 border border-violet-400/30">Variant</span>` : "",
    flags.is_secret ? `<span class="px-1.5 py-0.5 rounded text-[10px] bg-purple-500/20 text-purple-200 border border-purple-400/40">Secret</span>` : "",
    flags.rare_species ? `<span class="px-1.5 py-0.5 rounded text-[10px] bg-amber-500/15 text-amber-200 border border-amber-400/30">Rare species</span>` : "",
    flags.blessing_required ? `<span class="px-1.5 py-0.5 rounded text-[10px] bg-violet-500/15 text-violet-200 border border-violet-400/30">Blessing: ${escapeHtml(flags.blessing_patron || "none")}</span>` : "",
    flags.gender_role && flags.gender_role !== "neutral" ? `<span class="px-1.5 py-0.5 rounded text-[10px] bg-[#1c2436] text-slate-200 border border-[#2d3852]">${escapeHtml(flags.gender_role)}</span>` : ""
  ].filter(Boolean).join("");
  const careRows = Object.entries(req.care_stats || {}).map(([k, v]) => tinderStatChip(k, v, "bg-[#182135] border-[#2d3b59] text-violet-200")).join(" ");
  const combatRows = Object.entries(req.combat_stats || {}).map(([k, v]) => tinderStatChip(k, v, "bg-[#182135] border-[#2d3b59] text-amber-200")).join(" ");
  const defRows = Object.entries(req.defense_stats || {}).map(([k, v]) => tinderStatChip(k, v, "bg-[#182135] border-[#2d3b59] text-sky-200")).join(" ");
  return `<div class="space-y-2.5">
    <div class="flex flex-wrap items-center gap-2">${spChip(rec.source_species, "?")}<span class="text-amber-300">&rarr;</span>${spChip(rec.target_species, "?")}</div>
    <div class="flex flex-wrap items-center gap-1.5">
      <span class="px-2 py-0.5 rounded bg-[#182135] border border-[#2d3b59] text-amber-200 text-[10px]">Quota: meet <b>${escapeHtml(String(rec.required_quota ?? "?"))}</b></span>
      <span class="px-2 py-0.5 rounded bg-[#182135] border border-[#2d3b59] text-sky-200 text-[10px]">Priority <b>${escapeHtml(String(rec.priority ?? "?"))}</b></span>
      <span class="px-2 py-0.5 rounded bg-[#182135] border border-[#2d3b59] text-[10px] text-slate-200">Level &ge; <b>${escapeHtml(String(req.level ?? 1))}</b></span>
      <span class="px-2 py-0.5 rounded bg-[#182135] border border-[#2d3b59] text-[10px] text-slate-200">Age &ge; <b>${escapeHtml(String(req.age_days ?? 0))}d</b></span>
      ${req.time_of_day && req.time_of_day !== "any" ? tinderStatChip("Time", req.time_of_day, "bg-[#182135] border-[#2d3b59] text-slate-200") : ""}
      ${req.environment && req.environment !== "any" ? tinderStatChip("Env", req.environment, "bg-emerald-500/10 border-emerald-400/30 text-emerald-200") : ""}
      ${req.item_trigger ? tinderStatChip("Item", req.item_trigger, "bg-violet-500/15 border-violet-400/30 text-violet-200") : ""}
      ${req.dojo_locked ? `<span class="px-1.5 py-0.5 rounded text-[10px] bg-rose-500/20 border border-rose-400/40 text-rose-200">Dojo locked</span>` : ""}
      <span class="text-[10px]" title="Quota difficulty (1-5)">${difficultyStars(quotaDifficulty(rec))}</span>
      ${flagChips}
    </div>
    ${combatRows || defRows || careRows ? `<div class="bg-[#0d111a] border border-[#222c42] rounded-lg p-2.5 space-y-1.5 text-[11px]">
      ${combatRows ? `<div><span class="text-[10px] uppercase tracking-wider text-slate-500">Combat stats</span><div class="flex flex-wrap gap-1 mt-1">${combatRows}</div></div>` : ""}
      ${defRows ? `<div><span class="text-[10px] uppercase tracking-wider text-slate-500">Defense reqs</span><div class="flex flex-wrap gap-1 mt-1">${defRows}</div></div>` : ""}
      ${careRows ? `<div><span class="text-[10px] uppercase tracking-wider text-slate-500">Care stats</span><div class="flex flex-wrap gap-1 mt-1">${careRows}</div></div>` : ""}
    </div>` : ""}
    ${battles.battles_won != null || battles.win_rate != null || Object.keys(battles).length ? `<div class="bg-[#0d111a] border border-[#222c42] rounded-lg p-2.5 text-[11px]"><span class="text-[10px] uppercase tracking-wider text-slate-500">Battle record</span><div class="flex flex-wrap gap-1 mt-1">${Object.entries(battles).map(([k, v]) => tinderStatChip(k, v, "bg-[#182135] border-[#2d3b59] text-slate-200")).join(" ")}</div></div>` : ""}
    ${skillNames.length ? `<div class="bg-[#0d111a] border border-[#222c42] rounded-lg p-2.5 text-[11px]"><span class="text-[10px] uppercase tracking-wider text-slate-500">Required skills (count toward quota)</span><div class="flex flex-wrap gap-1 mt-1">${skillNames.map(n => `<span class="px-1.5 py-0.5 rounded bg-[#1c2539] border border-[#2e3d5e] text-sky-200 text-[10px]">${escapeHtml(n)}</span>`).join(" ")}</div></div>` : ""}
    ${(req.special_conditions || []).length ? `<div class="bg-[#0d111a] border border-[#222c42] rounded-lg p-2.5 text-[11px]"><span class="text-[10px] uppercase tracking-wider text-slate-500">Special conditions</span><div class="flex flex-wrap gap-1 mt-1">${req.special_conditions.map(c2 => `<span class="px-1.5 py-0.5 rounded bg-rose-500/10 border border-rose-500/30 text-rose-200 text-[10px]">${escapeHtml(c2)}</span>`).join(" ")}</div></div>` : ""}
    ${rec.stat_bonuses && Object.keys(rec.stat_bonuses).length ? `<div class="bg-[#0d111a] border border-[#222c42] rounded-lg p-2.5 text-[11px]"><span class="text-[10px] uppercase tracking-wider text-slate-500">Path grants (evolution delta)</span><div class="flex flex-wrap gap-1 mt-1">${Object.entries(rec.stat_bonuses).map(([k, v]) => `<span class="px-1.5 py-0.5 rounded text-[10px] border ${Number(v) >= 0 ? "bg-emerald-500/15 text-emerald-200 border-emerald-500/30" : "bg-rose-500/15 text-rose-200 border-rose-500/30"}">${Number(v) >= 0 ? "+" : ""}${escapeHtml(String(v))} ${escapeHtml(k)}</span>`).join(" ")}</div></div>` : ""}
    ${rec.evolution_lore ? `<div class="border-l-2 border-amber-400/40 pl-2.5 text-[11px] text-slate-300 italic leading-relaxed">${escapeHtml(rec.evolution_lore)}</div>` : ""}
    ${(rec.alternative_evolutions || []).length ? `<div class="text-[10px] text-slate-500">Alternatives: ${(rec.alternative_evolutions || []).map(a => escapeHtml(a)).join(", ")}</div>` : ""}
  </div>`;
}
function tinderSkillBody(rec) {
  const scaled = getScaledBuffs(rec, 1);
  const buffs = [
    ...Object.entries(scaled.flat || {}).map(([k, v]) => `${v >= 0 ? "+" : ""}${v} ${k}`),
    ...Object.entries(scaled.percent || {}).map(([k, v]) => `${v >= 0 ? "+" : ""}${v}% ${k}`)
  ];
  const isAct = rec.activation === "Active" || rec.activation === "Active + Passive";
  const buildup = Object.entries(rec.status_buildup || {});
  return `<div class="space-y-2.5">
    <div class="flex flex-wrap items-center gap-1.5">
      <span class="px-2 py-0.5 rounded text-xs font-semibold ${getRankBadgeClass(rec.learning_rank)}">${escapeHtml(rec.learning_rank || "Common")}</span>
      <span class="px-2 py-0.5 rounded text-[11px] bg-[#1c2539] text-sky-200 border border-[#2e3d5e]">${escapeHtml(rec.activation || "?")}</span>
      <span class="px-2 py-0.5 rounded text-[11px] bg-[#182135] text-slate-300 border border-[#2d3b59]">Max Lv.${escapeHtml(String(rec.max_level ?? 5))}</span>
      ${(rec.tags || []).map(t => `<span class="px-2 py-0.5 rounded-full text-[10px] bg-[#192133] text-sky-200 border border-[#2d3b59]">${escapeHtml(t)}</span>`).join("")}
    </div>
    ${rec.effect ? `<p class="text-xs text-slate-300 leading-relaxed">${escapeHtml(rec.effect)}</p>` : ""}
    ${isAct ? `<div class="bg-[#0d111a] border border-rose-500/30 rounded-lg p-2.5 text-[11px] space-y-1">
      <div class="text-[10px] uppercase tracking-wider text-rose-200 font-semibold">Active combat action</div>
      <div class="flex flex-wrap gap-1">${(rec.damage_types || []).length ? `<span class="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-200 border border-rose-500/30">${escapeHtml((rec.damage_types || []).join(" / "))}${rec.base_power ? ` (${escapeHtml(String(rec.base_power))} power)` : ""}</span>` : ""}${rec.cost ? `<span class="px-1.5 py-0.5 rounded bg-[#182135] border border-[#2d3b59] text-slate-200">Cost: ${escapeHtml(rec.cost)}</span>` : ""}${buildup.map(([k, v]) => `<span class="px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-200 border border-violet-400/30">${escapeHtml(k)} +${escapeHtml(String(v))}</span>`).join(" ")}</div>
    </div>` : ""}
    ${buffs.length ? `<div class="bg-[#0d111a] border border-emerald-500/30 rounded-lg p-2.5 text-[11px]"><div class="text-[10px] uppercase tracking-wider text-emerald-200 font-semibold">Stat buffs (Lv.1)</div><div class="flex flex-wrap gap-1 mt-1">${buffs.map(b => `<span class="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-200 border border-emerald-500/30">${escapeHtml(b)}</span>`).join(" ")}</div></div>` : ""}
    <div class="text-[11px] text-slate-400 space-y-1">
      ${rec.effort_trigger ? `<div><span class="text-slate-500">Learning requirement:</span> ${escapeHtml(rec.effort_trigger)}</div>` : ""}
      ${rec.milestone_evolution ? `<div><span class="text-slate-500">Milestone:</span> at Lv.${escapeHtml(String(rec.milestone_evolution.at_level ?? "?"))} evolves into <b class="text-amber-200">${escapeHtml(rec.milestone_evolution.evolves_to || "?")}</b></div>` : ""}
      ${(rec.prerequisites || []).length ? `<div><span class="text-slate-500">Prerequisites:</span> ${(rec.prerequisites || []).map(p => escapeHtml(p)).join(", ")}</div>` : ""}
      ${rec.innate_note ? `<div><span class="text-slate-500">Innate note:</span> ${escapeHtml(rec.innate_note)}</div>` : ""}
    </div>
  </div>`;
}
function tinderEquipmentBody(rec) {
  const defB = Object.entries(rec.defense_bonuses || {}), ele = Object.entries(rec.elemental_damage || {}), build = Object.entries(rec.status_buildup || {});
  return `<div class="space-y-2.5">
    <div class="flex flex-wrap items-center gap-1.5">
      <span class="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-500/15 text-amber-200 border border-amber-400/30">${escapeHtml(rec.slot || "?")}</span>
      ${(rec.damage_types || []).length ? `<span class="px-1.5 py-0.5 rounded text-[10px] bg-rose-500/15 text-rose-200 border border-rose-500/30">${escapeHtml((rec.damage_types || []).join(" / "))}</span>` : ""}
      ${rec.physical_damage ? tinderStatChip("Physical dmg", rec.physical_damage, "bg-[#182135] border-[#2d3b59] text-rose-200") : ""}
      ${ele.map(([k, v]) => tinderStatChip(k, v, "bg-violet-500/15 border-violet-400/30 text-violet-200")).join(" ")}
      ${build.map(([k, v]) => tinderStatChip(k, "+" + v, "bg-violet-500/15 border-violet-400/30 text-violet-200")).join(" ")}
    </div>
    ${defB.length ? `<div class="bg-[#0d111a] border border-sky-500/30 rounded-lg p-2.5 text-[11px]"><div class="text-[10px] uppercase tracking-wider text-sky-200 font-semibold">Defense bonuses (combat only — never counts toward evolution)</div><div class="flex flex-wrap gap-1 mt-1">${defB.map(([k, v]) => `<span class="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-200 border border-sky-500/30">+${escapeHtml(String(v))} ${escapeHtml(k)}</span>`).join(" ")}</div></div>` : ""}
    ${rec.notes ? `<p class="text-xs text-slate-300 leading-relaxed">${escapeHtml(rec.notes)}</p>` : ""}
  </div>`;
}
function tinderOtherCardHtml(item) {
  const dup = tinderDup(item);
  const kindName = { skill: "Skill", equipment: "Equipment", evolution: "Evolution path", trainingdef: "Tag / condition", unknown: "Record" }[item.kind] || "Record";
  const companion = item.companionOf ? `<div class="text-[10px] text-violet-300">companion record for <b>${escapeHtml(item.companionOf)}</b> — approve it so its references resolve</div>` : "";
  const canEstimate = item.kind === "skill" || item.kind === "equipment";
  const estimateHtml = !canEstimate ? "" : item.estimate ? `<div class="rounded-lg border border-amber-400/30 bg-amber-500/5 p-2 space-y-1.5"><div class="flex flex-wrap items-center justify-between gap-2"><b class="text-[11px] text-amber-200">AI proposal · ${escapeHtml(item.estimate.record.danger_rank)}</b><span class="text-[10px] text-slate-500">${escapeHtml(item.estimate.confidence)} confidence · ${item.estimate.peers.length} nearest peers</span></div><p class="text-[11px] text-slate-400">${escapeHtml(item.estimate.rationale || "No rationale supplied.")}</p><pre class="max-h-40 overflow-auto whitespace-pre-wrap break-words text-[10px] text-slate-300 bg-[#0b0d12] rounded p-2">${escapeHtml(JSON.stringify(item.estimate.record,null,2))}</pre><div class="flex justify-end gap-2"><button id="btnTinderEstimateDiscard" class="px-2 py-1 rounded border border-[#394760] text-slate-300 text-[10px]">Discard</button><button id="btnTinderEstimateApply" class="px-2 py-1 rounded border border-emerald-400/40 bg-emerald-500/10 text-emerald-200 text-[10px]">Apply to draft</button></div><div class="text-[10px] text-slate-500">Applying changes this review card only; Approve is still a separate action.</div></div>` : `<div class="flex justify-end"><button id="btnTinderEstimate" ${item.estimateBusy ? "disabled" : ""} class="px-2 py-1 rounded border border-amber-400/35 bg-amber-500/10 text-amber-200 text-[10px] disabled:opacity-35">${item.estimateBusy ? "Estimating…" : "✦ AI estimate full record"}</button></div>`;
  const rich = item.kind === "evolution" ? tinderEvolutionBody(item.rec) : item.kind === "skill" ? tinderSkillBody(item.rec) : item.kind === "equipment" ? tinderEquipmentBody(item.rec) : item.kind === "trainingdef" ? `<div class="space-y-1"><div class="text-sm font-bold text-amber-100">${escapeHtml(Object.keys(item.rec)[0] || "?")}</div><p class="text-xs text-slate-300 leading-relaxed">${escapeHtml(String(Object.values(item.rec)[0] ?? ""))}</p></div>` : null;
  const title = item.kind === "evolution" && item.rec.source_species ? `${item.rec.source_species} → ${item.rec.target_species}` : tinderLabel(item);
  return `
    <div class="max-w-2xl mx-auto bg-[#0d111a] border ${dup ? "border-amber-400/60" : "border-[#2d3852]"} rounded-2xl p-3 space-y-2">
      <div class="flex items-start justify-between gap-2">
        <div><div class="text-sm font-bold text-slate-100">${escapeHtml(title)}</div>
        <div class="text-[11px] text-slate-400">${kindName} &rarr; ${escapeHtml(tinderTargetFile(item.kind))}</div>${companion}</div>
        ${dup ? `<span class="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[10px]">duplicate ${escapeHtml(dup)}!</span>` : `<span class="px-2 py-0.5 rounded bg-violet-500/15 border border-violet-400/40 text-violet-200 text-[10px]">AI draft</span>`}
      </div>
      ${rich ? `<div class="max-h-[58vh] overflow-y-auto bg-[#0b0e14] border border-[#273046] rounded-xl p-3">${rich}</div>` : `<pre class="text-[10px] text-slate-300 bg-[#0b0d12] border border-[#273046] rounded p-2 overflow-x-auto max-h-64 whitespace-pre-wrap">${escapeHtml(JSON.stringify(item.rec, null, 2))}</pre>`}
      ${estimateHtml}
    </div>`;
}
function tinderOddCardHtml(item) {
  const v = item.rec || {};
  const fix = v.fix && typeof v.fix === "object" && !Array.isArray(v.fix) ? v.fix : null;
  const odd = getCreature(v.odd_one);
  const oddP = odd ? powerScore(odd) : "?";
  const fixP = fix ? powerScore(fix) : "?";
  return `
    <div class="max-w-2xl mx-auto bg-[#0d111a] border border-[#2d3852] rounded-2xl p-3 space-y-2">
      <div class="flex items-start justify-between gap-2">
        <div><div class="text-sm font-bold text-amber-100">Odd one out: ${escapeHtml(String(v.odd_one || "?"))}</div>
        <div class="text-[11px] text-slate-400">picked from a sample of 10 &middot; power ${oddP} &rarr; suggested ${fixP}</div></div>
        <span class="px-2 py-0.5 rounded bg-violet-500/15 border border-violet-400/40 text-violet-200 text-[10px]">system review</span>
      </div>
      <div class="bg-[#0b0e17] border border-[#273046] rounded-xl p-2.5 text-xs text-slate-300 leading-relaxed">${escapeHtml(String(v.reason || "(no reason given)"))}</div>
      ${fix ? `<div class="text-center text-[10px] text-slate-500">proposed fix — approving opens the side-by-side merge so you keep what you want</div>
      <div class="max-h-[46vh] overflow-y-auto bg-[#0b0e14] border border-[#273046] rounded-xl p-3">${(() => { const prev = state.defDrawerOpen; state.defDrawerOpen = true; const html = buildBestiaryEntryHtml(fix, false) + speciesIntelHtml(fix); state.defDrawerOpen = prev; return html; })()}</div>` : `<div class="text-center text-[11px] text-rose-300">No fix record in the reply — reject this verdict.</div>`}
    </div>`;
}
function tinderButtons(approveLabel) {
  return `<div class="flex justify-center gap-3 mt-3">
    <button id="btnTinderReject" class="px-4 py-2 rounded-xl bg-rose-500/15 border border-rose-400/50 text-rose-200 text-sm font-semibold hover:bg-rose-500/25 transition">&#10007; Reject <span class="text-[10px] text-slate-400">&larr;</span></button>
    <button id="btnTinderReroll" class="px-4 py-2 rounded-xl bg-[#161c2c] border border-[#2f3b56] text-slate-300 text-sm hover:border-amber-400/50 transition" title="Discard without counting">&#8635; Skip</button>
    <button id="btnTinderApprove" class="px-4 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/50 text-emerald-200 text-sm font-semibold hover:bg-emerald-500/25 transition">${approveLabel || "&#10003; Approve"} <span class="text-[10px] text-slate-400">&rarr;</span></button>
  </div>
  <div class="flex justify-center gap-2 mt-2">
    ${tinderBatchStatusHtml()}
    <button id="btnTinderExportSession" class="px-2.5 py-1 rounded-lg text-[11px] bg-[#161c2c] border border-[#2f3b56] text-slate-300 hover:border-amber-400/50 transition" title="Download the approve/reject tally as markdown">Export session</button>
  </div>`;
}
function tinderNeighbors(rec) {
  const tags = new Set(rec.tags || []);
  return state.creatures
    .filter(c => c.species !== rec.species)
    .map(c => ({ c, overlap: (c.tags || []).filter(t => tags.has(t)).length }))
    .filter(x => x.overlap > 0)
    .sort((a, b) => b.overlap - a.overlap)
    .slice(0, 3);
}
function tinderShow() {
  const item = tinderCurrent();
  if (!item) {
    const s = tinderSettings();
    if (state.tinderPaused) {
      tinderStage(`<div class="text-center text-xs text-rose-300 py-6 space-y-2"><div><b>Generation paused:</b> ${escapeHtml(state.tinderLastError || "unknown error")}</div>
        <div class="text-slate-500 max-w-md mx-auto leading-relaxed">${s.provider === "web"
          ? `Check the Web AI base URL and API key in the settings row, then click Connect. HTTP 401 = bad key; HTTP 404 = wrong base URL (most providers end in <code>/v1</code>).`
          : `Is Ollama running (<code>ollama serve</code>) with the model pulled (<code>ollama pull ${escapeHtml(s.model || "MODEL")}</code>)? If your browser blocks the request, start Ollama with <code>OLLAMA_ORIGINS=*</code> and reload this page.`}</div>
        <div><button id="btnTinderRetry" class="mt-1 px-3 py-1 rounded-lg bg-[#161c2c] border border-[#2f3b56] text-slate-300 text-xs hover:border-amber-400/50 transition">Try again</button></div></div>`);
      const rt = loader.$("btnTinderRetry");
      if (rt) rt.addEventListener("click", tinderEnsure);
    } else {
      tinderStage(`${skeletonBlock(2)}<div class="text-center text-xs text-slate-400 space-y-1"><div class="text-slate-200">Generating your next draft&hellip;</div>
        <div class="text-[10px] text-slate-600">template: ${escapeHtml(state.tinderLastTplName || "built-in")} · prompt ≈ ${state.tinderLastEstimate || tinderTokenEstimate(tinderPromptFor().prompt)} tokens${tinderContextWarning()}</div>
        <div class="text-[10px] text-slate-600">first generation loads the model — can take 15&ndash;90s on CPU</div>
        <pre id="tinderStream" class="mt-2 mx-auto max-w-md text-left text-[10px] text-slate-500 bg-[#0b0e17] border border-[#222c42] rounded-lg p-2 max-h-28 overflow-y-auto whitespace-pre-wrap break-words" hidden></pre></div>`);
    }
    return;
  }
  const more = (state.tinderBacklog || []).length - 1;
  const deckTag = `<div class="text-center text-[10px] text-slate-500 mb-2">${more > 0 ? `${more} more in the deck — it keeps generating while you review` : "generating a backup card while you review&hellip;"}</div>`;
  if (item.kind === "oddverdict") {
    tinderStage(`${deckTag}${tinderOddCardHtml(item)}${tinderButtons("&#10003; Apply fix")}`);
    const ap = loader.$("btnTinderApprove"), rj = loader.$("btnTinderReject"), sk = loader.$("btnTinderReroll");
    if (ap) ap.addEventListener("click", tinderApprove);
    if (rj) rj.addEventListener("click", tinderReject);
    if (sk) sk.addEventListener("click", tinderSkip);
    return;
  }
  const isUpdate = item.kind === "creature" && !!getCreature(item.rec.species);
  const updateBanner = isUpdate ? `<div class="text-center text-[11px] text-amber-200 mb-2"><b>Update draft</b> — "${escapeHtml(item.rec.species)}" already exists. Approve opens a side-by-side merge so you pick what to keep.</div>` : "";
  const compSyncBanner = item.kind === "creature" && item.rec.__companionSync ? `<div class="text-center text-[10px] text-violet-300 mb-2">companion records were settled first — this preview was re-synced with the approved skill(s)</div>` : "";
  const neighbors = item.kind === "creature" ? tinderNeighbors(item.rec) : [];
  const neighborRow = neighbors.length ? `<div class="text-center text-[10px] text-slate-500 mb-2">closest existing species by tags: ${neighbors.map(x => `<span class="px-1.5 py-0.5 rounded bg-[#161e2f] border border-[#2d3a55] text-slate-300">${escapeHtml(x.c.species)} <span class="text-amber-300/70">${x.overlap} shared</span></span>`).join(" ")}</div>` : "";
  const card = item.kind === "creature"
    ? `${updateBanner}${compSyncBanner}<div class="text-center text-[10px] text-slate-600 mb-2">Read-only preview — exactly as it will appear in the inspector. Approve to add, then use "show on the map" in the deck line to jump to it.</div>
       <div class="max-h-[58vh] overflow-y-auto bg-[#0b0e14] border border-[#273046] rounded-xl p-3">${(() => { const prev = state.defDrawerOpen; state.defDrawerOpen = true; const html = buildBestiaryEntryHtml(item.rec, false) + speciesIntelHtml(item.rec); state.defDrawerOpen = prev; return html; })()}</div>`
    : tinderOtherCardHtml(item);
  tinderStage(`${deckTag}${neighborRow}${card}${tinderButtons()}`);
  const ap = loader.$("btnTinderApprove"), rj = loader.$("btnTinderReject"), sk = loader.$("btnTinderReroll");
  if (ap) ap.addEventListener("click", tinderApprove);
  if (rj) rj.addEventListener("click", tinderReject);
  if (sk) sk.addEventListener("click", tinderSkip);
  const bb = loader.$("btnTinderBatch"); if (bb) bb.addEventListener("click", () => tinderBatchRun(10));
  const bs = loader.$("btnTinderBatchStop"); if (bs) bs.addEventListener("click", () => tinderBatchStop());
  const exs = loader.$("btnTinderExportSession"); if (exs) exs.addEventListener("click", tinderExportSession);
  const estimateBtn = loader.$("btnTinderEstimate"); if (estimateBtn) estimateBtn.addEventListener("click", async () => {
    item.estimateBusy = true; tinderShow();
    try { item.estimate = await draftCatalogEstimate(item.kind, item.rec); }
    catch(err) { showToast("AI estimate failed: " + (err.message || err), "error"); }
    finally { item.estimateBusy = false; tinderShow(); }
  });
  const applyEstimate = loader.$("btnTinderEstimateApply"); if (applyEstimate) applyEstimate.addEventListener("click", () => {
    if (!item.estimate) return;
    item.rec = JSON.parse(JSON.stringify(item.estimate.record)); delete item.estimate;
    tinderShow(); showToast("AI estimate applied to this draft for review. Approve separately to save.", "success");
  });
  const discardEstimate = loader.$("btnTinderEstimateDiscard"); if (discardEstimate) discardEstimate.addEventListener("click", () => { delete item.estimate; tinderShow(); });
}
function tinderAdvance() {
  const out = (state.tinderBacklog || [])[0];
  if (out && out.kind === "oddverdict" && out.rec) {
    state.tinderOddLog = state.tinderOddLog || [];
    state.tinderOddLog.unshift({ at: new Date().toISOString(), odd_one: String(out.rec.odd_one || "?"), reason: String(out.rec.reason || "").slice(0, 300), applied: !!out.rec.__applied });
    state.tinderOddLog = state.tinderOddLog.slice(0, 50);
  }
  if (out && out.kind === "creature" && out.rec && out.rec.species) tinderBalanceResolve(out.rec.species);
  (state.tinderBacklog || []).shift();
  tinderStatus();
  tinderShow();
  tinderPump();
}
// Balance queue (Data Health → "queue balance drafts"): work through out-of-band
// monsters one tinder card at a time; the next offender is auto-selected after each card.
function tinderBalanceQueueStart(speciesList) {
  state.balanceQueue = [...speciesList];
  tinderCfg = tinderCfg || tinderSettings();
  tinderCfg.balanceMode = true; tinderCfg.balanceRandom = false; tinderSaveSettings();
  if (typeof loader !== "undefined" && loader.$("tinderBalance")) { loader.$("tinderBalance").checked = true; loader.$("tinderRandomTarget").checked = false; }
  const first = state.balanceQueue.find(n => getCreature(n));
  if (first) selectSpecies(first);
  closeModal();
  openTinderModal();
  tinderEnsure();
  showToast(`Balance queue: ${speciesList.length} out-of-band monster${speciesList.length === 1 ? "" : "s"} queued — approve or reject each card to advance.`, "info");
}
function tinderBalanceResolve(species) {
  if (!tinderCfg || !tinderCfg.balanceMode || !Array.isArray(state.balanceQueue) || !state.balanceQueue.length) return;
  const i = state.balanceQueue.indexOf(species);
  if (i >= 0) state.balanceQueue.splice(i, 1);
  const next = state.balanceQueue.find(n => getCreature(n));
  if (next) selectSpecies(next);
  if (!state.balanceQueue.length) { showToast("Balance queue finished — every offender reviewed.", "success"); state.balanceQueue = null; }
}
const TINDER_MERGE_KEEP = ["species", "images", "variants", "starred", "origin", "stat_provenance", "names"];
function tinderMergeDefault(key, cur, draft) {
  if (TINDER_MERGE_KEEP.includes(key)) return "keep";
  return JSON.stringify(cur) === JSON.stringify(draft) ? "keep" : "new";
}
function tinderValPreview(v) {
  if (v === undefined) return "(not in this draft)";
  if (v === null) return "null";
  if (typeof v === "string") return v.length > 90 ? v.slice(0, 90) + "…" : v;
  if (Array.isArray(v)) return v.length ? v.map(x => typeof x === "object" ? JSON.stringify(x) : String(x)).join(", ").slice(0, 100) : "[]";
  if (typeof v === "object") return Object.entries(v).map(([k, v2]) => `${k}: ${typeof v2 === "object" ? JSON.stringify(v2) : v2}`).join(" · ").slice(0, 130) || "{}";
  return String(v);
}
function tinderMergeRows(item) {
  const cur = getCreature(item.rec.species);
  const keys = [...new Set([...Object.keys(cur), ...Object.keys(item.rec)])].filter(k => k !== "new_skills" && k !== "new_equipment");
  return keys.map((k, i) => {
    const c = cur[k], n = item.rec[k];
    const same = JSON.stringify(c) === JSON.stringify(n);
    const def = tinderMergeDefault(k, c, n);
    return { i, key: k, cur: c, draft: n, same, def, hasNew: n !== undefined, hasCur: c !== undefined };
  });
}
function tinderMergeView(item) {
  const rows = tinderMergeRows(item);
  const rowHtml = rows.map(r => `
    <div class="bg-[#111726] border border-[#252f47] rounded-lg p-2 space-y-1">
      <div class="flex items-center justify-between gap-2">
        <span class="text-[11px] font-semibold text-slate-200">${escapeHtml(r.key)}</span>
        <span class="flex gap-1 text-[10px]">
          ${r.hasCur ? `<label class="px-2 py-0.5 rounded cursor-pointer ${r.def === "keep" ? "bg-sky-500/25 border border-sky-400/60 text-sky-100" : "bg-[#161c2c] border border-[#2f3b56] text-slate-400"}"><input type="radio" name="tmf${r.i}" value="keep" ${r.def === "keep" ? "checked" : ""} class="hidden" />Keep current</label>` : ""}
          ${r.hasNew ? `<label class="px-2 py-0.5 rounded cursor-pointer ${r.def === "new" ? "bg-emerald-500/25 border border-emerald-400/60 text-emerald-100" : "bg-[#161c2c] border border-[#2f3b56] text-slate-400"}"><input type="radio" name="tmf${r.i}" value="new" ${r.def === "new" ? "checked" : ""} class="hidden" />Use new</label>` : ""}
        </span>
      </div>
      <div class="grid grid-cols-2 gap-2 text-[10px]">
        <div class="bg-[#0b0d12] rounded p-1.5 text-slate-400" title="${escapeHtml(String(JSON.stringify(r.cur) || ""))}"><span class="text-sky-300">current:</span> ${escapeHtml(tinderValPreview(r.cur))}</div>
        <div class="bg-[#0b0d12] rounded p-1.5 ${r.same ? "text-slate-600" : "text-slate-200"}" title="${escapeHtml(String(JSON.stringify(r.draft) || ""))}"><span class="text-emerald-300">${r.same ? "same:" : "new:"}</span> ${escapeHtml(tinderValPreview(r.draft))}</div>
      </div>
    </div>`).join("");
  tinderStage(`
    <div class="text-center text-[11px] text-amber-200 mb-2"><b>Merge draft into existing species</b> — pick a side per field, then apply. Undoable.</div>
    <div class="max-h-[58vh] overflow-y-auto space-y-1.5">${rowHtml}</div>
    <div class="flex justify-center gap-3 mt-3">
      <button id="btnTinderMergeBack" class="px-4 py-2 rounded-xl bg-[#161c2c] border border-[#2f3b56] text-slate-300 text-sm hover:border-amber-400/50 transition">&larr; Back to card</button>
      <button id="btnTinderMergeApply" class="px-4 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/50 text-emerald-200 text-sm font-semibold hover:bg-emerald-500/25 transition">&#10003; Apply merge</button>
    </div>`);
  loader.$("btnTinderMergeBack").addEventListener("click", tinderShow);
  loader.$("btnTinderMergeApply").addEventListener("click", () => tinderApplyMerge(item, rows));
}
function tinderApplyMerge(item, rows) {
  const cur = getCreature(item.rec.species);
  if (!cur) { showToast("Original species no longer exists — cannot merge.", "error"); return; }
  const merged = JSON.parse(JSON.stringify(cur));
  let changed = 0;
  rows.forEach(r => {
    const sel = document.querySelector(`input[name="tmf${r.i}"]:checked`);
    if (!sel) return;
    if (sel.value === "new" && r.hasNew) { merged[r.key] = JSON.parse(JSON.stringify(r.draft)); changed++; }
    else if (sel.value === "keep" && !r.hasCur) delete merged[r.key];
  });
  if (!changed) { showToast("No fields changed — nothing to merge.", "info"); return; }
  pushUndoSnapshot(`Tinder Update (${item.rec.species})`);
  const idx = state.creatures.indexOf(cur);
  state.creatures[idx] = merged;
  state.tinderLastApproved = item.rec.species;
  saveStateLocal(); renderAll();
  showToast(`${item.rec.species} updated (${changed} field${changed === 1 ? "" : "s"} changed).`, "success");
  tinderTally().approved.push(`${item.rec.species} (update)`);
  tinderAdvance();
}
function freeNodePosition() {
  const taken = Object.values(state.nodePositions || {});
  for (let i = 0; i < 120; i++) {
    const spread = 240 + i * 14;
    const p = { x: Math.round(100 + Math.random() * spread), y: Math.round(100 + Math.random() * spread * 0.8) };
    if (!taken.some(q => Math.abs((q.x || 0) - p.x) < 180 && Math.abs((q.y || 0) - p.y) < 92)) { taken.push(p); return p; }
  }
  const p = { x: Math.round(100 + Math.random() * 1600), y: Math.round(100 + Math.random() * 1200) };
  taken.push(p);
  return p;
}
function tinderSchemaIssues(item) {
  const schemas = (window.ASCEND_DATA && window.ASCEND_DATA.schemas) || {};
  const fileMap = { creature: "creatures", skill: "skills", equipment: "equipment", evolution: "evolutions" };
  const fileSchema = schemas[fileMap[item.kind]];
  const schema = fileSchema && fileSchema.items ? fileSchema.items : null;
  if (!schema || !item.rec || typeof item.rec !== "object") return [];
  return window.ASCEND_RULES.validateAgainstSchema(item.rec, schema, tinderLabel(item));
}
function tinderSimilarSkillName(rec) {
  const norm = s => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
  const target = norm(rec.name || rec.skill_id);
  if (!target) return null;
  const exact = state.skills.find(s => norm(s.name) === target || s.skill_id === rec.skill_id);
  if (exact) return { skill: exact, exact: true };
  const close = state.skills.find(s => {
    const n = norm(s.name);
    if (!n || Math.abs(n.length - target.length) > 4) return false;
    let hits = 0;
    for (let i = 0; i < Math.min(n.length, target.length); i++) if (n[i] === target[i]) hits++;
    return hits / Math.max(n.length, target.length) >= 0.82;
  });
  return close ? { skill: close, exact: false } : null;
}
function tinderSyncCompanionCreature(item) {
  if (!item.companionOf) return;
  const q = (state.tinderBacklog || []).find(x => x.kind === "creature" && x.rec && x.rec.species === item.companionOf);
  if (!q) return;
  q.rec.__companionSync = true;
  if (item.kind === "skill" && item.rec.skill_id) {
    const list = Array.isArray(q.rec.species_skills) ? q.rec.species_skills : (q.rec.species_skills = []);
    const id = item.rec.skill_id;
    const has = list.some(e => (typeof e === "string" ? e : e && e.skill_id) === id);
    if (!has) list.push({ skill_id: id, level: 1 });
  }
  showToast(`${tinderLabel(item)} approved — the queued ${item.companionOf} card was re-synced.`, "info");
}
function tinderApprove() {
  let item = tinderCurrent();
  if (!item) return;
  if (item.kind === "oddverdict") {
    const fix = item.rec && item.rec.fix;
    if (!fix || typeof fix !== "object" || Array.isArray(fix)) { showToast("This verdict carries no fix record — reject it.", "warn"); return; }
    item.rec.__applied = true;
    item = { kind: "creature", rec: fix };
  }
  const dup = tinderDup(item);
  if (dup) {
    if (item.kind === "creature") { tinderMergeView(item); return; }
    showToast(`Duplicate ${dup} — reject or skip.`, "warn");
    return;
  }
  if (item.kind === "skill") {
    const sim = tinderSimilarSkillName(item.rec);
    if (sim && sim.exact) { showToast(`A skill named "${sim.skill.name}" (${sim.skill.skill_id}) already exists — reject or skip.`, "warn"); return; }
    if (sim) showToast(`Heads up: similar skill exists ("${sim.skill.name}") — approving will add a near-duplicate.`, "warn");
  }
  const issues = tinderSchemaIssues(item);
  if (issues.length) { showToast(`Blocked — ${issues.length} schema violation${issues.length === 1 ? "" : "s"}: ${issues.slice(0, 3).join(" | ")}`, "error"); return; }
  const label = tinderLabel(item);
  pushUndoSnapshot(`Tinder Approve (${item.kind})`);
  if (item.kind === "creature") {
    if (typeof item.rec.id !== "string" || !item.rec.id) item.rec.id = creatureSlug(item.rec.species);
    state.creatures.push(item.rec);
    state.nodePositions[item.rec.species] = freeNodePosition();
    state.tinderLastApproved = item.rec.species;
  } else if (item.kind === "skill") { state.skills.push(item.rec); tinderSyncCompanionCreature(item); }
  else if (item.kind === "equipment") { state.equipment.push(item.rec); tinderSyncCompanionCreature(item); }
  else if (item.kind === "evolution") state.evolutions.push(item.rec);
  else if (item.kind === "trainingdef") Object.assign(state.trainingDefs, item.rec);
  else { showToast("Unrecognized record shape — rejected for safety.", "error"); return; }
  saveStateLocal(); renderAll();
  showToast(`${label} added.`, "success");
  tinderTally().approved.push(label);
  tinderAdvance();
}
function tinderReject() {
  const item = tinderCurrent();
  if (!item) return;
  if (item.companionOf && (item.kind === "skill" || item.kind === "equipment")) {
    const label = tinderLabel(item);
    state.tinderCompanionRejects = state.tinderCompanionRejects || [];
    state.tinderCompanionRejects.unshift(`${item.kind}: ${label}`);
    state.tinderCompanionRejects = state.tinderCompanionRejects.slice(0, 10);
    const before = (state.tinderBacklog || []).length;
    state.tinderBacklog = state.tinderBacklog.filter(x => !(x.kind === "creature" && x.rec && x.rec.species === item.companionOf));
    if (before - state.tinderBacklog.length) showToast(`${label} rejected — the ${item.companionOf} draft will be regenerated without it.`, "info");
  }
  tinderTally().rejected.push(tinderLabel(item));
  tinderAdvance();
}
function tinderSkip() {
  if (!tinderCurrent()) return;
  tinderAdvance();
}
function openRegionAssignModal(enclosed) {
  const regions = state.regions || [];
  const regionMeta = r => {
    const count = state.creatures.filter(c => (c.region_ids || []).includes(r.region_id)).length;
    const desc = r.description || r.climate_summary || r.lore || "";
    return { count, desc: String(desc).slice(0, 140) };
  };
  const metaFor = rid => { const r = regions.find(x => x.region_id === rid); return r ? regionMeta(r) : { count: 0, desc: "" }; };
  const metaLine = rid => { const m = metaFor(rid); return `${m.count} species resident${m.desc ? ` · ${m.desc}` : ""}`; };
  openModal(`Assign Region (${enclosed.length} species)`, `
    <div class="text-xs space-y-2">
      <div class="text-slate-400">Selection covers: <span class="text-slate-200">${escapeHtml(enclosed.slice(0, 12).join(", "))}${enclosed.length > 12 ? ` +${enclosed.length - 12} more` : ""}</span></div>
      <div><label class="block text-slate-400 mb-1">Region</label><select id="raRegion" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100">${regions.map(r => `<option value="${escapeHtml(r.region_id)}">${escapeHtml(r.name || r.region_id)} — ${regionMeta(r).count} species</option>`).join("")}</select></div>
      <div id="raRegionInfo" class="rounded-lg bg-[#0d111a] border border-[#273046] px-2.5 py-2 text-[11px] text-slate-400"></div>
      <div class="flex justify-end gap-2"><button id="btnCancelModal" class="px-3 py-1.5 rounded-lg border border-[#2f3b56] text-slate-300 text-xs">Cancel</button><button id="btnRaApply" class="px-4 py-1.5 rounded-lg bg-emerald-500/25 border border-emerald-400/50 text-emerald-100 font-semibold text-xs">Assign</button></div>
    </div>`);
  const updInfo = () => { const el = loader.$("raRegionInfo"); if (el) el.innerHTML = `<b class="text-slate-200">${escapeHtml((regions.find(x => x.region_id === loader.$("raRegion").value) || {}).name || loader.$("raRegion").value)}</b> · ${escapeHtml(metaLine(loader.$("raRegion").value))}`; };
  loader.$("raRegion").addEventListener("change", updInfo);
  updInfo();
  loader.$("btnRaApply").addEventListener("click", () => {
    const rid = loader.$("raRegion").value;
    if (!rid) return;
    pushUndoSnapshot("Assign Region");
    enclosed.forEach(sp => { const c = getCreature(sp); if (c) c.region_ids = [rid]; });
    saveStateLocal(); renderAll(); closeModal();
    showToast(`${enclosed.length} species assigned to ${rid}.`, "success");
  });
}
async function fetchTinderContextLength() {
  const s = tinderSettings();
  if (s.provider === "web") return;
  if (!s.model) return;
  try {
    const res = await fetch(`${(s.host || "").replace(/\/+$/, "")}/api/show`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ model: s.model }) });
    if (!res.ok) return;
    const data = await res.json();
    const len = Number((data && (data.context_length ?? (data.parameters || "").match(/num_ctx\s+(\d+)/)?.[1])) || 0);
    if (len) { s.contextLength = len; tinderSaveSettings(); tinderStatus(); }
  } catch (e) {}
}
function applyTinderModelList(models, s, key = "model") {
  const list = loader.$("tinderModel");
  if (!list) return;
  list.innerHTML = models.map(m => `<option value="${escapeHtml(m)}" ${m === s[key] ? "selected" : ""}>${escapeHtml(m)}</option>`).join("") || `<option value="">(none)</option>`;
  if (!s[key] || !models.includes(s[key])) { s[key] = models[0]; tinderSaveSettings(); }
  renderTinderModelAdvice();
}
function scoreTinderModel(name, provider) {
  const n = String(name || "").toLowerCase();
  if (provider === "web") {
    if (/gpt-4\.1|gpt-4o|claude.*sonnet|gemini-2\.5-pro/.test(n)) return { score:100, label:"strong all-rounder", reason:"Recognized high-capability family; a good first try for coherent species drafts and structured output." };
    if (/deepseek-chat|deepseek-v3|gemini-2\.5-flash|mistral-large|llama-3\.3-70b/.test(n)) return { score:88, label:"balanced option", reason:"Recognized capable general model family; worth trying for the draft-and-review workflow." };
    if (/mini|flash|haiku|small|instant/.test(n)) return { score:76, label:"speed-oriented", reason:"Likely optimized for latency/cost; useful for quick field fills and lighter drafts." };
    return { score:55, label:"available model", reason:"No family-specific heuristic; test it with one draft and keep it if results are good." };
  }
  if (/llama3\.3.*70b|llama-3\.3.*70b|qwen3.*32b|qwen2\.5.*32b|mistral-small.*24b/.test(n)) return { score:100, label:"strong local candidate", reason:"Larger local family/size; a good candidate for multi-field drafts and JSON-heavy reviews if your hardware can run it comfortably." };
  if (/qwen3|qwen2\.5|llama3\.1|llama3\.2|gemma3|mistral-small|deepseek-r1/.test(n)) return { score:86, label:"balanced local candidate", reason:"Recognized instruction/chat family; a practical starting point for structured bestiary drafts." };
  if (/1b|1\.5b|3b|4b|7b|8b/.test(n)) return { score:72, label:"lighter / faster", reason:"Smaller parameter tier; useful on modest hardware, but review JSON and long-form lore more carefully." };
  return { score:55, label:"available model", reason:"No family-specific heuristic; test it with one draft and keep it if results are good." };
}
function recommendTinderModels(models, provider) {
  return (models || []).map(name => ({ name, ...scoreTinderModel(name, provider) })).sort((a,b) => b.score-a.score || a.name.localeCompare(b.name)).slice(0,2);
}
function renderTinderModelAdvice() {
  const el = loader.$("tinderModelAdvice"); if (!el) return;
  const s = tinderSettings(), models = tinderModelCache.models || [];
  const picks = recommendTinderModels(models, s.provider);
  const pullHints = s.provider === "ollama" ? `<div class="mt-2 border-t border-[#2d3852] pt-2"><div class="text-[10px] text-slate-400 mb-1">Optional local Ollama pull examples · check the current library tag and choose a size your RAM can support</div><div class="flex flex-wrap gap-1.5"><code class="text-[10px] text-slate-300 bg-[#0b0d12] rounded px-1.5 py-1">ollama pull qwen3:8b</code><code class="text-[10px] text-slate-300 bg-[#0b0d12] rounded px-1.5 py-1">ollama pull qwen3:14b</code><code class="text-[10px] text-slate-300 bg-[#0b0d12] rounded px-1.5 py-1">ollama pull llama3.3:70b</code></div></div>` : "";
  if (!picks.length) { el.innerHTML = `<span class="text-slate-500">${s.provider === "ollama" ? "No local models detected yet. Pull one of the optional examples below, then reconnect." : "Connect to list available models and get suggestions."}</span>${pullHints}`; return; }
  el.innerHTML = `<div class="text-[10px] text-slate-500 mb-1">Model suggestions · family-name heuristic, not a benchmark</div><div class="flex flex-wrap gap-2">${picks.map((p,i) => `<div class="min-w-48 flex-1 rounded-lg border ${i===0 ? "border-amber-400/30 bg-amber-500/5" : "border-[#2d3852] bg-[#0d111a]"} p-2"><div class="flex items-center justify-between gap-2"><b class="text-[11px] text-slate-200">${i===0 ? "Balanced pick" : "Alternative"} · ${escapeHtml(p.name)}</b><button data-tinder-use-model="${escapeHtml(p.name)}" class="text-[10px] px-2 py-0.5 rounded border border-[#394760] text-slate-300 hover:border-amber-400/50">Use</button></div><div class="text-[10px] text-amber-200 mt-0.5">${escapeHtml(p.label)}</div><p class="text-[10px] text-slate-500 mt-1">${escapeHtml(p.reason)}</p></div>`).join("")}</div>${pullHints}`;
  el.querySelectorAll("[data-tinder-use-model]").forEach(btn => btn.addEventListener("click", () => {
    const model = btn.getAttribute("data-tinder-use-model");
    if (s.provider === "web") s.webModel = model; else s.model = model;
    const select = loader.$("tinderModel"); if (select) select.value = model;
    tinderSaveSettings(); showToast(`Selected ${model}.`, "success");
  }));
}
function tinderIsWeb() { return tinderSettings().provider === "web"; }
let tinderModelCache = { at: 0, models: [] };
async function tinderConnect(force = false) {
  const dot = loader.$("tinderDot"), list = loader.$("tinderModel");
  if (!dot || !list) return;
  dot.textContent = "connecting…"; dot.className = "text-[11px] text-amber-300";
  const s = tinderSettings();
  if (s.provider === "web") {
    try {
      if (!force && tinderModelCache.models.length && Date.now() - tinderModelCache.at < 30000) {
        applyTinderModelList(tinderModelCache.models, s, "webModel");
        dot.textContent = `connected · ${tinderModelCache.models.length} model${tinderModelCache.models.length === 1 ? "" : "s"} (cached)`; dot.className = "text-[11px] text-emerald-300";
        tinderEnsure();
        return;
      }
      const res = await webFetch("/models");
      const data = await res.json();
      const models = ((data && (data.data || data.models)) || []).map(m => m.id || m.name || m.model).filter(Boolean).sort();
      tinderModelCache = { at: Date.now(), models };
      if (!models.length) { renderTinderModelAdvice(); dot.textContent = "connected · model list empty — type a model id"; dot.className = "text-[11px] text-emerald-300"; tinderEnsure(); return; }
      applyTinderModelList(models, s, "webModel");
      dot.textContent = `connected · ${models.length} model${models.length === 1 ? "" : "s"}`; dot.className = "text-[11px] text-emerald-300";
      tinderEnsure();
    } catch (err) {
      dot.textContent = "offline"; dot.className = "text-[11px] text-rose-300";
      tinderStage(`<div class="text-center text-xs text-rose-300 py-6 space-y-2"><div><b>Cannot reach the Web AI at ${escapeHtml(tinderWebBase() || "(no base URL)")}.</b></div>
        <div class="text-slate-500 max-w-md mx-auto leading-relaxed">${escapeHtml(err.message || String(err))}</div>
        <div class="text-slate-500 max-w-md mx-auto leading-relaxed">Check the base URL (most providers end in <code>/v1</code>) and the API key. Keys stay in this browser only and are never written into backups or exports. Some providers block direct browser (CORS) calls — OpenRouter, Mistral and Groq allow them.</div>
        <button id="btnTinderReconnect" class="mt-1 px-3 py-1 rounded-lg bg-[#161c2c] border border-[#2f3b56] text-slate-300 text-xs hover:border-amber-400/50 transition">Connect</button></div>`);
      const rc = loader.$("btnTinderReconnect"); if (rc) rc.addEventListener("click", () => tinderConnect(true));
    }
    return;
  }
  try {
    if (!force && tinderModelCache.models.length && Date.now() - tinderModelCache.at < 30000) {
      applyTinderModelList(tinderModelCache.models, s);
      dot.textContent = `connected · ${tinderModelCache.models.length} model${tinderModelCache.models.length === 1 ? "" : "s"} (cached)`; dot.className = "text-[11px] text-emerald-300";
      tinderEnsure();
      return;
    }
    const res = await ollamaFetch(s.host, "/api/tags");
    const data = await res.json();
    const models = (data.models || []).map(m => m.name || m.model).filter(Boolean);
    tinderModelCache = { at: Date.now(), models };
    if (!models.length) { dot.textContent = "no models pulled"; dot.className = "text-[11px] text-rose-300"; return; }
    applyTinderModelList(models, s);
    dot.textContent = `connected · ${models.length} model${models.length === 1 ? "" : "s"}`; dot.className = "text-[11px] text-emerald-300";
    fetchTinderContextLength();
    tinderEnsure();
  } catch (err) {
    dot.textContent = "offline"; dot.className = "text-[11px] text-rose-300";
    const mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || "");
    const setup = mac
      ? `<code>ollama serve</code> in one terminal, then <code>ollama pull llama3.1</code>. If the page blocks the call: <code>launchctl setenv OLLAMA_ORIGINS "*"</code> and restart Ollama (or run <code>OLLAMA_ORIGINS=* ollama serve</code>).`
      : `<code>ollama serve</code> (or start Ollama from the Start menu), then <code>ollama pull llama3.1</code> in PowerShell. If the page blocks the call: in PowerShell run <code>$env:OLLAMA_ORIGINS="*"</code> then <code>ollama serve</code>.`;
    tinderStage(`<div class="text-center text-xs text-rose-300 py-6 space-y-2"><div><b>Cannot reach Ollama at ${escapeHtml(s.host)}.</b></div>
      <div class="text-slate-500 max-w-md mx-auto leading-relaxed">${setup} Then click Connect.</div>
      <div class="text-slate-500 max-w-md mx-auto leading-relaxed text-[11px]">Quick check from any terminal: <code>curl ${escapeHtml(s.host)}/api/tags</code> — if that works but this page still says offline, it is the CORS/origin setting above.</div>
      <button id="btnTinderReconnect" class="mt-1 px-3 py-1 rounded-lg bg-[#161c2c] border border-[#2f3b56] text-slate-300 text-xs hover:border-amber-400/50 transition">Connect</button></div>`);
    const rc = loader.$("btnTinderReconnect"); if (rc) rc.addEventListener("click", tinderConnect);
  }
}
function skeletonBlock(rows = 3) {
  return `<div class="p-4 space-y-3" aria-busy="true">${Array.from({ length: rows }, (_, i) => `<div class="flex items-center gap-3"><div class="w-11 h-11 rounded-lg bg-[#1a2233] animate-pulse shrink-0"></div><div class="flex-1 space-y-2"><div class="h-3 rounded bg-[#1a2233] animate-pulse" style="width:${72 - i * 14}%"></div><div class="h-2.5 rounded bg-[#161c2c] animate-pulse" style="width:${46 + i * 9}%"></div></div></div>`).join("")}<div class="text-center text-[10px] text-slate-600 pt-1">loading&hellip;</div></div>`;
}
function openTinderModal() {
  const s = tinderSettings();
  if (!Array.isArray(state.tinderBacklog)) state.tinderBacklog = [];
  state.tinderBusy = false; state.tinderPaused = false; state.tinderLastError = null;
  const tpls = tinderTemplates();
  openModal("Monster Tinder (AI drafts)", `
    <div class="flex flex-wrap items-end gap-2 text-xs mb-3">
      <div class="grow min-w-40"><label class="block text-slate-400 mb-1">AI provider</label><select id="tinderProvider" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100">
        <option value="ollama" ${s.provider !== "web" ? "selected" : ""}>Local Ollama (offline)</option>
        <option value="web" ${s.provider === "web" ? "selected" : ""}>Web AI (OpenAI-compatible)</option>
      </select></div>
      <div class="grow min-w-40" id="tinderOllamaFields" ${s.provider === "web" ? "hidden" : ""}><label class="block text-slate-400 mb-1">Ollama host</label><input id="tinderHost" type="text" value="${escapeHtml(s.host)}" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" /></div>
      <div class="grow min-w-52 space-y-1" id="tinderWebFields" ${s.provider !== "web" ? "hidden" : ""}>
        <div><label class="block text-slate-400 mb-0.5">API base URL</label><input id="tinderWebBase" type="text" value="${escapeHtml(s.webBaseUrl || "")}" list="tinderBaseDl" placeholder="https://api.openai.com/v1" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" /></div>
        <div><label class="block text-slate-400 mb-0.5">API key <span class="text-slate-600">(stored in this browser only, never exported)</span></label><input id="tinderWebKey" type="password" value="${escapeHtml(s.webApiKey || "")}" placeholder="sk-…" autocomplete="off" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" /></div>
        <datalist id="tinderBaseDl">
          <option value="https://api.openai.com/v1">OpenAI</option>
          <option value="https://openrouter.ai/api/v1">OpenRouter</option>
          <option value="https://api.mistral.ai/v1">Mistral</option>
          <option value="https://api.groq.com/openai/v1">Groq</option>
          <option value="https://api.deepseek.com/v1">DeepSeek</option>
          <option value="http://localhost:1234/v1">LM Studio (local)</option>
        </datalist>
      </div>
      <div class="grow min-w-40"><label class="block text-slate-400 mb-1">Model</label><select id="tinderModel" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100"><option value="">(connecting…)</option></select></div>
      <div class="grow min-w-52"><label class="block text-slate-400 mb-1">Prompt template</label><select id="tinderTpl" class="w-full px-2.5 py-1.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100">
        <option value="-1" ${!Number.isInteger(s.templateIdx) || s.templateIdx < 0 ? "selected" : ""}>Auto — single species draft (built-in)</option>
        ${tpls.map((t, i) => `<option value="${i}" ${s.templateIdx === i ? "selected" : ""}>${escapeHtml(t.title)}</option>`).join("")}
      </select></div>
      <button id="btnTinderConnect" class="px-3 py-1.5 rounded-lg bg-[#161c2c] border border-[#2f3b56] text-slate-200 hover:border-amber-400/50 transition">Connect</button>
      <button id="btnTinderRefresh" class="px-2.5 py-1.5 rounded-lg bg-[#161c2c] border border-[#2f3b56] text-slate-300 hover:border-amber-400/50 transition" title="Save the host and re-query /api/tags for the model list">&#10227;</button>
      <label class="flex items-center gap-1 pb-1.5 text-[11px] text-slate-400" title="Balance mode: instead of drafting new species, ask the model to rebalance a monster so its power fits its danger-rank band (Low/Mid/High). Approving opens the usual side-by-side merge."><input id="tinderBalance" type="checkbox" ${s.balanceMode ? "checked" : ""} class="accent-amber-400" /> balance mode</label>
      <label class="flex items-center gap-1 pb-1.5 text-[11px] text-slate-400" title="Odd-one-out review: the model sees 10 random cards, names the one that does not fit the system, explains why, and proposes a fixed record — approving opens the side-by-side merge."><input id="tinderOdd" type="checkbox" ${s.oddMode ? "checked" : ""} class="accent-amber-400" /> odd one out</label>
      <label class="flex items-center gap-1 pb-1.5 text-[11px] text-slate-400" title="Balance mode only: unchecked = balance the currently selected monster card; checked = balance a random species each draft"><input id="tinderRandomTarget" type="checkbox" ${s.balanceRandom ? "checked" : ""} class="accent-amber-400" /> random target</label>
      <label class="flex items-center gap-1 pb-1.5 text-[11px] text-slate-400" title="Short prompt: task + core rules + shape example only. For small-context models; skips the skills catalogue and blueprints."><input id="tinderLite" type="checkbox" ${s.litePrompt ? "checked" : ""} class="accent-amber-400" /> lite prompt</label>
      <label class="flex items-center gap-1 pb-1.5 text-[11px] text-slate-400" title="How many drafts to keep ready in the deck while you review (1-10)"><input id="tinderDeck" type="number" min="1" max="10" value="${Math.round(Number(s.deckSize)) || 2}" class="w-12 px-1.5 py-0.5 rounded bg-[#0b0d12] border border-[#2d3852] text-slate-100" /> in deck</label>
      <button id="btnTinderPing" class="px-2.5 py-1 rounded-lg bg-[#161c2c] border border-[#2f3b56] text-slate-300 hover:border-emerald-400/50 transition" title="Time a tiny request to the model and report the Ollama version">Ping</button>
      <span id="tinderDot" class="text-[11px] text-slate-500 pb-1.5">idle</span>
    </div>
    <div id="tinderModelAdvice" class="mb-2 rounded-lg border border-[#2d3852] bg-[#0d111a] p-2 text-xs"><span class="text-slate-500">Connect to list available models and get suggestions.</span></div>
    <div class="text-[11px] text-slate-500 mb-1">${s.provider === "web"
      ? `Runs against <b>${escapeHtml(tinderWebBase() || "your web endpoint")}</b> via the OpenAI-compatible chat API — requests go straight from your browser to the provider. The API key stays in this browser (localStorage) and is stripped from backups/exports. Same review flow as the local tinder: templates, merge-on-approve, arrow keys.`
      : `Runs fully against your local Ollama — no cloud calls.`} Templates from the AI Prompts pack run with the full task-header/rules/contract sandwich; their records (species, skills, equipment, paths, tags) arrive as review cards — approve merges them into the right file (undoable). Arrow keys work.</div>
    <div id="tinderBacklogLine" class="text-[11px] text-slate-500 mb-2">deck: 0 ready</div>
    <div id="tinderStage">${skeletonBlock(3)}</div></div>`);
  loader.$("btnTinderConnect").addEventListener("click", () => {
    const ns = tinderSettings();
    if (ns.provider === "web") {
      ns.webBaseUrl = loader.$("tinderWebBase").value.trim() || ns.webBaseUrl;
      ns.webApiKey = loader.$("tinderWebKey").value.trim();
      ns.webModel = loader.$("tinderModel").value || ns.webModel;
    } else {
      ns.host = loader.$("tinderHost").value.trim() || ns.host;
      ns.model = loader.$("tinderModel").value || ns.model;
    }
    tinderSaveSettings(); tinderConnect();
  });
  loader.$("btnTinderRefresh").addEventListener("click", () => {
    const ns = tinderSettings();
    if (ns.provider === "web") {
      ns.webBaseUrl = loader.$("tinderWebBase").value.trim() || ns.webBaseUrl;
      ns.webApiKey = loader.$("tinderWebKey").value.trim();
    } else {
      ns.host = loader.$("tinderHost").value.trim() || ns.host;
    }
    tinderSaveSettings(); tinderConnect(true);
  });
  loader.$("tinderProvider").addEventListener("change", () => {
    const ns = tinderSettings();
    ns.provider = loader.$("tinderProvider").value === "web" ? "web" : "ollama";
    tinderSaveSettings();
    loader.$("tinderOllamaFields").hidden = ns.provider === "web";
    loader.$("tinderWebFields").hidden = ns.provider !== "web";
    tinderModelCache = { at: 0, models: [] };
    state.tinderBacklog = [];
    state.tinderBusy = false; state.tinderPaused = false; state.tinderLastError = null;
    renderTinderModelAdvice();
    tinderStatus(); tinderShow(); tinderConnect(true);
  });
  loader.$("tinderModel").addEventListener("change", () => { const ns = tinderSettings(); const v = loader.$("tinderModel").value; if (ns.provider === "web") ns.webModel = v; else ns.model = v; tinderSaveSettings(); fetchTinderContextLength(); });
  loader.$("tinderBalance").addEventListener("change", () => { const ns = tinderSettings(); ns.balanceMode = loader.$("tinderBalance").checked; if (ns.balanceMode) { ns.oddMode = false; const ob = loader.$("tinderOdd"); if (ob) ob.checked = false; } tinderSaveSettings(); state.tinderBacklog = []; tinderStatus(); tinderShow(); tinderEnsure(); });
  loader.$("tinderOdd").addEventListener("change", () => { const ns = tinderSettings(); ns.oddMode = loader.$("tinderOdd").checked; if (ns.oddMode) { ns.balanceMode = false; const bb = loader.$("tinderBalance"); if (bb) bb.checked = false; } tinderSaveSettings(); state.tinderBacklog = []; tinderStatus(); tinderShow(); tinderEnsure(); });
  loader.$("tinderRandomTarget").addEventListener("change", () => { const ns = tinderSettings(); ns.balanceRandom = loader.$("tinderRandomTarget").checked; tinderSaveSettings(); state.tinderBacklog = []; tinderStatus(); tinderShow(); tinderEnsure(); });
  loader.$("tinderLite").addEventListener("change", () => { const ns = tinderSettings(); ns.litePrompt = loader.$("tinderLite").checked; tinderSaveSettings(); showToast(ns.litePrompt ? "Lite prompt on — smaller context, skips catalogue/blueprints." : "Full prompt sandwich restored.", "info"); });
  loader.$("tinderDeck").addEventListener("change", () => { const ns = tinderSettings(); ns.deckSize = Math.min(10, Math.max(1, Math.round(Number(loader.$("tinderDeck").value)) || 2)); tinderSaveSettings(); tinderStatus(); tinderEnsure(); });
  loader.$("btnTinderPing").addEventListener("click", async () => {
    const ns = tinderSettings();
    const dot = loader.$("tinderDot");
    if (ns.provider === "web" ? !ns.webModel : !ns.model) { showToast("Pick a model first.", "warn"); return; }
    if (dot) { dot.textContent = "pinging…"; dot.className = "text-[11px] text-amber-300"; }
    const t0 = Date.now();
    try {
      if (ns.provider === "web") {
        await webFetch("/models");
        const ms = Date.now() - t0;
        if (dot) { dot.textContent = `ping ok · ${ms}ms · web API`; dot.className = "text-[11px] text-emerald-300"; }
        return;
      }
      const vRes = await ollamaFetch(ns.host, "/api/version");
      const vj = await vRes.json();
      const show = await ollamaFetch(ns.host, "/api/show", { model: ns.model });
      const sj = await show.json();
      const ms = Date.now() - t0;
      if (dot) { dot.textContent = `ping ok · ${ms}ms · v${escapeHtml(String(vj.version || "?"))} · ctx ${sj.context_length || "?"}`; dot.className = "text-[11px] text-emerald-300"; }
      ns.contextLength = Number(sj.context_length) || ns.contextLength; tinderSaveSettings();
    } catch (err) {
      if (dot) { dot.textContent = `ping failed: ${err.message}`; dot.className = "text-[11px] text-rose-300"; }
      noteTinderError("ping: " + err.message);
    }
  });
  loader.$("tinderTpl").addEventListener("change", () => { const ns = tinderSettings(); const v = Number(loader.$("tinderTpl").value); ns.templateIdx = Number.isInteger(v) && v >= 0 ? v : -1; tinderSaveSettings(); state.tinderBacklog = []; tinderStatus(); tinderShow(); tinderEnsure(); });
  loader.$("tinderBacklogLine").addEventListener("click", e => {
    if (e.target.id === "btnTinderStop") { if (state.tinderAbort) { try { state.tinderAbort.abort(); } catch (err) {} } return; }
    if (e.target.id !== "btnTinderLocate") return;
    const sp = state.tinderLastApproved;
    closeModal();
    if (!sp || !getCreature(sp)) return;
    state.viewMode = "web";
    selectSpecies(sp);
    zoomBoundsTo(new Set([sp]));
    showToast(`${sp} highlighted on the Evolution Web.`, "info");
  });
  renderTinderModelAdvice();
  tinderConnect();
}
function bindExtensionEvents() {
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest(".btn-jump-species");
    if (!b || e.__jumpHandled) return;
    e.__jumpHandled = true;
    const sp = b.dataset.species;
    if (!sp || !getCreature(sp)) return;
    selectSpecies(sp);
    showToast(`Jumped to ${displayName(getCreature(sp))}.`, "info");
  });
  const btd = loader.$("btnTinder"); if (btd) btd.addEventListener("click", openTinderModal);
  document.addEventListener("keydown", e => {
    if (document.getElementById("modalBackdrop").classList.contains("hidden")) return;
    if (!document.getElementById("btnTinderApprove")) return;
    if (e.key === "ArrowLeft") { e.preventDefault(); tinderReject(); }
    if (e.key === "ArrowRight") { e.preventDefault(); tinderApprove(); }
  });
  const ba = loader.$("btnAnalytics"); if (ba) ba.addEventListener("click", openAnalyticsModal);
  const bp = loader.$("btnPlayTools"); if (bp) bp.addEventListener("click", openPlayToolsModal);
  const bt = loader.$("btnTrainingData"); if (bt) bt.addEventListener("click", openTrainingDataModal);
  const titleStudio = loader.$("btnTitleStudio"); if (titleStudio) titleStudio.addEventListener("click",()=>openTitleStudioModal("catalog"));
  const be = loader.$("btnEnvOverlay"); if (be) be.addEventListener("click", () => { state.envOverlay = !state.envOverlay; be.textContent = `Environment: ${state.envOverlay ? "ON" : "OFF"}`; be.classList.toggle("bg-sky-500/20", state.envOverlay); renderWeb(); });
  const fp = loader.$("filterPatron"); if (fp) fp.addEventListener("change", () => { state.filterPatron = fp.value; renderAll(); });
  const tp = loader.$("timePreviewSelect"); if (tp) { tp.value = state.timePreview || "all"; tp.addEventListener("change", () => { state.timePreview = tp.value; renderWeb(); showToast(tp.value === "all" ? "Time preview off — all paths shown." : `Previewing paths active at ${tp.value}.`, "info"); }); }
  const bc = loader.$("btnCameras"); if (bc) bc.addEventListener("click", openCameraPresetsModal);
  const bd = loader.$("btnDiffView"); if (bd) bd.addEventListener("click", () => {
    state.diffView = !state.diffView;
    bd.textContent = `Change highlights: ${state.diffView ? "ON" : "OFF"}`;
    bd.classList.toggle("bg-amber-500/20", state.diffView);
    if (state.diffView && !state.importSnapshot) setImportBaseline();
    renderWeb();
    const n = getDiffChangedSet().size;
    if (state.diffView) showToast(n ? `${n} species changed since baseline (amber halo).` : "No changes since baseline.", "info");
  });
  const nl = loader.$("nodesLayer");
  if (nl) nl.addEventListener("contextmenu", e => {
    const n = e.target.closest(".web-node"); if (!n) return;
    e.preventDefault(); openNodeContextMenu(e.clientX, e.clientY, n.dataset.species);
  });
  const webEl = loader.$("viewWeb");
  if (webEl) webEl.addEventListener("mousedown", e => {
    if (!e.shiftKey || state.viewMode !== "web" || e.button !== 0 || !webEl.clientWidth) return;
    const n = e.target.closest && e.target.closest(".web-node");
    if (n) return;
    e.preventDefault();
    const toStage = (cx, cy) => { const r = webEl.getBoundingClientRect(); return { x: (cx - r.left - state.pan.x) / state.zoom, y: (cy - r.top - state.pan.y) / state.zoom }; };
    const start = toStage(e.clientX, e.clientY);
    const box = document.createElement("div");
    box.className = "region-select-box";
    loader.$("webStage").appendChild(box);
    const move = ev => { const p = toStage(ev.clientX, ev.clientY); const x = Math.min(start.x, p.x), y = Math.min(start.y, p.y); box.style.left = x + "px"; box.style.top = y + "px"; box.style.width = Math.abs(p.x - start.x) + "px"; box.style.height = Math.abs(p.y - start.y) + "px"; };
    const up = ev => {
      document.removeEventListener("mousemove", move); document.removeEventListener("mouseup", up);
      const p = toStage(ev.clientX, ev.clientY);
      box.remove();
      const x0 = Math.min(start.x, p.x), x1 = Math.max(start.x, p.x), y0 = Math.min(start.y, p.y), y1 = Math.max(start.y, p.y);
      if (x1 - x0 < 20 && y1 - y0 < 20) return;
      const enclosed = state.creatures.filter(c => { const q = state.nodePositions[c.species]; return q && q.x + 164 > x0 && q.x < x1 && q.y + 74 > y0 && q.y < y1; }).map(c => c.species);
      if (!enclosed.length) { showToast("No species inside the selection.", "info"); return; }
      openRegionAssignModal(enclosed);
    };
    document.addEventListener("mousemove", move);
    document.addEventListener("mouseup", up);
  });
  const bl = loader.$("btnBalanceLab"); if (bl) bl.addEventListener("click", openBalanceLabModal);
  const eco = loader.$("btnEcoLab"); if (eco) eco.addEventListener("click", openEcosystemLab);
  const im = loader.$("btnInterMatrix"); if (im) im.addEventListener("click", interactionMatrixModal);
  const bm = loader.$("btnBookmarks"); if (bm) bm.addEventListener("click", openBookmarksDrawer);
  const lay = loader.$("layoutSelect"); if (lay) lay.addEventListener("change", () => {
    if (lay.value === "shelves") layoutTierShelves();
    else if (lay.value === "rankladder") layoutRankLadder();
    else if (lay.value === "poweraxis") layoutPowerAxis();
    else if (lay.value === "regions") layoutByRegion();
    else if (lay.value === "radial") layoutRadial();
    else if (lay.value === "relax") relaxLayout();
    if (lay.value !== "manual") lay.value = "manual";
  });
  const el = loader.$("btnEdgeLabels"); if (el) el.addEventListener("click", () => { state.edgeLabels = !state.edgeLabels; el.textContent = `Requirement labels: ${state.edgeLabels ? "ON" : "OFF"}`; el.classList.toggle("bg-sky-500/20", state.edgeLabels); renderWeb(); });
  const np = loader.$("btnNodePower"); if (np) np.addEventListener("click", () => { state.nodePowerSize = !state.nodePowerSize; np.textContent = `Node size: ${state.nodePowerSize ? "POWER" : "FIXED"}`; np.classList.toggle("bg-sky-500/20", state.nodePowerSize); renderWeb(); });
  const dh = loader.$("btnDensity"); if (dh) dh.addEventListener("click", () => { state.densityHeat = !state.densityHeat; dh.textContent = `Density shading: ${state.densityHeat ? "ON" : "OFF"}`; dh.classList.toggle("bg-sky-500/20", state.densityHeat); renderWeb(); });
  const ll = loader.$("btnLayoutLock"); if (ll) ll.addEventListener("click", () => { state.layoutLock = !state.layoutLock; ll.textContent = `Layout lock: ${state.layoutLock ? "ON" : "OFF"}`; ll.classList.toggle("bg-rose-500/20", state.layoutLock); showToast(state.layoutLock ? "Layout locked — node dragging disabled." : "Layout unlocked.", "info"); });
  const ex = loader.$("btnExportCenter"); if (ex) ex.addEventListener("click", openExportCenterModal);
  const ss = loader.$("btnSaveSlots"); if (ss) ss.addEventListener("click", openSaveSlotsModal);
  const dm = loader.$("btnDemoMode"); if (dm) dm.addEventListener("click", () => state.demoMode ? exitDemoMode() : enterDemoMode());
  const tr = loader.$("btnTour"); if (tr) tr.addEventListener("click", startTour);
  const recovery = loader.$("btnSaveRecovery"); if (recovery) recovery.addEventListener("click", openSaveRecoveryModal);
  const bcp = loader.$("btnCompact"); if (bcp) bcp.addEventListener("click", () => {
    const on = !document.body.classList.contains("compact");
    document.body.classList.toggle("compact", on);
    bcp.textContent = `Compact: ${on ? "ON" : "OFF"}`;
    try { localStorage.setItem("ascend_compact", on ? "1" : "0"); } catch (e) {}
  });
  try { if (localStorage.getItem("ascend_compact") === "1") { document.body.classList.add("compact"); const b2 = loader.$("btnCompact"); if (b2) b2.textContent = "Compact: ON"; } } catch (e) {}
  document.addEventListener("keydown", e => {
    if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K")) { e.preventDefault(); openCommandPalette(); }
    if (e.key === "F2") { e.preventDefault(); openCommandPalette(); }
  });
  try { if (!localStorage.getItem("ascend_tour_done")) { localStorage.setItem("ascend_tour_done", "1"); setTimeout(startTour, 800); } } catch (e) {}
}

// --- IndexedDB boot restore (localStorage empty only) ---
function bootIdbRestore() {
  let localSavedAt = 0, hadLocal = false;
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    hadLocal = !!raw;
    if (raw) {
      const localPayload = JSON.parse(raw);
      localSavedAt = Date.parse(localPayload.saved_at || "") || 0;
    }
  } catch (e) {}
  idbLoad(payload => {
    if (!payload || !Array.isArray(payload.creatures) || !payload.creatures.length) { mergeImagesFromIdb(); return; }
    const databaseSavedAt = Date.parse(payload.saved_at || "") || 0;
    // Prefer localStorage unless IndexedDB has a provably newer, timestamped save.
    // This also recovers from quota/security errors where an old local copy remains.
    if (hadLocal && (!databaseSavedAt || databaseSavedAt <= localSavedAt)) { mergeImagesFromIdb(); return; }
    if (Array.isArray(payload.historyRing)) state.historyRing = payload.historyRing;
    state.creatures = payload.creatures;
    if (Array.isArray(payload.evolutions)) state.evolutions = payload.evolutions;
    if (payload.workspaceExtras && typeof payload.workspaceExtras === "object") state.workspaceExtras = payload.workspaceExtras;
    if (Array.isArray(payload.regions)) state.regions = payload.regions;
    if (payload.trainingDefs && typeof payload.trainingDefs === "object") state.trainingDefs = payload.trainingDefs;
    if (payload.dpoRejectedEdits && typeof payload.dpoRejectedEdits === "object") state.dpoRejectedEdits = payload.dpoRejectedEdits;
    if (payload.skillMapPositions) state.skillMapPositions = payload.skillMapPositions;
    if (payload.skillMapCamera) state.skillMapCamera = payload.skillMapCamera;
    if (payload.skillMapSelectedId) state.skillMapSelectedId = payload.skillMapSelectedId;
    if (Array.isArray(payload.pinned)) state.pinned = payload.pinned;
    if (Array.isArray(payload.recent)) state.recent = payload.recent;
    if (payload.history) state.history = payload.history;
    if (payload.lang) state.lang = payload.lang;
    if (payload.season) state.season = payload.season;
    if (Array.isArray(payload.cameraPresets)) state.cameraPresets = payload.cameraPresets;
    if (Array.isArray(payload.goldenSet)) state.goldenSet = payload.goldenSet;
    if (Array.isArray(payload.trainingJournal)) state.trainingJournal = payload.trainingJournal;
    if (Array.isArray(payload.savedTeams)) state.savedTeams = payload.savedTeams;
    if (payload.creatureVersions) state.creatureVersions = payload.creatureVersions;
    if (payload.specimens) state.specimens = payload.specimens;
    if (payload.promptAspectSettings) state.promptAspectSettings = normalizePromptAspectSettings(payload.promptAspectSettings);
    if (payload.promptContextProfiles) state.promptContextProfiles = normalizePromptContextProfiles(payload.promptContextProfiles);
    if (payload.promptSpeciesOverrides) state.promptSpeciesOverrides = payload.promptSpeciesOverrides;
    if (Array.isArray(payload.promptContextHistory)) state.promptContextHistory = payload.promptContextHistory.slice(0,100);
    if (payload.promptSourcePriority) state.promptSourcePriority = normalizePromptSourcePriority(payload.promptSourcePriority);
    if (payload.promptProficiencyScope) state.promptProficiencyScope = payload.promptProficiencyScope;
    if (payload.promptPanelScopes) state.promptPanelScopes = payload.promptPanelScopes;
    if (Array.isArray(payload.promptCustomAspects)) payload.promptCustomAspects.forEach(aspect => { try { registerPromptCustomAspect(aspect?.label, aspect?.description, aspect?.key, aspect?.aliases || []); } catch (err) {} });
    if (typeof payload.edgeLabels === "boolean") state.edgeLabels = payload.edgeLabels;
    if (typeof payload.nodePowerSize === "boolean") state.nodePowerSize = payload.nodePowerSize;
    if (typeof payload.densityHeat === "boolean") state.densityHeat = payload.densityHeat;
    if (typeof payload.layoutLock === "boolean") state.layoutLock = payload.layoutLock;
    if (payload.ui) {
      if (payload.ui.viewMode) state.viewMode = payload.ui.viewMode;
      if (typeof payload.ui.zoom === "number") state.zoom = payload.ui.zoom;
      if (payload.ui.pan) state.pan = payload.ui.pan;
      if (typeof payload.ui.showPortraits === "boolean") state.showPortraits = payload.ui.showPortraits;
      if (typeof payload.ui.playerPreview === "boolean") state.playerPreview = payload.ui.playerPreview;
      if (payload.ui.theme) state.theme = payload.ui.theme;
      if (typeof payload.ui.envOverlay === "boolean") state.envOverlay = payload.ui.envOverlay;
      if (payload.ui.filters) Object.assign(state, payload.ui.filters);
    }
    if (payload.undoTop && Array.isArray(payload.undoTop.creatures)) { state.undoStack = [payload.undoTop]; state.redoStack = []; }
    if (Array.isArray(payload.skills)) state.skills = payload.skills;
    if (Array.isArray(payload.equipment)) state.equipment = payload.equipment;
    if (Array.isArray(payload.titles)) state.titles = payload.titles;
    if (Array.isArray(payload.specimenRecords)) state.specimenRecords = payload.specimenRecords;
    if (payload.nodePositions) state.nodePositions = payload.nodePositions;
    if (payload.selectedSpecies) state.selectedSpecies = payload.selectedSpecies;
    if (payload.selectedSkillId) state.selectedSkillId = payload.selectedSkillId;
    if (payload.selectedEquipId) state.selectedEquipId = payload.selectedEquipId;
    if (Array.isArray(payload.collapsedRoots)) state.collapsedRoots = payload.collapsedRoots;
    if (typeof payload.showAllCodex === "boolean") state.showAllCodex = payload.showAllCodex;
    renderAll(); setImportBaseline();
    showToast(hadLocal ? "Recovered a newer autosave from the browser database." : "Restored autosave from IndexedDB.", "success");
    mergeImagesFromIdb();
  });
  mergeImagesFromIdb();
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bootIdbRestore); else bootIdbRestore();
// Legacy image pruning is intentionally not run during startup: the seed roster may
// still be active while an autosave is loading, so pruning here could delete user assets.

window.promptRulesBlockForTest = () => promptRulesBlock("data/creatures.json");
window.migrateDatasetForTest = migrateDataset;
window.buildSkillLearningRequirementPromptForTest = ctx => "Write the skill's LEARNING REQUIREMENT: describe the practice, study, training, experience, or innate condition needed to ACQUIRE/UNLOCK the skill, not what activates it or causes its effect. Do not describe combat-use triggers, targets to hit, or effect activation. Context: " + (ctx || "test skill") + ".";
window.__rearrangeTest = {
  startRewirePick, rewirePickNode, clearRewireCtx, openRewireModal, openMoveSpeciesIntoPathModal, openDeletePathModal,
  getEvoByIdx: i => JSON.parse(JSON.stringify(state.evolutions[i])),
  evoCount: () => state.evolutions.length,
  getSpSkills: name => { const c = getCreature(name); return JSON.parse(JSON.stringify((c && c.species_skills) || [])); },
  getSpeciesSkillTagOptions: () => getSpeciesSkillTagOptions(),
  getInheritedSpeciesProficiencies: name => JSON.parse(JSON.stringify(getInheritedSpeciesProficiencies(name))),
  getSpeciesSkillProficiencyModifiers: (name, skill) => JSON.parse(JSON.stringify(getSpeciesSkillProficiencyModifiers(name, skill))),
  getSpeciesSkillLearningRateMultiplier: (name, skill) => getSpeciesSkillLearningRateMultiplier(name, skill),
  getAdjustedSkillPower: (skill, name, level) => getAdjustedSkillPower(skill, name, level),
  getAdjustedSkillCost: (cost, percent) => getAdjustedSkillCost(cost, percent),
  getAdjustedStatusBuildup: (skill, name) => getAdjustedStatusBuildup(skill, name),
  getEffectiveSpeciesSkillLevel: (name, skill, level) => getEffectiveSpeciesSkillLevel(name, skill, level),
  computeCombinedStats: (name, base, entries) => computeCombinedStats(base, entries, name),
  setProficiencyGrantsForTest: (name, grants) => { const c = getCreature(name); if (c) c.proficiency_grants = cloneDeep(grants || []); },
  validateDataset: (titles, records) => validateDataset(state.creatures, state.evolutions, state.skills, state.equipment, state.trainingDefs, titles || state.titles, records || state.specimenRecords),
  offensiveRating: (attacker, defender) => offensiveRating(attacker, defender),
  applyAutoLayoutForTest: () => { computeAutoLayout(); return cloneDeep(state.nodePositions); },
  skillCount: () => state.skills.length,
  graphIssues: () => validateDataset(state.creatures, state.evolutions, state.skills, state.equipment, state.trainingDefs).filter(i => i.area === "Graph"),
  radarGroups: () => RADAR_GROUPS.map(g => ({ label: g.label, keys: g.keys.slice() })),
  allStatKeys: () => ALL_STAT_KEYS.slice(),
  printRadarHtml: c => printRadarHtml(c),
  primeExamples: () => state.creatures.filter(isPrimeExample).map(c => c.species),
  primeSkillPromptExamples: excludeId => primeSkillPromptExamples(excludeId),
  selectedSkillId: () => state.selectedSkillId,
  setPrimeSkillForTest: (id, value) => { const s = state.skills.find(x => x.skill_id === id); if (s) s.prime_example = !!value; },
  getCreature: species => getCreature(species),
  getCreatureRecord: species => cloneDeep(getCreature(species)),
  workspaceIntegrityIssuesForTest: (...args) => workspaceIntegrityIssues(...args),
  summarizeImportRiskForTest: plan => { const prior = state.creatures; state.creatures = cloneDeep(window.ASCEND_DATA.creatures || []); const result = summarizeImportRisk(plan); state.creatures = prior; return result; },
  setPrimeExample: (species, value) => { const c = getCreature(species); if (c) c.prime_example = !!value; },
  buildSavePayload: () => buildSavePayload(),
  detectImportPlanForTest: d => detectImportPlan(d),
  mergeImportedObjectForTest: (existing, incoming) => mergeImportedObject(existing, incoming),
  getRegionsForTest: () => cloneDeep(state.regions),
  getTrainingDefsForTest: () => cloneDeep(state.trainingDefs),
  captureUndoSnapshotForTest: () => captureUndoSnapshot(),
  ensureCreatureImageAssetsForTest: (creature, used) => ensureCreatureImageAssets(creature, used),
  appendCreatureImageForTest: appendCreatureImage,
  reorderCreatureImageForTest: reorderCreatureImage,
  removeCreatureImageForTest: removeCreatureImage,
  getCreatureExtraFieldsForTest: creature => getCreatureExtraFields(creature),
  parseCreatureExtraFieldsForTest: raw => parseCreatureExtraFields(raw),
  applyCreatureExtraFieldsForTest: applyCreatureExtraFields,
  getHistoryRingLengthForTest: () => (state.historyRing || []).length,
  getTitles: () => cloneDeep(state.titles),
  getSpecimenRecords: () => cloneDeep(state.specimenRecords),
  setTitlesForTest: titles => { state.titles = cloneDeep(titles || []); },
  setSpecimenRecordsForTest: records => { state.specimenRecords = cloneDeep(records || []); },
  makeSpecimenRecordForTest: (name,species) => makeSpecimenRecord(name,species),
  evaluateTitleForSpecimen: (id,record) => evaluateTitleForSpecimen(getTitleDefinition(id),record),
  specimenAcquiredSkills: record => specimenAcquiredSkills(record).map(skill=>skill.skill_id),
  specimenTitleEffects: record => specimenTitleEffects(record),
  openTitleStudioModal: tab => openTitleStudioModal(tab),
  tinderPrompt: () => tinderPrompt(),
  tinderAutoAttach: target => tinderAutoAttach(target),
  fieldGuideHtml: () => fieldGuideHtml(),
  shareSnapshotHtml: () => shareSnapshotHtml(),
  printableCardSvg: c => printableCardSvg(c),
  rosterCsvText: () => rosterCsvText(),
  migrateAppearanceForTest: creature => migrateDataset({creatures:[creature]}),
  relatedSpeciesForAppearance: species => relatedSpeciesForAppearance(getCreature(species)),
  appearanceQuestionsPrompt: species => appearanceQuestionsPrompt(getCreature(species)),
  askAppearanceQuestions: (species, fn) => askAppearanceQuestions(getCreature(species), fn),
  appearanceDraftPrompt: (species, answers) => appearanceDraftPrompt(getCreature(species), answers),
  draftAppearanceProfile: (species, answers, fn) => draftAppearanceProfile(getCreature(species), answers, fn),
  speciesBioPrompt: species => speciesBioPrompt(getCreature(species)),
  promptContextDataForTest: (species,type) => promptContextData(getCreature(species),type),
  getPromptAspectSettings: () => cloneDeep(state.promptAspectSettings),
  getPromptContextProfiles: () => cloneDeep(state.promptContextProfiles),
  setPromptAspectModeForTest: (type,aspect,mode,species) => { if(!PROMPT_CONTEXT_MODES.some(x=>x.value===mode))return; if(species){state.promptSpeciesOverrides[species]=state.promptSpeciesOverrides[species]||{};state.promptSpeciesOverrides[species][type]=state.promptSpeciesOverrides[species][type]||{};state.promptSpeciesOverrides[species][type][aspect]=mode;} else state.promptAspectSettings[type][aspect]=mode; },
  getPromptProfileExport: () => promptProfileExportObject(),
  registerPromptCustomAspectForTest: (name,desc,aliases) => registerPromptCustomAspect(name,desc,"",aliases),
  setPromptCustomValueForTest: (species,key,value) => { const c=getCreature(species); if(c){c.prompt_context_custom=c.prompt_context_custom||{};c.prompt_context_custom[key]=value;} },
  setSpeciesTitlesForTest: (species,titles) => { const c=getCreature(species); if(c)c.species_titles=Array.isArray(titles)?titles.slice():[]; },
  promptDataWarningsForTest: (species,type) => promptDataWarnings(getCreature(species),type),
  defenseStatsEstimatePromptForTest: species => defenseStatsEstimatePrompt(getCreature(species)),
  diffPromptVersionsForTest: (saved,current) => diffPromptVersions(saved,current),
  recordPromptHistoryForTest: (type,species,promptText,output,context,scope,targetField) => registerPromptHistory(type,species,promptText,output,context,scope,targetField),
  setPromptReviewDateForTest: (species,value) => { const c=getCreature(species); if(c)c.prompt_context_reviewed_at=value; },
  getPromptAspectSettings: () => cloneDeep(state.promptAspectSettings),
  setPromptAspectModeForTest: (type, aspect, mode) => { if (state.promptAspectSettings?.[type] && PROMPT_CONTEXT_ASPECTS.some(item => item.key === aspect) && PROMPT_CONTEXT_MODES.some(item => item.value === mode)) state.promptAspectSettings[type][aspect] = mode; },
  promptContextDataForTest: (species, type) => promptContextData(getCreature(species), type),
  artworkPromptPrompt: (species, role) => artworkPromptPrompt(getCreature(species), role),
  draftSpeciesArtworkPrompt: (species, role, fn) => draftSpeciesArtworkPrompt(getCreature(species), role, fn),
  parseArtworkPrompt: raw => parseArtworkPrompt(raw),
  appearanceImagePrompt: species => appearanceImagePrompt(getCreature(species)),
  draftAppearanceText: (species, fn) => draftAppearanceText(getCreature(species), fn),
  powerEstimatePrompt: species => powerEstimatePrompt(getCreature(species)),
  draftPowerEstimate: (species, fn) => draftPowerEstimate(getCreature(species), fn),
  parsePowerEstimate: raw => parsePowerEstimate(raw),
  recommendTinderModels: (models, provider) => recommendTinderModels(models, provider),
  tinderOtherCardHtml: item => tinderOtherCardHtml(item),
  nearestCatalogRecords: (kind, record) => nearestCatalogRecords(kind, record),
  draftCatalogEstimate: (kind, record, fn) => draftCatalogEstimate(kind, record, fn),
  parseCatalogEstimate: (raw, kind, record) => parseCatalogEstimate(raw, kind, record),
  normalizeTinderCreature: c => tinderNormalize(c),
  getSkillRecord: id => cloneDeep(state.skills.find(x => x.skill_id === id) || null),
  getEquipmentRecord: id => cloneDeep(state.equipment.find(x => x.equip_id === id) || null),
  getCreatureRecord: species => cloneDeep(getCreature(species) || null),
  openEditCreatureModalForTest: species => { const creature = getCreature(species) || state.creatures[0]; if (creature) openEditCreatureModal(creature); },
  getPathRecord: id => cloneDeep(state.evolutions.find(x => x.node_id === id) || null),
  firstPathId: () => state.evolutions[0]?.node_id || null,
  openEditPathModalForTest: id => { const path = state.evolutions.find(x => x.node_id === id) || state.evolutions[0]; if (path) openEditPathModal(path); },
  getRecoveryPayload: () => saveRecoveryPayload(),
  saveStateLocal: () => saveStateLocal(),
  saveStatus: () => ({ dirty: !!state.dirty, error: state.saveError || "", indicator: loader.$("savedIndicator")?.textContent || "" })
};
})();
