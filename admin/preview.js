/*
  The real site beside the fields, with the draft in it. Two frames take turns: the next version
  loads behind the one you see and then takes its place, so nothing flashes while you type.
*/
import { h, icon } from "./dom.js";
import { PREVIEW, draft } from "./draft.js";
import { DATA, PAGES, render } from "./site.mjs";

const BOX = "admin-preview";
const SIZES = { computer: [1280, 800], phone: [390, 780] };
const NAMES = { "index.html": "Home", "all-work.html": "Work", "about.html": "About" };
let pages = null; // the site's HTML, to write the draft into
let able = false;

export async function start() {
  if (!("serviceWorker" in navigator) || !globalThis.caches) return;
  try {
    const worker = await navigator.serviceWorker.register("/admin/sw.js", { scope: "/admin/" });
    const part = worker.active || worker.waiting || worker.installing;
    if (part.state !== "activated") await new Promise((done, stop) => {
      part.addEventListener("statechange", () => ({ activated: done, redundant: stop })[part.state]?.());
      setTimeout(stop, 5000);
    });
    await refetch();
    sessionStorage.setItem("loader", "1"); // no loading screen in the preview
    able = true;
  } catch (e) { console.warn("No preview here:", e); }
}
// The pages as they are on the site now: at the start, and again after publishing
export async function refetch() {
  pages = Object.fromEntries(await Promise.all(PAGES.map(async (name) => [name, await (await fetch(`/${name}`, { cache: "no-cache" })).text()])));
}

export function preview() {
  let size = null, page = "all-work.html", spot = null, picked = null, front = 0, timer;
  let shown = null; // what the newest version is made of, also while it is still loading
  let asked = 0, turn = 0; // the newest question, the newest load: older ones give way
  const frames = [0, 1].map(() => h("iframe", { title: "Preview of the site", tabindex: "-1", "aria-hidden": "true" }));
  const glass = h("div", { class: "screen-glass" }, frames);
  const stage = h("div", { class: "stage" }, glass);
  const pageTabs = h("div", { class: "seg", role: "group", "aria-label": "Page" }, Object.entries(NAMES).map(([id, words]) => h("button", { type: "button", "data-id": id, onclick: () => show({ page: id }) }, words)));
  const sizeTabs = h("div", { class: "seg seg-size", role: "group", "aria-label": "Size" }, [["computer", "Computer"], ["phone", "Phone"]].map(([id, words]) => h("button", { type: "button", "data-id": id, onclick: () => { size = picked = id; fit(); reload(true); } }, words)));
  const open = h("a", { class: "icon-button", target: "_blank", title: "Open the preview in a new tab", "aria-label": "Open the preview in a new tab", onpointerenter: () => able && make().catch(() => {}) }, icon("out")); // with the last letters too
  const shut = h("button", { class: "icon-button preview-close", type: "button", "aria-label": "Close the preview", onclick: () => close() }, icon("close"));
  const el = h("section", { class: "preview", "aria-label": "Preview", onkeydown: (e) => e.key === "Escape" && close() },
    h("header", null, pageTabs, h("div", { class: "preview-right" }, sizeTabs, open, shut)),
    able ? stage : h("p", { class: "empty" }, "The preview does not work in a private window. Open the panel in a normal one."));

  function fit() {
    const box = stage.getBoundingClientRect();
    if (!box.width) return;
    const was = size;
    size = picked || (box.width < 560 ? "phone" : "computer");
    if (was && was !== size) reload(true);
    const [w, high] = SIZES[size];
    const k = Math.min(1, size === "phone" ? Math.min(box.width / w, box.height / high) : box.width / w);
    const tall = size === "phone" ? high : Math.min(Math.round(box.height / k), 1000);
    glass.classList.toggle("is-phone", size === "phone");
    glass.style.width = `${Math.round(w * k)}px`;
    glass.style.height = `${Math.round(tall * k)}px`;
    for (const f of frames) { f.style.width = `${w}px`; f.style.height = `${tall}px`; f.style.transform = `scale(${k})`; }
    for (const b of sizeTabs.children) b.setAttribute("aria-pressed", b.dataset.id === size);
  }
  new ResizeObserver(() => { fit(); if (!shown) reload(); }).observe(stage); // also when there is room for it at last

  // Writes the draft into the pages and puts them where the preview looks
  async function make() {
    const made = render(draft.content, pages), box = await caches.open(BOX);
    await Promise.all(Object.entries(made).map(([name, text]) => box.put(PREVIEW + name, new Response(text, { headers: { "content-type": name.endsWith(".js") ? "text/javascript" : "text/html; charset=utf-8" } }))));
    return made;
  }
  // What the page in view is made of: only when this changes does it load again
  const recipe = (made) => size + page + made[page] + (page === "all-work.html" ? made[DATA] : "");

  async function reload(anyway) {
    clearTimeout(timer);
    if (!able || !el.getClientRects().length) return;
    if (!size) fit();
    const mine = ++asked;
    let made;
    try { made = await make(); } catch (e) { console.error(e); return; }
    if (mine !== asked) return;
    for (const b of pageTabs.children) b.setAttribute("aria-pressed", b.dataset.id === page);
    open.href = PREVIEW + page;
    const now = recipe(made);
    if (!anyway && now === shown) return go(frames[front], true);
    const same = shown && shown.startsWith(size + page), old = frames[front], next = frames[1 - front];
    const at = same && !spot ? old.contentWindow.scrollY : 0, load = ++turn;
    shown = now;
    next.onload = async () => {
      if (load !== turn || !next.contentWindow || next.contentWindow.location.href === "about:blank") return;
      const win = next.contentWindow;
      await Promise.race([win.document.fonts.ready, new Promise((r) => setTimeout(r, 800))]);
      win.scrollTo({ top: at, behavior: "instant" });
      go(next);
      setTimeout(() => {
        if (load !== turn) return;
        front = 1 - front;
        next.classList.add("is-front");
        old.classList.remove("is-front");
        setTimeout(() => load === turn && old.contentWindow.location.replace("about:blank"), 450); // stop its animations
        win.document.addEventListener("click", follow, true);
      }, page === "all-work.html" ? 700 : 120); // the tunnel needs a moment to fill
    };
    next.contentWindow.location.replace(`${PREVIEW}${page}?v=${load}`); // replace: the Back button stays the panel's
  }
  // Links inside the preview: to other pages of the preview, and the tabs keep up
  function follow(e) {
    const a = e.target.closest?.("a");
    if (!a || a.target === "_blank") return;
    const last = new URL(a.href).pathname.split("/").pop() || "index", name = last.includes(".") ? last : `${last}.html`; // the site's links have no .html
    if (!NAMES[name] || name === page) return;
    e.preventDefault();
    e.stopPropagation();
    show({ page: name });
  }
  // Brings the part that is being edited into view
  function go(frame, gently) {
    const win = frame.contentWindow, doc = win?.document;
    doc?.querySelectorAll(".is-edited").forEach((x) => x.classList.remove("is-edited"));
    if (!spot || !doc) return;
    const target = doc.querySelector(spot);
    if (!target) return;
    if (target.matches(".project")) {
      target.classList.add("is-edited"); // its pictures show as they do under the mouse
      if (!doc.getElementById("admin-edited")) doc.head.append(Object.assign(doc.createElement("style"), { id: "admin-edited", textContent: "@media (min-width: 760px) { .project.is-edited { background: #fff; } .project.is-edited .previews img { opacity: 1 !important; transform: translate(-50%, -50%) rotateY(-22deg) rotateX(6deg) rotateZ(var(--r)) !important; } }" }));
    }
    const box = target.getBoundingClientRect(), top = win.scrollY + box.top - Math.max(90, (win.innerHeight - box.height) / 2);
    win.scrollTo({ top: spot === ".about" ? 0 : top, behavior: gently ? "smooth" : "instant" });
  }
  function show(to) {
    page = to.page;
    spot = to.spot || null;
    reload();
  }
  // On a small screen the preview lies over the fields
  function open_() {
    document.body.classList.add("is-previewing");
    shut.focus();
    fit();
    reload(true);
  }
  function close() {
    if (!document.body.classList.contains("is-previewing")) return;
    document.body.classList.remove("is-previewing");
    document.querySelector(".see")?.focus();
    if (el.getClientRects().length) return;
    asked++;
    turn++;
    shown = null;
    for (const f of frames) f.contentWindow?.location.replace("about:blank");
  }
  return {
    el, show, close,
    open: open_,
    update(to) {
      if (to.page === page) spot = to.spot || null;
      clearTimeout(timer);
      timer = setTimeout(reload, page === "all-work.html" ? 1000 : 400); // the tunnel is more work to build
    },
  };
}
