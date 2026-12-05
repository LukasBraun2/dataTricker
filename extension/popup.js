import { ENGINES, REGIONS } from "./data.js";
import { normalize } from "./lib.js";

const api = globalThis.browser ?? globalThis.chrome;
const $ = (id) => document.getElementById(id);
const ORIGINS = { origins: ["<all_urls>"] };
const CHECKS = ["enabled", "cleanHistory", "videoLong", "videoPositive", "videoWatcher"];
const VALUES = ["sessionsPerDay", "frugalPercent", "startHour", "endHour", "region"];

for (const r of REGIONS) $("region").append(new Option("." + r, r));
for (const [id, e] of Object.entries(ENGINES)) {
  const label = document.createElement("label");
  const box = Object.assign(document.createElement("input"), { type: "checkbox", id: "engine-" + id });
  label.append(box, " " + e.label);
  $("engines").append(label);
}

async function render() {
  const data = await api.storage.local.get(["settings", "log", "count", "cast"]);
  const s = normalize(data.settings);
  for (const id of CHECKS) $(id).checked = s[id];
  for (const id of VALUES) if (document.activeElement !== $(id)) $(id).value = s[id];
  for (const id of Object.keys(ENGINES)) $("engine-" + id).checked = s.engines[id];
  $("runNow").disabled = !s.enabled;
  const n = data.count?.date === new Date().toDateString() ? data.count.n : 0;
  const cast = (data.cast ?? []).map((c) => c.name).join(", ");
  $("status").textContent = `${n} sessions today.` + (cast ? ` Also pretending to be: ${cast}.` : "");
  // Page-supplied URLs end up here, so text only, never HTML.
  $("log").replaceChildren(...(data.log ?? []).slice(0, 50).map((e) => {
    const row = document.createElement("div");
    const meta = document.createElement("small");
    meta.textContent = `${new Date(e.at).toLocaleString()} · ${e.persona}`;
    row.append(meta, e.text);
    return row;
  }));
  $("grant").hidden = await api.permissions.contains(ORIGINS);
}

async function save() {
  const settings = { engines: {} };
  for (const id of CHECKS) settings[id] = $(id).checked;
  for (const id of VALUES) settings[id] = $(id).value;
  for (const id of Object.keys(ENGINES)) settings.engines[id] = $("engine-" + id).checked;
  await api.runtime.sendMessage({ type: "save", settings });
  await render();
}

document.addEventListener("change", save);
$("runNow").addEventListener("click", () => api.runtime.sendMessage({ type: "runNow" }));
$("grant").addEventListener("click", () => api.permissions.request(ORIGINS).then(render));
api.storage.onChanged.addListener(render);
render();
