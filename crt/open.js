// Opens a link in one new tab and leaves this page where it is.
// window.open with "noopener" always returns null, so it can't tell a blocked pop-up from a working one.
// Opening without it and cutting the opener straight away gives the same safety and a real answer.

/** Returns true if a new tab opened, false if the browser blocked it. Never navigates this page. */
export function openInNewTab(url, win = window) {
  let w = null;
  try { w = win.open(url, "_blank"); } catch (e) { w = null; }
  if (!w) return false;
  try { w.opener = null; } catch (e) { /* cross-origin already: nothing to cut */ }
  return true;
}
