/* The labelled dandelion view -- the only state.
 *
 * No bloom: every petal sits at its authored place from the first frame and
 * stays there; the CSS idle animations (sway / lift / drift / breathe) keep the
 * scene alive. This file only builds the labels, pins each sub-slot to its
 * authored transform once, and reveals the labels.
 *
 * ATTACHMENT: every label is an SVG <text> that is a TRUE CHILD of the thing it
 * belongs to -- a sub label lives inside the PUFF itself (<g class="sub">, the
 * element the drift and breathe run on), a head label at the centre of the .subs
 * layer. So a label inherits its circle's transforms natively: it is carried by
 * the image rather than aimed at it, with zero lag and no per-frame re-pinning.
 */
(() => {
  "use strict";

  const NS = "http://www.w3.org/2000/svg";

  // The wording, split across lines to sit cleanly inside a round circle.
  const LINES = {
    green: {
      head: ["ECO", "ENERGY"],
      subs: {
        g1: ["Bold bets", "on Ecology"],
        g2: ["Deeper", "analytics"],
        g3: ["Accolades"],
        g4: ["Solutions"],
      },
    },
    purple: {
      head: ["ECO EYE"],
      subs: {
        p1: ["Help", "Customers", "Become", "Green"],
        p2: ["Widen", "Circle of", "Influence"],
        p3: ["Transparent", "Reporting &", "Risk Planning"],
        p4: ["Make Wipro A", "Ecologically", "Surplus", "Organisation"],
        p5: ["Wipro", "Launches Eco", "Chapters"],
      },
    },
  };

  // Font sizes. Head: in the .subs 0..100 viewBox units. Subs: in each sub-slot's
  // own local units (the motif radius = 1), so they scale with the petal.
  const FS = { head: 10.5, subGreen: 0.235, subPurple: 0.235 };
  const LH = 1.14; // line-height factor
  // A sub label must sit wholly inside its puff, never running out to the dots:
  // the text block's half-diagonal (its corner) may reach at most this far, in
  // motif radii. The puff's innermost dot ring is at 0.64, the outermost at 0.89,
  // so 0.66 keeps even the longest label inside the core with the dots clear.
  const FIT = 0.66;

  const HEAD = { x: 50, y: 50 }; // head centre in the subs' 0..100 viewBox

  let petals = []; // { target, L, T, S, sub }
  let texts = [];  // every created <text>, for the reveal

  const subParams = (slot, id) => {
    const cs = getComputedStyle(slot.closest(".subs"));
    return {
      L: parseFloat(cs.getPropertyValue(`--${id}-left`)),
      T: parseFloat(cs.getPropertyValue(`--${id}-top`)),
      S: parseFloat(cs.getPropertyValue(`--${id}-size`)),
    };
  };

  // Build one centred, multi-line SVG label as a child of `parent`, at (cx,cy) in
  // the parent's own coordinate system. text-anchor:middle + a per-line y keeps
  // every line horizontally centred and the whole block vertically centred.
  function makeText(parent, lines, fs, kind, cx, cy) {
    const text = document.createElementNS(NS, "text");
    text.setAttribute("class", "dlabel-svg dlabel-svg--" + kind);
    text.setAttribute("text-anchor", "middle");
    text.setAttribute("dominant-baseline", "middle");
    text.setAttribute("alignment-baseline", "middle");
    text.setAttribute("font-size", fs);
    const lh = fs * LH;
    const n = lines.length;
    lines.forEach((ln, k) => {
      const ts = document.createElementNS(NS, "tspan");
      ts.setAttribute("x", cx);
      ts.setAttribute("y", cy + (k - (n - 1) / 2) * lh);
      ts.setAttribute("dominant-baseline", "central");
      ts.textContent = ln;
      text.appendChild(ts);
    });
    parent.appendChild(text);
    // Shrink anything that would spill past FIT, and re-space the lines at the
    // new size, so a four-line label is centred in the circle instead of
    // reaching its rim. Measured after append -- getBBox needs it rendered.
    // Two passes: glyph advances do not scale perfectly linearly with font-size,
    // so one pass lands a few percent out and the second closes it.
    for (let pass = 0; kind === "sub" && pass < 2; pass++) {
      const b = text.getBBox();
      const k = FIT / (Math.hypot(b.width, b.height) / 2);
      if (k > 0.995) break;
      const nfs = parseFloat(text.getAttribute("font-size")) * k, nlh = nfs * LH;
      text.setAttribute("font-size", nfs);
      [...text.children].forEach((ts, j) =>
        ts.setAttribute("y", cy + (j - (n - 1) / 2) * nlh));
    }
    texts.push(text);
    return text;
  }

  function buildLabels() {
    for (const color of ["green", "purple"]) {
      // head label -> child of the .subs layer, at its centre (rides the head's
      // own bloom / lift / sway, which .subs shares)
      const subsSvg = document.querySelector(`.branch--${color} .subs`);
      if (subsSvg) makeText(subsSvg, LINES[color].head, FS.head, "main", HEAD.x, HEAD.y);

      // sub labels -> child of each sub-slot <g>, centred on its motif (0,0)
      const fs = color === "green" ? FS.subGreen : FS.subPurple;
      for (const id in LINES[color].subs) {
        const slot = document.querySelector(`.sub-slot--${id}`);
        if (slot) {
          const p = subParams(slot, id);
          // Inside the PUFF, not merely inside the slot. The <g class="sub"> is
          // what carries the puff's drift/breathe; a label parked on the slot
          // beside it sits still while the image wanders out from under it.
          // Parented to the puff, the text is part of the image -- it rides
          // every wobble natively, with nothing to re-align per frame.
          makeText(slot.querySelector(".sub") || slot,
                   LINES[color].subs[id], fs, "sub", 0, 0);
          petals.push({ target: slot, L: p.L, T: p.T, S: p.S, sub: slot.querySelector(".sub") });
        }
      }
    }
    place();
  }

  // Pin every petal to its authored place once, then show the labels.
  function place() {
    for (const p of petals) {
      p.target.style.transform = `translate(${p.L}px, ${p.T}px) scale(${p.S})`;
      p.target.style.opacity = "1";
      // --petal-open is inherited, which is how the rings inside the motif read
      // it through <use>. 1 = fully open.
      if (p.sub) p.sub.style.setProperty("--petal-open", 1);
    }
    texts.forEach((el) => el.classList.add("dlabel-shown"));
    // Mark the app so the puff rings spin slowly (CSS).
    document.querySelector(".app")?.classList.add("subs-live");
  }

  function init() { buildLabels(); }

  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", init);
  else init();
})();
