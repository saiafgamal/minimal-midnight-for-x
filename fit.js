// The fonts the page is given draw taller and deeper than the font X sized
// its boxes for. A box of X's that cuts text shears off what stands outside
// it: a hamza, a shadda, the dots under a final ي, which is left reading ى.
// midnight.css lets a box show a little beyond its edges (see "tall marks"
// there), and only a box that is marked here: one that was measured and
// found to hide nothing but those. Every other box is as X draws it.
//
// The boxes measured are the ones X's stylesheet names for text that is cut
// (one line with an ellipsis, a set number of lines), the count X rolls
// under a post, and the boxes right around those: X folds a label of its
// navigation away in one, and slides a line of text through another.
//
// A mark moves nothing and resizes nothing. X's cutting does more than cut:
// a box X cuts keeps what is laid out in it to itself. Its lines are not
// counted by a box of a set number of lines around it, no margin passes
// through its edges, and a block it is a line of stands by its foot. A box
// given room keeps none of that to itself, so a box is given room only
// where none of it shows (mmxFitOnLine, mmxFitCounted, mmxFitHides). It
// would also show what X keeps out of sight above it or before where its
// lines begin (mmxFitParked), and what stands out below it would count as
// part of what a panel that scrolls holds (mmxFitSpills). Where the browser
// cannot be right about where a box stands, nothing is known of the room
// around it (mmxFitAstray). And a box whose mark will not stay is left as X
// cuts it for a while (mmxFitSteady).
//
// A mark changes where a box stops drawing, and a box is measured after the
// page is laid out and before it is painted, so no frame is painted with a
// mark that is not true of it. Three things are not heard as they happen. A
// line that a script of the page sets moving by itself, with no rule of X's
// stylesheet, is found moving the next time the box is measured. So is a
// change further out in the page that alters how a box is laid out without
// changing its size or anything on it. And a line that a rule of X's
// stylesheet sets moving from somewhere else in the page, by an animation
// that begins out of place, is heard one frame late: the browser tells of
// an animation in the frame after its first. A box around a box whose mark
// has just changed follows a frame late too: it was measured with that box
// as it was, and is measured again in the next frame. So does a watched box
// that a script of the page changes while the browser is telling of sizes,
// from a box no higher up in the page: the browser tells of that one in the
// next frame, and reports that it was late.
const MMX_FIT_TEXT = '[class*="truncate"], [class*="line-clamp-"], .x-animated-count-visual';
// A box around text is no taller than this many of its lines.
const MMX_FIT_AROUND = 2.5;

// What X's own style says of how a box cuts and of how small it may get. A
// mark answers for both in X's place, so they are asked while the box bears
// none, and kept until X changes an attribute of the box, sets the box in
// the page somewhere else, or every box is asked about anew (mmxFitAnew).
let mmxFitKnown = new WeakMap();

// The element a node is in. Past the edge of a shadow tree that is the
// element the tree hangs on. Only the root of such a tree is asked for it:
// a link answers to the same name with the site it leads to, and a link X
// has taken out of the page is the root of what it holds.
function mmxFitOut(node) {
  const up = node.parentNode || node;
  if (up !== node && up.nodeType === Node.ELEMENT_NODE) return up;
  return (up.nodeType === Node.DOCUMENT_FRAGMENT_NODE && up.host) || null;
}

// The box a node is laid out in. What a shadow tree is handed from outside
// it is laid out where that tree sets it.
function mmxFitUp(node) {
  return node.assignedSlot || mmxFitOut(node);
}

// The boxes laid out right inside a box: those of its shadow tree if it has
// one, and in that tree what it is handed from outside.
function mmxFitHeld(box) {
  if (box.shadowRoot) return box.shadowRoot.children;
  const handed = box.localName === "slot" ? box.assignedElements() : [];
  return handed.length ? handed : box.children;
}

function mmxFitAsk(box) {
  let known = mmxFitKnown.get(box);
  if (known) return known;
  const style = getComputedStyle(box);
  // X cuts a box in one of two ways. Cut the first way it may shrink to
  // nothing inside a row or a column, and the mark says to keep that. It
  // says so wherever the box stands: X may make a row of the box it is in
  // without changing the box, and out of a row it changes nothing.
  const hidden = style.overflowX === "hidden" && style.overflowY === "hidden";
  const clipped = style.overflowX === "clip" && style.overflowY === "clip";
  const least = /^(auto|0px)$/;
  known = {
    // Cut on every side: a box that scrolls either way is left to scroll.
    cut: hidden || clipped,
    // What cuts it from below, if anything does.
    below: style.overflowY,
    least: [hidden && least.test(style.minWidth) ? "w" : "", hidden && least.test(style.minHeight) ? "h" : ""].filter(Boolean).join(" "),
    // Whether it was last found to hide nothing, and so is marked.
    room: false,
    tallest: 0,
    // When it was last marked, and how its marks have fared (mmxFitSteady).
    since: 0,
    undone: 0,
    rest: 0,
  };
  mmxFitKnown.set(box, known);
  return known;
}

// The rest of what X's style says of a box, which no mark changes. It is
// asked each time the box is measured: some of it follows from the box it
// stands in, which X may change without changing the box.
function mmxFitLook(box) {
  const known = mmxFitAsk(box);
  const style = getComputedStyle(box);
  const { display } = style;
  // One line that ends in an ellipsis draws nothing after it. It is cut
  // exactly at its sides, as X cuts its newest boxes of one line, and not
  // at all above and below. Any other box lets a little through all round.
  known.line = style.textOverflow !== "clip" && !/flex|grid|box/.test(display);
  known.own = parseFloat(style.lineHeight) || 1.2 * parseFloat(style.fontSize);
  known.square = [style.borderTopLeftRadius, style.borderTopRightRadius, style.borderBottomRightRadius, style.borderBottomLeftRadius].every((corner) => !parseFloat(corner));
  known.indent = parseFloat(style.textIndent) < 0;
  // The side its lines begin at, where they run across the page.
  known.from = /^(vertical|sideways)/.test(style.writingMode) ? "" : style.direction === "rtl" ? "right" : "left";
  // A plain block among blocks: while X cuts it, it keeps the margins of
  // the blocks inside it to itself. What is no box of its own is passed on
  // the way to the box it stands in.
  let among = "";
  for (let around = mmxFitUp(box); around && (among = getComputedStyle(around).display) === "contents"; around = mmxFitUp(around));
  known.flow = (display === "block" || display === "list-item") && style.position !== "absolute" && style.position !== "fixed" && style.cssFloat === "none" && !/flex|grid|box/.test(among);
  // A box set inside a line of text stands on the line by its foot while X
  // cuts it, and would stand by its text.
  known.cuts = known.cut && display !== "none" && display !== "contents" && (!display.includes("inline") || display === "inline-flex" || display === "inline-grid") && !mmxFitOnLine(box, style) && !mmxFitCounted(box, known, style);
  known.mark = [known.line ? "line" : "", known.least].filter(Boolean).join(" ");
  return known;
}

// The same holds of a box that is a line of a block set inside a line of
// text (a button, or what X's stylesheet calls inline-block). That block
// stands on the line by its last line of text. Where the line is in a block
// that scrolls, it stands by that block's foot instead, and a box X cuts is
// one that scrolls, while a box given room is not. So the blocks between
// the two are passed for as long as none of them cuts, and so is what is no
// block at all: cutting does not apply to it. A button and a fieldset stand
// by their text even where they cut, and are passed too. The block set in
// the line is not asked how it cuts: not every kind stands by its foot
// then. A row, a grid and a table go by rules of their own, which give the
// same either way, and so does a block set by its head, foot or middle.
function mmxFitOnLine(box, style) {
  for (let at = box, up; (up = mmxFitUp(at)); at = up) {
    // Taken out of the flow, it is no line of the box it is in.
    if (style.display !== "contents" && (style.position === "absolute" || style.position === "fixed" || style.cssFloat !== "none")) return false;
    style = getComputedStyle(up);
    const { display } = style;
    if (/flex|grid|table/.test(display)) return false;
    if (display === "inline" || display === "contents") continue;
    if (display.includes("inline")) return !/^(top|bottom|middle|text-top|text-bottom)$/.test(style.verticalAlign);
    // What X's style says of it, not what a mark makes of it.
    const cut = mmxFitKnown.get(up)?.below ?? style.overflowY;
    if (cut !== "visible" && cut !== "clip" && up.localName !== "button" && up.localName !== "fieldset") return false;
  }
  return false;
}

// A box of a set number of lines counts the lines of the plain blocks in
// it, but not those of a block X cuts, which keeps its lines to itself.
// Given room, such a block would have its lines counted, and a line X shows
// would be hidden. The blocks between the two are passed, as above. Any
// other kind of box keeps its lines to itself whatever cuts it.
function mmxFitCounted(box, known, style) {
  if (known.below !== "hidden" || (style.display !== "block" && style.display !== "list-item")) return false;
  for (let at = box, up; (up = mmxFitUp(at)); at = up) {
    // Taken out of the flow, it keeps its lines to itself either way.
    if (style.display !== "contents" && (style.position === "absolute" || style.position === "fixed" || style.cssFloat !== "none")) return false;
    style = getComputedStyle(up);
    const { display } = style;
    if (display === "inline" || display === "contents") continue;
    if (style.webkitLineClamp !== "none") return true;
    if ((display !== "block" && display !== "list-item") || up.localName === "button") return false;
    // What X's style says of it, not what a mark makes of it.
    const cut = mmxFitKnown.get(up)?.below ?? style.overflowY;
    if (cut !== "visible" && cut !== "clip") return false;
  }
  return false;
}

// Whether a box holds a block, or anything set apart from its lines as a
// float is: right inside it, or inside a line of its text.
function mmxFitBlocks(box) {
  for (const child of mmxFitHeld(box)) {
    const { display } = getComputedStyle(child);
    if (display === "none") continue;
    if (display === "inline" || display === "contents") {
      if (mmxFitBlocks(child)) return true;
    } else if (!display.startsWith("inline")) return true;
  }
  return false;
}

// Whether a box is hiding any of what it holds. A line of text stands a
// little taller than its box, and a hidden line makes what the box holds
// taller by a whole line. Only a line that ends in an ellipsis may be wider
// than its box: what is past the ellipsis is not drawn.
function mmxFitHides(box, known) {
  // A box that a script has scrolled shows another part of what it holds,
  // and a box given room cannot be scrolled.
  if (box.scrollLeft || box.scrollTop) return true;
  if (box.scrollHeight - box.clientHeight >= known.tall / 2) return true;
  if (!known.line && box.scrollWidth > box.clientWidth) return true;
  // An empty block has nothing to show, and while X cuts it the margins
  // around it do not meet through it.
  if (known.flow && (!box.clientHeight || mmxFitBlocks(box))) return true;
  return mmxFitParked(box, known);
}

// Those numbers tell what a box hides below it and past its end. What X
// keeps above a box, or before where it begins, is in none of them, so each
// box in it is asked where it stands. A line of text stands a little taller
// than its box there too. At the sides only a box cut all round is asked: a
// line with an ellipsis is cut at its sides either way. And it is asked only
// of the side its lines begin at. Past the other, the numbers tell of all
// that is drawn there, and where a box stands tells of more: the space a
// line ends in hangs out past the edge and draws nothing. What a box inside
// this one cuts is that box's to answer for, all but what X sets out of it
// by position, which may be cut by this one alone.
function mmxFitParked(box, known) {
  const frame = box.getBoundingClientRect();
  const top = frame.top + box.clientTop - known.tall / 2;
  const left = known.line || known.from === "right" ? -Infinity : frame.left - 1;
  const right = known.line || known.from === "left" ? Infinity : frame.right + 1;
  const out = (at) => at.width > 0 && at.height > 0 && (at.top < top || at.left < left || at.right > right);
  const parked = (within, kept) => {
    for (const held of mmxFitHeld(within)) {
      if ((!kept || /^(absolute|fixed)$/.test(getComputedStyle(held).position)) && out(held.getBoundingClientRect())) return true;
      if (parked(held, kept || Boolean(mmxFitKnown.get(held)?.cut))) return true;
    }
    return false;
  };
  if (parked(box, false)) return true;
  // A first line that X pulls back before the edge of its block is in no
  // box of its own: the text is asked.
  if (known.line || !known.indent) return false;
  const text = new Range();
  text.selectNodeContents(box);
  return out(text.getBoundingClientRect());
}

// A box that cuts or scrolls holds all that is in it: where it stands, and
// as far each way as it can be scrolled. In a page laid out in columns an
// older Chrome may say of a box in such a box that it stands in the next
// column. A box said to stand outside all that the box around it holds is
// not where it is said to be, and nothing is known of the room around it.
function mmxFitAstray(edges, around, frame) {
  const wide = around.scrollWidth - around.clientWidth + 2;
  const tall = around.scrollHeight - around.clientHeight + 2;
  return edges.left < frame.left - wide || edges.right > frame.right + wide || edges.top < frame.top - tall || edges.bottom > frame.bottom + tall;
}

// What a box given room lets stand out below it counts as part of what the
// page holds: at the very foot of a panel that scrolls, or of the page, it
// would let that scroll a little further. So it must have room below it:
// inside one of the boxes around it, or before the end of what the panel
// holds. A panel that scrolls up from its foot is asked the same of what
// stands out above the box, which is taken to be as much.
function mmxFitSpills(box) {
  const spill = box.scrollHeight - box.clientHeight;
  if (spill <= 0) return false;
  const edges = box.getBoundingClientRect();
  const head = edges.top - spill;
  const foot = edges.bottom + spill;
  let above = true;
  let below = true;
  for (let around = mmxFitUp(box); around && around !== document.documentElement; around = mmxFitUp(around)) {
    // A box set in a line of text has no room of its own, and cuts nothing.
    const height = around.clientHeight;
    if (!height) continue;
    // What X's style says of it, not what a mark makes of it.
    const known = mmxFitKnown.get(around);
    const style = known ? null : getComputedStyle(around);
    const cut = known ? known.below : style.overflowY;
    const frame = around.getBoundingClientRect();
    const holds = cut !== "visible" && cut !== "clip";
    if (holds && mmxFitAstray(edges, around, frame)) return true;
    // A box broken between two columns stands in no one place: the room in
    // it is not told.
    if (!holds && around.getClientRects().length > 1) continue;
    const top = frame.top + around.clientTop;
    if (top <= head) above = false;
    if (top + height >= foot) below = false;
    if (!above && !below) return false;
    if (cut === "auto" || cut === "scroll") {
      const { display, flexDirection } = style || getComputedStyle(around);
      const start = top - around.scrollTop;
      if (display.includes("flex") && flexDirection === "column-reverse") return above && head - 1 < start - around.scrollHeight + height;
      return below && foot + 1 > start + around.scrollHeight;
    }
    // A box that cuts keeps it in, unless it may be given room itself.
    if (cut !== "visible" && !(known && known.cuts && known.square && around.offsetHeight <= known.tallest)) return false;
  }
  const page = document.scrollingElement || document.documentElement;
  return below && foot + 1 > page.scrollHeight - page.scrollTop;
}

// What is moving in the page: X slides a line out of its box, or rolls one
// in, with a transition or an animation, which changes no size and nothing
// in the page. A box holding one is cut as X has it for as long as it runs.
// A transition names the one thing it changes. What only colours a thing,
// shades it, outlines it or shows through it moves nothing and makes nothing
// larger, and those are named here. Anything else that runs is taken to
// move: a transition of anything else, as of where a thing stands, how
// large it is or how its text is set, and every animation. None is asked
// how: asked for the steps of an animation, Chrome 125 may not answer, and
// the page stands still or is lost.
const MMX_FIT_STILL = /(^|-)(color|opacity)$|^(background|outline|box-shadow|text-shadow|text-decoration|fill|stroke|filter|backdrop-filter|visibility|cursor|pointer-events|z-index|mix-blend-mode)/;

function mmxFitShifts(motion) {
  return motion.transitionProperty === undefined || !MMX_FIT_STILL.test(motion.transitionProperty);
}

// The boxes, of the ones being measured, that hold something that is moving.
// A box that moves as a whole takes what it holds along. Most of what moves
// in a page is in none of these boxes.
const mmxFitEnding = new WeakSet();
function mmxFitMoving(boxes) {
  const moving = new Set();
  mmxFitEach((root) => {
    for (const motion of root.getAnimations()) {
      const target = motion.effect?.target;
      if (!target || motion.playState === "finished" || motion.playState === "idle") continue;
      // What a box draws before and after what it holds moves inside it.
      const around = [];
      for (let box = motion.effect.pseudoElement ? target : mmxFitUp(target); box; box = mmxFitUp(box)) if (boxes.has(box)) around.push(box);
      if (!around.length || !mmxFitShifts(motion)) continue;
      for (const box of around) moving.add(box);
      // A move that a script of the page makes by itself is not announced
      // when it ends: the move itself is asked to tell. Only one that runs
      // by the clock is asked: one that runs as the page is scrolled may
      // never end, and the browser would keep it, and the row it was on,
      // for as long as it is waited for.
      if (motion.transitionProperty !== undefined || motion.animationName !== undefined || motion.timeline !== document.timeline || mmxFitEnding.has(motion.finished)) continue;
      mmxFitEnding.add(motion.finished);
      const ended = () => mmxFitMoved({ target });
      motion.finished.then(ended, ended);
    }
  });
  return moving;
}

// A box of text. One that hides a line shows it right under its last one
// when it is given room, so it is given none.
function mmxFitText(box, known, moving) {
  return known.cuts && !moving.has(box) && !mmxFitHides(box, known) && !mmxFitSpills(box);
}

// A box around text: no taller than a line or two of it, rounding no corner
// (what fills a rounded box would show its own corners), and showing all it
// holds. X folds such a box shut and slides lines through it: while any of
// its text is out of it, it cuts as X has it.
function mmxFitWrap(box, known, moving) {
  if (!known.cuts || !known.square || !(box.offsetHeight <= known.tallest) || moving.has(box) || mmxFitHides(box, known)) return false;
  const frame = box.getBoundingClientRect();
  const slack = known.tall / 4;
  for (const text of box.querySelectorAll(MMX_FIT_TEXT)) {
    const inside = text.getBoundingClientRect();
    if (!inside.width && !inside.height) continue;
    if (inside.top < frame.top - slack || inside.bottom > frame.bottom + slack || inside.left < frame.left - slack || inside.right > frame.right + slack) return false;
  }
  return !mmxFitSpills(box);
}

// A mark that changed what is found of its own box would be set, taken off
// and set again without end. None should: a box is given room only where
// that changes nothing. But X lays its pages out in ways that are not all
// foreseen here. So a box whose mark comes off as soon as it is set, three
// times running, is left as X cuts it for a while.
const MMX_FIT_SOON = 250;
const MMX_FIT_REST = 5000;
function mmxFitSteady(known, room, now) {
  if (room && now < known.rest) return false;
  if (room === known.room) return room;
  if (room) known.since = now;
  else if (now - known.since > MMX_FIT_SOON) known.undone = 0;
  else if (++known.undone === 3) {
    known.undone = 0;
    known.rest = now + MMX_FIT_REST;
  }
  return room;
}

// The boxes of text, and the boxes around them that cut. Both are watched:
// each is measured when it is found and whenever its size changes.
const mmxFitTexts = new WeakSet();
let mmxFitFrames = new WeakSet();
const mmxFitWatch = new ResizeObserver((entries) => {
  // A page that is not X's app is left as it is. X says it is its app only
  // as it mounts: features.js has everything measured again then.
  if (mmxApp()) mmxFitMeasure(entries.map(({ target }) => target));
});

// A box around text is watched for as long as it may be one. X fills a list
// that was a line tall while it loaded, and what X's style says of a box is
// forgotten when X changes the box. Such a box is watched no more: it is
// found again as it first was, when a box of text in it is next measured.
// The browser tells of a watched box whenever its size changes, and whenever
// something changes in it the box is asked for again. Of a box that holds a
// whole list that would be with every row X adds, and where X adds a row
// while the browser is telling of sizes, the browser tells of a box so high
// up in the page a frame late, and reports that it did.
function mmxFitDrop(box) {
  if (mmxFitFrames.delete(box) && !mmxFitTexts.has(box)) mmxFitWatch.unobserve(box);
}

// Everything is read before anything is written, so the page is laid out
// once however many boxes are measured.
function mmxFitMeasure(boxes) {
  const texts = [];
  const frames = new Set();
  for (const box of boxes) {
    if (!box.isConnected) continue;
    if (!mmxFitTexts.has(box)) {
      // A box around text whose own size has changed. One that is watched
      // as such no more was asked for while it still was.
      if (mmxFitFrames.has(box) && mmxFitKnown.has(box)) frames.add(box);
      else {
        mmxFitFrames.delete(box);
        mmxFitWatch.unobserve(box);
      }
      continue;
    }
    texts.push(box);
    const known = mmxFitLook(box);
    known.tall = known.own;
    const tallest = MMX_FIT_AROUND * known.tall + 2;
    // The boxes around it in its own tree: a box is not taken to be around
    // text that is in a shadow tree inside it.
    for (let around = box.parentElement; around && around !== document.body && around.offsetHeight <= tallest; around = around.parentElement) {
      // A box of text is measured for itself.
      if (mmxFitTexts.has(around)) continue;
      const frame = mmxFitAsk(around);
      if (!frame.cut) continue;
      if (tallest > frame.tallest) Object.assign(frame, { tallest, tall: known.tall });
      frames.add(around);
    }
  }
  // Each box around text is looked at before any is measured: whether a
  // box has room below it is asked of the boxes around it.
  for (const box of frames) mmxFitLook(box);
  const moving = mmxFitMoving(new Set([...frames, ...texts]));
  const room = new Map();
  // A box that has grown taller than a box around text is, is one no longer.
  const grown = new Set();
  for (const box of frames) {
    const known = mmxFitKnown.get(box);
    if (!(box.offsetHeight <= known.tallest)) grown.add(box);
    room.set(box, mmxFitWrap(box, known, moving));
  }
  for (const box of texts) room.set(box, mmxFitText(box, mmxFitKnown.get(box), moving));
  const now = performance.now();
  for (const [box, is] of room) {
    const known = mmxFitKnown.get(box);
    const was = known.room;
    known.room = mmxFitSteady(known, is, now);
    mmxFitMark(box, known);
    if (known.room === was) continue;
    // What a box around this one hides was asked while this one was as it
    // was: with its mark, a box shows what without it is the box's around
    // it to hide. Each is measured again once the page is next laid out.
    for (let around = mmxFitUp(box); around; around = mmxFitUp(around)) {
      if (mmxFitFrames.has(around) || mmxFitTexts.has(around)) mmxFitLater(around);
    }
  }
  for (const box of grown) mmxFitDrop(box);
  // A box around text is watched from now on.
  for (const box of frames) {
    if (mmxFitFrames.has(box) || grown.has(box)) continue;
    mmxFitFrames.add(box);
    mmxFitLater(box);
  }
}

// The mark a box bears is what was last found of it here, whatever else has
// set one on it or taken it off: X copies boxes, and a mark that arrives
// with a copy says nothing of it.
function mmxFitMark(box, known) {
  if (!known?.room) box.removeAttribute("data-xm-room");
  else if (box.getAttribute("data-xm-room") !== known.mark) box.setAttribute("data-xm-room", known.mark);
}

// Has a box measured once the next frame is laid out. Asked for from inside
// the measuring of this one, the browser would report it as a size it was
// not told of.
const mmxFitNext = new Set();
let mmxFitQueued = 0;
function mmxFitLater(box) {
  mmxFitNext.add(box);
  if (mmxFitQueued) return;
  mmxFitQueued = requestAnimationFrame(() => {
    mmxFitQueued = 0;
    // A box may have ceased to be watched since it was set down here.
    for (const next of mmxFitNext) if (mmxFitTexts.has(next) || mmxFitFrames.has(next)) mmxFitAgain(next);
    mmxFitNext.clear();
  });
}

// Has a box measured again once the page is next laid out, whether or not
// its size has changed.
function mmxFitAgain(box) {
  mmxFitWatch.unobserve(box);
  mmxFitWatch.observe(box);
}

// A box and what is in it.
function mmxFitWithin(root, boxes) {
  const found = [...root.querySelectorAll(boxes)];
  if (root.nodeType === Node.ELEMENT_NODE && root.matches(boxes)) found.push(root);
  return found;
}

// Has every box of text in a part of the page measured once the page is
// next laid out. A part X has just set in the page (`placed`) holds boxes
// that are new to it, boxes that stood somewhere else, where X's style may
// have said something else of them, and copies that came with a mark. What
// was known of each is forgotten, and the page is laid out with every one of
// them as X cuts it: a mark that is no longer true of a box would change its
// size there.
function mmxFitFind(root, placed) {
  for (const box of mmxFitWithin(root, "[data-xm-room]")) {
    if (placed) box.removeAttribute("data-xm-room");
    else mmxFitMark(box, mmxFitKnown.get(box));
  }
  // A box around many boxes of text is forgotten once.
  const forgotten = new Set();
  for (const box of mmxFitWithin(root, MMX_FIT_TEXT)) {
    if (placed) {
      for (let known = box; known && !forgotten.has(known); known = known === root ? null : known.parentElement) {
        forgotten.add(known);
        mmxFitKnown.delete(known);
        mmxFitDrop(known);
      }
    }
    mmxFitTexts.add(box);
    mmxFitAgain(box);
  }
}

// What X has just set in the page. A part set inside another part is found
// with that one, and so is a shadow tree that came inside either.
function mmxFitPlaced(placed) {
  if (!placed.size) return;
  const inside = (node) => {
    for (let up = mmxFitOut(node); up; up = mmxFitOut(up)) if (placed.has(up)) return true;
    return false;
  };
  for (const node of placed) if (!inside(node)) mmxFitFind(node, true);
  mmxFitEach((root) => {
    if (root.host && (placed.has(root.host) || inside(root.host))) mmxFitFind(root, true);
  });
}

// X has changed an attribute of a box that was asked about: its class, its
// style, or one of the attributes X's stylesheet cuts a box by. What X's
// style said then may no longer be so. The mark comes off, and the text in
// the box is measured again, which asks the box again.
function mmxFitForget(box) {
  mmxFitKnown.delete(box);
  mmxFitDrop(box);
  box.removeAttribute("data-xm-room");
  if (mmxFitTexts.has(box)) mmxFitAgain(box);
  for (const text of box.querySelectorAll(MMX_FIT_TEXT)) if (mmxFitTexts.has(text)) mmxFitAgain(text);
}

// What changes without a change of size: the text in a box (another line of
// it may now be hidden), what a box around text holds, and what X's style
// says of a box. Each watched box around a change is measured again, the
// boxes around a shadow tree that holds the change too.
const mmxFitHear = new MutationObserver((records) => {
  const changed = new Set();
  const placed = new Set();
  for (const { type, target, addedNodes, attributeName } of records) {
    if (type === "attributes") {
      // The marks are attributes too, and so are the reader's settings.
      if (attributeName === "data-xm-room") mmxFitMark(target, mmxFitKnown.get(target));
      if (attributeName.startsWith("data-xm-")) continue;
      if (mmxFitKnown.has(target)) mmxFitForget(target);
      if (attributeName === "class" && !mmxFitTexts.has(target) && target.matches(MMX_FIT_TEXT)) {
        mmxFitTexts.add(target);
        mmxFitWatch.observe(target);
      }
    }
    for (const node of addedNodes) if (node.nodeType === Node.ELEMENT_NODE) placed.add(node);
    changed.add(target);
  }
  mmxFitPlaced(placed);
  // Each box is passed once, however many of the changes are inside it.
  const passed = new Set();
  for (const node of changed) {
    for (let box = node.nodeType === Node.ELEMENT_NODE ? node : mmxFitUp(node); box && !passed.has(box); box = mmxFitUp(box)) {
      passed.add(box);
      if (mmxFitTexts.has(box) || mmxFitFrames.has(box)) mmxFitAgain(box);
    }
  }
});

// A line starts to move, or comes to rest. Each watched box around it is
// measured again, which finds it moving or still. A change of colour and
// the like moves nothing.
function mmxFitMoved({ target, propertyName }) {
  if (propertyName !== undefined && MMX_FIT_STILL.test(propertyName)) return;
  for (let box = target; box?.nodeType === Node.ELEMENT_NODE; box = mmxFitUp(box)) {
    if (mmxFitTexts.has(box) || mmxFitFrames.has(box)) mmxFitAgain(box);
  }
}

// The page and each of its shadow roots (recolor.js tells of those).
const mmxFitRoots = [];
function mmxFitRoot(root) {
  if (mmxFitRoots.some((known) => known.deref() === root)) return;
  mmxFitRoots.push(new WeakRef(root));
  mmxFitHear.observe(root, { childList: true, characterData: true, attributes: true, subtree: true });
  for (const type of ["transitionrun", "transitionend", "transitioncancel", "animationstart", "animationend", "animationcancel"]) root.addEventListener(type, mmxFitMoved, true);
  mmxFitFind(root);
}

function mmxFitEach(visit) {
  for (let i = mmxFitRoots.length - 1; i >= 0; i--) {
    const root = mmxFitRoots[i].deref();
    // A shadow root that is gone is forgotten.
    if (!root) mmxFitRoots.splice(i, 1);
    else if (root.isConnected) visit(root);
  }
}

// Every box is measured again: something has changed that changes no box
// and no text, as a font does when it arrives.
function mmxFitAll() {
  mmxFitEach(mmxFitFind);
}

// What X's style says of every box may have changed: the page has just
// become X's app, a setting or a rule of the reader's own has changed, or
// the window has a new size, which X's rules ask about. The marks come off
// in a shadow tree that is out of the page too: X may set it back in.
function mmxFitAnew() {
  mmxFitKnown = new WeakMap();
  // No box around text is watched until a box of text in it is measured
  // again. The boxes of text are all asked for again below.
  mmxFitFrames = new WeakSet();
  mmxFitWatch.disconnect();
  for (const held of mmxFitRoots) {
    for (const box of held.deref()?.querySelectorAll("[data-xm-room]") || []) box.removeAttribute("data-xm-room");
  }
  mmxFitAll();
}

// A font that arrives breaks every line anew, and the frame it arrives in is
// not announced before it is painted. So while one is on its way the fonts
// are asked, each frame, which of them have arrived, and every box is
// measured again in the first frame that shows one more.
const mmxFitArrived = new WeakSet();
function mmxFitFonts() {
  let more = false;
  for (const face of document.fonts) {
    if (face.status !== "loaded" || mmxFitArrived.has(face)) continue;
    mmxFitArrived.add(face);
    more = true;
  }
  if (more) mmxFitAll();
}

let mmxFitLoading = 0;
function mmxFitAwait() {
  if (mmxFitLoading) return;
  mmxFitLoading = requestAnimationFrame(() => {
    mmxFitLoading = 0;
    mmxFitFonts();
    if (document.fonts.status === "loading") mmxFitAwait();
  });
}

let mmxFitResized = 0;
window.addEventListener("resize", () => {
  clearTimeout(mmxFitResized);
  mmxFitResized = setTimeout(mmxFitAnew, 250);
});

mmxFitRoot(document);
document.fonts.addEventListener("loading", mmxFitAwait);
document.fonts.addEventListener("loadingdone", mmxFitFonts);
