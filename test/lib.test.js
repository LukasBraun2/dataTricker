import test from "node:test";
import assert from "node:assert/strict";
import { normalize, inActiveHours, nextGapMinutes, rotatePersonas, planSession, planVideo, videoProgress, isSafeLink, looksBlocked } from "../extension/lib.js";
import { UPLIFTING } from "../extension/data.js";

const S = normalize({});

test("settings are clamped and junk falls back", () => {
  const s = normalize({ sessionsPerDay: 9999, frugalPercent: -5, startHour: "x", region: "evil.com" });
  assert.deepEqual([s.sessionsPerDay, s.frugalPercent, s.startHour, s.region], [60, 0, 8, "com"]);
});

test("active hours, including across midnight", () => {
  assert.ok(inActiveHours(8, S) && !inActiveHours(23, S));
  const night = { startHour: 22, endHour: 2 };
  assert.ok(inActiveHours(23, night) && inActiveHours(1, night) && !inActiveHours(12, night));
  assert.ok(inActiveHours(0, { startHour: 0, endHour: 24 }));
});

test("gaps stay in bounds", () => {
  for (let i = 0; i < 5000; i++) { const g = nextGapMinutes(S); assert.ok(g >= 2 && g <= 135); }
});

test("personas persist until they expire", () => {
  const a = rotatePersonas(undefined, 0);
  assert.equal(new Set(a.map((c) => c.name)).size, 3);
  assert.deepEqual(rotatePersonas(a, 1000), a);
  assert.ok(rotatePersonas(a, 1e12).every((c) => c.until > 1e12));
});

test("plans respect the frugal share, disabled engines and cooldowns", () => {
  const cast = rotatePersonas(undefined, 0);
  const all = normalize({ frugalPercent: 100 });
  for (let i = 0; i < 2000; i++) {
    const p = planSession(all, cast, { google: 10 }, 5);
    assert.equal(p.persona, "bargain hunter");
    assert.ok(!["google", "youtube", "walmart"].includes(p.engine));
    assert.ok(!p.url.includes("{p}"));
    if (p.engine === "amazon") assert.match(p.url, /price-asc-rank/);
    assert.notEqual(planSession(normalize({ frugalPercent: 0 }), cast).persona, "bargain hunter");
  }
});

test("link safety", () => {
  const g = "https://www.google.com/search?q=x", a = "https://www.amazon.com/s?k=x", k = "https://www.space.com/";
  const ok = [
    ["https://www.space.com/stargazing/meteor-shower-guide", g, "google"],
    ["https://www.amazon.com/Garden-Hose/dp/B000000001/ref=sr_1_1", a, "amazon"],
    ["https://www.space.com/stargazing/meteor-shower-guide", k, null],
    ["https://www.amazon.com/Dry-Bag-Share-Pack/dp/B000000001/ref=sr_1_2", a, "amazon"],
    ["https://www.youtube.com/watch?v=abc", "https://www.youtube.com/results?search_query=x", "youtube"],
  ];
  const bad = [
    ["https://unknown-site.example/page", g, "google"],
    ["https://www.google.com/aclk?sa=l&adurl=x", g, "google"],
    ["https://www.amazon.com/sspa/click?url=/dp/B000000001", a, "amazon"],
    ["https://www.amazon.com/gp/cart/add.html", a, "amazon"],
    ["https://www.amazon.com/gp/css/order-history", a, "amazon"],
    ["https://www.space.com/logout", k, null],
    ["https://www.space.com/account/delete", k, null],
    ["https://www.space.com/file.exe", k, null],
    ["https://other.com/article", k, null],
    ["http://www.space.com/article", k, null],
    ["https://ebay.com/itm/123456", "https://www.ebay.com/sch/i.html?_nkw=x", "ebay"],
    ["javascript:alert(1)", k, null],
    ["https://www.space.com.evil.com/a", g, "google"],
  ];
  for (const x of ok) assert.ok(isSafeLink(...x), x[0]);
  for (const x of bad) assert.ok(!isSafeLink(...x), x[0]);
});

test("bot checks are recognised", () => {
  assert.ok(looksBlocked("https://www.google.com/sorry/index"));
  assert.ok(looksBlocked("https://x.com/", "Robot Check"));
  assert.ok(looksBlocked("https://www.amazon.com/checkpoint/continue?token=x", "Amazon.com"));
  assert.ok(!looksBlocked("https://www.space.com/", "Space news"));
});

test("youtube decoys can be long and positive", () => {
  const cast = rotatePersonas(undefined, 0);
  const s = normalize({ frugalPercent: 0, engines: { google: false, bing: false, amazon: false, ebay: false, youtube: true } });
  for (let i = 0; i < 500; i++) {
    const p = planSession(s, cast);
    if (!p.engine) continue;
    assert.ok(UPLIFTING.some((w) => p.query.endsWith(" " + w)), p.query);
    assert.match(p.url, /&sp=EgIYAg%253D%253D$/);
  }
  const plain = planSession(normalize({ ...s, videoLong: false, videoPositive: false }), cast, {}, 0, () => 0.5);
  assert.ok(!plain.url.includes("&sp=") && !UPLIFTING.some((w) => plain.query.endsWith(" " + w)));
});

test("background videos are educational searches, optionally long", () => {
  assert.match(planVideo(normalize({})).url, /^https:\/\/www\.youtube\.com\/results\?search_query=.+&sp=/);
  assert.ok(!planVideo(normalize({ videoLong: false })).url.includes("&sp="));
  assert.equal(normalize({}).videoWatcher, false);
});

test("video progress", () => {
  const start = { stalls: 0, lastTime: -1 };
  // Playing: wait until near the end, at most 5 minutes.
  let p = videoProgress(start, { time: 10, duration: 3600, ended: false, ad: false }, 90);
  assert.deepEqual([p.next, p.stalls, p.wait], [false, 0, 5]);
  p = videoProgress({ stalls: 0, lastTime: 3000 }, { time: 3570, duration: 3600, ended: false, ad: false }, 90);
  assert.ok(!p.next && p.wait === 0.5);
  // Finished, or past the cap: next video.
  assert.ok(videoProgress(start, { time: 3600, duration: 3600, ended: true, ad: false }, 90).next);
  assert.ok(videoProgress(start, { time: 30 * 60, duration: 3600, ended: false, ad: false }, 30).next);
  // Live or unknown length uses the cap.
  assert.ok(!videoProgress(start, { time: 60, duration: 0, ended: false, ad: false }, 30).next);
  // Ads are waited out.
  assert.ok(!videoProgress(start, { time: 5, duration: 15, ended: false, ad: true }, 30).next);
  // Not moving counts as a stall but never skips the video.
  p = videoProgress({ stalls: 5, lastTime: 0 }, { time: 0, duration: 600, ended: false, ad: false }, 30);
  assert.deepEqual([p.next, p.stalls], [false, 6]);
  // No player at all after several checks: give up on that page.
  assert.ok(!videoProgress(start, null, 30).next);
  assert.ok(videoProgress({ stalls: 5, lastTime: -1 }, null, 30).next);
});
