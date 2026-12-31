/*
  The header stays on screen. Once the page moves it sits on a piece of glass,
  which turns dark or light with the section behind it. On the landing page a
  round button appears from "Here's how." on: it goes back to the top, and the
  ring round it shows how far down the page you are.
*/
(() => {
  const header = document.querySelector(".top");
  const button = document.querySelector(".to-top");
  const story = document.getElementById("process");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  // How bright the page is (0 to 1) behind a point of the screen: a design, or the section itself
  const SIZE = 16;
  const pictures = [...document.querySelectorAll(".previews img, .shot")];
  const seen = new Map();
  function brightness(img) {
    if (!seen.has(img)) {
      const ctx = Object.assign(document.createElement("canvas"), { width: SIZE, height: SIZE }).getContext("2d", { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, SIZE, SIZE);
      const { data } = ctx.getImageData(0, 0, SIZE, SIZE);
      seen.set(img, Float32Array.from({ length: SIZE * SIZE }, (_, i) => (data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11) / 255));
    }
    return seen.get(img);
  }
  function lightAt(x, y, near) {
    for (const [img, box] of near) {
      if (x < box.left || x >= box.right || y < box.top || y >= box.bottom) continue;
      const at = (v, from, size) => Math.floor(((v - from) / size) * SIZE);
      return brightness(img)[at(y, box.top, box.height) * SIZE + at(x, box.left, box.width)];
    }
    if (!story) return 1;
    const box = story.getBoundingClientRect();
    if (y < box.top || y > box.bottom) return 1;
    // The story is dark until its colour has risen past
    const lit = story.querySelector(".view.lit");
    if (!lit || lit.style.visibility !== "visible") return 0;
    const rest = parseFloat(lit.style.clipPath.slice(6)) || 0; // "inset(40% 0 0 0)": still dark above 40%
    return y < (innerHeight * rest) / 100 ? 0 : 1;
  }
  // White words on dark, dark words on light. The gap between the limits stops it flickering.
  function tone(el, y, xs) {
    const near = pictures.filter((img) => img.complete && img.naturalWidth).map((img) => [img, img.getBoundingClientRect()])
      .filter(([img, b]) => b.top < y && b.bottom > y && getComputedStyle(img).opacity > 0.5);
    const light = xs.reduce((sum, x) => sum + lightAt(x, y, near), 0) / xs.length;
    el.classList.toggle("on-dark", light < (el.classList.contains("on-dark") ? 0.52 : 0.42));
  }

  function update() {
    header.classList.toggle("is-stuck", scrollY > 8);
    const { clientWidth: w, scrollHeight } = document.documentElement;
    tone(header, 38, [0.08, 0.2, 0.35, 0.65, 0.8, 0.92].map((x) => x * w));
    if (!button) return;
    button.classList.toggle("is-on", story.getBoundingClientRect().top < innerHeight * 0.4);
    const spot = [w - 42 - Math.min(16, w * 0.01), innerHeight - 46];
    tone(button, spot[1], [spot[0] - 12, spot[0], spot[0] + 12]);
    button.style.setProperty("--read", Math.min(1, Math.max(0, scrollY / (scrollHeight - innerHeight))).toFixed(4));
  }

  // ── The lens: a picture that says, for every point of the glass, how far to look aside ──
  // Flat in the middle, steeper and steeper towards the edge, so what is behind bends and
  // mirrors there. Red, green and blue bend by slightly different amounts, as in real glass.
  const LENS = { rim: 17, bend: 30, colour: 0.06, blur: 4.5 };
  const canBend = navigator.userAgentData?.brands.some((b) => b.brand === "Chromium");

  function lens(id, w, h) {
    const k = 2, canvas = document.createElement("canvas"); // twice the size, for sharp screens
    canvas.width = w * k;
    canvas.height = h * k;
    const ctx = canvas.getContext("2d"), map = ctx.createImageData(w * k, h * k), r = h / 2;
    for (let py = 0, i = 0; py < h * k; py++) for (let px = 0; px < w * k; px++, i += 4) {
      const x = (px + 0.5) / k, y = (py + 0.5) / k;
      const dx = x - Math.min(w - r, Math.max(r, x)), dy = y - r; // from the line the round shape is drawn round
      const out = Math.hypot(dx, dy) || 1, deep = Math.max(0, r - out); // how far in from the edge
      const t = Math.max(0, 1 - deep / LENS.rim);
      const pull = 1 - Math.sqrt(1 - Math.min(1, t) ** 2); // the side of a rounded edge
      map.data[i] = 127.5 - (dx / out) * pull * 127.5;
      map.data[i + 1] = 127.5 - (dy / out) * pull * 127.5;
      map.data[i + 2] = 128;
      map.data[i + 3] = 255;
    }
    ctx.putImageData(map, 0, 0);
    const only = ["1 0 0 0 0 0 0 0 0 0 0 0 0 0 0", "0 0 0 0 0 0 1 0 0 0 0 0 0 0 0", "0 0 0 0 0 0 0 0 0 0 0 0 1 0 0"];
    document.getElementById(id)?.closest("svg").remove();
    document.body.insertAdjacentHTML("beforeend", `<svg width="0" height="0" style="position:absolute" aria-hidden="true">
      <filter id="${id}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
        <feImage href="${canvas.toDataURL()}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map"/>
        <feGaussianBlur in="SourceGraphic" stdDeviation="${LENS.blur}" result="soft"/>
        ${only.map((m, c) => `<feDisplacementMap in="soft" in2="map" scale="${LENS.bend * 2 * (1 + (1 - c) * LENS.colour)}" xChannelSelector="R" yChannelSelector="G"/>
        <feColorMatrix values="${m} 0 0 0 1 0" result="c${c}"/>`).join("")}
        <feBlend in="c0" in2="c1" mode="screen" result="rg"/><feBlend in="rg" in2="c2" mode="screen"/>
      </filter></svg>`);
  }

  let made = 0;
  function shape() {
    if (!canBend) return;
    const w = Math.round(parseFloat(getComputedStyle(header, "::after").width));
    if (w === made) return;
    made = w;
    lens("lens-bar", w, 52);
    header.style.setProperty("--lens", "url(#lens-bar)");
    if (!button || document.getElementById("lens-dot")) return;
    lens("lens-dot", 52, 52);
    button.style.setProperty("--lens", "url(#lens-dot)");
  }
  addEventListener("resize", shape);
  shape();

  // The story glides on a little after scrolling stops, so keep looking for a moment
  let until = 0, running = false;
  function frame(now) {
    update();
    running = now < until;
    if (running) requestAnimationFrame(frame);
  }
  function wake() {
    until = performance.now() + 1000;
    if (running) return;
    running = true;
    requestAnimationFrame(frame);
  }
  addEventListener("scroll", wake, { passive: true, capture: true }); // capture: also the strips of designs on a phone
  addEventListener("resize", wake);
  pictures.forEach((img) => img.addEventListener("load", wake)); // a design that arrives late
  addEventListener("pageshow", wake);
  update();

  if (!button) return;
  function toTop(behavior) {
    scrollTo({ top: 0, behavior: calm.matches ? "instant" : behavior });
    document.getElementById("hero").focus({ preventScroll: true }); // the button is about to go
  }
  button.addEventListener("click", () => toTop("smooth"));
  // The logo always means home. Already here: straight to the top, without loading the page again.
  header.querySelector(".name").addEventListener("click", (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return; // a new tab or window, as usual
    e.preventDefault();
    toTop("instant");
  });
})();
