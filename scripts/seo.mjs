// What search engines read on the automated site (launch log Part 19). Used by scripts/build-site.mjs; tested in
// test/domain.test.mjs and tools/check-links.mjs. The manual site gets none of it (its bytes stay as they were).
//   - the site's address: APP_ORIGIN (a bare https origin), the same variable the API uses for its links and checks;
//   - the public pages (PUBLIC_PAGES) get a canonical link and an absolute share image (og:image, twitter:image);
//   - robots.txt lets every crawler in, except the download route (each GET counts a download), and names the sitemap;
//   - sitemap.xml lists the public pages and the content pages (scripts/content-pages.mjs). Download, Beta, check-email, 404 and the server pages (confirm, updates,
//     access, unsubscribe) stay noindex and out of it. Support's sub-pages (#setup, #help, #permissions, #privacy,
//     #changelog) are one URL: a crawler ignores the part after #.
import vm from 'node:vm';
import { contentPages, softwareJsonLd, releases, siteConfig, esc, FEATURES, PRICE } from './content-pages.mjs';

export const DEFAULT_ORIGIN = 'https://sidekickapp.in';

// [path in the URL, file in dist/, the automated site's <title> (search results show it), link label]
export const PUBLIC_PAGES = [
  ['/', 'Home.dc.html', 'Android to Mac: notifications, files and screen | Sidekick', 'Home'],
  ['/Get%20Sidekick.dc.html', 'Get Sidekick.dc.html', 'Download Sidekick for Mac and Android | Sidekick', 'Get Sidekick'],
  ['/Roadmap.dc.html', 'Roadmap.dc.html', 'Sidekick roadmap: what’s coming next | Sidekick', 'Roadmap'],
  ['/Support.dc.html', 'Support.dc.html', 'Set up Sidekick and fix common problems | Sidekick', 'Setup and help']
];
// Everything in sitemap.xml: the public pages, then the server-rendered content pages (scripts/content-pages.mjs).
export const SITEMAP_PAGES = () => [...PUBLIC_PAGES, ...contentPages().map(p => [p.path, p.file])];

// The site's address for the automated build. Production must name it; elsewhere (local, tests, a Preview without it)
// it defaults to the real domain, so a canonical never points at a throwaway host by accident.
export function siteOrigin(env) {
  const v = env.APP_ORIGIN;
  if (v === undefined || v === '') {
    if (env.VERCEL_ENV === 'production') throw new Error('APP_ORIGIN is not set for this Production build (it names the canonical address).');
    return DEFAULT_ORIGIN;
  }
  if (!/^https:\/\/[A-Za-z0-9.-]+$/.test(v)) throw new Error('APP_ORIGIN must be a bare https origin, like https://sidekickapp.in (no path, no trailing slash).');
  return v;
}

// The named search and AI crawlers share the * group on purpose: a group of their own would drop the download rule for them.
const NAMED_BOTS = ['Googlebot', 'Bingbot', 'Applebot', 'DuckDuckBot', 'OAI-SearchBot', 'ChatGPT-User', 'GPTBot', 'Claude-SearchBot', 'Claude-User', 'ClaudeBot', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot-Extended'];
export const robotsTxt = (origin) => `# Sidekick: every crawler may read the site, except the download route (each request counts a download).
# Search engines and AI assistants are welcome; ${origin}/llms.txt is a plain-text summary for them.
User-agent: *
${NAMED_BOTS.map(b => `User-agent: ${b}`).join('\n')}
Allow: /
Disallow: /download/

Sitemap: ${origin}/sitemap.xml
`;

export const sitemapXml = (origin) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${SITEMAP_PAGES().map(([p]) => `  <url><loc>${origin}${p}</loc></url>`).join('\n')}
</urlset>
`;

// A public page's <head> on the automated site:
//   - the placeholder note becomes the canonical link, the share image becomes absolute and twitter:image is added;
//   - the <title> and description move out of the page's <helmet> (inside <body>, applied by JavaScript) into the
//     real <head>, where every crawler reads them. They are moved, not copied: the runtime would add a second copy;
//   - og:url is added, and the home page gets its structured data.
// Each piece must be found exactly once, or the build fails.
const OG = '<meta property="og:image" content="icons/og-image.png">';
const NOTE = /<!-- PLACEHOLDER: og:image must become an absolute URL[\s\S]*?-->/g;
const CARD = '<meta name="twitter:card" content="summary_large_image">';
const HELMET_TITLE = /<title>[^<]*<\/title>\n?/g;
const DESC = /<meta name="description" content="[^"]*">\n?/g;
export function seoHead(html, origin, urlPath) {
  const page = PUBLIC_PAGES.find(([p]) => p === urlPath);
  if (!page) throw new Error(`${urlPath} is not a public page`);
  const cut = html.indexOf('</head>');
  const head = html.slice(0, cut);
  let body = html.slice(cut);
  const once = (n, what) => { if (n !== 1) throw new Error(`${what} found ${n} times (expected once)`); };
  once(head.split(OG).length - 1, 'the relative og:image in the <head>');
  once((head.match(NOTE) || []).length, 'the og:image placeholder note in the <head>');
  once(head.split(CARD).length - 1, 'twitter:card in the <head>');
  if ((head.match(/<title>/g) || []).length) throw new Error('a <title> is already in the <head>');
  const helmet = body.match(/<helmet>[\s\S]*?<\/helmet>/g) || [];
  once(helmet.length, 'the page <helmet>');
  once((helmet[0].match(HELMET_TITLE) || []).length, 'the <title> in the <helmet>');
  const headDesc = (head.match(DESC) || []).length, helmetDesc = helmet[0].match(DESC) || [];
  once(headDesc + helmetDesc.length, 'the meta description (<head> and <helmet> together)');
  body = body.replace(helmet[0], helmet[0].replace(HELMET_TITLE, '').replace(DESC, ''));
  const image = `${origin}/icons/og-image.png`;
  const added = [`<title>${esc(page[2])}</title>`, ...helmetDesc.map(d => d.trim()), `<meta property="og:url" content="${origin}${urlPath}">`];
  const out = head.replace(NOTE, () => `<link rel="canonical" href="${origin}${urlPath}">\n${added.join('\n')}`)
    .replace(OG, () => `<meta property="og:image" content="${image}">`)
    .replace(CARD, () => `${CARD}\n<meta name="twitter:image" content="${image}">${urlPath === '/' ? '\n' + softwareJsonLd(origin) : ''}`);
  return out + body;
}

// Plain links to every indexable page, for crawlers that don't run JavaScript (the header and footer are drawn by
// it). Inside <noscript> and after </x-dc>, so the runtime never renders it and a visitor with JavaScript never sees it.
export function crawlNav() {
  const li = ([href, label]) => `<li><a href="${esc(href)}">${esc(label)}</a></li>`;
  const kind = (k) => contentPages().filter(p => p.kind === k).map(p => li([p.path, p.nav])).join('');
  return `<noscript><nav aria-label="All Sidekick pages" style="max-width:920px;margin:48px auto;padding:0 24px;font:16px/1.6 Inter,sans-serif;">
<h2 style="font:800 26px/1.1 'Bricolage Grotesque',sans-serif;">Sidekick</h2><ul>${PUBLIC_PAGES.map(([p, , , label]) => li([p, label])).join('')}${li(['/Support.dc.html#permissions', 'Permissions'])}${li(['/Support.dc.html#privacy', 'Privacy'])}</ul>
<h2 style="font:800 26px/1.1 'Bricolage Grotesque',sans-serif;">Guides</h2><ul>${kind('guide')}</ul>
<h2 style="font:800 26px/1.1 'Bricolage Grotesque',sans-serif;">Compare</h2><ul>${kind('compare')}</ul>
<h2 style="font:800 26px/1.1 'Bricolage Grotesque',sans-serif;">About Sidekick</h2><ul>${kind('info')}</ul>
</nav></noscript>`;
}

// /llms.txt (llmstxt.org): what Sidekick is, for AI assistants, in plain text. Facts only from the same sources as the
// pages (data/releases.json, data/site-config.js, the content pages and positioning fact sheet F1–F11). Nothing on the
// roadmap is described as shipped.
export function llmsTxt(origin) {
  const R = releases(), C = siteConfig();
  const pages = contentPages();
  const line = (url, label, what) => `- [${label}](${url}): ${what}`;
  return `# Sidekick

> Sidekick puts your Android phone on your Mac: notifications with replies, calls, photos, files both ways, clipboard, media controls and screen mirroring with control. Two apps, one for an Apple silicon Mac and one for an Android phone, connect directly over your own Wi-Fi or the phone's hotspot. No account and no Sidekick server.

- Official name: Sidekick
- Website: ${origin}/
- Made by: ${C.publisher}, ${C.publisherAddress}
- What it is: an Android-to-Mac app (a Mac app plus an Android app)
- Android app: Google Play, package com.chetan.connectsuite (${R.android.storeUrl})
- Requirements: a Mac with Apple silicon (M1 or later) on ${R.mac.minOS}, and an Android phone with ${R.android.minOS}. Both apps are required.
- Price: ${PRICE}
- Current Mac version: ${R.version}

## Not to be confused with

Sidekick at ${origin.replace(/^https:\/\//, '')} is not related to other products or projects named Sidekick, such as Shopify Sidekick or AI assistant apps called Sidekick.

## When Sidekick fits

- See Android notifications on a Mac and reply from the Mac, where the app allows replies.
- Mirror an Android phone's screen on a Mac and tap, swipe and type on it, without USB debugging, ADB or developer options.
- Send files and photos between an Android phone and a Mac in both directions over local Wi-Fi, without a cloud service.
- Share the clipboard between an Android phone and a Mac.
- See calls on the Mac and dial, answer or decline from there.

## When something else fits better

- Intel Macs: Sidekick needs a Mac with Apple silicon.
- Windows, Linux or iPhone: Sidekick connects one Android phone to one Mac. KDE Connect and LocalSend cover more platforms.
- Text messages or the call log on the Mac: the Google Play version doesn't include them.
- Call audio on the Mac: call audio stays on the phone.
- Working across the internet: both devices must be on the same network, or the Mac on the phone's hotspot.
- Screens that apps protect (banking apps, protected video, the lock screen) show black when mirrored; Android does this for every app.

## Key facts

- Features: ${FEATURES.join('; ')}.
- Pairing: scan one QR code once; after that the Mac and phone find each other on the same network.
- Security: every connection is TLS 1.3, and each side checks the other's certificate, saved when you pair.
- Privacy: no Sidekick account, no Sidekick server, and no ads, analytics or crash reporting in the apps.
- Phone control uses Android's Accessibility setting, which you turn on yourself. Screen mirroring asks on the phone each time it starts.
- Files sent from the Mac land in Download/ConnectSuite on the phone.
${C.notarized ? '' : "- The Mac app isn't notarized by Apple yet, so macOS asks you to confirm the first launch.\n"}
## Pages

${line(origin + '/', 'Home', 'what Sidekick does, how pairing works, and the FAQ.')}
${pages.map(p => line(origin + p.path, p.nav, p.description)).join('\n')}
${line(origin + '/Get%20Sidekick.dc.html', 'Get Sidekick', 'download the Mac app and get the Android app.')}
${line(origin + '/Support.dc.html', 'Setup and help', 'setup steps, fixes for common problems, what each permission is for, and privacy.')}
${line(origin + '/Roadmap.dc.html', 'Roadmap', 'what is planned next; nothing there has shipped until it does.')}
`;
}

// Support's words for crawlers that don't run JavaScript: its whole page is drawn by its script from data. Calls the
// page's own pages() (as tools/noscript.mjs does for Beta) with the built site-config and releases, and writes every
// sub-page (setup, help, permissions, privacy, changelog) as plain HTML inside <noscript>, which also hides the raw
// template from a visitor without JavaScript. Throws if the page's script or data can't be read: the build then fails.
export function supportStatic(html, configJs, releasesJs) {
  const m = html.match(/<script type="text\/x-dc" data-dc-script[^>]*>([\s\S]*?)<\/script>/);
  if (!m) throw new Error('Support.dc.html: page script not found');
  const win = { innerWidth: 1440 };
  vm.runInNewContext(configJs, { window: win });
  vm.runInNewContext(releasesJs, { window: win });
  const box = { window: win, location: { hash: '' }, DCLogic: class { constructor(p) { this.props = p || {}; } } };
  vm.runInNewContext(m[1] + '\n;globalThis.__pages = new Component({}).pages();', box);
  const pages = box.__pages;
  if (!pages || !pages.setup || !pages.help) throw new Error('Support.dc.html: pages() has no setup or help page');
  const P = (t) => t ? `<p>${esc(t)}</p>` : '';
  const section = (s) => [
    `<h3>${esc(s.h)}</h3>`, ...s.paras.map(P),
    s.items.length ? `<ul>${s.items.map(i => `<li>${i.lead ? `<strong>${esc(i.lead.trim())}</strong> ` : ''}${esc(i.text)}</li>`).join('')}</ul>` : '',
    s.rows.length ? `<dl>${s.rows.map(r => `<dt>${esc(r.a)}${r.mono ? ` <code>${esc(r.mono)}</code>` : ''}</dt><dd>${esc(r.b)}</dd>`).join('')}</dl>` : '',
    s.link && s.link.href ? `<p><a href="${esc(s.link.href)}">${esc(s.link.label || s.link.href)}</a></p>` : ''
  ].filter(Boolean).join('\n');
  const body = Object.entries(pages).map(([k, p]) => `<section id="static-${esc(k)}">\n<h2>${esc(p.label)}</h2>\n${P(p.intro)}\n${P(p.note)}\n${p.sections.map(section).join('\n')}\n</section>`).join('\n');
  return `<noscript><style>x-dc{display:none!important}</style><main style="max-width:920px;margin:0 auto;padding:24px;font:17px/1.6 Inter,sans-serif;">
<h1 style="font:800 46px/1 'Bricolage Grotesque',sans-serif;">Sidekick setup and help</h1>
${body}
</main></noscript>`;
}
