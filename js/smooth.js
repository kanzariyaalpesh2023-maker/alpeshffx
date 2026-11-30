/*
  Smooth wheel scrolling (same idea as Lenis' smoothWheel): wheel deltas move a
  target, and the page eases toward it every frame. Touch devices, keyboard,
  scrollbar dragging and reduced-motion users keep native scrolling.
*/
(function () {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;

  const LERP = 0.1; // share of the remaining distance covered per 60 fps frame
  const root = document.documentElement;
  let target = scrollY, current = scrollY, animating = false, last = 0;

  const maxScroll = () => root.scrollHeight - innerHeight;

  function skip(e) {
    if (e.ctrlKey || e.metaKey) return true; // pinch / zoom
    if (document.querySelector("dialog[open]")) return true;
    if (root.classList.contains("is-dragging-badge")) return true;
    for (let el = e.target; el && el.nodeType === 1 && el !== document.body; el = el.parentElement) {
      const oy = getComputedStyle(el).overflowY;
      if ((oy === "auto" || oy === "scroll") && el.scrollHeight > el.clientHeight) return true;
    }
    return false;
  }

  function run() {
    if (animating) return;
    animating = true;
    last = performance.now();
    requestAnimationFrame(tick);
  }

  function tick(t) {
    const frames = Math.min(4, (t - last) / 16.667);
    last = t;
    current += (target - current) * (1 - Math.pow(1 - LERP, frames));
    if (Math.abs(target - current) < 0.4) {
      current = target;
      animating = false;
    }
    scrollTo(0, current);
    if (animating) requestAnimationFrame(tick);
  }

  addEventListener(
    "wheel",
    (e) => {
      if (skip(e) || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault();
      let d = e.deltaY;
      if (e.deltaMode === 1) d *= 16;
      else if (e.deltaMode === 2) d *= innerHeight;
      if (!animating) target = current = scrollY;
      target = Math.max(0, Math.min(maxScroll(), target + d));
      run();
    },
    { passive: false }
  );

  // Keyboard, scrollbar or programmatic scrolls: stay in sync.
  addEventListener("scroll", () => {
    if (!animating) target = current = scrollY;
  }, { passive: true });

  // In-page anchor links glide too.
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || a.getAttribute("href").length < 2) return;
    const el = document.querySelector(a.getAttribute("href"));
    if (!el) return;
    e.preventDefault();
    current = scrollY;
    target = Math.max(0, Math.min(maxScroll(), el.getBoundingClientRect().top + scrollY));
    run();
  });
})();
