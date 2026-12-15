// Runs before first paint (plain script in <head>, allowed by script-src 'self') so <html lang>
// matches the visitor's language before anything renders. Keep in step with src/i18n/detect.ts.
// The choice is a device preference in localStorage and is never sent to the server.
(() => {
  let saved = null;
  try {
    saved = localStorage.getItem("ql.locale") || localStorage.getItem("ql.lang");
  } catch {}
  let locale = "en";
  if (saved === "en" || saved === "ms") {
    locale = saved;
  } else {
    const list = navigator.languages?.length ? navigator.languages : [navigator.language];
    for (const tag of list) {
      const primary = String(tag || "")
        .trim()
        .toLowerCase()
        .split(/[-_]/)[0];
      if (primary === "ms" || primary === "id") {
        locale = "ms";
        break;
      }
      if (primary === "en") break;
    }
  }
  document.documentElement.lang = locale;
})();
