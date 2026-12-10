// Server-rendered content pages for the automated site: task guides, honest comparisons, the FAQ, the Mac install
// steps, the changelog, a press kit and an about page. Every word is in the HTML (no JavaScript, no {{ }}), so any
// crawler reads it. Built by scripts/build-site.mjs into dist/<file> (automated only, like robots.txt), served at a
// clean address by a vercel.json rewrite, listed in sitemap.xml (scripts/seo.mjs). Tested in test/content-pages.test.mjs.
//
// Where the words come from (research/positioning-2026-12-09.md has the fact sheet):
//   - install steps, minimum macOS and the changelog: data/releases.json, the same source the other pages read;
//   - the FAQ: Home.dc.html's own FAQ array (homeFaq below, also used by tools/noscript.mjs), plus EXTRA_FAQ;
//   - comparisons: only products whose every printed fact was verified on their own pages
//     (research/competitors-verified-2026-12-09.md), each dated and sourced, with a way to ask for corrections.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// The comparison pages say when their facts were last read. Change it only after re-reading every source on the page.
export const LAST_VERIFIED = '9 December 2026';

export function siteConfig() {
  const box = { window: {} };
  vm.runInNewContext(read('data/site-config.js'), box);
  return box.window.SK_CONFIG;
}
export function releases() {
  const { _comment, ...r } = JSON.parse(read('data/releases.json'));
  return r;
}

// Home's own `const FAQ = [...]`, evaluated with the inputs it reads at runtime (one source for the FAQ).
export function homeFaq({ manual = false } = {}) {
  const m = read('Home.dc.html').match(/const FAQ = (\[[\s\S]*?\n {4}\]);/);
  if (!m) throw new Error('FAQ array not found in Home.dc.html');
  const C = siteConfig();
  return vm.runInNewContext(`(${m[1]})`, { tokenReq: C.tokenRequired !== false, notarized: !!C.notarized, manual });
}

const GET = '/Get%20Sidekick.dc.html';
const PLAY = 'https://play.google.com/store/apps/details?id=com.chetan.connectsuite';
const P = (t) => `<p>${t}</p>`;
const UL = (items) => `<ul>${items.map(i => `<li>${i}</li>`).join('')}</ul>`;
const OL = (items) => `<ol>${items.map(i => `<li>${i}</li>`).join('')}</ol>`;
const A = (href, label) => `<a href="${esc(href)}"${/^https?:/.test(href) ? ' rel="noopener noreferrer"' : ''}>${esc(label)}</a>`;
const S = (h, ...body) => ({ h, body: body.join('\n') });
// Real screenshots of the shipped Mac app (2.1.2) with the Play build, made with demo content only; every private
// region was masked and checked by text recognition before export (research/screenshots/final-2026-12-09/website).
// w and h are the file's pixels; pages show them at half size (2x). test/content-pages.test.mjs reads each file's
// header and checks the numbers, so a resized file can't ship with the wrong box.
export const SHOTS = {
  mirror: { src: '/images/screens/mirror.webp', w: 720, h: 1108, alt: 'Sidekick’s Mirror pane on a Mac, showing a waterfall photo open on the phone’s screen, with Capture, Refresh, Record, Transfer and Rotation controls beside it.' },
  notifications: { src: '/images/screens/notifications.webp', w: 1600, h: 590, alt: 'Sidekick’s Notifications pane on a Mac listing two notifications from the phone: Weekend plans from Asha, and Your parcel is out for delivery.' },
  files: { src: '/images/screens/files.webp', w: 1600, h: 1020, alt: 'Sidekick’s Files pane on a Mac after sending Trip-plan.pdf and Trip-poster.png to the phone, both marked as arrived with the checksum matched.' },
  clipboard: { src: '/images/screens/clipboard.webp', w: 1600, h: 578, alt: 'Sidekick’s Clipboard pane on a Mac with two lines copied on the Mac and sent to the phone: Meeting moved to Thursday, 4 pm, and a packing list.' },
  photos: { src: '/images/screens/photos.webp', w: 960, h: 502, alt: 'Sidekick’s Photos pane on a Mac showing a phone album as a grid of photos and two short videos.' }
};
// Every screenshot sits below the fold (after the steps), so all of them load lazily.
export const FIG = (k) => { const x = SHOTS[k]; return `<figure><img src="${x.src}" alt="${esc(x.alt)}" width="${x.w / 2}" height="${x.h / 2}" loading="lazy" decoding="async"></figure>`; };
export const PRICE = 'Free during the beta; we’ll tell you before anything changes.';

// What every page needs said once, near the end: the limits (positioning §5), written from releases.json.
const needs = (R) => `Sidekick needs a Mac with Apple silicon (M1 or later) on ${esc(R.mac.minOS)}, and an Android phone with ${esc(R.android.minOS)}. Both apps are required, and both devices need to be on the same Wi-Fi, or the Mac on your phone’s hotspot.`;
const getIt = (R) => S('Get Sidekick', P(`${esc(PRICE)} ${needs(R)}`), P(`${A(GET, 'Get Sidekick for Mac')} · ${A(PLAY, 'Get it on Google Play')} · ${A('/install-mac', 'How to install on your Mac')}`));

const GUIDES = (R) => [
  {
    path: '/mirror-android-on-mac', title: 'Mirror your Android screen on a Mac | Sidekick',
    description: 'See your Android phone’s screen in a window on your Mac and tap, swipe and type on it from the Mac, over your own Wi-Fi, with no cable and no developer options.',
    h1: 'Mirror your Android phone’s screen on your Mac', nav: 'Mirror your screen',
    lead: 'Sidekick shows your phone’s screen in a window on your Mac. Click, scroll and type on the Mac and it happens on the phone, over your own Wi-Fi.',
    sections: [
      S('How to do it', OL([
        'Install Sidekick on your Mac and on your Android phone, and scan the pairing code on the Mac with the phone. You only pair once.',
        'On the Mac, open Mirror. Android asks on the phone whether to allow screen sharing: tap Start now. It asks every time a mirroring session starts, and no app can remember that for you.',
        'To tap, swipe and type from the Mac, turn on Sidekick in the phone’s Accessibility settings. Sidekick explains what it reads first, you turn it on yourself, and you can turn it off at any time.'
      ]), FIG('mirror')),
      S('What you can do', UL(['Three quality presets', 'A floating window', 'Save a still of the screen', 'Click, scroll and type on the phone from the Mac'])),
      S('What it can’t do', UL([
        'Banking apps, protected video and the lock screen show as blank while mirroring. Android blanks them, and Sidekick tells you when it happens.',
        'There is no remote power button or volume key: Android doesn’t let apps press hardware keys.',
        'It doesn’t use USB debugging, ADB or developer options, so it can’t do things that only those allow.'
      ])),
      getIt(R)
    ]
  },
  {
    path: '/android-notifications-on-mac', title: 'Android notifications on your Mac, with replies | Sidekick',
    description: 'Get your Android phone’s notifications on your Mac and reply from the keyboard where the app allows it. No account, no cloud: the phone talks to your Mac.',
    h1: 'Get your Android notifications on your Mac', nav: 'Notifications on your Mac',
    lead: 'Sidekick brings your phone’s notifications to your Mac. When the app that sent one offers a reply, you answer from the Mac’s keyboard and it goes back through the phone.',
    sections: [
      S('How to do it', OL([
        'Install Sidekick on your Mac and your Android phone, and pair them by scanning the code on the Mac.',
        'On the phone, allow Sidekick to read notifications when it asks. It explains why first, and you can say Not now.',
        'Notifications now arrive on the Mac. Dismiss one on the Mac and it’s dismissed on the phone.'
      ]), FIG('notifications')),
      S('What you can do', UL(['Read notifications on the Mac', 'Reply where the app offers a reply, including many chat apps', 'Use the actions an app offers', 'Dismiss on the Mac, dismissed on the phone'])),
      S('What it can’t do', UL([
        'Replying answers the notification. It isn’t a full client for the chat app.',
        'The Google Play version of the phone app doesn’t read text messages or your call log. Calls still show on the Mac, and you can dial, answer or decline there; the call audio stays on the phone.'
      ])),
      getIt(R)
    ]
  },
  {
    path: '/transfer-files-android-to-mac', title: 'Transfer files Android to Mac, without a cable | Sidekick',
    description: 'Move files and photos between Android and Mac over your own Wi-Fi: browse the folders you share, save photos to the Mac, drop files to send them back.',
    h1: 'Transfer files and photos between Android and Mac, without a cable', nav: 'Transfer files and photos',
    lead: 'Sidekick moves files both ways between your Android phone and your Mac over your own Wi-Fi or your phone’s hotspot. There is no cable, no account and no cloud upload in between.',
    sections: [
      S('How to do it', OL([
        'Install Sidekick on your Mac and your phone, and pair them by scanning the code on the Mac.',
        'On the phone, choose the folders you want to share with the Mac. Only those can be browsed.',
        'On the Mac, browse those folders and your photos and videos, save the ones you want, and drop files onto Sidekick to send them to the phone. Files you send land in Download/ConnectSuite on the phone.'
      ]), FIG('files')),
      S('Photos and videos', P('Browse your phone’s photos and videos by album, open them full-window, select several and save them to the Mac, or drag them to Finder.')),
      S('When the USB cable doesn’t work', P('Sidekick doesn’t use the cable at all. It sends files over your local network, so a phone that doesn’t show up on the Mac over USB doesn’t stop it. Both devices only need to be on the same Wi-Fi, or the Mac on your phone’s hotspot.')),
      S('What it can’t do', UL([
        'Android keeps the Download folder itself off-limits to apps, so files sitting directly in Download can’t be browsed. Folders inside it can be shared.',
        'Files up to 64 MiB are checked with SHA-256 when they reach the Mac; larger ones are marked as not checked.',
        'It doesn’t work across the internet when you’re away from that network.'
      ])),
      getIt(R)
    ]
  },
  {
    path: '/copy-paste-android-mac', title: 'Copy and paste between Android and Mac | Sidekick',
    description: 'Share the clipboard between your Android phone and your Mac: copy on one, paste on the other, and what Android does and doesn’t allow, explained.',
    h1: 'Copy on your Mac, paste on your Android phone, and back', nav: 'Copy and paste',
    lead: 'Sidekick shares your clipboard in both directions. Mac to phone works on its own; phone to Mac works the way Android allows, which is explained below.',
    sections: [
      S('Mac to phone', P('Text you copy on the Mac reaches the phone, which offers it in a notification: tap to use it. If you prefer, let it apply by itself in Sidekick’s settings on the phone.'), FIG('clipboard')),
      S('Phone to Mac', P('Text you copy on the phone comes across while Sidekick is open on the phone. You can also select text in most apps and choose Send to Mac from the text toolbar. Some apps, such as chat apps’ message bubbles, show their own menu instead of Android’s, and Send to Mac can’t appear there: open Sidekick to send from those.'), P('Why only then: since Android 10, apps can’t read the clipboard in the background. That’s Android’s rule for every app, not a Sidekick setting.')),
      S('History', P('Clipboard history is searchable and stays in memory only. It isn’t written to disk.')),
      getIt(R)
    ]
  }
];

// Facts from research/competitors-verified-2026-12-09.md, fetched 2026-12-09. Each row there is marked verified on
// every field printed here; a product with an unverified field gets no page (test/content-pages.test.mjs keeps the list).
const SIDEKICK_COL = (R) => ({
  what: 'Your Android phone on your Mac: notifications with replies, calls (dial, answer, decline; audio stays on the phone), photos, files both ways, clipboard, media controls, and screen mirroring with control.',
  platforms: `Mac with Apple silicon on ${R.mac.minOS}; Android phone with ${R.android.minOS}.`,
  price: PRICE,
  source: 'Closed source.',
  setup: 'Pair once by scanning a code. No account, no USB debugging, no developer options.',
  network: 'Same Wi-Fi, or the Mac on your phone’s hotspot. No cloud.'
});
export const COMPARISONS = [
  {
    slug: 'kde-connect', name: 'KDE Connect',
    description: 'KDE Connect links phones and computers across Linux, Windows and macOS; Sidekick puts your Android phone on your Mac, screen included. What each one does.',
    intro: 'Both connect an Android phone to a computer over your own network, with no account. KDE Connect is a free, open-source project for many platforms; Sidekick is made for one Android phone and one Mac, and includes screen mirroring with control.',
    them: {
      what: 'Shares files and links, browses the phone’s files, shows notifications with SMS reply, shares the clipboard, uses the phone as a remote input device, controls media, runs commands and finds your device. Its site: “Enabling communication between all your devices.”',
      platforms: 'Linux, Windows, macOS, Android, iOS and SailfishOS.',
      price: 'Free (donations welcome).',
      source: 'Open source (GPL).',
      setup: 'No account. On the Mac, a download from its site or Homebrew; the download is signed with K Desktop Environment e.V.’s Developer ID and notarized by Apple.',
      network: 'Same network.'
    },
    pickThem: ['You use Linux or Windows, or an iPhone, as well as a Mac.', 'You want open source.', 'You want to run commands on the computer from the phone, or use the phone as a remote input device.'],
    pickUs: ['You want to see your phone’s screen on your Mac and tap, swipe and type on it from there. Screen mirroring isn’t in the feature list on KDE Connect’s site.'],
    sources: [['kdeconnect.kde.org', 'https://kdeconnect.kde.org/'], ['KDE Connect downloads', 'https://kdeconnect.kde.org/download.html'], ['KDE Connect on Google Play', 'https://play.google.com/store/apps/details?id=org.kde.kdeconnect_tp']]
  },
  {
    slug: 'localsend', name: 'LocalSend',
    description: 'LocalSend sends files between almost any devices; Sidekick puts your Android phone on your Mac. What each one does, from each project’s own pages.',
    intro: 'Both move things between devices on your own network without a cloud account. LocalSend is a file and text sender for almost every platform; Sidekick connects one Android phone to one Mac and does more than files.',
    them: {
      what: 'Sends files and text between devices on the local network, encrypted, with an optional PIN. Its site: “Share files without the cloud. Fast, private, offline.”',
      platforms: 'Windows, macOS, Linux, Android and iOS.',
      price: 'Free, no ads.',
      source: 'Open source (Apache-2.0).',
      setup: 'No account. Open the app on both devices.',
      network: 'Same local network.'
    },
    pickThem: ['You need Windows, Linux or an iPhone as well as a Mac and Android.', 'You only want to send files and text.', 'You want open source.'],
    pickUs: ['You want your phone’s notifications, calls, clipboard, photos and screen on your Mac, not only files.', 'You want to browse the phone’s shared folders from the Mac.'],
    sources: [['localsend.org', 'https://localsend.org/'], ['LocalSend on GitHub', 'https://github.com/localsend/localsend'], ['LocalSend on Google Play', 'https://play.google.com/store/apps/details?id=org.localsend.localsend_app']]
  },
  {
    slug: 'scrcpy', name: 'scrcpy',
    description: 'scrcpy mirrors and controls Android through USB debugging; Sidekick needs no developer options. What each one does, from each project’s own pages.',
    intro: 'Both show your Android phone’s screen on a computer and let you control it. scrcpy is a free, open-source tool that works through Android’s USB debugging; Sidekick works without developer options and adds the rest of the phone.',
    them: {
      what: 'Displays and controls an Android device from a computer, with audio forwarding (Android 11+) and recording.',
      platforms: 'Linux, Windows and macOS; Android 5.0 or later.',
      price: 'Free.',
      source: 'Open source (Apache-2.0).',
      setup: 'Needs USB debugging (ADB) turned on in the phone’s developer options, except in its OTG mode.',
      network: 'USB, or wireless over TCP/IP.'
    },
    pickThem: ['You’re comfortable turning on USB debugging.', 'You want audio forwarding or recording built into the mirror tool.', 'You use Windows or Linux, or a phone older than Android 10.', 'You want open source.'],
    pickUs: ['You don’t want to turn on developer options or USB debugging.', 'You also want notifications, calls, files, photos and the clipboard on your Mac.'],
    sources: [['scrcpy on GitHub', 'https://github.com/Genymobile/scrcpy']]
  },
  {
    slug: 'quick-share', name: 'Quick Share',
    description: 'Quick Share can send files to a Mac through AirDrop on supported phones; Sidekick keeps your phone linked to your Mac. What each one does, and when.',
    intro: 'If you only need to send a file from your phone to your Mac, Quick Share may already do it, with nothing to install on the Mac. Sidekick is for keeping your phone connected to your Mac all day.',
    them: {
      what: 'Google’s sharing built into Android. It can send files to “an iPhone, iPad, or macOS device” through AirDrop on supported phones; the Mac sets AirDrop to “Everyone for 10 minutes” and accepts.',
      platforms: 'Android. Sending to a Mac through AirDrop works on “Pixel 8a or later” and “Certain Samsung, Oppo, OnePlus, Vivo, Xiaomi, Honor, Transsion, and Motorola devices”. Other phones send a QR code and a link; the files stay available “for 24 hours on Google servers”, and both devices need internet access.',
      price: 'Free.',
      source: 'Proprietary (Google).',
      setup: 'Nothing to install on the Mac.',
      network: 'Nearby devices; the QR-code route goes through Google’s servers.'
    },
    pickThem: ['You only want to send files and photos to the Mac now and then.', 'Your phone is on Google’s list for AirDrop sharing.', 'You don’t want to install anything on the Mac.'],
    pickUs: ['You want notifications, calls, the clipboard and the phone’s screen on your Mac too.', 'You want to browse the phone’s shared folders from the Mac and send files back.', 'Your phone isn’t on Google’s list for AirDrop sharing, and you don’t want files going through a server.'],
    sources: [['Google: Share content with Quick Share', 'https://support.google.com/android/answer/9286773?hl=en'], ['android.com: Quick Share', 'https://www.android.com/quick-share/']]
  }
];
const ROWS = [['what', 'What it does'], ['platforms', 'Platforms'], ['price', 'Price'], ['source', 'Source code'], ['setup', 'Setup'], ['network', 'Network']];
const comparePage = (c, R, C) => ({
  path: `/vs/${c.slug}`, kind: 'compare', title: `Sidekick vs ${c.name}: which one do you need? | Sidekick`,
  description: c.description, h1: `Sidekick and ${c.name}: which one do you need?`, nav: `Sidekick and ${c.name}`, lead: esc(c.intro),
  sections: [
    S('Side by side', `<table><thead><tr><th scope="col"></th><th scope="col">${esc(c.name)}</th><th scope="col">Sidekick</th></tr></thead><tbody>${ROWS.map(([k, label]) => `<tr><th scope="row">${label}</th><td data-label="${esc(c.name)}">${esc(c.them[k])}</td><td data-label="Sidekick">${esc(SIDEKICK_COL(R)[k])}</td></tr>`).join('')}</tbody></table>`),
    S(`${c.name} is the better choice if`, UL(c.pickThem.map(esc))),
    S('Sidekick is the better choice if', UL(c.pickUs.map(esc))),
    S('Sources', P(`Facts about ${esc(c.name)} come from its own pages, read on ${LAST_VERIFIED}:`), UL(c.sources.map(([l, u]) => A(u, l))),
      P(`<strong>Last verified on ${LAST_VERIFIED}.</strong> Something wrong or out of date? ${A(`mailto:${C.supportEmail}?subject=${encodeURIComponent('Correction: Sidekick vs ' + c.name)}`, 'Email us')} and we’ll correct it.`)),
    getIt(R)
  ]
});

// Questions people search for that the home FAQ doesn't answer (research/intent-map-2026-12-09.md).
const EXTRA_FAQ = [
  ['Can I read my texts or call history on the Mac?', 'No. The Sidekick app on Google Play doesn’t read text messages or your call log. Calls still show on the Mac, and you can dial, answer or decline from there; the call audio stays on the phone.'],
  ['Do I need developer options or USB debugging?', 'No. Sidekick doesn’t use USB debugging, ADB or developer options. Controlling the phone from the Mac uses Android’s Accessibility setting, which you turn on yourself and can turn off at any time.'],
  ['Does it reconnect by itself?', 'Once paired, the Mac and the phone find each other again when both are on the same network and Sidekick is running on the Mac. Turn on Start on login in the Mac app’s settings and it opens with your Mac. On our test phone, a Samsung Galaxy running a development build, we checked that the link comes back after the phone restarts, after an app update and after Android’s deep sleep. Some phone brands pause background apps to save battery; the setup guide shows where to let Sidekick keep running.'],
  ['Is Sidekick free?', PRICE]
];

const INFO = (R, C) => [
  {
    path: '/faq', title: 'Sidekick questions: Android to Mac, answered | Sidekick',
    description: 'What you need, accounts and the cloud, texts and calls, developer options, reconnecting, and why macOS asks before the first launch: Sidekick, answered.',
    h1: 'Questions about Sidekick', nav: 'Questions',
    lead: 'The questions people ask before they install Sidekick, answered plainly.',
    faq: [...homeFaq({ manual: false }), ...EXTRA_FAQ],
    sections: [...homeFaq({ manual: false }), ...EXTRA_FAQ].map(([q, a]) => S(q, P(esc(a))))
  },
  {
    path: '/install-mac', title: 'Install Sidekick on your Mac, step by step | Sidekick',
    description: 'How to install the Sidekick Mac app: the steps, why macOS asks you to confirm the first launch while the app isn’t notarized by Apple yet, and what you need.',
    h1: 'Install Sidekick on your Mac', nav: 'Install on Mac',
    lead: C.notarized ? 'Open the download and drag Sidekick into Applications.' : 'The Mac app isn’t notarized by Apple yet, so macOS asks you to confirm the first time you open it. These steps take a minute, and you only do them once. You never need to turn off Gatekeeper.',
    sections: [
      S('What you need', P(needs(R))),
      S('Steps', P(`First, ${A(GET, 'download Sidekick for Mac')}.`), OL(R.mac.installSteps.map(esc))),
      S('Then, on your phone', P(`Install ${A(PLAY, 'Sidekick from Google Play')} and scan the code the Mac shows. You only pair once.`)),
      S('Why the extra step?', P('Apple notarization is a check Apple runs on apps distributed outside the App Store. Sidekick’s Mac app hasn’t been through it yet, so macOS can’t confirm who made it and asks you instead. Open Anyway in Privacy & Security is Apple’s own way to allow one app you trust.'))
    ]
  },
  {
    path: '/changelog', title: 'Sidekick changelog: what changed in each version | Sidekick',
    description: 'What changed in each version of the Sidekick Mac app, newest first, with release dates.',
    h1: 'Changelog', nav: 'Changelog',
    lead: 'What changed in each version of Sidekick, newest first. Older entries describe the build of their time: the Google Play version of the phone app doesn’t include texts or the call log.',
    sections: R.changelog.map(c => S(`Version ${c.version}${c.date ? ` · ${c.date}` : ''}`, UL(c.items.map(esc))))
  },
  {
    path: '/about', title: 'About Sidekick and who makes it | Sidekick',
    description: `Sidekick is made by ${C.publisher}, in ${C.publisherAddress}. How it’s built, what it doesn’t collect, and how to get in touch.`,
    h1: 'About Sidekick', nav: 'About',
    lead: `Sidekick is made by ${esc(C.publisher)}, in ${esc(C.publisherAddress)}.`,
    sections: [
      S('What it is', P('Two apps, one for your Mac and one for your Android phone, that connect directly over your own network. You pair them once by scanning a code.')),
      S('How it’s built', UL(['No Sidekick account and no Sidekick server: the phone and the Mac talk to each other directly.', 'The connection uses TLS 1.3, and each side checks the other’s certificate, saved when you pair.', 'The apps have no ads, analytics or crash reporting.', 'Every feature is optional and asks for its own permission.'])),
      S('Get in touch', P(`Questions, problems and corrections: ${A(`mailto:${C.supportEmail}`, C.supportEmail)}.`), P(`What changed recently: the ${A('/changelog', 'changelog')}. What’s planned: ${A('/Roadmap.dc.html', 'the roadmap')}.`))
    ]
  },
  {
    path: '/press', title: 'Sidekick press kit: facts, logos and descriptions | Sidekick',
    description: 'The Sidekick press kit: a fact sheet, short descriptions you can quote, the logo files, the honest limits and how to reach the developer.',
    h1: 'Press kit', nav: 'Press kit',
    lead: 'Everything you need to write about Sidekick, free to use when writing about it.',
    sections: [
      S('Fact sheet', UL([
        '<strong>Name:</strong> Sidekick', `<strong>Developer:</strong> ${esc(C.publisher)}, ${esc(C.publisherAddress)}`,
        '<strong>What it does:</strong> puts your Android phone on your Mac: notifications with replies, calls, photos, files both ways, clipboard, media controls and screen mirroring with control.',
        `<strong>Platforms:</strong> ${needs(R)}`, `<strong>Price:</strong> ${esc(PRICE)}`,
        `<strong>Current Mac version:</strong> ${esc(R.version)}`,
        `<strong>Links:</strong> ${A('https://sidekickapp.in/', 'sidekickapp.in')} · ${A(PLAY, 'Google Play')}`
      ])),
      S('Descriptions', P('<strong>One line:</strong> Sidekick puts your Android phone on your Mac: notifications, calls, photos, files, clipboard and the screen, in one app over your own Wi-Fi.'),
        P('<strong>Short:</strong> Install Sidekick on your Mac and your Android phone, scan one QR code, and your phone’s notifications, photos, files, clipboard and screen are on your Mac. No account, no cable, no developer settings.')),
      S('Honest limits', UL(['Macs with Apple silicon only; no Intel Macs.', 'The Mac app isn’t notarized by Apple yet.', 'The Google Play version doesn’t read text messages or the call log.', 'Call audio stays on the phone.', 'Both devices need the same network; it doesn’t work across the internet.'])),
      S('Logo', P(`${A('/LOGOS/main_logo.png', 'Main logo (PNG)')} · ${A('/LOGOS/head_logo.png', 'Small logo (PNG)')} · ${A('/icons/og-image.png', 'Share image, 1200×630 (PNG)')}`)),
      S('Screenshots', P(`New screenshots are being made. Until then, ${A(`mailto:${C.supportEmail}?subject=${encodeURIComponent('Sidekick press: screenshots')}`, 'email us')} and we’ll send current ones.`)),
      S('Contact', P(A(`mailto:${C.supportEmail}`, C.supportEmail)))
    ]
  }
];

export function contentPages() {
  const R = releases(), C = siteConfig();
  const all = [
    ...GUIDES(R).map(p => ({ ...p, kind: 'guide' })),
    ...COMPARISONS.map(c => comparePage(c, R, C)),
    ...INFO(R, C).map(p => ({ ...p, kind: 'info' }))
  ];
  return all.map(p => ({ ...p, file: p.path.slice(1).replace(/\//g, '-') + '.html' }));
}

const STYLE = `*{box-sizing:border-box}body{margin:0;font-family:Inter,system-ui,sans-serif;color:#17142E;background:#F6F3EC;line-height:1.6;font-size:17px}
a{color:#5B3DF5;text-underline-offset:4px}.skip{position:absolute;left:-999px}.skip:focus{left:16px;top:16px;background:#fff;padding:8px 12px;z-index:9}
header,main,footer>div{max-width:920px;margin:0 auto;padding:0 clamp(20px,4.5vw,40px)}
header{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:16px;padding-top:24px;padding-bottom:24px}
.brand{display:flex;align-items:center;min-height:44px;gap:10px;color:#17142E;text-decoration:none;font:700 24px/1 'Bricolage Grotesque',sans-serif}
.cta{min-height:48px;padding:0 24px;border-radius:999px;background:#C6FF33;border:1.5px solid #17142E;color:#17142E;font-weight:600;display:inline-flex;align-items:center;text-decoration:none}
h1{font:800 clamp(38px,5vw,60px)/1 'Bricolage Grotesque',sans-serif;letter-spacing:-0.04em;margin:24px 0 20px}
h2{font:800 clamp(26px,3vw,34px)/1.1 'Bricolage Grotesque',sans-serif;letter-spacing:-0.03em;margin:44px 0 14px}
.lead{font-size:19px;color:#55526B;max-width:720px}li{margin:0 0 8px}
figure{margin:28px 0}figure img{display:block;max-width:100%;height:auto;border-radius:14px;border:1px solid rgba(23,20,46,0.12);background:#fff}
table{width:100%;border-collapse:collapse;font-size:16px;background:#fff}th,td{text-align:left;vertical-align:top;padding:12px 14px;border-top:1px solid rgba(23,20,46,0.12)}thead th{border-top:0;background:#EDE9DF}
@media (max-width:640px){table,tbody,tr,th,td{display:block}thead{display:none}tbody th{background:#EDE9DF}td{border-top:0;padding-top:6px}td::before{content:attr(data-label);display:block;font-weight:600;color:#55526B;font-size:14px}}
footer{margin-top:72px;background:#EDE9DF;padding:40px 0;font-size:15px;color:#55526B}footer nav{display:flex;flex-wrap:wrap;gap:32px 56px}footer nav div{display:flex;flex-direction:column;gap:0;min-width:150px}footer strong{color:#17142E}footer nav a{min-height:44px;display:flex;align-items:center}`;

export function renderContentPage(page, pages, origin) {
  const C = siteConfig();
  const url = origin + page.path;
  const img = `${origin}/icons/og-image.png`;
  const group = (kind) => pages.filter(p => p.kind === kind).map(p => A(p.path, p.nav)).join('');
  const body = page.sections.map(s => `<section>\n<h2>${esc(s.h)}</h2>\n${s.body}\n</section>`).join('\n');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">
<meta name="theme-color" content="#F6F3EC">
<meta name="color-scheme" content="light">
<link rel="stylesheet" href="/mobile.css">
<title>${esc(page.title)}</title>
<meta name="description" content="${esc(page.description)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Sidekick">
<meta property="og:title" content="${esc(page.title)}">
<meta property="og:description" content="${esc(page.description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${img}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${img}">
<link rel="icon" href="/favicon.ico">
<link href="/fonts/fonts.css" rel="stylesheet">
<style>${STYLE}</style>
${contentJsonLd(page, origin)}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header><a class="brand" href="/"><img src="/LOGOS/head_logo.png" alt="" width="48" height="24">Sidekick</a><a class="cta" href="${GET}">Get Sidekick</a></header>
<main id="main">
<article>
<h1>${esc(page.h1)}</h1>
<p class="lead">${page.lead}</p>
${body}
</article>
</main>
<footer><div>
<nav aria-label="More from Sidekick">
<div><strong>Guides</strong>${group('guide')}</div>
<div><strong>Compare</strong>${group('compare')}</div>
<div><strong>Sidekick</strong>${A('/', 'Home')}${group('info')}${A('/Support.dc.html#privacy', 'Privacy')}</div>
</nav>
<p>© 2026 ${esc(C.publisher)}. The phone-to-Mac connection stays on your own network.</p>
<p>Android is a trademark of Google LLC. Mac and macOS are trademarks of Apple Inc., registered in the U.S. and other countries.</p>
</div></footer>
</body>
</html>
`;
}

// Structured data for a content page: a BreadcrumbList (Home, then the page; /vs has no page of its own) and, on /faq,
// a FAQPage with exactly the questions and answers the page prints.
const ld = (data) => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
export function contentJsonLd(page, origin) {
  const out = [ld({
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: origin + '/' },
      { '@type': 'ListItem', position: 2, name: page.nav, item: origin + page.path }
    ]
  })];
  if (page.faq) out.push(ld({
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: page.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } }))
  }));
  return out.join('\n');
}

// What the Play build does (positioning fact F5). Nothing on the roadmap goes here until it ships.
export const FEATURES = [
  'Android notifications on the Mac, with replies where the app allows',
  'Calls on the Mac: dial, answer or decline (call audio stays on the phone)',
  'Browse the phone’s photos and videos from the Mac',
  'Send files both ways between Android and Mac',
  'Shared clipboard between Android and Mac',
  'Media controls for what plays on the phone',
  'Screen mirroring with tap, swipe and typing from the Mac'
];

// The home page's structured data (automated site): one @graph of the website, its maker and the app, joined by @id.
// Real facts only: no rating or review markup until there are real ratings to cite (the Play listing shows none yet),
// and sameAs names only the Google Play listing.
export function softwareJsonLd(origin) {
  const R = releases(), C = siteConfig();
  const id = (k) => `${origin}/#${k}`;
  return ld({
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebSite', '@id': id('website'), url: origin + '/', name: 'Sidekick', inLanguage: 'en', publisher: { '@id': id('person') } },
      { '@type': 'Person', '@id': id('person'), name: C.publisher, url: origin + '/about' },
      {
        '@type': 'SoftwareApplication', '@id': id('app'), name: 'Sidekick',
        description: 'Puts your Android phone on your Mac: notifications with replies, calls, photos, files both ways, clipboard and screen mirroring, over your own Wi-Fi.',
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: `macOS (Apple silicon), ${R.mac.minOS}; Android, ${R.android.minOS}`,
        url: origin + '/', downloadUrl: R.android.storeUrl, softwareVersion: R.version, featureList: FEATURES,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
        author: { '@id': id('person') }, publisher: { '@id': id('person') },
        sameAs: [R.android.storeUrl]
      }
    ]
  });
}
