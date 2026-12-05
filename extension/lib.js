// Pure logic, no browser APIs, so it can be unit tested in Node.
import { PERSONAS, FRUGAL, ENGINES, REGIONS, DEFAULTS, UPLIFTING, EDU_VIDEOS } from "./data.js";

export const pick = (list, rnd = Math.random) => list[Math.floor(rnd() * list.length)];

const clamp = (v, lo, hi, fallback) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;
};

export function normalize(s = {}) {
  const d = DEFAULTS;
  const engines = {};
  for (const id of Object.keys(ENGINES)) engines[id] = Boolean(s.engines?.[id] ?? d.engines[id]);
  return {
    enabled: Boolean(s.enabled ?? d.enabled),
    sessionsPerDay: clamp(s.sessionsPerDay, 1, 60, d.sessionsPerDay),
    frugalPercent: clamp(s.frugalPercent, 0, 100, d.frugalPercent),
    startHour: clamp(s.startHour, 0, 23, d.startHour),
    endHour: clamp(s.endHour, 0, 24, d.endHour),
    region: REGIONS.includes(s.region) ? s.region : d.region,
    cleanHistory: Boolean(s.cleanHistory ?? d.cleanHistory),
    videoLong: Boolean(s.videoLong ?? d.videoLong),
    videoPositive: Boolean(s.videoPositive ?? d.videoPositive),
    videoWatcher: Boolean(s.videoWatcher ?? d.videoWatcher),
    engines,
  };
}

// Supports windows that cross midnight. Equal start and end means all day.
export function inActiveHours(hour, { startHour, endHour }) {
  if (startHour === endHour) return true;
  return startHour < endHour ? hour >= startHour && hour < endHour : hour >= startHour || hour < endHour;
}

export function activeMinutes({ startHour, endHour }) {
  return (((endHour - startHour + 24) % 24) || 24) * 60;
}

// Exponential gaps look like a person, fixed intervals look like a timer.
export function nextGapMinutes(settings, rnd = Math.random) {
  const mean = activeMinutes(settings) / settings.sessionsPerDay;
  return Math.min(mean * 3, Math.max(2, -Math.log(1 - rnd()) * mean));
}

// A few personas stay active for days. A stable false interest is harder to
// filter out than uniformly random noise.
export function rotatePersonas(cast, now, rnd = Math.random) {
  const kept = (cast ?? []).filter((c) => c.until > now && PERSONAS[c.name]);
  while (kept.length < 3) {
    const free = Object.keys(PERSONAS).filter((n) => !kept.some((c) => c.name === n));
    kept.push({ name: pick(free, rnd), until: now + (4 + rnd() * 10) * 86400000 });
  }
  return kept;
}

export function planSession(settings, cast, blocked = {}, now = Date.now(), rnd = Math.random) {
  const frugal = rnd() * 100 < settings.frugalPercent;
  const persona = frugal ? "bargain hunter" : pick(cast, rnd).name;
  const source = frugal ? FRUGAL : PERSONAS[persona];
  const usable = Object.keys(ENGINES).filter((id) => settings.engines[id] && !(blocked[id] > now));
  const engine = usable.length ? pick(usable, rnd) : null;
  const site = pick(source.sites, rnd);
  const follows = 1 + Math.floor(rnd() * 3);
  if (!engine || rnd() < 0.2) return { persona, engine: null, query: null, url: site, site, follows };

  const shop = ENGINES[engine].kind === "shop";
  let query;
  if (frugal) query = pick(shop ? source.shopTemplates : source.templates, rnd).replace("{p}", pick(source.products, rnd));
  else query = pick(shop ? source.products : source.topics, rnd);
  if (engine === "youtube" && !frugal && settings.videoPositive) query = `${query} ${pick(UPLIFTING, rnd)}`;
  return { persona, engine, query, url: ENGINES[engine].url(query, settings.region, frugal, settings.videoLong), site, follows };
}

// The background video tab: one positive, educational YouTube search at a time.
export function planVideo(settings, rnd = Math.random) {
  const query = pick(EDU_VIDEOS, rnd);
  return { query, url: ENGINES.youtube.url(query, settings.region, false, settings.videoLong) };
}

// Longest stretch of a single video to watch, in minutes.
export const videoCapMinutes = (settings) => (settings.videoLong ? 90 : 30);

// Decides what the background video tab does after a check.
// `now` is what the page reported: null if there is no player yet, otherwise
// { time, duration, ended, ad } in seconds. Returns the next state and how many
// minutes to wait. `next: true` means move on to another video.
export function videoProgress(prev, now, capMinutes) {
  const { stalls = 0, lastTime = -1 } = prev;
  if (!now) return { next: stalls + 1 >= 6, stalls: stalls + 1, lastTime, wait: 0.5 };
  if (now.ad) return { next: false, stalls, lastTime, wait: 0.5 };
  const end = Math.min(now.duration || Infinity, capMinutes * 60);
  if (now.ended || now.time >= end - 2) return { next: true, stalls: 0, lastTime: now.time, wait: 0.5 };
  const moving = now.time > lastTime + 1;
  if (!moving) return { next: false, stalls: stalls + 1, lastTime: now.time, wait: 1 };
  return { next: false, stalls: 0, lastTime: now.time, wait: Math.max(0.5, Math.min(5, (end - now.time) / 60)) };
}

const SITE_HOSTS = new Set(
  [...Object.values(PERSONAS), FRUGAL].flatMap((p) => p.sites).map((u) => bare(new URL(u).hostname))
);
function bare(host) { return host.replace(/^www\./, ""); }

const AD = /\/(aclk|aclick|sspa|pagead|adclick)\b|[?&](gclid|msclkid|gbraid|wbraid|adurl|ad_id|adid|amdata)=/i;
// You are logged in to these sites, so never follow a link that might act on your account.
const ACTION = /(^|[^a-z])(log-?(in|out|off)|sign-?(in|out|up|off)|register|auth|oauth|cart|basket|bag|checkout|buy|bid|purchase|order|orders|pay|payment|account|settings|profile|delete|remove|add|subscribe|unsubscribe|vote|follow|like|share|save|watchlist|wishlist|download|redirect|redir|out|go|goto|click)([^a-z]|$)/i;
const FILE = /\.(zip|exe|msi|dmg|pkg|apk|pdf|docx?|xlsx?|iso|rar|7z|bat|ps1|jar|xpi|crx)$/i;

// On search engines: only known sites from data.js. Elsewhere: only the same site.
export function isSafeLink(href, currentUrl, engineId = null) {
  let url, cur;
  try { url = new URL(href); cur = new URL(currentUrl); } catch { return false; }
  if (url.protocol !== "https:" || url.username || url.port) return false;
  if (AD.test(url.pathname + url.search)) return false;
  const here = bare(url.hostname) === bare(cur.hostname);
  const engine = ENGINES[engineId];
  if (engineId === "youtube" && here) return url.pathname === "/watch";
  // Product pages are safe to view, and their titles often contain words like "bag".
  if (engine?.kind === "shop") return here && engine.item.test(url.pathname);
  if (FILE.test(url.pathname) || ACTION.test(url.pathname + url.search)) return false;
  if (here && url.pathname === cur.pathname) return false;
  if (engine?.kind === "search" && here) return false;
  return here ? url.pathname.length > 1 : engine?.kind === "search" && SITE_HOSTS.has(bare(url.hostname));
}

// We never try to get past a bot check, we just leave that site alone for a day.
export function looksBlocked(url, title = "") {
  return /\/sorry\/|captcha|\/blocked|\/challenge|\/checkpoint\/|splashui/i.test(url) ||
    /captcha|robot|unusual traffic|access denied|just a moment|pardon our interruption/i.test(title);
}
