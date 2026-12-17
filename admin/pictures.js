/*
  Makes every picture the right size for its place, here in the browser, so the site stays quick
  no matter how large the original is.
  Tunnel: a small one for the wall and a large one for when it is opened. Cards: cut to the card.
*/
import { h } from "./dom.js";

const SIZES = {
  large: { w: 1400, h: 1800, most: 380e3 },
  small: { area: 210000, most: 48e3 }, // the same area for every shape, as the tunnel expects
  wide: { w: 960, h: 636, most: 110e3 },
  tall: { w: 720, h: 900, most: 110e3 },
  photo: { w: 1200, h: 1500, most: 130e3 },
};
export const RATIO = { wide: 16 / 10.6, tall: 4 / 5 };

const board = (w, h) => Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
const toBlob = (canvas, type, quality) => new Promise((done) => canvas.toBlob(done, type, quality));
// Safari cannot write WebP, so it makes JPGs
let type;
const bestType = async () => (type ||= (await toBlob(board(1, 1), "image/webp"))?.type === "image/webp" ? "image/webp" : "image/jpeg");

export function pick(multiple) {
  return new Promise((done) => {
    const input = h("input", { type: "file", accept: "image/*", multiple, hidden: true });
    for (const end of ["change", "cancel"]) input.addEventListener(end, () => { input.remove(); done([...input.files]); });
    (document.querySelector("dialog[open]") || document.body).append(input); // Safari wants it in the page
    input.click();
  });
}

// A file or a blob → something to draw, the right way up
export async function open(file) {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    const img = new Image(), url = URL.createObjectURL(file);
    try {
      img.src = url;
      await img.decode();
      if (!img.naturalWidth) throw Error();
      const c = board(img.naturalWidth, img.naturalHeight);
      c.getContext("2d").drawImage(img, 0, 0);
      return c;
    } catch {
      throw Error(`“${file.name || "This file"}” could not be opened. Use a JPG, PNG or WebP.`);
    } finally { URL.revokeObjectURL(url); }
  }
}

// Draws a part of the picture in a new size. Halving in steps keeps small text in designs crisp.
function draw(source, w, h, from = { x: 0, y: 0, w: source.width, h: source.height }, grey) {
  let now = source, { x, y, w: sw, h: sh } = from;
  while (sw / 2 > w * 1.15 && sh / 2 > h * 1.15) {
    const half = board(sw / 2, sh / 2), g = half.getContext("2d");
    g.imageSmoothingQuality = "high";
    g.drawImage(now, x, y, sw, sh, 0, 0, half.width, half.height);
    [now, x, y, sw, sh] = [half, 0, 0, half.width, half.height];
  }
  const out = board(w, h), g = out.getContext("2d");
  g.fillStyle = "#fff"; // see-through parts become white, not black
  g.fillRect(0, 0, out.width, out.height);
  g.imageSmoothingQuality = "high";
  if (grey) g.filter = "grayscale(1)";
  g.drawImage(now, x, y, sw, sh, 0, 0, out.width, out.height);
  if (grey && !("filter" in g)) { // Safari
    const data = g.getImageData(0, 0, out.width, out.height), d = data.data;
    for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = d[i] * 0.2126 + d[i + 1] * 0.7152 + d[i + 2] * 0.0722;
    g.putImageData(data, 0, 0);
  }
  return out;
}
async function pack(canvas, most) {
  const kind = await bestType();
  let blob;
  for (const quality of [0.85, 0.78, 0.7, 0.6]) {
    blob = await toBlob(canvas, kind, quality);
    if (blob.size <= most) return blob;
  }
  // Very busy pictures stay heavy at any quality: then fewer pixels, shown in the same size
  while (blob.size > most * 1.2 && canvas.width > 240) {
    canvas = draw(canvas, canvas.width * 0.82, canvas.height * 0.82);
    blob = await toBlob(canvas, kind, 0.6);
  }
  return blob;
}

// Its name says what it is, and changes with the picture: browsers never show an old one
const slug = (name) => name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30).replace(/-$/, "") || "picture";
async function nameIt(name, blob) {
  const sum = new Uint8Array(await crypto.subtle.digest("SHA-256", await blob.arrayBuffer()));
  return `${slug(name)}-${[...sum.slice(0, 5)].map((b) => b.toString(16).padStart(2, "0")).join("")}.${blob.type === "image/webp" ? "webp" : "jpg"}`;
}

// Each returns { picture: for the content, files: { folder: blob } }
export async function forTunnel(file, name) {
  const source = await open(file), k = Math.min(1, SIZES.large.w / source.width, SIZES.large.h / source.height);
  const w = Math.round(source.width * k), h_ = Math.round(source.height * k), s = Math.min(1, Math.sqrt(SIZES.small.area / (w * h_)));
  const big = draw(source, w, h_);
  const large = await pack(big, SIZES.large.most), small = await pack(draw(source, w * s, h_ * s), SIZES.small.most);
  source.close?.();
  return { picture: { file: await nameIt(name, large), w, h: h_ }, files: { large, small } };
}
export async function forCard(source, part, shape, name) {
  const to = SIZES[shape], k = Math.min(1, part.w / to.w);
  const w = Math.round(to.w * k), h_ = Math.round(to.h * k);
  const card = await pack(draw(source, w, h_, part), to.most);
  return { picture: { file: await nameIt(name, card), w, h: h_ }, files: { card } };
}
export async function forPhoto(source, grey) {
  const k = Math.min(1, SIZES.photo.w / source.width, SIZES.photo.h / source.height);
  const w = Math.round(source.width * k), h_ = Math.round(source.height * k);
  const about = await pack(draw(source, w, h_, undefined, grey), SIZES.photo.most);
  return { picture: { file: await nameIt("alpesh", about), w, h: h_ }, files: { about } };
}
// The middle of a picture, cut to a shape
export function middle(source, shape) {
  const r = RATIO[shape], w = Math.min(source.width, source.height * r), high = w / r;
  return { x: (source.width - w) / 2, y: (source.height - high) / 2, w, h: high };
}

// ── Choose which part of a picture to show: drag it, zoom with the slider or the wheel ──
export function cropper(source, shape) {
  const ratio = RATIO[shape], full = middle(source, shape);
  const closest = Math.min(4, Math.max(1, full.w / (SIZES[shape].w * 0.5))); // any closer would look soft
  let zoom = 1, x = full.x + full.w / 2, y = full.y + full.h / 2;
  const canvas = h("canvas", { tabindex: "0", "aria-label": "Drag to choose the part that shows. The arrow keys work too", role: "img" });
  const slider = h("input", { type: "range", min: "1", max: closest, step: "0.01", value: "1", "aria-label": "Zoom", oninput: () => { zoom = Number(slider.value); show(); } });
  const part = () => {
    const w = full.w / zoom, high = full.h / zoom;
    x = Math.min(source.width - w / 2, Math.max(w / 2, x));
    y = Math.min(source.height - high / 2, Math.max(high / 2, y));
    return { x: x - w / 2, y: y - high / 2, w, h: high };
  };
  function show() {
    const dpr = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth * dpr;
    if (!w) return;
    if (canvas.width !== Math.round(w)) { canvas.width = Math.round(w); canvas.height = Math.round(w / ratio); }
    const g = canvas.getContext("2d"), p = part();
    g.fillStyle = "#fff";
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.imageSmoothingQuality = "high";
    g.drawImage(source, p.x, p.y, p.w, p.h, 0, 0, canvas.width, canvas.height);
  }
  let held = null;
  canvas.addEventListener("pointerdown", (e) => { held = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => {
    if (!held) return;
    const k = part().w / canvas.clientWidth;
    x -= (e.clientX - held.x) * k;
    y -= (e.clientY - held.y) * k;
    held = { x: e.clientX, y: e.clientY };
    show();
  });
  for (const end of ["pointerup", "pointercancel"]) canvas.addEventListener(end, () => (held = null));
  canvas.addEventListener("wheel", (e) => { e.preventDefault(); zoom = Math.min(closest, Math.max(1, zoom * Math.exp(-e.deltaY * 0.0012))); slider.value = zoom; show(); }, { passive: false });
  canvas.addEventListener("keydown", (e) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!step) return;
    e.preventDefault();
    x += step[0] * part().w * 0.04;
    y += step[1] * part().h * 0.04;
    show();
  });
  new ResizeObserver(show).observe(canvas);
  return { el: h("div", { class: `crop is-${shape}` }, canvas, closest > 1.05 && h("label", { class: "crop-zoom" }, h("span", null, "Zoom"), slider)), part };
}
