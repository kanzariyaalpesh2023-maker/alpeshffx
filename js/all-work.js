/* All work: every design on the wall of a tunnel you look down into.
   Scroll to go in, drag to turn, click a design to see it large.
   Designs and projects: js/all-work-data.js. Drawn with plain WebGL, no library. */
(() => {
  const CONFIG = {
    ring: 14.5,      // how much fits round the tunnel: the designs' width-to-height ratios added up. Lower = bigger designs
    ringPhone: 8.6,
    gap: 0.024,      // space between designs
    turn: 0.035,     // slow turn on its own, per second
    drift: 0.07,     // how fast designs come out of the middle on their own, per second
    fade: [4.2, 7.6],// how deep the designs start and finish melting into the page colour
    bend: 0.26,      // how sharply the tunnel curves away. 0 = straight
    sway: 0.6,       // how quickly the curve changes sides as you go in
    blur: 4,         // the blur at the very edge of the screen, in pixels
    blurPhone: 2.6,
    clear: [0.5, 1], // where the blur starts and is complete: 0 is the middle, 1 the edge
    streak: 1.6,     // how much longer the blur is on the line out from the middle
    rush: 0.5,       // how much longer still while you scroll
  };
  const TAU = Math.PI * 2;
  const $ = (s) => document.querySelector(s);
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  const designs = PROJECTS.flatMap((project) => project.pictures.map(([file, w, h]) => (
    { project, w, h, ratio: w / h, small: `media/all-work/small/${file}`, large: `media/all-work/large/${file}`, seen: 0 })));

  // ── The list, also what you get where WebGL is missing ──
  const list = $(".list"), toggle = $(".switch"), root = document.documentElement;
  for (const p of PROJECTS) {
    const a = document.createElement("a");
    a.href = p.link;
    a.target = "_blank";
    a.rel = "noopener";
    a.append(Object.assign(document.createElement("strong"), { textContent: p.name }), Object.assign(document.createElement("span"), { textContent: p.kind }));
    list.appendChild(document.createElement("li")).append(a);
  }
  const isList = () => root.classList.contains("is-list");
  function showList(yes) {
    root.classList.toggle("is-list", yes);
    toggle.setAttribute("aria-expanded", yes);
    (toggle.firstElementChild || toggle).textContent = yes ? "[Back to the tunnel]" : "[Project list]";
  }
  toggle.addEventListener("click", () => showList(!isList()));

  if (matchMedia("(pointer: coarse)").matches) $(".hint").textContent = "Drag to move. Tap a design.";
  const stage = $(".tunnel"), canvas = $(".tunnel canvas");
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false });
  if (!gl) {
    showList(true);
    toggle.remove();
    return;
  }

  // ── The wall ──
  // t runs along the wall: from the wide mouth (below 0), round the bend, then straight down.
  // Going one step along t moves as far as turning by one step, so designs keep their shape everywhere.
  const FROM = -1.3, TO = 8.6, STEPS = 120, BEND = 2.6;
  const path = new Float32Array((STEPS + 1) * 2); // distance from the middle, depth
  {
    const lean = (t) => { const x = clamp(t / BEND); return mix(0.12, Math.PI / 2, x * x * (3 - 2 * x)); };
    const fine = 20, dt = (TO - FROM) / STEPS / fine;
    let r = 1, z = 0;
    path[STEPS * 2] = r;
    for (let i = STEPS; i > 0; i--) {
      for (let k = 0; k < fine; k++) {
        const a = lean(FROM + (i * fine - k - 0.5) * dt);
        const half = r * (1 + (Math.cos(a) * dt) / 2);
        z += half * Math.sin(a) * dt;
        r += half * Math.cos(a) * dt;
      }
      path[i * 2 - 2] = r;
      path[i * 2 - 1] = z;
    }
    for (let i = 0; i <= STEPS; i++) path[i * 2 + 1] -= z; // the mouth is at 0, deeper is below
  }
  // Further down the whole tunnel curves away to one side, as a pipe does. The vertex shader does the same.
  const CURVE_FROM = -1.5, curve = [CONFIG.bend, 0]; // the depth it starts at; which way, and how sharply
  function bent(x, y, z) {
    const s = CURVE_FROM - z, k = Math.hypot(...curve);
    if (s <= 0 || k < 1e-4) return [x, y, z];
    const ux = curve[0] / k, uy = curve[1] / k, out = x * ux + y * uy, a = k * s;
    const side = (1 - Math.cos(a)) / k + out * Math.cos(a) - out;
    return [x + ux * side, y + uy * side, CURVE_FROM + (out - 1 / k) * Math.sin(a)];
  }
  function onWall(angle, t) {
    const x = clamp((t - FROM) / (TO - FROM)) * STEPS, i = Math.min(STEPS - 1, x | 0), k = x - i;
    const r = mix(path[i * 2], path[i * 2 + 2], k);
    return bent(Math.cos(angle) * r, Math.sin(angle) * r, mix(path[i * 2 + 1], path[i * 2 + 3], k));
  }

  // ── Which design goes where ──
  // Rings of one height, where each design takes the width it needs: nothing is cropped.
  // Two designs from one project never sit side by side if it can be helped.
  function arrange(size, seed) {
    const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const shuffled = () => {
      const a = designs.slice();
      for (let i = a.length - 1; i > 0; i--) { const j = (random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; }
      return a;
    };
    const rings = [], bag = [], recent = [], placed = new Set();
    let t = 0, above = [];
    while (t < TO - FROM || placed.size < designs.length) {
      const ring = { t, at: random() * TAU, tiles: [] };
      if (t + TAU / size >= TO - FROM && rings.length) above = above.concat(rings[0].tiles); // the last ring meets the first
      let sum = 0;
      while (true) {
        while (bag.length < 90) bag.push(...shuffled());
        const from = ring.at + (sum / size) * TAU, prev = ring.tiles;
        let best = 0, low = Infinity;
        for (let i = 0; i < 90; i++) {
          const d = bag[i], to = from + (d.ratio / size) * TAU;
          let cost = i * 0.4;
          if (prev.at(-1)?.design.project === d.project) cost += 200;
          if (prev.at(-2)?.design.project === d.project) cost += 30;
          if (sum + d.ratio > size * 0.9 && prev[0]?.design.project === d.project) cost += 200;
          if (above.some((o) => o.design.project === d.project && overlap(o.from, o.to, from - 0.12, to + 0.12))) cost += 120;
          if (recent.includes(d)) cost += 400;
          if (cost < low) { low = cost; best = i; }
        }
        const d = bag[best];
        if (prev.length > 2 && sum + d.ratio / 2 > size) break;
        bag.splice(best, 1);
        prev.push({ design: d });
        recent.push(d);
        if (recent.length > 40) recent.shift();
        sum += d.ratio;
        placed.add(d);
      }
      const inner = (TAU - ring.tiles.length * CONFIG.gap) / sum;
      ring.h = inner + CONFIG.gap;
      let a = ring.at;
      for (const o of ring.tiles) {
        o.w = o.design.ratio * inner + CONFIG.gap;
        o.from = a;
        o.to = a += o.w;
      }
      above = ring.tiles;
      t += ring.h;
      rings.push(ring);
    }
    return { rings, length: t, clashes: untangle(rings) };
  }
  // Designs that still touch one from their own project swap places with one of the same shape
  function untangle(rings) {
    const all = rings.flatMap((ring, i) => ring.tiles.map((o) => Object.assign(o, { ring: i })));
    const nearby = (d, i) => all.some((o) => o.design === d && Math.min(Math.abs(o.ring - i), rings.length - Math.abs(o.ring - i)) < 2);
    let left = clashes(rings);
    for (const a of all) {
      if (!left) break;
      if (!touches(rings, a)) continue;
      for (const b of all) {
        if (a.design.project === b.design.project || Math.abs(a.design.ratio - b.design.ratio) > 0.01) continue;
        if (nearby(a.design, b.ring) || nearby(b.design, a.ring)) continue;
        const before = touches(rings, a) + touches(rings, b);
        [a.design, b.design] = [b.design, a.design];
        if (touches(rings, a) + touches(rings, b) < before) break;
        [a.design, b.design] = [b.design, a.design];
      }
      left = clashes(rings);
    }
    return left;
  }
  function touches(rings, o) {
    const n = rings.length, own = rings[o.ring].tiles, k = own.indexOf(o), m = own.length;
    const beside = [own[(k + 1) % m], own[(k + m - 1) % m]];
    for (const i of [1, n - 1]) beside.push(...rings[(o.ring + i) % n].tiles.filter((p) => overlap(o.from, o.to, p.from, p.to)));
    return beside.filter((p) => p.design.project === o.design.project).length;
  }
  const overlap = (a, b, c, d) => {
    const shift = Math.round(((a + b) / 2 - (c + d) / 2) / TAU) * TAU;
    return Math.min(b, d + shift) - Math.max(a, c + shift) > 0.03;
  };
  function clashes(rings) {
    let n = 0;
    rings.forEach((ring, i) => {
      const next = rings[(i + 1) % rings.length].tiles;
      ring.tiles.forEach((o, k) => {
        if (ring.tiles[(k + 1) % ring.tiles.length].design.project === o.design.project) n++;
        for (const p of next) if (p.design.project === o.design.project && overlap(o.from, o.to, p.from, p.to)) n++;
      });
    });
    return n;
  }

  let wall, tiles, phone = null;
  function build() {
    if (phone === innerWidth < 760) return;
    phone = innerWidth < 760;
    wall = null;
    const until = performance.now() + 300; // with very few projects no order is perfect: take the best so far
    for (let seed = 1; seed < 20 && wall?.clashes !== 0 && (!wall || performance.now() < until); seed++) {
      const w = arrange(phone ? CONFIG.ringPhone : CONFIG.ring, seed * 7919);
      if (!wall || w.clashes < wall.clashes) wall = w;
    }
    tiles = wall.rings.flatMap((ring) => ring.tiles.map((o) => ({ design: o.design, angle: (o.from + o.to) / 2, w: o.w, h: ring.h, start: ring.t, t: 0, over: 0 })));
  }

  // ── Drawing ──
  const shader = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, "#version 300 es\nprecision highp float;\n" + source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    return s;
  };
  function link(vertex, fragment, names) {
    const program = gl.createProgram(), at = { program };
    gl.attachShader(program, shader(gl.VERTEX_SHADER, vertex));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, fragment));
    gl.bindAttribLocation(program, 0, "at");
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    for (const name of names) at[name] = gl.getUniformLocation(program, name);
    return at;
  }

  // First the wall, design by design
  const at = link(`
    in vec2 at;
    uniform vec4 tile; // angle, width, t, height
    uniform float spin;
    uniform vec2 curve;
    uniform mat4 camera;
    uniform vec2 path[${STEPS + 1}];
    out vec2 p;
    out float depth;
    void main() {
      float t = tile.z + tile.w * at.y;
      float angle = tile.x + spin + tile.y * (0.5 - at.x);
      float x = clamp((t - (${FROM.toFixed(2)})) / ${(TO - FROM).toFixed(2)}, 0.0, 1.0) * ${STEPS}.0;
      int i = min(int(x), ${STEPS - 1});
      vec2 w = mix(path[i], path[i + 1], x - float(i));
      p = (at - 0.5) * tile.yw;
      depth = t;
      vec3 q = vec3(cos(angle) * w.x, sin(angle) * w.x, w.y);
      float s = ${CURVE_FROM.toFixed(2)} - q.z, k = length(curve);
      if (s > 0.0 && k > 1e-4) {
        vec2 u = curve / k;
        float away = dot(q.xy, u), a = k * s;
        q.xy += u * ((1.0 - cos(a)) / k + away * cos(a) - away);
        q.z = ${CURVE_FROM.toFixed(2)} + (away - 1.0 / k) * sin(a);
      }
      gl_Position = camera * vec4(q, 1.0);
    }`, `
    in vec2 p;
    in float depth;
    uniform vec4 tile;
    uniform sampler2D design;
    uniform float seen, over;
    out vec4 color;
    const vec3 page = vec3(245.0, 245.0, 243.0) / 255.0;
    void main() {
      vec2 inner = (tile.yw - ${CONFIG.gap.toFixed(3)} * (1.0 - over * 0.75)) / 2.0;
      float r = 0.012;
      vec2 q = abs(p) - inner + r;
      float edge = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
      float inside = smoothstep(0.75, -0.75, edge / max(fwidth(edge), 1e-5));
      vec3 c = texture(design, p / inner / 2.0 + 0.5).rgb;
      float fog = smoothstep(${CONFIG.fade[0].toFixed(2)}, ${CONFIG.fade[1].toFixed(2)}, depth);
      color = vec4(mix(page, c, inside * seen * (1.0 - fog)), 1.0);
    }`, ["tile", "spin", "curve", "camera", "path", "seen", "over"]);
  gl.useProgram(at.program);
  gl.uniform2fv(at.path, path);

  // Then that picture on the screen: clear round the middle, more and more blurred towards the sides.
  // The blur is longer on the line out from the middle, so the wall seems to come out of it.
  const lens = link(`
    void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0, 0.0, 1.0); }`, `
    uniform sampler2D wall;
    uniform vec2 size, middle, clear;
    uniform float blur, streak, every; // every: 1 for the screen, more for a small copy of it
    out vec4 color;
    const int N = 24;
    void main() {
      vec2 p = gl_FragCoord.xy * every, away = p - middle;
      vec2 d = away / mix(middle, size - middle, step(0.0, away));
      float far = pow(pow(abs(d.x), 3.0) + pow(abs(d.y), 3.0), 1.0 / 3.0);
      float r = blur * smoothstep(clear.x, clear.y, far);
      if (r < 0.4) { color = texelFetch(wall, ivec2(p), 0); return; }
      vec2 along = normalize(away), across = vec2(-along.y, along.x);
      float level = max(0.0, log2(r * 2.0 * sqrt(streak * 3.14 / float(N))));
      vec3 sum = vec3(0.0);
      float total = 0.0;
      for (int i = 0; i < N; i++) {
        float k = (float(i) + 0.5) / float(N), a = float(i) * 2.39996;
        vec2 o = vec2(cos(a), sin(a)) * sqrt(k) * 2.0 * r;
        float w = exp(-2.0 * k);
        vec3 c = textureLod(wall, (p + along * o.x * streak + across * o.y) / size, level).rgb;
        sum += c * c * w;
        total += w;
      }
      color = vec4(sqrt(sum / total), 1.0);
    }`, ["size", "middle", "clear", "blur", "streak", "every"]);
  const view = gl.createTexture(), depth = gl.createRenderbuffer(), viewFrame = gl.createFramebuffer();

  // One small grid, bent along the wall for every design
  const NX = 10, NY = 5, grid = [], order = [];
  for (let y = 0; y <= NY; y++) for (let x = 0; x <= NX; x++) grid.push(x / NX, y / NY);
  for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) { const i = y * (NX + 1) + x; order.push(i, i + 1, i + NX + 1, i + 1, i + NX + 2, i + NX + 1); }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(grid), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(order), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.clearColor(245 / 255, 245 / 255, 243 / 255, 1);

  // ── Designs load a few at a time, the nearest first ──
  const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
  const ready = [];
  async function load() {
    const queue = [...new Set([...tiles].sort((a, b) => a.start - b.start).map((o) => o.design))];
    const worker = async () => {
      for (let d; (d = queue.shift()); ) {
        try {
          const blob = await (await fetch(d.small)).blob();
          const bitmap = await createImageBitmap(blob, phone ? { resizeWidth: Math.round(Math.sqrt(110000 * d.ratio)), resizeQuality: "high" } : undefined);
          ready.push([d, bitmap]);
        } catch {} // a missing image leaves its place empty
      }
    };
    for (let i = 0; i < 6; i++) worker();
  }
  function upload() { // at most two a frame, so the motion stays smooth
    for (const [d, bitmap] of ready.splice(0, 2)) {
      d.texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, d.texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, bitmap);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      bitmap.close();
    }
  }

  // ── The camera: above the mouth, looking down into it at an angle ──
  let W, H, matrix;
  const look = { x: 0, y: 0 }; // follows the mouse a little
  function aim(enter) {
    const far = (1 - enter) * 2.2;
    const eye = [look.x * 0.16, -1.15 + look.y * 0.1 - far * 0.35, 1.75 + far];
    const target = [0, 0.12, -1.3];
    const unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const back = unit(eye.map((x, i) => x - target[i])), right = unit(cross([0, 1, 0], back)), up = cross(back, right);
    const f = W > H ? 1.5 : 1.5 * mix(1, W / H, 0.25), near = 0.1, deep = 40;
    const fx = f / (W / H), a = (deep + near) / (near - deep), b = (2 * deep * near) / (near - deep);
    const rows = [[...right, -dot(right, eye)], [...up, -dot(up, eye)], [...back, -dot(back, eye)]];
    matrix = new Float32Array(16);
    for (let c = 0; c < 4; c++) {
      matrix[c * 4] = rows[0][c] * fx;
      matrix[c * 4 + 1] = rows[1][c] * f;
      matrix[c * 4 + 2] = rows[2][c] * a + (c === 3 ? b : 0);
      matrix[c * 4 + 3] = -rows[2][c];
    }
  }
  function toScreen([x, y, z]) {
    const m = matrix, w = m[3] * x + m[7] * y + m[11] * z + m[15];
    return { x: ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w + 1) * W / 2, y: (1 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w) * H / 2, w };
  }
  const middle = () => toScreen(bent(0, 0, path[Math.round(STEPS * 0.6) * 2 + 1])); // of the tunnel, far down
  // A point of a design (0 to 1 across, 0 to 1 down) on the screen
  const spot = (o, u, v) => toScreen(onWall(o.angle + spin + (o.w - CONFIG.gap) * (0.5 - u), o.t + CONFIG.gap / 2 + (o.h - CONFIG.gap) * v));

  function measure() {
    W = stage.clientWidth;
    H = stage.clientHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.bindTexture(gl.TEXTURE_2D, view);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, canvas.width, canvas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, canvas.width, canvas.height);
    gl.bindFramebuffer(gl.FRAMEBUFFER, viewFrame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, view, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    fitCopy();
    build();
  }

  // ── Moving ──
  let spin = 0, travel = 0, spinTo = 0, travelTo = 0, last = 0, born = 0, running = false;
  let rush = 0;
  let over = null, opened = null;
  const pointer = { x: -1, y: -1, mouse: false };

  function frame(now) {
    if (opened || isList()) {
      running = false;
      if (isList()) words.forEach(plain);
      return;
    }
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    born ||= now;
    upload();
    if (!calm.matches && !held) {
      spinTo += CONFIG.turn * dt;
      travelTo += CONFIG.drift * dt;
    }
    const ease = 1 - Math.exp(-dt * (held ? 18 : 5));
    spin += (spinTo - spin) * ease;
    const step = (travelTo - travel) * ease;
    travel += step;
    rush += ((calm.matches || !dt ? 0 : Math.min(3, (Math.abs(step) / dt) * CONFIG.rush)) - rush) * (1 - Math.exp(-dt * 8));
    const follow = 1 - Math.exp(-dt * 3), mouse = pointer.mouse && !calm.matches;
    look.x += ((mouse ? (pointer.x / W) * 2 - 1 : 0) - look.x) * follow;
    look.y += ((mouse ? 1 - (pointer.y / H) * 2 : 0) - look.y) * follow;
    draw(now, dt);
    tint();
  }
  function draw(now, dt) {
    // To the right first, then slowly round to the left and back as you travel
    curve[0] = CONFIG.bend * Math.cos(travel * CONFIG.sway);
    curve[1] = CONFIG.bend * 0.4 * Math.sin(travel * CONFIG.sway);
    aim(calm.matches ? 1 : 1 - Math.pow(1 - clamp((now - born) / 2200), 4));
    for (const o of tiles) o.t = FROM + ((((o.start - travel) % wall.length) + wall.length) % wall.length);
    over = pointer.mouse && !held && !opened ? find(pointer.x, pointer.y) : null;
    stage.classList.toggle("is-over", !!over);

    gl.bindFramebuffer(gl.FRAMEBUFFER, viewFrame);
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(at.program);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(at.camera, false, matrix);
    gl.uniform1f(at.spin, spin);
    gl.uniform2f(at.curve, ...curve);
    for (const d of designs) if (d.texture && d.seen < 1) d.seen = Math.min(1, d.seen + dt / 0.6);
    for (const o of tiles) {
      // Where the loop joins, a ring may reach past the mouth: it is off the screen there
      if (o.t > TO) continue;
      o.over += ((o === over ? 1 : 0) - o.over) * Math.min(1, dt * 12);
      gl.bindTexture(gl.TEXTURE_2D, o.design.texture || null);
      gl.uniform4f(at.tile, o.angle, o.w, o.t, o.h);
      gl.uniform1f(at.seen, o === opened ? 0 : o.design.seen);
      gl.uniform1f(at.over, o.over);
      gl.drawElements(gl.TRIANGLES, order.length, gl.UNSIGNED_SHORT, 0);
    }

    const dpr = canvas.width / W, c = middle();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(lens.program);
    gl.bindTexture(gl.TEXTURE_2D, view);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform2f(lens.size, canvas.width, canvas.height);
    gl.uniform2f(lens.middle, mix(W / 2, c.x, 0.5) * dpr, mix(H / 2, H - c.y, 0.5) * dpr);
    gl.uniform2f(lens.clear, ...CONFIG.clear);
    gl.uniform1f(lens.blur, (phone ? CONFIG.blurPhone : CONFIG.blur) * dpr);
    gl.uniform1f(lens.streak, CONFIG.streak + rush);
    gl.uniform1f(lens.every, 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  // ── The words over the tunnel: every letter turns dark or light by what is behind it ──
  // (The "difference" blend mode does this too, but greys out over browns, greys and oranges.)
  const words = [...document.querySelectorAll(".name, .top nav > a, .menu > button, .hint, .switch")].map((el) => {
    const text = document.createElement("span");
    text.className = "ink";
    text.append(...el.childNodes);
    el.append(text);
    return { el, text, light: [] };
  });
  words.push({ el: $(".burger"), text: null, light: [] });
  const plain = (o) => {
    o.light = [];
    o.el.style.color = "";
    if (o.text) o.text.style.backgroundImage = "";
  };
  // For that, a small copy of the screen is drawn and read back, without holding up the next frame
  const EVERY = 6, copy = { picture: gl.createTexture(), frame: gl.createFramebuffer(), buffer: gl.createBuffer(), sync: null, w: 0, h: 0, data: null };
  function fitCopy() {
    if (copy.sync) gl.deleteSync(copy.sync);
    Object.assign(copy, { w: Math.ceil(W / EVERY), h: Math.ceil(H / EVERY), sync: null, data: null });
    gl.bindTexture(gl.TEXTURE_2D, copy.picture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, copy.w, copy.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, copy.frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, copy.picture, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, copy.buffer);
    gl.bufferData(gl.PIXEL_PACK_BUFFER, copy.w * copy.h * 4, gl.DYNAMIC_COPY);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  }
  function readCopy() { // right after draw(): the lens is still set up
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, copy.buffer);
    if (copy.sync && gl.getSyncParameter(copy.sync, gl.SYNC_STATUS) === gl.SIGNALED) {
      gl.deleteSync(copy.sync);
      copy.sync = null;
      copy.data ||= new Uint8Array(copy.w * copy.h * 4);
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, copy.data);
    } else if (!copy.sync) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, copy.frame);
      gl.viewport(0, 0, copy.w, copy.h);
      gl.uniform1f(lens.every, (EVERY * canvas.width) / W);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.readPixels(0, 0, copy.w, copy.h, gl.RGBA, gl.UNSIGNED_BYTE, 0);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      copy.sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
    }
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  }
  const linear = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** 2.2);
  const INK = "var(--ink)", PAGE = "var(--bg)";
  function tint() {
    readCopy();
    if (!copy.data) return;
    for (const o of words) {
      const box = (o.text || o.el).getBoundingClientRect();
      if (!box.width || (phone && o.el.closest("nav"))) { if (o.light.length) plain(o); continue; }
      const n = o.text ? Math.max(2, Math.round(box.width / EVERY)) : 1;
      if (o.light.length !== n) o.light = Array(n).fill(false);
      const y = clamp(((H - box.y - box.height / 2) / EVERY) | 0, 0, copy.h - 1);
      let sum = 0;
      const stops = [];
      for (let i = 0; i < n; i++) {
        const x = clamp(((box.x + ((i + 0.5) / n) * box.width) / EVERY) | 0, 0, copy.w - 1), at = (y * copy.w + x) * 4;
        const bright = 0.2126 * linear[copy.data[at]] + 0.7152 * linear[copy.data[at + 1]] + 0.0722 * linear[copy.data[at + 2]];
        o.light[i] = bright < (o.light[i] ? 0.19 : 0.17); // a little slack, so it does not flicker
        sum += o.light[i];
        if (i && o.light[i] !== o.light[i - 1]) stops.push(`${o.light[i - 1] ? PAGE : INK} ${((i / n) * 100).toFixed(1)}%`, `${o.light[i] ? PAGE : INK} ${((i / n) * 100).toFixed(1)}%`);
      }
      if (o.el.matches(".name")) { // the logo stands before the letters
        const at = (y * copy.w + clamp(((box.x - 22) / EVERY) | 0, 0, copy.w - 1)) * 4;
        const bright = 0.2126 * linear[copy.data[at]] + 0.7152 * linear[copy.data[at + 1]] + 0.0722 * linear[copy.data[at + 2]];
        o.el.classList.toggle("on-dark", bright < (o.el.classList.contains("on-dark") ? 0.26 : 0.22));
      }
      const most = sum > n / 2 ? PAGE : INK;
      o.el.style.color = most; // the underline, and the three lines on a phone
      if (o.text) o.text.style.backgroundImage = `linear-gradient(90deg, ${stops.length ? stops : [most, most]})`;
    }
  }
  function run() {
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  }

  // The design under a point of the screen
  const EDGE = [[0, 0], [0.5, 0], [1, 0], [1, 0.5], [1, 1], [0.5, 1], [0, 1], [0, 0.5]];
  function find(x, y) {
    let best = null, near = Infinity;
    for (const o of tiles) {
      if (o.t > CONFIG.fade[1] - 1 || o.design.seen < 0.5) continue;
      const shape = EDGE.map(([u, v]) => spot(o, u * 1.08 - 0.04, v * 1.08 - 0.04)); // the space between designs counts too
      if (shape.some((p) => p.w < 0.1)) continue;
      let inside = false;
      for (let i = 0, j = 7; i < 8; j = i++) {
        const a = shape[i], b = shape[j];
        if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
      }
      const w = spot(o, 0.5, 0.5).w;
      if (inside && w < near) { near = w; best = o; }
    }
    return best;
  }

  // Scroll goes in and out. A drag takes the wall along with the finger: round, or towards you.
  let held = null;
  stage.addEventListener("wheel", (e) => {
    e.preventDefault();
    const unit = e.deltaMode === 1 ? 24 : 1;
    travelTo += clamp(e.deltaY * unit, -160, 160) * 0.0018;
  }, { passive: false });
  const polar = (x, y) => {
    const c = middle();
    return { a: Math.atan2(c.y - y, x - c.x), r: Math.log(Math.max(50, Math.hypot(x - c.x, y - c.y))) };
  };
  stage.addEventListener("pointerdown", (e) => {
    if (e.button || held) return;
    held = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0, time: e.timeStamp, va: 0, vr: 0, ...polar(e.clientX, e.clientY) };
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener("pointermove", (e) => {
    Object.assign(pointer, { x: e.clientX, y: e.clientY, mouse: e.pointerType === "mouse" });
    if (held?.id !== e.pointerId) return;
    held.moved = Math.max(held.moved, Math.hypot(e.clientX - held.x, e.clientY - held.y));
    if (held.moved < 6) return;
    stage.classList.add("is-held");
    const p = polar(e.clientX, e.clientY), dt = Math.max(1, e.timeStamp - held.time);
    let turn = p.a - held.a;
    turn -= Math.round(turn / TAU) * TAU;
    const pull = (p.r - held.r) * 1.3;
    spinTo += turn;
    travelTo += pull;
    held.va = mix(held.va, turn / dt, 0.4);
    held.vr = mix(held.vr, pull / dt, 0.4);
    Object.assign(held, p, { time: e.timeStamp });
  });
  function release(e, cancelled) {
    if (held?.id !== e.pointerId) return;
    const h = held;
    held = null;
    stage.classList.remove("is-held");
    if (h.moved < 6) {
      const o = !cancelled && find(e.clientX, e.clientY);
      if (o) open(o);
    } else if (e.timeStamp - h.time < 80) { // let go while moving: it carries on a little
      spinTo += clamp(h.va * 260, -1.2, 1.2);
      travelTo += clamp(h.vr * 260, -1.5, 1.5);
    }
  }
  stage.addEventListener("pointerup", (e) => release(e));
  stage.addEventListener("pointercancel", (e) => release(e, true));
  stage.addEventListener("pointerleave", () => (pointer.mouse = false));
  addEventListener("keydown", (e) => {
    if (opened || isList() || e.target.closest?.("nav, button, a")) return;
    const step = { ArrowDown: [0, 0.5], ArrowUp: [0, -0.5], ArrowLeft: [0.3, 0], ArrowRight: [-0.3, 0] }[e.key];
    if (!step) return;
    spinTo += step[0];
    travelTo += step[1];
  });

  // ── One design, large ──
  const shown = $(".shown"), picture = shown.querySelector("img");
  let flying = null;
  function place() { // as large as fits, leaving room for the words
    const d = opened.design, top = phone ? 72 : 80, bottom = phone ? 140 : 128;
    const s = Math.min((W * (phone ? 0.92 : 0.8)) / d.w, (H - top - bottom) / d.h, 1.25);
    const box = { w: d.w * s, h: d.h * s };
    box.x = (W - box.w) / 2;
    box.y = top + (H - top - bottom - box.h) / 2;
    Object.assign(picture.style, { left: box.x + "px", top: box.y + "px", width: box.w + "px", height: box.h + "px" });
    return box;
  }
  function inTunnel(box) { // the same box, laid over the design's place on the wall
    const a = spot(opened, 0, 0), b = spot(opened, 1, 0), c = spot(opened, 0, 1);
    return `matrix(${(b.x - a.x) / box.w}, ${(b.y - a.y) / box.w}, ${(c.x - a.x) / box.h}, ${(c.y - a.y) / box.h}, ${a.x - box.x}, ${a.y - box.y})`;
  }
  const fly = (frames) => picture.animate(frames, { duration: calm.matches ? 0 : 750, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "both" });
  function open(o) {
    opened = o;
    over = null;
    const d = o.design;
    picture.src = d.small;
    picture.alt = `${d.project.name}, ${d.project.kind.toLowerCase()}`;
    const big = new Image();
    big.src = d.large;
    big.decode().then(() => opened === o && (picture.src = d.large), () => {});
    shown.querySelector("strong").textContent = d.project.name;
    shown.querySelector("span").textContent = d.project.kind;
    Object.assign(shown.querySelector("a"), { href: d.project.link, textContent: d.project.button });
    shown.showModal();
    shown.focus();
    const box = place();
    flying = fly([{ transform: inTunnel(box) }, { transform: "none" }]);
    shown.offsetWidth; // so the dark behind it fades in
    shown.classList.add("is-on");
    draw(performance.now(), 0);
  }
  async function close() {
    if (!opened || !shown.classList.contains("is-on")) return;
    shown.classList.remove("is-on");
    flying = fly([{ transform: getComputedStyle(picture).transform }, { transform: inTunnel(place()) }]);
    await flying.finished;
    opened = null;
    draw(performance.now(), 0);
    shown.close();
    flying.cancel();
    run();
  }
  shown.addEventListener("cancel", (e) => { e.preventDefault(); close(); });
  shown.addEventListener("click", (e) => e.target.closest("a, img") || close());

  toggle.addEventListener("click", () => isList() || run());
  new ResizeObserver(() => {
    measure();
    if (opened) { place(); draw(performance.now(), 0); }
  }).observe(stage);
  measure();
  aim(1);
  load();
  run();
})();
