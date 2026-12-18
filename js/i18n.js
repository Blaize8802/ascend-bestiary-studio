/* ASCEND Bestiary Studio — UI chrome i18n (H98).
   A string table for the main chrome (header menus, view tabs, mode labels, common
   toasts) plus a t() helper. Species names already localize via creature.names.
   Extend a table with new keys to cover more of the UI; a missing key falls back
   to English and then to the caller's fallback string. */
(function (global) {
  "use strict";
  const TABLES = {
    en: {
      view_web: "Evolution Web",
      view_codex: "Codex Book",
      view_skills: "Skills",
      view_equip: "Equipment",
      view_fallen: "Fallen",
      mode_editor: "Editor",
      mode_player: "Player Preview",
      mode_demo: "Demo (read-only)",
      menu_tools: "Tools",
      menu_studio: "Studio",
      menu_map: "Map",
      m_simulator: "Simulator",
      m_compare: "Compare Two",
      m_lint: "Data Health",
      m_analytics: "Stat Analytics",
      m_playtools: "Play Tools",
      m_balance: "Balance Lab",
      m_eco: "Ecosystem",
      m_interactions: "Interactions",
      m_training: "Training Data",
      m_import_export: "Import / Export",
      m_save_slots: "Save Slots",
      m_export_center: "Export Center",
      m_prompts: "AI Prompts",
      m_world_rules: "World & Rules",
      m_bookmarks: "Bookmarks",
      m_tour: "Guided Tour",
      m_saved: "Saved \u2713",
      m_unsaved: "Unsaved changes",
      btn_random: "\uD83C\uDFB2 Random",
      btn_tinder: "Monster Tinder",
      btn_new_root: "+ New Root",
      toast_demo_enter: "Demo mode — browsing the factory dataset. Your saved workspace is untouched (autosave paused). Exit any time from Studio \u25B8 Demo Mode.",
      toast_demo_exit: "Demo mode exited — your saved workspace is back.",
      demo_off: "OFF",
      demo_on: "ON"
    },
    jp: {
      view_web: "進化ツリー",
      view_codex: "図鑑",
      view_skills: "スキル",
      view_equip: "装備",
      view_fallen: "堕天使",
      mode_editor: "編集",
      mode_player: "プレビュー",
      mode_demo: "デモ（閲覧のみ）",
      menu_tools: "ツール",
      menu_studio: "スタジオ",
      menu_map: "マップ",
      m_simulator: "シミュレーター",
      m_compare: "２体比較",
      m_lint: "データ診断",
      m_analytics: "統計分析",
      m_playtools: "プレイツール",
      m_balance: "バランス調整",
      m_eco: "生態系",
      m_interactions: "相性表",
      m_training: "学習データ",
      m_import_export: "入出力",
      m_save_slots: "セーブ枠",
      m_export_center: "書き出し",
      m_prompts: "AI プロンプト",
      m_world_rules: "世界とルール",
      m_bookmarks: "しおり",
      m_tour: "ガイドツアー",
      m_saved: "保存済み ✓",
      m_unsaved: "未保存の変更",
      btn_random: "\uD83C\uDFB2 ランダム",
      btn_tinder: "モンスター採用",
      btn_new_root: "+ 新しい根本",
      toast_demo_enter: "デモモード — 出荷時データを閲覧中。保存済みワークスペースには影響しません（自動保存は一時停止）。スタジオ ▸ デモモードからいつでも終了できます。",
      toast_demo_exit: "デモモードを終了しました — 保存済みワークスペースに戻りました。",
      demo_off: "オフ",
      demo_on: "オン"
    }
  };
  let current = "en";
  function setLang(lang) { current = TABLES[lang] ? lang : "en"; }
  function getLang() { return current; }
  function t(key, fallback) {
    const tb = TABLES[current] || TABLES.en;
    if (tb[key] != null) return tb[key];
    return TABLES.en[key] != null ? TABLES.en[key] : (fallback != null ? fallback : key);
  }
  /* Re-label the static chrome by element id. Safe to call any time (after boot and on
     language change); ids without a key are left alone. */
  function applyChrome($) {
    if (typeof $ !== "function") return;
    const put = (id, key, fallback) => { const el = $(id); if (el) el.textContent = t(key, fallback); };
    put("btnViewWeb", "view_web");
    put("btnViewCodex", "view_codex");
    put("btnViewSkills", "view_skills");
    put("btnViewEquip", "view_equip");
    put("btnViewFallen", "view_fallen");
    put("btnRandomCard", "btn_random");
    put("btnTinder", "btn_tinder");
    put("btnSimulator", "m_simulator");
    put("btnCompare", "m_compare");
    put("btnLint", "m_lint");
    put("btnAnalytics", "m_analytics");
    put("btnPlayTools", "m_playtools");
    put("btnBalanceLab", "m_balance");
    put("btnEcoLab", "m_eco");
    put("btnInterMatrix", "m_interactions");
    put("btnTrainingData", "m_training");
    put("btnImportExport", "m_import_export");
    put("btnSaveSlots", "m_save_slots");
    put("btnExportCenter", "m_export_center");
    put("btnPrompts", "m_prompts");
    put("btnNextOrderGuide", "m_world_rules");
    put("btnBookmarks", "m_bookmarks");
    put("btnTour", "m_tour");
    [["btnToolsMenu", "menu_tools"], ["btnStudioMenu", "menu_studio"], ["btnMapMenu", "menu_map"]].forEach(([id, key]) => {
      const el = $(id);
      if (el) el.innerHTML = `${t(key)} &#9662;`;
    });
  }
  global.ASCEND_I18N = { t, setLang, getLang, applyChrome, tables: TABLES };
})(typeof window !== "undefined" ? window : globalThis);
