/* Real randomness in the two plants' motion.
 *
 * CSS alone can only ever loop: however unrelated the periods are, each plant
 * repeats the same swing forever, and two loops side by side read as machinery.
 * So the KEYFRAMES here are written with var() at their turning points, and this
 * file hands them fresh numbers at the end of every cycle -- a different reach,
 * a different pause, a different lean, each time round. No two swings match, and
 * the pair never falls into step.
 *
 * The randomising happens on `animationiteration`, i.e. exactly at the wrap,
 * where the animation is sitting on its 0%/100% value. Those two stops are
 * deliberately NOT variables, so the value under the plant does not move at the
 * instant the numbers change -- the new cycle simply heads somewhere else.
 *
 * The sway, the breath and the rise are all randomised -- angle, depth, reach AND
 * direction, so a plant may set off left where it last went right, or ride up
 * where it last dipped. The rise and the lift multiply the SAME knob (--ra) and
 * keep their shared period, which is what keeps each head welded to the top of
 * its stem however the reach comes out.
 */
(() => {
  "use strict";
  const R = (a, b) => a + Math.random() * (b - a);

  // Three sway angles for one cycle: sizes drawn at random, signs drawn at
  // random, but forced to carry at least one of each -- so a cycle always crosses
  // the upright rather than leaning out and back on the same side. Which way it
  // sets off is therefore a coin toss too: one plant can be swinging left through
  // the same seconds the other swings right.
  const swing = (lo, hi) => {
    const a = [0, 1, 2].map(() => R(lo, hi));
    const sign = [Math.random() < 0.5 ? 1 : -1, 1, -1];
    for (let i = sign.length - 1; i > 0; i--) {         // shuffle, keeping the pair
      const j = (Math.random() * (i + 1)) | 0;
      [sign[i], sign[j]] = [sign[j], sign[i]];
    }
    return { "--sw1": (a[0] * sign[0]).toFixed(2) + "deg",
             "--sw2": (a[1] * sign[1]).toFixed(2) + "deg",
             "--sw3": (a[2] * sign[2]).toFixed(2) + "deg" };
  };

  // The rise/lift reach, as a signed multiplier (see rise-green in styles.css).
  // Negative means the plant goes UP first where it went down last time, so the
  // two plants are as likely to be travelling apart as together. Never near zero
  // -- that would just switch the vertical travel off for a cycle.
  const reach = () => ({ "--ra": (R(0.5, 1.3) * (Math.random() < 0.5 ? 1 : -1)).toFixed(3) });

  // name -> the knobs that name's keyframes read.
  const KNOBS = {
    "sway-green": () => swing(0.9, 2.9),
    "sway-purple": () => swing(0.8, 2.6),
    "breathe-green": () => ({ "--br": R(1.004, 1.016).toFixed(4) }),
    "breathe-purple": () => ({ "--br": R(1.004, 1.017).toFixed(4) }),
    "rise-green": reach,
    "rise-purple": reach,
  };

  const roll = (el, name) => {
    const knobs = KNOBS[name];
    if (!knobs) return;
    const vals = knobs();
    for (const k in vals) el.style.setProperty(k, vals[k]);
  };

  document.querySelectorAll(".branch").forEach((branch) => {
    const color = branch.classList.contains("branch--purple") ? "purple" : "green";
    // Roll once up front too, so the very first swing is already its own.
    roll(branch, "sway-" + color);
    roll(branch, "breathe-" + color);
    roll(branch, "rise-" + color);
    // The sway and the breath run on .branch itself; the rise runs on the stem
    // below it. Both reach this listener -- one directly, one by bubbling -- and
    // the knobs they set live on .branch either way, since that is where the
    // whole plant inherits them from.
    branch.addEventListener("animationiteration", (e) => roll(branch, e.animationName));
  });
})();
