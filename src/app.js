/**
 * 资治通鉴 Visual History — Narrative Knowledge Atlas
 * Main application entry point.
 */

import { loadIndex, loadContent } from "./loader.js";
import {
  renderEpisodeCard,
  renderPeriodDivider,
  renderRightPanel,
  renderInlineReaderContent,
  renderReaderContent,
  dynClass,
  esc,
} from "./render.js";

// ── Helpers ───────────────────────────────────────────────────────────────
function epNumStr(ep) {
  const prefix = ep.volumeShort ? `${ep.volumeShort}辑` : `${ep.volumeIdx + 1}辑`;
  return `${prefix}·${String(ep.num).padStart(3, "0")}`;
}

// ── State ─────────────────────────────────────────────────────────────────
let db = null;               // { episodes, periods, themes, figures, contentManifest }
let activeEpId = null;       // currently selected episode id
let activeDynasty = null;    // null = all
let activeTheme = null;      // null = all
let activeFigure = null;     // null = all
let searchQuery = "";        // live search string

// ── DOM refs ──────────────────────────────────────────────────────────────
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

// ── Boot ──────────────────────────────────────────────────────────────────
(async function boot() {
  // Show loading
  $("#spine").innerHTML = `<div class="loading-screen"><div class="loading-ring"></div><div>正在加载《资治通鉴》资料…</div></div>`;

  try {
    db = await loadIndex();
  } catch (err) {
    $("#spine").innerHTML = `<div class="loading-screen"><div>加载失败：${esc(err.message)}</div><div>请通过本地服务器打开（非 file://）</div></div>`;
    return;
  }

  buildHeader();
  buildLeftRail();
  renderSpine();
  bindEvents();
  handleDeepLink();
})();

// ── Header ────────────────────────────────────────────────────────────────
function buildHeader() {
  const header = $("#app-header");
  header.innerHTML = `
    <a class="header-logo" href="#" id="logo-link">
      <span class="main-title">资治通鉴 Visual History</span>
      <span class="sub-title">${db.episodes.length} 讲 · ${Object.keys(db.figures).length} 人物</span>
    </a>
    <div id="dynasty-tabs">
      <button class="dynasty-tab active" data-dynasty="all">全部</button>
      ${db.periods.map(p =>
        `<button class="dynasty-tab" data-dynasty="${p.id}" style="--dyn-color:${p.color}">${p.label}</button>`
      ).join("")}
    </div>
    <div class="header-actions">
      <input class="quick-search" id="quick-search" placeholder="搜索人物、事件、原文" autocomplete="off">
      <button class="btn-icon" id="theme-filter-btn">主题筛选</button>
      <button class="btn-icon" id="search-btn">搜索</button>
    </div>`;

  $("#quick-search").addEventListener("input", (e) => {
    searchQuery = e.target.value.trim();
    renderSpine();
    renderRailList();
  });
  $("#search-btn").addEventListener("click", (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    $("#quick-search").focus();
    $("#quick-search").select();
  });
}

// ── Left rail ─────────────────────────────────────────────────────────────
function buildLeftRail() {
  const rail = $("#left-rail");
  rail.innerHTML = `
    <div class="rail-head">
      <span class="rail-head-title">本辑目录</span>
      <button class="btn-icon" id="rail-toggle" title="折叠/展开">⇄</button>
    </div>
    <div class="filter-section" id="rail-filters">
      <div class="filter-label">主题</div>
      <div class="filter-chips" id="theme-chips"></div>
    </div>
    <div class="rail-section" id="rail-list"></div>`;

  // Theme chips
  const themes = Object.keys(db.themes).sort((a, b) => db.themes[b].length - db.themes[a].length).slice(0, 12);
  const chipsEl = $("#theme-chips");
  chipsEl.innerHTML = themes.map(t =>
    `<button class="filter-chip" data-theme="${esc(t)}">${esc(t)}</button>`
  ).join("");

  renderRailList();
}

function renderRailList() {
  const rail = $("#rail-list");
  const filtered = getFilteredEpisodes();
  if (filtered.length === 0) {
    rail.innerHTML = `<div class="empty-state">无匹配内容</div>`;
    return;
  }
  rail.innerHTML = filtered.slice(0, 200).map(ep => {
    const numStr = epNumStr(ep);
    return `<div class="rail-item${ep.id === activeEpId ? " active" : ""}" data-id="${ep.id}">
      <span class="rail-item-num">${numStr}</span>
      <div>
        <div class="rail-item-title">${esc(ep.title)}</div>
        <div class="rail-item-theme">${esc(ep.theme)}</div>
      </div>
    </div>`;
  }).join("") + (filtered.length > 200 ? `<div class="empty-state">显示前200条，请使用搜索缩小范围</div>` : "");
}

// ── Spine ─────────────────────────────────────────────────────────────────
function renderSpine() {
  const spine = $("#spine");
  const filtered = getFilteredEpisodes();

  // Build hero
  const heroHtml = `<div class="spine-hero">
    <h1>资治通鉴 Visual History</h1>
    <div class="hero-sub">原文、故事、人物命运与历史事件的叙事知识图谱</div>
    <div class="hero-desc">
      从周威烈王二十三年到新莽前夜，把五辑资料转换为可检索、可深链、可追踪人物关系的历史长卷。
      每一讲保留出处，优先展示《资治通鉴》原文或引文块，并接入参考时间线中的人物与事件。
    </div>
    <div class="hero-stats">
      <div class="hero-stat"><span class="hero-stat-n">${db.episodes.length}</span><span class="hero-stat-l">讲</span></div>
      <div class="hero-stat"><span class="hero-stat-n">5</span><span class="hero-stat-l">辑</span></div>
      <div class="hero-stat"><span class="hero-stat-n">${Object.keys(db.themes).length}</span><span class="hero-stat-l">主题</span></div>
      <div class="hero-stat"><span class="hero-stat-n">${Object.keys(db.events).length}</span><span class="hero-stat-l">事件</span></div>
    </div>
  </div>`;

  if (filtered.length === 0) {
    spine.innerHTML = heroHtml + `<div class="empty-state">无匹配内容，请调整筛选条件</div>`;
    return;
  }

  // Group by period
  const byPeriod = groupByPeriod(filtered);
  let html = heroHtml;
  for (const { period, episodes } of byPeriod) {
    html += renderPeriodDivider({ ...period, episodes: episodes.map(e => e.id) });
    html += episodes.map(ep => renderEpisodeCard(ep, ep.id === activeEpId)).join("");
  }
  spine.innerHTML = html;
}

function groupByPeriod(episodes) {
  const periodMap = new Map(db.periods.map(p => [p.id, { period: p, episodes: [] }]));
  for (const ep of episodes) {
    const dyn = dynClass(ep);
    if (periodMap.has(dyn)) periodMap.get(dyn).episodes.push(ep);
    else {
      // fallback: last period
      const last = [...periodMap.values()].at(-1);
      last.episodes.push(ep);
    }
  }
  return [...periodMap.values()].filter(g => g.episodes.length > 0);
}

// ── Filtering ─────────────────────────────────────────────────────────────
function getFilteredEpisodes() {
  return db.episodes.filter(ep => {
    if (activeDynasty && activeDynasty !== "all" && dynClass(ep) !== activeDynasty) return false;
    if (activeTheme && ep.theme !== activeTheme) return false;
    if (activeFigure && !ep.figures.includes(activeFigure)) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return ep.title.toLowerCase().includes(q) ||
             ep.theme.toLowerCase().includes(q) ||
             ep.figures.some(f => f.includes(searchQuery)) ||
             ep.events?.some(v => v.includes(searchQuery)) ||
             ep.original_text?.includes(searchQuery) ||
             ep.period.includes(searchQuery);
    }
    return true;
  });
}

// ── Right panel ───────────────────────────────────────────────────────────
function openRightPanel(epId) {
  activeEpId = epId;
  const ep = db.episodes.find(e => e.id === epId);
  if (!ep) return;

  const idx = db.episodes.indexOf(ep);
  const prevId = idx > 0 ? db.episodes[idx - 1].id : null;
  const nextId = idx < db.episodes.length - 1 ? db.episodes[idx + 1].id : null;

  const panel = $("#right-panel");
  panel.classList.remove("closed");
  panel.innerHTML = renderRightPanel(ep, prevId, nextId, db);

  // Bind panel buttons
  $("#rpanel-close").addEventListener("click", () => {
    panel.classList.add("closed");
    activeEpId = null;
    updateActiveCards();
  });
  $("#rpanel-read").addEventListener("click", () => openInlineReader(epId));
  $("#rpanel-prev")?.addEventListener("click", () => { if (prevId) openRightPanel(prevId); });
  $("#rpanel-next")?.addEventListener("click", () => { if (nextId) openRightPanel(nextId); });

  // Chip clicks in panel
  panel.querySelectorAll(".chip-figure").forEach(el => {
    el.addEventListener("click", () => filterByFigure(el.dataset.figure));
  });
  panel.querySelectorAll(".figure-card").forEach(el => {
    el.addEventListener("click", () => filterByFigure(el.dataset.figure));
  });
  panel.querySelectorAll(".chip-theme").forEach(el => {
    el.addEventListener("click", () => filterByTheme(el.dataset.theme));
  });

  updateActiveCards();
  // Scroll card into view
  const card = document.querySelector(`.episode-card[data-id="${epId}"]`);
  card?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  // Update deep link
  history.replaceState(null, "", `#${epId}`);
}

function updateActiveCards() {
  $$(".episode-card.active").forEach(el => el.classList.remove("active"));
  $$(".rail-item.active").forEach(el => el.classList.remove("active"));
  if (activeEpId) {
    document.querySelector(`.episode-card[data-id="${activeEpId}"]`)?.classList.add("active");
    document.querySelector(`.rail-item[data-id="${activeEpId}"]`)?.classList.add("active");
  }
}

async function openInlineReader(epId) {
  const ep = db.episodes.find(e => e.id === epId);
  const target = $("#inline-reader");
  const button = $("#rpanel-read");
  if (!ep || !target || !button) return;

  if (!target.hidden && target.dataset.loaded === epId) {
    target.hidden = true;
    button.textContent = "在本页显示原文/全文 ↓";
    return;
  }

  target.hidden = false;
  target.dataset.loaded = "";
  target.innerHTML = `<div class="inline-loading"><div class="loading-ring"></div><span>正在加载正文…</span></div>`;
  button.disabled = true;
  button.textContent = "正在加载…";

  try {
    const content = await loadContent(epId, db.contentManifest);
    target.innerHTML = renderInlineReaderContent(ep, content);
    target.dataset.loaded = epId;
    button.textContent = "收起原文/全文 ↑";
    target.scrollIntoView({ behavior: "smooth", block: "nearest" });
  } catch (err) {
    target.innerHTML = `<div class="rpanel-empty">正文加载失败：${esc(err.message)}</div>`;
    button.textContent = "重新加载原文/全文";
  } finally {
    button.disabled = false;
  }
}

// ── Reader ────────────────────────────────────────────────────────────────
async function openReader(epId) {
  const ep = db.episodes.find(e => e.id === epId);
  if (!ep) return;

  const overlay = $("#reader-overlay");
  overlay.classList.add("open");

  const idx = db.episodes.indexOf(ep);
  const prevId = idx > 0 ? db.episodes[idx - 1].id : null;
  const nextId = idx < db.episodes.length - 1 ? db.episodes[idx + 1].id : null;
  const numStr = epNumStr(ep);

  overlay.innerHTML = `
    <div class="reader-header">
      <button class="reader-back-btn" id="reader-close">← 返回</button>
      <span class="reader-ep-label">${esc(numStr)}</span>
      <span class="reader-title">${esc(ep.title)}</span>
      <div class="reader-nav-btns">
        <button class="btn-icon" id="reader-prev" ${prevId ? "" : "disabled"}>← 上一讲</button>
        <button class="btn-icon" id="reader-next" ${nextId ? "" : "disabled"}>下一讲 →</button>
      </div>
    </div>
    <div id="reader-main"><div class="loading-screen"><div class="loading-ring"></div></div></div>`;

  // Bind header buttons
  $("#reader-close").addEventListener("click", () => {
    overlay.classList.remove("open");
    overlay.scrollTop = 0;
  });
  $("#reader-prev")?.addEventListener("click", () => openReader(prevId));
  $("#reader-next")?.addEventListener("click", () => openReader(nextId));

  // Load content
  const content = await loadContent(epId, db.contentManifest);
  const main = $("#reader-main");
  if (main) {
    main.innerHTML = renderReaderContent(ep, content);
  }
  overlay.scrollTop = 0;
  history.replaceState(null, "", `#${epId}`);
}

// ── Search ────────────────────────────────────────────────────────────────
function openSearch() {
  const overlay = $("#search-overlay");
  overlay.innerHTML = `
    <div class="search-box-wrap">
      <button class="search-close" id="search-close">✕</button>
      <input class="search-input" id="search-input" placeholder="搜索讲题、人物、事件、原文…" autocomplete="off" autofocus>
      <div class="search-results" id="search-results">
        <div class="search-hint">输入关键词开始搜索</div>
      </div>
    </div>`;
  overlay.classList.add("open");
  $("#search-close").addEventListener("click", closeSearch);
  overlay.addEventListener("click", e => { if (e.target === overlay) closeSearch(); });
  const input = $("#search-input");
  input.focus();
  input.addEventListener("input", () => {
    const q = input.value.trim();
    renderSearchResults(q);
  });
}

function closeSearch() {
  $("#search-overlay").classList.remove("open");
}

function renderSearchResults(q) {
  const el = $("#search-results");
  if (!q) { el.innerHTML = `<div class="search-hint">输入关键词开始搜索</div>`; return; }
  const results = db.episodes.filter(ep =>
    ep.title.toLowerCase().includes(q.toLowerCase()) ||
    ep.figures.some(f => f.includes(q)) ||
    ep.events?.some(v => v.includes(q)) ||
    ep.original_text?.includes(q) ||
    ep.theme.includes(q) ||
    ep.period.includes(q)
  ).slice(0, 20);
  if (!results.length) { el.innerHTML = `<div class="search-hint">无结果</div>`; return; }
  el.innerHTML = results.map(ep => {
    const numStr = epNumStr(ep);
    return `<div class="search-result-item" data-id="${ep.id}">
      <div class="sri-title">${esc(ep.title)}</div>
      <div class="sri-meta">${esc(numStr)} · ${esc(ep.period)} · ${esc(ep.theme)}</div>
    </div>`;
  }).join("");
  el.querySelectorAll(".search-result-item").forEach(el => {
    el.addEventListener("click", () => {
      closeSearch();
      openRightPanel(el.dataset.id);
      // Scroll spine to card
      const card = document.querySelector(`.episode-card[data-id="${el.dataset.id}"]`);
      card?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  });
}

// ── Filter helpers ────────────────────────────────────────────────────────
function filterByDynasty(dyn) {
  activeDynasty = dyn;
  activeTheme = null;
  activeFigure = null;
  // Update dynasty tabs
  $$(".dynasty-tab").forEach(el => {
    el.classList.toggle("active", el.dataset.dynasty === dyn || (dyn === null && el.dataset.dynasty === "all"));
  });
  renderSpine();
  renderRailList();
}

function filterByTheme(theme) {
  activeTheme = activeTheme === theme ? null : theme;
  $$(".filter-chip").forEach(el => el.classList.toggle("active", el.dataset.theme === activeTheme));
  renderSpine();
  renderRailList();
}

function filterByFigure(figure) {
  activeFigure = activeFigure === figure ? null : figure;
  renderSpine();
  renderRailList();
}

// ── Deep link ─────────────────────────────────────────────────────────────
function handleDeepLink() {
  const hash = location.hash.slice(1);
  if (hash && db.episodes.find(e => e.id === hash)) {
    openRightPanel(hash);
    const card = document.querySelector(`.episode-card[data-id="${hash}"]`);
    card?.scrollIntoView({ block: "center" });
  }
}

// ── Event binding ─────────────────────────────────────────────────────────
function bindEvents() {
  // Dynasty tabs
  document.addEventListener("click", e => {
    const tab = e.target.closest(".dynasty-tab");
    if (tab) {
      filterByDynasty(tab.dataset.dynasty === "all" ? null : tab.dataset.dynasty);
      // Fix active class
      $$(".dynasty-tab").forEach(t => t.classList.remove("active"));
      tab.classList.add("active");
      return;
    }
    // Episode card
    const card = e.target.closest(".episode-card");
    if (card) { openRightPanel(card.dataset.id); return; }
    // Rail item
    const railItem = e.target.closest(".rail-item");
    if (railItem) {
      openRightPanel(railItem.dataset.id);
      const spineCard = document.querySelector(`.episode-card[data-id="${railItem.dataset.id}"]`);
      spineCard?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    // Theme filter chip
    const filterChip = e.target.closest(".filter-chip");
    if (filterChip) { filterByTheme(filterChip.dataset.theme); return; }
    // Chip in spine
    if (e.target.classList.contains("chip-theme") && e.target.dataset.theme) {
      filterByTheme(e.target.dataset.theme); return;
    }
    if (e.target.classList.contains("chip-figure") && e.target.dataset.figure) {
      filterByFigure(e.target.dataset.figure); return;
    }
  });

  // Search button
  document.addEventListener("click", e => {
    if (e.target.closest("#logo-link")) {
      e.preventDefault();
      activeDynasty = null; activeTheme = null; activeFigure = null;
      $$(".dynasty-tab").forEach(t => t.classList.toggle("active", t.dataset.dynasty === "all"));
      renderSpine(); renderRailList();
      $("#spine").scrollTo({ top: 0, behavior: "smooth" });
    }
    if (e.target.closest("#rail-toggle")) {
      $("#left-rail").classList.toggle("collapsed");
    }
    if (e.target.closest("#theme-filter-btn")) {
      $("#rail-filters").style.display =
        $("#rail-filters").style.display === "none" ? "" : "none";
    }
  });

  // Keyboard shortcuts
  document.addEventListener("keydown", e => {
    if (e.key === "/" || (e.key === "k" && (e.metaKey || e.ctrlKey))) {
      e.preventDefault();
      openSearch();
    }
    if (e.key === "Escape") {
      closeSearch();
      $("#reader-overlay").classList.remove("open");
    }
  });

  // Progress bar on spine scroll
  const spine = $("#spine");
  spine.addEventListener("scroll", () => {
    const { scrollTop, scrollHeight, clientHeight } = spine;
    const pct = scrollHeight <= clientHeight ? 0 : (scrollTop / (scrollHeight - clientHeight)) * 100;
    $("#progress-bar").style.width = pct + "%";
  });
}
