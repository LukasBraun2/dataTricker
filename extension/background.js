import { ENGINES } from "./data.js";
import { normalize, inActiveHours, nextGapMinutes, rotatePersonas, planSession, planVideo, videoCapMinutes, videoProgress, isSafeLink, looksBlocked, pick } from "./lib.js";

const api = globalThis.browser ?? globalThis.chrome;
const ALARM = "tick";
const VIDEO = "video";
const DAY = 86400000;

// The worker can be killed between steps, so all state lives in storage and every
// step is driven by an alarm. Session storage is wiped on browser restart, which
// matters because tab ids are reused after one.
const getSettings = async () => normalize((await api.storage.local.get("settings")).settings);
const getSession = async () => (await api.storage.session.get("session")).session ?? null;
const setSession = (session) => api.storage.session.set({ session });
const schedule = (minutes) => api.alarms.create(ALARM, { delayInMinutes: Math.max(0.5, minutes) });
const dwell = () => schedule(0.5 + Math.random() * 1.2);
const getVideo = async () => (await api.storage.session.get("video")).video ?? null;
const setVideo = (video) => api.storage.session.set({ video });
const scheduleVideo = (minutes) => api.alarms.create(VIDEO, { delayInMinutes: Math.max(0.5, minutes) });
const videoOn = (s) => s.enabled && s.videoWatcher;

async function firstWindow() {
  const windows = await api.windows.getAll({ windowTypes: ["normal"] });
  return windows.find((w) => !w.incognito);
}

// Only forget pages that you had never visited yourself.
async function forget(urls, since) {
  if (!(await getSettings()).cleanHistory) return;
  for (const url of urls) {
    const visits = await api.history.getVisits({ url }).catch(() => []);
    if (visits.length && visits.every((v) => v.visitTime >= since)) await api.history.deleteUrl({ url }).catch(() => {});
  }
}

async function log(entry) {
  const { log = [] } = await api.storage.local.get("log");
  await api.storage.local.set({ log: [{ at: Date.now(), ...entry }, ...log].slice(0, 200) });
}

async function today() {
  const date = new Date().toDateString();
  const { count } = await api.storage.local.get("count");
  return count?.date === date ? count : { date, n: 0 };
}

async function startSession(settings) {
  const now = Date.now();
  const { cast, blocked = {} } = await api.storage.local.get(["cast", "blocked"]);
  const newCast = rotatePersonas(cast, now);
  const plan = planSession(settings, newCast, blocked, now);

  const win = await firstWindow();
  if (!win) return schedule(5);

  const tab = await api.tabs.create({ windowId: win.id, active: false, url: "about:blank" });
  // Save before navigating so the tab is always tracked and its history is recorded.
  await setSession({ ...plan, tabId: tab.id, startedAt: now, onEngine: plan.engine, usedSite: plan.engine === null, urls: [] });
  await api.tabs.update(tab.id, { muted: true });
  await api.tabs.update(tab.id, { url: plan.url });

  const count = await today();
  await api.storage.local.set({ cast: newCast, count: { ...count, n: count.n + 1 } });
  await log({ persona: plan.persona, text: plan.query ? `${ENGINES[plan.engine].label}: ${plan.query}` : plan.url });
  await dwell();
}

// Runs inside the page. Must be self-contained.
function readPage() {
  const AD_BOX = "#tads,#tadsb,#bottomads,[data-text-ad],.b_ad,.AdHolder,[data-component-type='sp-sponsored-result'],[aria-label*='ponsored'],[id^='google_ads'],ins.adsbygoogle,ytd-ad-slot-renderer";
  window.scrollBy({ top: window.innerHeight * (0.5 + Math.random() * 2), behavior: "smooth" });
  return [...document.querySelectorAll("a[href]")]
    .filter((a) => !a.closest(AD_BOX) && !/sponsored/.test(a.rel) && !a.hasAttribute("download"))
    // Skip hidden template links and bot traps that a person could never click.
    .filter((a) => a.getClientRects().length && getComputedStyle(a).visibility !== "hidden")
    .map((a) => a.href)
    .slice(0, 1000);
}

async function step(session) {
  let tab;
  try { tab = await api.tabs.get(session.tabId); } catch { return endSession(session, false); }
  // You clicked on the decoy tab, so it is yours now.
  if (tab.active) return endSession(session, false);

  if (looksBlocked(tab.url ?? "", tab.title)) {
    if (session.onEngine) {
      const { blocked = {} } = await api.storage.local.get("blocked");
      await api.storage.local.set({ blocked: { ...blocked, [session.onEngine]: Date.now() + DAY } });
      await log({ persona: session.persona, text: `${ENGINES[session.onEngine].label} showed a bot check. Skipping it for 24h.` });
    }
    return endSession(session, true);
  }
  if (session.follows <= 0) return endSession(session, true);

  let links = [];
  try {
    const [res] = await api.scripting.executeScript({ target: { tabId: tab.id }, func: readPage });
    links = (res?.result ?? []).filter((h) => isSafeLink(h, tab.url, session.onEngine));
  } catch { /* error page or missing host permission */ }

  let next = links.length ? pick(links.slice(0, 25)) : null;
  if (!next && !session.usedSite) {
    next = session.site;
    session.usedSite = true;
  }
  if (!next) return endSession(session, true);

  // Once we leave the results page, the ordinary same-site rules apply.
  const engine = ENGINES[session.onEngine];
  const { region, videoLong } = await getSettings();
  const nextUrl = new URL(next);
  if (engine && nextUrl.hostname !== engine.host(region)) session.onEngine = null;
  session.follows -= 1;
  // tabs.onUpdated also writes urls, so re-read them rather than overwrite.
  session.urls = (await getSession())?.urls ?? session.urls;
  await setSession(session);
  try {
    // Navigating from inside the page sends a normal referrer.
    await api.scripting.executeScript({ target: { tabId: tab.id }, func: (u) => location.assign(u), args: [next] });
  } catch {
    await api.tabs.update(tab.id, { url: next });
  }
  await log({ persona: session.persona, text: next });
  // A YouTube decoy that lands on a video stays to watch a good part of it.
  if (session.engine === "youtube" && nextUrl.pathname === "/watch" && videoLong) await schedule(5 + Math.random() * 15);
  else await dwell();
}

async function endSession(session, closeTab) {
  const urls = (await getSession())?.urls ?? [];
  if (closeTab) await api.tabs.remove(session.tabId).catch(() => {});
  const settings = await getSettings();
  await forget(urls, session.startedAt);
  await api.storage.session.remove("session");
  if (settings.enabled) await schedule(nextGapMinutes(settings));
}

async function tick(force = false) {
  const settings = await getSettings();
  const session = await getSession();
  if (!settings.enabled) {
    await api.alarms.clear(ALARM);
    if (session) await endSession(session, true);
    return;
  }
  if (session) return step(session);
  const count = await today();
  if (!force && (!inActiveHours(new Date().getHours(), settings) || count.n >= settings.sessionsPerDay)) return schedule(15);
  await startSession(settings);
}

// ---- Background video tab ----
// One muted tab that keeps playing positive, educational YouTube videos, one after
// another, for as long as dataTricker is running and within active hours.

// Runs inside the page. Must be self-contained. It leaves YouTube's own mute
// setting alone unless the browser refuses to play with sound, because that
// setting would carry over to your own viewing. The tab itself is muted either way.
async function playVideo() {
  const v = document.querySelector("video.html5-main-video") ?? document.querySelector("video");
  if (!v) return null;
  if (v.paused && !v.ended) {
    const tryPlay = () => Promise.race([v.play(), new Promise((_, no) => setTimeout(no, 3000))]);
    try { await tryPlay(); } catch { v.muted = true; await tryPlay().catch(() => {}); }
  }
  const duration = Number.isFinite(v.duration) ? v.duration : 0;
  return { time: v.currentTime, duration, ended: v.ended, ad: Boolean(document.querySelector(".ad-showing")) };
}

async function startVideo(settings) {
  const win = await firstWindow();
  if (!win) return scheduleVideo(5);
  const tab = await api.tabs.create({ windowId: win.id, active: false, url: "about:blank" });
  await setVideo({ tabId: tab.id, startedAt: Date.now(), urls: [] });
  await api.tabs.update(tab.id, { muted: true });
  await searchVideo(await getVideo(), settings);
}

async function searchVideo(video, settings) {
  const plan = planVideo(settings);
  // Clean up as we go, since this tab can stay open all day.
  await forget(video.urls, video.startedAt);
  await setVideo({ ...video, phase: "search", query: plan.query, misses: 0, urls: [] });
  await api.tabs.update(video.tabId, { url: plan.url });
  await log({ persona: "educational video", text: `YouTube: ${plan.query}` });
  await scheduleVideo(0.5);
}

async function stepVideo(video, settings) {
  let tab;
  try { tab = await api.tabs.get(video.tabId); } catch {
    // You closed it. Give it a rest before opening another.
    await endVideo(video, false);
    return scheduleVideo(30);
  }
  const url = tab.url ?? "";
  if (looksBlocked(url, tab.title)) {
    await log({ persona: "educational video", text: "YouTube showed a bot check. Pausing videos for 24h." });
    await endVideo(video, true);
    return scheduleVideo(24 * 60);
  }
  // You took the tab somewhere else, so it is yours now.
  if (url.startsWith("http") && !/^https:\/\/(www|m)\.youtube\.com\//.test(url)) {
    await endVideo(video, false);
    return scheduleVideo(30);
  }
  video.urls = (await getVideo())?.urls ?? video.urls;

  if (video.phase === "search") {
    let links = [];
    try {
      const [res] = await api.scripting.executeScript({ target: { tabId: tab.id }, func: readPage });
      links = (res?.result ?? []).filter((h) => isSafeLink(h, url, "youtube"));
    } catch { /* still loading */ }
    const ids = [...new Set(links.map((h) => new URL(h).searchParams.get("v")).filter(Boolean))];
    if (!ids.length) {
      if (video.misses >= 3) return searchVideo(video, settings);
      await setVideo({ ...video, misses: video.misses + 1 });
      return scheduleVideo(0.5);
    }
    const id = pick(ids.slice(0, 8));
    const next = `https://www.youtube.com/watch?v=${id}`;
    await setVideo({ ...video, phase: "watch", id, stalls: 0, lastTime: -1 });
    try {
      await api.scripting.executeScript({ target: { tabId: tab.id }, func: (u) => location.assign(u), args: [next] });
    } catch {
      await api.tabs.update(tab.id, { url: next });
    }
    await log({ persona: "educational video", text: next });
    return scheduleVideo(0.5);
  }

  // YouTube moved on to another video by itself: pick our own next one.
  let current = null;
  try { current = new URL(url).searchParams.get("v"); } catch { /* not loaded */ }
  if (current && current !== video.id) return searchVideo(video, settings);

  let state = null;
  try {
    const [res] = await api.scripting.executeScript({ target: { tabId: tab.id }, func: playVideo });
    state = res?.result ?? null;
  } catch { /* still loading */ }
  const p = videoProgress(video, state, videoCapMinutes(settings));
  if (p.next) return searchVideo(video, settings);
  if (p.stalls === 3) {
    await log({ persona: "educational video", text: "The browser is holding the video until the tab has been shown once. Click the muted dataTricker video tab once, then switch back." });
  }
  await setVideo({ ...video, stalls: p.stalls, lastTime: p.lastTime });
  await scheduleVideo(p.wait);
}

async function endVideo(video, closeTab) {
  const urls = (await getVideo())?.urls ?? video.urls ?? [];
  if (closeTab) await api.tabs.remove(video.tabId).catch(() => {});
  await forget(urls, video.startedAt);
  await api.storage.session.remove("video");
}

async function videoTick() {
  const settings = await getSettings();
  const video = await getVideo();
  const on = videoOn(settings);
  if (!on || !inActiveHours(new Date().getHours(), settings)) {
    if (video) await endVideo(video, true);
    return on ? scheduleVideo(15) : api.alarms.clear(VIDEO);
  }
  return video ? stepVideo(video, settings) : startVideo(settings);
}

// Run one thing at a time, and always leave an alarm behind after a failure.
let queue = Promise.resolve();
function enqueue(fn) {
  const run = queue.then(fn).catch(async (e) => {
    console.error("dataTricker:", e);
    if ((await getSettings()).enabled) await schedule(5);
  });
  queue = run;
  return run;
}

async function ensureAlarm() {
  const settings = await getSettings();
  if (settings.enabled && !(await api.alarms.get(ALARM))) await schedule(1);
  if (videoOn(settings) && !(await api.alarms.get(VIDEO))) await scheduleVideo(1);
}

api.alarms.onAlarm.addListener((a) => {
  if (a.name === ALARM) return enqueue(() => tick());
  if (a.name === VIDEO) return enqueue(videoTick);
});
api.runtime.onStartup.addListener(() => enqueue(ensureAlarm));
api.runtime.onInstalled.addListener(() => enqueue(ensureAlarm));

api.tabs.onUpdated.addListener((tabId, change) => {
  if (!change.url?.startsWith("http")) return;
  enqueue(async () => {
    const session = await getSession();
    if (session?.tabId === tabId && !session.urls.includes(change.url)) {
      await setSession({ ...session, urls: [...session.urls, change.url] });
    }
    const video = await getVideo();
    if (video?.tabId === tabId && !video.urls.includes(change.url)) {
      await setVideo({ ...video, urls: [...video.urls, change.url] });
    }
  });
});

api.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg.type === "save") {
    enqueue(async () => {
      const before = await getSettings();
      const settings = normalize({ ...before, ...msg.settings });
      await api.storage.local.set({ settings });
      if (settings.enabled !== before.enabled) await tick();
      if (videoOn(settings) !== videoOn(before)) await videoTick();
    }).then(() => reply(true));
  } else if (msg.type === "runNow") {
    enqueue(async () => { if (!(await getSession())) await tick(true); }).then(() => reply(true));
  } else return false;
  return true;
});
