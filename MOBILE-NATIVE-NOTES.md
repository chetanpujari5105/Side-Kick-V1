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

## Verified where
The final report has the device table. iOS-only behaviour (input focus zoom, safe-area notch, rubber-banding,
`:active` on iOS) has not been checked on an iPhone. It is verified from code only.

## After merging the SEO branch
`scripts/content-pages.mjs` (SEO branch) writes its pages into `dist/` with their own `<head>` and an ungated
`a:hover`. They need:
- the same four head lines, with `/mobile.css` absolute, because they are served at clean paths like `/vs/…`;
- their `a:hover` moved behind the query.

`test/mobile-native.test.mjs` reads every built page, so it fails until both are done.
