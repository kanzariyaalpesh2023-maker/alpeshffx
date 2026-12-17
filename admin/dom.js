/* Small building blocks for the panel's screens. Text always goes in as text, never as HTML. */

// What the screens and the frame around them (admin.js) share
export const ui = {
  fresh: [], // what to bring up to date after every change, on the screen you see
  strict: false, // show what is wrong at once, not only after leaving a field
  redraw() {},
  fail() {},
};

export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (value == null || value === false) continue;
    if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
    else if (key === "value" || key === "checked" || key === "disabled") el[key] = value;
    else el.setAttribute(key, value === true ? "" : value);
  }
  el.append(...children.flat(Infinity).filter((c) => c != null && c !== false));
  return el;
}

const ICONS = {
  grip: '<path d="M7 5h.01M13 5h.01M7 10h.01M13 10h.01M7 15h.01M13 15h.01" stroke-width="2.6"/>',
  next: '<path d="m8 5 5 5-5 5"/>',
  back: '<path d="m12 5-5 5 5 5"/>',
  close: '<path d="m5.5 5.5 9 9M14.5 5.5l-9 9"/>',
  plus: '<path d="M10 4v12M4 10h12"/>',
  out: '<path d="M8 5H5v10h10v-3M11 4h5v5M16 4l-7 7"/>',
  eye: '<path d="M2 10s3-5.5 8-5.5 8 5.5 8 5.5-3 5.5-8 5.5S2 10 2 10Z"/><circle cx="10" cy="10" r="2.4"/>',
  check: '<path d="m4 10.5 4 4 8-9"/>',
  alert: '<path d="M10 6v5M10 14h.01"/><circle cx="10" cy="10" r="8"/>',
};
export function icon(name) {
  const box = document.createElement("template");
  box.innerHTML = `<svg class="icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
  return box.content.firstChild;
}

// ── Fields ──
let count = 0;
export function field({ label, hint, value = "", max, area, type = "text", placeholder, mode, problem, tidy, input, key, extra }) {
  const id = `f${++count}`;
  const left = max && h("span", { class: "field-count", "aria-hidden": "true" });
  const note = h("span", { class: "field-note", id: `${id}-note` }, hint);
  const box = h(area ? "textarea" : "input", {
    id, value, placeholder, rows: area ? "1" : null, type: area ? null : type, inputmode: mode, "data-key": key,
    "aria-describedby": `${id}-note`, autocomplete: "off", spellcheck: area ? "true" : "false", autocapitalize: area ? null : "off",
    oninput: () => { input(box.value); show(false); },
    onblur: () => {
      const better = tidy?.(box.value) ?? box.value;
      if (better !== box.value) { box.value = better; input(better); }
      show(true);
    },
  });
  function show(strict) {
    if (max) {
      const n = box.value.trim().length;
      left.textContent = `${n} / ${max}`;
      left.classList.toggle("is-over", n > max);
    }
    const over = max ? box.value.trim().length - max : 0;
    const wrong = over > 0 ? `${many(over, "letter")} too long` : problem?.(box.value.trim());
    const bad = Boolean(wrong) && (strict || el.classList.contains("is-wrong"));
    el.classList.toggle("is-wrong", bad);
    box.setAttribute("aria-invalid", bad);
    note.textContent = bad ? wrong : hint || "";
    if (area) grow(box);
  }
  const el = h("div", { class: "field" }, h("label", { for: id }, label, left), h("div", { class: "field-box" }, box, extra?.(box)), note);
  show(ui.strict);
  if (area) new ResizeObserver(() => grow(box)).observe(el);
  return el;
}
function grow(box) {
  box.style.height = "auto";
  if (box.scrollHeight) box.style.height = `${box.scrollHeight + 2}px`;
}

// Words that follow the changes while you type
export function live(make) {
  const box = h("div", { class: "live" });
  const now = () => box.replaceChildren(...[make()].flat(Infinity).filter(Boolean));
  ui.fresh.push(now);
  now();
  return box;
}

export const toggle = ({ label, on, words, change }) => h("label", { class: "switch" }, words && h("span", null, words),
  h("input", { type: "checkbox", role: "switch", checked: on, "aria-label": label, onchange: (e) => change(e.target.checked) }), h("i"));

export function choice({ label, options, value, change }) {
  const name = `c${++count}`;
  return h("fieldset", { class: "choice" }, h("legend", null, label),
    h("div", { class: "choice-row" }, options.map(([id, words]) => h("label", null, h("input", { type: "radio", name, checked: id === value, onchange: () => change(id) }), h("span", null, words)))));
}

// ── Messages at the bottom ──
let shelf;
export function toast(words, { undo, bad } = {}) {
  shelf ||= document.body.appendChild(h("div", { class: "toasts", popover: "manual", role: "status", "aria-live": "polite" }));
  const el = h("div", { class: bad ? "toast is-bad" : "toast" }, h("span", null, words), undo && h("button", { type: "button", onclick: () => { undo(); gone(); } }, "Undo"));
  const gone = () => { el.classList.add("is-gone"); setTimeout(() => el.remove(), 300); };
  shelf.append(el);
  while (shelf.children.length > 3) shelf.firstChild.remove();
  try { // on top again, also over a window that is open
    if (shelf.matches(":popover-open")) shelf.hidePopover();
    shelf.showPopover();
  } catch { /* an older browser: then it lies under the window */ }
  setTimeout(gone, undo ? 9000 : bad ? 8000 : 4500);
}

// ── A window over the page ──
export function dialog({ title, wide, body, closed }) {
  const x = h("button", { class: "icon-button", type: "button", "aria-label": "Close", onclick: () => el.close() }, icon("close"));
  const el = h("dialog", { class: wide ? "window is-wide" : "window", "aria-label": title },
    h("header", null, h("h2", { tabindex: "-1" }, title), x), h("div", { class: "window-body" }));
  const inside = el.querySelector(".window-body");
  inside.append(...[body(el, inside)].flat(Infinity).filter(Boolean));
  el.addEventListener("close", () => { el.remove(); closed?.(); });
  el.addEventListener("pointerdown", (e) => { if (e.target === el && !el.dataset.busy) el.close(); });
  el.addEventListener("cancel", (e) => el.dataset.busy && e.preventDefault());
  document.body.append(el);
  el.showModal();
  el.querySelector("h2").focus();
  return el;
}
export const ask = ({ title, words, yes, no = "Cancel", bad }) => new Promise((answer) => {
  let said = false;
  dialog({
    title,
    closed: () => answer(said),
    body: (el) => [h("p", null, words), h("div", { class: "window-actions" },
      h("button", { class: bad ? "button is-bad" : "button is-main", type: "button", onclick: () => { said = true; el.close(); } }, yes),
      h("button", { class: "button", type: "button", onclick: () => el.close() }, no))],
  });
});

// ── A list to put in another order: drag the dots, or use the arrow keys on them ──
export function sortable(list, moved) {
  const rows = () => [...list.children].filter((el) => el.matches(".row"));
  const scroller = () => list.closest(".main");
  list.addEventListener("keydown", (e) => {
    const step = { ArrowUp: -1, ArrowDown: 1 }[e.key], grip = e.target.closest(".grip");
    if (!step || !grip) return;
    e.preventDefault();
    const all = rows(), from = all.indexOf(grip.closest(".row")), to = from + step;
    if (to < 0 || to >= all.length) return;
    all[to][step < 0 ? "before" : "after"](all[from]);
    moved(from, to);
    grip.focus();
  });
  list.addEventListener("pointerdown", (e) => {
    const grip = e.target.closest(".grip");
    if (!grip || e.button) return;
    e.preventDefault();
    grip.focus();
    const row = grip.closest(".row"), all = rows(), from = all.indexOf(row), main = scroller();
    const boxes = all.map((r) => r.getBoundingClientRect()), high = boxes[from].height, startScroll = main.scrollTop;
    let to = from, y = e.clientY, frame = 0;
    const place = () => {
      const edge = main.getBoundingClientRect(), pull = y < edge.top + 60 ? -8 : y > edge.bottom - 60 ? 8 : 0;
      if (pull) main.scrollTop += pull;
      const by = y - e.clientY + main.scrollTop - startScroll, middle = boxes[from].top + high / 2 + by;
      row.style.transform = `translateY(${by}px)`;
      to = all.filter((r, i) => i !== from && boxes[i].top + boxes[i].height / 2 < middle).length;
      all.forEach((r, i) => {
        if (i === from) return;
        const shift = i > from && i <= to ? -high : i < from && i >= to ? high : 0;
        r.style.transform = shift ? `translateY(${shift}px)` : "";
      });
      frame = requestAnimationFrame(place);
    };
    const move = (ev) => { if (ev.pointerId === e.pointerId) y = ev.clientY; };
    const drop = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      cancelAnimationFrame(frame);
      for (const type of ["pointermove", "pointerup", "pointercancel"]) grip.removeEventListener(type, type === "pointermove" ? move : drop);
      list.classList.remove("is-sorting");
      row.classList.remove("is-held");
      all.forEach((r) => (r.style.transform = ""));
      if (ev.type === "pointercancel" || to === from) return;
      all[to][to < from ? "before" : "after"](row);
      moved(from, to);
    };
    grip.setPointerCapture(e.pointerId);
    for (const type of ["pointermove", "pointerup", "pointercancel"]) grip.addEventListener(type, type === "pointermove" ? move : drop);
    list.classList.add("is-sorting");
    row.classList.add("is-held");
    frame = requestAnimationFrame(place);
  });
  return list;
}
export const grip = (name) => h("button", { class: "grip", type: "button", "aria-label": `Move ${name}. Drag, or use the up and down arrow keys` }, icon("grip"));
export const move = (array, from, to) => array.splice(to, 0, ...array.splice(from, 1));

export const size = (bytes) => (bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1e6).toFixed(1)} MB`);
export const many = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
export const id = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => "abcdefghjkmnpqrstuvwxyz23456789"[b % 31]).join("");
