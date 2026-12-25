// Mirrors each setting onto <html> as a data attribute. features.css reads
// those attributes, and title.js one of them, so most features need no
// JavaScript beyond this.
const root = document.documentElement;
let settings = { ...XM_DEFAULTS };
let applied = false;

const kebab = (key) => key.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());

// Returns whether anything on the page was changed. A page that is not X's
// app (mmxApp(), in recolor.js) is left as it is.
function apply() {
  // The chosen font's files are asked for before the page is known to be
  // X's app, which X says only as it draws its first text.
  mmxLoadFont(settings.fontFamily);
  if (!mmxApp()) return false;
  if (!applied) {
    applied = true;
    // The page is handed Readex Pro only now that it is known to be X's app.
    document.fonts.add(mmxFace);
  }
  // And the chosen font, if it is one with files of its own.
  mmxHandFont(settings.fontFamily);
  mmxHandOldName(settings.customCss);
  watchComposer();
  const wasWriting = root.getAttribute("data-xm-writer-mode") === "on";
  const writing = settings.writerMode === "on";
  // The rows in view mark the reader's place: see keepRows(). While writer
  // mode shows, the place is the one it was turned on at.
  const place = reading || rowsInView();
  let changed = mark();
  if (applyCustomCss()) changed = true;
  // A setting, or a rule of the reader's own, can change what X's style says
  // of a box, and another font breaks lines anew.
  if (changed) mmxFitAnew();
  nameRailItems();
  markBarTabs();
  if (changed) keepRows(place);
  if (!writing || !composerShown()) reading = null;
  else if (!wasWriting) reading = place;
  return changed;
}

// Writes each setting onto <html>, as an attribute or a property of its
// style. Returns whether any of them was not there already.
function mark() {
  let changed = false;
  for (const [key, value] of Object.entries(settings)) {
    if (key === "customCss") continue;
    const name = `data-xm-${kebab(key)}`;
    if (root.getAttribute(name) === String(value)) continue;
    root.setAttribute(name, value);
    changed = true;
  }
  const properties = {
    "--xm-timeline-width": `${settings.timelineWidth}px`,
    "--xm-font-family": (MMX_FONTS[settings.fontFamily] || MMX_FONTS.readexPro).stack,
  };
  for (const [name, value] of Object.entries(properties)) {
    if (root.style.getPropertyValue(name) === value) continue;
    root.style.setProperty(name, value);
    changed = true;
  }
  return changed;
}

// Writer mode shows on Home, where X is showing Home's composer. Under a
// narrow window Home has no composer, or has one that X keeps in the page
// and has put away: a window that was wider once. A rule of features.css
// cannot ask whether an element is drawn, so that is said on <html>, and
// writer mode waits there.
let composer = null;
// The composer, and the boxes that say where its column stands across the
// window: the window itself, the column, and each box the column is laid
// out in, with whatever is laid out beside it (the right column, the
// navigation).
let watched = [];
// Heard before the frame is painted. A box that comes or goes is a change
// of size.
const composerWatch = new ResizeObserver((entries) => {
  centerWriter();
  if (entries.some(({ target }) => target === composer)) check();
});

function watchComposer() {
  // The page is asked of <html>, as the rules of features.css ask it. While
  // the settings are left alone there (see restore()) so is the page's
  // mark, and then no composer is looked for here.
  const found = root.getAttribute("data-xm-page") === "home" ? document.querySelector("main [data-media-upload-dropzone]") : null;
  const boxes = found ? [root, found] : [];
  for (let box = found?.closest("main"); box?.parentElement && !box.matches("[data-app-frame]"); box = box.parentElement) {
    boxes.push(...box.parentElement.children);
  }
  if (boxes.length !== watched.length || boxes.some((box, i) => box !== watched[i])) {
    composerWatch.disconnect();
    watched = boxes;
    for (const box of watched) composerWatch.observe(box);
  }
  composer = found;
  const away = !!composer && !composer.checkVisibility();
  if (away === root.hasAttribute("data-xm-composer")) return;
  if (away) root.setAttribute("data-xm-composer", "away");
  else root.removeAttribute("data-xm-composer");
  reading = null;
  centerWriter();
}

function composerShown() {
  return !!composer?.isConnected && !root.hasAttribute("data-xm-composer");
}

// Writer mode leaves the page laid out as it is, so the column stands
// wherever X has put it: beside the navigation, and beside the right column
// if there is one. How far that is from the middle of the window is measured
// here, and features.css moves the composer by as much. It is kept while
// writer mode is off too, so that it is right from writer mode's first
// frame.
function centerWriter() {
  const main = composerShown() ? composer.closest("main") : null;
  if (!main) return;
  const { left, width } = main.getBoundingClientRect();
  const shift = `${Math.round((root.clientWidth - width) / 2 - left)}px`;
  if (root.style.getPropertyValue("--xm-writer-shift") !== shift) root.style.setProperty("--xm-writer-shift", shift);
}

// Writer mode puts the timeline out of sight and leaves it laid out, with
// the page held where it stands, so the reader's place is not touched. A
// draft makes the composer taller, though, and moves the timeline down by as
// much. So the place is kept from when writer mode is turned on, and the
// page is put back by it when writer mode is turned off: see keepRows().
// Null when writer mode is not showing, or came to show some other way (the
// composer arrived, or came back).
let reading = null;

// A setting can change the height of what stands above a list (Home's tabs).
// The rows of X's lists are placed by X, each from the heights of the rows
// before it, and X keeps the reader's place when one of those changes.
// Neither X nor the browser does when the list itself is moved. So the rows
// in view are found before a setting is applied, with where each stands.
function rowsInView() {
  const rows = [];
  if (!window.scrollY) return rows;
  for (const row of document.querySelectorAll("main li[data-index]")) {
    const { top, bottom } = row.getBoundingClientRect();
    if (bottom > 0 && top < window.innerHeight) rows.push({ row, top });
  }
  return rows;
}

// Once the setting is applied, the page is moved by as much as the first of
// those rows has moved. A row that is gone or has no box (a rule of the
// reader's own can remove one) tells nothing, and the next one is asked.
function keepRows(rows) {
  const kept = rows.find(({ row }) => row.isConnected && row.checkVisibility());
  if (!kept) return;
  const moved = kept.row.getBoundingClientRect().top - kept.top;
  if (moved) window.scrollBy({ top: moved, behavior: "instant" });
}

function applyCustomCss() {
  let style = document.getElementById("xm-custom-css");
  if (!style) {
    style = document.createElement("style");
    style.id = "xm-custom-css";
    (document.head || root).appendChild(style);
  }
  if (style.textContent === settings.customCss) return false;
  style.textContent = settings.customCss;
  return true;
}

// X places its fixed bars (signed out, the one under the timeline) from
// where the timeline is, and measures that only when the window is resized
// or the timeline changes size. A setting can move the timeline without
// either, at once or over a short transition. So once a setting has changed
// the page, X is told to measure again on each frame the timeline has
// moved, until it has rested for a few.
let measuring = 0;
function remeasure() {
  cancelAnimationFrame(measuring);
  let place = "";
  let rested = 0;
  let frames = 0;
  const step = () => {
    const box = document.querySelector("[data-app-frame] main")?.getBoundingClientRect();
    const now = box ? `${box.left} ${box.width}` : "";
    if (now === place) {
      rested++;
    } else {
      place = now;
      rested = 0;
      window.dispatchEvent(new Event("resize"));
    }
    measuring = rested < 10 && ++frames < 120 ? requestAnimationFrame(step) : 0;
  };
  measuring = requestAnimationFrame(step);
}

// Home-only features (tabs, trends, writer mode) key off this attribute. It
// names the page in view, which the address alone does not: the composer,
// the photo viewer and Settings open as dialogs with addresses of their own
// while Home stays behind them. Home is known by its For you and Following
// tabs. The address answers first, before the page has drawn. The bare
// address is not Home: signed in it redirects there, and signed out it is
// the sign-in page.
let page = "";
// Not zero while the settings are left to whatever keeps taking them off
// <html>, and are only looked at once a second: see restore().
let looking = 0;
// `again` is for rewrite(), which writes it with the settings.
function trackPage(again) {
  const home = location.pathname === "/home" || document.querySelector("main [data-pinned-timeline]");
  const now = home ? "home" : "other";
  const moved = now !== page;
  if (moved) {
    page = now;
    reading = null;
  }
  // Written again whenever it is not there, as the settings are: see mark().
  // While they are left alone it is too, unless the page is another now.
  if (root.getAttribute("data-xm-page") !== page && (moved || again || !looking)) root.setAttribute("data-xm-page", page);
}

// X turns its own tooltips off wherever it believes the navigation is
// showing labels. Where this extension shows an icon alone anyway (every
// item with labels set to never, and the floating Post button), the
// browser's tooltip names it instead.
function nameRailItems() {
  const bare = settings.navLabels === "never";
  for (const item of document.querySelectorAll("[data-app-frame-nav] nav > :is(a, button), #sidebar-compose-post")) {
    const iconAlone = bare || (item.id === "sidebar-compose-post" && getComputedStyle(item).position === "fixed");
    const name = iconAlone && item.hasAttribute("data-trigger-disabled") ? item.getAttribute("aria-label") : "";
    if (name) {
      if (item.title !== name) item.title = name;
    } else if (item.title) {
      item.removeAttribute("title");
    }
  }
}

// Under a narrow window X's bar of tabs folds down to the tab in view as the
// page is scrolled, and its links are plain buttons while it does: they no
// longer say where they lead, which is what features.css hides them by. So
// while they are links, the tab of each hidden one is marked, and the mark
// stays through the fold. A link is hidden by a setting, or by a rule of the
// reader's own.
//
// Folded down to a hidden tab, the bar has nothing to show, which
// features.css can tell. Neither has it for the first frames of opening
// again, while the other tabs are back in use and still shut. How far a tab
// stands open is not something a rule can ask, so the bar is marked while
// none of the tabs it may show can be seen.
const barTabs = new WeakSet();
const barWaits = new WeakSet();
const barWatch = new ResizeObserver((entries) => {
  for (const bar of new Set(entries.map(({ target }) => target.parentElement))) {
    if (bar) markBar(bar);
  }
});

// A tab can be seen once it is open by half the width of its icon and has
// begun to show: X fades a tab in a little after it starts to open.
function markBar(bar, waited = 0) {
  let seen = false;
  let fading = false;
  for (const tab of bar.children) {
    if (!tab.matches("div:not([data-xm-hidden])") || tab.getBoundingClientRect().width < 12) continue;
    if (getComputedStyle(tab).opacity >= 0.1) seen = true;
    else fading = true;
  }
  // A tab that is open and still faded out changes no size as it fades in,
  // so it is looked at again on each frame, for as long as a fade can take.
  const wait = !seen && fading && waited < 30;
  bar.toggleAttribute("data-xm-empty", !seen && (wait || !fading));
  if (!wait || barWaits.has(bar)) return;
  barWaits.add(bar);
  requestAnimationFrame(() => {
    barWaits.delete(bar);
    if (bar.isConnected) markBar(bar, waited + 1);
  });
}

function markBarTabs() {
  for (const tab of document.querySelectorAll("nav[data-bottom-bar] > div")) {
    const link = tab.querySelector(":scope > a[href]");
    if (link) tab.toggleAttribute("data-xm-hidden", getComputedStyle(link).display === "none");
    if (barTabs.has(tab)) continue;
    barTabs.add(tab);
    barWatch.observe(tab);
  }
}

function setWriterMode(value) {
  chrome.storage.sync.set({ writerMode: value });
}

// A writer mode button in Home's composer, under the avatar. The toolbar's
// icon list folds whatever its row has no room for into a menu, so the
// button is placed by features.css and takes no room in that row. In the
// DOM it goes before the block that holds the text box and the toolbar,
// which keeps the Tab order left to right. Replies use the same composer,
// so this is limited to Home.
function addWriterButton() {
  if (root.getAttribute("data-xm-page") !== "home") return;
  const form = document.querySelector("main [data-media-upload-dropzone] form");
  if (!form || form.querySelector("#xm-writer-button")) return;
  const button = document.createElement("button");
  button.id = "xm-writer-button";
  button.type = "button";
  button.setAttribute("aria-label", "Writer mode");
  button.title = "Writer mode (Esc to exit)";
  button.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  button.addEventListener("click", () => {
    const on = settings.writerMode !== "on";
    setWriterMode(on ? "on" : "off");
    // Writer mode is for writing: the text box takes the keyboard. The page
    // stays where it is.
    if (on) form.querySelector("textarea")?.focus({ preventScroll: true });
  });
  const textarea = form.querySelector("textarea");
  let body = form.querySelector("[data-truncated-list]");
  while (body && body !== form && !body.contains(textarea)) body = body.parentElement;
  if (body && body !== form) body.before(button);
  else form.append(button);
}

// Whether a dialog, menu or picker of X's is showing. X keeps some of its
// menus in the page after they close, so being there is not enough.
function layerOpen() {
  for (const layer of document.querySelectorAll('[role="dialog"], [data-base-ui-portal] :is([role="menu"], [role="listbox"])')) {
    if (layer.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return true;
  }
  return false;
}

// Escape leaves writer mode, once X's own menus, pickers and dialogs are
// closed. Heard before X hears it, while whatever it will close is still
// open.
document.addEventListener(
  "keydown",
  (event) => {
    if (event.key !== "Escape" || event.isComposing || settings.writerMode !== "on") return;
    if (!composerShown() || layerOpen()) return;
    setWriterMode("off");
  },
  true
);

// chrome.storage answers after X starts painting. Apply the last known
// settings from a local copy first, so the layout does not flash.
const CACHE_KEY = "sifr-midnight-settings";

// Only what this version knows as a setting is kept. A copy written by an
// older version, and the browser's storage after an update, can still hold a
// setting that is gone.
function known(stored) {
  const kept = { ...XM_DEFAULTS };
  for (const key of Object.keys(kept)) {
    if (stored?.[key] !== undefined) kept[key] = stored[key];
  }
  return kept;
}

try {
  settings = known(JSON.parse(localStorage.getItem(CACHE_KEY) || "{}"));
} catch {}
apply();

// Written from X's app alone: another site at this address shares its
// storage.
function cache() {
  if (!applied) return;
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(settings));
  } catch {}
}

chrome.storage.sync.get(XM_DEFAULTS, (stored) => {
  settings = known(stored);
  if (apply()) remeasure();
  cache();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "sync") return;
  const stored = { ...settings };
  for (const [key, { newValue }] of Object.entries(changes)) stored[key] = newValue;
  settings = known(stored);
  if (apply()) remeasure();
  cache();
});

// X mutates the DOM constantly. Run the checks at most once per frame.
let queued = false;
function check() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    if (!mmxApp()) return;
    // The older frontend is known only once it has mounted, after the
    // settings were first applied.
    if (!applied) apply();
    trackPage();
    watchComposer();
    addWriterButton();
    nameRailItems();
    markBarTabs();
    mmxRecolor();
    mmxShadows();
  });
}
if (mmxApp()) trackPage();
new MutationObserver(() => {
  // Writer mode on a page that is still loading, or on the way back to
  // Home: the composer is found, watched and put in the middle as it
  // arrives, before the frame it arrives in is painted.
  if (settings.writerMode === "on" && !composer?.isConnected && mmxApp()) {
    trackPage();
    watchComposer();
    centerWriter();
  }
  check();
}).observe(root, { childList: true, subtree: true });
// X switches its tooltips with the window's width, without touching the DOM.
window.addEventListener("resize", check);

// <html> is X's own element. When X draws its page again from the top (it
// does after an error of its own, now and then while a page loads), it
// takes every attribute off <html> and puts back only its own: the settings
// go, with the style that holds the width and the font. So whenever an
// attribute of <html> changes, whatever is missing is written again, at
// once, before the frame is painted. Nothing else on the page has changed,
// so the reader's place is left alone. Should something take them off every
// time, it is left to win after RESTORES rounds, each within a second of
// the one before. From then on they are looked at once a second, whether or
// not an attribute has changed, and written once more if any is missing.
// The first look that finds them all there is the last: what took them off
// has stopped.
const RESTORES = 20;
let restores = 0;
let restoredAt = -Infinity;
// Returns whether any of them was missing.
function rewrite() {
  if (!mark()) return false;
  restoredAt = performance.now();
  trackPage(true);
  watchComposer();
  centerWriter();
  remeasure();
  return true;
}
function restore() {
  if (!applied || looking) return;
  if (performance.now() - restoredAt >= 1000) restores = 0;
  if (rewrite() && ++restores >= RESTORES) looking = setTimeout(look, 1000);
}
function look() {
  looking = rewrite() ? setTimeout(look, 1000) : 0;
  if (!looking) restores = 0;
}
new MutationObserver(restore).observe(root, { attributes: true });

// Lets background.js check for a newer version of the extension.
try {
  chrome.runtime.sendMessage("mmx-page-opened").catch(() => {});
} catch {}

// Stylesheets that finish loading without changing the DOM.
mmxRecolor();
document.addEventListener("DOMContentLoaded", mmxRecolor);
window.addEventListener("load", mmxRecolor);
