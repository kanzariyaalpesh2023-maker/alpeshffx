/*
  What the admin panel can change, and how it gets into the pages.

  content.json holds every word, link and picture the panel can change. render() writes them
  straight into the HTML, so the pages stay plain files and a visitor loads nothing extra.
  Used by the panel (preview), by the server when publishing (api/_admin/handle.mjs) and by
  tools/check.mjs.

  Each rule in render() finds its place by the page's own markup. If that markup changes,
  tools/check.mjs says which rule no longer fits. Run it after editing the HTML by hand.
*/

// One page per project on Home. A card opens it through its `page`; the words on it are in the HTML itself.
const CASES = ["orvex", "packaging", "social-campaigns"];
export const PAGES = ["index.html", "about.html", "all-work.html", ...CASES.map((name) => `${name}.html`), "privacy.html"];
export const DATA = "js/all-work-data.js";
export const CONTENT = "content.json";

// Longest texts that still look right in the design
export const MAX = {
  name: 48, kind: 48, button: 40,
  line: 120, title: 40, text: 220, date: 20, label: 24, intro: 60,
  lead: 260, more: 280, place: 40, role: 40, time: 24,
  message: 200, url: 500,
};
export const COUNT = {
  pictures: 30, // in one project
  smooth: 140, // in the tunnel: up to here the Work page stays quick on a phone…
  most: 200, // …and more than this is refused
  cards: 8, cardPictures: 3, links: 6, jobs: 8,
};
// Where pictures live, and the size each kind is made in
export const FOLDERS = { large: "media/all-work/large/", small: "media/all-work/small/", card: "media/work/", about: "media/about/" };

// ── Tidy: only the fields we know, in a fixed order, with clean text ──
const text = (v) => String(v ?? "")
  .replace(/[\u0000-\u0008\u000b-\u001f\u007f\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, "")
  .replace(/\s+/g, " ").trim()
  .replace(/(\p{L})'(?=\p{L}|\s|$)/gu, "$1’"); // I'm → I’m, as in the rest of the site
const plain = (v) => String(v ?? "").replace(/\s+/g, "").trim(); // links, addresses, file names
const whole = (v) => Math.max(0, Math.round(Number(v)) || 0);
const list = (v) => (Array.isArray(v) ? v : []);
const picture = (p) => ({ file: plain(p?.file), w: whole(p?.w), h: whole(p?.h) });
// A picture on a home card can also say what is in it, for Google and screen readers
const cardPicture = (p) => ({ ...picture(p), ...(text(p?.alt) && { alt: text(p.alt) }) });
const shown = (o) => (o?.hidden ? { hidden: true } : {});

export function clean(c) {
  return {
    home: {
      line: text(c?.home?.line),
      cards: list(c?.home?.cards).map((k) => ({
        id: plain(k?.id),
        ...(CASES.includes(k?.page) && { page: k.page }),
        ...shown(k),
        title: text(k?.title),
        text: text(k?.text),
        date: text(k?.date),
        shape: k?.shape === "tall" ? "tall" : "wide",
        intro: text(k?.intro),
        links: list(k?.links).map((l) => ({ label: text(l?.label), url: plain(l?.url) })),
        pictures: list(k?.pictures).map(cardPicture),
      })),
    },
    projects: list(c?.projects).map((p) => ({
      id: plain(p?.id),
      ...shown(p),
      name: text(p?.name),
      kind: text(p?.kind),
      link: plain(p?.link),
      button: text(p?.button),
      pictures: list(p?.pictures).map(picture),
    })),
    about: {
      lead: text(c?.about?.lead),
      more: text(c?.about?.more),
      photo: { ...picture(c?.about?.photo), alt: text(c?.about?.photo?.alt) },
      jobs: list(c?.about?.jobs).map((j) => ({ place: text(j?.place), role: text(j?.role), time: text(j?.time) })),
    },
    links: {
      behance: plain(c?.links?.behance),
      linkedin: plain(c?.links?.linkedin),
      email: plain(c?.links?.email),
      resume: plain(c?.links?.resume),
      whatsapp: String(c?.links?.whatsapp ?? "").replace(/\D/g, ""),
      message: text(c?.links?.message),
    },
  };
}

// ── Check: what has to be put right before publishing ──
// Each problem: what to do, and where in the panel (at). `stop` ones block publishing.
export const isLink = (v) => {
  try {
    const u = new URL(v);
    return u.protocol === "https:" && u.hostname.includes(".") && !u.username && v.length <= MAX.url;
  } catch { return false; }
};
export const isEmail = (v) => /^[^\s@"<>]+@[^\s@"<>]+\.[^\s@"<>]{2,}$/.test(v) && v.length < 120;
const isFile = (v) => /^[a-z0-9][a-z0-9-]{0,80}\.(webp|jpg)$/.test(v);
const isPicture = (p) => isFile(p.file) && p.w > 0 && p.h > 0 && p.w <= 4000 && p.h <= 4000;
const and = (a) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`);
export const visible = (a) => a.filter((o) => !o.hidden);
export const inTunnel = (c) => visible(c.projects).reduce((n, p) => n + p.pictures.length, 0);

export function check(c) {
  const out = [];
  const stop = (at, words) => out.push({ at, text: words, stop: true });
  const warn = (at, words) => out.push({ at, text: words, stop: false });
  const long = (at, who, o, names) => {
    for (const [key, word] of Object.entries(names)) if (o[key].length > MAX[key]) stop(at, `${who}: the ${word} is too long (${o[key].length} of ${MAX[key]} letters)`);
  };
  const once = (items, at, word) => {
    const ids = items.map((o) => o.id);
    if (ids.some((id, i) => !/^[a-z0-9-]{1,40}$/.test(id) || ids.indexOf(id) !== i)) stop(at, `A ${word} has a broken id. Delete it and add it again`);
  };

  // Projects. A hidden one may be unfinished.
  once(c.projects, "projects", "project");
  if (!visible(c.projects).length) stop("projects", "Show at least one project");
  for (const p of c.projects) {
    const at = `projects/${p.id}`, who = p.name || "New project";
    long(at, who, p, { name: "name", kind: "type", button: "link text" });
    if (p.pictures.length > COUNT.pictures) stop(at, `${who}: ${COUNT.pictures} pictures at most`);
    if (p.pictures.some((x) => !isPicture(x))) stop(at, `${who}: a picture is broken. Remove it and add it again`);
    if (p.link && !isLink(p.link)) stop(at, `${who}: the link has to start with https://`);
    if (p.hidden) continue;
    const missing = [!p.name && "a name", !p.kind && "a type", !p.link && "a Behance link", !p.pictures.length && "pictures"].filter(Boolean);
    if (missing.length) stop(at, `${who} needs ${and(missing)}. Or hide it for now`);
  }
  const total = inTunnel(c);
  if (total > COUNT.most) stop("projects", `${total} pictures in the tunnel is too many: ${COUNT.most} at most, or the Work page gets slow. Hide a project or remove pictures`);
  else if (total > COUNT.smooth) warn("projects", `${total} pictures in the tunnel: the Work page may feel slow on older phones. It is quickest up to ${COUNT.smooth}`);

  // Home
  if (!c.home.line) stop("home", "Home: write the line beside the headline");
  long("home", "Home", c.home, { line: "line beside the headline" });
  once(c.home.cards, "home", "card");
  if (!visible(c.home.cards).length) stop("home", "Home: show at least one card");
  if (visible(c.home.cards).length > COUNT.cards) stop("home", `Home: ${COUNT.cards} cards at most`);
  for (const k of c.home.cards) {
    const at = `home/${k.id}`, who = k.title ? `Card ${k.title}` : "New card";
    long(at, who, k, { title: "title", text: "text", date: "date", intro: "line above the links" });
    if (k.links.length > COUNT.links) stop(at, `${who}: ${COUNT.links} links at most`);
    for (const l of k.links) {
      long(at, who, l, k.links.length > 1 ? { label: "link text" } : {});
      if (k.links.length === 1 && l.label.length > MAX.button) stop(at, `${who}: the link text is too long (${l.label.length} of ${MAX.button} letters)`);
      if (l.url && !isLink(l.url)) stop(at, `${who}: the link has to start with https://`);
    }
    if (k.pictures.some((x) => x.file && !isPicture(x))) stop(at, `${who}: a picture is broken. Choose it again`);
    if (k.hidden) continue;
    const missing = [
      !k.title && "a title", !k.text && "a text",
      (!k.links.length || k.links.some((l) => !l.url || !l.label)) && "a link with its text",
      k.pictures.filter((x) => x.file).length !== COUNT.cardPictures && `${COUNT.cardPictures} pictures`,
    ].filter(Boolean);
    if (missing.length) stop(at, `${who} needs ${and(missing)}. Or hide it for now`);
  }

  // About
  if (!c.about.lead) stop("about", "About: write the introduction");
  long("about", "About", c.about, { lead: "introduction", more: "second text" });
  if (!isPicture(c.about.photo)) stop("about", "About: add a photo");
  if (c.about.jobs.length > COUNT.jobs) stop("about", `About: ${COUNT.jobs} places at most`);
  for (const j of c.about.jobs) {
    long("about", `About, ${j.place || "new place"}`, j, { place: "name", role: "role", time: "time" });
    if (!j.place || !j.role) stop("about", "About: every place needs a name and a role");
  }

  // Links
  for (const [key, word] of [["behance", "Behance"], ["linkedin", "LinkedIn"], ["resume", "resume"]])
    if (!isLink(c.links[key])) stop("links", `Links: the ${word} link has to start with https://`);
  if (!isEmail(c.links.email)) stop("links", "Links: check the email address");
  if (!/^[1-9]\d{9,14}$/.test(c.links.whatsapp)) stop("links", "Links: write the WhatsApp number with the country code, like 91 98765 43210");
  long("links", "Links", c.links, { message: "WhatsApp message" });
  return out;
}

// Every picture the pages need, as paths in the site
export function paths(c) {
  const out = new Set();
  for (const p of c.projects) for (const x of p.pictures) out.add(FOLDERS.large + x.file).add(FOLDERS.small + x.file);
  for (const k of c.home.cards) for (const x of k.pictures) if (x.file) out.add(FOLDERS.card + x.file);
  if (c.about.photo.file) out.add(FOLDERS.about + c.about.photo.file);
  return out;
}
export const isPath = (v) => Object.values(FOLDERS).some((f) => v.startsWith(f) && isFile(v.slice(f.length)));

// ── Write: the pages with this content in them ──
const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const image = (p, title) => `            <img src="${FOLDERS.card}${esc(p.file)}" width="${p.w}" height="${p.h}" alt="${esc(p.alt || title)}" loading="lazy" decoding="async" draggable="false" />`;
function card(k) {
  const tall = k.shape === "tall" ? " is-tall" : "";
  const one = k.page || k.links.length === 1; // then the whole card is the link
  return [
    k.page ? `        <a class="project${tall}" href="${k.page}">` : one ? `        <a class="project${tall}" href="${esc(k.links[0].url)}" target="_blank" rel="noopener">` : `        <div class="project${tall}">`,
    `          <div class="p-text">`,
    `            <h3>${esc(k.title)}</h3>`,
    `            <p>${esc(k.text)}</p>`,
    k.date && `            <p class="date">${esc(k.date)}</p>`,
    ...(one ? [`            <p class="go"><span>[${esc(k.page ? "See the project" : k.links[0].label)}]</span></p>`] : [
      `            <p class="go">${esc(k.intro || "See them on Behance:")}<br />`,
      ...k.links.map((l) => `              <a href="${esc(l.url)}" target="_blank" rel="noopener">[${esc(l.label)}]</a>`),
      `            </p>`,
    ]),
    `          </div>`,
    `          <div class="previews">`,
    ...k.pictures.filter((p) => p.file).map((p) => image(p, k.title)),
    `          </div>`,
    one ? `        </a>` : `        </div>`,
  ].filter(Boolean).join("\n");
}

// On a project's page: the links of its card, or the Behance profile once that card is gone
function behance(c, page) {
  const k = c.home.cards.find((o) => o.page === page), links = k?.links.filter((l) => l.url && l.label) || [];
  const go = (l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">[${esc(l.label)}]</a>`;
  if (!links.length) return go({ url: c.links.behance, label: "See more on Behance" });
  return (links.length > 1 ? `${esc(k.intro || "See them on Behance:")}<br />` : "") + links.map(go).join(" ");
}

export const whatsapp = (l) => `https://wa.me/${l.whatsapp}?text=${encodeURIComponent(l.message)}`;

const ON_EVERY_PAGE = [
  ["Behance in the menu", /(<a href=")[^"]*(" target="_blank" rel="noopener">Behance<\/a>)/, (c) => esc(c.links.behance)],
  ["LinkedIn in the menu", /(<a href=")[^"]*(" target="_blank" rel="noopener">LinkedIn<\/a>)/, (c) => esc(c.links.linkedin)],
  ["Email in the menu", /(<a href="mailto:)[^"]*(">Email<\/a>)/, (c) => esc(c.links.email)],
  ["Resume in the menu", /(<a href=")[^"]*(" target="_blank" rel="noopener">Resume<\/a>)/, (c) => esc(c.links.resume)],
];
const RULES = {
  "index.html": [
    ...ON_EVERY_PAGE,
    ["the line beside the headline", /(<p class="about">)[^]*?(<\/p>)/, (c) => esc(c.home.line)],
    ["the cards", /(<div class="projects">\n)[^]*?(\n {6}<\/div>\n {6}<a class="see-all")/, (c) => visible(c.home.cards).map(card).join("\n")],
    ["the WhatsApp button", /(<a class="swipe" href=")[^"]*(")/, (c) => esc(whatsapp(c.links))],
    ["the email under it", /(<p class="cta-mail">Opens WhatsApp, or write to )[^]*?(<\/p>)/, (c) => `<a href="mailto:${esc(c.links.email)}">${esc(c.links.email)}</a>`],
  ],
  "about.html": [
    ...ON_EVERY_PAGE,
    ["the introduction", /(<p class="me-lead">)[^]*?(<\/p>)/, (c) => esc(c.about.lead)],
    ["the second text", /(<p class="me-more">)[^]*?(<\/p>)/, (c) => esc(c.about.more)],
    ["the experience list", /(<ul class="jobs"[^>]*>\n)[^]*?( {6}<\/ul>)/, (c) => c.about.jobs.map((j) => `        <li><span>${esc(j.place)}</span><span>${esc(j.role)}</span><span>${esc(j.time)}</span></li>\n`).join("")],
    ["the resume link", /(<a class="me-resume" href=")[^"]*(")/, (c) => esc(c.links.resume)],
    ["the photo", /(<img class="me-photo" )[^>]*?( draggable="false" \/>)/, ({ about: { photo: p } }) => `src="${FOLDERS.about}${esc(p.file)}" width="${p.w}" height="${p.h}" alt="${esc(p.alt)}"`],
  ],
  "all-work.html": [
    ...ON_EVERY_PAGE,
    ["Behance without JavaScript", /(<noscript><p class="plain"><a href=")[^"]*(")/, (c) => esc(c.links.behance)],
  ],
  ...Object.fromEntries(CASES.map((page) => [`${page}.html`, [
    ...ON_EVERY_PAGE,
    ["the Behance links", /(<p class="case-go">)[^]*?(<\/p>)/, (c) => behance(c, page)],
  ]])),
  "privacy.html": [
    ...ON_EVERY_PAGE,
    ["the email", /(<p class="privacy-mail">Email: )[^]*?(<\/p>)/, (c) => `<a href="mailto:${esc(c.links.email)}">${esc(c.links.email)}</a>`],
    ["the request form", /(<form class="ask" action="mailto:)[^"]*(")/, (c) => esc(c.links.email)],
  ],
};

function data(c) {
  const q = JSON.stringify;
  return `/* Every design in the tunnel, project by project. Written by the admin panel from content.json:
   change it there, not here. pictures: file in media/all-work/small and large, then the width
   and height of the large one. */
window.PROJECTS = [
${visible(c.projects).map((p) => `  {
    name: ${q(p.name)},
    kind: ${q(p.kind)},
    link: ${q(p.link)},
    button: ${q(`[${p.button || "See it on Behance"}]`)},
    pictures: [${p.pictures.map((x) => `[${q(x.file)}, ${x.w}, ${x.h}]`).join(", ")}],
  },`).join("\n")}
];
`;
}

// pages: { "index.html": its text now, … }. Returns every file to write.
export function render(content, pages) {
  const c = clean(content), out = {};
  for (const name of PAGES) {
    let html = pages[name];
    for (const [what, place, make] of RULES[name]) {
      let n = 0;
      html = html.replace(new RegExp(place.source, "g"), (_, before, after) => (n++, before + make(c) + after));
      if (n !== 1) throw Error(`${name}: ${what} was found ${n} times instead of once`);
    }
    out[name] = html;
  }
  out[DATA] = data(c);
  return out;
}
export const write = (content, saved) => JSON.stringify({ saved, ...clean(content) }, null, 2) + "\n";

// ── Tell: what is different, in words ──
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const many = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

function compare(before, after, { at, label, describe, fields }) {
  const out = [], old = new Map(before.map((o) => [o.id, o])), now = new Set(after.map((o) => o.id));
  for (const o of after) {
    const was = old.get(o.id), name = `${label} ${describe(o) || "without a name"}`;
    if (!was) { out.push({ at: `${at}/${o.id}`, text: `${name}: new${o.pictures.length ? `, ${many(o.pictures.filter((p) => p.file).length, "picture")}` : ""}${o.hidden ? ", hidden" : ""}` }); continue; }
    const parts = Object.entries(fields).filter(([key]) => !same(was[key], o[key])).map(([, word]) => word);
    const had = new Set(was.pictures.map((p) => p.file)), has = new Set(o.pictures.map((p) => p.file));
    const more = [...has].filter((f) => f && !had.has(f)).length, less = [...had].filter((f) => f && !has.has(f)).length;
    if (more && more === less) parts.push(`${many(more, "picture")} changed`);
    else if (more || less) parts.push([more && `${many(more, "picture")} added`, less && `${many(less, "picture")} removed`].filter(Boolean).join(", "));
    else if (!same(was.pictures, o.pictures)) parts.push("picture order");
    if (!was.hidden !== !o.hidden) parts.push(o.hidden ? "now hidden" : "now shown");
    if (parts.length) out.push({ at: `${at}/${o.id}`, text: `${name}: ${parts.join(", ")}` });
  }
  for (const o of before) if (!now.has(o.id)) out.push({ at, text: `${label} ${describe(o) || "without a name"}: deleted` });
  const order = (a, b) => a.filter((o) => b.some((x) => x.id === o.id)).map((o) => o.id);
  if (!same(order(before, after), order(after, before))) out.push({ at, text: `${label}s: new order` });
  return out;
}
export function changes(before, after) {
  const a = clean(before), b = clean(after), out = [];
  out.push(...compare(a.projects, b.projects, { at: "projects", label: "Project", describe: (p) => p.name, fields: { name: "name", kind: "type", link: "link", button: "link text" } }));
  if (a.home.line !== b.home.line) out.push({ at: "home", text: "Home: line beside the headline" });
  out.push(...compare(a.home.cards, b.home.cards, { at: "home", label: "Home card", describe: (k) => k.title, fields: { title: "title", text: "text", date: "date", shape: "picture shape", intro: "line above the links", links: "links" } }));
  const about = [["lead", "introduction"], ["more", "second text"], ["photo", "photo"], ["jobs", "experience"]].filter(([key]) => !same(a.about[key], b.about[key])).map(([, word]) => word);
  if (about.length) out.push({ at: "about", text: `About: ${about.join(", ")}` });
  const links = [["behance", "Behance"], ["linkedin", "LinkedIn"], ["email", "email"], ["resume", "resume"], ["whatsapp", "WhatsApp number"], ["message", "WhatsApp message"]].filter(([key]) => a.links[key] !== b.links[key]).map(([, word]) => word);
  if (links.length) out.push({ at: "links", text: `Links: ${links.join(", ")}` });
  return out;
}
