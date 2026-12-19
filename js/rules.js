// ASCEND rules — pure, DOM-free logic shared by the app, the build, and the unit tests.
// Everything here must stay free of `document`, `window` (except the export below), `state`,
// and `loader`. See AGENTS.md §5 and test/rules.test.js before changing any behavior here.
(function (root) {
  "use strict";

  function djb2(s) { let h = 5381; for (let i = 0; i < String(s).length; i++) h = ((h << 5) + h + String(s).charCodeAt(i)) >>> 0; return h; }

  // Deterministic placeholder sigil: every imageless species gets a stable, unique-feeling
  // emblem derived from its name — same species, same sigil, everywhere it renders.
  function sigilShape(name) {
    const h = djb2(String(name || "??"));
    const shapes = [
      // horned skull-ring
      `<circle cx="32" cy="30" r="15"/><path d="M20 18l-6-8M44 18l6-8M22 44l-4 10M42 44l4 10"/><circle cx="26" cy="28" r="2.4" fill="currentColor"/><circle cx="38" cy="28" r="2.4" fill="currentColor"/>`,
      // winged blade
      `<path d="M32 10l6 22-6 22-6-22z"/><path d="M26 32C18 30 12 24 10 16c8 2 12 6 16 8M38 32c8-2 14-8 16-16-8 2-12 6-16 8"/>`,
      // triple orbit
      `<circle cx="32" cy="32" r="6" fill="currentColor"/><ellipse cx="32" cy="32" rx="22" ry="9"/><ellipse cx="32" cy="32" rx="22" ry="9" transform="rotate(60 32 32)"/><ellipse cx="32" cy="32" rx="22" ry="9" transform="rotate(120 32 32)"/>`,
      // crystal cluster
      `<path d="M32 8l10 14-10 34-10-34z"/><path d="M18 26l-8 10 10 16M46 26l8 10-10 16"/>`,
      // maw
      `<path d="M12 20c8-8 32-8 40 0-4 16-12 26-20 26S16 36 12 20z"/><path d="M20 26l4 6 4-6M36 26l4 6 4-6M28 40l4 4 4-4"/>`,
      // rune shard
      `<path d="M24 10h16l8 16-16 36-16-36z"/><path d="M24 24h16M22 34h20M26 44h12"/>`,
    ];
    const rings = h % 3;
    return { shape: shapes[h % shapes.length], ring: rings === 1 ? '<circle cx="32" cy="32" r="28" opacity="0.4"/>' : rings === 2 ? '<path d="M32 3l7 7-7 7-7-7z" opacity="0.4"/>' : "" };
  }
  function placeholderSigil(name) {
    const { shape, ring } = sigilShape(name);
    return `<svg viewBox="0 0 64 64" class="w-full h-full" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${shape}${ring}</svg>`;
  }

  // Deterministic placeholder portrait as an SVG data-URI: same species → same portrait,
  // different species → different hue/pattern/emblem. Used when a creature has no images.
  function placeholderPortraitDataUri(name, tier) {
    const h = djb2(String(name || "??"));
    const salt = (h >> 7) + (Number(tier) || 1) * 37;
    const hue = (h + salt) % 360, hue2 = (hue + 40 + ((h >> 4) % 80)) % 360;
    const patterns = [
      `<circle cx="14" cy="12" r="2" fill="rgba(255,255,255,0.25)"/><circle cx="50" cy="16" r="1.6" fill="rgba(255,255,255,0.2)"/><circle cx="12" cy="50" r="1.8" fill="rgba(255,255,255,0.2)"/><circle cx="54" cy="52" r="2.2" fill="rgba(255,255,255,0.25)"/>`,
      `<path d="M0 52h64M0 56h64" stroke="rgba(255,255,255,0.12)" stroke-width="2"/>`,
      `<path d="M0 0l64 64M64 0L0 64" stroke="rgba(255,255,255,0.08)" stroke-width="1.5"/>`,
    ];
    const stars = Array.from({ length: Math.min(3, Math.max(0, Math.ceil((Number(tier) || 1) / 2.4))) }, (_, i) => `<text x="${8 + i * 12}" y="58" font-size="9" fill="rgba(255,255,255,0.65)">★</text>`).join("");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">`
      + `<defs><radialGradient id="g" cx="30%" cy="25%" r="90%"><stop offset="0%" stop-color="hsl(${hue},55%,26%)"/><stop offset="100%" stop-color="hsl(${hue2},60%,13%)"/></radialGradient></defs>`
      + `<rect width="64" height="64" fill="url(#g)"/>`
      + `<g transform="translate(16,12) scale(0.5)" fill="none" stroke="hsl(${hue},80%,72%)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" opacity="0.9">${sigilShape(name).shape}</g>`
      + patterns[h % patterns.length] + stars + `</svg>`;
    return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
  }
  function evalSplit(c) { return djb2(c.species) % 10 === 0; }

  function condMet(expr, value) {
    if (expr === null || expr === undefined) return null;
    if (typeof expr === "number") return value >= expr;
    const s = String(expr).trim();
    const range = s.match(/^(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)$/);
    if (range) return value >= Number(range[1]) && value <= Number(range[2]);
    const cmp = s.match(/^(>=|<=|>|<)\s*(\d+(?:\.\d+)?)$/);
    if (cmp) { const t = Number(cmp[2]); switch (cmp[1]) { case ">=": return value >= t; case "<=": return value <= t; case ">": return value > t; case "<": return value < t; } }
    return String(value) === s;
  }

  // Evaluate one evolution path against a live specimen. `lookups` = { findSkill(nameOrId), creatureExists(species) }.
  function evaluatePath(path, sp, lookups) {
    const findSkill = lookups.findSkill, creatureExists = lookups.creatureExists;
    const hasMember = (coll, key) => coll instanceof Set ? coll.has(key) : Array.isArray(coll) ? coll.includes(key) : !!(coll && typeof coll === "object" && (key in coll || coll[key] === true));
    const req = path.requirements || {}, conds = [];
    if (req.level != null) conds.push({ label: `Level >= ${req.level}`, met: sp.level >= Number(req.level) });
    Object.entries(req.combat_stats || {}).forEach(([k, v]) => conds.push({ label: `${k} ${v}`, met: condMet(v, sp.combat[k] || 0) }));
    Object.entries(req.defense_stats || {}).forEach(([k, v]) => conds.push({ label: `${k} ${v}`, met: condMet(v, sp.defense[k] || 0) }));
    Object.entries(req.care_stats || {}).forEach(([k, v]) => conds.push({ label: `${k} ${v}`, met: condMet(v, sp.care[k] ?? 0) }));
    if (req.battles && (req.battles.battles_won != null || req.battles.win_rate != null)) {
      const wr = sp.battles.total > 0 ? sp.battles.won / sp.battles.total : 0;
      let met = true;
      if (req.battles.battles_won != null) met = met && sp.battles.won >= req.battles.battles_won;
      if (req.battles.battles_total != null) met = met && sp.battles.total >= req.battles.battles_total;
      if (req.battles.win_rate != null) met = met && wr >= req.battles.win_rate - 0.0001;
      conds.push({ label: `Battles ${req.battles.battles_won ?? 0}W/${req.battles.battles_total ?? 0}T (WR >= ${Math.round((req.battles.win_rate ?? 0) * 100)}%)`, met });
    }
    if (req.age_days != null) conds.push({ label: `Age >= ${req.age_days}d`, met: sp.age_days >= Number(req.age_days) });
    if (req.time_of_day && req.time_of_day !== "any") conds.push({ label: `Time: ${req.time_of_day}`, met: sp.time_of_day === req.time_of_day });
    if (req.environment && req.environment !== "any") conds.push({ label: `Env: ${req.environment}`, met: sp.environment === req.environment });
    if (req.item_trigger) conds.push({ label: `Item: ${req.item_trigger.item || req.item_trigger}`, met: !!sp.item && sp.item === (req.item_trigger.item || req.item_trigger) });
    if (req.co_evo) conds.push({ label: `Co-evolution: train with ${req.co_evo.with} (${req.co_evo.shared_battles} shared battles)`, met: creatureExists(req.co_evo.with) });
    (req.skills || []).forEach(s => {
      const m = findSkill(s);
      const id = m ? m.skill_id : String(s).toLowerCase();
      conds.push({ label: `Skill: ${m ? m.name : s}`, met: hasMember(sp.skillIds, id) || hasMember(sp.skillNames, String(m ? m.name : s).toLowerCase()) });
    });
    (req.special_conditions || []).forEach(sc => conds.push({ label: `Feat: ${sc}`, met: hasMember(sp.conditions, sc) }));
    const metCount = conds.filter(c => c.met).length;
    return { conds, metCount, qualified: metCount >= (path.required_quota || conds.length) };
  }

  // Graph integrity: cycles in the evolution DAG.
  function findEvolutionCycles(evolutions) {
    const adj = new Map();
    evolutions.forEach(p => { if (!adj.has(p.source_species)) adj.set(p.source_species, []); adj.get(p.source_species).push(p.target_species); });
    const color = new Map(), stack = [], cycles = [];
    function dfs(n) {
      color.set(n, 1); stack.push(n);
      (adj.get(n) || []).forEach(m => {
        const c = color.get(m) || 0;
        if (c === 1) { const i = stack.indexOf(m); if (i >= 0 && cycles.length < 20) cycles.push(stack.slice(i).concat(m)); }
        else if (c === 0) dfs(m);
      });
      stack.pop(); color.set(n, 2);
    }
    [...adj.keys()].forEach(n => { if (!color.get(n)) dfs(n); });
    return cycles;
  }

  // Would adding an edge src→tgt create a cycle? True iff tgt can already reach src (or src===tgt).
  function wouldCreateCycle(evolutions, src, tgt) {
    if (src === tgt) return true;
    const adj = new Map();
    evolutions.forEach(p => { if (!adj.has(p.source_species)) adj.set(p.source_species, []); adj.get(p.source_species).push(p.target_species); });
    const seen = new Set(), queue = [tgt];
    while (queue.length) {
      const n = queue.shift();
      if (n === src) return true;
      if (seen.has(n)) continue;
      seen.add(n);
      (adj.get(n) || []).forEach(m => { if (!seen.has(m)) queue.push(m); });
    }
    return false;
  }

  // Species that can never be reached by evolving: not Tier 1 and no path chain back to one.
  function findUnreachableSpecies(creatures, evolutions) {
    const out = new Map(), tier1 = new Set();
    creatures.forEach(c => { out.set(c.species, []); if ((Number(c.tier) || 1) <= 1) tier1.add(c.species); });
    evolutions.forEach(p => { if (out.has(p.source_species)) out.get(p.source_species).push(p.target_species); });
    const reach = new Set(tier1), queue = [...tier1];
    while (queue.length) {
      (out.get(queue.shift()) || []).forEach(t => { if (out.has(t) && !reach.has(t)) { reach.add(t); queue.push(t); } });
    }
    return creatures.map(c => c.species).filter(sp => !reach.has(sp)).sort();
  }

  // Infer a loose JSON Schema from sample objects (used when no committed schema exists).
  function inferSchema(samples) {
    const t = v => Array.isArray(v) ? "array" : v === null ? "null" : typeof v === "number" ? "number" : typeof v === "boolean" ? "boolean" : typeof v === "object" ? "object" : "string";
    function build(arr) {
      const props = {};
      arr.filter(s => s && typeof s === "object" && !Array.isArray(s)).forEach(s => Object.entries(s).forEach(([k, v]) => {
        props[k] = props[k] || { types: new Set(), children: [] };
        props[k].types.add(t(v));
        if (v && typeof v === "object") props[k].children.push(v);
      }));
      const out = { type: "object", properties: {} };
      Object.entries(props).forEach(([k, p]) => {
        const types = [...p.types];
        const def = types.length === 1 ? { type: types[0] } : { type: types };
        if (def.type === "object" || (Array.isArray(def.type) && def.type.includes("object"))) {
          const sub = build(p.children);
          if (Object.keys(sub.properties).length) def.properties = sub.properties;
        }
        out.properties[k] = def;
      });
      return out;
    }
    return build(samples || []);
  }

  // Minimal JSON Schema (draft-07 subset) validator: type, required, properties, items,
  // enum, minimum/maximum, minLength. Returns a list of "path: message" strings.
  function validateAgainstSchema(value, schema, path = "$") {
    const errs = [];
    if (!schema || typeof schema !== "object") return errs;
    const actual = Array.isArray(value) ? "array" : value === null ? "null" : typeof value;
    const want = schema.type;
    if (want) {
      const ok = Array.isArray(want) ? want.some(w => typeMatches(value, w, actual)) : typeMatches(value, want, actual);
      if (!ok) { errs.push(`${path}: expected type ${Array.isArray(want) ? want.join("|") : want}, got ${actual}`); return errs; }
    }
    if (schema.enum && !schema.enum.includes(value)) errs.push(`${path}: must be one of ${schema.enum.join(", ")} (got ${JSON.stringify(value)})`);
    if (actual === "number") {
      if (schema.minimum != null && value < schema.minimum) errs.push(`${path}: ${value} is below minimum ${schema.minimum}`);
      if (schema.maximum != null && value > schema.maximum) errs.push(`${path}: ${value} is above maximum ${schema.maximum}`);
    }
    if (actual === "string" && schema.minLength && value.length < schema.minLength) errs.push(`${path}: shorter than minLength ${schema.minLength}`);
    if (actual === "string" && schema.pattern) {
      try {
        if (!(new RegExp(schema.pattern)).test(value)) errs.push(`${path}: does not match pattern ${schema.pattern}`);
      } catch (e) {
        errs.push(`${path}: schema has an invalid pattern ${schema.pattern}`);
      }
    }
    if (actual === "object") {
      if (schema.properties) {
        (schema.required || []).forEach(k => { if (!(k in value)) errs.push(`${path}: missing required property "${k}"`); });
        Object.entries(schema.properties).forEach(([k, sub]) => {
          if (k in value) errs.push(...validateAgainstSchema(value[k], sub, `${path}.${k}`));
        });
      }
      if (schema.additionalProperties === false) {
        const allowed = new Set(Object.keys(schema.properties || {}));
        Object.keys(value).forEach(k => { if (!allowed.has(k)) errs.push(`${path}: unexpected property "${k}"`); });
      }
    }
    if (actual === "array" && schema.items) value.forEach((v, i) => errs.push(...validateAgainstSchema(v, schema.items, `${path}[${i}]`)));
    return errs;
  }
  function typeMatches(value, want, actual) {
    if (want === actual) return true;
    if (want === "number" && actual === "number") return true;
    if (want === "integer" && actual === "number" && Number.isInteger(value)) return true;
    return false;
  }

  // Deterministic PRNG (mulberry32) so a seed reproduces the same Monte Carlo season.
  function seededRandom(seed) {
    let t = (Number(seed) || 0) >>> 0;
    return function () {
      t = (t + 0x6D2B79F5) >>> 0;
      let x = Math.imul(t ^ (t >>> 15), t | 1);
      x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Stat range rules shared by the live lint and the build: 1-255 base stats, 0-255 defense, tier >= 1.
  function statRangeIssues(creatures) {
    const out = [];
    (creatures || []).forEach(c => {
      Object.entries(c.base_stats || {}).forEach(([k, v]) => {
        const n = Number(v);
        if (!Number.isFinite(n)) out.push(`${c.species}: base stat ${k} is not a number (${JSON.stringify(v)})`);
        else if ((["MaxBlood", "MaxSoul", "MaxAura"].includes(k) ? n < 0 : n < 1) || n > 255) out.push(`${c.species}: base stat ${k}=${n} outside the ${["MaxBlood", "MaxSoul", "MaxAura"].includes(k) ? "0-255" : "1-255"} range`);
      });
      Object.entries(c.defense_stats || {}).forEach(([k, v]) => {
        const n = Number(v);
        if (!Number.isFinite(n)) out.push(`${c.species}: defense stat ${k} is not a number (${JSON.stringify(v)})`);
        else if (n < 0 || n > 255) out.push(`${c.species}: defense stat ${k}=${n} outside the 0-255 range`);
      });
      const t = Number(c.tier);
      if (!Number.isFinite(t) || t < 1) out.push(`${c.species}: tier ${c.tier} is below the minimum of 1`);
    });
    return out;
  }

  // Balance report: per-tier stat distribution + in/out degrees per species.
  function balanceReport(creatures, evolutions, powerOf) {
    const tiers = {}, indeg = {}, outdeg = {};
    creatures.forEach(c => {
      const t = Number(c.tier) || 1;
      const e = tiers[t] || (tiers[t] = { tier: t, count: 0, powers: [] });
      e.count++; e.powers.push(powerOf(c));
      indeg[c.species] = 0; outdeg[c.species] = 0;
    });
    evolutions.forEach(p => {
      if (indeg[p.target_species] != null) indeg[p.target_species]++;
      if (outdeg[p.source_species] != null) outdeg[p.source_species]++;
    });
    const tierRows = Object.values(tiers).sort((a, b) => a.tier - b.tier).map(e => ({
      tier: e.tier, count: e.count,
      avg: Math.round(e.powers.reduce((a, b) => a + b, 0) / e.powers.length),
      min: Math.min(...e.powers), max: Math.max(...e.powers)
    }));
    const inDegrees = creatures.map(c => ({ species: c.species, indeg: indeg[c.species], outdeg: outdeg[c.species], tier: Number(c.tier) || 1, rarity: c.rarity || "Common" }));
    const RARITY_ORDER = ["Common", "Rare", "Mythic", "Fallen"];
    const byTierRarity = {};
    creatures.forEach(c => {
      const t = Math.round(Number(c.tier) || 1);
      const e = byTierRarity[t] || (byTierRarity[t] = { tier: t, Common: 0, Rare: 0, Mythic: 0, Fallen: 0 });
      e[c.rarity] = (e[c.rarity] || 0) + 1;
    });
    const rarityRows = Object.values(byTierRarity).sort((a, b) => a.tier - b.tier).map(r => ({
      tier: r.tier, Common: r.Common, Rare: r.Rare, Mythic: r.Mythic, Fallen: r.Fallen,
      noOnRamp: !r.Common && !r.Rare,
      noCeiling: !r.Mythic && !r.Fallen
    }));
    const total = creatures.length || 1;
    const pyramid = { Common: 0, Rare: 0, Mythic: 0, Fallen: 0 };
    creatures.forEach(c => { const r = RARITY_ORDER.includes(c.rarity) ? c.rarity : "Common"; pyramid[r] = (pyramid[r] || 0) + 1; });
    const inverted = pyramid.Common <= pyramid.Rare || pyramid.Rare < pyramid.Mythic;
    return {
      tiers: tierRows,
      inDegrees,
      mostTargeted: inDegrees.filter(x => x.indeg > 0).sort((a, b) => b.indeg - a.indeg).slice(0, 10),
      noIncoming: inDegrees.filter(x => x.indeg === 0 && x.tier > 1).map(x => x.species),
      leaves: inDegrees.filter(x => x.outdeg === 0).map(x => x.species),
      rarityRows,
      pyramid: RARITY_ORDER.map(r => ({ rarity: r, count: pyramid[r] || 0, pct: Math.round(100 * (pyramid[r] || 0) / total) })),
      pyramidInverted: inverted
    };
  }

  // Copy of a save payload safe for localStorage: no base64 images, no history ring
  // (both live in IndexedDB, which has no ~5MB quota).
  function stripForLocal(payload) {
    const out = {};
    Object.keys(payload || {}).forEach(k => { if (k !== "historyRing") out[k] = payload[k]; });
    const stripCreatureImages = creatures => (creatures || []).map(c => {
      if (!c.images || !c.images.length) return c;
      if (!c.images.some(src => typeof src === "string" && src.startsWith("data:"))) return c;
      return Object.assign({}, c, { images: c.images.filter(src => !(typeof src === "string" && src.startsWith("data:"))) });
    });
    out.creatures = stripCreatureImages(payload.creatures);
    if (payload.undoTop && Array.isArray(payload.undoTop.creatures)) {
      out.undoTop = Object.assign({}, payload.undoTop, { creatures: stripCreatureImages(payload.undoTop.creatures) });
    }
    return out;
  }
  function payloadHasBase64(payload) {
    const hasEmbeddedImages = creatures => (creatures || []).some(c => (c.images || []).some(src => typeof src === "string" && src.startsWith("data:")));
    return hasEmbeddedImages(payload.creatures) || hasEmbeddedImages(payload.undoTop?.creatures);
  }

  // --- Danger rank + sub-band system (H: similar rank = similar power) ---
  // Each of the eight danger ranks (F…SSS) splits into Low / Mid / High, giving a
  // 24-step power ladder. Tier stays evolution progress; the rank+band carries power.
  const DANGER_RANKS = ["F", "D", "C", "B", "A", "S", "SS", "SSS"];
  const DANGER_BANDS = ["Low", "Mid", "High"];
  // "C" → { rank: "C", band: "Mid" }; "C-High" → { rank: "C", band: "High" }
  function normalizeDangerRank(rank) {
    const s = String(rank || "").trim();
    const m = s.match(/^(SSS|SS|F|D|C|B|A|S)(?:[-_ ]?(Low|Mid|High))?$/i);
    if (!m) return { rank: "C", band: "Mid" };
    return { rank: m[1].toUpperCase(), band: m[2] ? m[2][0].toUpperCase() + m[2].slice(1).toLowerCase() : "Mid" };
  }
  function dangerBandKey(rank) {
    const n = normalizeDangerRank(rank);
    return `${n.rank}-${n.band}`;
  }
  function dangerLabel(rank) { return dangerBandKey(rank); }

  // Expected power range per rank+band, derived from the live dataset:
  // n >= 3 → IQR whiskers (p25 − 1.5·IQR … p75 + 1.5·IQR);
  // n < 3 → generous ±50% window around the band's own median (too little data
  // to judge — we would rather under-flag than nag).
  function powerBandsByDanger(creatures, powerOf) {
    const groups = new Map();
    (creatures || []).forEach(c => {
      const key = dangerBandKey(c && c.danger_rank);
      const p = Number(powerOf(c));
      if (!Number.isFinite(p)) return;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(p);
    });
    const q = (arr, f) => {
      const s = [...arr].sort((a, b) => a - b);
      const i = (s.length - 1) * f, lo = Math.floor(i), hi = Math.ceil(i);
      return s.length ? s[lo] + (s[hi] - s[lo]) * (i - lo) : 0;
    };
    const medianOf = arr => q(arr, 0.5);
    const bands = {};
    DANGER_RANKS.forEach(r => DANGER_BANDS.forEach(b => { bands[`${r}-${b}`] = null; }));
    groups.forEach((vals, key) => {
      const n = vals.length, med = medianOf(vals);
      let lo, hi;
      if (n >= 3) {
        const p25 = q(vals, 0.25), p75 = q(vals, 0.75), iqr = p75 - p25;
        lo = Math.max(0, p25 - 1.5 * iqr); hi = p75 + 1.5 * iqr;
      } else {
        lo = Math.max(0, med * 0.5); hi = med * 1.5;
      }
      // A band whose members have near-identical power would otherwise collapse to a
      // zero-width range and flag every sibling — always keep ±12% around the median.
      const floor = med * 0.88, ceil = med * 1.12;
      lo = Math.min(lo, floor); hi = Math.max(hi, ceil);
      bands[key] = { count: n, median: Math.round(med), lo: Math.round(lo), hi: Math.round(hi), derivedFrom: n >= 3 ? "band" : "sparse-fallback" };
    });
    // F and SSS have no roster history yet: ship fixed boundary windows so both ends
    // of the ladder are checkable from day one. Real roster data always overrides them.
    const DEFAULT_BANDS = {
      "F-Low": [40, 70], "F-Mid": [55, 90], "F-High": [75, 115],
      "SSS-Low": [650, 900], "SSS-Mid": [800, 1100], "SSS-High": [1000, 1400]
    };
    ["F", "SSS"].forEach(rank => DANGER_BANDS.forEach(b => {
      const key = `${rank}-${b}`;
      if (!bands[key]) { const [lo, hi] = DEFAULT_BANDS[key]; bands[key] = { count: 0, median: Math.round((lo + hi) / 2), lo, hi, derivedFrom: "default" }; }
    }));
    return bands;
  }
  function dangerBandCheck(creatures, powerOf) {
    const bands = powerBandsByDanger(creatures, powerOf);
    const out = [];
    (creatures || []).forEach(c => {
      const b = bands[dangerBandKey(c && c.danger_rank)];
      if (!b) return;
      const p = Number(powerOf(c));
      if (!Number.isFinite(p)) return;
      if (p > b.hi) out.push({ species: c.species, danger_rank: dangerBandKey(c.danger_rank), power: Math.round(p), expected: [b.lo, b.hi], direction: "over" });
      else if (p < b.lo) out.push({ species: c.species, danger_rank: dangerBandKey(c.danger_rank), power: Math.round(p), expected: [b.lo, b.hi], direction: "under" });
    });
    return out;
  }

  const ASCEND_RULES = {
    djb2, evalSplit, condMet, evaluatePath,
    findEvolutionCycles, wouldCreateCycle, findUnreachableSpecies,
    inferSchema, validateAgainstSchema,
    balanceReport, statRangeIssues, seededRandom, stripForLocal, payloadHasBase64,
    placeholderSigil, placeholderPortraitDataUri,
    DANGER_RANKS, DANGER_BANDS, normalizeDangerRank, dangerBandKey, dangerLabel,
    powerBandsByDanger, dangerBandCheck
  };
  if (typeof module !== "undefined" && module.exports) module.exports = ASCEND_RULES;
  root.ASCEND_RULES = ASCEND_RULES;
})(typeof window !== "undefined" ? window : globalThis);
