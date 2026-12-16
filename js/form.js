/*
  The "idea": one 3D form, drawn with WebGL and no library. It can be loose dots,
  a line drawing or a solid, and a level line across the screen decides which:
  above `line` it is still dots and lines, below it is finished.

  Form.create(canvas) returns { render(state) }, or null where WebGL 2 is missing.
  Form.mark(id) returns the same shape as a flat SVG symbol.
*/
(() => {
  const PETALS = 8, REACH = 0.7, WIDTH = 0.235, BLEND = 0.045;

  // ── The shape: rounded petals melted together (a distance function) ──
  const tips = Array.from({ length: PETALS }, (_, i) => {
    const a = (i / PETALS) * Math.PI * 2;
    return [Math.cos(a), Math.sin(a)];
  });
  function distance(x, y, z) {
    let sum = 0;
    for (const [c, s] of tips) {
      const along = Math.min(REACH, Math.max(0, x * c + y * s));
      sum += Math.exp(-(Math.hypot(x - c * along, y - s * along, z) - WIDTH) / BLEND);
    }
    return -BLEND * Math.log(sum);
  }
  // How far the surface is from the middle in a given direction
  function radius(x, y, z) {
    let t = 1.2;
    for (let i = 0; i < 60; i++) {
      const d = distance(x * t, y * t, z * t);
      if (d < 0.0008) break;
      t -= d * 0.95;
    }
    return t;
  }
  const SIZE = 1 / radius(1, 0, 0); // the petals end exactly at 1

  function surface(x, y, z) {
    const r = radius(x, y, z), e = 0.004;
    const px = x * r, py = y * r, pz = z * r;
    let nx = distance(px + e, py, pz) - distance(px - e, py, pz);
    let ny = distance(px, py + e, pz) - distance(px, py - e, pz);
    let nz = distance(px, py, pz + e) - distance(px, py, pz - e);
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    const open = Math.min(1, Math.max(0, distance(px + nx * 0.2, py + ny * 0.2, pz + nz * 0.2) / 0.2));
    return [px * SIZE, py * SIZE, pz * SIZE, nx, ny, nz, open];
  }

  // Only a sliver (half a petal, front half) is worked out; the rest is mirrored.
  function mesh() {
    const half = 22, cols = half * 2 * PETALS, rows = 64, all = rows * 2;
    const sliver = [];
    for (let j = 0; j <= rows; j++) {
      const up = (j / rows) * Math.PI * 0.5;
      for (let i = 0; i <= half; i++) {
        const a = (i / half) * (Math.PI / PETALS);
        sliver.push(surface(Math.cos(up) * Math.cos(a), Math.cos(up) * Math.sin(a), Math.sin(up)));
      }
    }
    const data = new Float32Array((cols + 1) * (all + 1) * 8);
    let o = 0;
    for (let j = 0; j <= all; j++) {
      const back = j < rows ? -1 : 1, row = Math.abs(j - rows);
      for (let i = 0; i <= cols; i++) {
        const petal = Math.round(i / (half * 2)), off = i - petal * half * 2, flip = off < 0 ? -1 : 1;
        const [x, y, z, nx, ny, nz, open] = sliver[row * (half + 1) + Math.abs(off)];
        const [c, s] = tips[petal % PETALS];
        data.set([x * c - y * flip * s, x * s + y * flip * c, z * back, nx * c - ny * flip * s, nx * s + ny * flip * c, nz * back, open, i / cols], o);
        o += 8;
      }
    }
    const index = new Uint16Array(cols * all * 6);
    o = 0;
    for (let j = 0; j < all; j++) for (let i = 0; i < cols; i++) {
      const a = j * (cols + 1) + i, b = a + cols + 1;
      index.set([a, a + 1, b, a + 1, b + 1, b], o);
      o += 6;
    }
    return { data, index };
  }

  // The same amount of dots everywhere on the form, plus where each one starts
  function dots(count) {
    const data = new Float32Array(count * 10);
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < count; i++) {
      const z = 1 - (2 * (i + 0.5)) / count, a = i * 2.399963, f = Math.sqrt(1 - z * z);
      const x = f * Math.cos(a), y = f * Math.sin(a), r = radius(x, y, z) * SIZE;
      data.set([x, y, z, x * r, y * r, z * r, random(), random(), random(), random()], i * 10);
    }
    return data;
  }

  // ── Shaders ──
  const PLACE = `
    uniform mat3 turn; uniform vec2 size, at; uniform float scale;
    vec2 spot(vec3 q) { return at + vec2(q.x, -q.y) * scale / (1. - q.z * .15); }
    vec4 screen(vec2 px, float z) { return vec4(px.x / size.x * 2. - 1., 1. - px.y / size.y * 2., -z * .5, 1.); }`;
  const BODY = `#version 300 es
    in vec3 p, n; in float o, a; uniform float puff;
    ${PLACE}
    out vec3 vn, vp; out float vo, va;
    void main() {
      vec3 q = turn * (p + n * puff);
      vn = turn * n; vp = p; vo = o; va = a;
      gl_Position = screen(spot(q), q.z);
    }`;
  const SOLID = `#version 300 es
    precision highp float;
    in vec3 vn, vp; in float vo, va; uniform vec3 tint, around; out vec4 c;
    float box(vec2 r, vec2 m, vec2 s, float soft) {
      vec2 d = smoothstep(s + soft, s - soft, abs(r - m)); return d.x * d.y;
    }
    void main() {
      vec3 n = normalize(vn);
      float open = mix(.4, 1., smoothstep(0., .95, vo));
      float light = dot(n, normalize(vec3(-.45, .75, .55))) * .5 + .5;
      vec3 deep = tint * tint * .55 + tint * .12;
      vec3 k = mix(deep, tint, smoothstep(.12, .68, light));
      k = mix(k, mix(tint, vec3(1.), .28), smoothstep(.72, 1., light));
      float rim = pow(1. - clamp(n.z, 0., 1.), 3.);
      k = mix(k, mix(tint, around, .6), rim * .5 * (1. - light * .4)) * open;
      vec3 r = reflect(vec3(0., 0., -1.), n);
      float shine = box(r.xy, vec2(-.42, .62), vec2(.2, .13), .07) * .75 + box(r.xy, vec2(.72, -.3), vec2(.05, .3), .08) * .2;
      k = mix(k, vec3(1.), shine * step(0., n.z) * open);
      c = vec4(k, 1.);
    }`;
  const LINES = `#version 300 es
    precision highp float;
    in vec3 vn, vp; in float vo, va; uniform vec3 ink; uniform float t, thick; out vec4 c;
    void main() {
      // Level lines, like a map, each drawn round by hand one after the other
      float wave = (sin(va * 100.5) * .05 + sin(va * 239.) * .03) * (1. - abs(normalize(vn).z));
      float h = asin(clamp(vp.z / .37, -1., 1.)) / .2 + wave, level = floor(h);
      float f = abs(fract(h) - .5) / max(fwidth(h), 1e-4);
      float ring = (1. - smoothstep(thick - .5, thick + .5, f)) * step(0., vp.z);
      ring *= smoothstep(1.2, .5, fwidth(h));
      float start = clamp(level / 7., 0., 1.) * .5;
      ring *= step(fract(va + level * .37), clamp((t - .2 - start) / .3, 0., 1.));
      float edge = 1. - smoothstep(thick * 1.5 - .5, thick * 1.5 + .7, abs(normalize(vn).z) / max(fwidth(vn.z), 1e-4));
      edge *= step(va, clamp(t / .45, 0., 1.));
      float k = max(ring * .62, edge);
      c = vec4(ink * k, k);
    }`;
  const DOTS = `#version 300 es
    in vec3 dir, home; in vec4 rnd; uniform float gather, cube, petal, time, fade, dpr;
    ${PLACE}
    out float va;
    void main() {
      vec3 e = pow(abs(dir), vec3(7.));
      vec3 q = mix(dir * .74, dir * .6 / pow(e.x + e.y + e.z, 1. / 7.), cube);
      q = turn * mix(q, home, petal);
      float g = clamp(gather * 1.6 - rnd.w * .6, 0., 1.);
      g = g * g * (3. - 2. * g);
      vec2 loose = rnd.xy * size + vec2(sin(time * .31 + rnd.z * 40.), cos(time * .27 + rnd.w * 40.)) * 9. * dpr;
      gl_Position = screen(mix(loose, spot(q), g), q.z * g);
      gl_PointSize = (1.8 + rnd.z * 1.9) * dpr;
      va = fade * mix(step(.9, rnd.w) * (.25 + rnd.z * .4), mix(.14, 1., smoothstep(-.35, .45, q.z)), g);
    }`;
  const DOT = `#version 300 es
    precision highp float;
    in float va; uniform vec3 ink; out vec4 c;
    void main() {
      float k = va * smoothstep(.5, .28, length(gl_PointCoord - .5));
      c = vec4(ink * k, k);
    }`;

  function create(canvas) {
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true });
    if (!gl) return null;
    const program = (vertex, fragment, names) => {
      const id = gl.createProgram();
      [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]].forEach(([type, source]) => {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(id, shader);
      });
      names.forEach((name, i) => gl.bindAttribLocation(id, i, name));
      gl.linkProgram(id);
      if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(id) || "The form could not be drawn");
      const found = {};
      for (let i = gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS); i--; ) {
        const { name } = gl.getActiveUniform(id, i);
        found[name] = gl.getUniformLocation(id, name);
      }
      return { id, u: found };
    };
    const layout = (data, sizes) => {
      const vao = gl.createVertexArray(), stride = sizes.reduce((a, b) => a + b) * 4;
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      let at = 0;
      sizes.forEach((n, i) => {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, at);
        at += n * 4;
      });
      return vao;
    };

    let solid, lines, loose, body, cloud, count;
    const COUNT = 1500;
    function build() {
      const parts = ["p", "n", "o", "a"];
      solid = program(BODY, SOLID, parts);
      lines = program(BODY, LINES, parts);
      loose = program(DOTS, DOT, ["dir", "home", "rnd"]);
      const { data, index } = mesh();
      body = layout(data, [3, 3, 1, 1]);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
      count = index.length;
      cloud = layout(dots(COUNT), [3, 3, 4]);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.SCISSOR_TEST);
    }
    build();
    canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
    canvas.addEventListener("webglcontextrestored", build);

    function rotation(x, y, z) {
      const [a, b, c, d, e, f] = [Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y), Math.cos(z), Math.sin(z)];
      return [c * e, b * d * e + a * f, b * f - a * d * e, -c * f, a * e - b * d * f, a * d * f + b * e, d, -b * c, a * c];
    }

    return {
      /* x, y, scale: css pixels. line: how much of the screen, from the bottom, is finished. */
      render({ x, y, scale, dpr, turn, line, gather, cube, petal, fade, sketch, tint, around, ink, puff, time }) {
        if (gl.isContextLost()) return;
        const { width: w, height: h } = canvas, level = Math.round(h * line), matrix = rotation(...turn);
        const use = ({ id, u }) => {
          gl.useProgram(id);
          gl.uniformMatrix3fv(u.turn, false, matrix);
          gl.uniform2f(u.size, w, h);
          gl.uniform2f(u.at, x * dpr, y * dpr);
          gl.uniform1f(u.scale, scale * dpr);
          if (u.puff) gl.uniform1f(u.puff, puff);
          if (u.ink) gl.uniform3fv(u.ink, ink);
          return u;
        };
        gl.viewport(0, 0, w, h);
        gl.scissor(0, 0, w, h);
        gl.depthMask(true);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

        if (level < h) {
          gl.scissor(0, level, w, h - level);
          if (fade > 0) {
            const u = use(loose);
            gl.disable(gl.DEPTH_TEST);
            gl.uniform1f(u.gather, gather);
            gl.uniform1f(u.cube, cube);
            gl.uniform1f(u.petal, petal);
            gl.uniform1f(u.time, time);
            gl.uniform1f(u.fade, fade);
            gl.uniform1f(u.dpr, dpr);
            gl.bindVertexArray(cloud);
            gl.drawArrays(gl.POINTS, 0, COUNT);
          }
          if (sketch > 0) {
            // First the body, unseen, so it hides the lines behind it
            gl.enable(gl.DEPTH_TEST);
            gl.depthFunc(gl.LEQUAL);
            const u = use(lines);
            gl.uniform1f(u.t, sketch);
            gl.uniform1f(u.thick, 0.5 * dpr);
            gl.bindVertexArray(body);
            gl.colorMask(false, false, false, false);
            gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
            gl.colorMask(true, true, true, true);
            gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
          }
        }
        if (level > 0) {
          gl.scissor(0, 0, w, level);
          gl.enable(gl.DEPTH_TEST);
          gl.depthFunc(gl.LESS);
          const u = use(solid);
          gl.uniform3fv(u.tint, tint);
          gl.uniform3fv(u.around, around);
          gl.bindVertexArray(body);
          gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
        }
      },
    };
  }

  const n = (v) => +v.toFixed(4);
  const mark = (id) =>
    `<symbol id="${id}" viewBox="-1 -1 2 2"><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="${n((WIDTH * 2 + 0.02) * SIZE)}" d="${tips.map(([c, s]) => `M0 0L${n(c * REACH * SIZE)} ${n(s * REACH * SIZE)}`).join("")}"/></symbol>`;

  window.Form = { create, mark, petals: tips, reach: REACH * SIZE, width: WIDTH * SIZE };
})();
