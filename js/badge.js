/*
  Hanging lanyard badge.

  • Two strap legs are verlet ropes that meet at a strap tab.
  • Tab → metal loop → swivel → snap hook → the slot in the badge sleeve.
  • The badge is a heavy rigid two-point body hanging from the hook. The hook and
    strap are painted behind it; only the part crossing the slot is in front.
  • Dragging uses a damped spring ("grip") toward the pointer instead of
    snapping the badge to it, so it lags, swings and carries momentum on release.
  • The badge's corners collide with the bottom of the hero frame. The top and sides
    are open: fling it anywhere and gravity and the strap bring it back.
  • Physics runs at a fixed 240 Hz and is interpolated for rendering, so motion
    stays smooth on 60, 120 and 144 Hz screens.
*/
(function () {
  const hero = document.querySelector(".hero");
  const strapCanvas = hero.querySelector(".strap");
  const hwCanvas = hero.querySelector(".hardware");
  const badge = hero.querySelector(".badge");
  const giant = hero.querySelector(".giant");
  const NAME_UNDER = 0.22; // share of the big name's cap height tucked under the hanging badge
  const sctx = strapCanvas.getContext("2d");
  const hctx = hwCanvas.getContext("2d");
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ── Tuning ──────────────────────────────────────────────
  const GRAVITY = 1900; // px/s²
  const STEP = 1 / 240; // physics step (s)
  const ITER = 10; // constraint passes per step
  const GRIP = 140; // drag spring stiffness (1/s²) — lower = heavier, lazier follow
  const GRIP_DAMP = 2 * Math.sqrt(GRIP); // critically damped: no wobble while dragging
  const BADGE_MASS = 10; // relative to one strap segment — higher = heavier
  const AIR_BADGE = 1.5; // air drag on the badge (1/s) — higher = settles sooner
  const AIR_ROPE = 2.4; // air drag on the strap (1/s)
  const MAX_SPEED = 1800; // px/s — caps how hard it can be flung
  const MARGIN = 14; // badge keeps this far from the hero edges
  const BOUNCE = 0.2; // restitution when hitting the frame
  const TWIST_MAX = 25; // deg of sideways turn while swinging
  const HOVER_PULL = 1.5; // how strongly a hovered badge leans toward the cursor (1/s²)
  const HOVER_TILT = 7; // deg the hovered badge tips toward the cursor
  // Sleeve geometry, as fractions of the badge width (matches css/style.css).
  const SLEEVE_RATIO = 1.6; // height / width
  const SLOT_Y = 0.105; // slot centre (where the clasp hooks in), from the sleeve's top edge
  const SEAM_Y = 0.19; // heat-seal line under the top band
  const STRAP_COLOR = "#2b302b";
  // Strap + hardware, modelled in millimetres on a real 16 mm lanyard:
  // stitched loop → 20 mm D-ring → swivel → 56 mm snap hook (4.5 mm thick).
  const STRAP_W = 0.085; // strap width as a fraction of the badge width (= 16 mm)
  const HOOK_MM = 68; // strap merge point → slot, in mm (at real size)
  const RING_TOP_MM = 16; // where the D-ring's top bar sits under the strap
  const METAL_SCALE = 1.4; // metal parts (D-ring, swivel, hook) drawn this much larger than life

  let pts, sticks, legL, legR, legLen, clip, top, bot;
  let W = 0, H = 0, dpr = 1, bw = 0, bh = 0, hook = 0, lastW = 0, lastH = 0;
  let grab = null;
  let twist = 0, twistV = 0, twistO = 0;
  let hover = { on: false, x: 0, y: 0, amt: 0 }, tiltX = 0, tiltXO = 0;
  let running = true, acc = 0, lastT = 0;

  const point = (x, y, invMass, air) => {
    const p = { x, y, px: x, py: y, ox: x, oy: y, w: invMass, air };
    pts.push(p);
    return p;
  };
  const stick = (a, b, rope) => sticks.push({ a, b, len: Math.hypot(b.x - a.x, b.y - a.y), rope });

  // ── Setup ───────────────────────────────────────────────
  function build() {
    const mobile = innerWidth < 760;
    W = hero.clientWidth;
    const vh = hero.clientHeight;
    const hookPerBw = (STRAP_W / 16) * (RING_TOP_MM + (HOOK_MM - RING_TOP_MM) * METAL_SCALE);
    // Phones: badge + intro text should fit the first screen (~250px left for the text).
    bw = mobile
      ? Math.max(180, Math.min(320, W * 0.68, (innerHeight - 340) / (SLEEVE_RATIO + hookPerBw - SLOT_Y)))
      : Math.max(220, Math.min(420, W * 0.3, vh * 0.34));
    hook = bw * hookPerBw;

    // Desktop: the big name sits so its top ~22% is tucked under the resting badge,
    // and the badge moves up (or shrinks) if that would push the name off the screen.
    let sleeveTop = mobile ? 48 + hook - bw * SLOT_Y : Math.max(120 + hook * 0.4, vh * 0.33);
    let name = null;
    if (!mobile && giant && getComputedStyle(giant).display !== "none") {
      name = nameMetrics();
      const maxBottom = vh - name.cap * (1 - NAME_UNDER) - Math.max(8, name.cap * 0.06);
      const minTop = 60 + hook - bw * SLOT_Y; // keep the strap merge point on screen
      if (sleeveTop + bw * SLEEVE_RATIO > maxBottom) sleeveTop = maxBottom - bw * SLEEVE_RATIO;
      if (sleeveTop < minTop) {
        bw = Math.max(180, (maxBottom - 60) / (SLEEVE_RATIO + hookPerBw - SLOT_Y));
        hook = bw * hookPerBw;
        sleeveTop = Math.max(60 + hook - bw * SLOT_Y, maxBottom - bw * SLEEVE_RATIO);
      }
    }
    bh = bw * (SLEEVE_RATIO - SLOT_Y); // slot → bottom edge
    badge.style.setProperty("--bw", bw + "px");
    if (name) {
      const capTop = sleeveTop + bw * SLEEVE_RATIO - name.cap * NAME_UNDER;
      giant.style.top = capTop - name.capOffset + "px";
      giant.style.bottom = "auto";
    }

    const badgeTop = sleeveTop + bw * SLOT_Y;
    const clipY = badgeTop - hook;
    if (mobile) {
      H = badgeTop + bh + 36;
      hero.style.setProperty("--badge-area", H + "px");
    } else {
      hero.style.removeProperty("--badge-area");
      H = vh;
    }

    dpr = Math.min(2, devicePixelRatio || 1);
    for (const c of [strapCanvas, hwCanvas]) {
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
      c.style.width = W + "px";
      c.style.height = H + "px";
    }

    pts = [];
    sticks = [];
    const cx = W / 2;
    const spread = bw * 0.3;
    const anchorY = -40;
    const SEG = 12;

    clip = point(cx, clipY, 1, AIR_ROPE);
    const makeLeg = (ax) => {
      const leg = [point(ax, anchorY, 0, 0)];
      for (let i = 1; i < SEG; i++) {
        const t = i / SEG;
        leg.push(point(ax + (cx - ax) * t, anchorY + (clipY - anchorY) * t, 1, AIR_ROPE));
      }
      leg.push(clip);
      for (let i = 0; i < leg.length - 1; i++) stick(leg[i], leg[i + 1], true);
      return leg;
    };
    legL = makeLeg(cx - spread);
    legR = makeLeg(cx + spread);
    legLen = Math.hypot(spread, clipY - anchorY);

    top = point(cx, badgeTop, 2 / BADGE_MASS, AIR_BADGE);
    bot = point(cx, badgeTop + bh, 2 / BADGE_MASS, AIR_BADGE);
    stick(clip, top, false);
    stick(top, bot, false);

    // Entrance: start lifted with a sideways push so it drops in and swings.
    if (!reduceMotion && lastW === 0) {
      const lift = H * 0.22;
      for (const p of pts) {
        if (!p.w) continue;
        p.y -= lift;
        p.py = p.oy = p.y;
      }
      bot.px = bot.x - 650 * STEP;
      top.px = top.x - 200 * STEP;
    }
    lastW = innerWidth;
    lastH = innerHeight;
  }

  // Cap height of the big name and how far its cap line sits below the element's top.
  function nameMetrics() {
    const fs = parseFloat(getComputedStyle(giant).fontSize) || 100;
    const c = document.createElement("canvas").getContext("2d");
    c.font = `400 ${fs}px ${getComputedStyle(giant).fontFamily}`;
    const m = c.measureText("ABDEHIKLMNPRT");
    const asc = m.fontBoundingBoxAscent || fs * 0.95, desc = m.fontBoundingBoxDescent || fs * 0.25;
    const cap = m.actualBoundingBoxAscent || fs * 0.7;
    const baseline = (fs - (asc + desc)) / 2 + asc; // line-height: 1
    return { cap, capOffset: baseline - cap };
  }

  // ── Physics ─────────────────────────────────────────────
  function axisOf(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const d = Math.hypot(dx, dy) || 1;
    return [dx / d, dy / d];
  }

  function simulate(dt) {
    const dd = dt * dt;

    // Drag force: damped spring pulling the grabbed spot toward the pointer.
    let aTop = [0, 0], aBot = [0, 0];
    // Hover: lean gently toward the cursor (off while dragging).
    hover.amt += ((hover.on && !grab ? 1 : 0) - hover.amt) * Math.min(1, dt * 6);
    if (hover.amt > 0.001) {
      const cx = (top.x + bot.x) / 2, cy = (top.y + bot.y) / 2;
      let ox = hover.x - cx, oy = hover.y - cy;
      const d = Math.hypot(ox, oy), lim = bw * 0.6;
      if (d > lim) { ox *= lim / d; oy *= lim / d; }
      aTop = aBot = [HOVER_PULL * ox * hover.amt, HOVER_PULL * oy * hover.amt];
    }
    if (grab) {
      const [ax, ay] = axisOf(top, bot);
      const [pax, pay] = axisOf({ x: top.px, y: top.py }, { x: bot.px, y: bot.py });
      const gx = top.x + ax * grab.t * bh - ay * grab.u;
      const gy = top.y + ay * grab.t * bh + ax * grab.u;
      const gpx = top.px + pax * grab.t * bh - pay * grab.u;
      const gpy = top.py + pay * grab.t * bh + pax * grab.u;
      const fx = GRIP * (grab.x - gx) - GRIP_DAMP * ((gx - gpx) / dt);
      const fy = GRIP * (grab.y - gy) - GRIP_DAMP * ((gy - gpy) / dt);
      const wt = 1 - grab.t, wb = grab.t, n = wt * wt + wb * wb;
      aTop = [(fx * wt) / n, (fy * wt) / n];
      aBot = [(fx * wb) / n, (fy * wb) / n];
    }

    const vmax = MAX_SPEED * dt;
    for (const p of pts) {
      p.ox = p.x;
      p.oy = p.y;
      if (!p.w) continue;
      const keep = 1 - p.air * dt;
      let vx = (p.x - p.px) * keep;
      let vy = (p.y - p.py) * keep;
      const sp = Math.hypot(vx, vy);
      if (sp > vmax) { vx *= vmax / sp; vy *= vmax / sp; }
      let ax = 0, ay = GRAVITY;
      if (p === top) { ax += aTop[0]; ay += aTop[1]; }
      if (p === bot) { ax += aBot[0]; ay += aBot[1]; }
      p.px = p.x;
      p.py = p.y;
      p.x += vx + ax * dd;
      p.y += vy + ay * dd;
    }

    for (let k = 0; k < ITER; k++) {
      for (const s of sticks) {
        const { a, b } = s;
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.0001;
        if (s.rope && d < s.len) continue; // a strap can go slack, never stretch
        const wsum = a.w + b.w;
        if (!wsum) continue;
        const diff = (d - s.len) / d;
        a.x += dx * diff * (a.w / wsum);
        a.y += dy * diff * (a.w / wsum);
        b.x -= dx * diff * (b.w / wsum);
        b.y -= dy * diff * (b.w / wsum);
      }
      confine(k === ITER - 1);
    }

    // Twist around the vertical axis follows sideways speed, then settles.
    const vxs = (top.x - top.px + bot.x - bot.px) / 2 / dt;
    let target = Math.max(-TWIST_MAX, Math.min(TWIST_MAX, vxs * 0.012));
    let tiltTarget = 0;
    if (hover.amt > 0.001) {
      const cx = (top.x + bot.x) / 2, cy = (top.y + bot.y) / 2;
      const nx = Math.max(-1, Math.min(1, (hover.x - cx) / (bw / 2)));
      const ny = Math.max(-1, Math.min(1, (hover.y - cy) / (bh / 2)));
      target += nx * HOVER_TILT * hover.amt;
      tiltTarget = -ny * HOVER_TILT * 0.7 * hover.amt;
    }
    twistO = twist;
    twistV += (30 * (target - twist) - 9 * twistV) * dt;
    twist += twistV * dt;
    tiltXO = tiltX;
    tiltX += (tiltTarget - tiltX) * Math.min(1, dt * 6);
  }

  // Keep the badge corners above the bottom edge of the hero (sides and top are open).
  function confine(final) {
    const [ax, ay] = axisOf(top, bot);
    const hw = bw / 2, off = bw * SLOT_Y;
    const corners = [
      [top, top.x - ax * off - ay * hw, top.y - ay * off + ax * hw],
      [top, top.x - ax * off + ay * hw, top.y - ay * off - ax * hw],
      [bot, bot.x - ay * hw, bot.y + ax * hw],
      [bot, bot.x + ay * hw, bot.y - ax * hw],
    ];
    const minX = -Infinity, maxX = Infinity, minY = -Infinity, maxY = H - MARGIN; // only the bottom is a wall
    for (const [p, cx, cy] of corners) {
      const dx = cx < minX ? minX - cx : cx > maxX ? maxX - cx : 0;
      const dy = cy < minY ? minY - cy : cy > maxY ? maxY - cy : 0;
      if (!dx && !dy) continue;
      const vx = p.x - p.px, vy = p.y - p.py;
      p.x += dx;
      p.y += dy;
      if (!final) {
        p.px += dx;
        p.py += dy;
        continue;
      }
      // Bounce off the wall: flip the velocity into the wall, add a little friction along it.
      if (dx) {
        p.px = vx * dx < 0 ? p.x + vx * BOUNCE : p.x - vx;
        p.py = p.y - vy * 0.85;
      }
      if (dy) {
        p.py = vy * dy < 0 ? p.y + vy * BOUNCE : p.y - vy;
        if (!dx) p.px = p.x - vx * 0.85;
      }
    }
  }

  // ── Rendering ───────────────────────────────────────────
  let alpha = 1;
  const rx = (p) => p.ox + (p.x - p.ox) * alpha;
  const ry = (p) => p.oy + (p.y - p.oy) * alpha;

  function legPath(ctx, leg) {
    ctx.moveTo(rx(leg[0]), ry(leg[0]));
    for (let i = 1; i < leg.length - 1; i++) {
      const mx = (rx(leg[i]) + rx(leg[i + 1])) / 2, my = (ry(leg[i]) + ry(leg[i + 1])) / 2;
      ctx.quadraticCurveTo(rx(leg[i]), ry(leg[i]), mx, my);
    }
    ctx.lineTo(rx(clip), ry(clip));
  }

  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function metal(ctx, w) {
    const g = ctx.createLinearGradient(-w, 0, w, 0);
    g.addColorStop(0, "#74777d");
    g.addColorStop(0.42, "#f6f7f9");
    g.addColorStop(0.68, "#b6b9be");
    g.addColorStop(1, "#6c6f75");
    return g;
  }

  function drawStrap() {
    const ctx = sctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const sw = bw * STRAP_W;

    ctx.save(); // soft cast shadow
    ctx.translate(sw * 1.3, sw * 1.1);
    ctx.filter = "blur(6px)";
    ctx.strokeStyle = "rgba(0,0,0,0.09)";
    ctx.lineWidth = sw;
    ctx.beginPath();
    legPath(ctx, legL);
    legPath(ctx, legR);
    ctx.stroke();
    ctx.restore();

    ctx.lineCap = "butt";
    ctx.lineJoin = "round";
    for (const leg of [legL, legR]) {
      ctx.strokeStyle = STRAP_COLOR;
      ctx.lineWidth = sw;
      ctx.beginPath();
      legPath(ctx, leg);
      ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,0.06)"; // woven sheen
      ctx.lineWidth = sw * 0.35;
      ctx.stroke();
    }
    paintHardware(ctx);
  }

  // Strap tab → D-ring → swivel → snap hook, drawn in millimetres in the clip→slot frame.
  // Metal parts are extruded (stacked back layers) so they read as solid 3D pieces,
  // and turn with the badge: the hook follows the badge's twist fully (it hangs from
  // the swivel and spins a little further), the D-ring only partly (held by the strap).
  function paintHardware(ctx) {
    const cx = rx(clip), cy = ry(clip), tx = rx(top), ty = ry(top);
    const ang = Math.atan2(ty - cy, tx - cx) - Math.PI / 2;
    const k = (bw * STRAP_W) / 16; // px per mm
    const tw = ((twistO + (twist - twistO) * alpha) * Math.PI) / 180;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.scale(k, k);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // ── stitched strap loop (fabric, stays facing the camera)
    const strapTab = (y0, y1) => {
      const g = ctx.createLinearGradient(0, y0, 0, y1);
      g.addColorStop(0, STRAP_COLOR);
      g.addColorStop(1, "#1d211d");
      ctx.fillStyle = g;
      rr(ctx, -8, y0, 16, y1 - y0, 0.8);
      ctx.fill();
    };
    strapTab(-6, 21);
    ctx.save();
    ctx.strokeStyle = "rgba(235,235,230,0.75)";
    ctx.lineWidth = 0.42;
    ctx.lineCap = "butt";
    ctx.setLineDash([1.5, 1.1]);
    for (const y of [3.5, 7.5]) {
      ctx.beginPath();
      ctx.moveTo(-6.6, y);
      ctx.lineTo(6.6, y);
      ctx.stroke();
    }
    ctx.restore();

    ctx.shadowColor = "rgba(0,0,0,0.28)";
    ctx.shadowBlur = 3;
    ctx.shadowOffsetX = 1.5;
    ctx.shadowOffsetY = 2.5;

    // Draw `paint(style)` as a solid of `depth` mm seen at yaw `phi`.
    const solid = (phi, depth, paint) => {
      const c = Math.max(0.16, Math.abs(Math.cos(phi)));
      const sx = Math.sin(phi) * depth * 0.5;
      const LAYERS = 4;
      for (let i = 0; i <= LAYERS; i++) {
        const front = i === LAYERS;
        ctx.save();
        ctx.translate(-sx + (2 * sx * i) / LAYERS, 0);
        ctx.scale(c, 1);
        paint(front ? "front" : "edge");
        ctx.restore();
        if (i === 0) ctx.shadowColor = "transparent"; // one shadow per part
      }
      ctx.shadowColor = "rgba(0,0,0,0.28)";
    };
    const tone = (style, w) => (style === "front" ? metal(ctx, w) : "#86898f");
    const hi = (style) => (style === "front" ? "rgba(255,255,255,0.75)" : "transparent");

    // Metal parts are scaled up around the ring's top bar; the fabric keeps its size.
    const metalFrame = () => {
      ctx.save();
      ctx.translate(0, RING_TOP_MM);
      ctx.scale(METAL_SCALE, METAL_SCALE);
      ctx.translate(0, -RING_TOP_MM);
    };

    // ── D-ring: 20 mm outer, 16 mm inner, funnelling into the swivel stem
    metalFrame();
    solid(tw * 0.5, 3, (st) => {
      ctx.strokeStyle = tone(st, 10);
      ctx.lineWidth = 2.2;
      rr(ctx, -8.9, 15.9, 17.8, 16.2, 4.2);
      ctx.stroke();
      ctx.fillStyle = tone(st, 5);
      ctx.beginPath();
      ctx.moveTo(-5.2, 31.4);
      ctx.quadraticCurveTo(-2.6, 33, -2, 36.6);
      ctx.lineTo(2, 36.6);
      ctx.quadraticCurveTo(2.6, 33, 5.2, 31.4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = hi(st);
      ctx.lineWidth = 0.45;
      ctx.beginPath();
      ctx.moveTo(-9.3, 20);
      ctx.lineTo(-9.3, 28);
      ctx.stroke();
    });
    ctx.restore();
    // strap folded over the ring's top bar
    ctx.shadowColor = "transparent";
    strapTab(14.6, 19.4);
    ctx.fillStyle = "rgba(255,255,255,0.05)";
    rr(ctx, -8, 14.6, 16, 1.4, 0.6);
    ctx.fill();
    ctx.shadowColor = "rgba(0,0,0,0.28)";

    metalFrame();

    // ── swivel: collar · barrel · collar (round, so it looks the same from every side)
    ctx.fillStyle = metal(ctx, 4.5);
    rr(ctx, -4.4, 36.4, 8.8, 1.7, 0.7);
    ctx.fill();
    ctx.fillStyle = metal(ctx, 3.3);
    rr(ctx, -3.2, 38, 6.4, 4.4, 1);
    ctx.fill();
    ctx.fillStyle = metal(ctx, 4.3);
    rr(ctx, -4.2, 42.3, 8.4, 1.6, 0.7);
    ctx.fill();

    // ── snap hook: flat body with rivet, spring gate, teardrop loop through the slot.
    // It spins freely on the swivel, so it turns further than the badge does.
    solid(tw * 2.2, 4.5, (st) => {
      // loop
      ctx.strokeStyle = tone(st, 8);
      ctx.lineWidth = 2.9;
      ctx.beginPath();
      ctx.moveTo(-1.6, 45);
      ctx.bezierCurveTo(-4.2, 50, -7.4, 55.5, -7.4, 62.8);
      ctx.arc(0, 62.8, 7.4, Math.PI, 0, true);
      ctx.bezierCurveTo(7.4, 58.6, 6.6, 56.6, 5.4, 55.2);
      ctx.stroke();
      // body plate
      ctx.fillStyle = tone(st, 5);
      ctx.beginPath();
      ctx.moveTo(-2.3, 44);
      ctx.lineTo(2.3, 44);
      ctx.lineTo(5.2, 52.6);
      ctx.quadraticCurveTo(4.4, 55.4, 2.2, 55.6);
      ctx.lineTo(-2.6, 52.2);
      ctx.quadraticCurveTo(-3.6, 48, -2.3, 44);
      ctx.closePath();
      ctx.fill();
      // spring gate
      ctx.strokeStyle = tone(st, 6);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(3.2, 47.5);
      ctx.lineTo(5.9, 55.6);
      ctx.stroke();
      if (st === "front") {
        // rivet
        ctx.fillStyle = "#d9dbdf";
        ctx.beginPath();
        ctx.arc(1, 49.6, 1.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(60,62,68,0.55)";
        ctx.lineWidth = 0.35;
        ctx.stroke();
        // edge highlights
        ctx.strokeStyle = hi(st);
        ctx.lineWidth = 0.45;
        ctx.beginPath();
        ctx.arc(0, 62.8, 6.4, Math.PI * 0.95, Math.PI * 0.55, true);
        ctx.stroke();
      }
    });
    ctx.restore(); // metal frame

    ctx.restore();
  }

  // Only the bit of hardware over the sleeve's top band (around the slot) sits in
  // front of the badge: full strength above the slot, faint below it (seen through
  // clear vinyl). Everything else is painted behind the badge, so when the card
  // flips or swings over the hook, the strap tab and clasp never show on its face.
  function drawHardwareOnTop() {
    const ctx = hctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const tx = rx(top), ty = ry(top);
    const rot = -Math.atan2(rx(bot) - tx, ry(bot) - ty);
    const band = (y0, y1) => {
      ctx.beginPath();
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(rot);
      ctx.rect(-bw / 2, y0, bw, y1 - y0);
      ctx.restore();
    };
    ctx.save();
    band(-bw * SLOT_Y, 0);
    ctx.clip();
    paintHardware(ctx);
    ctx.restore();
    ctx.save();
    band(0, bw * (SEAM_Y - SLOT_Y));
    ctx.clip();
    ctx.globalAlpha = 0.3;
    paintHardware(ctx);
    ctx.restore();
  }

  function placeBadge() {
    const tx = rx(top), ty = ry(top), bx = rx(bot), by = ry(bot);
    const rot = -Math.atan2(bx - tx, by - ty) * (180 / Math.PI);
    const tw = twistO + (twist - twistO) * alpha;
    const tx3 = tiltXO + (tiltX - tiltXO) * alpha;
    badge.style.transform =
      `translate3d(${tx - bw / 2}px, ${ty - bw * SLOT_Y}px, 0) rotate(${rot}deg) perspective(1100px) rotateY(${tw}deg) rotateX(${tx3}deg)`;
    badge.style.setProperty("--glare", `${50 - tw * 1.6 - rot * 2}%`);
  }

  function render() {
    drawStrap();
    drawHardwareOnTop();
    placeBadge();
  }

  function frame(t) {
    if (!running) return;
    const dt = Math.min(0.05, (t - (lastT || t)) / 1000);
    lastT = t;
    acc += dt;
    while (acc >= STEP) {
      simulate(STEP);
      acc -= STEP;
    }
    alpha = acc / STEP;
    render();
    requestAnimationFrame(frame);
  }

  // ── Dragging ────────────────────────────────────────────
  function local(e) {
    const r = hero.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  // Pointer target stays above the bottom edge and within reach of the strap.
  function clampTarget(x, y) {
    y = Math.min(H - MARGIN, y);
    const mx = (legL[0].x + legR[0].x) / 2, my = legL[0].y;
    const spread = (legR[0].x - legL[0].x) / 2;
    const reach = Math.sqrt(Math.max(0, legLen * legLen - spread * spread)) + hook + grab.t * bh + Math.abs(grab.u);
    const dx = x - mx, dy = y - my, d = Math.hypot(dx, dy);
    if (d <= reach) return { x, y };
    return { x: mx + (dx / d) * reach, y: my + (dy / d) * reach };
  }

  badge.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const p = local(e);
    const [ax, ay] = axisOf(top, bot);
    const vx = p.x - top.x, vy = p.y - top.y;
    grab = {
      t: Math.max(0, Math.min(1, (vx * ax + vy * ay) / bh)),
      u: vx * -ay + vy * ax,
    };
    Object.assign(grab, clampTarget(p.x, p.y));
    try { badge.setPointerCapture(e.pointerId); } catch (_) {}
    badge.classList.add("is-grabbing");
    document.documentElement.classList.add("is-dragging-badge");
  });
  addEventListener("pointermove", (e) => {
    const p = local(e);
    hover.x = p.x;
    hover.y = p.y;
    if (grab) Object.assign(grab, clampTarget(p.x, p.y));
  });
  badge.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") hover.on = true; });
  badge.addEventListener("pointerleave", () => { hover.on = false; });
  const release = () => {
    if (!grab) return;
    grab = null;
    badge.classList.remove("is-grabbing");
    document.documentElement.classList.remove("is-dragging-badge");
  };
  addEventListener("pointerup", release);
  addEventListener("pointercancel", release);
  addEventListener("blur", release);
  badge.addEventListener("lostpointercapture", release);

  // ── Lifecycle ───────────────────────────────────────────
  const fitName = () => window.fitBadgeName && window.fitBadgeName();
  let resizeTimer;
  addEventListener("resize", () => {
    const mobile = innerWidth < 760;
    if (innerWidth === lastW && (mobile || innerHeight === lastH)) return; // ignore mobile URL-bar changes
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      build();
      fitName();
      render();
    }, 120);
  });

  new IntersectionObserver(([entry]) => {
    const was = running;
    running = entry.isIntersecting;
    if (running && !was) {
      lastT = 0;
      acc = 0;
      requestAnimationFrame(frame);
    }
  }).observe(hero);

  const start = () => {
    build();
    fitName();
    render();
    badge.classList.add("is-ready");
    requestAnimationFrame(frame);
  };
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(start);
})();
