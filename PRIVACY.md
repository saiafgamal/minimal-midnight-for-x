# Privacy

Minimal Midnight For X (twitter) changes the appearance of x.com. It does not send your X posts, messages, account details, browsing history, or settings to the developer. It has no analytics, advertising, or developer-operated server.

The extension uses Chrome's `storage.sync` to save appearance preferences, including any custom CSS you enter. Chrome may synchronize those preferences through your Google account according to your Chrome sync settings. To reduce a flash of the default layout while x.com loads, the extension also caches those same preferences in x.com's local storage on your device. The extension reads the current page structure to apply its appearance and layout options; it does not save or transmit post content.

When you start Chrome or open x.com, the extension asks Chrome to check the Chrome Web Store for a newer version of the extension, at most once an hour, and stores the time of the last check in its local extension storage on your device. Chrome makes that request as it does for its own extension updates; the extension sends nothing with it.

Readex Pro is bundled in the extension, and so are Thmanyah Sans and Thmanyah Serif in a package built with them. Calibri and Convection are used only when already installed on your device, as are the Thmanyah fonts in a copy of the extension that does not carry them. Choosing a font does not contact Google Fonts, Thmanyah, or any other server. Custom CSS is entirely user supplied; if you add remote URLs to your CSS, the browser may request those resources.

You can delete synchronized preferences with **Reset to defaults** in the popup. Uninstalling the extension removes its Chrome extension storage. To clear the x.com cache, clear x.com's site data in Chrome.

This policy describes the source in this repository. Changes to data handling will be disclosed here before a release.
