/**
 * Data loader — fetches index JSON; loads full content lazily by chunk.
 */

const CACHE = new Map();

async function fetchJSON(url) {
  if (CACHE.has(url)) return CACHE.get(url);
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Failed to fetch ${url}: ${r.status}`);
  const data = await r.json();
  CACHE.set(url, data);
  return data;
}

export async function loadIndex() {
  const [epsData, periodsData, themesData, figuresData, eventsData, manifest] = await Promise.all([
    fetchJSON("data/episodes-index.json"),
    fetchJSON("data/periods.json"),
    fetchJSON("data/themes.json"),
    fetchJSON("data/figures.json"),
    fetchJSON("data/events.json"),
    fetchJSON("data/content-manifest.json"),
  ]);
  return {
    episodes: epsData.episodes,
    periods: periodsData.periods,
    themes: themesData.themes,
    figures: figuresData.figures,
    events: eventsData.events,
    contentManifest: manifest.chunks,
  };
}

// Lazy content: load a chunk containing the given episode id
const loadedChunks = new Set();
const contentMap = new Map();

export async function loadContent(episodeId, manifest) {
  if (contentMap.has(episodeId)) return contentMap.get(episodeId);

  const chunk = manifest.find(c => c.ids.includes(episodeId));
  if (!chunk) return null;

  if (!loadedChunks.has(chunk.file)) {
    const data = await fetchJSON(`data/${chunk.file}`);
    for (const ep of data.episodes) {
      contentMap.set(ep.id, ep.full_content);
    }
    loadedChunks.add(chunk.file);
  }
  return contentMap.get(episodeId) || null;
}
