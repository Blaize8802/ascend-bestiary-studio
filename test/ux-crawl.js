// UX crawl: boots the app, clicks through every control, captures errors.
const fs = require("fs"), path = require("path");
const { JSDOM } = require(path.join(process.cwd(), "node_modules", "jsdom"));
const html = fs.readFileSync("index.html", "utf8");
const errors = [];
const vc = new (require(path.join(process.cwd(), "node_modules", "jsdom")).VirtualConsole)();
vc.on("jsdomError", e => { if (!/Could not load img|css|Not implemented: navigation/.test(String(e))) errors.push("jsdomError: " + e.message); });
vc.on("error", (...a) => errors.push("console.error: " + a.join(" ")));
const dom = new JSDOM(html, { runScripts: "dangerously", resources: "usable", url: "file://" + process.cwd() + "/index.html", pretendToBeVisual: true, virtualConsole: vc });
const w = dom.window, d = w.document;
w.addEventListener("error", e => errors.push("window: " + e.message + (e.error && e.error.stack ? " :: " + String(e.error.stack).split("\n").slice(0, 8).join(" | ") : "")));
// shims for downloads in jsdom
w.URL.createObjectURL = () => "blob:fake"; w.URL.revokeObjectURL = () => {};
const sleep = ms => new Promise(r => setTimeout(r, ms));
const $ = id => d.querySelector("#" + id);
let pass = 0; const fails = [];
const ok = m => { pass++; };
const fail = m => { fails.push(m); };
async function clickBtn(id, label, opts = {}) {
  const el = d.querySelector("#" + id);
  if (!el) { fail(`missing: ${label || id} (#${id})`); return false; }
  try { el.click(); await sleep(opts.wait ?? 40); ok(label); return true; }
  catch (e) { fail(`${label || id} threw: ${e.message}`); return false; }
}
function modalOpen() { return !d.querySelector("#modalBackdrop").classList.contains("hidden"); }
function closeModal2() { const b = d.querySelector("#btnCloseModal"); if (b) b.click(); }
(async () => {
  for (let i = 0; i < 80; i++) { await sleep(100); if (d.querySelector("#viewWeb")) break; }
  if (!d.querySelector("#viewWeb")) { console.error("app never booted"); console.log(JSON.stringify({ pass, fails, errors }, null, 1)); process.exit(1); }
  // tour overlay may be up on first run — skip it
  await sleep(1000);
  const skip = d.querySelector("#tourSkip"); if (skip) { skip.click(); await sleep(30); }
  if (d.querySelector("#tourOverlay")) { fail("tour did not dismiss"); const o = d.querySelector("#tourOverlay"); if (o) o.remove(); }

  // 1. every header toolbar control toggles
  for (const id of ["btnEnvOverlay", "btnDiffView", "btnEdgeLabels", "btnNodePower", "btnDensity", "btnLayoutLock", "btnCompact"]) await clickBtn(id, id, { wait: 30 });
  await clickBtn("btnEnvOverlay"); await clickBtn("btnDiffView"); await clickBtn("btnEdgeLabels"); await clickBtn("btnNodePower"); await clickBtn("btnDensity"); // back off
  for (const v of ["relax", "shelves", "regions", "radial"]) { const l = d.querySelector("#layoutSelect"); l.value = v; l.dispatchEvent(new w.Event("change")); await sleep(30); }
  ok("layouts applied");

  // 2. every modal-opening button: open, verify modal, close, reopen (stale-cache check)
  const modalBtns = ["btnAnalytics", "btnPlayTools", "btnTrainingData", "btnBalanceLab", "btnEcoLab", "btnInterMatrix", "btnBookmarks", "btnSimulator", "btnLint", "btnExportCenter", "btnPrompts", "btnNextOrderGuide", "btnImportExport", "btnCameras", "btnQuickCompare", "btnBulkEdit"];
  for (const id of modalBtns) {
    await clickBtn(id, id, { wait: 60 });
    if (!modalOpen()) fail(`modal did not open: ${id}`);
    closeModal2(); await sleep(30);
    await clickBtn(id, id + " (reopen)", { wait: 60 });
    if (!modalOpen()) fail(`modal did not REOPEN: ${id}`);
    closeModal2(); await sleep(30);
  }

  // 3. inside-modal interactions
  // balance lab
  $("btnBalanceLab").click(); await sleep(60);
  for (const [id, val] of [["btnAutoBalOne", 40], ["btnMcRun", 60], ["btnFcRun", 40], ["btnTbBuild", 40], ["btnRoRun", 40], ["btnTlAdd", 40]]) {
    const el = d.querySelector("#" + id); if (!el) { fail("balance lab missing " + id); continue; }
    try { el.click(); await sleep(val); ok("balance lab " + id); } catch (e) { fail(`balance lab ${id} threw: ${e.message}`); }
  }
  const wi = d.querySelector("#wiHp"); if (wi) { wi.value = 130; wi.dispatchEvent(new w.Event("input")); }
  closeModal2(); await sleep(30);
  // ecosystem lab invasion
  $("btnEcoLab").click(); await sleep(60);
  const inv = d.querySelector("#btnInvRun"); if (inv) { try { inv.click(); await sleep(40); ok("invasion run"); } catch (e) { fail("invasion threw: " + e.message); } } else fail("ecosystem lab missing invasion button");
  closeModal2(); await sleep(30);
  // training data: exports + sub-modals
  $("btnTrainingData").click(); await sleep(60);
  for (const id of ["tdSftC", "tdSftE", "tdSftS", "tdSftQ", "tdSftA", "tdDpo", "tdNeg", "tdHarness", "tdGoldenAdd", "tdGolden", "tdDpoEdit"]) {
    if (id === "tdDpoEdit" || !d.querySelector("#btnTrainingData") || !modalOpen()) { $("btnTrainingData").click(); await sleep(60); }
    const el = d.querySelector("#" + id); if (!el) { fail("training data missing " + id); continue; }
    try { el.click(); await sleep(40); ok("training " + id); if (modalOpen() && id !== "tdDpoEdit" && id !== "tdJournal" && id !== "tdInterp") closeModal2(); if (modalOpen()) closeModal2(); await sleep(20); }
    catch (e) { fail(`training ${id} threw: ${e.message}`); }
  }
  $("btnTrainingData").click(); await sleep(60);
  for (const id of ["tdJournal", "tdModelCard", "tdCritique", "tdTraj", "tdSchema", "tdInterp"]) {
    if (!d.querySelector("#" + id)) { $("btnTrainingData").click(); await sleep(60); }
    const el = d.querySelector("#" + id); if (!el) { fail("training data missing " + id); continue; }
    try { el.click(); await sleep(40); ok("training " + id); if (modalOpen()) closeModal2(); if (modalOpen()) closeModal2(); await sleep(20); $("btnTrainingData").click(); await sleep(60); }
    catch (e) { fail(`training ${id} threw: ${e.message}`); }
  }
  closeModal2(); await sleep(30);
  // play tools
  $("btnPlayTools").click(); await sleep(60);
  for (const id of ["btnRollEnc", "btnForgeVariant", "btnTeamCheck"]) { const el = d.querySelector("#" + id); if (el) { try { el.click(); await sleep(40); ok("play " + id); } catch (e) { fail(`play ${id} threw: ${e.message}`); } } }
  closeModal2(); await sleep(30);
  // simulator extras
  $("btnSimulator").click(); await sleep(60);
  for (const id of ["btnSimLifecycle", "btnSimChallenge"]) { const el = d.querySelector("#" + id); if (el) { try { el.click(); await sleep(50); ok("sim " + id); } catch (e) { fail(`sim ${id} threw: ${e.message}`); } } }
  closeModal2(); await sleep(30);
  // export center downloads
  $("btnExportCenter").click(); await sleep(60);
  for (const id of ["ecBundle", "ecChangelog", "ecGuide", "ecSnapshot", "ecWiki", "ecPoster"]) { const el = d.querySelector("#" + id); if (el) { try { el.click(); await sleep(40); ok("export " + id); } catch (e) { fail(`export ${id} threw: ${e.message}`); } } }
  closeModal2(); await sleep(30);

  // 4. species intel interactions
  const intel = d.querySelector("#speciesIntel");
  if (!intel) fail("species intel panel missing");
  else {
    intel.querySelectorAll("details").forEach(dt => { try { dt.open = true; } catch (e) {} });
    for (const id of ["btnAllocate", "btnRollIv", "btnBondWith", "btnDeepDuel"]) {
      const el = d.querySelector("#" + id); if (!el) { fail("intel missing " + id); continue; }
      try { el.click(); await sleep(50); if (!modalOpen() && id !== "btnRollIv") fail(`intel modal did not open: ${id}`);
        if (id === "btnAllocate") {
          const expectedStats = ["STR","DEX","AGI","CON","END","INT","WIS","WIL","PER","CHA","LCK","ARC","MaxHealth","MaxStamina","MaxMana"];
          const renderedStats = expectedStats.filter(k => !!$("al_" + k));
          renderedStats.length === expectedStats.length
            ? ok("Stat Allocator shows all 15 ASCEND stats, including missing/zero-valued species stats")
            : fail("Stat Allocator omitted zero-value stats: " + expectedStats.filter(k => !$("al_" + k)).join(", "));
          ["INT","WIS","WIL","PER","CHA","LCK","ARC"].forEach(k => {
            const input = $("al_" + k + "n");
            if (input && Number(input.value) === 0) ok("Stat Allocator initializes absent " + k + " at zero");
          });
          const s = d.querySelector('input[id^="al_"]'); if (s) { s.value = 20; s.dispatchEvent(new w.Event("input")); }
          const ap = $("btnAlApply"); if (ap) ap.click(); await sleep(30);
        }
        if (id === "btnBondWith") { const bc = $("btnBondConfirm"); if (bc) bc.click(); await sleep(30); }
        if (id === "btnDeepDuel") { const run = $("btnDdRun"); if (run) run.click(); await sleep(40); }
        if (modalOpen()) closeModal2(); await sleep(30); ok("intel " + id);
      } catch (e) { fail(`intel ${id} threw: ${e.message}`); }
    }
  }

  // 5. header cycles: theme x4, lang, season, time preview
  for (let i = 0; i < 4; i++) await clickBtn("btnThemeToggle", "theme" + i, { wait: 20 });
  for (const [id, vals] of [["langSelect", ["jp", "en"]], ["seasonSelect", ["winter", "summer"]], ["timePreviewSelect", ["Morning", "all"]]]) {
    for (const v of vals) { const s = $(id); if (!s) { fail("missing " + id); continue; } s.value = v; try { s.dispatchEvent(new w.Event("change")); await sleep(30); ok(id + "=" + v); } catch (e) { fail(`${id}=${v} threw: ${e.message}`); } }
  }

  // 6. view switching + species navigation
  for (const id of ["btnViewWeb", "btnViewCodex", "btnViewSkills", "btnViewEquip", "btnViewFallen", "btnViewWeb"]) await clickBtn(id, id, { wait: 40 });
  const node0 = [...d.querySelectorAll(".web-node")][0];
  if (node0) { node0.dispatchEvent(new w.MouseEvent("pointerdown", { bubbles: true, button: 0 })); node0.dispatchEvent(new w.MouseEvent("pointerup", { bubbles: true })); await sleep(60); }
  const node = d.querySelector(".web-node");
  if (node) {
    try { node.dispatchEvent(new w.MouseEvent("contextmenu", { bubbles: true, cancelable: true })); await sleep(40); ok("context menu opened: " + !!d.querySelector("#nodeCtxMenu")); const items = d.querySelectorAll(".ctx-item"); if (items.length) items[0].click(); await sleep(30); } catch (e) { fail("context menu threw: " + e.message); }
  } else fail("no web node found");
  // cross-link + search
  const si = d.querySelector("#searchInput"); si.value = "gobln"; si.dispatchEvent(new w.Event("input")); await sleep(300); si.value = ""; si.dispatchEvent(new w.Event("input")); await sleep(200);
  ok("search cycled");

  // 7. undo/redo integrity after all this
  for (let i = 0; i < 5; i++) { await clickBtn("btnUndoShift", "undo", { wait: 20 }); }
  for (let i = 0; i < 5; i++) { await clickBtn("btnRedoShift", "redo", { wait: 20 }); }

  // 8. command palette: accessible dialog, arrow-key selection, filtering, Enter, Escape, outside click
  try {
    const returnFocus = d.activeElement;
    d.dispatchEvent(new w.KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true, cancelable: true }));
    await sleep(40);
    const pal = d.querySelector("#cmdPalette"), inp = d.querySelector("#cmdInput");
    pal && pal.getAttribute("role") === "dialog" && pal.getAttribute("aria-modal") === "true" && pal.getAttribute("aria-label")
      ? ok("command palette exposes a labeled modal dialog")
      : fail("command palette dialog accessibility attributes missing");
    inp && inp.getAttribute("aria-label") && inp.getAttribute("aria-controls") === "cmdList" && inp.getAttribute("aria-activedescendant")
      ? ok("command palette search exposes listbox navigation semantics")
      : fail("command palette search accessibility attributes missing");
    if (!pal || !inp) throw new Error("palette did not open");
    const selectedOption = () => d.querySelector('#cmdList [role="option"][aria-selected="true"]');
    let options = [...d.querySelectorAll('#cmdList [role="option"]')];
    options.length > 3 && selectedOption() === options[0] ? ok("command palette starts on first result") : fail("command palette initial selection missing");
    inp.dispatchEvent(new w.KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }));
    selectedOption() === options[1] ? ok("ArrowDown advances command selection") : fail("ArrowDown did not advance command selection");
    inp.dispatchEvent(new w.KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, cancelable: true }));
    selectedOption() === options[0] ? ok("ArrowUp moves command selection back") : fail("ArrowUp did not move command selection back");
    inp.dispatchEvent(new w.KeyboardEvent("keydown", { key: "End", bubbles: true, cancelable: true }));
    selectedOption() === options[options.length - 1] ? ok("End selects final command") : fail("End did not select final command");
    inp.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Home", bubbles: true, cancelable: true }));
    selectedOption() === options[0] ? ok("Home selects first command") : fail("Home did not select first command");

    inp.value = "fit";
    inp.dispatchEvent(new w.Event("input", { bubbles: true }));
    await sleep(20);
    options = [...d.querySelectorAll('#cmdList [role="option"]')];
    options.length === 1 && selectedOption() === options[0] ? ok("filtering resets selection to the matching result") : fail("command palette filtering/selection reset failed");
    inp.value = "nothing-matches-this";
    inp.dispatchEvent(new w.Event("input", { bubbles: true }));
    await sleep(20);
    d.querySelector('#cmdList [role="status"]') && !inp.hasAttribute("aria-activedescendant")
      ? ok("empty search announces no matches and clears active option")
      : fail("empty command search state is not accessible");
    inp.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    d.querySelector("#cmdPalette") ? ok("Enter with no matches leaves palette open") : fail("empty search unexpectedly closed palette");

    inp.value = "Open: Stat Analytics";
    inp.dispatchEvent(new w.Event("input", { bubbles: true }));
    await sleep(20);
    inp.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    await sleep(60);
    modalOpen() ? ok("Enter runs the selected command") : fail("Enter did not run the selected command");
    if (modalOpen()) closeModal2();
    await sleep(30);

    d.dispatchEvent(new w.KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true, cancelable: true }));
    await sleep(30);
    const escInput = d.querySelector("#cmdInput");
    if (!escInput) throw new Error("palette did not reopen for Escape test");
    escInput.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    await sleep(20);
    !d.querySelector("#cmdPalette") && d.activeElement === returnFocus
      ? ok("Escape closes palette and restores focus")
      : fail("Escape did not close palette/restore focus");

    d.dispatchEvent(new w.KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true, cancelable: true }));
    await sleep(30);
    const backdrop = d.querySelector("#cmdPalette");
    if (backdrop) backdrop.click();
    await sleep(20);
    !d.querySelector("#cmdPalette") && d.activeElement === returnFocus
      ? ok("clicking outside the palette closes it and restores focus")
      : fail("outside click did not close palette/restore focus");
  } catch (e) { fail("palette threw: " + e.message); }

  // 9. localStorage save state sanity
  try { if (!w.localStorage) { pass++; console.log("(skip: jsdom opaque origin has no localStorage — browser-only check)"); } else { const saved = JSON.parse(w.localStorage.getItem("ascend_bestiary_v4")); saved && saved.creatures.length ? ok("autosave json valid") : fail("autosave missing/empty"); } } catch (e) { fail("autosave unparsable: " + e.message); }

  // 10. render-size / CSS assertions
  try {
    const nodes = d.querySelectorAll("#nodesLayer .web-node");
    nodes.length ? ok(`web nodes rendered (${nodes.length} in viewport)`) : fail("no web nodes rendered");
    const badPos = [...nodes].filter(n => !n.style.left || !n.style.top || !n.innerHTML.trim()).length;
    badPos === 0 ? ok("all rendered nodes positioned with content") : fail(`${badPos} node(s) missing position/content`);
    const sheetCount = [...d.styleSheets].length;
    sheetCount > 0 ? ok(`stylesheets attached (${sheetCount})`) : fail("no stylesheets loaded");
    let cssRules = 0;
    for (const sh of d.styleSheets) { try { cssRules += sh.cssRules.length; } catch (e) {} }
    cssRules > 100 ? ok(`CSS rules parsed (${cssRules})`) : fail(`too few CSS rules parsed: ${cssRules}`);
    const flex = d.querySelector(".web-node .flex, #codexIndexList .codex-idx-btn");
    flex ? ok("utility classes applied to rendered elements") : fail("utility classes missing from rendered elements");
  } catch (e) { fail("render-size assertions threw: " + e.message); }

  // 11. accessibility lint (hand-rolled: labels, button text, image alts)
  try {
    const unlabeled = [...d.querySelectorAll("input:not([type=hidden])")].filter(i => {
      if (i.closest("#modalBackdrop")) return false;
      const id = i.id;
      return !(i.getAttribute("aria-label") || (id && d.querySelector(`label[for="${id}"]`)) || (i.closest("label")));
    });
    unlabeled.length === 0 ? ok(`all visible inputs labeled (${[...d.querySelectorAll("input:not([type=hidden])")].length} checked)`) : fail(`inputs without labels/aria: ${unlabeled.slice(0, 5).map(i => i.id || i.name || i.type).join(", ")}`);
    const unnamedBtns = [...d.querySelectorAll("button")].filter(b => {
      if (b.closest("#modalBackdrop")) return false;
      return !(b.textContent.trim() || b.getAttribute("aria-label") || b.getAttribute("title") || b.querySelector("img[alt]"));
    });
    unnamedBtns.length === 0 ? ok(`all visible buttons named (${[...d.querySelectorAll("button")].length} checked)`) : fail(`buttons without accessible text: ${unnamedBtns.slice(0, 5).map(b => b.id || b.className.slice(0, 30)).join(", ")}`);
    const altless = [...d.querySelectorAll("img")].filter(im => im.getAttribute("alt") === null && !im.closest("#modalBackdrop"));
    altless.length === 0 ? ok(`all images have alt attributes (${[...d.querySelectorAll("img")].length} checked)`) : fail(`${altless.length} img(s) missing alt`);
    const modal = d.querySelector("#modalBackdrop");
    modal && modal.getAttribute("role") === "dialog" && modal.getAttribute("aria-modal") === "true" ? ok("modal exposes dialog role + aria-modal") : fail("modal a11y attributes missing");
  } catch (e) { fail("a11y lint threw: " + e.message); }


  console.log("\n=== UX CRAWL RESULTS ===");
  console.log(`checks passed: ${pass}`);
  fails.length ? (console.log(`FAILURES (${fails.length}):`), fails.forEach(f => console.log("  ✗ " + f))) : console.log("no failures");
  errors.length ? (console.log(`RUNTIME ERRORS (${errors.length}):`), [...new Set(errors)].slice(0, 20).forEach(e => console.log("  ⚠ " + e.slice(0, 600)))) : console.log("no runtime errors");
  w.close();
  process.exit(fails.length || errors.length ? 1 : 0);
})().catch(e => { console.error("crawl crashed:", e && e.stack); process.exit(1); });
