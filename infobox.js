/* Info-box popover.
 *
 * Click any sub-branch and its card pops up, with the PNG's circular part
 * aligned over that sub-branch's own circle, so it reads as fitted and attached
 * to it. Clicking another sub-branch moves the card there; clicking anywhere
 * else closes it.
 *
 * The wording comes from the sub-branch's OWN label (the <text> labels.js built
 * inside the slot), so the card can never disagree with the circle it points at
 * and there is no second copy of the copy to keep in sync. That original label
 * is hidden while the card shows it, and its wording turns green -- both only
 * from the moment the card exists.
 *
 * The rounded-rectangle body extends outward into free space; near an edge the
 * card is mirrored so it opens the other way (and flipped vertically if it
 * would leave the top), scored so it covers the sibling sub-branches as little
 * as possible.
 *
 * The PNG is used directly -- no shape is recreated in HTML/CSS. It scales with
 * the 9:20 layout because its size is derived from the circle's live on-screen
 * size; the asset's own transparency / border / gradient / proportions are
 * untouched (width drives the size, height stays auto -> no stretch or crop).
 * The card never catches input; no click ring / outline / ripple is drawn.
 */
(() => {
  "use strict";

  const PNGS = {
    // The -wide assets: the same artwork with its BODY 22% larger in each
    // direction and its circle untouched. The card is scaled from the circle, so
    // enlarging the original would have grown the circle with it -- these were
    // built by inserting resampled columns/rows into the middle of the body only
    // (a stretched gradient stays a smooth gradient; the caps and the circle lobe
    // are copied through untouched). Originals kept alongside them.
    green: "InfoBox-wide.png",
    purple: "PurpleInfobox-wide.png",
  };
  // circle centre + diameter as fractions of the PNG (measured from the asset)
  const CX = 0.1139, CY = 0.8622, CD = 0.2245;
  const RATIO = 457 / 553;        // PNG height / width
  // The rounded-rect BODY's extent within the PNG, measured off the asset. The
  // circle lobe hangs outside this, at the bottom-left. Used to place the close
  // button on the body rather than on the lobe or on transparent space.
  // Where the close button sits, per open direction, as fractions of the CARD.
  //
  // NOT derived from a body rectangle, because the artwork is not a rectangle:
  // the body's left edge sits at 0.21 across the top while the circle lobe pushes
  // further out below it, so any single box either clips the rounded corner or
  // strays onto the lobe. Assuming one is what put the X halfway down the card
  // whenever the box opened downward.
  //
  // Each entry is found by searching that asset's alpha channel for the solid
  // point nearest the card's visual top-right, with the lobe excluded, then
  // verified on BOTH PNGs with 35% clearance around the button's footprint --
  // not merely inside the artwork. A tighter fit passed an offline check by a
  // fifth of a pixel and still landed on the body's antialiased bottom edge
  // once rendered. One table serves both assets.
  const CLOSE_AT = {
    "00": [0.937, 0.074],   // opens up-right        -> the body's own top-right
    "01": [0.937, 0.291],   // flipped vertically    -> the body sits lower
    "10": [0.767, 0.076],   // mirrored horizontally -> its right edge moves in
    "11": [0.767, 0.306],   // both
  };
  const CLOSE_SIZE = 0.078;       // button diameter, as a share of the card width

  // "Read more", in the BODY's bottom-right corner -- the same four-way problem as
  // the X, solved the same way: the spot is searched per open direction so the
  // pill always lands on the body and never on the lobe or on transparent space.
  // Verified on BOTH assets with the full pill footprint plus 30% clearance.
  const MORE_AT = {
    "00": [0.803, 0.696],   // opens up-right
    "01": [0.819, 0.887],   // flipped vertically -- the body sits lower
    "10": [0.650, 0.709],   // mirrored horizontally
    "11": [0.649, 0.871],   // both
  };
  const MORE_W = 0.26, MORE_H = 0.088;   // pill footprint, as shares of the card width

  // How much of the sub-branch the card's circle covers, as a fraction of the
  // PUFF'S OWN RADIUS. The motif is authored with its glow circle at r=1, so
  // this reads directly against the puff's geometry:
  //
  //     0.629 / 0.757 / 0.886   the three rings of dots
  //     0.911                   the outer edge of the outermost dots
  //     1.0                     the glow's own edge, by then faded to almost nothing
  //
  // The circle has to COVER the whole sub-branch, so it is sized past the last
  // ring of dots with a little air: nothing of the puff is left sticking out
  // around it, and no ring is sliced through the middle by its edge.
  //
  // This is the ONE number that sets the card's scale -- the PNG's circle is a
  // fixed 22.45% of its width, so the whole card is derived from it. Raising it
  // grows the card body too; that ratio is baked into the asset, which is why a
  // bigger body with the same circle meant rebuilding the asset rather than
  // changing anything here.
  const SUB_FIT = 1;

  // The outermost ring of dots sits at 0.886 of the motif's local radius and each
  // dot has r=0.017, so the puff's visible edge is 0.903. (The glow circle reaches
  // 1.0, but by then it has faded to nothing -- sizing to that made the card's
  // circle noticeably larger than the puff it is meant to match.)
  const PUFF_EDGE = 0.903;

  // The puff's on-screen diameter, from the AUTHORED geometry rather than a
  // measured box.
  //
  // getBoundingClientRect() on the <use> cannot be used here: .sub carries the
  // idle sub-drift / sub-breathe animations, which scale it between 0.972 and
  // 1.042 and rotate it up to 2.2deg. A rotation inflates an axis-aligned rect
  // further still, so the measured width swings several percent and the card
  // came out a different size depending on the instant it was clicked.
  //
  // The authored numbers have no such wobble: the slot is scaled by --<id>-size
  // inside the .subs 0..100 viewBox, so the resting diameter is exact and the
  // card is identical on every click.
  const puffDiameter = (slot) => {
    const layer = slot.closest(".subs");
    const id = [...slot.classList].find((c) => c.startsWith("sub-slot--"));
    if (!layer || !id) return slot.getBoundingClientRect().width; // shouldn't happen
    const size = parseFloat(
      getComputedStyle(layer).getPropertyValue(`--${id.slice(10)}-size`)
    );
    // 100 viewBox units span the layer's rendered width.
    return 2 * PUFF_EDGE * size * (layer.getBoundingClientRect().width / 100);
  };
  // The pop is a simple fade + soft scale-up, driven in CSS (@keyframes
  // infobox-pop). The wording is the one thing still timed here, so it can arrive
  // a beat after the card settles.
  const TEXT_DELAY_MS = 60;       // the wording comes in with the circle, not after it
  const TEXT_MS = 500;
  // Gentle ease-out for the wording's small lift into place (no overshoot).
  const EASE_SOFT = "cubic-bezier(0.33, 1, 0.68, 1)";
  const MARGIN = 8;               // keep this far inside the screen edges
  // The card's exit. Long and eased-out, so it drifts away rather than blinking
  // off; it also eases down a touch toward its own circle, which is where it grew
  // from, so leaving reads as the reverse of arriving.
  const CLOSE_MS = 520;
  // How long the pressed plant takes to glide back to its authored rest pose
  // before the card appears.
  const SETTLE_MS = 700;
  // The dim's fade. A filter, not opacity: opacity is a posed property that the
  // settle copies inline, and the two would overwrite each other. Matches the
  // filter transitions in styles.css.
  const DIM_MS = 600;
  const CLOSE_EASE = "cubic-bezier(0.33, 0, 0.2, 1)";

  let current = null;
  let track = null; // { target, W, H, vcx, vcy } -- keeps the card glued to the circle
  let raf = 0;
  let settleTimer = 0;
  let wakeTimer = 0;
  let hiddenLabel = null; // the original sub-branch label, hidden while the box shows it

  const appEl = () => document.querySelector(".app");

  // Re-pin the card's circle onto the puff every frame, so it stays attached as
  // the flower sways and drifts. Only position is tracked; the size is fixed at
  // spawn, which is correct here -- the puff's rendered size does not change once
  // it has settled. Scale/opacity belong to the pop.
  //
  // Position is written to `translate`, NEVER to left/top. left/top are layout
  // properties: setting them every frame forces the whole page through layout,
  // which is what caps a follower like this somewhere around 60fps and makes it
  // stutter whenever anything else is animating. `translate` is a transform, so
  // the frame costs a compositor update and nothing else -- and it composes with
  // the `transform: scale()` the pop rides on instead of fighting it (individual
  // transform properties apply in order translate -> rotate -> scale -> transform,
  // all about the same transform-origin).
  //
  // One read then one write, once per frame: never interleaved, so the layout
  // flush the rect read needs can't turn into read/write thrashing.
  function follow() {
    if (!current || !track) { raf = 0; return; }
    const a = appEl();
    if (a) {
      const appRect = a.getBoundingClientRect();
      // The motif, not the slot: the slot's box also contains the label <text>,
      // which would drag both the centre and the width off the puff itself.
      const r = track.motif.getBoundingClientRect();
      const cx = r.left + r.width / 2 - appRect.left;
      const cy = r.top + r.height / 2 - appRect.top;
      const x = cx - track.vcx * track.W;
      const y = cy - track.vcy * track.H;
      // Skip the write when nothing moved a visible amount -- during the pop the
      // flower is nearly still, and a no-op write still dirties the frame.
      if (Math.abs(x - track.x) > 0.05 || Math.abs(y - track.y) > 0.05) {
        track.x = x;
        track.y = y;
        current.style.translate = x + "px " + y + "px";
      }
    }
    raf = requestAnimationFrame(follow);
  }

  function stopFollow() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    track = null;
  }

  // Remove the card immediately (no fade), so nothing lingers into a fade-out.
  function clearNow() {
    stopFollow();
    if (current) { current.remove(); current = null; }
    if (hiddenLabel) {
      hiddenLabel.style.visibility = "";
      hiddenLabel.classList.remove("dlabel-selected"); // back to plain white
      hiddenLabel = null;
    }
  }

  // Ease the card away, then drop it. clearNow() is still what a card SWAP uses --
  // switching puffs should be an instant hand-over, and fading the old one out
  // over the new one would show the outgoing card's own label underneath it for
  // half a second. This is only for an actual close.
  //
  // The pop may still be running when the close begins (it is a long 3.2s ease),
  // and an animation outranks a transition on the same property -- so the live
  // pose is frozen inline and the animation dropped, exactly as the plant's
  // settle does. That makes the fade start from wherever the card actually is
  // instead of snapping to full opacity first.
  function closeCard() {
    const el = current;
    if (!el) return;
    stopFollow();
    current = null;          // it is on its way out; a new card may spawn over it
    if (hiddenLabel) {
      hiddenLabel.style.visibility = "";
      hiddenLabel.classList.remove("dlabel-selected");
      hiddenLabel = null;
    }
    // Snapshot BOTH values into plain strings before touching anything.
    // getComputedStyle returns a LIVE declaration: read it after the animation is
    // dropped and it has already fallen back to the base value, so the fade would
    // start from a fully opaque card and visibly jump before easing away.
    const cs = getComputedStyle(el);
    const startOpacity = cs.opacity;
    const pose = cs.transform;
    el.classList.add("is-closing");
    el.style.animation = "none";
    el.style.opacity = startOpacity;
    el.style.transform = pose;
    void el.offsetWidth;     // commit the frozen pose as the base style
    el.style.transition =
      `opacity ${CLOSE_MS}ms ${CLOSE_EASE}, transform ${CLOSE_MS}ms ${CLOSE_EASE}`;
    el.style.opacity = "0";
    // transform-origin is still the card's circle, so it settles back toward the
    // puff it came from rather than shrinking about its own middle.
    el.style.transform = pose === "none" ? "scale(0.94)" : pose + " scale(0.94)";
    const done = () => el.remove();
    el.addEventListener("transitionend", done, { once: true });
    window.setTimeout(done, CLOSE_MS + 120);   // in case the transition never fires
  }

  // Spawn the card with its circle aligned over `target`'s circle (diameter =
  // target box * fit), fading + expanding out of that circle. `lines`/`color`
  // render the selected wording as a green overlay ABOVE the PNG.
  function spawn(target, fit, lines, color, origLabel) {
    const a = appEl();
    if (!a) return;
    const appRect = a.getBoundingClientRect();
    const r = target.getBoundingClientRect();
    const cx = r.left + r.width / 2 - appRect.left; // circle centre, px within .app
    const cy = r.top + r.height / 2 - appRect.top;

    // Measure the MOTIF, not the slot. The slot's box grows to fit everything in
    // it, and one of those things is the label <text> -- a sibling of the motif,
    // not part of the puff. A long label (purple's run to four lines) would push
    // that box out and silently inflate the circle with it. The <use> is exactly
    // the puff and nothing else, so it is the honest ruler.
    const motif = target.querySelector("use");
    const D = puffDiameter(target) * fit; // PNG-circle diameter == the puff's
    const W = D / CD;              // -> full PNG width
    const H = W * RATIO;

    // Open into free space: the card is large next to a sub-branch, so a fixed
    // direction would cover something. Collect every CIRCLE on screen, then score
    // all four open directions (mirror x / flip y) and keep the one that covers
    // them the least while still staying on screen. The anchored circle never
    // moves -- only the body swings to the empty side.
    //
    // Both MAIN HEADS count, not just the puffs: the head is the biggest circle in
    // the scene, and scoring only against sibling sub-branches let the card open
    // straight over it (the far-left puff on the green plant did exactly that).
    // Both plants' puffs count too, so a card near the middle cannot swing onto
    // the other dandelion.
    const box = (el, inset = 1, isHead = false) => {
      const rr = el.getBoundingClientRect();
      const dx = (rr.width * (1 - inset)) / 2, dy = (rr.height * (1 - inset)) / 2;
      const w = rr.width * inset, h = rr.height * inset;
      return {
        l: rr.left + dx - appRect.left, t: rr.top + dy - appRect.top,
        r: rr.right - dx - appRect.left, b: rr.bottom - dy - appRect.top,
        isHead, area: Math.max(1, w * h),
      };
    };
    const obstacles = [
      // The head's box is nearly all soft glow: it is solid to ~0.55 of its radius
      // and has faded to a faint haze by the rim. 0.70 covers the ball and the
      // bright part of the halo without reserving the whole invisible outer ring.
      ...[...document.querySelectorAll(".branch__head")].map((h) => box(h, 0.70, true)),
      ...[...document.querySelectorAll(".sub-slot")]
        .filter((s) => s !== target && !s.classList.contains("sub-hidden"))
        .map((s) => box(s)),
    ];

    // Each penalty is a FRACTION (0..1) of the thing being spoiled, so the three
    // are directly comparable, and the weights are just the priority order:
    //
    //   head  how much of a main circle is covered;
    //   off   how much of the card runs past the scene edge -- counted SQUARED;
    //   puff  how much of the card lies over a neighbouring puff. Weighted ABOVE
    //         the head on purpose: burying three sibling puffs reads worse than
    //         covering part of the main circle, because the puffs are the things
    //         you are choosing between. Measured, it has to exceed 1.6 for the
    //         far-left green card to open downward instead of across its row.
    //
    // The squaring is the whole trick, and it is what lets one rule serve two
    // opposite-looking cases. A sliver of bleed stays cheap, so the far-left green
    // puff still opens outward rather than over its head; a third of the card
    // hanging off the edge becomes far more expensive than any overlap, so the
    // outer purple puffs swing back inward instead of off the screen.
    //
    // K is set so that running off the scene edge is effectively FORBIDDEN: a card
    // that is half off screen reads as broken, and a clipped card was the one
    // outcome rejected outright every time it appeared. Measured, K >= 15 keeps
    // every one of the nine cards fully on screen; 25 leaves margin for other
    // viewport sizes; 40 is what it takes for the far-left green card to give up
    // the edge entirely. Squaring still means a hair of bleed is cheap, so a card
    // that only just grazes the edge is not shoved somewhere worse for it.
    //
    // The cost is real and worth stating: with the edge closed off, the two most
    // hemmed-in puffs (the far-left green one and the lowest-right purple one)
    // have nowhere left to open except across their own main circle. See the note
    // at the top of this file -- the card is 3.6x the circle it hangs off, which
    // is more than the crowded parts of either arc can hold.
    const K_OFF = 40, W_PUFF = 2;


    const overlapArea = (a, b) => {
      const w = Math.min(a.r, b.r) - Math.max(a.l, b.l);
      const h = Math.min(a.b, b.b) - Math.max(a.t, b.t);
      return w > 0 && h > 0 ? w * h : 0;
    };

    const cardArea = W * H;
    const scoreDir = (fx, fy) => {
      const l = cx - (fx ? 1 - CX : CX) * W;
      const t = cy - (fy ? 1 - CY : CY) * H;
      const card = { l, t, r: l + W, b: t + H };
      // the card's area falling outside the scene, as a fraction of the card
      const inW = Math.max(0, Math.min(card.r, appRect.width - MARGIN) - Math.max(card.l, MARGIN));
      const inH = Math.max(0, Math.min(card.b, appRect.height - MARGIN) - Math.max(card.t, MARGIN));
      const off = (cardArea - inW * inH) / cardArea;
      let head = 0, puff = 0;
      for (const s of obstacles) {
        const a = overlapArea(card, s);
        if (s.isHead) head += a / s.area;   // fraction of THAT circle hidden
        else puff += a / cardArea;
      }
      return head + K_OFF * off * off + puff * W_PUFF;
    };

    let flipX = false, flipY = false, best = Infinity;
    for (const fx of [false, true]) {
      for (const fy of [false, true]) {
        const sc = scoreDir(fx, fy);
        if (sc < best) { best = sc; flipX = fx; flipY = fy; }
      }
    }

    const vcx = flipX ? 1 - CX : CX; // visual circle centre within the card
    const vcy = flipY ? 1 - CY : CY;

    clearNow(); // never stack two cards

    const fx = document.createElement("div");
    fx.className = "infobox-fx";
    // left/top stay at 0 (see the stylesheet); the card is placed entirely by
    // `translate`, so every later reposition is a compositor update rather than
    // a layout pass. See follow().
    const x0 = cx - vcx * W;
    const y0 = cy - vcy * H;
    fx.style.translate = x0 + "px " + y0 + "px";
    fx.style.width = W + "px";
    fx.style.height = H + "px";
    // Simple, smooth pop: the whole card fades in and eases up from a small scale,
    // anchored on its circle (transform-origin set inline, vcx/vcy already fold in
    // the open direction) so it grows gently out of the clicked sub-branch. One
    // clean motion -- no clip, no stages. The scale rides `transform`, which
    // composes with the `translate` follow() re-pins to the swaying flower.
    fx.style.transformOrigin = vcx * 100 + "% " + vcy * 100 + "%";

    // Flip the PNG toward the open direction; the scale flip lives on the img so
    // the fx scale-pop and the mirror never collide (and the wording, a child of
    // fx, is never mirrored).
    const img = document.createElement("img");
    img.className = "infobox-img";
    img.src = PNGS[color] || PNGS.green;
    img.alt = "";
    img.decoding = "async";
    img.draggable = false;
    img.style.scale = (flipX ? -1 : 1) + " " + (flipY ? -1 : 1);
    fx.appendChild(img);

    // The selected wording, as a SEPARATE overlay placed AFTER the image in the
    // DOM and given a higher layer -- so it always sits ABOVE the PNG, centred on
    // the circular part. It rides the same parent's grow, so it stays on top
    // throughout the animation. (The img is z-index 20, this is z-index 30.)
    if (lines && lines.length) {
      const label = document.createElement("div");
      label.className = "infobox-label";
      const cd = CD * W; // the PNG circle's diameter, px
      label.style.left = vcx * W + "px";
      label.style.top = vcy * H + "px";
      label.style.width = cd * 1.15 + "px";
      label.style.fontSize = cd * (color === "purple" ? 0.088 : 0.12) + "px";
      label.style.color = color === "purple" ? "#9C73FF" : "#0B5446";
      lines.forEach((ln, i) => {
        if (i) label.appendChild(document.createElement("br"));
        label.appendChild(document.createTextNode(ln));
      });
      // Hidden and sitting a little low, ready for the second beat below.
      label.style.opacity = "0";
      label.style.translate = "0 6%";
      fx.appendChild(label);
    }

    // Hide the sub-branch's ORIGINAL label so the same text is not duplicated
    // (the overlay above now carries it); clearNow() restores it. Marking it
    // selected here -- with the card, never before it -- keeps the label
    // underneath in the same state as the wording on top, so whichever one is
    // on screen says the same thing about which sub-branch is selected.
    if (hiddenLabel) hiddenLabel.style.visibility = "";
    hiddenLabel = origLabel || null;
    if (hiddenLabel) {
      hiddenLabel.style.visibility = "hidden";
      hiddenLabel.classList.add("dlabel-selected");
    }

    a.appendChild(fx);
    current = fx;

    // Keep the card's circle pinned to the puff as it gently moves. Track the
    // motif, not the slot -- same reason it is the ruler for the size.
    track = { motif: motif || target, W, H, vcx, vcy, x: x0, y: y0 };
    raf = requestAnimationFrame(follow);

    // The bloom itself needs no arming here: the CSS `animation` on .infobox-fx
    // runs the moment the fresh element is inserted, and `both` fill paints the
    // 0% pose (hidden, clipped to nothing) before the first frame -- so there is
    // no flash and no forced reflow. The card blooms in one continuous gesture.
    //
    // The wording is the only thing still timed in JS, so it can lift into place
    // exactly as the body finishes unfurling -- a small fade + rise, no overshoot.
    // The card's bloom is a CSS animation (needs no arming), but the label rides a
    // CSS *transition*, which on a freshly-inserted node would be coalesced away
    // unless its start pose is committed first -- so one forced reflow arms it. It
    // costs a single synchronous layout, once, at spawn (not per frame).
    const label = fx.querySelector(".infobox-label");
    if (label) {
      void fx.offsetWidth;
      label.style.transition =
        `opacity ${TEXT_MS / 1000}s ease-out ${TEXT_DELAY_MS / 1000}s, ` +
        `translate ${TEXT_MS / 1000}s ${EASE_SOFT} ${TEXT_DELAY_MS / 1000}s`;
      label.style.opacity = "1";
      label.style.translate = "0 0";
    }

    // The close button, in the BODY's top-right corner.
    //
    // Which corner that is depends on how the card opened: the PNG is mirrored to
    // open into free space, so the box's own top-right may be empty air or the
    // circle lobe. CLOSE_AT holds the measured spot for each of the four cases.
    //
    // The button is a child of fx, not of the img, so the image's mirror scale
    // never reaches it -- the X is never drawn back-to-front.
    const spot = CLOSE_AT[(flipX ? "1" : "0") + (flipY ? "1" : "0")];
    const size = CLOSE_SIZE * W;
    const close = document.createElement("button");
    close.type = "button";
    close.className = "infobox-close" + (color === "purple" ? " infobox-close--purple" : "");
    close.setAttribute("aria-label", "Close");
    close.style.width = size + "px";
    close.style.height = size + "px";
    close.style.left = spot[0] * W - size / 2 + "px";
    close.style.top = spot[1] * H - size / 2 + "px";
    // stopPropagation so the document-level click handler does not also run: it
    // would reach the same dismiss(), but going through both leaves the outcome
    // depending on listener order rather than on this button.
    close.addEventListener("click", (ev) => { ev.stopPropagation(); dismiss(); });
    fx.appendChild(close);

    // "Read more", bottom-right of the same body. Sized off the card width like
    // everything else here, so it scales with the puff it belongs to.
    const mspot = MORE_AT[(flipX ? "1" : "0") + (flipY ? "1" : "0")];
    const more = document.createElement("button");
    more.type = "button";
    more.className = "infobox-more" + (color === "purple" ? " infobox-more--purple" : "");
    more.textContent = "Read more";
    more.style.width = MORE_W * W + "px";
    more.style.height = MORE_H * W + "px";
    more.style.left = mspot[0] * W - (MORE_W * W) / 2 + "px";
    more.style.top = mspot[1] * H - (MORE_H * W) / 2 + "px";
    more.style.fontSize = 0.036 * W + "px";
    // stopPropagation for the same reason the X does it: the document-level
    // handler would otherwise also see this click and close the card. What the
    // button DOES is left to the page -- it raises one event carrying the puff it
    // belongs to, so a link, a panel or a route can be hung off it without
    // touching this file.
    more.addEventListener("click", (ev) => {
      ev.stopPropagation();
      document.dispatchEvent(new CustomEvent("infobox:readmore", {
        detail: { slot: target, color, lines },
      }));
    });
    fx.appendChild(more);
  }

  // --- settling a plant ------------------------------------------------------
  // The parts of a plant that carry an idle pose animation, and the properties
  // those animations ride. Three absentees, each for its own reason: .sub-slot's
  // `transform` is its PLACEMENT, not a wobble; and .sub / .sub use are merely
  // PAUSED rather than stopped (styles.css), so touching their delay here would
  // shift the phase they are frozen on.
  const POSED =
    ".branch__stem, .branch__stem-path, .branch__head, .subs, .sub-glow, .ring";
  // `d` is here so the stem's shape glides too: without it the snaking path snaps
  // between its animated curve and the authored one at both ends of a press.
  const POSE = ["rotate", "scale", "translate", "transform", "opacity", "d"];

  // One place builds every posed transition list, so the dim rides along with the
  // pose. Without it the inline transition set during a press would carry no
  // filter entry and the dim would snap on instead of fading.
  const poseEase = (ms) =>
    POSE.map((prop) => `${prop} ${ms}ms ease-in-out`).join(", ") +
    `, filter ${DIM_MS}ms ease`;

  // Freeze -> stop -> release. Each step is load-bearing:
  //
  //   1. copy the LIVE animated pose onto each element as an inline style. This is
  //      invisible for now -- a running animation outranks an inline value.
  //   2. add .is-settled, which kills the animations. The inline copy is what the
  //      element falls back to, so it holds exactly the pose it was already in and
  //      nothing jumps.
  //   3. force one reflow so that frozen pose is committed as the base style.
  //   4. hand back a transition and clear the inline values. NOW the base style
  //      genuinely changes -- frozen pose -> authored rest -- and the transition
  //      has two real endpoints to glide between.
  //
  // Doing this in CSS alone does not work: a transition is computed from the base
  // style, which never contained the animated value, so dropping the animation is
  // a change the transition cannot see and the plant snaps home instead.
  function settleOnly(branch) {
    document.querySelectorAll(".branch").forEach((b) => { if (b !== branch) wakeOne(b); });
    if (!branch || branch.classList.contains("is-settled")) return;
    const parts = [branch, ...branch.querySelectorAll(POSED)];
    for (const el of parts) {
      const cs = getComputedStyle(el);
      for (const prop of POSE) el.style[prop] = cs[prop];
    }
    branch.classList.add("is-settled");
    void branch.offsetWidth;
    const ease = poseEase(SETTLE_MS);
    for (const el of parts) {
      el.style.transition = ease;
      for (const prop of POSE) el.style[prop] = "";
    }
  }

  // Letting go, with nothing to travel back over.
  //
  // The plant is standing in its authored rest pose -- that is where the settle
  // glide put it -- and every idle track is authored to START and END in exactly
  // that pose (see the resume contract in styles.css). So all this has to do is
  // make sure the animations begin at their 0% stop rather than at the phase their
  // authored negative delay names: pinning the delay to 0s does that, and the
  // hand-over lands on the pose already on screen. Nothing moves at the seam.
  //
  // Pinning the delay costs nothing afterwards -- a delay only ever sets where a
  // cycle STARTS, and the periods differ per track anyway, so the plant is back to
  // its own uncorrelated wandering within a cycle.
  function wakeOne(branch) {
    if (!branch.classList.contains("is-settled")) return;
    for (const el of [branch, ...branch.querySelectorAll(POSED)]) {
      el.style.animationDelay = "0s";
      el.style.transition = "";
      for (const prop of POSE) el.style[prop] = "";
    }
    branch.classList.remove("is-settled");
  }

  const wake = () => document.querySelectorAll(".branch").forEach(wakeOne);

  // While a card is open the pressed puff and its own main circle are the only
  // things at full strength: the other plant, that plant's other puffs and both
  // bubble fields all step back. `null` = nothing is being read, so everything
  // comes back up.
  const dim = (branch, slot) => {
    document.querySelectorAll(".branch").forEach((b) =>
      b.classList.toggle("is-dimmed", !!branch && b !== branch));
    document.querySelectorAll(".sub-slot").forEach((s) =>
      s.classList.toggle(
        "is-dimmed", !!slot && s !== slot && s.closest(".branch") === branch));
    document.querySelectorAll(".bubbles").forEach((b) =>
      b.classList.toggle("is-dimmed", !!branch));
  };

  // Open the card on `slot`, reading the wording from that slot's own label.
  function present(slot, branch) {
    const color = branch.classList.contains("branch--purple") ? "purple" : "green";
    const origLabel = slot.querySelector(".dlabel-svg");
    // The label's tspans ARE the authored line breaks, so the card wraps exactly
    // as the circle does -- no second copy of the wording to drift out of sync.
    const lines = origLabel
      ? [...origLabel.querySelectorAll("tspan")].map((t) => t.textContent)
      : null;
    spawn(slot, SUB_FIT, lines, color, origLabel);
  }

  // Press -> the plant glides home and stops -> only THEN does the card appear.
  //
  // Waiting is not just presentation: the card is anchored on the puff's measured
  // position, so spawning mid-sway would pin it to wherever the puff happened to
  // be at that instant. Settling first means it is always placed against the
  // authored geometry, and the direction scoring sees the resting layout too.
  function open(slot) {
    const branch = slot.closest(".branch");
    if (!branch) return;
    window.clearTimeout(settleTimer);
    window.clearTimeout(wakeTimer);
    clearNow();  // the old card goes at once -- it belongs to the previous puff
    // A plant that is already at rest needs no second wait: pressing another of
    // its puffs just moves the card straight over.
    dim(branch, slot);
    const atRest = branch.classList.contains("is-settled");
    settleOnly(branch);
    if (atRest) present(slot, branch);
    else settleTimer = window.setTimeout(() => present(slot, branch), SETTLE_MS);
  }

  // Card away, both plants moving again, and any pending card cancelled. The
  // plants are held still until the card has finished leaving -- letting them
  // start swaying under a card that is still visible would pull it off its puff
  // for the last half second.
  function dismiss() {
    window.clearTimeout(settleTimer);
    window.clearTimeout(wakeTimer);
    dim(null);
    if (!current) { wake(); return; }   // nothing on screen -- no need to wait
    closeCard();
    wakeTimer = window.setTimeout(wake, CLOSE_MS);
  }

  function init() {
    // One document-level listener does both jobs: a press on a sub-branch opens
    // that sub-branch's card (moving it if one is already up), and a press on
    // anything else closes it. The card itself is pointer-events:none, so it can
    // never be the target and can never close itself.
    const onPress = (ev) => {
      if (document.body.classList.contains("is-editing")) return; // don't fight the editor
      const byKey = ev.type === "keydown";
      if (byKey && ev.key !== "Enter" && ev.key !== " ") return;
      let slot = ev.target.closest && ev.target.closest(".sub-slot");
      // A puff that has stepped back is not a button any more. While a card is up,
      // every puff but the one being read is dimmed (its own plant's siblings by
      // .is-dimmed, the other plant by the class on its .branch), and those count
      // as OUTSIDE: pressing one closes the card instead of switching to it. Doing
      // it here rather than with pointer-events alone covers the keyboard too --
      // a dimmed slot still holds tabindex and can still be reached with Tab.
      if (slot && slot.closest(".is-dimmed")) slot = null;
      // Only a CLICK on empty space dismisses. A keypress that isn't on a slot is
      // someone typing (the editor's "e", a Tab), not a request to close the card.
      if (!slot) { if (!byKey) dismiss(); return; }
      ev.preventDefault();
      open(slot);
    };
    document.addEventListener("click", onPress);
    document.addEventListener("keydown", onPress); // slots carry tabindex="0"
    // Nothing should survive a resize: the card is sized from the circle's
    // on-screen size at spawn, so a resized window would leave it mismatched.
    window.addEventListener("resize", dismiss);
  }

  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", init);
  else init();
})();
