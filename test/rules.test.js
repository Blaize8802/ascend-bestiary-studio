// Pure-logic unit tests for js/rules.js (no DOM). Run: npm run test:rules
const R = require("../js/rules.js");
let pass = 0, fails = [];
const ok = m => pass++;
const eq = (name, actual, expected) => {
  const a = JSON.stringify(actual), b = JSON.stringify(expected);
  a === b ? ok() : fails.push(`${name}: expected ${b}, got ${a}`);
};

// --- condMet: quota condition expressions
eq("condMet number >= ", R.condMet(16, 18), true);
eq("condMet number below", R.condMet(16, 12), false);
eq("condMet >= expr", R.condMet(">= 16", 16), true);
eq("condMet <= expr", R.condMet("<= 12", 10), true);
eq("condMet > expr", R.condMet("> 5", 5), false);
eq("condMet range in", R.condMet("20-40", 30), true);
eq("condMet range out", R.condMet("20-40", 45), false);
eq("condMet exact string", R.condMet("Morning", "Morning"), true);
eq("condMet null expr", R.condMet(null, 5), null);

// --- evalSplit / djb2: stable deterministic eval holdout
eq("djb2 deterministic", R.djb2("Goblin"), R.djb2("Goblin"));
eq("evalSplit matches djb2 rule", R.evalSplit({ species: "Rotting Goblin" }), R.djb2("Rotting Goblin") % 10 === 0);
const holdouts = ["Goblin", "Orc", "Kobold", "Slime", "Elder Lich", "Rift Weaver", "Fairy Dragon", "Apex Sky Dragon", "Storm Wyvern", "Ogre"].filter(s => R.evalSplit({ species: s }));
ok(holdouts.length >= 0 && holdouts.length <= 10);

// --- evaluatePath: quota math
const skillsIndex = [{ skill_id: "archery", name: "Aiming" }, { skill_id: "stealth", name: "Stealth" }];
const lookups = { findSkill: s => skillsIndex.find(k => k.skill_id === s || k.name === s) || null, creatureExists: () => false };
const path = {
  node_id: "t", required_quota: 3,
  requirements: {
    level: 5,
    combat_stats: { DEX: ">= 16", PER: ">= 16" },
    skills: ["archery"],
    special_conditions: ["survived_100_losses"]
  }
};
const spWeak = { level: 3, combat: { DEX: 10, PER: 18 }, skillIds: ["archery"], skillNames: [], conditions: [] };
const r1 = R.evaluatePath(path, spWeak, lookups);
eq("quota: weak specimen meets 2 of 3", r1.metCount, 2);
eq("quota: weak specimen not qualified", r1.qualified, false);
const spStrong = { level: 5, combat: { DEX: 16, PER: 16 }, skillIds: ["archery"], skillNames: [], conditions: ["survived_100_losses"] };
const r2 = R.evaluatePath(path, spStrong, lookups);
eq("quota: strong specimen meets all 5", r2.metCount, 5);
eq("quota: strong specimen qualified", r2.qualified, true);
eq("quota: conds carry labels", r2.conds.length, 5);

// skills-vs-armor is enforced at the evolution-requirement layer: path skills use skill lookup
const r3 = R.evaluatePath({ node_id: "x", required_quota: 1, requirements: { skills: ["Aiming"] } }, { skillIds: ["archery"], skillNames: [] }, lookups);
eq("skill condition resolves by name to id", r3.qualified, true);

// --- findEvolutionCycles
eq("no cycles in a DAG", R.findEvolutionCycles([
  { source_species: "A", target_species: "B" },
  { source_species: "B", target_species: "C" }
]), []);
const cyc = R.findEvolutionCycles([
  { source_species: "A", target_species: "B" },
  { source_species: "B", target_species: "C" },
  { source_species: "C", target_species: "A" }
]);
eq("cycle detected length", cyc.length, 1);
eq("cycle detected shape", cyc[0].slice().sort(), ["A", "A", "B", "C"]);

// --- findUnreachableSpecies
const creatures = [
  { species: "Goblin", tier: 1 }, { species: "Hobgoblin", tier: 2 }, { species: "Orc Warlord", tier: 4 },
  { species: "Mystery Thing", tier: 3 }
];
const evo = [
  { source_species: "Goblin", target_species: "Hobgoblin" },
  { source_species: "Hobgoblin", target_species: "Orc Warlord" }
];
eq("unreachable finds disconnected species", R.findUnreachableSpecies(creatures, evo), ["Mystery Thing"]);
eq("all reachable when web is sound", R.findUnreachableSpecies(
  [{ species: "A", tier: 1 }, { species: "B", tier: 2 }], [{ source_species: "A", target_species: "B" }]), []);

// --- validateAgainstSchema
const schema = {
  type: "object", required: ["species", "tier"],
  properties: {
    species: { type: "string", minLength: 1 },
    tier: { type: "number", minimum: 1 },
    rarity: { enum: ["Common", "Rare", "Mythic", "Fallen"] },
    tags: { type: "array", items: { type: "string" } }
  }
};
eq("schema: valid object", R.validateAgainstSchema({ species: "Goblin", tier: 1, rarity: "Common", tags: ["x"] }, schema), []);
R.validateAgainstSchema({ species: "", tier: 0, rarity: "Broken", tags: ["ok", 5] }, schema).length === 4 ? ok() : fails.push("schema: expected 4 violations, got " + JSON.stringify(R.validateAgainstSchema({ species: "", tier: 0, rarity: "Broken", tags: ["ok", 5] }, schema)));
eq("schema: missing required detected", R.validateAgainstSchema({}, schema).length, 2);
eq("schema: union type accepts explicit null", R.validateAgainstSchema({ species: "x", tier: 1, climate: null }, { type: "object", properties: { climate: { type: ["object", "null"] } } }), []);
eq("schema: rejects null when property type excludes it", R.validateAgainstSchema({ climate: null }, { type: "object", properties: { climate: { type: "string" } } }).length, 1);
eq("schema: matching pattern accepted", R.validateAgainstSchema({ rank: "SSS-High" }, { type: "object", properties: { rank: { type: "string", pattern: "^(SSS|SS)-(Low|Mid|High)$" } } }), []);
eq("schema: nonmatching pattern rejected", R.validateAgainstSchema({ rank: "SSS-X" }, { type: "object", properties: { rank: { type: "string", pattern: "^(SSS|SS)-(Low|Mid|High)$" } } }).length, 1);
eq("schema: closed object accepts declared properties", R.validateAgainstSchema({ tags: {} }, { type: "object", properties: { tags: { type: "object" } }, additionalProperties: false }), []);
eq("schema: closed object rejects unknown properties", R.validateAgainstSchema({ tags: {}, typo_tag: {} }, { type: "object", properties: { tags: { type: "object" } }, additionalProperties: false }).length, 1);
eq("schema: creature legacy plus ranks accepted", R.validateAgainstSchema([{ danger_rank: "D+" }, { danger_rank: "C+" }, { danger_rank: "B+" }, { danger_rank: "SSS-Mid" }], { type: "array", items: { type: "object", properties: { danger_rank: { type: "string", pattern: "^(F|E|D\\+?|C\\+?|B\\+?|A|S|SS|SSS)(-(Low|Mid|High))?$" } } } }), []);

// --- balanceReport
const rep = R.balanceReport(
  [{ species: "A", tier: 1 }, { species: "B", tier: 2 }, { species: "C", tier: 2 }],
  [{ source_species: "A", target_species: "B" }, { source_species: "A", target_species: "C" }, { source_species: "B", target_species: "C" }],
  c => ({ A: 10, B: 20, C: 30 })[c.species]
);
eq("report: tier rows", rep.tiers.map(t => [t.tier, t.count, t.avg]), [[1, 1, 10], [2, 2, 25]]);
eq("report: most targeted", (({ species, indeg, outdeg, tier }) => ({ species, indeg, outdeg, tier }))(rep.mostTargeted[0]), { species: "C", indeg: 2, outdeg: 0, tier: 2 });
eq("report: pyramid counts", rep.pyramid.map(p => [p.rarity, p.count]), [["Common", 3], ["Rare", 0], ["Mythic", 0], ["Fallen", 0]]);
eq("report: pyramid healthy when Common dominates", rep.pyramidInverted, false);
eq("report: rarity rows cover tiers", rep.rarityRows.map(r => r.tier), [1, 2]);
eq("report: tier 2 has no ceiling", rep.rarityRows[1].noCeiling, true);
eq("report: noIncoming only tier>1", rep.noIncoming, []);
eq("report: leaves", rep.leaves.sort(), ["C"]);

// --- placeholderSigil
eq("sigil: deterministic", R.placeholderSigil("Goblin") === R.placeholderSigil("Goblin"), true);
eq("sigil: differs by name", R.placeholderSigil("Goblin") !== R.placeholderSigil("Orc"), true);
eq("sigil: svg markup", R.placeholderSigil("Slime").startsWith("<svg"), true);
eq("sigil: handles empty", typeof R.placeholderSigil(""), "string");

// --- stripForLocal / payloadHasBase64
const payload = {
  historyRing: [{ at: "x" }],
  creatures: [
    { species: "A", images: ["data:image/png;base64,AAAA", "http://x/y.png"] },
    { species: "B", images: [] }
  ]
};
const pruned = R.stripForLocal(payload);
eq("strip: historyRing removed", "historyRing" in pruned, false);
eq("strip: base64 removed, remote kept", pruned.creatures[0].images, ["http://x/y.png"]);
eq("strip: untouched creature passthrough", pruned.creatures[1].images, []);
eq("strip: detects remaining base64", R.payloadHasBase64(pruned), false);
eq("strip: detects base64 when present", R.payloadHasBase64(payload), true);
eq("strip: does not mutate input", payload.creatures[0].images.length, 2);
const undoOnlyPayload = {
  creatures: [{ species:"Current", images:["https://example.test/current.png"] }],
  undoTop: { label:"Add Image", creatures:[{ species:"Previous", images:["data:image/png;base64,UNDO", "https://example.test/previous.png"] }] }
};
const undoStripped = R.stripForLocal(undoOnlyPayload);
eq("strip: removes embedded images from undo snapshots", undoStripped.undoTop.creatures[0].images, ["https://example.test/previous.png"]);
eq("strip: detects base64 in undo snapshots", R.payloadHasBase64(undoOnlyPayload), true);
eq("strip: recognizes undo snapshot is safe for localStorage", R.payloadHasBase64(undoStripped), false);
eq("strip: does not mutate undo snapshot input", undoOnlyPayload.undoTop.creatures[0].images.length, 2);

// --- wouldCreateCycle
const chainEvo = [{ source_species: "A", target_species: "B" }, { source_species: "B", target_species: "C" }];
eq("cycle: shortcut edge is fine", R.wouldCreateCycle(chainEvo, "A", "C"), false);
eq("cycle: closing edge blocked", R.wouldCreateCycle(chainEvo, "C", "A"), true);
eq("cycle: transitive closing edge blocked", R.wouldCreateCycle(chainEvo, "B", "A"), true);
eq("cycle: self-loop blocked", R.wouldCreateCycle([], "X", "X"), true);
eq("cycle: disjoint edge fine", R.wouldCreateCycle(chainEvo, "C", "D"), false);
eq("cycle: reverse of existing edge blocked", R.wouldCreateCycle(chainEvo, "B", "A"), true);

// --- Danger rank bands ---
eq("band: bare rank = Mid", R.dangerBandKey("C"), "C-Mid");
eq("band: explicit low", R.dangerBandKey("C-Low"), "C-Low");
eq("band: lowercase tolerated", R.dangerBandKey("s-high"), "S-High");
eq("band: space separator", R.dangerBandKey("A Mid"), "A-Mid");
eq("band: unknown falls back", R.dangerBandKey("ZZZ"), "C-Mid");
eq("band: normalize object", JSON.stringify(R.normalizeDangerRank("b-low")), JSON.stringify({ rank: "B", band: "Low" }));
{
  const roster = [];
  ["D-Low","D-Low","D-Low","D-Low","D-Mid","D-Mid","D-Mid","D-Mid","D-High","D-High","D-High","D-High","C-Mid","C-Mid"].forEach((r, i) => roster.push({ species: "m" + i, danger_rank: r }));
  const powerOf = c => ({ "D-Low": 100, "D-Mid": 200, "D-High": 300, "C-Mid": 500 }[R.dangerBandKey(c.danger_rank)]);
  const bands = R.powerBandsByDanger(roster, powerOf);
  eq("bands: all 24 keys present", Object.keys(bands).length, 24);
  eq("bands: F defaults exist without F data", JSON.stringify([bands["F-Low"].lo, bands["F-Low"].hi, bands["F-Low"].derivedFrom]), JSON.stringify([40, 70, "default"]));
  eq("bands: D-Low range keeps min width", JSON.stringify([bands["D-Low"].lo, bands["D-Low"].hi]), JSON.stringify([88, 112]));
  {
    // identical-power members must not collapse to a zero-width band (min ±12%)
    const flat = [1, 2, 3, 4].map(i => ({ species: "f" + i, danger_rank: "B-Mid" }));
    const fb = R.powerBandsByDanger(flat, () => 250);
    eq("bands: identical power keeps min width", fb["B-Mid"].lo === 220 && fb["B-Mid"].hi === 280, true);
  }
  eq("bands: empty SS band is null", bands["SS-High"], null);
  eq("bands: SSS default exists without SSS data", JSON.stringify([bands["SSS-Low"].lo, bands["SSS-Low"].hi, bands["SSS-Low"].derivedFrom]), JSON.stringify([650, 900, "default"]));
  eq("rank: SSS parses before SS", R.normalizeDangerRank("SSS-High").rank, "SSS");
  eq("rank: SSS band key", R.dangerBandKey("SSS"), "SSS-Mid");
  eq("band check: in-band creature not flagged", R.dangerBandCheck(roster, powerOf).length, 0);
  roster.push({ species: "overpower", danger_rank: "D-Low" });
  roster.push({ species: "underpower", danger_rank: "D-Low" });
  const power2 = c => c.species === "overpower" ? 400 : c.species === "underpower" ? 10 : powerOf(c);
  const flagged2 = R.dangerBandCheck(roster, power2);
  eq("band check: outliers flagged", flagged2.length, 2);
  eq("band check: direction over", flagged2.find(f => f.species === "overpower").direction, "over");
  eq("band check: under direction", flagged2.find(f => f.species === "underpower").direction, "under");
  const small = [{ species: "x", danger_rank: "B" }, { species: "y", danger_rank: "B-Low" }];
  const sb = R.powerBandsByDanger(small, () => 40);
  eq("bands: small-n fallback exists", !!(sb["B-Low"] && sb["B-Low"].derivedFrom === "sparse-fallback"), true);
  eq("bands: small-n window is wide", sb["B-Low"].lo === 20 && sb["B-Low"].hi === 60, true);
}

console.log(`\n=== RULES UNIT TESTS ===`);
console.log(`passed: ${pass}`);
if (fails.length) { console.log(`FAILURES (${fails.length}):`); fails.forEach(f => console.log("  ✗ " + f)); process.exit(1); }
console.log("ALL RULES TESTS PASSED");
