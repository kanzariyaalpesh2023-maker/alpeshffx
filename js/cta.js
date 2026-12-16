/*
  The call to action. The form from the story rolls along the button and drops into
  its own shape at the far end, then a WhatsApp chat opens. Let go too early and it rolls
  back. A plain click, a tap or Enter does the whole trip by itself, and without
  JavaScript it is an ordinary link.
*/
(() => {
  const swipe = document.querySelector(".swipe");
  const lit = swipe.querySelector(".is-lit");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const MARK = '<use href="#mark" x="-1" y="-1" width="2" height="2"/>';

  swipe.insertAdjacentHTML("beforeend", `
    <span class="socket"><svg viewBox="-1 -1 2 2" aria-hidden="true">
      <filter id="pressed" x="-10%" y="-10%" width="120%" height="120%">
        <feOffset in="SourceAlpha" dy="0.09"/><feGaussianBlur stdDeviation="0.05"/>
        <feComposite in="SourceAlpha" operator="out"/>
        <feColorMatrix values="0 0 0 0 .29  0 0 0 0 .19  0 0 0 0 0  0 0 0 .7 0" result="shade"/>
        <feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="shade"/></feMerge>
      </filter>
      <g filter="url(#pressed)">${MARK}</g></svg></span>
    <span class="roller"></span>`);
  const socket = swipe.querySelector(".socket");
  const roller = swipe.querySelector(".roller");
  const canvas = document.createElement("canvas");
  const form = Form.create(canvas);
  if (form) roller.append(canvas);
  else roller.innerHTML = `<svg viewBox="-1 -1 2 2">${MARK}</svg>`;

  // ── Sizes ──
  let start, length, size, dpr;
  function measure() {
    const h = swipe.clientHeight, pad = h * 0.15;
    size = h - pad * 2;
    start = pad * 1.25;
    length = swipe.clientWidth - size - start * 2;
    dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = canvas.height = Math.round(size * 1.4 * dpr);
    swipe.style.setProperty("--size", `${size}px`);
    socket.style.transform = `translateX(${start + length}px)`;
    draw();
  }

  // ── Draw: `x` is how far along it is, 0 to 1 ──
  let x = 0, speed = 0;
  // It rolls without slipping, and the last turn lands exactly in its shape
  const turns = () => Math.round((length / (size / 2)) / (Math.PI / 4)) * (Math.PI / 4);
  function draw() {
    const spin = -x * turns();
    const lying = clamp((x - 0.9) / 0.1); // flat once it is in
    roller.style.transform = `translateX(${(start + x * length).toFixed(2)}px) scale(${mix(1, 0.97, lying)})`;
    lit.style.setProperty("--at", `${(start + x * length + size / 2).toFixed(1)}px`);
    if (form) form.render({
      x: size * 0.7, y: size * 0.7, scale: size / 2, dpr, line: 1,
      turn: [mix(0.3, 0, lying), mix(-0.34, 0, lying), spin],
      gather: 1, cube: 0, petal: 1, fade: 0, sketch: 0, puff: 0, time: 0,
      ink: [1, 1, 1], tint: [39 / 255, 70 / 255, 245 / 255], around: [0.95, 0.84, 0.36],
    });
    else roller.firstChild.style.transform = `rotate(${-spin}rad)`;
  }

  // ── Move ──
  let state = "rest"; // rest, held, back, going, home
  let goal = 0, from = 0, began = 0, last = 0, running = false, timer = 0;
  function run() {
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  }
  function frame(now) {
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    if (state === "held") x += (goal - x) * (1 - Math.exp(-28 * dt));
    if (state === "back") {
      // A soft spring: rolls back and settles without bouncing off the edge
      speed += (-x * 90 - speed * 17) * dt;
      x += speed * dt;
      if (Math.abs(x) < 0.0006 && Math.abs(speed) < 0.004) { x = 0; speed = 0; state = "rest"; }
    }
    if (state === "going") {
      const t = calm.matches ? 1 : clamp((now - began) / Math.max(260, 900 * (1 - from)));
      x = mix(from, 1, t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
      if (t === 1) arrive();
    }
    draw();
    running = state === "held" || state === "back" || state === "going";
    if (running) requestAnimationFrame(frame);
  }
  function go() {
    if (state === "going" || state === "home") return;
    state = "going";
    from = x;
    began = performance.now();
    run();
  }
  // A new tab on a computer, so the site stays open. A phone goes straight to the
  // app, and so does a browser that blocks the new tab.
  function open() {
    const tab = matchMedia("(pointer: coarse)").matches ? null : window.open(swipe.href, "_blank");
    if (tab) tab.opener = null;
    else location.href = swipe.href;
  }
  function arrive() {
    x = 1;
    state = "home";
    swipe.classList.add("is-home");
    open();
    clearTimeout(timer);
    timer = setTimeout(back, 4200); // ready for next time
  }
  function back() {
    swipe.classList.remove("is-home");
    state = "back";
    speed = 0;
    run();
  }

  // ── Hands ──
  let grip = 0, moved = false;
  roller.addEventListener("pointerdown", (e) => {
    if (e.button || state === "going" || state === "home") return;
    roller.setPointerCapture(e.pointerId);
    state = "held";
    moved = false;
    goal = x;
    grip = e.clientX - x * length;
    swipe.classList.add("is-held");
    run();
  });
  roller.addEventListener("pointermove", (e) => {
    if (state !== "held") return;
    goal = clamp((e.clientX - grip) / length);
    if (Math.abs(goal - x) * length > 3) moved = true;
    if (goal > 0.93) release(); // close enough: it falls in by itself
  });
  function release() {
    if (state !== "held") return;
    swipe.classList.remove("is-held");
    if (goal > 0.82) return go();
    state = "back";
    speed = 0;
  }
  for (const end of ["pointerup", "pointercancel"]) roller.addEventListener(end, () => {
    release();
    setTimeout(() => { moved = false; }, 60); // after the click that follows a drag
  });
  swipe.addEventListener("dragstart", (e) => e.preventDefault());
  swipe.addEventListener("click", (e) => {
    e.preventDefault();
    if (!moved) go(); // a plain click, a tap or Enter
  });

  // One small nudge the first time it is seen, to show that it moves
  new IntersectionObserver(([e], watch) => {
    if (!e.isIntersecting) return;
    watch.disconnect();
    if (calm.matches) return;
    setTimeout(() => {
      if (state !== "rest") return;
      state = "back";
      speed = 1.5;
      run();
    }, 500);
  }, { threshold: 1 }).observe(swipe);

  new ResizeObserver(measure).observe(swipe);
  measure();
})();
