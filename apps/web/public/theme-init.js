// Runs before first paint (plain script in <head>, allowed by script-src 'self') so the page
// never flashes the wrong theme. The choice is a device preference kept in localStorage.
(() => {
  let pref = "system";
  try {
    const saved = localStorage.getItem("ql.theme");
    if (saved === "light" || saved === "dark") pref = saved;
  } catch {}
  const dark = pref === "dark" || (pref === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  const root = document.documentElement;
  root.dataset.theme = dark ? "dark" : "light";
  root.dataset.themePref = pref;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", dark ? "#13212f" : "#ffffff");
})();
