/* Renders a case study page (work.html?p=<slug>) from content.js. */
(function () {
  const S = window.SITE;
  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const arrow =
    '<svg viewBox="0 0 16 16" width="0.8em" height="0.8em" aria-hidden="true"><path d="M3 8h9M8.5 4.5 12 8l-3.5 3.5" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  const slug = new URLSearchParams(location.search).get("p");
  const index = Math.max(0, S.projects.findIndex((p) => p.slug === slug));
  const p = S.projects[index];
  const next = S.projects[(index + 1) % S.projects.length];
  const pad = (n) => String(n).padStart(2, "0");

  document.title = `${p.title} — ${S.name.first} ${S.name.last}`;
  document.body.style.setProperty("--case-color", p.color);

  document.querySelector("[data-nav]").innerHTML =
    `<a class="back" href="index.html#work">Back <span aria-hidden="true">↩</span></a>` +
    `<a href="projects.html">Work</a>` +
    `<a href="about.html">About</a>` +
    S.socials
      .map((s) => `<a class="opt" href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.short || s.label)}</a>`)
      .join("") +
    `<a href="mailto:${esc(S.email)}">Email</a>` +
    (S.resume ? `<a href="${esc(S.resume.url)}" target="_blank" rel="noopener">${esc(S.resume.label)}</a>` : "");

  const item = (src) =>
    /\.mp4$/i.test(src)
      ? `<video src="${esc(src)}" autoplay muted loop playsinline preload="metadata"></video>`
      : `<img src="${esc(src)}" alt="" loading="lazy" />`;
  const media = (imgs) => {
    if (!imgs || !imgs.length) return "";
    const layout = imgs.length === 1 ? "" : imgs.length === 2 || imgs.length === 4 ? "two" : "three";
    return `<div class="case-media reveal ${layout}">${imgs.map(item).join("")}</div>`;
  };

  const meta = Object.entries(p.meta || {})
    .map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`)
    .join("");

  const sections = (p.sections || [])
    .map(
      (s, i) => `
      <section class="case-section reveal">
        <h2 class="sec-head"><span>${pad(i + 1)}</span><span class="rule"></span><span>${esc(s.title)}</span></h2>
        ${s.body.map((t) => `<p>${esc(t)}</p>`).join("")}
      </section>
      ${media(s.images)}`
    )
    .join("");

  document.querySelector("[data-case]").innerHTML = `
    <header class="case-hero">
      ${p.heroImages?.[0] ? `<img class="hero-img hero-img-l" src="${esc(p.heroImages[0])}" alt="" />` : ""}
      ${p.heroImages?.[1] ? `<img class="hero-img hero-img-r" src="${esc(p.heroImages[1])}" alt="" />` : ""}
      <div class="case-title">
        <h1>${esc(p.title)}</h1>
        <div class="case-meta">
          <span class="chip">${esc(p.date)}</span>
          ${p.link ? `<a class="chip chip-dark" href="${esc(p.link.url)}" target="_blank" rel="noopener">${esc(p.link.label)} ${arrow}</a>` : ""}
        </div>
      </div>
    </header>

    <div class="case-body">
      <section class="case-section reveal">
        <h2 class="sec-head"><span>00</span><span class="rule"></span><span>Context</span></h2>
        <dl class="meta-grid">${meta}</dl>
        <h3>What is ${esc(p.title)}?</h3>
        <p>${esc(p.what)}</p>
        <h3>Goal</h3>
        <p>${esc(p.goal)}</p>
      </section>
      ${
        p.film
          ? `<div class="case-media reveal"><video src="${esc(p.film.src)}" poster="${esc(p.film.poster)}" controls playsinline preload="metadata"></video></div>`
          : ""
      }
      ${sections}
    </div>

    <footer class="case-next">
      <span>Next project</span>
      <a href="work.html?p=${encodeURIComponent(next.slug)}">${esc(next.title)} ${arrow}</a>
    </footer>`;

  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add("in");
        io.unobserve(e.target);
      }),
    { rootMargin: "0px 0px -8% 0px" }
  );
  document.querySelectorAll(".reveal").forEach((el) => io.observe(el));
})();
