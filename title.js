// Runs in the page's own world, beside X's scripts. X keeps the unread count
// in front of the tab title, as "(3) Home / X", and writes it back whenever
// the title changes. Taking it off afterwards starts a tug of war, so it is
// taken off as X writes it. features.js sets the attribute read here, on X's
// app alone. Until that attribute asks for the count to be hidden, nothing
// of the page's is touched.
(() => {
  const root = document.documentElement;
  const { get, set } = Object.getOwnPropertyDescriptor(Document.prototype, "title");
  const hidden = () => root.getAttribute("data-xm-title-notifications") === "hide";
  const clean = (title) => String(title).replace(/^(\(\d+\+?\)\s*)+/, "");
  let taken = false;

  // From here on every title goes through this setter, which passes it on
  // as written whenever the count is not to be hidden.
  function take() {
    taken = true;
    Object.defineProperty(Document.prototype, "title", {
      configurable: true,
      enumerable: true,
      get,
      set(title) {
        if (!hidden()) return set.call(this, title);
        // The same title written again would send X round once more.
        const next = clean(title);
        if (next !== get.call(this)) set.call(this, next);
      },
    });
  }

  // When the setting changes, the title is written once more: without the
  // count, or as it stands, which has X put its count back.
  function follow() {
    if (hidden() && !taken) take();
    if (!taken || !document.querySelector("title")) return;
    const title = get.call(document);
    set.call(document, hidden() ? clean(title) : title);
  }

  new MutationObserver(follow).observe(root, { attributes: true, attributeFilter: ["data-xm-title-notifications"] });
  follow();
})();
