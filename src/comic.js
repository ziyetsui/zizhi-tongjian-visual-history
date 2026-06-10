/**
 * Comic reader entry point.
 */

import { loadIndex, loadContent } from "./loader.js";
import { renderComicReader, esc } from "./render.js";

const root = document.querySelector("#comic-root");
const backLink = document.querySelector("#comic-back-link");

(async function bootComic() {
  let db;
  try {
    db = await loadIndex();
  } catch (err) {
    root.innerHTML = `<div class="comic-error">加载失败：${esc(err.message)}</div>`;
    return;
  }

  const params = new URLSearchParams(location.search);
  const requestedId = params.get("id") || location.hash.slice(1);
  const ep = db.episodes.find(item => item.id === requestedId) || db.episodes[0];
  if (!ep) {
    root.innerHTML = `<div class="comic-error">没有找到可阅读的内容。</div>`;
    return;
  }

  document.title = `${ep.title} — 漫画读原文`;
  backLink.href = `index.html#${encodeURIComponent(ep.id)}`;

  const idx = db.episodes.indexOf(ep);
  const prevId = idx > 0 ? db.episodes[idx - 1].id : null;
  const nextId = idx < db.episodes.length - 1 ? db.episodes[idx + 1].id : null;

  let content = "";
  try {
    content = await loadContent(ep.id, db.contentManifest);
  } catch (err) {
    content = "";
  }

  root.innerHTML = renderComicReader(ep, prevId, nextId, db, content);

  document.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft" && prevId) location.href = `comic.html?id=${encodeURIComponent(prevId)}`;
    if (event.key === "ArrowRight" && nextId) location.href = `comic.html?id=${encodeURIComponent(nextId)}`;
    if (event.key === "Escape") location.href = `index.html#${encodeURIComponent(ep.id)}`;
  });
})();
