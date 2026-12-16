/*
  Process section. The screen holds still while scrolling tells how any project
  goes: everything that could be said, the few things that should be, one idea
  found among many dots, its sketch, its colour, its tuning, and every format it
  ends up on.

  `p` is the place in the story; STEPS says where each step begins.
*/
(() => {
  const END = 6.6;
  const STEPS = [0, 0.95, 1.95, 2.95, 4.35, 5.45];

  // Where each word starts: across and down the screen (0 to 1), tilt, size.
  const WIDE = [
    [0.17, 0.27, -8, 1.15], [0.47, 0.25, 4, 1.3], [0.79, 0.3, 9, 1], [0.26, 0.5, 6, 0.95],
    [0.57, 0.48, -6, 1.45], [0.87, 0.58, -10, 1.05], [0.38, 0.73, -4, 1.35], [0.7, 0.77, 7, 1],
  ];
  const TALL = [
    [0.2, 0.22, -8, 1], [0.6, 0.25, 5, 1.2], [0.72, 0.37, 7, 0.95], [0.18, 0.42, 7, 1],
    [0.5, 0.5, -6, 1.3], [0.72, 0.625, -7, 1], [0.24, 0.66, -5, 1.2], [0.6, 0.77, 7, 1],
  ];
  // What stays, on which side of the form, and how high (the form is 2 tall, 0 is its middle).
  const KEEP = {
    simple: { side: -1, y: -0.38 },
    bold: { side: 1, y: 0 },
    warm: { side: -1, y: 0.38 },
  };
  // Background and form, tried one after the other while refining. It comes back to the first.
  const LOOKS = [
    ["f3d65c", "2746f5"], ["f6bccf", "e8412a"], ["bfe0cb", "0c6b47"],
  ].map((pair) => pair.map((hex) => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)));
  const PAPER = [245 / 255, 245 / 255, 243 / 255];

  // The formats, left to right: width and height (1 is the poster's height), then
  // their place on a phone (column, row).
  const MARK = '<svg class="mark" viewBox="-1 -1 2 2"><use href="#mark" x="-1" y="-1" width="2" height="2"/></svg>';
  const FORMATS = [
    ["Branding", "cards", 0.86, 0.62, 0, 0, `<div class="sheet">${MARK}</div><div class="sheet">${MARK}<p>Alpesh Kanzariya<br>Creative Designer</p></div>`],
    ["Print", "poster", 0.7, 1, 0, 1, `<div class="sheet">${MARK}<p>You bring<br>the idea</p></div>`],
    ["Element", "", 0.84, 0.84, 1, 0, ""], // the form itself lands here
    ["Packaging", "pack", 0.82, 0.9, 1, 1, `<div class="cube"><div class="front">${MARK}</div><div class="side">${MARK}</div><div class="left">${MARK}</div><div class="lid"></div></div>`],
    ["Digital", "phone", 0.47, 0.96, 2, 1, `<div class="sheet"><div>${MARK}</div><p>I make it<br>( visible )</p></div>`],
    ["Social", "post", 0.64, 0.64, 2, 0, `<div class="sheet">${MARK}</div>`],
  ];
  const HOME = 2;

  const root = document.getElementById("process");
  const pin = root.querySelector(".pin");
  const dark = root.querySelector(".view");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const part = (v, from, length) => clamp((v - from) / length);
  const soft = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const settle = (t) => 1 - Math.pow(1 - t, 3);

  // ── Build: the parts that are only decoration, then the second, lit copy ──
  const scene = dark.querySelector(".scene");
  const add = (tag, name, html = "") => {
    const el = document.createElement(tag);
    el.className = name;
    el.innerHTML = html;
    scene.append(el);
    return el;
  };
  // The line from each step to the next, and the dot that travels along it
  dark.querySelectorAll(".steps li:not(:last-child)").forEach((li) => {
    li.append(document.createElement("i"));
    li.lastChild.append(document.createElement("b"));
  });
  pin.insertAdjacentHTML("beforeend", `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${Form.mark("mark")}</svg>`);
  scene.insertAdjacentHTML("beforeend", `<svg class="guides" viewBox="-1 -1 2 2">${[
    ...Form.petals.slice(0, Form.petals.length / 2).map(([c, s]) => `<path d="M${-c * 1.22} ${-s * 1.22}L${c * 1.22} ${s * 1.22}"/>`),
    `<circle r="1"/><circle r="${Form.reach}"/>`,
    ...Form.petals.map(([c, s]) => `<circle cx="${c * Form.reach}" cy="${s * Form.reach}" r="${Form.width}"/>`),
  ].join("")}</svg>`);
  FORMATS.forEach(([name, kind, w, h, , , html]) => {
    const el = add("div", `it ${kind}`, html);
    el.style.setProperty("--w", w);
    el.style.setProperty("--h", h);
    add("span", "label", name);
  });
  scene.querySelectorAll("[data-keep]").forEach((n) => {
    add("div", "lead");
    add("span", "why").textContent = n.dataset.as;
  });

  const lit = dark.cloneNode(true);
  lit.classList.add("lit");
  lit.setAttribute("aria-hidden", "true");
  lit.querySelector("[id]").removeAttribute("id");
  pin.append(lit);

  const both = (selector) => {
    const a = dark.querySelectorAll(selector);
    const b = lit.querySelectorAll(selector);
    return [...a].map((el, i) => [el, b[i]]);
  };
  const set = (pair, name, value) => pair.forEach((el) => (el.style[name] = value));

  let keeps = 0;
  const notes = both(".note").map((pair, i) => {
    const keep = KEEP[pair[0].dataset.keep];
    return { pair, keep, order: i - keeps, born: null, lead: keep && lit.querySelectorAll(".lead")[keeps], why: keep && lit.querySelectorAll(".why")[keep ? keeps++ : 0] };
  });
  const tops = both(".p-top")[0];
  const steps = both(".steps li");
  const says = both(".says p");
  const formats = [...lit.querySelectorAll(".it")];
  const names = [...lit.querySelectorAll(".label")];
  const cube = lit.querySelector(".cube");
  const guides = dark.querySelector(".guides");
  const strokes = [...guides.children];

  const canvas = document.createElement("canvas");
  canvas.className = "form";
  canvas.setAttribute("aria-hidden", "true");
  pin.append(canvas);
  const form = Form.create(canvas);
  const flat = form ? null : lit.querySelector(".scene").appendChild(Object.assign(document.createElement("div"), { className: "flat", innerHTML: MARK }));

  // ── Sizes ──
  let W, H, R, u, dpr, edge, under, cx, cy, tall, scale, places, room;
  function measure() {
    W = pin.clientWidth;
    H = pin.clientHeight;
    tall = W < 760;
    edge = parseFloat(getComputedStyle(dark.querySelector(".says")).left);
    const header = dark.querySelector(".p-top");
    room = parseFloat(getComputedStyle(root).getPropertyValue("--bar")) + 21; // kept free for the site header, as in process.css
    under = header.offsetTop + header.offsetHeight; // where the heading and journey end
    R = (tall ? Math.min(H * 0.4, W * 0.5) : Math.min(H * 0.54, W * 0.4)) / 2; // the form, middle to tip
    cx = W / 2;
    cy = tall ? H * 0.5 : Math.max(H * 0.52, under + H * 0.03 + R); // clear of the journey
    dpr = Math.min(2, devicePixelRatio || 1);
    const wide = Math.round(W * dpr), high = Math.round(H * dpr);
    if (canvas.width !== wide) canvas.width = wide;
    if (canvas.height !== high) canvas.height = high;
    guides.style.width = guides.style.height = `${R * 2}px`;
    guides.style.transform = `translate(${cx - R}px, ${cy - R}px)`;

    // Where every format ends up: one row, or two rows of three on a phone
    if (tall) {
      u = Math.min(W * 0.37, H * 0.23);
      const column = (W - 32) / 3, row = u * 1.5;
      places = FORMATS.map(([, , , , c, r]) => [cx + (c - 1) * column, cy + (r - 0.5) * row - u * 0.08]);
    } else {
      const total = FORMATS.reduce((sum, f) => sum + f[2], 0), gaps = FORMATS.length - 1;
      const row = W - edge * 2;
      u = Math.min(row / (total + gaps * 0.15), H * 0.42);
      const gap = Math.min(u * 0.34, (row - total * u) / gaps);
      let x = cx - (total * u + gaps * gap) / 2;
      places = FORMATS.map(([, , w]) => {
        const at = [x + (w * u) / 2, cy - u * 0.06];
        x += w * u + gap;
        return at;
      });
    }
    pin.style.setProperty("--u", `${u}px`);
    const base = parseFloat(getComputedStyle(notes[0].pair[0]).fontSize);
    scale = (tall ? 18 : clamp(W * 0.02, 21, 36)) / base; // size of a word once it is a label
    for (const n of notes) {
      n.w = n.pair[0].offsetWidth;
      n.h = n.pair[0].offsetHeight;
      n.whyW = n.why ? n.why.offsetWidth : 0;
    }
  }

  // ── One frame of the story ──
  let step = -1;
  function draw(p, now) {
    const at = STEPS.findLastIndex((s) => p >= s);
    if (at !== step) {
      step = at;
      [steps, says].forEach((list) => list.forEach((pair, i) => pair.forEach((el) => {
        el.classList.toggle("is-on", i === step);
        el.classList.toggle("is-past", i < step);
      })));
    }
    steps.forEach((pair, i) => {
      const next = STEPS[i + 1];
      if (next === undefined) return;
      const go = calm.matches ? +(p >= next) : part(p, STEPS[i], next - STEPS[i]);
      pair.forEach((el) => {
        el.style.setProperty("--go", go.toFixed(4));
        el.classList.toggle("is-moving", go > 0.02 && go < 0.98);
      });
    });

    const colour = part(p, 3, 0.95);
    const spread = soft(part(p, 5.45, 0.75)); // one idea becomes every format
    const labels = 1 - part(p, 4.2, 0.15);

    // Words
    const spots = tall ? TALL : WIDE;
    const screenTop = pin.getBoundingClientRect().top;
    notes.forEach((n, i) => {
      const [sx, sy, tilt, size] = spots[i];
      const room = (n.w * size) / 2 + (tall ? 16 : edge); // never past the page's side space
      // The words share the space between the journey and the caption
      const high = tall ? mix(under + H * 0.05, H * 0.77, (sy - 0.22) / 0.55) : mix(under + H * 0.1, H * 0.8, (sy - 0.25) / 0.52);
      let x = clamp(sx * W, room, W - room), y = high, turn = tilt, s = size, show = 1;
      // Arrives once it is on screen, then drifts a little until the editing starts.
      if (n.born === null && screenTop + y < innerHeight * 0.97) n.born = now + i * 45;
      const b = n.born === null ? 0 : calm.matches ? 1 : settle(part(now, n.born, 800));
      show = b;
      const loose = calm.matches ? 0 : 1 - part(p, 0.7, 0.4);
      y += (1 - b) * 46 + Math.sin(now / 1700 + i * 1.9) * 5 * loose;
      turn += Math.sin(now / 2300 + i * 2.7) * 0.9 * loose + (1 - b) * tilt;

      if (n.keep) {
        const { side } = n.keep;
        const t = soft(part(p, 0.98 + i * 0.03, 0.55));
        const rim = cx + side * (R * 1.08 + (tall ? 8 : W * 0.05)); // the labels' inner edge
        const half = (n.w * scale) / 2;
        const ay = cy + n.keep.y * R;
        x = mix(x, rim + side * half, t);
        y = mix(y, ay, t);
        turn *= 1 - t;
        s = mix(s, scale, t);
        show *= labels;
        const l = settle(part(p, 3.75 + n.order * 0.06, 0.3));
        const from = rim - side * 10, to = cx + side * R * 0.45; // ends behind the form
        n.lead.style.width = `${Math.abs(to - from)}px`;
        n.lead.style.transform = `translate(${from}px, ${ay}px) ${side > 0 ? "rotate(180deg)" : ""} scaleX(${l})`;
        n.lead.style.opacity = l > 0 ? labels : 0;
        n.why.style.textAlign = side < 0 ? "right" : "left";
        n.why.style.transform = `translate(${side < 0 ? rim - n.whyW : rim}px, ${ay + (n.h * scale) / 2 + 3}px)`;
        n.why.style.opacity = 0.7 * l * labels;
      } else {
        // Not this time: it sinks a little and goes
        const gone = soft(part(p, 0.95 + n.order * 0.08, 0.4));
        y += gone * 34;
        show *= 1 - gone;
      }
      set(n.pair, "transform", `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) translate(-50%, -50%) rotate(${turn.toFixed(2)}deg) scale(${s.toFixed(4)})`);
      set(n.pair, "opacity", show);
    });

    // Background: the edge of colour rises, the looks are tried, then it clears
    const tries = [part(p, 4.5, 0.2), part(p, 4.8, 0.2), part(p, 5.1, 0.2)].map(soft);
    const [ground, tint] = [0, 1].map((k) => [0, 1, 2].map((c) =>
      tries.reduce((v, t, i) => mix(v, LOOKS[(i + 1) % 3][k][c], t), LOOKS[0][k][c])));
    const behind = ground.map((v, c) => mix(v, PAPER[c], spread));
    const css = `rgb(${behind.map((v) => Math.round(v * 255)).join(" ")})`;
    lit.style.visibility = colour > 0 ? "visible" : "hidden";
    lit.style.clipPath = colour < 1 ? `inset(${((1 - colour) * 100).toFixed(3)}% 0 0 0)` : "none";
    lit.style.background = css;
    root.style.backgroundColor = colour < 1 ? "" : css;

    // Construction lines
    const plan = part(p, 1.8, 0.55);
    guides.style.visibility = plan > 0 ? "visible" : "hidden";
    strokes.forEach((el, i) => {
      el.style.opacity = soft(part(plan, (i / strokes.length) * 0.6, 0.4));
    });

    // The form: found among the dots, held still for the sketch, then free to turn
    const found = settle(part(p, 0.75, 1.15));
    const free = soft(part(p, 3.5, 0.8));
    const spin = soft(part(p, 4.4, 1));
    const sway = calm.matches ? 0 : now / 1000;
    const [hx, hy] = places[HOME];
    const x = mix(cx, hx, spread), y = mix(cy, hy, spread);
    const size = mix(R, (FORMATS[HOME][2] * u) / 2, spread);
    if (form) form.render({
      x, y, dpr, scale: size, line: colour,
      turn: [
        (1 - found) * 0.9 + free * (0.34 + Math.sin(sway * 0.7) * 0.07),
        (found - 1) * 3.4 + free * (-0.46 + Math.sin(sway * 0.5) * 0.12) + spin * Math.PI * 2,
        free * 0.12 + spin * 0.4,
      ],
      gather: part(p, 0.7, 0.7),
      cube: soft(part(p, 1.3, 0.22)),
      petal: soft(part(p, 1.6, 0.32)),
      fade: 1 - part(p, 2.1, 0.5),
      sketch: part(p, 1.95, 0.95),
      puff: Math.sin(Math.PI * part(p, 4.45, 0.9)) * 0.05,
      ink: PAPER, tint, around: behind, time: sway,
    });
    if (flat) {
      flat.style.width = flat.style.height = `${size * 2}px`;
      flat.style.transform = `translate(${x - size}px, ${y - size}px)`;
    }

    // Every format comes out from behind the form to its own place
    FORMATS.forEach(([, , w, h], i) => {
      const far = Math.abs(i - HOME), side = Math.sign(i - HOME);
      const t = i === HOME ? spread : settle(part(p, 5.5 + far * 0.07, 0.65));
      const [tx, ty] = places[i];
      const el = formats[i], name = names[i];
      el.style.visibility = t > 0 ? "visible" : "hidden";
      el.style.transform = `translate(${mix(x, tx, t) - (w * u) / 2}px, ${mix(y, ty, t) - (h * u) / 2}px) rotate(${((1 - t) * side * 24).toFixed(2)}deg) scale(${mix(0.2, 1, t).toFixed(4)})`;
      name.style.opacity = part(p, 6, 0.3) * 0.7;
      name.style.transform = `translate(${tx}px, ${ty + u * 0.6}px) translateX(-50%)`;
    });
    cube.style.setProperty("--spin", `${(-36 - (1 - settle(part(p, 5.55, 0.85))) * 200).toFixed(2)}deg`);
  }

  // ── Follow the scroll, a little softened so a mouse wheel never steps ──
  let pos = null, last = 0, awake = false;
  function frame(now) {
    if (!awake) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const box = root.getBoundingClientRect();
    const target = clamp(-box.top / (box.height - H)) * END;
    if (calm.matches) pos = [0.5, 1.94, 2.94, 4.19, 5.4, END][STEPS.findLastIndex((s) => target >= s)];
    else pos = pos === null ? target : pos + (target - pos) * (1 - Math.exp(-9 * dt));
    if (Math.abs(target - pos) < 0.0005) pos = target;
    const corner = `${(28 * clamp(box.top / (innerHeight * 0.25))).toFixed(1)}px`;
    pin.style.borderRadius = `${corner} ${corner} 0 0`;
    // Until the section reaches the header, its heading sits higher, so it shows on the opening screen
    set(tops, "transform", `translateY(${-clamp(box.top, 0, room).toFixed(1)}px)`);
    // Nothing shows before the loading screen opens
    if (!document.getElementById("page").inert) draw(pos, now);
    requestAnimationFrame(frame);
  }
  new IntersectionObserver(([e]) => {
    const was = awake;
    awake = e.isIntersecting;
    if (awake && !was) {
      last = performance.now();
      requestAnimationFrame(frame);
    }
  }, { rootMargin: "20% 0px" }).observe(root);

  new ResizeObserver(measure).observe(pin); // also when the scrollbar appears after loading
  document.fonts.ready.then(measure);
  measure();
  // Draw each part of the form once now, before the loading screen starts moving:
  // the first time is slow, and it should not land on the page's entrance.
  if (form) form.render({
    x: cx, y: cy, scale: R, dpr, line: 0.5, turn: [0, 0, 0], gather: 1, cube: 0, petal: 1, fade: 0.01,
    sketch: 0.5, puff: 0, time: 0, ink: PAPER, tint: PAPER, around: PAPER,
  });
})();
