/* Renders the Work page (projects.html): a two-column grid of large project cards. */
(function () {
  const S = window.SITE;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const arrow =
    '<svg viewBox="0 0 16 16" width="0.8em" height="0.8em" aria-hidden="true"><path d="M3 8h9M8.5 4.5 12 8l-3.5 3.5" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const person = (S.badge && S.badge.name) || S.name;
  const Wk = S.work || {};

  document.title = `Work — ${person.first} ${person.last}`;

  $("[data-nav]").innerHTML =
    `<a class="back" href="index.html">Back <span aria-hidden="true">↩</span></a>` +
    `<a href="about.html">About</a>` +
    S.socials
      .map((s) => `<a class="opt" href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.short || s.label)}</a>`)
      .join("") +
    `<a href="mailto:${esc(S.email)}">Email</a>` +
    (S.resume ? `<a href="${esc(S.resume.url)}" target="_blank" rel="noopener">${esc(S.resume.label)}</a>` : "");

  $("[data-about-link]").innerHTML = `About me ${arrow}`;

  // Cards: industry tags on the image, title + services below.
  const href = (p) => `work.html?p=${encodeURIComponent(p.slug)}`;
  $("[data-work-title]").textContent = Wk.title || "Featured projects";
  $("[data-work-grid]").innerHTML = S.projects
    .map(
      (p) => `
      <a class="work-card" href="${href(p)}">
        <div class="work-media">
          <img src="${esc(p.cover || p.previews[0])}" alt="${esc(p.title)}" loading="lazy" />
          ${p.tags && p.tags.length ? `<ul class="work-tags">${p.tags.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
        </div>
        <div class="work-meta">
          <h2>${esc(p.cardTitle || p.title)}</h2>
          ${p.services && p.services.length ? `<ul class="work-services">${p.services.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
        </div>
      </a>`
    )
    .join("");

  const more = $("[data-work-more]");
  if (Wk.moreUrl) {
    more.href = Wk.moreUrl;
    more.innerHTML = `${esc(Wk.moreLabel || "See more projects")} ${arrow}`;
  } else more.remove();

  // Cards rise and un-blur into place as they scroll in.
  if (!reduceMotion) {
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          e.target.classList.add("is-in");
          io.unobserve(e.target);
        }),
      { rootMargin: "0px 0px -6% 0px" }
    );
    $$(".work-card, .work-more").forEach((el, i) => {
      el.classList.add("will-reveal");
      el.style.setProperty("--delay", (i % 2) * 90 + "ms");
      io.observe(el);
    });
  }
})();
