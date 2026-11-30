/* Renders the home page from content.js and wires up its interactions. */
(function () {
  const S = window.SITE;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const desktopHover = () => matchMedia("(hover: hover) and (min-width: 760px)").matches;
  const fullName = `${S.name.first} ${S.name.last}`;
  const arrow =
    '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3 8h9M8.5 4.5 12 8l-3.5 3.5" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  document.title = fullName;

  // ── Hero ────────────────────────────────────────────────
  $("[data-intro]").textContent = S.intro;
  $("[data-status]").textContent = S.status;
  const giant = $("[data-giant]");
  giant.innerHTML = `<span>${esc(S.name.first)}</span> <span>${esc(S.name.last)}</span>`;

  function fitGiant() {
    giant.style.fontSize = "100px";
    const w = giant.scrollWidth;
    giant.style.fontSize = (100 * giant.parentElement.clientWidth * 1.04) / w + "px";
  }

  const b = S.badge;
  const pills = b.previously
    .map((p, i, a) => (i === a.length - 1 && a.length > 1 ? '<span class="amp">&amp;</span>' : "") +
      `<span class="pill pill-${esc(p.color)}">${esc(p.label)}</span>`)
    .join("");
  const badgeEl = $("[data-badge]");
  const cardName = b.name || S.name;
  badgeEl.setAttribute("role", "img");
  badgeEl.setAttribute(
    "aria-label",
    `ID badge: ${cardName.first} ${cardName.last}. ${b.currentlyLabel}: ${b.currently}. ${b.previouslyLabel}: ${b.previously.map((p) => p.label).join(", ")}.`
  );
  badgeEl.innerHTML = `
    <div class="sleeve">
      <span class="hole hole-l"></span><span class="slot"></span><span class="hole hole-r"></span>
      <div class="b-card">
        <p class="b-name"><span>${esc(cardName.first)}</span><span class="b-last">${esc(cardName.last)}</span></p>
        <div class="b-meta">
          <p class="b-label">${esc(b.currentlyLabel)}</p>
          <p class="b-text">${esc(b.currently)}</p>
          <p class="b-label">${esc(b.previouslyLabel)}</p>
          <p class="b-pills">${pills}</p>
        </div>
      </div>
      <span class="glare"></span>
    </div>`;

  window.fitBadgeName = function () {
    const n = $(".b-name", badgeEl);
    const bw = parseFloat(getComputedStyle(badgeEl).getPropertyValue("--bw")) || 250;
    let fs = bw * 0.25;
    n.style.fontSize = fs + "px";
    const widest = () => Math.max(...$$("span", n).map((s) => s.scrollWidth));
    while (widest() > n.clientWidth && fs > 10) {
      fs -= 0.5;
      n.style.fontSize = fs + "px";
    }
  };

  // ── Work ────────────────────────────────────────────────
  const href = (p) => `work.html?p=${encodeURIComponent(p.slug)}`;
  $("[data-work-rows]").innerHTML = S.projects
    .map(
      (p) => `
      <a class="project${p.previewAspect ? " is-tall" : ""}" href="${href(p)}"${p.previewAspect ? ` style="--pa: ${esc(p.previewAspect)}"` : ""}>
        <div class="label">
          <h2>${esc(p.title)}</h2>
          <p class="blurb">${esc(p.blurb)}</p>
          <p class="date">${esc(p.date)}</p>
        </div>
        <div class="previews" aria-hidden="true">
          ${p.previews.map((src, i) => `<img class="preview preview-${i}" src="${esc(src)}" alt="" loading="lazy" />`).join("")}
        </div>
      </a>`
    )
    .join("");

  $("[data-work-entries]").innerHTML = S.projects
    .map(
      (p) => `
      <article class="entry"${p.previewAspect ? ` style="--pa: ${esc(p.previewAspect)}"` : ""}>
        <header><h2><a href="${href(p)}">${esc(p.title)}</a></h2><p class="date">${esc(p.date)}</p></header>
        <div class="strip">
          ${p.previews.map((src) => `<a class="slide" href="${href(p)}" tabindex="-1"><img src="${esc(src)}" alt="" loading="lazy" /></a>`).join("")}
        </div>
        <div class="dots" aria-hidden="true">${p.previews.map((_, i) => `<span class="${i ? "" : "on"}"></span>`).join("")}</div>
        <p class="description">${esc(p.blurb)}</p>
        <a class="read" href="${href(p)}">Read case study ${arrow}</a>
      </article>`
    )
    .join("");

  $$(".entry").forEach((entry) => {
    const strip = $(".strip", entry);
    const dots = $$(".dots span", entry);
    strip.addEventListener(
      "scroll",
      () => {
        const i = Math.round(strip.scrollLeft / (strip.firstElementChild.offsetWidth + 12));
        dots.forEach((d, j) => d.classList.toggle("on", j === i));
      },
      { passive: true }
    );
  });

  // ── Explorations ────────────────────────────────────────
  const E = S.explorations;
  $("[data-explore-title]").textContent = E.title;
  const n = E.categories.length;
  $("[data-explore-lead]").innerHTML =
    `<span class="lead-text">${esc(E.lead)}</span> ` +
    E.categories
      .map(
        (c, i) =>
          `<button class="category" type="button" data-cat="${esc(c.id)}"><span class="pill pill-${esc(c.color)}">${esc(c.label)}</span></button>` +
          (i < n - 2 ? ", " : i === n - 2 ? ", and " : ".")
      )
      .join("");

  const catColor = Object.fromEntries(E.categories.map((c) => [c.id, c.color]));
  // Slot layout on a 1195 × 600 board: [left, top, rotation]
  const slots = {
    landscape: [[538, 213, -3], [946, -7, 4], [406, 10, -5], [11, 318, 3], [239, 260, -2], [690, 380, 4]],
    portrait: [[-60, 174, -6], [784, -1, 3], [956, 245, -4]],
  };
  const used = { landscape: 0, portrait: 0 };
  const board = $("[data-board]");
  board.innerHTML = E.items
    .slice(0, 9)
    .map((it, i) => {
      let o = it.orient === "portrait" ? "portrait" : "landscape";
      let slot = slots[o][used[o]++];
      if (!slot) {
        const other = o === "portrait" ? "landscape" : "portrait";
        slot = slots[other][used[other]++] || [i * 120, 40, 0];
      }
      const [x, y, r] = slot;
      return `
      <li class="card ${o}" data-cat="${esc(it.cat)}" data-index="${i}"
          style="--x:${((x / 1195) * 100).toFixed(2)}%;--y:${((y / 600) * 100).toFixed(2)}%;--r:${r}deg;--z:${i + 1}">
        <button class="media" type="button" aria-label="Open: ${esc(it.caption || "exploration")}">
          <img class="poster" src="${esc(it.poster)}" alt="" loading="lazy" />
          ${it.src ? `<video muted loop playsinline preload="none" poster="${esc(it.poster)}" data-src="${esc(it.src)}"></video>` : ""}
        </button>
        <span class="pin pin-${esc(catColor[it.cat] || "red")}" aria-hidden="true"></span>
      </li>`;
    })
    .join("");

  const cards = $$(".card", board);
  const videos = $$("video", board);

  if (!reduceMotion) {
    new IntersectionObserver(
      ([entry]) => {
        videos.forEach((v) => {
          if (entry.isIntersecting) {
            if (!v.src) v.src = v.dataset.src;
            v.play().then(() => v.closest(".card").classList.add("is-playing")).catch(() => {});
          } else v.pause();
        });
      },
      { rootMargin: "100px" }
    ).observe(board);
  }

  const lead = $("[data-explore-lead]");
  function applyFilter(cat) {
    lead.classList.toggle("is-filtering", !!cat);
    $$(".category", lead).forEach((btn) => btn.classList.toggle("is-active", btn.dataset.cat === cat));
    if (!cat) {
      board.classList.remove("is-filtering");
      cards.forEach((c) => {
        c.classList.remove("is-match", "is-out");
        c.style.removeProperty("--tx");
        c.style.removeProperty("--ty");
        c.style.removeProperty("--rr");
      });
      return;
    }
    board.classList.add("is-filtering");
    if (!desktopHover()) {
      cards.forEach((c) => c.classList.toggle("is-out", c.dataset.cat !== cat));
      board.scrollTo({ left: 0, behavior: reduceMotion ? "auto" : "smooth" });
      return;
    }
    const bw = board.clientWidth, bh = board.clientHeight;
    const match = cards.filter((c) => c.dataset.cat === cat);
    const gap = Math.max(18, bw * 0.02);
    const total = match.reduce((s, c) => s + c.offsetWidth, 0) + gap * (match.length - 1);
    let x = (bw - total) / 2;
    match.forEach((c, i) => {
      c.classList.add("is-match");
      c.classList.remove("is-out");
      c.style.setProperty("--tx", x - c.offsetLeft - (c.dx || 0) + "px");
      c.style.setProperty("--ty", bh * 0.5 - c.offsetHeight / 2 - c.offsetTop - (c.dy || 0) + "px");
      c.style.setProperty("--rr", (i % 2 ? 2 : -2) + "deg");
      x += c.offsetWidth + gap;
    });
    cards
      .filter((c) => c.dataset.cat !== cat)
      .forEach((c) => {
        const cx = c.offsetLeft + (c.dx || 0) + c.offsetWidth / 2 - bw / 2;
        const cy = c.offsetTop + (c.dy || 0) + c.offsetHeight / 2 - bh / 2;
        const len = Math.hypot(cx, cy) || 1;
        const push = bw * 0.42;
        c.classList.add("is-out");
        c.classList.remove("is-match");
        c.style.setProperty("--tx", (cx / len) * push + "px");
        c.style.setProperty("--ty", (cy / len) * push * 0.5 + "px");
        c.style.setProperty("--rr", (cx > 0 ? 14 : -14) + "deg");
      });
  }

  let activeCat = null;
  $$(".category", lead).forEach((btn) => {
    btn.addEventListener("mouseenter", () => desktopHover() && applyFilter(btn.dataset.cat));
    btn.addEventListener("mouseleave", () => desktopHover() && applyFilter(activeCat));
    btn.addEventListener("focus", () => applyFilter(btn.dataset.cat));
    btn.addEventListener("blur", () => applyFilter(activeCat));
    btn.addEventListener("click", () => {
      activeCat = activeCat === btn.dataset.cat ? null : btn.dataset.cat;
      applyFilter(activeCat);
    });
  });

  // Lightbox
  const lightbox = $(".lightbox");
  const lbVideo = $("video", lightbox);
  const lbImg = $("img", lightbox);
  cards.forEach((card) => {
    $(".media", card).addEventListener("click", () => {
      if (card.wasDragged) return; // a drag, not a click
      const it = E.items[+card.dataset.index];
      lightbox.classList.toggle("is-portrait", card.classList.contains("portrait"));
      lightbox.classList.toggle("is-image", !it.src);
      $("figcaption", lightbox).textContent = it.caption || "";
      if (it.src) {
        lbVideo.src = it.src;
        lbVideo.poster = it.poster;
      } else {
        lbVideo.removeAttribute("src");
        lbImg.src = it.poster;
        lbImg.alt = it.caption || "";
      }
      lightbox.showModal();
      if (it.src) lbVideo.play().catch(() => {});
    });
  });
  const closeLightbox = () => {
    lbVideo.pause();
    lightbox.close();
  };
  $(".lightbox-close", lightbox).addEventListener("click", closeLightbox);
  lightbox.addEventListener("click", (e) => e.target === lightbox && closeLightbox());
  lightbox.addEventListener("close", () => lbVideo.pause());

  // Drag cards anywhere inside the Explorations section (mouse / pen; touch keeps scrolling).
  // A short press still opens the lightbox; a real drag moves the card and lets it glide.
  let topZ = 60;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  cards.forEach((card) => {
    card.dx = 0;
    card.dy = 0;
    card.wasDragged = false;
    $$("img, video", card).forEach((m) => m.setAttribute("draggable", "false"));
    const apply = (tilt) => {
      card.style.setProperty("--dx", card.dx + "px");
      card.style.setProperty("--dy", card.dy + "px");
      card.style.setProperty("--dr", tilt + "deg");
    };
    let st = null;
    card.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || e.pointerType === "touch" || !desktopHover() || board.classList.contains("is-filtering")) return;
      cancelAnimationFrame(card.glide);
      card.classList.remove("is-gliding");
      const sec = board.closest(".explore").getBoundingClientRect(), r = card.getBoundingClientRect();
      st = {
        sx: e.clientX, sy: e.clientY, dx0: card.dx, dy0: card.dy, moved: false,
        lx: e.clientX, ly: e.clientY, lt: performance.now(), vx: 0, vy: 0,
        minX: card.dx + sec.left - r.left + 8, maxX: card.dx + sec.right - r.right - 8,
        minY: card.dy + sec.top - r.top + 8, maxY: card.dy + sec.bottom - r.bottom - 8,
      };
      try { card.setPointerCapture(e.pointerId); } catch (_) {}
    });
    card.addEventListener("pointermove", (e) => {
      if (!st) return;
      const mx = e.clientX - st.sx, my = e.clientY - st.sy;
      if (!st.moved) {
        if (Math.hypot(mx, my) < 5) return;
        st.moved = true;
        card.classList.add("is-dragging");
        card.style.zIndex = ++topZ;
        document.documentElement.classList.add("is-dragging-card");
      }
      const now = performance.now(), f = 16.7 / Math.max(1, now - st.lt);
      st.vx = st.vx * 0.7 + (e.clientX - st.lx) * f * 0.3;
      st.vy = st.vy * 0.7 + (e.clientY - st.ly) * f * 0.3;
      st.lx = e.clientX;
      st.ly = e.clientY;
      st.lt = now;
      card.dx = clamp(st.dx0 + mx, st.minX, st.maxX);
      card.dy = clamp(st.dy0 + my, st.minY, st.maxY);
      apply(clamp(st.vx * 0.8, -14, 14));
    });
    const end = () => {
      if (!st) return;
      const s = st;
      st = null;
      if (!s.moved) return;
      card.classList.remove("is-dragging");
      document.documentElement.classList.remove("is-dragging-card");
      card.wasDragged = true;
      setTimeout(() => { card.wasDragged = false; }, 0);
      // glide to a stop with the release speed
      let vx = s.vx, vy = s.vy;
      card.classList.add("is-gliding");
      const step = () => {
        vx *= 0.9;
        vy *= 0.9;
        const nx = clamp(card.dx + vx, s.minX, s.maxX), ny = clamp(card.dy + vy, s.minY, s.maxY);
        if (nx !== card.dx + vx) vx *= -0.4; // soft bounce off the section edge
        if (ny !== card.dy + vy) vy *= -0.4;
        card.dx = nx;
        card.dy = ny;
        apply(clamp(vx * 0.8, -14, 14));
        if (Math.hypot(vx, vy) > 0.25) card.glide = requestAnimationFrame(step);
        else {
          card.classList.remove("is-gliding");
          apply(0);
        }
      };
      card.glide = requestAnimationFrame(step);
    };
    card.addEventListener("pointerup", end);
    card.addEventListener("pointercancel", end);
    card.addEventListener("lostpointercapture", end);
  });

  // ── Footer ──────────────────────────────────────────────
  $("[data-footer-headline]").textContent = S.footer.headline;
  const socials = S.socials
    .map((s, i, a) =>
      (i === a.length - 1 && a.length > 1 ? ", or " : i ? ", " : " ") +
      `<a class="pill pill-${esc(s.color)}" href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a>`)
    .join("");
  $("[data-footer-text]").innerHTML =
    `${esc(S.footer.text)}${socials}. If you'd like to reach out, you can also send me an email at ` +
    `<a class="pill pill-orange" href="mailto:${esc(S.email)}">${esc(S.email)}</a>.` +
    `<br /><a class="more-about" href="about.html">More about me ${arrow}</a>` +
    (S.resume ? `<a class="more-about" href="${esc(S.resume.url)}" target="_blank" rel="noopener">${esc(S.resume.label)} <svg viewBox="0 0 16 16" width="0.75em" height="0.75em" aria-hidden="true"><path d="M5 11 11 5M6 5h5v5" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></a>` : "");

  // ── About drawer ────────────────────────────────────────
  const A = S.about;
  const about = $(".about");
  $("[data-about]").innerHTML = `
    <header class="about-head">
      <h2 id="about-title">About</h2>
      <button class="about-close" type="button" aria-label="Close">
        <svg viewBox="0 0 24 24" width="20" height="20"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round"/></svg>
      </button>
    </header>
    ${A.paragraphs.map((p) => `<p>${esc(p)}</p>`).join("")}
    ${A.photo ? `<img class="about-photo" src="${esc(A.photo)}" alt="${esc(A.photoAlt)}" />` : ""}
    <h3>Experience</h3>
    <ul class="experience">
      ${A.experience
        .map((x) => `<li><span class="yrs">${esc(x.years)}</span><span class="org">${esc(x.org)}</span><span class="role">${esc(x.role)}</span></li>`)
        .join("")}
    </ul>
    <div class="about-actions">
      <a class="read about-link" href="about.html">Read more about me ${arrow}</a>
      ${S.resume ? `<a class="about-link about-link-ghost" href="${esc(S.resume.url)}" target="_blank" rel="noopener">${esc(S.resume.label)} <svg viewBox="0 0 16 16" width="0.75em" height="0.75em" aria-hidden="true"><path d="M5 11 11 5M6 5h5v5" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></a>` : ""}
    </div>`;

  const openAbout = () => {
    about.showModal();
    $(".about-panel").focus({ preventScroll: true });
    document.body.classList.add("drawer-open");
  };
  const closeAbout = () => {
    document.body.classList.remove("drawer-open");
    about.classList.add("is-closing");
    setTimeout(() => {
      about.classList.remove("is-closing");
      about.close();
    }, reduceMotion ? 0 : 380);
  };
  $$(".more").forEach((btn) => btn.addEventListener("click", openAbout));
  $(".about-close").addEventListener("click", closeAbout);
  about.addEventListener("cancel", (e) => {
    e.preventDefault();
    closeAbout();
  });
  about.addEventListener("click", (e) => e.target === about && closeAbout());

  // ── Sizing ──────────────────────────────────────────────
  const fitAll = () => {
    fitGiant();
    if (!board.classList.contains("is-filtering")) return;
    applyFilter(activeCat);
  };
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(fitAll);
  addEventListener("resize", fitAll);
})();
