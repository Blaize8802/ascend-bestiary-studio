# tools/ — Build Tooling

## build-data.js

Reads `data/*.json` and writes one generated file per entity into `js/data/` (each assigning
its slice of `window.ASCEND_DATA`) so the app can be opened via `file://` with no server. Run
after ANY `data/*.json` edit:

```bash
node tools/build-data.js     # or: npm run build:data
```

`js/data/` is generated and committed (so double-clicking `index.html` works offline) — never
hand-edit it. The build prints counts; verify they match the JSON files you edited.

Before bundling, the build validates every `data/*.json` against its JSON Schema in
`data/schemas/` and exits 1 with the violations (up to 25 shown) on failure. It then runs
**cross-file referential checks** — evolution endpoints, required skills (catalogue ids, skill
names, or the `trainingDefs.skills` vocabulary), `species_skills` ids, `region_ids`, item-trigger
catalysts, duplicate display names, and species with no region at all — and exits 1 on any
violation. It also enforces **stat range rules** — 1–255 base stats, 0–255 defense stats,
tier ≥ 1, `temp_min_c ≤ temp_max_c` — via `ASCEND_RULES.statRangeIssues` (the same rules the
live Data Health lint uses). Finally it writes the schema bundle (`js/data/schemas.js`) and
`docs/coverage.json` (data-coverage snapshot consumed by the README table and the nightly
integrity workflow). CI additionally fails if `js/data/` or `css/tailwind.css` differ from
what the build produces — always commit regenerated files.

## backfill-data.js

One-shot, idempotent data-gap filler (safe to re-run; prints "nothing to do" when clean):
region_ids for species without any (family-based), `effect` text for equipment, and the
Tier 6–7 apex-band expansion (4 apex species + 1 secret blessed Tier 7 with paths from every
Tier 5). New records carry `stat_provenance: "backfill (deterministic, tools/backfill-data.js)"`.

## release.js

`npm run release -- X.Y.Z` (or `node tools/release.js X.Y.Z`) — moves CHANGELOG
`[Unreleased]` to `## [X.Y.Z] — <date>`, bumps `package.json` version, prints the tag/push
steps. Run it, review the diff, commit, tag.

---

*Maintaining this doc: if another build step is added, document it here and add it to the
commands table in `AGENTS.md` §4 in the same commit. Changelog: 2025 — created.*
