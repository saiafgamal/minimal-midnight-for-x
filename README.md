# Minimal Midnight For X (twitter)

An independent, open-source Chrome extension that gives x.com a quiet Midnight palette and optional layout controls. Choose Readex Pro, Calibri, or Convection in the extension popup. Readex Pro is bundled and works offline. Calibri and Convection use fonts already installed on your device; if either is absent, the page falls back to Readex Pro.

This project is not affiliated with X, Google, or Typefully. It includes no proprietary font files.

## Screenshots

These are signed-in X screenshots captured with the local extension. The account owner's username is excluded or redacted. The public extension uses the same colors and layout; its available fonts differ as described above.

### Home feed

![Midnight Home feed with account switcher redacted](docs/images/home-feed-redacted.png)

### Home sidebar

![Midnight navigation on X Home](docs/images/home-sidebar.png)

### Complete posts

[OpenAI post](https://x.com/OpenAI/status/2100679996633452747) · English

![Complete English post by OpenAI](docs/images/openai-en.png)

[Salla post](https://x.com/SallaApp/status/2099087474400084290) · Arabic

![Complete Arabic post by Salla](docs/images/salla-ar.png)

### Bookmark confirmation

![Added to your Bookmarks message on a Midnight-themed post](docs/images/bookmark-confirmation.png)

## Install from source

1. Open `chrome://extensions` in Chrome (version 121 or later) and enable **Developer mode**.
2. Click **Load unpacked** and select this repository's root folder.
3. Reload any open x.com tabs.
4. Open the extension popup to choose a font and adjust the layout.

The extension runs only on `x.com` and `www.x.com`. Its only requested permission is `storage`, used for preferences. It does not collect posts, messages, account details, or browsing history for the developer. See [Privacy](PRIVACY.md) for the exact storage behavior.

If you also use another X styling extension, disable one of them to avoid conflicting styles.

## Fonts and licenses

Readex Pro is from the [Google Fonts repository](https://github.com/google/fonts/tree/main/ofl/readexpro) under the SIL Open Font License 1.1, included in [`licenses/ReadexPro-OFL.txt`](licenses/ReadexPro-OFL.txt). Calibri and Convection are not included or redistributed. The layout work includes adaptations of [Minimal Theme for Twitter / X](https://github.com/typefully/minimal-twitter), which is MIT licensed; its notice is preserved in [`licenses/Minimal-Theme-MIT.txt`](licenses/Minimal-Theme-MIT.txt). See [third-party notices](THIRD_PARTY_NOTICES.md).

The original code in this repository is licensed under MIT. Third-party fonts and code retain their own licenses.

## Development

This extension uses Manifest V3 and has no build step. After editing source files, click **Reload** on its card at `chrome://extensions`, then reload x.com. Keep `manifest.json` at the root of the extension folder.

How it works:

- X reads its colors from design tokens (`--x-bg-primary`, `--x-btn-primary-hover` and so on). `midnight.css` redefines those tokens, so every state of every control follows the palette. To change a color, change the token, not an element. The third part of `midnight.css` holds the few things no token reaches, such as the gold Post button and the verified badge.
- The sign-in screens, Creator Studio and some cards inside pages come from a second system that writes literal colors into its own classes. `recolor.js` reads those rules and answers each color with its Midnight equivalent, so no class names are listed by hand. The small stylesheets that a part of a page brings with it (signed out, the hint that taps the sign-in button) are answered the same way. X's white is a label there, and the fill under it says which color it takes: a rule that fills its element with a solid color on which the dark label reads better than the light one (one of X's accents, as on gold, or any other light fill; written out, or through variables, which are followed to what the stylesheets declare them to be) makes the labels inside it dark, and a dark solid fill inside that makes them light again (`--mmx-label`). `midnight.css` says the same for the accent fills of X's main stylesheet, which cannot be read and are known by their class.
- X draws what is typed in some fields itself: the post box and the bio, in a layer under the field with links, hashtags and mentions in the accent, and the boxes of a code or a passcode. The field's own text is clear there, and sometimes its caret and its selection as well. What X hides in a field stays hidden: `midnight.css` gives a field's text its color with no weight, so any class of X's outranks it (X's reset, which is in a layer, does not); it leaves a caret clear where a class of X's says so, or where a rule that `recolor.js` reads does (`--mmx-caret`); and its rule for selected text (the dark label on the accent) has no weight either, so a selection X names itself is X's to draw, and where X names the fill alone the text keeps the color it has. A rule of your own in the popup's Custom CSS box that changes the size or spacing of the text in the post box has to name the layer as well as the field (`div[aria-hidden="true"]:has(+ textarea)`), or the caret drifts away from the text.
- Chat is mounted in open shadow roots that a page stylesheet cannot reach. `recolor.js` adopts `midnight.css` into each open shadow root, with `:root` read as the host. Where a rule asks for the page inside `:where(:root ...)`, the question adds no weight in the page, and the shadow copy leaves it out, so the rule weighs the same in both. The rule for keyboard focus is written with no weight at all, so any outline color X names wins.
- X serves its app from two frontends. The current one marks its documents with `data-app-env` on `<html>`. The older one, which still answers a few addresses (one that leads nowhere and, signed out, the sign-in screen behind an old link), mounts in `#react-root`. X's legal pages (`x.com/en/tos`, `x.com/en/privacy`) are another site at the same address, with a light design of their own and neither mark. Every rule in `midnight.css` and `features.css` asks for one of the two marks, or for something only X's app has (a data attribute, an id or a class of its own, or an attribute the scripts set). The scripts change nothing on a page that has neither mark (`mmxApp()` in `recolor.js`): no attribute, no style, no font, no stored setting, and the tab title is left to the page. So the legal pages are left as they are.
- The older frontend has no tokens: each color is a class of its own, is written onto the element, or is an attribute of a drawing. `recolor.js` answers all three the same way as the second system's, by what the color is used for and how light it is, and by which of that frontend's themes is showing (its light theme is mirrored: a dark fill there is a light one here). Its keyboard focus ring is a shadow with no blur that reaches a few pixels all the way round a box. It is answered as a line, not as a shadow, and from two pixels wide in the text color, so that it shows in either theme. A dark shadow of that kind that lets the page through and is set off to one side is a shadow with a hard edge, and stays a shadow. The mask behind its dialogs is a fill that lets about half of the page through, which is answered with the palette's shadow, so that it dims the page. It fades from one color to the next, so its fades are held for the moment an answer is taken up, or one theme's answers take the place of another's: a late answer is never faded to from X's own color. The fourth part of `midnight.css` holds what it needs beyond that: the surface of its menus and popovers, and its gold Post button. The layout settings do not apply there: what is left of that frontend is an error message and a sign-in box.
- A drawing in the current frontend can name a color in a class whose rule is in X's main stylesheet, which cannot be read (`dark:stroke-[#222222]`). `recolor.js` answers such a color from the class itself, the dark value alone.
- X's stylesheets hold a light and a dark value for many colors and choose between them by the theme an element names in `data-theme`. X names light whenever the system's color scheme is light, and its light values are made for a white page. The palette is dark either way, so `recolor.js` makes every element of X's app that names light name dark, in the page and inside Chat's shadow roots. Test a color change with the system set to light as well as dark.
- Signed out, X's page is built differently: the side navigation holds only the logo, and the right column holds the sign-in card. The minimal layout keeps that card, since it is the only way to sign in from there. Test a layout change both signed in and signed out.
- Under a narrow window (below 512px) X's page is built differently again: the side navigation is gone, the logo moves into a bar at the top of the page, a bar of tabs (`nav[data-bottom-bar]`) sits at the bottom with a round Post button floating over it, and the account menu opens as a drawer. The link settings apply there too. Home has no composer there, or keeps one that a wider window had and puts it away. Writer mode asks for a composer that X is showing (`features.js` says on `<html>` when it is put away), so it waits there and leaves the page as it is. The Post button setting is for the side navigation's button: the floating one is the only way to post from a narrow window, and stays. Test a navigation change in a narrow window as well.
- `features.js` mirrors each setting onto `<html>` as a `data-xm-*` attribute, and `features.css` holds one group of rules per setting. `<html>` is X's own element: when X draws its page again from the top after an error of its own, it takes every attribute off it and puts back only its own. `features.js` hears that and writes the settings back before the frame is painted. The rules target X's data attributes (`data-app-frame`, `data-slot`, `data-engagement-action`), element names (`main`, `aside`, `article`) and link targets. They avoid X's labels, which change with the interface language, and its class names, which are generated.
- X draws the timeline as a virtual list: each post is positioned from the measured height of the posts above it, and a height of zero is ignored. A post the extension hides (an ad) is therefore collapsed to one pixel, not removed, so the posts below move up. Writer mode changes no width and no position of the column, the navigation or the posts. It puts everything but the composer out of sight, still laid out, holds the page where it stands and keeps the composer in view over it, so the column keeps its width, every post its height, and the reader's place is there when writer mode ends. The column stands wherever X has put it, beside the navigation, so `features.js` measures how far it is from the middle of the window (`--xm-writer-shift`) and the composer alone is moved by as much. The navigation, the right column, the header and the timeline are also clipped to nothing, which is what X can tell: it stops a video playing there, as it does one that is scrolled away, and starts it again afterwards. Writer mode's larger type makes the composer taller, and a draft taller still, which moves the timeline (out of sight) down by as much, so `features.js` notes the rows in view when writer mode is turned on and puts the page back by them when it is turned off. X keeps the reader's place when a row changes height, but not when the list itself is moved, so when a setting changes the height of what stands above a list (Home's tabs), `features.js` moves the page by as much as the first row in view has moved.
- A destination sits in the side navigation or, when the window is too short to hold it, in the More menu. Under a narrow window it sits in the bar of tabs or in the account drawer. Each is hidden wherever it sits. The bar of tabs folds down to the tab in view as the page is scrolled, and its links are plain buttons while it does, so `features.js` marks the tab of each hidden link (`data-xm-hidden`) and the mark keeps it hidden through the fold. The bar places its highlight by counting every tab, so in a bar that holds a hidden tab the highlight is put away and the tab in view is filled in its place. A bar with no tab left to show goes out of sight too: one with every tab hidden, or one folded down to a hidden tab. X holds the other tabs shut for the first frames of opening such a bar again, so `features.js` also marks a bar none of whose tabs can be seen yet (`data-xm-empty`). A tab can be seen once it is open by half the width of its icon and has begun to show (a tenth of its full strength). A bar whose tabs stay fainter than that is looked at again on each frame, for thirty frames at most, and is shown after that either way.
- X writes the unread count back in front of the tab title whenever the title changes. `title.js` runs in the page's own world and takes the count off as X writes it. It is the only script that runs there, and it takes over the title only once the setting asks for the count to be hidden.

X changes its markup frequently. If a selector stops matching, open an issue with the affected page and a screenshot that contains no private information.
