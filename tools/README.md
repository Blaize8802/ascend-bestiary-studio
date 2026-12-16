# tools/ — Build Tooling

## build-data.js

Reads `data/*.json` and writes `js/data.js` (`window.ASCEND_DATA = {...}`) so the app can be
opened via `file://` with no server. Run after ANY `data/*.json` edit:

```bash
node tools/build-data.js     # or: npm run build:data
```

`js/data.js` is generated and committed (so double-clicking `index.html` works offline) — never
hand-edit it. The build prints counts; verify they match the JSON files you edited.

---

*Maintaining this doc: if another build step is added, document it here and add it to the
commands table in `AGENTS.md` §4 in the same commit. Changelog: 2025 — created.*
