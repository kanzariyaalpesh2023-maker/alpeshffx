/* The frame of the panel: login, menu, publishing. The screens are in screens.js. */
import { ask, dialog, h, icon, live, many, toast, ui } from "./dom.js";
import { api, discard, draft, load, problems, publish, told, touch, watch } from "./draft.js";
import { preview, refetch, start } from "./preview.js";
import { SECTIONS, screen } from "./screens.js";

// ── Login ──
const DOORS = {
  hello: [null, "Change your work, texts and links here."],
  again: ["The login did not finish", "Try it once more."],
  denied: ["This GitHub account has no key", "Only the owner of this site gets in. Log out of GitHub, then log in with your own account."],
  ended: ["Your login ended", "Log in again. Your changes are safe in this browser."],
  setup: ["Login is not connected yet", "GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET are missing in Vercel. Add them, then publish the site once more."],
  install: ["One step left", "Install the GitHub App on your site’s repository, then log in again."],
};
const logIn = () => h("a", { class: "button is-main", href: "/api/admin/login", onclick: () => sessionStorage.setItem("admin-at", location.hash) }, "Log in with GitHub");

function door(why, words) {
  const [title, text] = DOORS[why] || ["Something is not right", words];
  document.body.className = "is-door";
  document.body.replaceChildren(h("main", { class: "door" },
    h("img", { src: "/media/icon/phone.png", width: "72", height: "72", alt: "" }),
    h("h1", null, title || "Alpesh’s website"),
    h("p", null, text),
    why === "setup" ? null : !DOORS[why] ? h("button", { class: "button is-main", type: "button", onclick: () => location.reload() }, "Try again") : logIn(),
    h("a", { class: "text-button", href: "/" }, "[Go to the site]")));
}

// ── The frame ──
let pane, main, now = null, route = "", sending = null;
const scrolls = new Map(); // where you were in each list

const extras = () => [
  h("a", { href: "#history" }, "History"),
  h("a", { href: "/", target: "_blank", rel: "noopener" }, "See the site", icon("out")),
  h("button", { type: "button", onclick: logOut }, "Log out"),
];
async function logOut() {
  if (told().length && !(await ask({ title: "Log out?", words: "Your changes are not live yet. They stay in this browser until you log in again.", yes: "Log out" }))) return;
  try { await api("logout", { method: "POST" }); } catch (e) { if (e.status !== 401) return ui.fail(e); }
  location.assign("/admin/");
}

function status() {
  const n = told().length;
  if (sending) return sending.stage === "going" ? "Going live…" : "Publishing…";
  return n ? `${many(n, "change")}, not live yet` : "Everything is live";
}

function frame() {
  pane = preview();
  main = h("main", { class: "main" });
  const tabs = () => SECTIONS.map(([id, words]) => h("a", { href: `#${id}`, "data-id": id }, words));
  const dots = h("button", { class: "icon-button more-button", type: "button", popovertarget: "more", "aria-label": "More" }, h("i", { class: "burger" }));
  const more = h("div", { class: "more", id: "more", popover: "auto", onclick: () => more.hidePopover(), onbeforetoggle: () => { more.style.top = `${dots.getBoundingClientRect().bottom + 4}px`; } }, extras());
  document.body.className = "";
  document.body.replaceChildren(h("div", { class: "app" },
    draft.where !== "live" && h("p", { class: "ribbon" }, draft.where === "local" ? "Practice copy. Nothing you do here reaches your live site." : "Test version. Publishing here changes only the test site."),
    h("header", { class: "top" },
      h("a", { class: "name", href: "#projects", "aria-label": "Alpesh, projects" }, "Alpesh", h("span", null, "Admin")),
      live(() => h("button", { class: told().length || sending ? "status is-waiting" : "status", type: "button", onclick: openPublish }, status())),
      live(() => { const n = told().length; return h("button", { class: "button is-main", type: "button", "aria-label": n ? `Publish ${many(n, "change")}` : "Publish", disabled: !n && !sending, onclick: openPublish }, "Publish", n > 0 && h("i", { "aria-hidden": "true" }, n)); }),
      dots),
    more,
    h("nav", { class: "nav", "aria-label": "Sections" }, h("div", { class: "nav-main" }, tabs()), h("div", { class: "nav-more" }, extras())),
    main, pane.el,
    h("button", { class: "button see", type: "button", onclick: () => pane.open() }, icon("eye"), "Preview")));
  frameFresh = ui.fresh;
  watch(() => {
    for (const f of [...frameFresh, ...(ui.fresh === frameFresh ? [] : ui.fresh)]) f();
    if (now) pane.update(now.look());
  });
  ui.redraw = () => draw(true);
  addEventListener("hashchange", () => draw());
  draw();
}
let frameFresh = [];

// Puts the screen of the address in place. `same`: the same screen again, after a larger change
function draw(same) {
  const next = location.hash.slice(1) || "projects";
  if (!same) {
    scrolls.set(route, main.scrollTop);
    const { leave } = now || {};
    now = null;
    leave?.();
    pane.close();
  }
  const top = same ? main.scrollTop : next.includes("/") ? 0 : scrolls.get(next) || 0;
  route = next;
  ui.fresh = [];
  now = screen(route);
  const strict = ui.strict;
  ui.strict = false;
  main.replaceChildren(h("div", { class: same ? "screen" : "screen is-new" }, stale(), now.el));
  main.scrollTop = top;
  const section = route.split("/")[0];
  for (const a of document.querySelectorAll(".nav a[href^='#'], .more a[href^='#']")) a.toggleAttribute("aria-current", a.getAttribute("href") === `#${section}`);
  document.title = `${main.querySelector("h1")?.textContent || "Admin"}, admin`;
  if (strict) main.querySelector(".is-wrong, .note.is-bad")?.scrollIntoView({ block: "center" });
  else if (!same && drawn++) main.querySelector("h1")?.focus({ preventScroll: true });
  if (same) pane.update(now.look());
  else pane.show(now.look());
}
let drawn = 0;

const stale = () => draft.stale && h("div", { class: "notice" },
  h("p", null, "Your site was changed somewhere else after you began these changes. If you publish now, your version takes its place."),
  h("div", null,
    h("button", { class: "text-button", type: "button", onclick: () => { draft.stale = false; draw(true); } }, "[Keep my changes]"),
    h("button", { class: "text-button", type: "button", onclick: () => { discard(); draw(true); } }, "[Start again from the site]")));

ui.fail = (e, quiet) => {
  if (e.status !== 401) return quiet || toast(e.message, { bad: true });
  dialog({ title: "Your login ended", body: () => [h("p", null, "Log in again. Your changes are safe in this browser."), h("div", { class: "window-actions" }, logIn())] });
};

// ── Publish ──
function openPublish() {
  dialog({
    title: "Publish",
    body(el, inside) {
      if (sending) return progress(el);
      const list = told(), wrong = problems(), stop = wrong.filter((p) => p.stop), note = wrong.filter((p) => !p.stop);
      const point = (p) => h("li", null, h("a", { href: `#${p.at}`, onclick: () => {
        ui.strict = Boolean(p.stop);
        el.close();
        if (location.hash === `#${p.at}`) draw(true);
      } }, p.text));
      if (!list.length) return h("p", null, "Everything is live already. Change something first.");
      return [
        stop.length > 0 && h("div", { class: "notice is-bad" }, h("strong", null, "Put this right first"), h("ul", null, stop.map(point))),
        note.length > 0 && h("div", { class: "notice" }, h("ul", null, note.map(point))),
        h("h3", null, stop.length ? "Waiting to go live" : `${many(list.length, "change")} will go live`),
        h("ul", { class: "changes" }, list.map(point)),
        h("div", { class: "window-actions" },
          h("button", { class: "button is-main", type: "button", disabled: stop.length > 0, onclick: () => { inside.replaceChildren(progress(el)); send(); } }, "Publish now"),
          h("button", { class: "text-button", type: "button", onclick: async () => {
            if (!(await ask({ title: "Discard everything?", words: `${many(list.length, "change")} will be gone. Your live site stays as it is.`, yes: "Discard", no: "Keep", bad: true }))) return;
            discard();
            el.close();
            if (!location.hash.includes("/")) draw(true);
            else location.hash = location.hash.slice(1).split("/")[0];
          } }, "[Discard all changes]")),
      ];
    },
  });
}

const STAGES = { pictures: 0, saving: 0.7, going: 0.82, live: 1, slow: 1, failed: 0 };
const WORDS = {
  pictures: ["Sending your pictures", "Keep this page open."],
  saving: ["Saving", "Keep this page open."],
  going: ["Almost there", "It is saved. Your site is updating, this takes a few seconds. You can close this window."],
  live: ["It is live", "Visitors see the new version now."],
  slow: ["Saved", "It is taking longer than usual to show on the site. Look again in a few minutes."],
};
let showing = null; // the progress on screen, when its window is open

function progress(el) {
  const box = h("div", { class: "progress", role: "status" }), bar = h("i"), words = h("div", { class: "progress-words" }), actions = h("div", { class: "window-actions" });
  box.append(h("div", { class: "progress-bar" }, bar), words, actions);
  showing = () => {
    const { stage, part = 0, error } = sending || box.last || {};
    if (!stage) return;
    box.last = sending || box.last;
    const busy = stage === "pictures" || stage === "saving";
    if (busy) el.dataset.busy = "1";
    else delete el.dataset.busy;
    bar.style.width = `${(stage === "pictures" ? part * 0.65 + 0.04 : STAGES[stage]) * 100}%`;
    box.className = `progress is-${stage}`;
    const [title, text] = error ? (error.status === 401 ? DOORS.ended : ["Not published", error.message]) : WORDS[stage];
    words.replaceChildren(h("h3", null, stage === "live" && icon("check"), title), h("p", null, text));
    actions.replaceChildren(...(error ? failed(el, error) : stage === "live" || stage === "slow" ? [
      h("a", { class: "button is-main", href: "/", target: "_blank", rel: "noopener" }, "Open the site"),
      h("button", { class: "button", type: "button", onclick: () => el.close() }, "Done")] : []));
  };
  el.addEventListener("close", () => (showing = null));
  queueMicrotask(() => showing?.());
  return box;
}
function failed(el, e) {
  const close = h("button", { class: "button", type: "button", onclick: () => el.close() }, "Close");
  if (e.status === 401) return [logIn(), close];
  if (e.changed) return [h("button", { class: "button is-main", type: "button", onclick: async () => {
    try { await load(); await refetch(); } catch (x) { return ui.fail(x); }
    el.close();
    touch();
    draw(true);
  } }, "Get the newest version"), close];
  if (e.problems) return [close];
  return [h("button", { class: "button is-main", type: "button", onclick: () => send() }, "Try again"), close];
}

async function send() {
  const tell = (stage, part, error) => {
    sending = { stage, part, error };
    showing?.();
    for (const f of frameFresh) f();
  };
  try {
    tell("pictures", 0);
    await publish(tell);
    if (!showing) toast(sending.stage === "live" ? "It is live." : "Saved. It shows on the site in a few minutes.");
    await refetch().catch(() => {});
  } catch (e) {
    console.error(e);
    tell("failed", 0, e);
    if (!showing) ui.fail(e);
  }
  sending = null;
  for (const f of frameFresh) f();
  if (route === "history") draw(true);
}
addEventListener("beforeunload", (e) => { if (sending && sending.stage !== "going") e.preventDefault(); });

// ── Habits ──
addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s" && pane) {
    e.preventDefault();
    toast(told().length ? "Kept in this browser. Publish to put it live." : "Everything is live.");
  }
});
// A file dropped beside the right place must not open instead of the panel
for (const type of ["dragover", "drop"]) addEventListener(type, (e) => e.preventDefault());
// Changed in another tab of the panel: take that over, unless this is the one in use
addEventListener("storage", (e) => { if (e.key === "admin-draft" && document.hidden) location.reload(); });

// ── Begin ──
async function boot() {
  const asked = new URLSearchParams(location.search).get("login");
  const at = sessionStorage.getItem("admin-at");
  try {
    await load();
  } catch (e) {
    window.history.replaceState(null, "", `/admin/${location.hash}`);
    return door(e.setup ? "setup" : e.status === 401 ? (Object.hasOwn(DOORS, asked) ? asked : "hello") : "error", e.message);
  }
  sessionStorage.removeItem("admin-at");
  window.history.replaceState(null, "", `/admin/${location.hash || at || ""}`);
  await start();
  frame();
}
boot();
