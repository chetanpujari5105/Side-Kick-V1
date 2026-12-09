# Mobile-native pass (2026-12-09, branch mobile/native-feel-2026-12-09)

Goal: on a phone the site behaves like an app, not a web page. CSS and meta tags only. Page text, titles,
descriptions, URLs, canonicals, structured data, sitemap and robots are unchanged. The built pages' SEO tags,
visible text and scripts were compared before and after in both modes, and they are identical.

## Reference (not copied)
- `emilkowalski/skills`, `skills/mobile-native/SKILL.md` at commit `1251a9da920a3bb161f5210fa812c0d5e3405712`.
- MIT licence, Copyright (c) 2026 Emil Kowalski.
- Used as a reference only. No text or file from it is in this repo. The file holds no scripts or install steps.
- Where it differs from the owner's brief, the brief wins:
  - no web manifest and no service worker;
  - no `overscroll-behavior` on `html`/`body` (this is a scrolling document with no sheets, so pull-to-refresh stays);
  - no JavaScript theme-color switching (the site has one light theme).

## Where the rules live
| What | Where |
|---|---|
| Viewport (`viewport-fit=cover, interactive-widget=resizes-content`), `theme-color` `#F6F3EC`, `color-scheme: light`, link to `mobile.css` | Each page's static `<head>`: Home, Get Sidekick, Roadmap, Support, Download, Beta, 404, check-email and `manual/*`. `404.html` is a redirect stub and gets the viewport only. |
| Tap highlight off, no text inflation, safe-area side padding, `touch-action`, `user-select` on controls, `:active` press feedback, `overscroll-behavior-x: contain` on strips, the site's only CSS `:hover` | `mobile.css`, copied by `scripts/build-site.mjs` |
| Server pages (confirm, unsubscribe, no-JS signup) | `server/pages.mjs`: `shell()` head and `MOBILE_STYLE`. Their nonce-only CSP blocks a stylesheet link. `MOBILE_STYLE` is kept out of `STYLE`, because `STYLE` is also `FORM_STYLE`, which the build scopes into the static Get Sidekick page. |
| `style-hover=""` attributes | `support.js` `createPseudoSheet` wraps the runtime rule in `@media (hover: hover) and (pointer: fine)`. This is a LOCAL PATCH (see the file header): re-apply it if `support.js` is regenerated. |
| Tests | `test/mobile-native.test.mjs`. Mutants are in `tools/mutation-check.mjs`; run them with `node tools/mutation-check.mjs mobile`. |

## Why each rule
- **`viewport-fit=cover`:** the page paints under the notch. `body` pads its sides with
  `env(safe-area-inset-left/right, 0px)`, so text never sits under a landscape notch. `footer` adds
  `env(safe-area-inset-bottom, 0px)`, because Android 15+ Chrome draws under the navigation bar once the page uses
  `cover`. There are no fixed or sticky bars, so nothing else needs insets.
- **`interactive-widget=resizes-content`:** on Android Chrome the keyboard shrinks the layout instead of covering
  the form.
- **Zoom:** never locked. Text fields were already 17px; the test keeps them at 16px or more.
- **Hover:** a tap on a touch screen leaves `:hover` applied until the next tap. Every hover is now behind
  `(hover: hover) and (pointer: fine)`. Touch gets `:active` instead: opacity .7 over 150ms with
  `cubic-bezier(.22,1,.36,1)` (the site's `--lift` and `--ease` from the Handoff). The `!important` beats
  the inline opacity on Get Sidekick's send button.
- **`touch-action: manipulation`** on controls: no double-tap-zoom wait before a click.
- **`user-select: none` and `-webkit-touch-callout: none`:** on buttons, summaries and tabs only. Links and body
  text stay selectable and keep their long-press menu.
- **Keyboards:**
  - Name fields: `autocapitalize=words`.
  - Email fields: no autocapitalize, autocorrect or spellcheck.
  - The return key says "next" where the form swallows Enter (Get Sidekick, the no-JS form) and "send" where Enter
    sends (Roadmap suggestion).
- **Heights:** there was no `100vh`. The `min-height:52vh/60vh` blocks on Download and 404 only centre content and
  were left alone.
- **Strips:** Home's feature tabs and the Support menu scroll sideways natively. `overscroll-behavior-x: contain`
  keeps a swipe at their end from chaining to the page or browser. They are tab strips, not carousels, so there is
  no scroll-snap.
- **Tap targets:**
  - Footer links went from 36px to 44px (the 4px gap was removed).
  - The footer logo link went from 31px to 44px.
  - The Download "Copy" button went from 40px to 44px.
- **Overflow at 360px:**
  - The Google Play URL in Support › Setup widened the page to 395px.
  - In Support › Help the same URL was cut off.
  - Fix: `overflow-wrap:anywhere` on Support's content column.

## Verified where (hardware, 2026-12-09)
Samsung Galaxy S25 Ultra (SM-S938B), Android 17, Chrome 158.0.8127.107, 384 CSS px, DPR 3.75, gesture navigation,
system dark mode on. Each check compared origin/main (9c7a944) with this branch, served from the Mac
through `adb reverse`. The DOM was read over the forwarded DevTools port. Nothing was installed. With the user's approval, rotation and dark mode were changed for one check each, then restored and read back.

| Fix | Samsung | OPPO CPH1859 (Android 9) | iOS |
|---|---|---|---|
| 1 viewport | pass: meta read; env() bottom inset 15px (was 0); with the keyboard open innerHeight 742→286 (before: stayed 727); landscape 798×298, no sideways scroll on Home, Support or Get Sidekick | not tested, device unavailable | unverified, code only |
| 2 theme-color | unverified: in dark mode Chrome kept its dark toolbar (#1D1D20) before and after. A light-mode run was cut short: the Google app came to the front, and the samples were not of Chrome | not tested, device unavailable | unverified, code only |
| 3 tap flash / press | pass: recording before shows the blue flash (button area #EDECE0→#A4D5E3 for ~8 frames); after, no flash and the button lightens while pressed | not tested, device unavailable | unverified, code only |
| 4 hover | pass: after tapping a link, before keeps the hover colour #3A22B8; after stays #5B3DF5. (hover:hover) and (pointer:fine) is false; 8 ungated :hover rules → 0 | not tested, device unavailable | unverified, code only |
| 5 height | n/a (no 100vh) | n/a | n/a |
| 6 inputs | pass for size (17px, no zoom). enterkeyhint: no visible difference, unverified (Samsung Keyboard shows "Go" on the email field before and after; the Roadmap send key was not checked). Attributes are in the DOM | not tested, device unavailable | unverified, code only (focus zoom) |
| 7 tap delay / selection | pass: long-press on a FAQ button selected "What" before, nothing after. Tap-to-click 0 ms before and after: Chrome already had no delay | not tested, device unavailable | unverified, code only |
| 8 overscroll | no visible difference on Android (computed only) | not tested, device unavailable | unverified, code only |
| 9 safe areas | pass: footer padding-bottom = env inset 15px clears the gesture bar, portrait and landscape. Left/right: the insets are 0 in landscape on this phone because Chrome keeps the page clear of the camera cutout, so the body padding is 0 (no effect here) | not tested, device unavailable | unverified, code only (notch) |
| 10 carousel | n/a | n/a | n/a |
| 11 targets / overflow | pass: Support innerWidth 395→384 (no sideways scroll); controls under 44px: footer 31/36 → none | not tested, device unavailable | unverified, code only |
| Home layout race | reproduced: Home innerWidth 615 on 5/18 loads of this branch (0/18 origin/main); fixed in ff71a01, 0/18 afterwards | not tested, device unavailable | not tested |
| SiteHeader width race | reproduced: innerWidth read 920 on a 384px screen on 3/42 Home loads, origin/main and branch alike (the next resize corrected it); fixed in ddc62f1, Home then reads innerWidth 0 times in 42 loads | not tested, device unavailable | not tested |
| Download, Get Sidekick, Roadmap, Support width reads | not reproduced: 0/18 wide innerWidth reads on each, before and after (Support before ends 395 wide from its overflow, fixed by fix 11); left alone | not tested, device unavailable | not tested |

The width-race counts come from a probe added to the test tab through DevTools that logged every innerWidth read during load.
Screenshots (status bar cropped): `../mobile-native-shots-2026-12-09/hw/`. Keyboard screenshots were deleted because they showed autofill data.
iOS-only behaviour (input focus zoom, safe-area notch, rubber-banding, `:active` on iOS) has not been checked on an iPhone.

## SEO branch (rebased onto seo/positioning-2026-12-09, f4ee0d9)
`scripts/content-pages.mjs` writes its own `<head>` and STYLE for the 13 content pages. They now have the same four head
lines (with `/mobile.css` absolute, because they are served at clean paths like `/vs/…`), no ungated `a:hover`, and
44px header-logo and footer links. `test/mobile-native.test.mjs` reads every built page, and two mutants cover the
content-pages head and hover. SiteFooter: SEO's `hint-placeholder-count="5"` with this branch's `gap:0`.
