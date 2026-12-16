/* Header. First the Contact list: opens on hover with a mouse, on click, tap or Enter otherwise.
   Then, on a phone, the three lines that open the whole menu from the side. */
(() => {
  const menu = document.querySelector(".menu");
  const button = menu.querySelector("button");
  const open = (yes) => button.setAttribute("aria-expanded", yes);
  const isOpen = () => button.getAttribute("aria-expanded") === "true";

  menu.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && open(true));
  menu.addEventListener("pointerleave", (e) => e.pointerType === "mouse" && open(false));
  // With a mouse it is already open by the time of the click, so keep it open
  button.addEventListener("click", (e) => open(e.pointerType === "mouse" || !isOpen()));
  document.addEventListener("pointerdown", (e) => !menu.contains(e.target) && open(false));
  menu.addEventListener("focusout", (e) => e.relatedTarget && !menu.contains(e.relatedTarget) && open(false));
  menu.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !isOpen()) return;
    open(false);
    button.focus();
  });
})();

(() => {
  const header = document.querySelector(".top");
  const burger = header.querySelector(".burger");
  const isOpen = () => burger.getAttribute("aria-expanded") === "true";
  function open(yes) {
    burger.setAttribute("aria-expanded", yes);
    burger.setAttribute("aria-label", yes ? "Close menu" : "Menu");
  }

  burger.addEventListener("click", () => open(!isOpen()));
  // A chosen link, or a tap on the dimmed page, closes it
  header.addEventListener("click", (e) => isOpen() && (e.target === header || e.target.closest("nav a")) && open(false));
  header.addEventListener("focusout", (e) => e.relatedTarget && !header.contains(e.relatedTarget) && open(false));
  addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !isOpen()) return;
    open(false);
    burger.focus();
  });
  // Wider than a phone, the links are in the header again
  matchMedia("(max-width: 759px)").addEventListener("change", () => open(false));
  addEventListener("pageshow", (e) => e.persisted && open(false));
})();
