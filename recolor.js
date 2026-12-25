// X paints through design tokens, which midnight.css redefines. Four kinds
// of rule name a color outright instead, and a list of them would go stale:
//
// - The sign-in screens, Creator Studio and some cards inside pages (scores,
//   trends) come from a second system, marked jetfuel-style-root and jf-*.
//   Each of its colors is answered with the Midnight equivalent, chosen by
//   what the color is used for (surface, text or border) and how light it is.
// - A part of a page can bring a small stylesheet of its own (signed out,
//   the hint that taps the sign-in button). Its colors are answered the same
//   way.
// - A few stylesheets X loads with a page write a color into the class name,
//   as in .text-[#0890ff]. Only X's accents are answered there. The same
//   sheets carry a light and a dark value for each neutral, and answering
//   both would undo X's own choice between them.
// - X's older frontend, which still answers a few addresses (one that leads
//   nowhere and, signed out, the sign-in screen behind an old link), has no
//   tokens at all: each color is a class of its own, as in .r-1cvl2hr, or is
//   written onto the element. Both are answered like the second system's,
//   by which of its themes is showing.
//
// X's main stylesheet comes from another origin and cannot be read. It needs
// no answer: it holds the tokens.

// X's stylesheets also hold a light and a dark value for many colors and
// choose between them by the theme an element names: <html>, <body> in the
// older frontend, the top of each shadow root, and parts of a page given a
// theme of their own. X names light whenever the system's color scheme is
// light, and its light values are made for a white page: near-black
// headings, a black QR code. The palette is dark either way, so on X's app
// an element that names light is made to name dark. X writes a name only
// when its theme changes. Should something write light back onto an element
// every time, that element is left to it after MMX_ROUNDS rounds.
const MMX_ROUNDS = 50;
const MMX_NAMED = { attributes: true, attributeFilter: ["data-theme"], subtree: true };
// For each element made to name dark: when, and how many times running with
// less than a second since the time before.
const mmxThemeFights = new WeakMap();

// X's app, in either of its frontends: the current one marks <html>, and the
// older one is known by where it mounts. Anything else at this address (the
// legal pages) is another site, and is left as X serves it.
function mmxApp() {
  return document.documentElement.hasAttribute("data-app-env") || !!document.querySelector("body > #react-root");
}

// `scope` is the document or one of its shadow roots.
function mmxKeepDark(scope = document) {
  if (!mmxApp()) return;
  for (const element of scope.querySelectorAll('[data-theme="light"]')) {
    const fight = mmxThemeFights.get(element) || { at: -Infinity, rounds: 0 };
    if (fight.rounds > MMX_ROUNDS) continue;
    const now = performance.now();
    fight.rounds = now - fight.at < 1000 ? fight.rounds + 1 : 1;
    fight.at = now;
    mmxThemeFights.set(element, fight);
    if (fight.rounds <= MMX_ROUNDS) element.setAttribute("data-theme", "dark");
  }
}

// Hears a name written in place. One that arrives with a new element is
// found by mmxRecolor(), or by mmxAdopt() in a shadow root.
const mmxThemeWatch = new MutationObserver((records) => {
  for (const scope of new Set(records.map((record) => record.target.getRootNode()))) mmxKeepDark(scope);
});
mmxThemeWatch.observe(document, MMX_NAMED);
mmxKeepDark();

const MMX_SURFACE = new Set(["background-color", "--jf-bg-color", "--bg-gradient-from", "--bg-gradient-to", "--background", "--accent", "--muted", "--tw-gradient-from", "--tw-gradient-via", "--tw-gradient-to"]);
const MMX_TEXT = new Set(["color", "-webkit-text-fill-color", "caret-color", "fill", "stroke", "--jf-text-color", "--foreground"]);
const MMX_BORDER = new Set(["border-top-color", "border-right-color", "border-bottom-color", "border-left-color", "outline-color", "--jf-border-color", "--border", "--tw-ring-color"]);

// The page color of the older frontend's themes: lights out, dim and light.
const MMX_PAGE = new Set(["0,0,0", "21,32,43", "255,255,255"]);

const MMX_ACCENTS = new Set(["link", "like", "danger", "repost"]);
// The accents the palette holds a hovered shade of.
const MMX_HOVERS = new Set(["link", "like", "danger"]);
// What a filled button is answered with: at rest, hovered, pressed and off.
const MMX_FILLS = new Set(["text", "text-hover", "text-pressed", "faint"]);
// How light an accent is before it counts as a tint of it, mixed with white.
// X's accents at rest are about half as light as white.
const MMX_TINT = 0.65;

const MMX_COLOR = /^(?:rgba?\(\s*(\d+)\s*[, ]\s*(\d+)\s*[, ]\s*(\d+)\s*(?:[,/]\s*(.+?)\s*)?\)|#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8}))$/i;

// Chrome writes a color that carries an opacity step, as in
// .bg-[#0890ff]/12, back as oklab(). A component can be in exponent form or
// the word none, which counts as zero.
const MMX_NUMBER = "(-?[\\d.]+(?:e[-+]?\\d+)?|none)";
// An opacity written out: a number or a percentage, with a sign or an
// exponent or neither.
const MMX_AMOUNT = /^[-+]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[-+]?\d+)?(%?)$/i;
// A variable with something to fall back to, which can be a variable too.
const MMX_FALLBACK = /^(var\(\s*--[^,()\s]+\s*,\s*)(.+?)(\s*\))$/;
const MMX_OKLAB = new RegExp(`^oklab\\(\\s*${MMX_NUMBER}(%?)\\s+${MMX_NUMBER}\\s+${MMX_NUMBER}\\s*(?:/\\s*(${MMX_NUMBER}%?))?\\s*\\)$`, "i");

function mmxOklab(match) {
  const number = (text) => parseFloat(text) || 0;
  const l = match[2] ? number(match[1]) / 100 : number(match[1]);
  const a = number(match[3]);
  const b = number(match[4]);
  const lms = [l + 0.3963377774 * a + 0.2158037573 * b, l - 0.1055613458 * a - 0.0638541728 * b, l - 0.0894841775 * a - 1.291485548 * b].map((v) => v ** 3);
  const linear = [
    4.0767416621 * lms[0] - 3.3077115913 * lms[1] + 0.2309699292 * lms[2],
    -1.2684380046 * lms[0] + 2.6097574011 * lms[1] - 0.3413193965 * lms[2],
    -0.0041960863 * lms[0] - 0.7034186147 * lms[1] + 1.707614701 * lms[2],
  ];
  const rgb = linear.map((v) => Math.round(255 * Math.min(1, Math.max(0, v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055))));
  const alpha = match[5] ? String(match[5].endsWith("%") ? number(match[5]) / 100 : number(match[5])) : "";
  return { rgb, alpha };
}

// Any other way of writing a color (a name such as gray, a system color,
// light-dark()) is put to the page as a rule on this script's own stylesheet
// and read back computed, which is the color the page would paint: a system
// color follows the color scheme. A value that follows the element instead
// (currentcolor, inherit) has no color of its own.
const MMX_FOLLOWS = /currentcolor|var\(|^(?:inherit|initial|unset|revert|revert-layer)$/i;
const mmxNamed = new Map();
let mmxInk;

function mmxResolve(value) {
  if (mmxNamed.has(value)) return mmxNamed.get(value);
  let color = null;
  if (/^[a-z]/i.test(value) && !MMX_FOLLOWS.test(value)) {
    const probe = mmxSheet();
    const index = probe.sheet.insertRule("#xm-recolor{}", probe.sheet.cssRules.length);
    const style = probe.sheet.cssRules[index].style;
    style.setProperty("color", value, "important");
    // Anything that is not a color is refused and leaves the rule empty.
    if (style.color) color = getComputedStyle(probe).color;
    probe.sheet.deleteRule(index);
    if (color && !MMX_COLOR.test(color) && !MMX_OKLAB.test(color)) color = mmxCanvas(color);
  }
  mmxNamed.set(value, color);
  return color;
}

// Some notations stay as written when computed (oklch(), color()). A canvas
// paints the color and hands back the pixel. It keeps the color it had when
// handed one it cannot read.
function mmxCanvas(value) {
  try {
    mmxInk ||= new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true });
    mmxInk.clearRect(0, 0, 1, 1);
    mmxInk.fillStyle = "#010203";
    mmxInk.fillStyle = value;
    if (mmxInk.fillStyle === "#010203") return null;
    mmxInk.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = mmxInk.getImageData(0, 0, 1, 1).data;
    return `rgba(${r}, ${g}, ${b}, ${+(a / 255).toFixed(3)})`;
  } catch {
    return null;
  }
}

function mmxParse(value, resolved) {
  value = value.trim();
  const oklab = MMX_OKLAB.exec(value);
  if (oklab) return mmxOklab(oklab);
  const match = MMX_COLOR.exec(value);
  if (!match) {
    const color = resolved ? null : mmxResolve(value);
    return color ? mmxParse(color, true) : null;
  }
  if (match[5]) {
    // Three or four digits are short for six or eight; the last pair of
    // eight is the opacity.
    const hex = match[5].length <= 4 ? match[5].replace(/./g, "$&$&") : match[5];
    const alpha = hex.length === 8 ? String(+(parseInt(hex.slice(6), 16) / 255).toFixed(3)) : "";
    return { rgb: [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)), alpha };
  }
  return { rgb: [+match[1], +match[2], +match[3]], alpha: mmxAlpha(match[4] || "") };
}

// An opacity that is written out, as a number from 0 to 1: the browser holds
// one to that range, and the word none counts as zero. NaN for anything
// else.
function mmxAmount(written) {
  if (/^none$/i.test(written)) return 0;
  const amount = MMX_AMOUNT.exec(written);
  return amount ? Math.min(1, Math.max(0, parseFloat(written) / (amount[1] ? 100 : 1))) : NaN;
}

// An opacity as it is kept, and written into an answer: its number where it
// is written out. A variable of X's is kept as written, with what it falls
// back to kept the same way.
function mmxAlpha(written) {
  const amount = mmxAmount(written);
  if (!Number.isNaN(amount)) return String(amount);
  const fallback = MMX_FALLBACK.exec(written);
  return fallback ? fallback[1] + mmxAlpha(fallback[2]) + fallback[3] : written;
}

// An opacity as a number: 1 where no opacity is written. One written as a
// variable counts as what the variable falls back to. With nothing to fall
// back to it is not known, and is no number: a choice that hangs on it is
// not made.
function mmxOpacity(alpha) {
  if (!alpha) return 1;
  const fallback = MMX_FALLBACK.exec(alpha);
  return fallback ? mmxOpacity(fallback[2]) : mmxAmount(alpha);
}

function mmxHsl([r, g, b]) {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  const l = (max + min) / 2;
  const d = max - min;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  let h;
  if (max === r / 255) h = ((g - b) / 255 / d) % 6;
  else if (max === g / 255) h = (b - r) / 255 / d + 2;
  else h = (r - g) / 255 / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}

// X's blue, pink, red and green, as the name of a --mmx-* token. Null for
// any other color.
function mmxAccent(rgb) {
  const [h, s, l] = mmxHsl(rgb);
  if (s <= 0.45 || l <= 0.2 || l >= 0.9) return null;
  if (h >= 185 && h <= 255) return "link";
  if (h >= 300 && h < 345) return "like";
  if (h >= 345 || h <= 20) return "danger";
  if (h >= 120 && h < 185) return "repost";
  return null;
}

// Returns the name of a --mmx-* token, or null to leave the color alone.
// `theme` is given for the older frontend alone: "dark" or "light",
// whichever of X's themes is showing. The same near-white is a filled
// button in a dark theme and the page in the light one.
function mmxToken(role, rgb, theme, alpha) {
  const [, s, l] = mmxHsl(rgb);
  if (s > 0.45 && l > 0.2 && l < 0.9) {
    // Another saturated color: an accent with no Midnight equivalent.
    const accent = mmxAccent(rgb);
    // The older frontend darkens a filled accent when it is hovered or
    // pressed. X's accents at rest are all lighter than this.
    if (theme && role === "surface" && l < 0.5 && alpha >= 0.9 && MMX_HOVERS.has(accent)) return `${accent}-hover`;
    return accent;
  }
  if (role === "border") return "line";
  if (role === "text") {
    if (l > 0.8) return "text";
    if (theme === "light") return l >= 0.25 ? "muted" : "text";
    if (l > 0.4) return "muted";
    if (l > 0.25) return "faint";
    // Near-black text in a dark theme is the label on a light fill.
    return "on-accent";
  }
  if (theme) {
    // What a fill is there for hangs on how much of the page it lets
    // through. One whose opacity is not known is left as X wrote it.
    if (Number.isNaN(alpha)) return null;
    const light = theme === "light";
    // A faint black or white is a hover wash. On navy it has to lighten.
    if (alpha < 0.25) return "text";
    // A fill that lets about half of the page through, and is not the
    // theme's own light, is the mask behind a dialog: black or gray in the
    // light theme, black or blue-gray in the dark ones. It is there to dim
    // the page, which on navy only the palette's shadow does.
    if (alpha < 0.6 && l < (light ? 0.8 : 0.5)) return "shade";
    // The page: white in the light theme, black or dim navy in the dark
    // ones. The other theme's page color is a fill like any other.
    if (MMX_PAGE.has(rgb.join(",")) && light === l > 0.5) return "surface";
    // How far the fill stands from the page: the light theme counts down
    // from white as the dark ones count up from black. A dark fill that lets
    // the page show through is a shade drawn over it in any theme, and stays
    // dark.
    const depth = light && (l > 0.5 || alpha >= 0.9) ? 1 - l : l;
    // One step from the page: one step above the panel it sits in.
    if (depth < 0.22) return "lift";
    if (depth < 0.32) return "hover";
    if (depth < 0.6) return "line";
    // A fill from the far end is a filled button: off, pressed, hovered or
    // at rest.
    if (depth < 0.66) return "faint";
    if (depth < 0.8) return "text-pressed";
    return depth < 0.9 ? "text-hover" : "text";
  }
  if (l < 0.07) return "base";
  if (l < 0.14) return "raised";
  if (l < 0.21) return "glow";
  if (l < 0.32) return "hover";
  if (l < 0.55) return "line";
  if (l < 0.78) return "faint";
  return l < 0.93 ? "text-hover" : "text";
}

function mmxRole(property) {
  if (MMX_SURFACE.has(property)) return "surface";
  if (MMX_TEXT.has(property)) return "text";
  if (MMX_BORDER.has(property)) return "border";
  return null;
}

// `label` is given for text. X's white is a label, and the fill under it
// says which color it takes: --mmx-label is the dark one inside a light
// fill (see mmxLabel(), and midnight.css for the accent fills of X's main
// stylesheet), and is not set anywhere else.
function mmxValue(token, alpha, label) {
  // The mask behind a dialog, as dark as X's own in the current frontend
  // (--x-overlay-normal in midnight.css) at the opacity X gave it.
  if (token === "shade") return `rgb(var(--mmx-shadow) / ${alpha})`;
  // In the older frontend a page-colored layer takes the surface of the
  // panel it sits in, and a layer one step above the page one step above
  // that panel. midnight.css names both on its floating panels.
  const color =
    token === "surface"
      ? "var(--mmx-surface, var(--mmx-base))"
      : token === "lift"
        ? "var(--mmx-lift, var(--mmx-raised))"
        : token === "text" && label
          ? "var(--mmx-label, var(--mmx-text))"
          : `var(--mmx-${token})`;
  if (!alpha || parseFloat(alpha) === 1) return color;
  // Keep X's own opacity, which is often a variable.
  return `color-mix(in srgb, ${color} calc(${alpha} * 100%), transparent)`;
}

// "all" for the second system's rules, "accent" for a color written into a
// class name, "old" for the older frontend's one-class rules, null for
// everything else.
function mmxScope(selector) {
  if (selector.includes("jetfuel-style-root") || selector.includes(".jf-")) return "all";
  if (/\\\[\\?(#|rgba?\\?\()/.test(selector)) return "accent";
  if (mmxTheme && /^\.r-[a-z0-9]+(:{1,2}[a-z-]+)?$/.test(selector)) return "old";
  return null;
}

// The older frontend is known by where it mounts. X writes its theme's page
// color on <body>. Until it does, a dark theme, the default, is assumed.
function mmxOldTheme() {
  if (!document.querySelector("body > #react-root")) return "";
  const color = mmxParse(document.body.style.backgroundColor || "");
  if (color) return mmxHsl(color.rgb)[2] < 0.5 ? "dark" : "light";
  return document.documentElement.style.colorScheme === "light" ? "light" : "dark";
}

// A color written out. Its opacity can be a variable, with brackets of its
// own.
const MMX_RGB = "rgba?\\((?:[^()]|\\([^()]*\\))*\\)";
const MMX_LITERAL = new RegExp(`${MMX_RGB}|#[0-9a-f]{3,8}\\b`, "gi");

// A shadow's layers: the commas between them, not those inside a color.
function mmxLayers(value) {
  const layers = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < value.length; i++) {
    if (value[i] === "(") depth++;
    else if (value[i] === ")") depth--;
    else if (value[i] === "," && !depth) {
      layers.push(value.slice(start, i));
      start = i + 1;
    }
  }
  layers.push(value.slice(start));
  return layers;
}

// A length in pixels. X writes pixels; a part of a page can write another
// unit, and a font size of 16 pixels is assumed for those that follow it.
// Null for a length that cannot be told from how it is written (calc()).
const MMX_UNITS = { "": 1, px: 1, rem: 16, em: 16, pt: 4 / 3 };

function mmxPixels(length) {
  const match = /^(-?(?:\d+\.?\d*|\.\d+))([a-z]*)$/i.exec(length);
  const unit = match && MMX_UNITS[match[2].toLowerCase()];
  return unit ? parseFloat(match[1]) * unit : null;
}

// A layer with no blur that reaches a few pixels at most is no shadow but a
// line. Drawn all the way round the box it is a ring, as wide as it spreads
// (a border, or the older frontend's keyboard focus ring). Set off to one
// side it is an edge (a highlight, a border along one side), and its width
// is given as 0. Null for a shadow.
function mmxRing(layer) {
  const lengths = layer.replace(MMX_LITERAL, " ").replace(/\binset\b/i, " ").trim().split(/\s+/).map(mmxPixels);
  if (lengths.length < 2 || lengths.length > 4 || lengths.includes(null)) return null;
  const [x, y, blur = 0, spread = 0] = lengths;
  const reach = Math.max(Math.abs(x), Math.abs(y), spread);
  if (blur || !reach || reach > 8) return null;
  return { width: x || y ? 0 : spread };
}

// The color of such a line, by how far it stands from the page it is drawn
// on: the page's own color is a gap, a color close to it a border, and one
// far from it is there to be seen.
function mmxLine(rgb, theme) {
  const l = mmxHsl(rgb)[2];
  const depth = theme === "light" ? 1 - l : l;
  if (theme && depth < 0.5 && MMX_PAGE.has(rgb.join(","))) return "surface";
  if (depth < 0.3) return "line";
  return depth < 0.6 ? "faint" : "text";
}

// A shadow's colors, answered one by one: an accent takes the palette's
// accent, a neutral line its color as a line, and anything else neutral the
// palette's dark shadow.
function mmxShadow(value, theme) {
  let changed = false;
  const layers = mmxLayers(value).map((layer) => {
    const ring = mmxRing(layer);
    return layer.replace(MMX_LITERAL, (literal) => {
      const color = mmxParse(literal);
      if (!color) return literal;
      changed = true;
      const l = mmxHsl(color.rgb)[2];
      let token = mmxAccent(color.rgb);
      // An edge that is dark and lets the page through is a shadow with a
      // hard edge, in any theme, and not a line. So is a dark one whose
      // opacity is not known.
      if (!token && ring && (ring.width || mmxOpacity(color.alpha) >= 0.6 || l >= 0.5)) token = mmxLine(color.rgb, theme);
      // A ring two pixels wide or more is there to be seen: it shows where
      // the keyboard is. X draws it fainter in its light theme than in its
      // dark ones, and the page is navy under both, so it takes one color.
      if (ring?.width >= 2 && token === "faint") token = "text";
      // X rings a filled accent button in a tint of the accent, lighter than
      // any fill of it. The palette's accents are that light themselves, so
      // the tint takes the text color, which stands apart from them.
      if (ring && MMX_ACCENTS.has(token) && l > MMX_TINT) token = "text";
      if (token) return mmxValue(token, color.alpha);
      return `rgb(var(--mmx-shadow) / ${color.alpha || 1})`;
    });
  });
  return changed ? layers.join(",") : "";
}

// Whether the older frontend's label on a fill has to turn navy. On a solid
// accent its white label cannot be read against the palette's soft accents.
// And the light theme's filled button is dark with a white label, where the
// palette's is light.
function mmxRelabel(role, token, color, theme) {
  if (role !== "surface" || !(mmxOpacity(color.alpha) >= 0.9)) return false;
  if (MMX_ACCENTS.has(token.replace(/-hover$/, ""))) return true;
  return theme === "light" && MMX_FILLS.has(token) && mmxHsl(color.rgb)[2] < 0.5;
}

// A shorthand written with var() leaves its longhands empty. The color of
// one is then read from the shorthand that holds it: the four borders', one
// side's, or the whole border's. A shorthand that holds more than colors
// has to name one color, among its other parts, for it to be told. The
// colors of a gradient are its own, and a background that holds one names
// none. Quoted text and an address name no color, whatever they hold.
function mmxHeld(style, longhand) {
  const value = style.getPropertyValue(longhand);
  if (value) return value;
  const side = /^border-(top|right|bottom|left)-color$/.exec(longhand);
  const shorthands = side ? ["border-color", `border-${side[1]}`, "border"] : longhand === "outline-color" ? ["outline"] : longhand === "background-color" ? ["background"] : [];
  for (const shorthand of shorthands) {
    const held = style.getPropertyValue(shorthand);
    if (!held) continue;
    if (shorthand === "border-color") return held;
    const parts = held.replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, " ").replace(/url\((?:[^)\\]|\\.)*\)/gi, " ");
    if (/gradient\(/i.test(parts)) return "";
    const literals = parts.match(MMX_LITERAL);
    return !literals ? held : literals.length === 1 ? literals[0] : "";
  }
  return "";
}

// Whether a color is one that cannot be seen at all.
function mmxClear(value) {
  const color = mmxParse(value);
  return !!color && mmxOpacity(color.alpha) < 0.02;
}

// The answer to one color of X's, with the token it takes and the color it
// was read from. Null for a color that is left as X wrote it.
function mmxRead(value, role, scope, theme) {
  const color = mmxParse(value);
  if (!color || mmxOpacity(color.alpha) < 0.02) return null;
  const token = scope === "accent" ? mmxAccent(color.rgb) : mmxToken(role, color.rgb, theme, mmxOpacity(color.alpha));
  return token ? { token, color, value: mmxValue(token, color.alpha, role === "text") } : null;
}

// What the second system's stylesheets declare each of their variables to
// be, as it ends up: a color that is answered is kept as its answer. A
// variable can be given several values: one for each theme.
const mmxDeclared = new Map();

function mmxDeclare(rules, own) {
  for (const rule of rules) {
    if (rule.style && rule.selectorText) {
      if (!own && mmxScope(rule.selectorText) !== "all") continue;
      for (const name of rule.style) {
        if (!name.startsWith("--")) continue;
        const value = rule.style.getPropertyValue(name).trim();
        if (!value) continue;
        const role = mmxRole(name);
        if (!mmxDeclared.has(name)) mmxDeclared.set(name, new Set());
        mmxDeclared.get(name).add((role && mmxRead(value, role, "all", "")?.value) || value);
      }
    } else if (rule.cssRules) {
      mmxDeclare(rule.cssRules, own);
    }
  }
}

// What a variable comes to on this script's own stylesheet element. It
// takes the palette from <html>, X's tokens with it, and midnight.css
// declares the second system's tokens on it as on that system's own
// elements. Empty for a variable that is declared further in.
let mmxLive;

function mmxPalette(name) {
  mmxLive ||= getComputedStyle(mmxSheet());
  return mmxLive.getPropertyValue(name).trim();
}

// A value with its variables followed: to what the rule itself declares one
// to be, else to what the palette makes of it, else to each value a
// stylesheet declares for it, else to what the value falls back to. Every
// way it can come out is returned. Null when a variable is left with none
// of the four, or the ways are too many.
function mmxPlain(value, style, depth = 0) {
  const at = value.indexOf("var(");
  if (at < 0) return [value];
  let end = at + 4;
  let open = 1;
  for (; open && end < value.length; end++) {
    if (value[end] === "(") open++;
    else if (value[end] === ")") open--;
  }
  const inside = value.slice(at + 4, end - 1);
  const comma = inside.indexOf(",");
  const name = (comma < 0 ? inside : inside.slice(0, comma)).trim();
  const known = style.getPropertyValue(name).trim() || mmxPalette(name);
  const options = known ? [known] : mmxDeclared.has(name) ? [...mmxDeclared.get(name)] : comma < 0 ? [] : [inside.slice(comma + 1).trim()];
  if (open || !options.length || depth > 8) return null;
  const plain = [];
  for (const option of options) {
    const ways = mmxPlain(value.slice(0, at) + option + value.slice(end), style, depth + 1);
    if (!ways || plain.length + ways.length > 16) return null;
    plain.push(...ways);
  }
  return plain;
}

// How light a color is, from 0 to 1, as contrast is worked out.
function mmxLuminance(rgb) {
  const [r, g, b] = rgb.map((channel) => (channel / 255 <= 0.04045 ? channel / 255 / 12.92 : ((channel / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// Which label can be read on a fill: "dark" or "light", whichever of the
// palette's two stands out more from it. `value` is the fill as it ends up:
// its answer, or the color X wrote where that is left. Variables are
// followed, and a fill written through them counts as what every way they
// can come out agrees on. A fill that lets what is under it through says
// nothing, unless it is a dark one that hides half of it or more: a scrim
// over a picture, there for a light label. Null for no fill, and for one
// that says nothing or cannot be told.
function mmxLabel(value, style) {
  let label = null;
  for (const plain of (value && mmxPlain(value, style)) || []) {
    const color = mmxParse(plain);
    const opacity = color ? mmxOpacity(color.alpha) : NaN;
    if (!(opacity >= 0.5)) return null;
    const [fill, dark, light] = [color.rgb, mmxParse(mmxPalette("--mmx-on-accent")).rgb, mmxParse(mmxPalette("--mmx-text")).rgb].map((rgb) => mmxLuminance(rgb) + 0.05);
    const reads = fill / dark > light / fill ? "dark" : "light";
    if ((opacity < 0.9 && reads === "dark") || (label && label !== reads)) return null;
    label = reads;
  }
  return label;
}

// `own` is given for a rule from a stylesheet a part of the page brought
// with it.
function mmxAnswer(rule, own) {
  const scope = own ? "all" : mmxScope(rule.selectorText);
  if (!scope) return "";
  const theme = scope === "old" ? mmxTheme : "";
  let declarations = "";
  let filled = false;
  let fill = "";
  if (scope !== "accent") {
    const shadow = rule.style.getPropertyValue("box-shadow");
    if (shadow && shadow !== "none") {
      const answer = mmxShadow(shadow, theme);
      if (answer) declarations += `box-shadow:${answer} !important;`;
    }
  }
  for (const longhand of rule.style) {
    const role = mmxRole(longhand);
    if (!role) continue;
    const held = mmxHeld(rule.style, longhand);
    // midnight.css gives every field its caret, whatever X's rules say of
    // it. One that X has made clear is hidden on purpose (a code, whose
    // digits X draws itself), so --mmx-caret says which this rule makes it,
    // and X's own order among its rules decides, as it did for the caret.
    if (longhand === "caret-color") declarations += `--mmx-caret:${mmxClear(held) ? "transparent" : "initial"} !important;`;
    const read = mmxRead(held, role, scope, theme);
    if (!read) continue;
    declarations += `${longhand}:${read.value} !important;`;
    if (longhand === "background-color") fill = read.value;
    if (scope === "old" && mmxRelabel(role, read.token, read.color, theme)) filled = true;
  }
  // midnight.css makes selected text the dark label, for the accent it puts
  // under it. A selection that X gives a fill of its own, and no color, keeps
  // the text as it is, unless that fill is one the dark label reads on: X's
  // is a tint that lets the text show, or no fill at all, where the text is
  // clear and X draws it itself.
  if (rule.selectorText.split(",").every((part) => /::selection\s*$/.test(part))) {
    const named = fill || mmxHeld(rule.style, "background-color");
    if (named && !rule.style.getPropertyValue("color") && mmxLabel(named, rule.style) !== "dark") declarations += "color:currentcolor !important;";
  }
  // The second system's labels are X's white, written on the label or on
  // the fill, and its fills are as often written through variables. So the
  // fill says which color a label takes, for itself and for all it holds:
  // the dark one on a light fill (an accent, as on gold), and the light one
  // again on a dark fill inside it.
  if (scope === "all" && !rule.selectorText.includes("::")) {
    const label = mmxLabel(fill || mmxHeld(rule.style, "background-color"), rule.style);
    if (label) declarations += `--mmx-label:${label === "dark" ? "var(--mmx-on-accent)" : "initial"} !important;`;
  }
  if (!declarations) return "";
  let css = `${rule.selectorText}{${declarations}}`;
  // In the older frontend the label is navy by a rule of its own: the fill's
  // own text and whatever it holds. The rule is written to outrank the
  // answer to a color written on the label itself.
  if (filled && !rule.selectorText.includes("::")) css += `html #react-root :is(${rule.selectorText}, ${rule.selectorText} *){color:var(--mmx-on-accent) !important;}`;
  return css;
}

// The older frontend also writes colors onto elements, where no rule of X's
// names them. Each one found is answered by a rule that matches the way it
// is written, so the answer follows it to every element that carries it.
const MMX_WRITTEN = new RegExp(`(?:^|;)\\s*(((?:background-|border-(?:(?:top|right|bottom|left)-)?|outline-|caret-)?color|fill|stroke)\\s*:\\s*(${MMX_RGB}|#[0-9a-f]{3,8}\\b))`, "gi");
const mmxWrittenSeen = new Set();

function mmxWritten(elements, out) {
  for (const element of elements) {
    for (const [, written, property, literal] of (element.getAttribute("style") || "").matchAll(MMX_WRITTEN)) {
      if (mmxWrittenSeen.has(written)) continue;
      mmxWrittenSeen.add(written);
      const name = property.toLowerCase();
      const role = mmxRole(name === "border-color" ? "border-top-color" : name);
      const read = role && mmxRead(literal, role, "old", mmxTheme);
      if (!read) continue;
      // Found where a declaration starts: "color: ..." is also how
      // "background-color: ..." ends.
      const selector = `#react-root :is([style^="${written}"], [style*="; ${written}"], [style*=";${written}"])`;
      out.push(`${selector}{${property}:${read.value} !important;}`);
      // As with a class: the text on such a fill is navy, whatever color is
      // written on it.
      if (mmxRelabel(role, read.token, read.color, mmxTheme)) out.push(`html :is(${selector}, ${selector} *){color:var(--mmx-on-accent) !important;}`);
    }
  }
}

// A drawing names its colors in attributes of their own. Its grays are
// answered the same way, a fill as a surface and a stroke as a line. Its
// colors are the drawing's own (a logo, a gold badge) and stay.
const MMX_DRAWN = ["fill", "stroke", "stop-color"];
const mmxDrawnSeen = new Set();

function mmxDrawn(elements, out) {
  for (const element of elements) {
    for (const attribute of MMX_DRAWN) {
      const literal = element.getAttribute(attribute);
      const drawn = `${attribute}="${literal}"`;
      if (!literal || mmxDrawnSeen.has(drawn)) continue;
      mmxDrawnSeen.add(drawn);
      const color = mmxParse(literal);
      if (!color || mmxOpacity(color.alpha) < 0.02 || /["\\\]]/.test(literal)) continue;
      const [, s, l] = mmxHsl(color.rgb);
      if (s > 0.45 && l > 0.2 && l < 0.9) continue;
      const token = attribute === "stroke" ? mmxLine(color.rgb, mmxTheme) : mmxToken("surface", color.rgb, mmxTheme, mmxOpacity(color.alpha));
      if (!token) continue;
      out.push(`#react-root svg [${drawn}]{${attribute}:${mmxValue(token, color.alpha)} !important;}`);
    }
  }
}

// The current frontend's drawings name some colors in a class, as in
// dark:stroke-[#222222], whose rule is in X's main stylesheet and cannot be
// read. The class says all that the rule does, so it is answered from the
// class: the value for the dark theme alone, the one X's app is made to
// show. Each drawing is read once.
const MMX_DRAWN_CLASS = /^dark:(?:(fill|stroke)-\[([^\]]+)\]|\[(fill|stroke|stop-color):([^\]]+)\])$/;
let mmxDrawings = new WeakSet();

function mmxDrawnClasses(out) {
  for (const drawing of document.getElementsByTagName("svg")) {
    if (mmxDrawings.has(drawing)) continue;
    mmxDrawings.add(drawing);
    for (const element of [drawing, ...drawing.querySelectorAll('[class*="dark:"]')]) {
      for (const name of element.classList) {
        const match = MMX_DRAWN_CLASS.exec(name);
        if (!match || mmxDrawnSeen.has(name)) continue;
        mmxDrawnSeen.add(name);
        const property = match[1] || match[3];
        // A class has no spaces, and stands an underscore in for each.
        const color = mmxParse((match[2] || match[4]).replace(/_/g, " "));
        if (!color || mmxOpacity(color.alpha) < 0.02) continue;
        const [, s, l] = mmxHsl(color.rgb);
        if (s > 0.45 && l > 0.2 && l < 0.9) continue;
        const token = property === "stroke" ? mmxLine(color.rgb, "") : mmxToken("surface", color.rgb, "", mmxOpacity(color.alpha));
        out.push(`:is(svg, svg *).${CSS.escape(name)}{${property}:${mmxValue(token, color.alpha)} !important;}`);
      }
    }
  }
}

// The older frontend fades from one color to the next. An answer that comes
// after an element was first styled would be faded to, from X's own color,
// and so would the answers of another theme, which take the place of the ones
// written so far (`fresh`). Its fades are held for as long as it takes the
// answers to be taken up.
function mmxWrite(out, fresh) {
  if (!out.length && !(fresh && mmxOutput?.textContent)) return;
  const sheet = mmxSheet();
  if (mmxTheme) {
    mmxHold ||= Object.assign(document.createElement("style"), { textContent: "#react-root *,#react-root ::before,#react-root ::after{transition:none !important;}" });
    document.documentElement.appendChild(mmxHold);
  }
  if (fresh) sheet.textContent = "";
  if (out.length) sheet.append(out.join("\n") + "\n");
  if (!mmxTheme) return;
  // Asking for a size has every element styled again, here and now.
  document.documentElement.getBoundingClientRect();
  mmxHold.remove();
}

let mmxHold;
let mmxSeen = new WeakSet();
let mmxRuleCount = -1;
let mmxTheme = "";
let mmxOutput;
let mmxWatch;
let mmxSoon = 0;

// The stylesheet the answers are written to, in the page.
function mmxSheet() {
  if (!mmxOutput) {
    mmxOutput = document.createElement("style");
    mmxOutput.id = "xm-recolor";
  }
  if (!mmxOutput.isConnected) document.documentElement.appendChild(mmxOutput);
  return mmxOutput;
}

function mmxWalk(rules, wrap, out, own) {
  for (const rule of rules) {
    if (mmxSeen.has(rule)) continue;
    if (rule.style && rule.selectorText) {
      mmxSeen.add(rule);
      const css = mmxAnswer(rule, own);
      if (css) out.push(wrap(css));
    } else if (rule.cssRules) {
      const condition = rule instanceof CSSMediaRule ? `@media ${rule.conditionText}` : rule instanceof CSSSupportsRule ? `@supports ${rule.conditionText}` : "";
      mmxWalk(rule.cssRules, condition ? (css) => wrap(`${condition}{${css}}`) : wrap, out, own);
    }
  }
}

// A stylesheet that a part of the page brought with it. React moves such a
// <style> to the head and keeps the name it was given in data-href.
function mmxOwn(sheet) {
  return sheet.ownerNode instanceof HTMLStyleElement && sheet.ownerNode.hasAttribute("data-href");
}

// Called from features.js whenever the page changes. X adds stylesheets and
// rules as new screens load, so the total is compared first and the sheets
// are only read when it has moved.
function mmxRecolor() {
  if (!mmxApp()) return;
  // A theme named by an element that has just arrived. The older frontend
  // is itself only known once it has mounted, after X has named its theme.
  mmxKeepDark();
  // What the older frontend's colors mean depends on which of its themes is
  // showing, so a change of theme starts over. So does its arrival: until
  // it mounts, the page is not yet known to be X's app and has no color
  // scheme of the palette's to read a system color by.
  const theme = mmxOldTheme();
  // The answers written so far stay in place until the new ones are ready.
  const fresh = theme !== mmxTheme;
  if (fresh) {
    mmxTheme = theme;
    mmxSeen = new WeakSet();
    mmxDrawings = new WeakSet();
    mmxWrittenSeen.clear();
    mmxDrawnSeen.clear();
    mmxNamed.clear();
    mmxDeclared.clear();
    mmxRuleCount = -1;
  }
  const out = [];
  if (theme) {
    mmxWritten(document.querySelectorAll("#react-root [style]"), out);
    mmxDrawn(document.querySelectorAll("#react-root svg :is([fill], [stroke], [stop-color])"), out);
    // A hovered or pressed button is a change of its style or of its
    // class, which the page's own changes do not announce. A color written
    // onto it, or onto an element that has just arrived, is answered at
    // once, before anything is painted. A class can bring a new rule with
    // it, and a change of <body>'s style can be a change of theme, so the
    // sheets are read again before the frame is painted.
    if (!mmxWatch) {
      mmxWatch = new MutationObserver((records) => {
        const changed = [];
        for (const record of records) {
          if (record.type === "attributes") changed.push(record.target);
          for (const node of record.addedNodes) {
            if (node.nodeType === Node.ELEMENT_NODE) changed.push(node, ...node.querySelectorAll("[style]"));
          }
        }
        const found = [];
        mmxWritten(changed, found);
        mmxWrite(found);
        mmxSoon ||= requestAnimationFrame(() => {
          mmxSoon = 0;
          mmxRecolor();
        });
      });
      mmxWatch.observe(document.body, { attributes: true, attributeFilter: ["style", "class"], childList: true, subtree: true });
    }
  } else {
    mmxDrawnClasses(out);
  }
  const sheets = [];
  let count = 0;
  for (const sheet of document.styleSheets) {
    if (sheet.ownerNode === mmxOutput) continue;
    try {
      count += sheet.cssRules.length;
      sheets.push(sheet);
    } catch {
      // A stylesheet from another origin: X's main one.
    }
  }
  if (count !== mmxRuleCount) {
    mmxRuleCount = count;
    // Every variable is read before any rule that may be written through
    // one is answered.
    for (const sheet of sheets) mmxDeclare(sheet.cssRules, mmxOwn(sheet));
    for (const sheet of sheets) mmxWalk(sheet.cssRules, (css) => css, out, mmxOwn(sheet));
  }
  mmxWrite(out, fresh);
}

// X's chat is mounted in an open shadow root that carries its own copy of the
// token sheet, out of reach of a page stylesheet. Each open shadow root adopts
// midnight.css, with :root (and whatever it is asked to be there) read as
// the shadow host, so the tokens are answered there exactly as in the page.
// A rule that asks for the page inside :where() has no weight in the page.
// The host would give it some, so there the question is left out: only X's
// app has these shadow roots.
const MMX_ROOT = ":root(?::where\\((?:[^()]|\\([^()]*\\))*\\))?";
let mmxShadowSheet = null;
let mmxShadowTimer = 0;
let mmxShadowLast = 0;

fetch(chrome.runtime.getURL("midnight.css"))
  .then((response) => response.text())
  .then((css) => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(
      css.replace(new RegExp(`:where\\(${MMX_ROOT}\\)\\s*`, "g"), "").replace(new RegExp(MMX_ROOT, "g"), ":host") +
        "\n:host *:not(svg):not(path):not(video):not(canvas) { font-family: var(--mmx-font) !important; }"
    );
    mmxShadowSheet = sheet;
    if (mmxApp()) mmxAdopt(document);
  })
  .catch(() => {});

function mmxAdopt(root) {
  for (const element of root.querySelectorAll("*")) {
    const shadow = element.shadowRoot;
    if (!shadow) continue;
    if (!shadow.adoptedStyleSheets.includes(mmxShadowSheet)) {
      shadow.adoptedStyleSheets = [...shadow.adoptedStyleSheets, mmxShadowSheet];
      mmxThemeWatch.observe(shadow, MMX_NAMED);
      mmxFitRoot(shadow);
    }
    mmxKeepDark(shadow);
    mmxAdopt(shadow);
  }
}

// Called from features.js whenever the page changes. A full scan costs a few
// milliseconds, so it runs at most once a second, and once more after the
// changes stop.
function mmxShadows() {
  if (!mmxShadowSheet || mmxShadowTimer) return;
  const wait = Math.max(0, mmxShadowLast + 1000 - performance.now());
  mmxShadowTimer = setTimeout(() => {
    mmxShadowTimer = 0;
    mmxShadowLast = performance.now();
    mmxAdopt(document);
  }, wait);
}
