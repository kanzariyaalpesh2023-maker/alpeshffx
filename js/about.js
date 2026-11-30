/* Renders the About page (about.html) from content.js. */
(function () {
  const S = window.SITE;
  const A = S.about;
  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const arrow =
    '<svg viewBox="0 0 16 16" width="0.8em" height="0.8em" aria-hidden="true"><path d="M3 8h9M8.5 4.5 12 8l-3.5 3.5" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const person = (S.badge && S.badge.name) || S.name;
  const pillColors = ["black", "red", "violet", "blue", "orange", "pink"];

  document.title = `${A.title || "About"} — ${person.first} ${person.last}`;

  document.querySelector("[data-nav]").innerHTML =
    `<a class="back" href="index.html">Back <span aria-hidden="true">↩</span></a>` +
    `<a href="projects.html">Work</a>` +
    S.socials
      .map((s) => `<a class="opt" href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.short || s.label)}</a>`)
      .join("") +
    `<a href="mailto:${esc(S.email)}">Email</a>` +
    (S.resume ? `<a href="${esc(S.resume.url)}" target="_blank" rel="noopener">${esc(S.resume.label)}</a>` : "");

  const [lead, ...rest] = A.paragraphs;

  document.querySelector("[data-about-page]").innerHTML = `
    <header class="ab-hero">
      <p class="ab-kicker">${esc(A.title || "About Me")}</p>
      <h1><span>${esc(person.first)}</span> <span class="b-last">${esc(person.last)}</span></h1>
      <p class="ab-role">${esc(S.badge.currently)}</p>
      ${S.resume ? `<a class="ab-resume" href="${esc(S.resume.url)}" target="_blank" rel="noopener">View resume <svg viewBox="0 0 16 16" width="0.75em" height="0.75em" aria-hidden="true"><path d="M5 11 11 5M6 5h5v5" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></a>` : ""}
    </header>

    <section class="ab-body">
      <div class="ab-text">
        <p class="ab-lead reveal">${esc(lead)}</p>
        ${rest.map((p) => `<p class="reveal">${esc(p)}</p>`).join("")}
      </div>

      <aside class="ab-side">
        ${A.photo ? `<img class="ab-photo reveal" src="${esc(A.photo)}" alt="${esc(A.photoAlt || "")}" />` : ""}
        ${
          A.expertise && A.expertise.length
            ? `<div class="ab-block reveal">
                <h2>What I do</h2>
                <p class="ab-pills">${A.expertise
                  .map((x, i) => `<span class="pill pill-${pillColors[i % pillColors.length]}">${esc(x)}</span>`)
                  .join(" ")}</p>
              </div>`
            : ""
        }
        ${
          A.experience && A.experience.length
            ? `<div class="ab-block reveal">
                <h2>Experience</h2>
                <ul class="experience">
                  ${A.experience
                    .map((x) => `<li><span class="yrs">${esc(x.years)}</span><span class="org">${esc(x.org)}</span><span class="role">${esc(x.role)}</span></li>`)
                    .join("")}
                </ul>
              </div>`
            : ""
        }
        <div class="ab-block reveal">
          <h2>Get in touch</h2>
          <p class="ab-pills">
            <a class="pill pill-orange" href="mailto:${esc(S.email)}">${esc(S.email)}</a>
            ${S.resume ? `<a class="pill pill-black" href="${esc(S.resume.url)}" target="_blank" rel="noopener">${esc(S.resume.label)}</a>` : ""}
            ${S.socials.map((s) => `<a class="pill pill-${esc(s.color)}" href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a>`).join(" ")}
          </p>
        </div>
      </aside>
    </section>

    <footer class="case-next">
      <span>Selected work</span>
      <a href="projects.html">See my work ${arrow}</a>
    </footer>`;

  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add("in");
        io.unobserve(e.target);
      }),
    { rootMargin: "0px 0px -6% 0px" }
  );
  document.querySelectorAll(".reveal").forEach((el) => io.observe(el));
})();
