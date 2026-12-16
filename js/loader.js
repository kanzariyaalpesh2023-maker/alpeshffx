/*
  Loading screen: words sit on rings around a 0–100% counter. Each word comes
  in as a readable arc, then its letters scatter round the ring. Towards the
  end the words re-form one after another, never all together; when `endOn`
  lands the count is at 100% and the rings open onto the page.
*/
(() => {
  const CONFIG = {
    // Inner ring → outer ring: who, then what.
    // `lean`: where the word reads, in degrees off the top (+ right, − left).
    words: [
      { text: "ALPESH", lean: 24 },
      { text: "KANZARIYA", lean: -20 },
      { text: "CREATIVE", lean: -9 },
      { text: "DESIGNER", lean: 19 },
      { text: "BRANDING", lean: -16 },
      { text: "PACKAGING", lean: 8 },
      { text: "CAMPAIGNS", lean: 17 },
      { text: "TYPOGRAPHY", lean: -12 },
    ],
    // All times in seconds
    stagger: 0.2, // delay between one word coming in and the next
    scatter: 2.6, // how long a word takes to scatter after it comes in
    firstWord: 2.8, // when the first word re-forms
    perWord: 0.55, // gap between one word re-forming and the next
    gather: 1.05, // how long a word takes to re-form (and to scatter again)
    read: 0.03, // extra stillness while a re-formed word is readable
    endOn: 2, // how many words re-form before the page opens: ALPESH, KANZARIYA
    hold: 0.12, // pause on the last word at 100%
    exit: 1.4, // how long each ring takes to open out
    exitStagger: 0.05,
    fade: 0.8, // page fading in; matches .loader transition in loader.css
    oncePerVisit: true, // plays once per visit, not again on later pages
    assets: [], // image URLs the landing page needs before it shows
  };

  const root = document.getElementById("loader");
  const page = document.getElementById("page");
  const canvas = root.querySelector("canvas");
  const count = root.querySelector(".loader-count");
  const ctx = canvas.getContext("2d");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const TAU = Math.PI * 2;
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const smooth = (v) => ((v = clamp(v)), v * v * (3 - 2 * v));
  // Softer start and stop than smooth(): no visible jerk as letters set off or land.
  const glide = (v) => ((v = clamp(v)), v * v * v * (v * (v * 6 - 15) + 10));
  const mix = (a, b, k) => a + (b - a) * k;

  let W, H, rings, size, sprites;

  function layout() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = root.clientWidth;
    H = root.clientHeight;
    if (!W || !H) return;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const { words } = CONFIG;
    const outer = Math.min(W * 0.45, H * 0.4);
    const inner = outer * 0.4;
    const gap = (outer - inner) / (words.length - 1);
    size = gap * 0.74;

    const css = getComputedStyle(document.documentElement);
    const font = css.getPropertyValue("--sans");
    ctx.font = `600 ${size}px ${font}`;
    ctx.imageSmoothingQuality = "high";

    // Draw each letter once, then move that picture. Browsers nudge live text
    // to whole pixels, which makes slowly turning letters shiver.
    const box = size * 1.6;
    const scale = dpr * 2;
    sprites = { box };
    for (const c of new Set(words.map((w) => w.text).join(""))) {
      const s = document.createElement("canvas");
      s.width = s.height = Math.ceil(box * scale);
      const g = s.getContext("2d");
      g.font = `600 ${size * scale}px ${font}`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = css.getPropertyValue("--ink").trim();
      g.fillText(c, s.width / 2, s.height / 2);
      sprites[c] = s;
    }

    rings = words.map((w, i) => {
      const r = inner + gap * i;
      const chars = [...w.text];
      const widths = chars.map((c) => ctx.measureText(c).width + size * 0.2);
      const total = widths.reduce((a, b) => a + b, 0);
      let x = -total / 2;
      const letters = chars.map((c, n) => {
        const tight = (x + widths[n] / 2) / r; // angle inside the readable arc
        x += widths[n];
        return { c, tight, even: ((n - (chars.length - 1) / 2) / chars.length) * TAU };
      });
      return { r, letters, lean: (w.lean / 360) * TAU };
    });
  }

  const cycle = () => rings.length * CONFIG.perWord + 0.4;
  const firstRead = (i) => CONFIG.firstWord + i * CONFIG.perWord;
  const earliestEnd = () => firstRead(CONFIG.endOn - 1);

  // The word to end on: normally `endOn`. After a slow load, the next one whose
  // followers have not started to gather yet, so nothing jumps.
  function pickEnd(clock) {
    const n = rings.length;
    const landing = (j) => firstRead(j % n) + Math.floor(j / n) * cycle();
    let j = CONFIG.endOn - 1;
    while (landing(j) < clock || landing(j + 1) < clock + CONFIG.gather + 0.25) j++;
    return landing(j);
  }

  // 0 = readable word, 1 = scattered evenly round the ring. `endAt` is the
  // moment the last word lands; no word gathers after it.
  function spread(i, t, endAt) {
    const first = firstRead(i);
    const upTo = (endAt === null ? t : Math.min(t, endAt)) + 0.001;
    const before = upTo < first ? -Infinity : first + Math.floor((upTo - first) / cycle()) * cycle();
    const after = upTo < first ? first : before + cycle();
    const held = endAt !== null && Math.abs(before - endAt) < 0.001 ? CONFIG.hold : 0;
    const since = t - before - held;
    const until = endAt !== null && after > endAt + 0.001 ? Infinity : after - t;
    const apart = glide((Math.min(Math.max(0, since), until) - CONFIG.read) / CONFIG.gather);
    const s = Math.sin((Math.PI / 2) * smooth((t - i * CONFIG.stagger) / CONFIG.scatter));
    return apart * s * s;
  }

  // Each ring swings round while its letters are apart, and is back at its
  // own lean whenever its word is readable.
  function swing(i, t) {
    const start = i * CONFIG.stagger;
    const first = firstRead(i);
    const u = t < first ? clamp((t - start) / (first - start)) : ((t - first) / cycle()) % 1;
    return 0.55 * Math.sin(TAU * smooth(u));
  }

  const leaving = (i, t, endAt) =>
    endAt === null ? 0 : clamp((t - endAt - CONFIG.hold - i * CONFIG.exitStagger) / CONFIG.exit);

  // Average the motion over a short moment either side of `t`, so letters
  // ease through every change of direction instead of turning sharply.
  const SOFTEN = Array.from({ length: 13 }, (_, n) => {
    const x = (n - 6) / 7;
    return { dt: x * 0.2, weight: (1 + Math.cos(Math.PI * x)) / 14 };
  });
  function pose(i, t, endAt) {
    let k = 0;
    let turn = 0;
    let grow = 0;
    for (const { dt, weight } of SOFTEN) {
      const out = leaving(i, t + dt, endAt) ** 2;
      k += spread(i, t + dt, endAt) * weight;
      turn += (swing(i, t + dt) + out * 0.9) * weight;
      grow += out * 0.35 * weight;
    }
    return { k, turn, grow };
  }

  function draw(t, endAt) {
    ctx.clearRect(0, 0, W, H);
    rings.forEach((ring, i) => {
      const seen = smooth((t - i * CONFIG.stagger) / 0.7);
      const alpha = seen * (1 - smooth(leaving(i, t, endAt) * 1.15));
      if (alpha <= 0.003) return;

      const { k, turn, grow } = pose(i, t, endAt);
      const r = ring.r * mix(0.9, 1, seen) * (1 + grow);
      ctx.globalAlpha = alpha;
      for (const l of ring.letters) {
        const a = mix(l.tight, l.even, k) + ring.lean + turn;
        ctx.save();
        ctx.translate(W / 2 + Math.sin(a) * r, H / 2 - Math.cos(a) * r);
        ctx.rotate(a);
        ctx.drawImage(sprites[l.c], -sprites.box / 2, -sprites.box / 2, sprites.box, sprites.box);
        ctx.restore();
      }
    });
    ctx.globalAlpha = 1;
  }

  // Real loading: page load, plus any images listed in CONFIG.assets.
  function trackLoading() {
    const jobs = [
      new Promise((done) => (document.readyState === "complete" ? done() : addEventListener("load", done, { once: true }))),
      ...CONFIG.assets.map(
        (src) =>
          new Promise((done) => {
            const img = new Image();
            img.onload = img.onerror = done;
            img.src = src;
          })
      ),
    ];
    const state = { part: 0 };
    let finished = 0;
    jobs.forEach((j) => j.then(() => (state.part = ++finished / jobs.length)));
    return state;
  }

  let frame = 0;

  function finish() {
    cancelAnimationFrame(frame);
    root.classList.add("is-leaving", "is-done");
    page.inert = false;
    document.documentElement.style.overflow = "";
    dispatchEvent(new Event("loader:done")); // the landing page starts its own intro here
  }

  function setCount(n) {
    count.textContent = `${n}%`;
    root.setAttribute("aria-valuenow", n);
  }

  function play() {
    cancelAnimationFrame(frame);
    root.classList.remove("is-leaving", "is-done");
    count.classList.remove("is-hidden");
    page.inert = true;
    document.documentElement.style.overflow = "hidden";
    setCount(0);
    layout();

    const loading = trackLoading();
    const exitLength = CONFIG.exit + CONFIG.exitStagger * (rings.length - 1);
    let clock = 0;
    let last = null;
    let endAt = null; // when the last word lands, once loading is complete
    let shown = 0;

    const tick = (now) => {
      // Cap the step so a background tab or a slow frame never skips ahead.
      clock += last === null ? 0 : Math.min(0.05, (now - last) / 1000);
      last = now;

      if (still.matches) {
        // Reduced motion: one still, readable frame, then the page.
        draw(firstRead(rings.length - 1), firstRead(rings.length - 1));
        setCount(Math.round(loading.part * 100));
        if (loading.part === 1 && clock > 0.8) return finish();
        frame = requestAnimationFrame(tick);
        return;
      }

      if (endAt === null && loading.part === 1) endAt = pickEnd(clock);
      const target = Math.min(clock / (endAt || earliestEnd()), loading.part === 1 ? 1 : 0.9);
      shown = Math.max(shown, target);
      setCount(Math.round(shown * 100));
      draw(clock, endAt);

      if (endAt !== null) {
        const exitT = clock - endAt - CONFIG.hold;
        if (exitT > 0) count.classList.add("is-hidden");
        if (exitT > exitLength * 0.6) root.classList.add("is-leaving");
        if (exitT > exitLength * 0.6 + CONFIG.fade) return finish();
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }

  // Coming back from another page of this site, such as About: no second loading screen.
  function returning() {
    const how = performance.getEntriesByType("navigation")[0]?.type;
    return how === "back_forward" || (how === "navigate" && document.referrer.startsWith(`${location.origin}/`));
  }

  // No loading screen this time, so nothing on the page waits for it either
  function skip() {
    document.documentElement.classList.add("is-quick");
    finish();
  }

  async function start() {
    if (returning()) return skip();
    if (CONFIG.oncePerVisit) {
      let seen = false;
      try {
        seen = sessionStorage.getItem("loader") === "1";
        sessionStorage.setItem("loader", "1");
      } catch {} // storage blocked: just play it
      if (seen) return skip();
    }
    // Wait briefly for the font so letters don't change shape mid-animation.
    await Promise.race([document.fonts.load("600 20px 'Instrument Sans'", "A"), new Promise((r) => setTimeout(r, 1200))]);
    play();
  }

  addEventListener("resize", layout);
  root.addEventListener("click", finish);
  addEventListener("keydown", (e) => e.key === "Escape" && !root.classList.contains("is-done") && finish());
  document.getElementById("replay")?.addEventListener("click", play);

  window.Loader = { play, draw, layout, finish, config: CONFIG };
  start();
})();
