// GENERATED from data/releases.json by scripts/data-sync.mjs; do not edit by hand.
// Release facts: 2.1.3, Apple silicon (arm64) only. Size and SHA-256 stay null until the staged DMG exists.
window.SK_RELEASES = {
  "version": "2.1.3",
  "mac": {
    "minOS": "macOS 12 (Monterey) or later",
    "betaDriveUrl": "https://drive.google.com/drive/folders/1dKfJlOaXiSCCwgYlXflQ8HTDWv8lIbhL",
    "builds": {
      "arm64": {
        "label": "Apple silicon",
        "file": "Sidekick-2.1.3-arm64.dmg",
        "bytes": 121796297,
        "sha256": "f48671964694a0e3d7f1d08d462f1e837da0ff260712cd880a9a038fb8336823"
      }
    },
    "installSteps": [
      "Open Sidekick-2.1.3-arm64.dmg and drag Sidekick into Applications.",
      "Open Sidekick from Applications. macOS says it could not verify the app, because this beta isn't notarized by Apple yet. Choose Done.",
      "Open System Settings › Privacy & Security, scroll to the message about Sidekick, click Open Anyway and enter your Mac password, then click Open Anyway again in the dialog that follows. You only do this once. Never turn off Gatekeeper: nothing here needs it.",
      "A new install doesn't ask for a keychain password. If you're updating from an earlier Sidekick, macOS may ask once to use “Sidekick Safe Storage” in your keychain: enter your Mac password and click Always Allow. If you click Deny, nothing is lost: quit Sidekick, open it again and click Always Allow.",
      "If macOS asks whether Sidekick may find devices on your local network, click Allow. Sidekick then shows a code for your phone to scan."
    ]
  },
  "android": {
    "minOS": "Android 10 or later",
    "storeUrl": "https://play.google.com/store/apps/details?id=com.chetan.connectsuite",
    "playTestUrl": "https://play.google.com/apps/internaltest/4700743324703460563"
  },
  "changelog": [
    {
      "version": "2.1.3",
      "date": "18 December 2026",
      "items": [
        "If a different device answers at your phone's address — for example after Sidekick was reinstalled or its data cleared on the phone — the Mac now says so, instead of suggesting a Wi-Fi problem.",
        "Settings › Connection shows that pairing is the step that failed and how to pair again. Your pairing is kept until you choose Forget this phone."
      ]
    },
    {
      "version": "2.1.2",
      "date": "4 December 2026",
      "items": [
        "Fixes pairing on fresh installs: a new install pairs on the first scan with no keychain password prompt (tested on a new macOS user account).",
        "macOS now asks for local network access as soon as the pairing code is on screen.",
        "If the Mac can't reach the phone, the pairing screen says so, shows where to turn on Local Network access, and lists the other usual causes: same Wi-Fi, VPN off, firewall.",
        "A Copy diagnostics button saves a short report to send with a problem.",
        "Updating from 2.1.1 may ask for your Mac password once, to move the pairing key out of the keychain. Choose Always Allow; choosing Deny keeps your pairing."
      ]
    },
    {
      "version": "2.1.1",
      "date": "1 December 2026",
      "items": [
        "Free public build with no access token.",
        "A simpler menu bar: your phone's name, Stop Mirroring and Clipboard Sync.",
        "A link-health status pill and guided reconnect when the phone can't be reached.",
        "Send progress with speed and time left, and a Transfers list with cancel, reorder and pause.",
        "A full-window photo viewer, multi-select with Save to Mac, and dragging several files to Finder.",
        "Clipboard search, recording the mirror to a file, and notifications grouped by app.",
        "An interrupted file copy of up to 64 MB resumes instead of starting again."
      ]
    },
    {
      "version": "2.0.2",
      "date": "11 November 2026",
      "items": [
        "The Mac app no longer asks for a beta token. It opens and pairs with nothing to enter.",
        "A phone address typed on the Mac with its port, the way the phone shows it, now connects.",
        "When the Mac can't reach the phone, the pairing screen says what happened and what to do next, instead of only “no answer”.",
        "The pairing screen points to macOS's Local Network setting and has a button that opens it.",
        "The pairing code names the Mac's Wi-Fi or Ethernet address rather than a VPN's."
      ]
    },
    {
      "version": "2.0.1",
      "date": "14 October 2026",
      "items": [
        "A Paste token button on the token screen.",
        "Pasted tokens are cleaned up automatically, and the app says plainly when the text you pasted isn't a token (for example, a download checksum).",
        "A short note before macOS may ask for your Mac password: choose Always Allow so it doesn't ask again."
      ]
    },
    {
      "version": "2.0.0",
      "date": null,
      "items": [
        "Sidekick name and look across the Mac app and the phone app.",
        "Pair once by scanning a QR code; the link is TLS 1.3 with certificate pinning.",
        "Screen mirroring with control, notifications with replies, messages, calls, files, photos, clipboard history, apps and a media remote.",
        "First-launch access token on the Mac app."
      ]
    }
  ]
};
