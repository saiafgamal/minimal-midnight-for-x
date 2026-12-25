// Content-script font URLs must be resolved against the extension, not x.com.
// Readex Pro is bundled under OFL 1.1. It is fetched here, ahead of the
// page. features.js hands it to the page once the page is known to be X's
// app.
const mmxFace = new FontFace(MMX_READEX, `url("${chrome.runtime.getURL("fonts/ReadexPro-HEXP-wght.ttf")}")`, {
  weight: "100 900",
  style: "normal",
  display: "swap",
});
mmxFace.load().catch(() => {});

// A font with a file for each weight (fonts.js) is fetched as soon as it is
// known to be the chosen one, ahead of the page like Readex Pro, so that it
// is ready when X draws its first text. Fetching changes nothing on the
// page. The fill is the font that draws the characters the family leaves out.
const mmxLoading = new Map();
function mmxLoadFont(key) {
  const font = MMX_FONTS[key];
  if (!font?.faces) return [];
  if (!mmxLoading.has(font)) {
    mmxLoading.set(
      font,
      Object.entries(font.faces).map(([weight, file]) => mmxLoadFace(font, weight, file))
    );
  }
  if (!mmxLoading.has(font.fill)) {
    const { family, unicodeRange, local } = font.fill;
    const face = new FontFace(family, local.map((name) => `local("${name}")`).join(", "), { unicodeRange });
    mmxLoading.set(font.fill, [face.load().catch(() => null)]);
  }
  return [...mmxLoading.get(font), ...mmxLoading.get(font.fill)];
}

// features.js hands the chosen font to the page once the page is known to
// be X's app: all its weights in one step, so that no frame is drawn with
// only some of them, and text is laid out once. A weight that did not load
// is never handed over: Chrome would still pick it for text of its weight
// and then draw that text with another family. Left out, that text is drawn
// with the nearest weight that did load, and with none loaded the page falls
// to the next family in the stack.
const mmxHanded = new Set();
function mmxHandFont(key) {
  const loads = mmxLoadFont(key).filter((loading) => !mmxHanded.has(loading));
  if (!loads.length) return;
  for (const loading of loads) mmxHanded.add(loading);
  Promise.all(loads).then((faces) => {
    for (const face of faces) if (face) document.fonts.add(face);
    // Text is laid out anew with them.
    mmxFitFonts();
  });
}

// Until 1.1.1 the page was given Readex Pro under its own name, and a rule
// of the reader's own may ask for it by that name. Where one does, the page
// is given the same file under that name as well.
let mmxOldName = null;
function mmxHandOldName(css) {
  if (mmxOldName || !/(?<!MMX )Readex Pro/i.test(css)) return;
  mmxOldName = new FontFace("Readex Pro", `url("${chrome.runtime.getURL("fonts/ReadexPro-HEXP-wght.ttf")}")`, { weight: "100 900", style: "normal", display: "swap" });
  mmxOldName.load().then(
    (face) => {
      document.fonts.add(face);
      mmxFitFonts();
    },
    () => {}
  );
}

// From the package where the font came with it: a gzip archive of the
// official file, unpacked here in memory. Otherwise, or should that fail,
// from a copy installed on the device.
async function mmxLoadFace(font, weight, file) {
  const descriptors = { weight, style: "normal", unicodeRange: font.unicodeRange };
  const sources = [() => `local("${file}")`];
  if (!font.installed) {
    sources.unshift(async () => {
      const response = await fetch(chrome.runtime.getURL(font.files.replace("*", file)));
      if (!response.ok) throw new Error(response.statusText);
      return new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
    });
  }
  for (const source of sources) {
    try {
      return await new FontFace(font.family, await source(), descriptors).load();
    } catch {}
  }
  return null;
}
