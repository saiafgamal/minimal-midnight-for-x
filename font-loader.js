// Content-script font URLs must be resolved against the extension, not x.com.
// Readex Pro is bundled under OFL 1.1. Calibri and Convection are used only
// when already installed on the user's device; their files are not included.
// The font is fetched here, ahead of the page. features.js hands it to the
// page once the page is known to be X's app.
const mmxFace = new FontFace("Readex Pro", `url("${chrome.runtime.getURL("fonts/ReadexPro-HEXP-wght.ttf")}")`, {
  weight: "100 900",
  style: "normal",
  display: "swap",
});
mmxFace.load().catch(() => {});
