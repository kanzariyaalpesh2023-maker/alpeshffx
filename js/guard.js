/*
  No right-click menu and no shortcuts to the browser's code tools (Inspect, View source).
  It only makes a casual look harder: a browser's own menu can still open them, and
  nothing secret may ever be in these files. A long press on a phone works as usual.
*/
(() => {
  const CODE = ["KeyI", "KeyJ", "KeyC", "KeyK"]; // with Ctrl+Shift, or Cmd+Option on a Mac
  addEventListener("contextmenu", (e) => e.pointerType !== "touch" && e.preventDefault());
  addEventListener("keydown", (e) => {
    const main = e.ctrlKey || e.metaKey;
    if (e.code === "F12" || (main && (e.shiftKey || e.altKey) && CODE.includes(e.code)) || (main && e.code === "KeyU")) e.preventDefault();
  }, true);
})();
