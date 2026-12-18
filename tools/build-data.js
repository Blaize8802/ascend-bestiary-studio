const fs = require("fs");
const path = require("path");
const read = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, "../data", f), "utf8"));
const RULES = require("../js/rules.js");
const data = {
  creatures: read("creatures.json"),
  evolutions: read("evolutions.json"),
  skills: read("skills.json"),
  equipment: read("equipment.json"),
  trainingDefs: read("training_definitions.json"),
  regions: read("regions.json"),
  titles: read("titles.json"),
};
const schemas = {
  creatures: read("schemas/creatures.schema.json"),
  evolutions: read("schemas/evolutions.schema.json"),
  skills: read("schemas/skills.schema.json"),
  equipment: read("schemas/equipment.schema.json"),
  regions: read("schemas/regions.schema.json"),
  trainingDefs: read("schemas/training_definitions.schema.json"),
  titles: read("schemas/titles.schema.json"),
};
const schemaErrors = Object.entries({
  creatures: data.creatures,
  evolutions: data.evolutions,
  skills: data.skills,
  equipment: data.equipment,
  regions: data.regions,
  trainingDefs: data.trainingDefs,
  titles: data.titles,
}).flatMap(([k, arr]) => RULES.validateAgainstSchema(arr, schemas[k], `data/${k}.json`).map(m => ({ file: k, msg: m })));
if (schemaErrors.length) {
  console.error(`SCHEMA VIOLATIONS (${schemaErrors.length}):`);
  schemaErrors.slice(0, 25).forEach(e => console.error(`  ${e.file}: ${e.msg}`));
  if (schemaErrors.length > 25) console.error(`  ... and ${schemaErrors.length - 25} more (full list written to /tmp/build-data-errors.json)`);
  try { fs.writeFileSync("/tmp/build-data-errors.json", JSON.stringify(schemaErrors, null, 2)); } catch (e) {}
  process.exit(1);
}
data.schemas = schemas;

// --- Stat range rules (1-255 base, 0-255 defense, tier >= 1, temp_min <= temp_max) ---
const rangeErrors = RULES.statRangeIssues(data.creatures).concat(data.creatures
  .filter(c => c.climate && Number.isFinite(Number(c.climate.temp_min_c)) && Number.isFinite(Number(c.climate.temp_max_c)) && Number(c.climate.temp_min_c) > Number(c.climate.temp_max_c))
  .map(c => `${c.species}: climate temp_min_c (${c.climate.temp_min_c}) exceeds temp_max_c (${c.climate.temp_max_c})`));
if (rangeErrors.length) {
  console.error(`STAT RANGE VIOLATIONS (${rangeErrors.length}):`);
  rangeErrors.slice(0, 25).forEach(m => console.error(`  ${m}`));
  if (rangeErrors.length > 25) console.error(`  ... and ${rangeErrors.length - 25} more (full list written to /tmp/build-data-errors.json)`);
  try { fs.appendFileSync("/tmp/build-data-errors.json", JSON.stringify(rangeErrors, null, 2)); } catch (e) {}
  process.exit(1);
}

// --- Cross-file referential integrity (typo'd names/ids must not silently create phantoms) ---
const refErrors = [];
const speciesSet = new Set(data.creatures.map(c => c.species));
const skillIds = new Set(data.skills.map(s => s.skill_id));
const titleIds = new Set(data.titles.map(t => t.title_id));
data.titles.forEach(t => {
  (t.granted_skill_ids || []).forEach(id => { if (!skillIds.has(id)) refErrors.push(`${t.title_id}: unknown granted skill_id "${id}"`); });
  (t.eligible_species || []).forEach(name => { if (!speciesSet.has(name)) refErrors.push(`${t.title_id}: unknown eligible species "${name}"`); });
  const seenConditions = new Set();
  (t.acquisition?.conditions || []).forEach(c => { const key = `${c.metric}|${c.target_species || ""}`; if (seenConditions.has(key)) refErrors.push(`${t.title_id}: duplicate acquisition condition "${key}"`); seenConditions.add(key); if (c.target_species && !speciesSet.has(c.target_species)) refErrors.push(`${t.title_id}: condition targets unknown species "${c.target_species}"`); });
});
const equipIds = new Set(data.equipment.map(e => e.equip_id));
const regionIds = new Set(data.regions.map(r => r.region_id));
const catalysts = new Set(String((data.trainingDefs.item_required_examples || {}).rare_catalysts || "")
  .match(/'([^']+)'/g)?.map(s => s.slice(1, -1)) || []);
const trainingSkillVocab = new Set(Object.keys(data.trainingDefs.skills || {}));
const seenNames = new Map();
data.creatures.forEach(c => {
  const en = c.names && c.names.en;
  if (en) {
    if (seenNames.has(en) && seenNames.get(en) !== c.species) refErrors.push(`display name "${en}" used by both ${seenNames.get(en)} and ${c.species}`);
    else seenNames.set(en, c.species);
  }
  if (!Array.isArray(c.region_ids) || !c.region_ids.length) refErrors.push(`${c.species}: no region_ids (renders outside every region blob)`);
  (c.region_ids || []).forEach(r => { if (!regionIds.has(r)) refErrors.push(`${c.species}: unknown region_id "${r}"`); });
});
data.evolutions.forEach(p => {
  if (!speciesSet.has(p.source_species)) refErrors.push(`${p.node_id}: unknown source species "${p.source_species}"`);
  if (!speciesSet.has(p.target_species)) refErrors.push(`${p.node_id}: unknown target species "${p.target_species}"`);
  (p.requirements?.skills || []).forEach(s => { if (!skillIds.has(s) && !data.skills.some(x => x.name === s) && !trainingSkillVocab.has(s)) refErrors.push(`${p.node_id}: required skill "${s}" matches no skill_id, skill name, or training vocabulary`); });
  const it = p.requirements?.item_trigger;
  if (it && !equipIds.has(it.item) && !catalysts.has(it.item)) refErrors.push(`${p.node_id}: item_trigger "${it.item}" matches no equipment or known catalyst`);
});
data.creatures.forEach(c => (c.species_skills || []).forEach(e => { if (!skillIds.has(e.skill_id)) refErrors.push(`${c.species}: species_skills references unknown skill_id "${e.skill_id}"`); }));
if (refErrors.length) {
  console.error(`CROSS-FILE INTEGRITY VIOLATIONS (${refErrors.length}):`);
  refErrors.slice(0, 25).forEach(m => console.error(`  ${m}`));
  process.exit(1);
}

// --- Coverage snapshot (consumed by the README table and the nightly integrity job) ---
const coverage = {
  generated_at: new Date().toISOString(),
  creatures: { total: data.creatures.length, with_images: data.creatures.filter(c => (c.images || []).length).length, with_origin_myth: data.creatures.filter(c => c.origin_myth).length, with_training: data.creatures.filter(c => (c.recommended_training || []).length).length, with_region: data.creatures.filter(c => (c.region_ids || []).length).length, with_tool_use: data.creatures.filter(c => c.tool_use && c.tool_use.capability && c.tool_use.capability !== "None").length },
  skills: { total: data.skills.length, active: data.skills.filter(s => s.activation !== "Passive").length, active_missing_damage_types: data.skills.filter(s => s.activation !== "Passive" && !(s.damage_types || []).length).length },
  equipment: { total: data.equipment.length, with_effect: data.equipment.filter(e => e.effect).length, by_slot: data.equipment.reduce((m, e) => (m[e.slot] = (m[e.slot] || 0) + 1, m), {}) },
  evolutions: { total: data.evolutions.length, with_lore: data.evolutions.filter(e => e.evolution_lore).length },
  tiers: data.creatures.reduce((m, c) => { const t = Math.round(Number(c.tier) || 1); m[t] = (m[t] || 0) + 1; return m; }, {}),
};
fs.writeFileSync(path.join(__dirname, "../docs/coverage.json"), JSON.stringify(coverage, null, 2) + "\n");

// --- Write js/data/ parts (one file per entity — reviewable diffs, parallel-parse friendly) ---
const dataDir = path.join(__dirname, "../js/data");
fs.mkdirSync(dataDir, { recursive: true });
const partFiles = { creatures: "creatures.js", evolutions: "evolutions.js", skills: "skills.js", equipment: "equipment.js", trainingDefs: "training_definitions.js", regions: "regions.js", titles: "titles.js", schemas: "schemas.js" };
Object.entries(partFiles).forEach(([key, file]) => {
  const body = "// GENERATED by tools/build-data.js from data/*.json — do not edit by hand.\nwindow.ASCEND_DATA = window.ASCEND_DATA || {};\nwindow.ASCEND_DATA." + key + " = " + JSON.stringify(data[key], null, 1) + ";\n";
  fs.writeFileSync(path.join(dataDir, file), body);
});
fs.rmSync(path.join(__dirname, "../js/data.js"), { force: true });
console.log("js/data/ written:", Object.entries(data).map(([k, v]) => `${k}=${Array.isArray(v) ? v.length : "object"}`).join(", "));
