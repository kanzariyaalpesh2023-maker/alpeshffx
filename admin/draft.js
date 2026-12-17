/*
  What is being changed but not published yet. It is kept in this browser all the time, so a
  closed tab or a lost connection loses nothing: the words in localStorage, new pictures in the
  browser's cache, at the address where the preview looks for them (admin/sw.js).
*/
import { changes, check, clean, paths } from "./site.mjs";

const KEY = "admin-draft", BOX = "admin-preview";
export const PREVIEW = "/admin/preview/";

export const draft = {
  base: null, // the content as published
  blob: null, // …and which version that is
  content: null, // the content as it is being changed
  files: new Map(), // new pictures: path in the site → { url, blob }
  name: "", where: "live",
  stale: false, // the site was changed elsewhere since this draft began
};
const watchers = new Set();
export const watch = (f) => watchers.add(f);

let timer;
export function touch() {
  clearTimeout(timer);
  timer = setTimeout(save, 200);
  for (const f of watchers) f();
}
function save() {
  clearTimeout(timer);
  try {
    if (told().length) localStorage.setItem(KEY, JSON.stringify({ blob: draft.blob, content: draft.content }));
    else localStorage.removeItem(KEY);
  } catch { /* storage is full or off: the draft lives on in this tab */ }
}
addEventListener("pagehide", () => draft.content && save());

export const told = () => changes(draft.base, draft.content);
export const problems = () => check(clean(draft.content));

// ── The server ──
export async function api(what, { method = "GET", body, raw } = {}) {
  let r;
  try {
    r = await fetch(`/api/admin/${what}`, { method, cache: "no-store", headers: raw ? { "content-type": raw.type } : body ? { "content-type": "application/json" } : {}, body: raw || (body && JSON.stringify(body)) });
  } catch { throw Object.assign(Error("No connection. Your changes are safe in this browser."), { status: 0 }); }
  const data = await r.json().catch(() => ({}));
  if (r.ok) return data;
  throw Object.assign(Error(data.error || "The server did not answer. Try again in a moment."), data, { status: r.status });
}

// ── Pictures ──
// Where to show a picture from: the new one in this browser, or the one on the site
export const url = (path) => draft.files.get(path)?.url || `/${path}`;
export async function keep(path, blob) {
  if (draft.files.has(path)) return;
  draft.files.set(path, { blob, url: URL.createObjectURL(blob) });
  const box = await globalThis.caches?.open(BOX).catch(() => null);
  await box?.put(PREVIEW + path, new Response(blob, { headers: { "content-type": blob.type } })).catch(() => {});
}
async function drop(path) {
  const file = draft.files.get(path);
  if (file) setTimeout(() => URL.revokeObjectURL(file.url), 60000);
  draft.files.delete(path);
  await (await globalThis.caches?.open(BOX).catch(() => null))?.delete(PREVIEW + path);
}
// After a reload: take back the pictures this draft still needs
async function recall() {
  const box = await globalThis.caches?.open(BOX).catch(() => null);
  if (!box) return;
  const need = new Set([...paths(clean(draft.content)), ...paths(draft.base)]);
  for (const request of await box.keys()) {
    const path = new URL(request.url).pathname.slice(PREVIEW.length);
    if (!path.startsWith("media/")) continue;
    if (!need.has(path)) { await box.delete(request); continue; }
    const blob = await (await box.match(request)).blob();
    draft.files.set(path, { blob, url: URL.createObjectURL(blob) });
  }
}

// ── Start, start again, go back ──
export async function load() {
  const now = await api("load");
  Object.assign(draft, { base: clean(now.content), blob: now.blob, name: now.name, where: now.where, stale: false });
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY)); } catch {}
  draft.content = saved?.content ? structuredClone(clean(saved.content)) : structuredClone(draft.base);
  if (saved && saved.blob !== now.blob) draft.stale = told().length > 0;
  await recall();
}
export function discard() {
  draft.content = structuredClone(draft.base);
  draft.stale = false;
  save();
  touch();
}
export function use(content) {
  draft.content = structuredClone(clean(content));
  touch();
}

// ── Publish ──
const uploaded = new Map(); // path → what GitHub calls it, so a second try does not send it again
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

export async function publish(tell) {
  const content = clean(draft.content), had = paths(draft.base);
  const fresh = [...paths(content)].filter((p) => !had.has(p) && draft.files.has(p));
  const queue = fresh.filter((p) => !uploaded.has(p));
  let done = fresh.length - queue.length;
  const step = () => tell("pictures", fresh.length ? done / fresh.length : 1);
  step();
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let path; (path = queue.shift()); ) {
      for (let tries = 0; ; tries++) {
        try {
          uploaded.set(path, (await api("picture", { method: "POST", raw: draft.files.get(path).blob })).sha);
          break;
        } catch (e) {
          if (tries > 5 || ![0, 429, 502].includes(e.status)) throw e;
          await wait((e.wait || 2) * 1000);
        }
      }
      done++;
      step();
    }
  }));
  tell("saving");
  const files = Object.fromEntries(fresh.map((p) => [p, uploaded.get(p)]));
  const answer = await api("publish", { method: "POST", body: { content, blob: draft.blob, files } });
  // From here on it is published. The site itself follows in a moment.
  const typed = JSON.stringify(clean(draft.content)) !== JSON.stringify(content); // changed while it was being sent
  Object.assign(draft, { base: content, blob: answer.blob, stale: false });
  if (!typed) draft.content = structuredClone(content);
  save();
  touch();
  tell("going");
  const until = Date.now() + 240000;
  while (Date.now() < until) {
    await wait(2000);
    try {
      const now = await (await fetch(`/content.json?now=${Date.now()}`, { cache: "no-store" })).json();
      if (now.saved >= answer.saved) {
        for (const path of fresh) await drop(path); // the site has them now
        return tell("live");
      }
    } catch { /* try again */ }
  }
  tell("slow");
}
