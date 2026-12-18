# Changelog

All notable changes to the ASCEND Bestiary Studio.
Format based on [Keep a Changelog](https://keepachangelog.com/); dates are round-based (see README for feature lists).

## [Unreleased]

### Fixed
- Restore missing arena archetype definitions used by Compare modal defense benchmark cards; add regression coverage.

### Added
- **Appearance + AI curation** — add required `appearance` text to all 68 creature records and the creature schema; expose it in search, cards, Tinder, exports, and the field guide. Creature editor gains provider-backed appearance drafting and a copy-ready image prompt. Creature danger-rank estimates use the roster power ladder and nearest peer examples, show rationale/confidence, and require explicit user application.
- **Skill/equipment AI power estimates** — the skill and equipment editors can ask the selected Tinder provider to estimate the full record and danger rank from the three nearest catalogue peers. Suggested fields are filled into the editor for review, never saved automatically. Tinder skill/equipment companion cards expose the same estimate workflow with a separate Apply-to-draft action before the normal Approve action; equipment elemental damage and status buildup, plus skill status buildup, are now editable JSON fields.
- **Provider-aware model recommendations** — Tinder ranks only models returned by the connected Ollama or OpenAI-compatible provider using transparent family-name heuristics (not a benchmark). Local Ollama advice includes optional `ollama pull` examples with a reminder to check current tags and available RAM.
- **Prime Examples** — add an unlimited, manually curated `prime_example` flag from the inspector with undo/autosave; display badges across the map, Codex, pinned strip, species pickers, Tinder previews, card SVG/PNG, field guide, read-only snapshot, and roster CSV. Backups retain the boolean field, new drafts/clones/variants default false, and Tinder prefers a random Prime Example for its shape reference.
- **Skill Dependency Map** — a dedicated interactive graph for skill prerequisites and milestone evolutions, with labeled AND convergence nodes for multi-prerequisite skills, ghost nodes for missing references, tag/activation/danger-rank chips, selected-chain highlighting, draggable/relaxable nodes, its own saved camera and positions, and standalone SVG export.
- **SSS danger rank** — extends the creature power ladder to F < D < C < B < A < S < SS < SSS, each with Low/Mid/High bands (24 steps). SSS has fixed starter power windows until enough real SSS creatures exist; observed SSS data takes precedence.
- **Skill and equipment danger ranks** — skills and equipment now require `danger_rank` (`F-Low` through `SSS-High`). Legacy and newly created catalogue entries default to `F-Low` until reviewed. Their lists and detail panes show rank badges; editors can set the rank; the header rank filter scopes creature, skill, and equipment views. Tinder and prompt-pack templates now require ranks on newly generated companion records.
- **Danger-rank ladder** — the ladder is F < D < C < B < A < S < SS < SSS, each with Low/Mid/High
  (24 steps). Existing creatures keep their ranks; F and SSS ship fixed default power bands
  at the lower and upper boundaries until real roster data exists,
  so Data Health checks and the balance tinder cover F from day one. Schema pattern,
  editor select, encounter "Max Danger" and badges all updated.
- **Danger-rank filter** — an "All Ranks" dropdown in the header filter bar (single-select,
  F–SSS). Filtering hides out-of-rank species and their evolution lines on the map and
  applies everywhere `getFilteredCreatures()` feeds (codex, encounter pool, lists).
- **Rank + power map arrangements** — the layout picker gains **Rank ladder** (columns
  F→SS with Low/Mid/High sub-rows, power-sorted inside each row) and **Power axis**
  (continuous weak→strong placement with collision lanes). Positions persist through the
  normal save, like every other layout.
- **Odd-one-out tinder review** — a third tinder mode checkbox (mutually exclusive with
  balance mode): the model sees 10 random cards plus the derived power ladder, names the
  one that doesn't fit the system, explains why, and returns a fixed record. The verdict
  renders as its own card with an **Apply fix** button that opens the usual side-by-side
  merge; every verdict (applied or dismissed) is logged and exported with the session.
- **Companion-first tinder ordering** — new skills now arrive before new equipment, and the
  creature card comes last, so you settle abilities before judging the monster built around
  them. Rejecting an ability drops the queued creature draft and regenerates it with a
  "REJECTED ABILITIES — do not include" section in the prompt; approving a companion
  re-syncs the queued creature card (banner + `species_skills` picks up the approved skill).

- **Web AI providers for the Monster Tinder** — the tinder's new **AI provider** select
  switches between local Ollama and any **OpenAI-compatible** web endpoint
  (`/chat/completions`): OpenAI, OpenRouter, Mistral, Groq, DeepSeek, Together, or a local
  LM Studio/vLLM server. Same deck, templates, balance mode, merge-on-approve and ✦ field
  buttons — `ollamaChat()`/`ollamaChatText()` dispatch on the provider so every call site
  works with both. Connect pulls the model list from `GET /models` (with provider presets
  suggested for the base URL), drafts stream over SSE, and errors decode honestly (401 bad
  key, 404 wrong base URL, 429 rate limit). The API key lives in localStorage only, is
  stripped from full-backup exports and preserved across backup imports; the provider note
  in the modal spells out where requests go.
- **Danger-rank power bands + Balance tinder** — every danger rank (D…SS) now has
  **Low / Mid / High** sub-bands: a 21-step power ladder (F–SS) where similar rank means similar
  power, letting Tier act as pure evolution progress. Bare ranks ("C") are treated as
  "-Mid" everywhere (editor select offers all 21 options; badges show the resolved band).
  Expected power ranges derive from the live dataset (IQR whiskers per band; generous
  windows for sparse bands) via `ASCEND_RULES.powerBandsByDanger` / `dangerBandCheck` —
  Data Health now warns when a creature sits outside its band. The **Monster Tinder** gains
  a **balance mode** checkbox: instead of drafting new species, Ollama rebalances the
  selected card (or a random species with the second checkbox) to the middle of its band,
  keeping species/tier/rank fixed and returning the full record through the existing
  side-by-side merge. Creatures schema: `danger_rank` now pattern-validated.
- **Danger-band follow-ups** — power bands keep a minimum ±12% width (a band of
  near-identical creatures no longer collapses to zero and flags everything); Data Health
  gains a one-click **Queue balance drafts** button that feeds every out-of-band creature
  into the balance tinder (resolving one auto-advances to the next); exiting Demo Mode now
  asks for confirmation; **Save Slots** move to IndexedDB and now store portraits (legacy
  localStorage slots migrate in on open); a service-worker update (new deploy) shows a
  "Studio updated — reload" toast; the language select marks Japanese honestly as
  `JP·chrome` (modals stay English).

- **Final backlog round** — **Demo Mode** (Studio ▸ Demo Mode): browse and edit the factory
  dataset with autosave suspended and the saved workspace stashed untouched in memory
  until you exit or reload; **stable creature ids** (H94 groundwork): every species gets a
  unique slug `id` on load/import/approve, and `getCreature()` now accepts id or name —
  groundwork for a future full id-based reference migration; **UI i18n framework**
  (`js/i18n.js`): en/jp tables + `t()` for the chrome (view tabs, header menus, mode
  labels, saved indicator), wired to the existing language select; **event delegation**
  for the codex/skills/equipment index lists (one listener per list instead of re-binding
  every card on each render).
- **CI/CD polish** — the UX crawl is now its own CI job that is skipped automatically when a
  push or PR touches only docs (prose cannot break it), so doc edits finish in seconds
  instead of running the full 122-check crawl; README gains CI / Data-integrity / Pages-deploy
  badges plus a workflow-status table.
- **Backlog round 2** — JSON Schemas now also cover `regions.json` and
  `training_definitions.json` (build + editors validate all six data files); the import
  preview's changed-record counts gain a **View changed fields** drill-down showing a
  per-field side-by-side table (current vs incoming) for each changed record; a
  network-first service worker (`sw.js`) caches the shell so the Pages site keeps working
  offline (registered only on https/localhost, old caches drop on deploy).
- **Deferred backlog round** — drag a `.json` file (or many) onto the window to import it
  (full-backup files dropped this way restore and reload); **Save Slots**: five named
  manual snapshots of the whole workspace under Studio ▸ Save Slots (save/restore/download/
  delete, stored in localStorage, restore is undoable); a contrast floor lifts the two
  dimmest text greys (slate-500/600) and placeholders to WCAG-AA-readable tones; fixed a
  latent crash where restoring a backup from the Export Center referenced an undefined
  `SAVE_KEY`.
- **Robustness + Ollama docs** — a crash in any view's render now shows an inline error
  panel instead of a blank screen (data stays safe; undo still works); editing the same
  dataset in two browser tabs warns you before one save clobbers the other; the Data
  Health modal shows a live localStorage/IDB storage-usage readout; `docs/ollama.md` is a
  full user guide for the Ollama connect (install on mac/win/linux, the CORS
  `OLLAMA_ORIGINS` fix, tinder + field buttons, and model picks for a 16GB Mac).
- **Tooling upgrades** — Data Health's auto-fix now also strips unknown skill_id and
  region_id references; `npm run lint` syntax-checks every JS file (CI uses it); build-data
  writes its full violation list to /tmp/build-data-errors.json when it exceeds the 25-line
  console cap; backfill gains `--dry-run`; the release tool stamps the git tag automatically.
  The CI drift check already proves build determinism (G90): rebuilt js/data must match the
  committed files byte-for-byte.
- **Duel engine: real resource economy** — attacks now spend mana (fizzling at 0.6x when
  empty, +2 regen/turn, MP shown per log line), statuses have durations (poison 3 turns,
  burn/freeze 2, curse 3) instead of lasting forever, 30-turn fights are flagged as a
  stalemate (winner by HP ratio, marked in the result), intimidation is relative (1.25x
  STR, not a hardcoded 15), and the Deep Duel modal gains a home-turf toggle with an arena
  climate picker. Log lines now carry a modifier breakdown ([pack, rival, home turf, …]).
  Balance: the allocator's duel% now measures against a synthetic tier-mean creature,
  Data Health flags per-tier power outliers, and the analytics Balance Report exports as
  Markdown. Battle tests: 6 → 10.
- **Core cleanup** — the 15 stat keys (`COMBAT_STAT_KEYS` + pools) and the power-score
  coefficients now live in one place at the top of `app.js` instead of ten inline copies
  and a mid-file definition; the power-score decomposition UI derives its numbers from the
  same constants. Danger Rank is a fixed select (D/C/B/A/S/SS) instead of free text, the
  autosave-history ring length is configurable (3–60) with a Clear button.
- **Import safety net** — the import preview now shows per-record JSON-schema violation
  counts (with the first issues), warns about unrecognized top-level keys, always runs
  dataset migration, and stores an automatic pre-import backup in IndexedDB before applying;
  Import / Export gains a "Restore pre-import backup" button. Multi-file import now dedupes
  by species / node_id / skill_id / equip_id instead of creating duplicates. New exports:
  filtered-selection JSON and a spreadsheet-friendly roster CSV.
- **Ollama client hardening** — all Ollama calls now share one client with a 120s timeout
  (a hung model can no longer block the UI), one automatic retry for transient failures,
  malformed-stream-chunk counting, a rolling last-10 error log in the tinder health line,
  a 30s model-list cache (refresh button bypasses), and a **Ping** button that reports
  latency, Ollama version and context length. Per-call temperature/model overrides; field
  buttons show a busy state and turn into "Retry" after a failure.
- **Tinder quality gates** — approvals are validated against the JSON schemas (violations
  block the approve with the reasons), near-duplicate skill names warn before merging, and
  the deck size ("in deck") is now a setting (1–10). Skill records from models that return
  `cost` as an object are normalized to the expected string form.
- **Mana pools for every species** — all 68 creatures now carry a `MaxMana` base stat (the key
  was already wired through the power score, duel engine and prompts, but no data had it).
  Values scale with tier plus the creature's arcane casters (ARC + WIS + INT): mundane beasts
  sit around 10, archcasters range up to ~176. Shows up in the Stat Allocator, radar, stat
  analytics, deep-duel mana tracking and the bulk-edit stat dropdown.
- **Map & editor UX batch** — pointer/touch events for node drag, pan, link-drag and edge menus;
  hash deep-links (`#s=<species>&v=<view>`); undo depth raised to 100 with a redo-discard
  warning; edge fanning for species with 4+ incoming paths; edge hover tooltips (requirements +
  lore, right-click hint); minimap click/drag navigation; Ctrl/Cmd-drag marquee select with
  region assignment; skill-aware map search.
- **Placeholder portraits** — species without images get a deterministic SVG data-URI portrait
  (hashed hue gradient, sigil shape, pattern, tier stars), replacing the two-letter tiles.
- **Inline ecology editing** — scalar Species Intel tiles (lifespan, maturity, territory,
  altitude band, trainer difficulty, stealth, pack size) are click-to-edit and save on blur,
  each as its own undo step.
- **Live power preview** in the Edit Entry modal — tier and defense-stat edits show the
  resulting power score delta before you save.
- **Version diffs** — the Versions modal gains a per-version Diff toggle showing per-stat
  deltas against the previous snapshot.
- **Image gallery strip** — thumbnails with set-as-main reordering and a per-image remove
  button (both undoable).
- **Secret node styling** — secret species render with a dashed violet node border and glow
  (plus the existing SECRET chip).
- **Monster Tinder upgrades** — streamed generation with a live token preview box; a Stop
  button (AbortController) in the deck line; a health row (host, model, tok/s, latency, last
  error); a model-list refresh button; a context-length check that warns when the prompt
  estimate approaches or exceeds the model's `/api/show` context; and auto-retry at temp 0.2
  with a raw-snippet error message for field fills.
- **Data integrity batch** — stat-range rules (1–255 base, 0–255 defense, tier ≥ 1, climate
  temp order) shared by the live Data Health lint and the build (`statRangeIssues`); an
  "Auto-fix safe issues" button in Data Health (backfills names/regions/growth curves, adds
  starred flags, defaults rarity/danger/tool-use/climate, swaps inverted temps — undoable);
  a full backup/restore pair in the Export Center (one JSON with everything + tinder settings,
  restore = write + reload); a schema-version migration banner on boot.
- **Region context in the assign modal** — region options show resident species counts and the
  info line updates as you change the selection.
- **Simulator & balance batch** — the Random Evolution Challenge chain now levels from the
  simulator's Level input (scaled per tier) instead of a hard-coded `tier * 8`; the deep duel
  produces a real turn-by-turn combat log with a "Download log" button; species names in
  Balance Lab tables (Monte Carlo, food chain, threat budget) are jump-to-species buttons via
  a document-level delegated handler; a per-lineage power table groups species by evolution
  root; the Monte Carlo season accepts a seed (mulberry32 via `ASCEND_RULES.seededRandom`) for
  reproducible runs.
- **Generated data split** — `js/data.js` (17k lines) is replaced by per-entity files in
  `js/data/` (`creatures.js`, `evolutions.js`, `skills.js`, `equipment.js`,
  `training_definitions.js`, `regions.js`, `schemas.js`), making diffs reviewable; CI and the
  nightly integrity job drift-check the whole `js/data/` directory.
- **Pure duel engine** — the deep-duel loop moved to `js/battle.js`
  (`ASCEND_BATTLE.createDeepDuel`) with injected stat helpers; `app.js` wires it to live state.
- **Render/perf batch** — the inspector re-render is memoized (skipped when nothing it shows
  changed); the web viewport cull threshold dropped from 200 to 80 species; stale IndexedDB
  image entries are pruned on boot.
- **Release tooling** — `npm run release -- X.Y.Z` stamps the CHANGELOG and bumps the version.
- **Battle unit tests** — `test/battle.test.js` (6 checks, seeded): winner resolution, combat
  log, deterministic reproduction, modifiers. `npm test` runs smoke + rules + battle.
- **Crawl hardening** — the UX crawl gains render-size/CSS assertions and a hand-rolled
  a11y lint (inputs labeled, buttons named, images alt'd, modal dialog role); search and
  import inputs got aria-labels (crawl now 122 checks).

- **Species Skills editor** — every bestiary card's "Species Skills (Gained Upon Evolving)"
  panel now has an ✎ Edit Skills button opening a full-catalogue checklist with type-to-search,
  a per-skill level stepper (level scales stat buffs, capped at the skill's max level), removal
  of unknown/broken skill_ids on save, one undo snapshot per save, and a trajectory-journal entry.
- **Searchable dropdowns** — every modal `<select>` with 12+ options (species pickers in Add
  Path, Move Species, Compare, Simulator, Balance Lab, Deep Duel, Interpolation Sampler, …)
  now has a type-to-search box above it that filters options as you type.
- **✦ Ollama buttons on editable fields** — the "Regenerate lore with Ollama" pattern is now a
  reusable mini-button next to editable text fields: Edit Entry (species bio, tags, habitat,
  diet, behavior, combat style), Notes, Skill editor (name, tags, effect, effort trigger),
  Equipment editor (name, notes), Edit Path (origin lore), and the Rewire confirm dialog
  (lore). Each fills the field from the local model using the other fields as context. Field
  fills use a plain-text chat path (no JSON format contract — small models handle raw text far
  better than forced JSON), with code-fence/quote stripping.
- **Evolution web: rearrange evolutions** — right-click any path arrow on the map for a menu:
  **Rewire Path** (pick a new source or target by clicking highlighted nodes; species that would
  create a cycle are dimmed and refused), **Move Species Into Path** (moves an existing species —
  e.g. Ogre — between two others, removing its old paths), **Insert NEW Species** (the existing
  insert-between flow), and **Delete Path**. Every operation opens a confirm dialog with a
  before → after summary, an editable lore box (with a "Regenerate lore with Ollama" button when
  a Tinder config exists), a tier-shift toggle (default OFF), and automatic tier-inversion fix
  (target tier bumped). Requirements carry over; `alternative_evolutions` stay in sync; each
  operation is one undo snapshot and is recorded in the trajectory journal.
- **Data Health: hand-edit lints** — new Graph warnings for tier inversions
  (source tier ≥ target tier) and orphan species (Tier > 1 with no incoming path).
- **World expansion: apex band + backfilled gaps** — the coverage audit found 8 species with no
  region, equipment without effects, and nothing above Tier 5. All species now sit in a region,
  every item has an `effect`, and a new Tier 6-7 apex band completes each Tier 5 line
  (Worldshaker Titan, Empyrean Dragon Sovereign, Voidlace Matriarch, Sepulcher Archon, and the
  secret, god-blessed Cataclysm Sovereign), each with a full path, requirements and lore. 10 new
  skills (several attached to species) and 9 new items across all slots fill the thin catalogue
  (now 68 species / 61 paths / 30 skills / 15 items). All new records carry `stat_provenance`.
- **Deterministic placeholder sigils** — imageless species no longer share one generic pentagon:
  each renders a stable seeded emblem derived from its name (`placeholderSigil` in rules.js).
- **Build: cross-file integrity + coverage snapshot** — the build now fails on unknown species /
  skill / region / catalyst references, duplicate display names, and region-less species, and
  writes `docs/coverage.json` (surfaced in the README table and a nightly integrity workflow).
- **Data Health: sharper lints** — Active skills must declare damage types; duplicate display
  names, unknown regions and region-less species are flagged.
- **Balance Lab: rarity shape** — the balance report adds the rarity pyramid (inverted-curve
  warning), per-tier rarity coverage (missing on-ramps/ceilings), rendered in the analytics and
  balance modals.
- **Tinder: batch mode, lite prompt, JSON repair, session export, neighbor preview** —
  "Batch: 10" auto-approves non-duplicates and skips duplicates; a "lite prompt" checkbox
  shrinks the prompt for small-context models; near-JSON replies get one automatic repair call;
  the session tally exports as markdown; creature cards show the 3 closest existing species by
  shared tags; the offline panel now gives macOS- and Windows-specific setup commands.
- **Species keyboard + palette navigation** — the Ctrl+K palette now lists every species, skill
  and evolution path; arrows already walk the web (up = evolved from, down = evolves into).
- **Region editor** — shift+drag a rectangle on the web to assign those species to a region
  (undoable).
- **Accessibility + mobile** — modals carry dialog ARIA attributes with focus management;
  under 760px the inspector stacks under the web and modals widen.
- **Save hardening** — save payloads stamp `schema: 3`; boot validates loaded creature records
  and warns (or falls back to seed data if the whole set is broken); the top undo snapshot is
  persisted so one undo step survives a refresh; filter dropdowns rebuild only when their
  datasets actually change.

### Fixed
- **Unchecking a skill in the Edit Species Skills editor did not remove it** — the save
  handler re-added every skill that was checked when the modal opened, so unchecking an
  already-assigned skill (e.g. Pack Ambush) was silently undone on save. The save now builds
  the skill list purely from the checkbox state (preserving levels and any extra per-entry
  properties), and a smoke regression check covers uncheck → save → removal.
- **Time-gated evolution paths were invisible on the map** — `state.timePreview` was never
  initialized, so the edge filter treated the default as "a time filter is active" and silently
  dropped every path with a time-of-day requirement (e.g. the Midnight path Half Blood Lord →
  Blood Lord) until the Any Time dropdown was touched. The state now defaults to and persists
  `timePreview: "all"`, and the dropdown syncs from saved state on load.
- **Map node labels no longer inherit another species' name** — "New Root", "New Creature",
  "Insert Between", Clone and Forge Variant built the new species by deep-cloning an existing
  creature, which copied its `names.en` display name; the map (which renders `names.en`) then
  showed e.g. "Goblin" on a Lesser Spider node. All five creation flows now set a fresh
  display name from the new species key, and `migrateDataset` repairs already-saved artifacts
  on load (a `names.en` that differs from the species key but matches another species') while
  backfilling missing/empty display names.
- **New map nodes no longer stack on existing ones** — Tinder-approved species and clones were
  placed at a random spot in a small box that could land on top of an existing node, hiding it
  (the top node showed one name while clicks selected the species underneath). New nodes now use
  `freeNodePosition()`, which rejects positions overlapping any taken node and widens the search
  area until it finds a free spot.
- **Species names are now editable** — the Edit Entry modal has a Species Name field.
  Renaming updates the map node, evolution path endpoints, pins/recents, and the current
  selection in one atomic, undoable step; duplicate names are blocked. The modal also resolves
  the live creature entry, so edits always apply to the species actually in the dataset.

### Added
- **Monster Tinder (Ollama direct connect)** — toolbar button opens a swipe-style reviewer:
  connects to a local Ollama server (`/api/tags` model picker, `/api/chat` with
  `format: "json"`), drafts one species per press from a prompt that bakes in the world rules,
  a real roster entry as the shape example, a randomized creative seed, and all existing names
  (duplicate drafts are flagged). Approve (✓ / → key) normalizes and adds the species with an
  undo snapshot and `stat_provenance.added_via: "ollama-tinder"`; Reject (✗ / ← key) tallies
  the session. Fully local — no cloud calls.
- **Tinder: prompt-pack templates, auto-attached live data, inspector-parity cards** — a
  template picker runs any of the 9 single-job AI-Prompts templates through Ollama with the
  full task-header/rules/contract sandwich; `tinderAutoAttach()` injects live project data
  (species names, example entry, skill registry, example paths, tags/conditions) superseding
  the templates' static lists. Replies are classified (creature / skill / equipment / evolution
  path / tag) and reviewed — creature previews render through the real inspector HTML
  (defense drawer expanded, read-only) — and approve merges into the right data file with
  duplicate-ID blocking. Multi-job templates were split (updater vs Fallen-variant creator;
  monster tag vs skill tag vs special condition).
- **Tinder: side-by-side merge for existing species** — a Card Updater draft that returns an
  existing species name is no longer blocked as a duplicate. Approving it opens a comparison
  view with the original and the draft side by side, one "Keep current / Use new" choice per
  field (portraits, origin, and stat provenance default to keeping the original), and Apply
  updates the species in place — undoable, with the changed-field count in the toast. Also
  fixed: Template 4 (Fallen Variant) now gets the selected creature's JSON pasted into its
  prompt like Template 3 does.
- **Tinder: "show on the map" for approved creatures** — new species land at a random
  pathless spot on the Evolution Web, which made them easy to lose. The deck line now keeps a
  "show <species> on the map" link for the last approved/merged creature; clicking it closes the
  reviewer, selects the species, and zooms the web to its node.
- **Tinder: background deck** — the reviewer now works like real Tinder: a backlog pump keeps
  the next 2 drafts generating while you review the current card, so there is no dead wait
  between decisions. Approve/reject auto-advance to the next card; Skip discards without
  counting; a deck status line shows ready count, live generation, and the session tally.
  Changing templates clears the deck and regenerates.
- **Tinder: companion skills & equipment** — creature prompts now carry the full skills
  catalogue plus real skill/equipment blueprints, and the model may attach new skills
  (`new_skills`) and one item (`new_equipment`) alongside the creature. Companion records queue
  right behind the creature in the deck, tagged "companion record for <species>", and approve
  merges them into `skills.json` / `equipment.json` with the same duplicate-ID blocking and
  undo snapshots.
- **Tinder: rich preview cards for non-creature drafts** — evolution-path suggestions no longer
  show as raw JSON "script". Paths render as a styled card (source → target chips with roster
  tiers, quota/priority/level/age, difficulty stars, Fallen/variant/secret flags, combat/care/
  battle/skill requirement groups, stat-bonus delta, and the evolution lore as a quote);
  skills render like the Skills page entry (rank, activation, effect, active-action block,
  Lv.1 stat buffs, milestone/effort/prerequisites); equipment renders slot, damage and defense
  bonuses; tags/conditions render as definition cards. Only unclassified records still fall
  back to raw JSON.
- **Radar morph animation** — switching species now animates the stat radar's base and total
  polygons from their previous shape to the new one (0.4s eased SVG point morph) instead of
  snapping.
- **Double-click empty canvas fits the web to screen** — double-clicking the Evolution Web
  background (not a node, edge, or region) runs Fit-to-screen; nodes/edges are excluded so
  double-click interactions on them are unaffected.
- **Skeleton loaders in the Monster Tinder** — the connecting and generating states now show
  pulsing skeleton placeholder cards instead of a bare "Connecting to Ollama …" line
  (`skeletonBlock()`, reusable).
- **Radar charts redrawn** — the 15-axis stat radar (inspector) and the two-species overlay
  (compare modal) were a cramped 210px blob: missing stats collapsed vertices to the center,
  8px labels collided, and the stacked translucent fills hid the smaller polygon. Now 280px with
  angle-aware label anchoring, bold labels for set stats vs faded for unset, dashed spokes and
  dimmed labels on empty axes, data-point dots per polygon, ring % ticks, rounded joins, and
  hover tooltips with exact values and the roster max per axis.
- `js/rules.js` — pure, DOM-free rules module (`ASCEND_RULES`): quota condition evaluation,
  evolution-path evaluation, evolution-cycle detection, unreachable-species detection, JSON Schema
  subset validator, balance report, localStorage pruning. Unit-tested in `test/rules.test.js`
  (`npm run test:rules`).
- JSON Schemas for `creatures/evolutions/skills/equipment` in `data/schemas/`, shared by the data
  build (build fails on violations), the Data Health panel, and the "Copy JSON Schema" export.
  `.vscode/settings.json` wires them into editor autocomplete/validation.
- GitHub Actions CI (`.github/workflows/ci.yml`): build + drift check on generated files +
  unit/smoke/crawl tests on every push and PR. GitHub Pages deploy workflow
  (`.github/workflows/deploy-pages.yml`) on pushes to `main`.
- Printable creature card export (SVG) — "Card SVG" button in the inspector tools row.
- Balance Report section in Stat Analytics: per-tier power distribution and evolution flow
  (most-targeted species, flow gaps, dead-ends).
- Data Health graph checks: evolution cycles (error) and species unreachable from any Tier 1
  root (warning).
- MIT `LICENSE`.

### Changed
- Storage: base64 portraits and the autosave history ring no longer go into `localStorage`
  (~5MB quota). Full data is mirrored to IndexedDB (`ascend_studio`), portraits are downscaled
  to 256px JPEG on upload, and `localStorage` receives a pruned copy via
  `ASCEND_RULES.stripForLocal()`. If `localStorage` still rejects the write, the app falls back
  to an IndexedDB-only save and shows "Saved (IDB)".
- `npm test` runs the smoke test; `npm run test:rules` runs the pure unit tests; CI runs both
  plus the UX crawl.

## [Round 6] — tool use, window fit, prompt hardening

### Added
- `tool_use` field on all 63 species (capability / max_complexity / Wild-vs-Raised notes) with
  Species Intel tile, lint validation, prompt coverage.
- Strict one-shot prompt sandwich: YOUR TASK header (no clarifying questions) → world rules →
  template body → strict JSON-or-nothing output contract; "Salvage a chatty reply" extractor;
  JSON-or-nothing toggle on training-data exports.
- LLM-assistant documentation: `AGENTS.md` (world rules, task checklists, doc maintenance
  protocol) plus per-area `README.md` files.

### Fixed
- Command palette launcher (`COMMANDS().indexOf` identity bug) — every palette command now runs.
- Modal top-clipping on windows shorter than the dialog; app shell now fits the viewport on
  desktop (panes scroll internally, header capped at 46vh).

## [Round 5] — species intel, map tools, ecosystem

- Species Intel panel (ecology tiles, diet web, symbionts, rumors, named specimens, deep duel,
  stat allocator, specimen IVs, pair bonds).
- Map tools: layout select (relax / tier shelves / region clusters / radial), edge labels,
  power-scaled nodes, density heat, layout lock, bookmarks, poster SVG export.
- Ecosystem Lab (keystones, pressure, migration collisions, champions, invasion sandbox) and
  per-species Interaction Matrix.
- Window-fit shell, compact mode, onboarding tour, command palette, themes.

## [Round 4] — schema 3 + 50-feature expansion

- `data/regions.json` (9 regions, adjacency for migration); creature fields: names (EN/JP),
  region_ids, growth_curve, migration, notes, starred.
- Skills `requires[]`; equipment `set_bonus`; trainingDefs affinity matrix, rarity weights,
  age stages; schema-2 auto-migration.
- Balance Lab (auto-balance, Monte Carlo, food chain, what-if, routes, teams, biome heatmaps),
  creature versioning, echo lint, camera presets, diff view, Alt-drag path creation.

## [Initial refactor]

- Original 1,299-line single HTML file split into `index.html` + `css/` + `js/` + `data/`;
  Tailwind prebuilt; import diff preview; bundle export; Data Health lint; undo/redo; keyboard
  navigation; radar charts; Fallen Gallery; print stylesheet.
