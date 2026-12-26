// Phones: keep the 3D room at 1x so a double tap or a pinch can't zoom it and strand you there.
// iOS Safari ignores user-scalable=no, so its pinch gestures and the second tap of a double tap
// are cancelled too. The plain version keeps normal zoom.
export function lockZoom(body = document.body, doc = document) {
  const meta = doc.querySelector('meta[name="viewport"]');
  const base = meta ? meta.getAttribute("content") : "";
  const room = () => !body.classList.contains("plain-mode");
  let locked = null;
  const apply = () => {
    if (!meta || locked === room()) return;
    locked = room();
    meta.setAttribute("content", locked ? base + ", maximum-scale=1, user-scalable=no" : base);
  };
  new MutationObserver(apply).observe(body, { attributes: true, attributeFilter: ["class"] });
  apply();
  const stop = (e) => { if (room() && e.cancelable) e.preventDefault(); };
  for (const t of ["gesturestart", "gesturechange", "gestureend"]) doc.addEventListener(t, stop, { passive: false });
  doc.addEventListener("touchmove", (e) => { if (e.touches.length > 1) stop(e); }, { passive: false });
  // a quick second tap anywhere but a real control: cancel it so Safari doesn't treat it as zoom.
  // The room and the computer read pointer events, which still arrive.
  let last = -1e9;
  doc.addEventListener("touchend", (e) => {
    const now = e.timeStamp;
    const quick = now - last < 350;
    last = now;
    if (!quick || e.touches.length || e.changedTouches.length !== 1) return;
    const t = e.target;
    if (t && t.closest && t.closest("a, button, input, label, select, textarea")) return;
    stop(e);
  }, { passive: false });
  // if a page in pboy Navigator still zoomed the room, rewriting the viewport tag snaps it back to 1x
  const vv = typeof window !== "undefined" && window.visualViewport;
  if (vv && meta) vv.addEventListener("resize", () => {
    if (!room() || vv.scale <= 1.01) return;
    meta.setAttribute("content", base);
    requestAnimationFrame(() => { locked = null; apply(); });
  });
  return { apply, room };
}
