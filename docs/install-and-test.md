# Install and test ASCEND Bestiary Studio

This guide explains how to run the current development version on your own computer. It covers both the main Bestiary Studio and the separate 2.5D World Simulator.

## 1. Install the prerequisites

Install these first:

- **Git**, to download the project: https://git-scm.com/downloads
- **Node.js 22.x**, including npm: https://nodejs.org/en/download
- A modern browser such as Chrome, Firefox, Edge, or Safari.

The repository's continuous-integration workflow uses Node.js 22, so use Node 22 to match the automated test environment. After installing Node, open a new terminal and verify:

```bash
node --version
npm --version
git --version
```

The Node version should begin with `v22.`.

## 2. Download the testing branch

Open Terminal (macOS/Linux) or PowerShell (Windows), then run:

```bash
git clone --branch fix/species-proficiency-validation --single-branch https://github.com/Blaize8802/ascend-bestiary-studio.git
cd ascend-bestiary-studio
```

This checks out the current development branch, not the deployed `main` branch.

### If you already have the project

From inside the project folder, run:

```bash
git switch fix/species-proficiency-validation
git pull --ff-only origin fix/species-proficiency-validation
```

## 3. Install dependencies and build

Run these commands from the project folder:

```bash
npm ci
npm run build
```

- `npm ci` installs the exact development dependencies recorded in `package-lock.json`.
- `npm run build` regenerates the browser data files from `data/*.json` and rebuilds the precompiled Tailwind stylesheet.

You normally only need to repeat `npm ci` when dependencies change or when setting up a fresh checkout. Run `npm run build` after changing source data or Tailwind-scanned markup/classes, and whenever you want to verify generated files are current.

## 4. Launch the apps

### Recommended: use a local web server

From the project folder, run:

```bash
npx --yes serve .
```

The server normally prints a local address such as `http://localhost:3000`. Keep that terminal window open while testing.

- **Bestiary Studio:** http://localhost:3000/
- **World Simulator:** http://localhost:3000/simulator.html

If port 3000 is already in use, use the alternate address or port printed by the server.

To stop the server, focus its terminal and press `Ctrl+C`.

### Alternative: Python's built-in server

If you already have Python installed, you can use it instead:

macOS/Linux:

```bash
python3 -m http.server 8000
```

Windows:

```powershell
py -m http.server 8000
```

Then open http://localhost:8000/ or http://localhost:8000/simulator.html. Stop it with `Ctrl+C`.

### Quick no-server option

The main app can also be opened by double-clicking `index.html`. The local-server approach is recommended for testing because it provides a normal localhost origin for browser features such as the service worker.

## 5. Try the World Simulator

Open `/simulator.html` from the local server. Start with the world setup controls to generate a small world, then explore the map editor and Species Manager. The simulator is separate from the main Bestiary app; use the link in its header to return to Bestiary Studio.

Use the simulator's **Save world**, **Export JSON**, and **Import save** controls to test persistence and moving a world save between browsers or sessions. Keep exported test saves somewhere outside the repository unless you intentionally want to add them to version control.

## 6. Run the automated checks

Run these from the project folder after `npm ci` and `npm run build`:

```bash
npm run lint
npm test
npm run test:crawl
```

What they do:

| Command | Purpose |
|---|---|
| `npm run lint` | Checks JavaScript syntax across the app, simulator, build tools, and service worker. |
| `npm test` | Runs the automated rules, battle, simulation, persistence, navigation, perception, runtime, and UI tests, plus the app smoke test. |
| `npm run test:crawl` | Crawls the main UI in jsdom and checks that its major panels and interactions load. |

A successful command exits back to the terminal prompt without an error. If a test fails, keep the complete error output; the first failing test usually identifies the area to investigate.

## 7. Updating to later changes

To get the newest commits on this development branch:

```bash
git switch fix/species-proficiency-validation
git pull --ff-only origin fix/species-proficiency-validation
npm ci
npm run build
```

Then refresh the browser tab. If the page appears to be using old scripts or styles, do a hard refresh (usually `Ctrl+Shift+R` on Windows/Linux or `Cmd+Shift+R` on macOS). For stubborn service-worker cache issues, unregister the site's service worker in the browser's developer tools and reload the local page.

## Troubleshooting

- **`node`, `npm`, or `git` is not recognized:** install the missing prerequisite, close and reopen the terminal, then retry the version checks in step 1.
- **`npm ci` fails:** confirm you are inside the repository folder and have an internet connection. It downloads the locked development dependencies from the npm registry.
- **The page does not load:** make sure the local server is still running and use the exact localhost URL it printed.
- **The simulator is blank or scripts appear stale:** rebuild with `npm run build`, hard-refresh the page, and check the browser developer console for the first error.
- **A test fails:** rerun the failing command and include its full output when reporting the issue. Do not treat a partial test run as a passing full suite.

## Important: local testing is not deployment

These steps run a copy on your computer. They do not publish changes to GitHub Pages or modify the live demo. Changes you make locally stay on your computer until you deliberately commit and push them.
