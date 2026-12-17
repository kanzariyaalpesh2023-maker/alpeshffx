/*
  The screens of the panel. Each gives back what to show (el), which part of the site belongs
  beside it (look), and sometimes what to tidy up on the way out (leave).
*/
import { COUNT, FOLDERS, MAX, clean, inTunnel, isEmail, isLink, visible, whatsapp } from "./site.mjs";
import { ask, choice, dialog, field, grip, h, icon, id, live, many, move, sortable, toast, toggle, ui } from "./dom.js";
import { api, draft, keep, problems, told, touch, url, use } from "./draft.js";
import { RATIO, cropper, forCard, forPhoto, forTunnel, middle, open, pick } from "./pictures.js";

const go = (to) => { location.hash = to; };
const wrongAt = (at) => problems().filter((p) => p.stop && p.at === at);

// ── Shared pieces ──
const head = (title, words, ...more) => h("header", { class: "head" }, h("div", null, h("h1", { tabindex: "-1" }, title), words && h("p", null, words)), ...more);
const part = (title, hint, ...inside) => h("section", { class: "part" }, title && h("h2", null, title), hint && h("p", { class: "soft" }, hint), ...inside);
const set = (o, key) => (value) => { o[key] = value; touch(); };
const bracket = (words, onclick, more) => h("button", { class: "text-button", type: "button", onclick, ...more }, `[${words}]`);

const https = (v) => {
  const s = v.trim();
  if (/^http:\/\//i.test(s)) return s.replace(/^http/i, "https");
  return /^[\w-]+(\.[\w-]+)+([/?#]|$)/.test(s) ? `https://${s}` : s;
};
const linkField = (o) => field({
  type: "url", mode: "url", tidy: https, ...o,
  problem: (v) => (v ? !isLink(v) && "This is not a full link. It starts with https://" : o.needed?.() && "Paste the link here"),
  extra: (box) => h("button", { class: "icon-button", type: "button", title: "Open this link", "aria-label": "Open this link in a new tab", onclick: () => (isLink(box.value) ? window.open(box.value, "_blank", "noopener") : box.focus()) }, icon("out")),
});

function showSwitch(o, name, words) {
  return toggle({
    label: `Show ${name || "this"} on the site`, on: !o.hidden, words,
    change(on) {
      if (on) delete o.hidden;
      else o.hidden = true;
      touch();
    },
  });
}
function row({ o, name, sub, picture, to }) {
  let li = null;
  const dim = () => li?.classList.toggle("is-hidden", Boolean(o.hidden));
  li = h("li", { class: "row" },
    grip(name || "this"),
    h("a", { class: "row-open", href: `#${to}` },
      h("span", { class: "thumb" }, picture && h("img", { src: url(picture), alt: "", loading: "lazy", decoding: "async", draggable: "false" })),
      h("span", { class: "row-text" }, h("strong", null, name || "No name yet"), live(() => {
        dim();
        const wrong = wrongAt(to);
        return wrong.length ? h("span", { class: "is-bad" }, "Not finished yet") : h("span", null, o.hidden ? "Hidden" : sub());
      }))),
    showSwitch(o, name));
  dim();
  return li;
}
const back = (to, words) => h("a", { class: "back", href: `#${to}` }, icon("back"), words);
const hiddenNote = (o) => live(() => o.hidden && h("p", { class: "note" }, "Hidden: visitors do not see it. It stays in your public GitHub, so keep secret work out of here."));
const wrongNote = (at) => live(() => {
  const wrong = wrongAt(at);
  return wrong.length > 0 && h("p", { class: "note is-bad" }, icon("alert"), h("span", null, `${wrong.map((p) => p.text).join(". ")}.`));
});

// Take something out of a list, with a way back
function remove(list, item, words, then) {
  const at = list.indexOf(item);
  if (at < 0) return;
  list.splice(at, 1);
  touch();
  then?.();
  toast(words, { undo: () => { list.splice(Math.min(at, list.length), 0, item); touch(); ui.redraw(); } });
}

// ── Projects ──
function projects() {
  const all = draft.content.projects;
  function add() {
    const p = { id: id(), name: "", kind: "", link: "", button: "", pictures: [] };
    all.unshift(p);
    touch();
    go(`projects/${p.id}`);
  }
  return {
    look: () => ({ page: "all-work.html" }),
    el: [
      head("Projects", "Every design in your Work tunnel. The list on that page has the same order.", h("button", { class: "button", type: "button", onclick: add }, icon("plus"), "Add a project")),
      live(() => {
        const n = inTunnel(clean(draft.content)), bar = h("i"), over = n > COUNT.smooth;
        bar.style.width = `${Math.min(100, (n / COUNT.most) * 100)}%`;
        const mark = h("b");
        mark.style.left = `${(COUNT.smooth / COUNT.most) * 100}%`;
        return h("div", { class: over ? "meter is-over" : "meter" }, h("p", null, h("strong", null, many(n, "picture")), over ? ` in the tunnel. Slow on older phones: hide a project, or keep it under ${COUNT.smooth}.` : ` in the tunnel. It stays quick up to ${COUNT.smooth}.`), h("div", { "aria-hidden": "true" }, bar, mark));
      }),
      wrongNote("projects"),
      all.length ? sortable(h("ul", { class: "rows" }, all.map((p) => row({
        o: p, name: p.name, to: `projects/${p.id}`,
        picture: p.pictures[0] && FOLDERS.small + p.pictures[0].file,
        sub: () => `${p.kind ? `${p.kind}, ` : ""}${many(p.pictures.length, "picture")}`,
      }))), (from, to) => { move(all, from, to); touch(); }) : h("p", { class: "empty" }, "No projects yet."),
    ],
  };
}

const making = new Set(); // projects whose new pictures are still being made
function project(p) {
  const all = draft.content.projects;
  return {
    look: () => ({ page: "all-work.html" }),
    // Opened and left without writing anything: as if it never happened
    leave() {
      if (p.name.trim() || p.kind.trim() || p.link.trim() || p.pictures.length || making.has(p) || !all.includes(p)) return;
      all.splice(all.indexOf(p), 1);
      touch();
    },
    el: [
      back("projects", "Projects"),
      h("header", { class: "head" }, live(() => h("h1", { tabindex: "-1" }, p.name.trim() || "New project")), showSwitch(p, p.name, "On the site")),
      hiddenNote(p),
      projectPictures(p),
      h("section", { class: "part" },
        field({ label: "Name", value: p.name, max: MAX.name, input: set(p, "name"), problem: (v) => !v && !p.hidden && "Give it a name" }),
        field({ label: "Type", value: p.kind, max: MAX.kind, placeholder: "Packaging design", hint: "What kind of work it is. Shown beside the name.", input: set(p, "kind"), problem: (v) => !v && !p.hidden && "Say what it is, like “Packaging design”" }),
        linkField({ label: "Behance link", value: p.link, placeholder: "https://www.behance.net/gallery/…", input: set(p, "link"), needed: () => !p.hidden }),
        field({ label: "Link text", value: p.button, max: MAX.button, placeholder: "See it on Behance", hint: "Shown under an opened design, in [brackets]. You can leave it empty.", input: set(p, "button") })),
      h("button", { class: "text-button is-bad", type: "button", onclick: () => remove(all, p, `${p.name.trim() || "The project"} is deleted. It leaves the site when you publish.`, () => go("projects")) }, "Delete this project"),
    ],
  };
}

// Pictures of any shape side by side: about the same height (--high), filling the row
function fit(el, { w, h: high }) {
  const r = Math.min(3.2, Math.max(0.4, w / high));
  Object.assign(el.style, { flex: `${r} 1 calc(var(--high) * ${r})`, maxWidth: `calc(var(--high) * ${r * 1.45})`, aspectRatio: String(r) });
  return el;
}
const isOdd = (x) => x.w / x.h < 0.4 || x.w / x.h > 3.2;
const isSmall = (x) => Math.max(x.w, x.h) < 800;

function projectPictures(p) {
  let waiting = 0;
  const { strict } = ui, box = h("div", { class: "pics" });
  const section = h("section", { class: "part drop" },
    h("header", { class: "part-head" }, h("h2", null, "Pictures"), live(() => h("span", { class: "soft" }, `${p.pictures.length} of ${COUNT.pictures} at most`))),
    box,
    live(() => {
      const odd = p.pictures.filter(isOdd).length, small = p.pictures.filter(isSmall).length;
      return [
        strict && !p.pictures.length && !p.hidden && h("p", { class: "note is-bad" }, icon("alert"), h("span", null, "Add at least one picture.")),
        odd > 0 && h("p", { class: "note" }, icon("alert"), h("span", null, `${odd === 1 ? "One picture is" : `${odd} pictures are`} very long. In the tunnel that becomes a thin strip: cut it into parts and add those.`)),
        small > 0 && h("p", { class: "note" }, icon("alert"), h("span", null, `${small === 1 ? "One picture is" : `${small} pictures are`} small and can look soft when opened. 1400 px wide is best.`)),
      ];
    }));
  function draw() {
    box.replaceChildren(
      h("button", { class: "pic-add", type: "button", onclick: async () => add(await pick(true)) }, icon("plus"), h("span", null, p.pictures.length ? "Add pictures" : "Add pictures, or drop them here")),
      ...p.pictures.map((x) => {
        const el = h("figure", { class: isOdd(x) ? "pic is-odd" : "pic" },
          h("img", { src: url(FOLDERS.small + x.file), alt: "", loading: "lazy", decoding: "async", draggable: "false" }),
          h("button", { class: "pic-remove", type: "button", "aria-label": "Remove this picture", title: "Remove", onclick: () => { remove(p.pictures, x, "Picture removed."); draw(); } }, icon("close")));
        return fit(el, x);
      }),
      ...Array.from({ length: waiting }, () => h("div", { class: "pic is-busy" })));
    section.classList.toggle("is-empty", !p.pictures.length && !waiting);
  }
  async function add(files) {
    const pictures = files.filter((f) => f.type.startsWith("image/") || !f.type), room = COUNT.pictures - p.pictures.length - waiting;
    if (files.length && !pictures.length) return toast("Only pictures can be added here.", { bad: true });
    if (pictures.length > room) toast(room > 0 ? `${COUNT.pictures} pictures at most: the first ${room} were taken.` : `This project is full: ${COUNT.pictures} pictures at most.`, { bad: true });
    const take = pictures.slice(0, Math.max(0, room));
    waiting += take.length;
    making.add(p);
    draw();
    for (const file of take) {
      try {
        const { picture, files: made } = await forTunnel(file, p.name || "project");
        if (p.pictures.some((x) => x.file === picture.file)) toast(`“${file.name}” is already in this project.`);
        else {
          await Promise.all([keep(FOLDERS.large + picture.file, made.large), keep(FOLDERS.small + picture.file, made.small)]);
          p.pictures.push(picture);
        }
      } catch (e) { toast(e.message, { bad: true }); }
      if (!--waiting) making.delete(p);
      draw();
      touch();
    }
  }
  dropZone(section, add);
  draw();
  return section;
}
function dropZone(el, take) {
  let depth = 0;
  const over = (on) => el.classList.toggle("is-over", on);
  el.addEventListener("dragenter", (e) => { if (e.dataTransfer?.types.includes("Files")) { depth++; over(true); } });
  el.addEventListener("dragleave", () => { depth = Math.max(0, depth - 1); if (!depth) over(false); });
  el.addEventListener("drop", (e) => {
    e.preventDefault();
    depth = 0;
    over(false);
    take([...(e.dataTransfer?.files || [])]);
  });
}

// ── Home ──
function home() {
  const { home: page } = draft.content;
  return {
    look: () => ({ page: "index.html", spot: ".about" }),
    el: [
      head("Home", "The line beside the big headline, and the cards under “Here’s the work.”"),
      h("section", { class: "part" }, field({ label: "Line beside the headline", area: true, value: page.line, max: MAX.line, input: set(page, "line"), problem: (v) => !v && "Write one or two short sentences" })),
      h("section", { class: "part" },
        h("header", { class: "part-head" }, h("h2", null, "Cards"), bracket("Add a card", addCard)),
        wrongNote("home"),
        sortable(h("ul", { class: "rows" }, page.cards.map((k) => row({
          o: k, name: k.title, to: `home/${k.id}`,
          picture: k.pictures[0]?.file && FOLDERS.card + k.pictures[0].file,
          sub: () => k.date || many(k.links.length, "link"),
        }))), (from, to) => { move(page.cards, from, to); touch(); })),
    ],
  };
}

const emptyCard = () => ({ id: id(), title: "", text: "", date: "", shape: "wide", intro: "", links: [{ label: "See it on Behance", url: "" }], pictures: [] });
function addCard() {
  const { cards } = draft.content.home;
  const use_ = (k, el) => { cards.unshift(k); touch(); el.close(); go(`home/${k.id}`); };
  dialog({
    title: "Add a card",
    body: (el) => [
      h("p", { class: "soft" }, "Start with one of your projects: its name, link and pictures come along. You write the text."),
      h("ul", { class: "rows is-plain" }, draft.content.projects.filter((p) => p.name.trim()).map((p) => h("li", { class: "row" }, h("button", { class: "row-open", type: "button", onclick: async (e) => {
        e.currentTarget.classList.add("is-busy");
        el.dataset.busy = "1";
        const k = { ...emptyCard(), title: p.name.trim().slice(0, MAX.title), links: [{ label: p.button.trim() || "See it on Behance", url: p.link }] };
        try {
          const some = p.pictures.filter((x) => !isOdd(x)).slice(0, COUNT.cardPictures);
          k.shape = some.filter((x) => x.h > x.w).length > some.length / 2 ? "tall" : "wide";
          for (const x of some) k.pictures.push(await cut(await fromSite(FOLDERS.large + x.file), k));
        } catch { toast("The pictures could not be taken over. Choose them on the card.", { bad: true }); }
        delete el.dataset.busy;
        use_(k, el);
      } }, h("span", { class: "thumb" }, p.pictures[0] && h("img", { src: url(FOLDERS.small + p.pictures[0].file), alt: "", draggable: "false" })), h("span", { class: "row-text" }, h("strong", null, p.name), h("span", null, p.kind)))))),
      h("div", { class: "window-actions" }, h("button", { class: "button", type: "button", onclick: () => use_(emptyCard(), el) }, "Start empty")),
    ],
  });
}
// A picture that is on the site, or new in this draft, as something to draw
async function fromSite(path) {
  const r = await fetch(url(path));
  if (!r.ok) throw Error("This picture could not be opened.");
  return open(await r.blob());
}
async function cut(source, k, part_ = middle(source, k.shape)) {
  const { picture, files } = await forCard(source, part_, k.shape, k.title || "card");
  await keep(FOLDERS.card + picture.file, files.card);
  return picture;
}

function card(k) {
  const { strict } = ui, { cards } = draft.content.home;
  const slots = h("div", { class: "slots" });
  function drawSlots() {
    slots.className = `slots is-${k.shape}`;
    slots.replaceChildren(...Array.from({ length: COUNT.cardPictures }, (_, i) => {
      const x = k.pictures[i];
      return h("button", { class: x?.file ? "slot" : "slot is-empty", type: "button", "aria-label": x?.file ? `Change picture ${i + 1}` : `Choose picture ${i + 1}`, onclick: () => choosePicture(k, i, drawSlots) },
        x?.file ? [h("img", { src: url(FOLDERS.card + x.file), alt: "", draggable: "false" }), h("span", null, "Change")] : [icon("plus"), h("span", null, `Picture ${i + 1}`)]);
    }));
  }
  const links = h("div", { class: "links" });
  function drawLinks() {
    const several = k.links.length > 1;
    links.replaceChildren(
      ...[several && field({ label: "Line above the links", value: k.intro, max: MAX.intro, placeholder: "See them on Behance:", input: set(k, "intro") })].filter(Boolean),
      ...k.links.map((l, i) => h("div", { class: several ? "link is-one-of" : "link" },
        field({ label: several ? `Link ${i + 1}: text` : "Link text", value: l.label, max: several ? MAX.label : MAX.button, input: set(l, "label"), problem: (v) => !v && !k.hidden && "Write the words of the link" }),
        linkField({ label: several ? `Link ${i + 1}: address` : "Link", value: l.url, placeholder: "https://www.behance.net/gallery/…", input: set(l, "url"), needed: () => !k.hidden }),
        several && bracket(`Remove link ${i + 1}`, () => { remove(k.links, l, "Link removed."); drawLinks(); }))),
      ...(k.links.length < COUNT.links ? [bracket(k.links.length ? "Add another link" : "Add a link", () => { k.links.push({ label: "", url: "" }); touch(); drawLinks(); links.querySelector(".link:last-of-type input")?.focus(); })] : []));
  }
  drawSlots();
  drawLinks();
  const empty = () => !k.title.trim() && !k.text.trim() && !k.date.trim() && !k.pictures.length && !k.links.some((l) => l.url.trim());
  return {
    look: () => { const n = visible(cards).indexOf(k) + 1; return { page: "index.html", spot: n ? `.projects > :nth-child(${n})` : ".projects" }; },
    leave() {
      if (!empty() || !cards.includes(k)) return;
      cards.splice(cards.indexOf(k), 1);
      touch();
    },
    el: [
      back("home", "Home"),
      h("header", { class: "head" }, live(() => h("h1", { tabindex: "-1" }, k.title.trim() || "New card")), showSwitch(k, k.title, "On the site")),
      hiddenNote(k),
      h("section", { class: "part" },
        field({ label: "Title", value: k.title, max: MAX.title, input: set(k, "title"), problem: (v) => !v && !k.hidden && "Give it a title" }),
        field({ label: "Text", area: true, value: k.text, max: MAX.text, input: set(k, "text"), problem: (v) => !v && !k.hidden && "Say what you did, in one or two sentences" }),
        field({ label: "Date", value: k.date, max: MAX.date, placeholder: "Nov 2026", hint: "You can leave it empty.", input: set(k, "date") })),
      h("section", { class: "part" },
        h("header", { class: "part-head" }, h("h2", null, "Pictures"), h("span", { class: "soft" }, "Three, side by side")),
        slots,
        live(() => strict && !k.hidden && k.pictures.filter((x) => x?.file).length < COUNT.cardPictures && h("p", { class: "note is-bad" }, icon("alert"), h("span", null, "Choose all three pictures."))),
        live(() => k.pictures.some((x) => x?.file && Math.abs(x.w / x.h / RATIO[k.shape] - 1) > 0.25) && h("p", { class: "note" }, icon("alert"), h("span", null, "A picture was cut for the other shape. Choose it again to decide which part shows."))),
        choice({ label: "Shape", options: [["wide", "Wide"], ["tall", "Tall"]], value: k.shape, change: (v) => { k.shape = v; touch(); drawSlots(); } })),
      h("section", { class: "part" }, h("h2", null, "Link"), links),
      h("button", { class: "text-button is-bad", type: "button", onclick: () => remove(cards, k, `${k.title.trim() || "The card"} is deleted. It leaves the site when you publish.`, () => go("home")) }, "Delete this card"),
    ],
  };
}

function choosePicture(k, i, done) {
  dialog({
    title: `Picture ${i + 1}`, wide: true,
    body(el, inside) {
      const all = h("div", { class: "choose" },
        h("button", { class: "button", type: "button", onclick: async () => { const [file] = await pick(false); if (file) cropIt(() => open(file)); } }, icon("plus"), "From this computer"),
        h("p", { class: "soft" }, "Or take one of your designs:"),
        draft.content.projects.filter((p) => p.pictures.length).map((p) => h("section", null, h("h3", null, p.name || "No name yet"),
          h("div", { class: "pics is-small" }, p.pictures.map((x) => {
            const b = h("button", { class: "pic", type: "button", "aria-label": `A design from ${p.name}`, onclick: () => cropIt(() => fromSite(FOLDERS.large + x.file)) }, h("img", { src: url(FOLDERS.small + x.file), alt: "", loading: "lazy", decoding: "async", draggable: "false" }));
            return fit(b, x);
          })))));
      async function cropIt(get) {
        let source;
        try { source = await get(); } catch (e) { return toast(e.message, { bad: true }); }
        const c = cropper(source, k.shape);
        const ok = h("button", { class: "button is-main", type: "button", onclick: async () => {
          ok.disabled = true;
          const picture = await cut(source, k, c.part());
          for (let n = 0; n < i; n++) k.pictures[n] ||= { file: "", w: 0, h: 0 };
          k.pictures[i] = picture;
          touch();
          done();
          el.close();
        } }, "Use this part");
        inside.replaceChildren(h("p", { class: "soft" }, "Drag the picture to choose the part that shows."), c.el,
          h("div", { class: "window-actions" }, ok, h("button", { class: "button", type: "button", onclick: () => inside.replaceChildren(all) }, "Another picture")));
        el.scrollTop = 0;
      }
      return all;
    },
  });
}

// ── About ──
function about() {
  const { about: page } = draft.content;
  const photo = h("div", { class: "photo" });
  const drawPhoto = () => photo.replaceChildren(h("img", { src: url(FOLDERS.about + page.photo.file), alt: page.photo.alt }), h("button", { class: "button", type: "button", onclick: () => changePhoto(page, drawPhoto) }, "Change photo"));
  drawPhoto();
  const jobs = sortable(h("ul", { class: "rows jobs" }), (from, to) => { move(page.jobs, from, to); touch(); drawJobs(); });
  function drawJobs() {
    jobs.replaceChildren(...page.jobs.map((j) => h("li", { class: "row job" },
      grip(j.place || "this place"),
      h("div", { class: "job-fields" },
        field({ label: "Place", value: j.place, max: MAX.place, input: set(j, "place"), problem: (v) => !v && "Where was it?" }),
        field({ label: "Role", value: j.role, max: MAX.role, input: set(j, "role"), problem: (v) => !v && "What were you there?" }),
        field({ label: "Time", value: j.time, max: MAX.time, placeholder: "1.5 years", input: set(j, "time") })),
      h("button", { class: "icon-button", type: "button", "aria-label": `Remove ${j.place || "this place"}`, title: "Remove", onclick: () => { remove(page.jobs, j, `${j.place || "The place"} is removed.`); drawJobs(); } }, icon("close")))));
  }
  drawJobs();
  return {
    look: () => ({ page: "about.html" }),
    el: [
      head("About", "Your introduction, photo and experience."),
      h("section", { class: "part" },
        field({ label: "Introduction", area: true, value: page.lead, max: MAX.lead, hint: "The large text.", input: set(page, "lead"), problem: (v) => !v && "Write one or two sentences about you" }),
        field({ label: "Second text", area: true, value: page.more, max: MAX.more, hint: "The small text under it.", input: set(page, "more") })),
      h("section", { class: "part" }, h("h2", null, "Photo"), photo,
        field({ label: "What the photo shows", value: page.photo.alt, max: 120, hint: "Read aloud to people who cannot see it, and used by Google.", input: (v) => { page.photo.alt = v; touch(); } })),
      h("section", { class: "part" },
        h("header", { class: "part-head" }, h("h2", null, "Experience"), live(() => page.jobs.length < COUNT.jobs && bracket("Add a place", () => { page.jobs.unshift({ place: "", role: "", time: "" }); touch(); drawJobs(); jobs.querySelector("input")?.focus(); }))),
        jobs),
    ],
  };
}

async function changePhoto(page, done) {
  const [file] = await pick(false);
  if (!file) return;
  let source;
  try { source = await open(file); } catch (e) { return toast(e.message, { bad: true }); }
  dialog({
    title: "New photo",
    body(el) {
      const img = h("img", { alt: "" });
      let grey = true, made, shown;
      const ok = h("button", { class: "button is-main", type: "button", onclick: async () => {
        await keep(FOLDERS.about + made.picture.file, made.files.about);
        Object.assign(page.photo, made.picture);
        touch();
        done();
        el.close();
      } }, "Use this photo");
      async function make() {
        ok.disabled = true;
        made = await forPhoto(source, grey);
        if (shown) URL.revokeObjectURL(shown);
        img.src = shown = URL.createObjectURL(made.files.about);
        ok.disabled = false;
      }
      make();
      return [h("div", { class: "photo is-new" }, img),
        toggle({ label: "Black and white", words: "Black and white, like the one now", on: true, change: (on) => { grey = on; make(); } }),
        h("p", { class: "soft" }, "A white background works best: it melts into the page."),
        h("div", { class: "window-actions" }, ok, h("button", { class: "button", type: "button", onclick: () => el.close() }, "Cancel"))];
    },
  });
}

// ── Links ──
function links() {
  const { links: l } = draft.content;
  const digits = (v) => v.replace(/\D/g, "");
  return {
    look: () => ({ page: "index.html", spot: ".cta-mail" }),
    el: [
      head("Links", "Used in the menu on every page, and at the end of Home."),
      part("WhatsApp", "The swipe button opens this chat.",
        field({ label: "Number", type: "tel", mode: "tel", value: l.whatsapp ? `+${digits(l.whatsapp)}` : "", placeholder: "+91 98765 43210", hint: "With the country code: 91 for India.", input: set(l, "whatsapp"), tidy: (v) => (digits(v) ? `+${digits(v)}` : ""), problem: (v) => !/^[1-9]\d{9,14}$/.test(digits(v)) && "Write it with the country code, like +91 98765 43210" }),
        field({ label: "First message", area: true, value: l.message, max: MAX.message, hint: "Already typed when the chat opens.", input: set(l, "message") }),
        bracket("Try it", () => window.open(whatsapp(clean(draft.content).links), "_blank", "noopener"))),
      part("Menu", null,
        linkField({ label: "Resume", value: l.resume, hint: "On Google Drive: share it as “Anyone with the link”.", input: set(l, "resume"), needed: () => true }),
        linkField({ label: "Behance", value: l.behance, input: set(l, "behance"), needed: () => true }),
        linkField({ label: "LinkedIn", value: l.linkedin, input: set(l, "linkedin"), needed: () => true }),
        field({ label: "Email", type: "email", mode: "email", value: l.email, input: set(l, "email"), problem: (v) => !isEmail(v) && "Check this address" })),
    ],
  };
}

// ── History ──
const when = (iso) => {
  const d = new Date(iso), days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 864e5);
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  return `${days === 0 ? "Today" : days === 1 ? "Yesterday" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}, ${time}`;
};
function history() {
  const box = h("div", { class: "versions" }, h("p", { class: "soft" }, "Loading…"));
  async function bring(v) {
    if (told().length && !(await ask({ title: "Bring this version back?", words: "It takes the place of your changes that are not live yet.", yes: "Bring it back" }))) return;
    const before = structuredClone(draft.content);
    try {
      use((await api(`version?sha=${v.sha}`)).content);
      toast(told().length ? "That version is loaded. Look at the preview, then publish." : "That is the version that is live now.", { undo: () => use(before) });
    } catch (e) { ui.fail(e); }
  }
  const line = (v, i) => {
    const [title, ...rest] = v.text.split("\n"), changed = rest.filter((x) => x.startsWith("- ")).map((x) => x.slice(2));
    return h("li", null,
      h("div", null, h("strong", null, when(v.at)), i === 0 && h("span", { class: "tag" }, "Newest")),
      changed.length ? h("ul", null, changed.map((x) => h("li", null, x))) : h("p", null, title.replace(/^Admin: /, "")),
      i > 0 && bracket("Bring back", () => bring(v)));
  };
  (async () => {
    try {
      const { versions } = await api("history");
      box.replaceChildren(h("ol", null, versions.map(line)));
    } catch (e) {
      box.replaceChildren(h("p", { class: "note is-bad" }, icon("alert"), h("span", null, e.message)));
      ui.fail(e, true);
    }
  })();
  return {
    look: () => ({ page: "index.html", spot: ".about" }),
    el: [head("History", "Every time you published. Bring an older version back, look at it, then publish it."), box],
  };
}

// ── Which screen belongs to an address ──
export const SECTIONS = [["projects", "Projects"], ["home", "Home"], ["about", "About"], ["links", "Links"]];
export function screen(route) {
  const [section, one] = route.split("/");
  const { projects: p, home: { cards } } = draft.content;
  if (section === "projects" && one) { const o = p.find((x) => x.id === one); if (o) return project(o); }
  if (section === "home" && one) { const o = cards.find((x) => x.id === one); if (o) return card(o); }
  return { home, about, links, history }[section]?.() || projects();
}
