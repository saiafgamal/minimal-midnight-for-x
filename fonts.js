// Shared by the content script and the popup: the fonts to choose between.

// A font that comes with the extension is given a family name that no
// installed font has. Chrome draws a face that failed to load with an
// installed font of the same name, so under the font's own name a file that
// is missing or broken would go unseen on every device that has the font.
const MMX_READEX = "MMX Readex Pro";

// Thmanyah's license (licenses/Thmanyah-Font-License.txt) lets its fonts be
// part of a compiled, packaged or obfuscated product. It forbids offering
// the font files for download, or in any manner that lets others extract
// them as font files, so they are not in this repository (see "Fonts and
// licenses" in README.md before publishing a package that has them).
// tools/package.py adds them to the package it builds and names them in
// that package's manifest, which is what is read here. Without them a copy
// installed on the device is used, as it is for Calibri and Convection.
const MMX_THMANYAH_FILES = "fonts/thmanyah/*.otf.gz";
const MMX_THMANYAH_PACKED = chrome.runtime
  .getManifest()
  .web_accessible_resources.some(({ resources }) => resources.includes(MMX_THMANYAH_FILES));

// What each of the two families draws: everything but the visible characters
// its files answer with an empty glyph, which would show as gaps (in both,
// the not sign, the florin, the micro sign, the fraction slash and the
// lam-alef presentation forms; in the serif also the fractions, the
// superscripts and a few letters). Left out, they fall to the next font.
// tools/thmanyah-gaps.py works these out from the files.
const MMX_THMANYAH_SANS = "U+0-AB, U+AD-191, U+193-3BB, U+3BD-2043, U+2045-FEF4, U+FEFD-10FFFF";
const MMX_THMANYAH_SERIF =
  "U+0-A9, U+AB, U+AD-B1, U+B4-B8, U+BB, U+BF-CF, U+D1-DD, U+DF-FD, U+FF-10F, U+111-191, U+193-2D7, U+2D9-2DA, U+2DC-3BB, U+3BD-2043, U+2045-FEF4, U+FEFD-10FFFF";

// Of those characters, the lam-alef presentation forms are the only ones
// Readex Pro, next in the stack, has no glyph for either. Left to the device,
// a Mac asks the font in use first and is answered with its empty glyph
// after all. So they are asked, by name, of the Arabic fonts that devices
// come with: the first one this device has. A font is found by the name of
// one of its faces, not of its family.
const MMX_LAM_ALEF = {
  family: "MMX Lam Alef",
  unicodeRange: "U+FEF5-FEFC",
  local: ["GeezaPro", "Segoe UI", "Arial", "NotoSansArabic-Regular", "Noto Sans Arabic Regular", "DejaVu Sans"],
};

// In the popup's order. `stack` is the font family the page is given.
// `installed` says the font is drawn only where the device has it. A font
// with `faces` has a file for each weight and is loaded once it is chosen
// (font-loader.js), under `family`: each face is named by its official file,
// which is also the name an installed copy is found by, and `files` is
// where a package that has them keeps them. `fill` is one more face, from
// the device, for characters the family is left out of.
const MMX_FONTS = {
  readexPro: {
    label: "Readex Pro",
    stack: `"${MMX_READEX}", sans-serif`,
  },
  thmanyahSans: {
    label: "Thmanyah Sans",
    stack: `"MMX Thmanyah Sans", "${MMX_READEX}", "${MMX_LAM_ALEF.family}", sans-serif`,
    installed: !MMX_THMANYAH_PACKED,
    family: "MMX Thmanyah Sans",
    files: MMX_THMANYAH_FILES,
    fill: MMX_LAM_ALEF,
    faces: { 400: "thmanyahsans-Regular", 500: "thmanyahsans-Medium", 700: "thmanyahsans-Bold", 900: "thmanyahsans-Black" },
    unicodeRange: MMX_THMANYAH_SANS,
  },
  // The Serif Text cut: the one made for reading sizes.
  thmanyahSerif: {
    label: "Thmanyah Serif",
    stack: `"MMX Thmanyah Serif", "${MMX_READEX}", "${MMX_LAM_ALEF.family}", serif`,
    installed: !MMX_THMANYAH_PACKED,
    family: "MMX Thmanyah Serif",
    files: MMX_THMANYAH_FILES,
    fill: MMX_LAM_ALEF,
    faces: {
      400: "thmanyahseriftext-Regular",
      500: "thmanyahseriftext-Medium",
      700: "thmanyahseriftext-Bold",
      900: "thmanyahseriftext-Black",
    },
    unicodeRange: MMX_THMANYAH_SERIF,
  },
  calibri: {
    label: "Calibri",
    stack: `Calibri, "${MMX_READEX}", sans-serif`,
    installed: true,
  },
  convection: {
    label: "Convection",
    stack: `Convection, "${MMX_READEX}", sans-serif`,
    installed: true,
  },
};
