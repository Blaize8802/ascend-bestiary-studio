const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const html = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
const errors = [];
const dom = new JSDOM(html, {
  url: "file://" + path.resolve(__dirname, "..") + "/index.html",
  runScripts: "dangerously",
  resources: "usable",
  pretendToBeVisual: true,
});
dom.window.addEventListener("error", (e) => errors.push(String(e.error || e.message)));

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

(async () => {
  await sleep(1200);
  const w = dom.window, d = w.document;
  const fail = (m) => { console.error("FAIL:", m); process.exitCode = 1; };
  const ok = (m) => console.log("ok:", m);
  if (errors.length) fail("page errors: " + errors.join(" | "));

  const $ = (id) => d.getElementById(id);
  if (!$("viewWeb")) return fail("app did not boot (no #viewWeb)");
  ok("app booted");

  const nodeCount = d.querySelectorAll("#nodesLayer .web-node").length;
  nodeCount === 63 ? ok(`web rendered ${nodeCount} nodes`) : fail(`expected 63 web nodes, got ${nodeCount}`);
  const edgeCount = d.querySelectorAll("#edgesLayer .evo-edge-group").length;
  edgeCount > 40 ? ok(`web rendered ${edgeCount} edges`) : fail(`expected >40 edges, got ${edgeCount}`);

  // header counts
  if ($("headerCounts").textContent.includes("63 Species")) ok("header counts updated"); else fail("header counts: " + $("headerCounts").textContent);

  // select a node
  const rot = [...d.querySelectorAll(".web-node")].find(n => n.dataset.species === "Rotting Goblin");
  rot.dispatchEvent(new w.MouseEvent("mousedown", { bubbles: true, button: 0 }));
  rot.dispatchEvent(new w.MouseEvent("mouseup", { bubbles: true }));
  await sleep(50);
  if (!$("inspectorContent").textContent.includes("Rotting Goblin")) fail("clicking node did not select Rotting Goblin");
  else ok("node click selects species + inspector renders");

  // breadcrumbs
  if ($("breadcrumbs").textContent.includes("Goblin") && $("breadcrumbs").querySelectorAll(".crumb-btn").length >= 1) ok("breadcrumbs show lineage"); else fail("breadcrumbs: " + $("breadcrumbs").textContent);

  // radar chart rendered
  if ($("inspectorContent").querySelector("svg polygon")) ok("radar chart renders"); else fail("no radar svg in inspector");

  // family tree jump button works (bindEntryButtons)
  const jump = $("inspectorContent").querySelector(".btn-jump-species");
  if (jump) { jump.click(); await sleep(30); ok("species cross-link jump works"); } else fail("no species jump button");

  // views
  $("btnViewCodex").click(); await sleep(30);
  d.querySelectorAll("#codexIndexList .codex-idx-btn").length > 0 ? ok("codex view renders") : fail("codex list empty");
  $("btnViewSkills").click(); await sleep(30);
  d.querySelectorAll("#skillsIndexList .skill-idx-btn").length === 20 ? ok("skills view renders 20 skills") : fail("skills list wrong");
  $("btnViewEquip").click(); await sleep(30);
  d.querySelectorAll("#equipIndexList .eq-idx-btn").length === 6 ? ok("equipment view renders 6 items") : fail("equipment list wrong");
  $("btnViewFallen").click(); await sleep(30);
  d.querySelectorAll("#fallenGrid .fallen-card").length > 0 ? ok("fallen gallery renders") : fail("fallen gallery empty");
  $("btnViewWeb").click(); await sleep(30);

  // Data Health lint
  $("btnLint").click(); await sleep(30);
  const lintTxt = $("modalBody").textContent;
  if (lintTxt.includes("errors") || lintTxt.includes("All clear")) ok("Data Health modal opens"); else fail("lint modal missing");
  $("btnCloseModal").click();

  // Simulator
  $("btnSimulator").click(); await sleep(30);
  if ($("simResults") && $("simResults").children.length > 0) ok("simulator evaluates paths (" + $("simResults").children.length + ")"); else fail("simulator results empty");
  $("btnCloseModal").click();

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

  // localStorage autosave
  if (!w.localStorage) { ok("localStorage unavailable on file: origin in jsdom — autosave skipped"); }
  else { w.localStorage.getItem("ascend_bestiary_v4") ? ok("state autosaved to localStorage") : fail("no localStorage save"); }

  // theme toggle
  $("btnThemeToggle").click(); await sleep(30);
  if (d.documentElement.classList.contains("light")) ok("light theme toggles"); else fail("theme toggle failed");
  $("btnThemeToggle").click();

  // prompts modal: full titles, equipment button, rules baked into copies
  $("btnPrompts").click(); await sleep(30);
  const tplBtns = [...d.querySelectorAll(".btn-copy-template")];
  tplBtns.length >= 6 ? ok(`prompt template buttons render (${tplBtns.length})`) : fail("prompt template buttons missing");
  const eqTpl = tplBtns.find(b => b.textContent.includes("equipment.json"));
  eqTpl ? ok("equipment template button shows full title") : fail("equipment template title truncated: " + (tplBtns[4] || {}).textContent);
  if ($("btnCopyLiveE")) ok("live equipment prompt button exists"); else fail("no live equipment prompt button");
  w.promptRulesBlockForTest ? (() => {
    const blk = w.promptRulesBlockForTest();
    blk.includes("WORLD-RULE LOCK") && blk.includes("data/creatures.json") && blk.includes("wild vs raised") ? ok("prompt rules block baked (rules + file refs)") : fail("prompt rules block incomplete");
  })() : fail("promptRulesBlock not exposed for test");
  $("btnCloseModal").click(); await sleep(30);

  if (process.exitCode !== 1) console.log("\nALL SMOKE TESTS PASSED");
  dom.window.close();
})().catch(e => { console.error("test crashed:", e); process.exit(1); });
