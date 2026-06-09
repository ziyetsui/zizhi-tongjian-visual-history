/**
 * Rendering helpers — pure functions returning HTML strings or DOM nodes.
 */

export function dynClass(ep) {
  return ep.eraId || "zhanguo";
}

export const ERA_COLORS = {
  zhanguo: "#8b4e3e",
  qin: "#3f4a5a",
  "western-han": "#b23a2f",
  xin: "#6a5a8a",
};

export const ERA_LABELS = {
  zhanguo: "战国",
  qin: "秦与楚汉",
  "western-han": "西汉",
  xin: "新莽",
};

export function renderChips(figures = [], themes = [], onFigure, onTheme) {
  const parts = [];
  for (const t of themes.slice(0, 2)) {
    parts.push(`<span class="chip chip-theme" data-theme="${esc(t)}">${esc(t)}</span>`);
  }
  for (const f of figures.slice(0, 4)) {
    parts.push(`<span class="chip chip-figure" data-figure="${esc(f)}">${esc(f)}</span>`);
  }
  return parts.join("");
}

export function renderEpisodeCard(ep, active = false) {
  const dyn = dynClass(ep);
  const numStr = `${ep.volumeShort || ep.volumeIdx + 1}·${String(ep.num).padStart(3, "0")}`;
  const eventText = (ep.events || []).slice(0, 2).join(" / ");
  const originalBadge = ep.originalBlockCount
    ? `<span class="ep-source-badge">${ep.originalBlockCount} 段原文</span>`
    : `<span class="ep-source-badge muted">待补原文</span>`;
  return `<div class="episode-card${active ? " active" : ""}" data-id="${ep.id}" data-dynasty="${dyn}" style="--dyn-color:${ERA_COLORS[dyn] || "#8b4e3e"}">
    <div class="ep-number-col">
      <span class="ep-num">${esc(numStr)}</span>
      <span class="ep-dyn-dot"></span>
    </div>
    <div class="ep-content-col">
      <div class="ep-title">${esc(ep.title)}</div>
      <div class="ep-meta">
        <span class="ep-period">${esc(ep.period)}</span>
        <span class="chip chip-theme">${esc(ep.theme)}</span>
        ${originalBadge}
      </div>
      <div class="ep-insight">${esc(ep.key_insight)}</div>
      ${eventText ? `<div class="ep-events">${esc(eventText)}</div>` : ""}
    </div>
  </div>`;
}

export function renderPeriodDivider(period) {
  const epCount = period.episodes.length;
  return `<div class="period-divider" data-dynasty="${period.id}" style="--dyn-color:${period.color}" id="period-${period.id}">
    <span class="period-divider-label">${esc(period.label)}</span>
    <span class="period-divider-range">${esc(period.range)}</span>
    <span class="period-divider-count">${epCount} 讲</span>
  </div>`;
}

export function renderRightPanel(ep, prevId, nextId, db) {
  const dyn = dynClass(ep);
  const numStr = `${ep.volume} · 第${ep.num}讲`;
  const origBlock = ep.original_text
    ? `<div class="rpanel-section-title">原文节选</div>
       <div class="rpanel-original">${esc(ep.original_text)}</div>`
    : `<div class="rpanel-empty">这一讲还没有识别到明确的原文块，可在阅读全文里查看上下文。</div>`;
  const figureCards = (ep.figures || []).slice(0, 8).map((name) => {
    const fig = db?.figures?.[name];
    const avatar = fig?.image
      ? `<img src="${esc(fig.image)}" alt="${esc(name)}">`
      : `<span>${esc(name.slice(0, 1))}</span>`;
    return `<button class="figure-card" data-figure="${esc(name)}">
      <span class="figure-avatar">${avatar}</span>
      <span class="figure-copy">
        <strong>${esc(name)}</strong>
        <em>${esc(fig?.role || "资料人物")}</em>
      </span>
    </button>`;
  }).join("");
  const eventCards = (ep.eventIds || []).map((id) => {
    const event = db?.events?.[id];
    if (!event) return "";
    return `<div class="event-card" data-event="${esc(id)}">
      <div class="event-title">${esc(event.title)}</div>
      <div class="event-year">${event.year ? esc(formatYear(event.year)) : "时间待考"}</div>
      <p>${esc(event.narrative || "")}</p>
    </div>`;
  }).join("");
  const related = relatedFigureList(ep, db);
  const primaryFigure = ep.figures?.[0] ? db?.figures?.[ep.figures[0]] : null;

  return `<div class="rpanel-inner" data-dynasty="${dyn}" style="--dyn-color:${ERA_COLORS[dyn] || "#8b4e3e"}">
    <button class="rpanel-close" id="rpanel-close">✕</button>
    <div class="rpanel-ep-num">${esc(numStr)} · ${esc(ep.volume)}</div>
    <div class="rpanel-title">${esc(ep.title)}</div>
    <div class="rpanel-period">${esc(ERA_LABELS[dyn] || dyn)} · ${esc(ep.period)}</div>
    <div class="rpanel-section-title">核心洞见</div>
    <div class="rpanel-insight">${esc(ep.key_insight)}</div>
    ${origBlock}
    <div class="rpanel-section-title">历史人物</div>
    <div class="figure-grid">${figureCards || `<div class="rpanel-empty">暂无人物识别结果。</div>`}</div>
    ${primaryFigure?.fate ? `<div class="rpanel-section-title">人物命运</div><div class="fate-note">${esc(primaryFigure.name)}：${esc(primaryFigure.fate)}</div>` : ""}
    ${related ? `<div class="rpanel-section-title">周边人物</div><div class="rpanel-chips">${related}</div>` : ""}
    <div class="rpanel-section-title">相关事件</div>
    ${eventCards || `<div class="rpanel-empty">暂无匹配到参考事件，可后续人工补链。</div>`}
    <div class="rpanel-section-title">主题</div>
    <div class="rpanel-chips"><span class="chip chip-theme">${esc(ep.theme)}</span></div>
    <div class="source-ref">来源：${esc(ep.sourceRef)}</div>
    <button class="rpanel-read-btn" id="rpanel-read">在本页显示原文/全文 ↓</button>
    <div class="inline-reader" id="inline-reader" hidden></div>
    <div class="rpanel-nav">
      <button id="rpanel-prev" ${prevId ? "" : "disabled"}>← 上一讲</button>
      <button id="rpanel-next" ${nextId ? "" : "disabled"}>下一讲 →</button>
    </div>
  </div>`;
}

export function renderInlineReaderContent(ep, content) {
  const dyn = dynClass(ep);
  const html = markdownToHtml(content || "（内容加载中…）");
  const origSection = ep.original_text
    ? `<div class="inline-original"><div class="inline-label">原文节选</div>${esc(ep.original_text)}</div>`
    : "";

  return `<div class="inline-reader-body" data-dynasty="${dyn}">
    <div class="inline-reader-head">
      <div>
        <div class="inline-label">当前页全文</div>
        <h3>${esc(ep.title)}</h3>
      </div>
      <span>${esc(ERA_LABELS[dyn] || dyn)}</span>
    </div>
    ${origSection}
    <div class="inline-content">${html}</div>
  </div>`;
}

export function renderReaderContent(ep, content) {
  const dyn = dynClass(ep);
  const numStr = `${ep.volume} · 第${ep.num}讲`;

  // Convert markdown-ish content to basic HTML
  let html = markdownToHtml(content || "（内容加载中…）");

  // Highlight original text blocks
  html = html.replace(
    /原文[：:]([\s\S]*?)(?=<h[3-6]|$)/g,
    `<div class="original-block"><div class="orig-label">原文</div><p>$1</p></div>`
  );

  const origSection = ep.original_text
    ? `<div class="original-block"><div class="orig-label">资治通鉴 原文节选</div><p>${esc(ep.original_text)}</p></div>`
    : "";

  return `
    <div class="reader-body">
      <h1>${esc(ep.title)}</h1>
      <div class="reader-period">${esc(ERA_LABELS[dyn] || dyn)} · ${esc(ep.period)} · ${esc(ep.volume)}</div>
      <div class="reader-chips">
        <span class="chip chip-theme">${esc(ep.theme)}</span>
        ${ep.figures.map(f => `<span class="chip chip-figure">${esc(f)}</span>`).join("")}
        ${(ep.events || []).map(v => `<span class="chip chip-event">${esc(v)}</span>`).join("")}
      </div>
      ${origSection}
      <hr class="reader-divider">
      <div class="reader-content">${html}</div>
    </div>`;
}

// Simple markdown → HTML converter (headings, paragraphs)
function markdownToHtml(text) {
  const lines = text.split("\n");
  const out = [];
  let inPara = false;
  let inQuote = false;

  const flush = () => { if (inPara) { out.push("</p>"); inPara = false; } };
  const flushQuote = () => { if (inQuote) { out.push("</blockquote>"); inQuote = false; } };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { flush(); flushQuote(); continue; }
    if (line.startsWith(">")) {
      flush();
      if (!inQuote) { out.push("<blockquote>"); inQuote = true; }
      out.push(`<p>${esc(line.replace(/^>\s?/, ""))}</p>`);
    }
    else if (line.startsWith("######")) { flush(); flushQuote(); out.push(`<h6>${esc(line.slice(6).trim())}</h6>`); }
    else if (line.startsWith("#####")) { flush(); flushQuote(); out.push(`<h5>${esc(line.slice(5).trim())}</h5>`); }
    else if (line.startsWith("####")) { flush(); flushQuote(); out.push(`<h4>${esc(line.slice(4).trim())}</h4>`); }
    else if (line.startsWith("###")) { flush(); flushQuote(); out.push(`<h3>${esc(line.slice(3).trim())}</h3>`); }
    else if (line.startsWith("##")) { flush(); flushQuote(); out.push(`<h3>${esc(line.slice(2).trim())}</h3>`); }
    else if (line.startsWith("#")) { flush(); flushQuote(); out.push(`<h4>${esc(line.slice(1).trim())}</h4>`); }
    else {
      flushQuote();
      if (!inPara) { out.push("<p>"); inPara = true; }
      else out.push(" ");
      out.push(esc(line));
    }
  }
  flush();
  flushQuote();
  return out.join("");
}

function relatedFigureList(ep, db) {
  const names = new Set(ep.figures || []);
  const related = [];
  for (const name of names) {
    const fig = db?.figures?.[name];
    for (const item of fig?.related || []) {
      if (!names.has(item.name)) related.push(item);
    }
  }
  return related
    .sort((a, b) => b.count - a.count)
    .slice(0, 8)
    .map((item) => `<span class="chip chip-figure" data-figure="${esc(item.name)}">${esc(item.name)} · ${item.count}</span>`)
    .join("");
}

function formatYear(year) {
  const n = Number(year);
  if (!Number.isFinite(n)) return String(year);
  if (n < 0) return `前 ${Math.abs(n)}`;
  return `${n}`;
}

export function esc(s) {
  if (s == null) return "";
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
