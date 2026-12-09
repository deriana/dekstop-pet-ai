#!/usr/bin/env node
/**
 * Cross-platform Content Lookup Bridge for Ruriru Companion (Windows / Linux / macOS).
 *
 * Designed to minimize internet requests:
 *   1. Cleans messy OS/media titles offline first (regex normalizer).
 *   2. Rejects short/junk keywords (< 3 chars) before touching the network.
 *   3. Checks local JSON cache (30-day TTL for hits, 24-hour negative cache for misses).
 *   4. Only queries sources explicitly allowed by user settings.
 *
 * Commands:
 *   normalize "<rawTitle>" [category]
 *   lookup <category> "<title>" [--sources jikan,wikipedia] [--cache /path/to/cache.json] [--cache-only]
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

const ALLOWED_COMMANDS = new Set(["normalize", "lookup"]);
const ALLOWED_CATEGORIES = new Set(["anime", "game", "music", "general"]);

const HIT_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const MISS_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours (negative cache)

const USER_AGENT = "RuriruCompanion/0.1 (local-desktop-pet)";

function out(obj, exitCode = 0) {
  process.stdout.write(JSON.stringify(obj) + "\n");
  process.exit(exitCode);
}

// ============================================================================
// OFFLINE KEYWORD NORMALIZER
// ============================================================================

const GAME_ALIASES = {
  yuanshen: "Genshin Impact",
  genshinimpact: "Genshin Impact",
  starrail: "Honkai: Star Rail",
  zenlesszonezero: "Zenless Zone Zero",
  "valorant-win64-shipping": "VALORANT",
  bh3: "Honkai Impact 3rd",
  cs2: "Counter-Strike 2",
  eldenring: "Elden Ring",
};

function normalizeKeyword(rawTitle, category = "general") {
  let s = String(rawTitle || "").trim();
  if (!s) return "";

  // 1. Strip common player / browser window suffixes
  s = s.replace(
    /\s*[-–—|]\s*(mpv|VLC media player|Mozilla Firefox|Google Chrome|Chromium|Brave|Microsoft Edge|Spotify)$/i,
    ""
  );

  // 2. Strip file extensions
  s = s.replace(/\.(mkv|mp4|avi|webm|mov|mp3|flac|wav|ogg|exe)$/i, "");

  if (category === "anime" || category === "general") {
    // Strip fansub/hash/resolution tags in [...] and (...)
    s = s.replace(/\[[^\]]*\]/g, " ");
    s = s.replace(/\([^)]*(1080p|720p|480p|x264|x265|hevc|aac|flac|web|bd|dvd|official|lyrics|mv|audio)[^)]*\)/gi, " ");
    // Strip trailing episode numbers: "- 03", "- 03v2", "Episode 12", "Ep 5", "S01E02"
    s = s.replace(/\s*(?:[-–—]\s*\d+(?:v\d+)?|\b(?:ep(?:isode)?\.?\s*\d+|s\d+e\d+))\s*$/i, "");
  }

  if (category === "game") {
    s = s.replace(/[-_](Win64|Win32|Shipping|x64|x86)+/gi, " ");
    const aliasKey = s.toLowerCase().replace(/[^a-z0-9-]/g, "");
    if (GAME_ALIASES[aliasKey]) return GAME_ALIASES[aliasKey];
  }

  if (category === "music") {
    s = s.replace(/\[[^\]]*(lyrics|official|mv|audio|hd|4k)[^\]]*\]/gi, " ");
    s = s.replace(/\([^)]*(official|music video|lyric|audio|visualizer|feat\.[^)]*)[^)]*\)/gi, " ");
  }

  // Collapse whitespace & trailing punctuation
  s = s.replace(/[_]+/g, " ").replace(/\s+/g, " ").replace(/^[-–—:\s]+|[-–—:\s]+$/g, "");
  return s.trim();
}

// ============================================================================
// LOCAL CACHE (Minimizes internet hits)
// ============================================================================

function defaultCachePath() {
  const xdg = process.env.XDG_CACHE_HOME;
  const base = xdg && xdg.length > 0 ? xdg : join(homedir(), ".cache");
  return join(base, "ruriru", "lookup-cache.json");
}

function loadCache(cachePath) {
  try {
    if (!existsSync(cachePath)) return {};
    const parsed = JSON.parse(readFileSync(cachePath, "utf8"));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveCache(cachePath, cacheObj) {
  try {
    mkdirSync(dirname(cachePath), { recursive: true });
    writeFileSync(cachePath, JSON.stringify(cacheObj, null, 2), "utf8");
  } catch {
    // Non-fatal if cache write fails
  }
}

function truncateText(text, maxLen = 360) {
  const clean = String(text || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  return clean.slice(0, maxLen - 1).trimEnd() + "…";
}

// ============================================================================
// SOURCE FETCHERS (Free, no-API-key)
// ============================================================================

async function fetchJson(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "application/json",
        ...(options.headers || {}),
      },
    });
    if (!res.ok) throw new Error(`http_${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function queryJikan(keyword) {
  const url = `https://api.jikan.moe/v4/anime?q=${encodeURIComponent(keyword)}&limit=1&sfw=true`;
  const json = await fetchJson(url);
  const item = json?.data?.[0];
  if (!item) return null;
  return {
    source: "jikan",
    title: item.title || item.title_english || keyword,
    summary: truncateText(item.synopsis || ""),
    tags: Array.isArray(item.genres) ? item.genres.map((g) => g.name).slice(0, 4) : [],
    url: item.url || "",
  };
}

async function queryAnilist(keyword) {
  const query = `
    query ($search: String) {
      Media(search: $search, type: ANIME) {
        title { romaji english }
        description(asHtml: false)
        genres
        siteUrl
      }
    }
  `;
  const json = await fetchJson("https://graphql.anilist.co", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables: { search: keyword } }),
  });
  const item = json?.data?.Media;
  if (!item) return null;
  return {
    source: "anilist",
    title: item.title?.english || item.title?.romaji || keyword,
    summary: truncateText(item.description || ""),
    tags: Array.isArray(item.genres) ? item.genres.slice(0, 4) : [],
    url: item.siteUrl || "",
  };
}

async function querySteam(keyword) {
  const url = `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(keyword)}&l=english&cc=US`;
  const json = await fetchJson(url);
  const item = json?.items?.[0];
  if (!item) return null;
  return {
    source: "steam",
    title: item.name || keyword,
    summary: `Steam game (${item.name})`,
    tags: [],
    url: item.id ? `https://store.steampowered.com/app/${item.id}` : "",
  };
}

async function queryMusicBrainz(keyword) {
  const url = `https://musicbrainz.org/ws/2/recording/?query=${encodeURIComponent(keyword)}&fmt=json&limit=1`;
  const json = await fetchJson(url);
  const item = json?.recordings?.[0];
  if (!item) return null;
  const artist = item["artist-credit"]?.[0]?.name || "";
  const release = item.releases?.[0]?.title || "";
  return {
    source: "musicbrainz",
    title: artist ? `${artist} - ${item.title}` : item.title || keyword,
    summary: release ? `Track on release "${release}".` : "Music recording.",
    tags: [],
    url: item.id ? `https://musicbrainz.org/recording/${item.id}` : "",
  };
}

async function queryWikipedia(keyword) {
  for (const lang of ["id", "en"]) {
    try {
      const searchUrl = `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(keyword)}&srlimit=1&format=json`;
      const searchJson = await fetchJson(searchUrl);
      const hitTitle = searchJson?.query?.search?.[0]?.title;
      const targetTitle = hitTitle || keyword;
      const slug = encodeURIComponent(targetTitle.replace(/\s+/g, "_"));
      const summaryUrl = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${slug}`;
      const json = await fetchJson(summaryUrl);
      if (!json?.extract || json.type === "disambiguation") continue;
      return {
        source: `wikipedia-${lang}`,
        title: json.title || targetTitle,
        summary: truncateText(json.extract),
        tags: [],
        url: json.content_urls?.desktop?.page || "",
      };
    } catch {
      // Try next language
    }
  }
  return null;
}

function extractByPath(obj, dotPath) {
  if (!dotPath || !obj) return null;
  let cur = obj;
  for (const seg of dotPath.split(".")) {
    if (cur == null) return null;
    cur = Array.isArray(cur) ? cur[Number(seg)] : cur[seg];
  }
  return cur;
}

async function queryCustomUrl(urlTemplate, keyword, responsePath = "", sourceName = "custom") {
  if (!urlTemplate || (!urlTemplate.startsWith("https://") && !urlTemplate.startsWith("http://"))) {
    throw new Error("invalid_custom_url");
  }
  const finalUrl = urlTemplate.includes("{query}")
    ? urlTemplate.replaceAll("{query}", encodeURIComponent(keyword))
    : `${urlTemplate}${urlTemplate.includes("?") ? "&" : "?"}q=${encodeURIComponent(keyword)}`;

  const json = await fetchJson(finalUrl);
  const extracted = responsePath ? extractByPath(json, responsePath) : json;
  if (extracted == null) return null;
  const summaryText =
    typeof extracted === "string" ? extracted : JSON.stringify(extracted);
  return {
    source: sourceName,
    title: keyword,
    summary: truncateText(summaryText, 500),
    tags: [],
    url: finalUrl,
  };
}

const SOURCE_RUNNERS = {
  jikan: queryJikan,
  anilist: queryAnilist,
  steam: querySteam,
  musicbrainz: queryMusicBrainz,
  wikipedia: queryWikipedia,
};

// ============================================================================
// MAIN
// ============================================================================

function parseArgs(argv) {
  const args = argv.slice(2);
  let sources = [];
  let cachePath = defaultCachePath();
  let cacheOnly = false;
  let customUrl = "";
  let responsePath = "";
  let customEndpointsPath = "";
  const positional = [];

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--sources" && i + 1 < args.length) {
      sources = args[++i]
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter((s) => s && s !== "none");
    } else if (a === "--cache" && i + 1 < args.length) {
      cachePath = args[++i];
    } else if (a === "--custom-url" && i + 1 < args.length) {
      customUrl = args[++i];
    } else if (a === "--response-path" && i + 1 < args.length) {
      responsePath = args[++i];
    } else if (a === "--custom-endpoints" && i + 1 < args.length) {
      customEndpointsPath = args[++i];
    } else if (a === "--cache-only") {
      cacheOnly = true;
    } else {
      positional.push(a);
    }
  }

  return {
    cmd: (positional[0] || "").trim().toLowerCase(),
    arg1: positional[1] || "",
    arg2: positional[2] || "",
    sources,
    cachePath,
    cacheOnly,
    customUrl,
    responsePath,
    customEndpointsPath,
  };
}

async function main() {
  const {
    cmd,
    arg1,
    arg2,
    sources,
    cachePath,
    cacheOnly,
    customUrl,
    responsePath,
    customEndpointsPath,
  } = parseArgs(process.argv);
  if (!ALLOWED_COMMANDS.has(cmd)) {
    return out(
      { ok: false, error: "command_not_allowed", allowed: Array.from(ALLOWED_COMMANDS) },
      1
    );
  }

  if (cmd === "normalize") {
    const category = ALLOWED_CATEGORIES.has(arg2.toLowerCase()) ? arg2.toLowerCase() : "general";
    const keyword = normalizeKeyword(arg1, category);
    return out({ ok: true, category, raw: arg1, keyword });
  }

  // lookup <category> "<title>" — category can be built-in or a custom category like "resep"
  const category = arg1.trim().toLowerCase();
  if (!category || !/^[a-z0-9_-]+$/.test(category)) {
    return out({ ok: false, error: "invalid_category" }, 1);
  }

  const keyword = normalizeKeyword(arg2, category);
  if (keyword.length < 3) {
    return out({ ok: false, error: "keyword_too_short", keyword });
  }

  const cacheKey = `${category}:${keyword.toLowerCase()}`;
  const cache = loadCache(cachePath);
  const now = Date.now();
  const cachedEntry = cache[cacheKey];

  if (cachedEntry) {
    const ttl = cachedEntry.found ? HIT_TTL_MS : MISS_TTL_MS;
    if (now - (cachedEntry.fetchedAt || 0) < ttl) {
      return out({
        ok: true,
        cached: true,
        cacheHit: true,
        category,
        keyword,
        found: Boolean(cachedEntry.found),
        result: cachedEntry.result || null,
      });
    }
  }

  if (cacheOnly) {
    return out({
      ok: true,
      cached: false,
      cacheOnly: true,
      category,
      keyword,
      found: false,
      result: null,
    });
  }

  let customEndpoints = [];
  if (customEndpointsPath && existsSync(customEndpointsPath)) {
    try {
      const parsed = JSON.parse(readFileSync(customEndpointsPath, "utf8"));
      if (Array.isArray(parsed)) {
        customEndpoints = parsed.filter(
          (e) => e && e.enabled !== false && String(e.category || "").toLowerCase() === category
        );
      }
    } catch {
      // Ignore malformed custom endpoints file
    }
  }

  if (sources.length === 0 && !customUrl && customEndpoints.length === 0) {
    return out({ ok: false, error: "no_allowed_sources", category, keyword }, 1);
  }

  let result = null;
  if (customUrl) {
    try {
      result = await queryCustomUrl(customUrl, keyword, responsePath, "custom-url");
    } catch {
      result = null;
    }
  }
  if (!result) {
    for (const ep of customEndpoints) {
      try {
        result = await queryCustomUrl(ep.urlTemplate, keyword, ep.responsePath || "", ep.id || ep.name || "custom");
        if (result) break;
      } catch {
        // Try next custom endpoint
      }
    }
  }
  if (!result) {
    for (const src of sources) {
      const fn = SOURCE_RUNNERS[src];
      if (!fn) continue;
      try {
        result = await fn(keyword);
        if (result) break;
      } catch {
        // Try next allowed source
      }
    }
  }

  cache[cacheKey] = {
    found: Boolean(result),
    fetchedAt: now,
    result,
  };
  saveCache(cachePath, cache);

  return out({
    ok: true,
    cached: false,
    cacheHit: false,
    category,
    keyword,
    found: Boolean(result),
    result,
  });
}

main();
