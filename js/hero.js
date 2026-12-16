/*
  Headline effect: here and there in the headline, one letter in every three or
  four turns into a picture of real work as the cursor (or finger) comes near,
  and turns back a moment after it leaves. Which letters do it is random and
  keeps changing. Pictures are wider than letters, so the line slides to make room.
*/
(() => {
  const PICTURES = {
    // file in media/hero/ : how much of the picture's width the object fills
    "pouch-lemon": 0.54, lanyard: 0.39, cup: 0.73, "pouch-purple": 0.53,
    bottle: 0.54, "jar-chaat": 0.52, tote: 0.65, booklet: 0.61,
    "pouch-green": 0.53, truck: 0.84, "jar-blue": 0.53, backpack: 0.55,
    "jar-herbal": 0.65, phone: 0.51, "jar-spice": 0.47, podium: 0.56,
  };
  const CONFIG = {
    gap: [3, 4], // a picture on every 3rd or 4th letter, so 2 or 3 stay between
    reach: 1.05, // how far along the line the cursor is felt, in letter heights
    repeats: 2, // times one picture may appear on a letter before a different one replaces it
    linger: 0.28, // seconds a picture stays after the cursor moves on
    small: 0.84, // picture size at the edge of reach…
    large: 1.14, // …and right under the cursor
    open: 11.5, // how quickly a picture arrives (higher is quicker)…
    close: 8, // …and how quickly it turns back into its letter
    sweepEvery: 6, // seconds of no cursor before the effect plays by itself
  };

  const hero = document.getElementById("hero");
  const loader = document.getElementById("loader");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (v) => ((v = clamp(v)), v * v * (3 - 2 * v));
  const glide = (v) => ((v = clamp(v)), v * v * v * (v * (v * 6 - 15) + 10));
  const random = (from, to) => from + Math.floor(Math.random() * (to - from + 1));
  document.documentElement.classList.add("js");

  // Moves o[key] towards a target the way a soft spring does: it starts gently,
  // ends gently, never overshoots, and can change its mind halfway without a jerk.
  function ease(o, key, target, speed, dt) {
    const v = key + "V";
    const x = o[key] - target;
    const t = ((o[v] || 0) + speed * x) * dt;
    const e = Math.exp(-speed * dt);
    o[v] = ((o[v] || 0) - speed * t) * e;
    o[key] = target + (x + t) * e;
  }

  // ── Pictures: shuffled, and never the same one twice in the headline ──
  const names = Object.keys(PICTURES);
  names.forEach((n) => (new Image().src = `media/hero/${n}.webp`)); // fetched while the loader plays
  const seen = Object.fromEntries(names.map((n) => [n, -Math.random()])); // when each was last on screen
  function deal(l) {
    const inUse = new Set(letters.filter((o) => o.slot).map((o) => o.picture));
    inUse.add(l.picture);
    // One of the three not seen for the longest, so a picture stays away once it has had its turn.
    const name = names.filter((n) => !inUse.has(n)).sort((a, b) => seen[a] - seen[b])[random(0, 2)];
    // Loaded now, well before it is shown, so it never pops in late.
    l.slot = true;
    l.shows = 0;
    l.picture = name;
    l.lean = random(0, 1) ? 14 : -14; // the way it tips as it opens
    l.img.src = `media/hero/${name}.webp`;
    l.img.decode?.().catch(() => {});
  }

  // ── Letters ──
  const letters = [];
  const lines = [...hero.querySelectorAll(".line")].map((el) => {
    const right = Boolean(el.closest(".side-right"));
    const line = { el, right, letters: [], back: 0 };
    const text = el.textContent;
    el.textContent = "";
    for (const c of text) {
      const box = document.createElement("span");
      box.className = "ch";
      const glyph = document.createElement("b");
      glyph.textContent = c;
      box.append(glyph);
      const l = { box, glyph, img: null, swaps: /[a-z]/i.test(c), slot: false, shows: 0, goal: 0, amount: 0, size: CONFIG.small, shift: 0, picture: "", lean: 0, last: -9, on: false };
      if (l.swaps) {
        l.img = new Image();
        l.img.alt = "";
        l.img.draggable = false;
        box.append(l.img);
      }
      el.append(box);
      line.letters.push(l);
      letters.push(l);
    }
    line.swaps = line.letters.filter((l) => l.swaps);
    return line;
  });

  // ── Which letters hold a picture ──
  for (const line of lines)
    for (let i = random(0, 2); i < line.swaps.length; i += random(...CONFIG.gap)) deal(line.swaps[i]);

  // Once a picture has closed, a letter beside it may take over, with a new picture.
  function reshuffle(line, l, at) {
    const i = line.swaps.indexOf(l);
    const others = line.swaps.filter((o) => o.slot && o !== l);
    // Never under a resting cursor, nor closer to it than the picture it is on.
    const clear = at ? Math.max(CONFIG.reach * 1.3, ...others.map((o) => distance(o, at)).sort((a, b) => a - b).slice(0, 1)) : -1;
    const free = [i - 1, i, i + 1].filter((n) => {
      const o = line.swaps[n];
      if (!o || (at && distance(o, at) <= clear)) return false;
      const steps = others.map((other) => Math.abs(line.swaps.indexOf(other) - n));
      return !steps.length || (Math.min(...steps) >= CONFIG.gap[0] && Math.min(...steps) <= CONFIG.gap[1] + 1);
    });
    if (!free.length) return;
    l.slot = false;
    deal(line.swaps[free[random(0, free.length - 1)]]);
  }

  // Wide along the line, narrow across it, so only the line being hovered reacts.
  const distance = (l, at) => Math.hypot((at.x - l.x) / em, ((at.y - l.y) / em) * 1.9);

  let em = 100;
  function measure() {
    em = parseFloat(getComputedStyle(lines[0].el).fontSize);
    const origin = hero.getBoundingClientRect();
    for (const line of lines) {
      for (const l of line.letters) l.box.style.transform = "none";
      for (const l of line.letters) {
        const r = l.box.getBoundingClientRect();
        l.x = r.left - origin.left + r.width / 2;
        l.y = r.top - origin.top + r.height * 0.53;
        l.w = r.width;
      }
    }
  }

  // ── Cursor, finger, or the effect playing by itself ──
  const pointer = { x: 0, y: 0, active: false, seen: -Infinity };
  function moveTo(e) {
    const o = hero.getBoundingClientRect();
    pointer.x = e.clientX - o.left;
    pointer.y = e.clientY - o.top;
    pointer.active = true;
    pointer.seen = clock;
    sweep = null;
  }
  addEventListener("pointermove", moveTo, { passive: true });
  addEventListener("pointerdown", moveTo, { passive: true });
  const leave = () => (pointer.active = false);
  addEventListener("pointerup", (e) => e.pointerType !== "mouse" && leave());
  addEventListener("pointercancel", leave);
  document.documentElement.addEventListener("pointerleave", leave);

  let sweep = null;
  const order = [3, 1, 2, 0]; // lines it plays on, starting with "visible"
  function startSweep() {
    const ls = lines[order[0]].swaps;
    order.push(order.shift());
    sweep = { from: ls[0].x - em * 0.5, to: ls[ls.length - 1].x + em * 0.5, y: ls[0].y, start: clock, time: 0.6 + ls.length * 0.3 };
  }

  let clock = 0;
  let last = null;
  let revealAt = null;

  function frame(now) {
    const dt = last === null ? 0 : Math.min(0.05, (now - last) / 1000);
    last = now;
    if (hero.getBoundingClientRect().bottom < 0) return requestAnimationFrame(frame); // scrolled past
    clock += dt;
    const since = revealAt === null ? -1 : clock - revealAt;
    const settled = since > 1.9;

    let at = null;
    if (settled) {
      if (pointer.active) at = pointer;
      else if (!still.matches) {
        if (!sweep && clock - Math.max(pointer.seen, revealAt + 2.1 - CONFIG.sweepEvery) > CONFIG.sweepEvery) startSweep();
        if (sweep) {
          const p = (clock - sweep.start) / sweep.time;
          if (p >= 1) {
            sweep = null;
            pointer.seen = clock;
          } else at = { x: sweep.from + (sweep.to - sweep.from) * p, y: sweep.y };
        }
      }
    }

    // 1. Which pictures should be open, and how large
    for (const line of lines) {
      const slots = line.swaps.filter((l) => l.slot);
      // Over the words themselves, the nearest picture always answers.
      let nearest = null;
      if (at) {
        const a = line.swaps[0], z = line.swaps[line.swaps.length - 1];
        if (Math.abs(at.y - a.y) < em * 0.49 && at.x > a.x - a.w && at.x < z.x + z.w)
          nearest = slots.reduce((best, l) => (Math.abs(l.x - at.x) < Math.abs(best.x - at.x) ? l : best));
      }
      for (const l of slots) {
        // Measured from where the letter normally sits, not where it has slid to:
        // otherwise sliding brings new letters under a resting cursor, forever.
        const near = at ? clamp(1 - distance(l, at) / CONFIG.reach) : 0;
        if (near > 0 || l === nearest) {
          // Had its turns: let it finish closing, and a different picture opens instead.
          if (!l.on && l.shows < CONFIG.repeats) {
            l.on = true;
            l.shows++;
          }
          if (l.on) {
            l.last = clock;
            seen[l.picture] = clock;
          }
        } else if (l.on && clock - l.last > CONFIG.linger) l.on = false;

        const wasOpen = l.amount > 0.004;
        l.goal += ((l.on ? 1 : 0) - l.goal) * (1 - Math.exp(-18 * dt)); // a softer first moment
        ease(l, "amount", l.goal, l.on ? CONFIG.open : CONFIG.close, dt);
        ease(l, "size", CONFIG.small + (CONFIG.large - CONFIG.small) * smooth(near * 1.15), 8, dt);
        if (!l.on && l.amount <= 0.004) {
          l.amount = l.amountV = l.goal = 0;
          if (wasOpen) reshuffle(line, l, at);
          if (l.slot && l.shows >= CONFIG.repeats) deal(l);
        }
      }
    }

    // 2. Slide each line to make room
    for (const line of lines) {
      let push = 0;
      const ls = line.right ? [...line.letters].reverse() : line.letters;
      for (const l of ls) {
        const wide = l.slot ? PICTURES[l.picture] * 1.5 * em * l.size * 0.94 || 0 : 0;
        const extra = Math.max(0, wide - l.w) * l.amount;
        l.shift = (push + extra / 2) * (line.right ? -1 : 1);
        push += extra;
      }
      // Ease the line back a little so the picture stays under the cursor.
      const weight = ls.reduce((sum, l) => sum + l.goal, 0);
      const drift = ls.reduce((sum, l) => sum + l.goal * l.shift, 0) / Math.max(1, weight);
      ease(line, "back", clamp(drift, -0.14 * em, 0.14 * em), 7, dt);
      for (const l of ls) l.shift -= line.back;
    }

    // 3. Draw
    const quick = document.documentElement.classList.contains("is-quick");
    letters.forEach((l, i) => {
      const p = still.matches || quick ? (since >= 0 ? 1 : 0) : glide((since - i * 0.028) / 0.95);
      l.box.style.transform = `translate3d(${l.shift.toFixed(2)}px, ${((1 - p) * 0.4 * em).toFixed(2)}px, 0)`;
      l.box.style.opacity = p;
      if (!l.swaps) return;
      const a = l.amount;
      l.box.style.zIndex = a > 0 ? 1 + Math.round(a * 10) : 0;
      l.glyph.style.opacity = 1 - smooth(a * 1.6);
      l.glyph.style.transform = `scale(${(1 - 0.3 * a).toFixed(4)})`;
      l.img.style.opacity = smooth(a * 1.5 - 0.08);
      l.img.style.transform = `rotate(${((1 - a) * l.lean).toFixed(2)}deg) scale(${(l.size * (0.6 + 0.4 * a)).toFixed(4)})`;
    });
    requestAnimationFrame(frame);
  }

  // ── Start as the loading screen opens ──
  function reveal() {
    if (revealAt !== null) return;
    measure();
    revealAt = clock;
    hero.classList.add("is-in");
  }
  const opening = () => /is-leaving|is-done/.test(loader.className);
  new MutationObserver(() => opening() && reveal()).observe(loader, { attributeFilter: ["class"] });

  new ResizeObserver(measure).observe(hero); // also when the scrollbar appears after loading
  document.fonts.ready.then(measure);
  measure();
  requestAnimationFrame(frame);
})();
