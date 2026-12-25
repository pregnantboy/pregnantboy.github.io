// The creepy touches: every timing and switch in one place.
//
// Three rare things, never at the same time, never in the first minute, never while you're busy:
//   visitor  a second, grey pointer comes in, tidies one desktop icon into the next cell and leaves
//   chair    the dark glass faintly reflects a room with one more chair in it than this one has
//   typing   a Terminal left alone slowly types "are you still there", waits, and deletes it
//
// To try one at once, add ?creepy=visitor, ?creepy=chair, ?creepy=typing or ?creepy=all to the address
// (then keep still for a couple of seconds). ?creepy=off turns them all off.

export const CREEPY = {
  on: true,
  quiet: 60, // seconds of a normal computer after the page loads
  gap: [240, 540], // seconds between two touches, picked at random in this range
  idle: 20, // the visitor has to have been still this long before anything starts
  visitor: { on: true, enter: 1.8, hold: 0.6, drag: 1.3, leave: 1.6 },
  chair: { on: true, idle: 45, fadeIn: 5, fadeOut: 0.3, longest: 90 },
  typing: { on: true, idle: 30, text: 'are you still there', perChar: 0.22, hold: 2.6, perDelete: 0.07 },
};

const KINDS = ['visitor', 'chair', 'typing'];

/** CREEPY with any ?creepy= test switch from the address applied. */
export function creepyConfig(search = '') {
  const c = JSON.parse(JSON.stringify(CREEPY));
  let want = null;
  try { want = new URLSearchParams(search).get('creepy'); } catch (e) { want = null; }
  if (!want) return c;
  want = want.toLowerCase();
  if (want === 'off' || want === '0' || want === 'none') { c.on = false; return c; }
  const pick = want === 'all' ? KINDS : KINDS.filter((k) => k === want);
  if (!pick.length) return c;
  for (const k of KINDS) c[k].on = pick.includes(k);
  c.test = true;
  c.quiet = 2;
  c.gap = [6, 6];
  c.idle = 2;
  c.chair.idle = 2;
  c.typing.idle = 2;
  return c;
}
