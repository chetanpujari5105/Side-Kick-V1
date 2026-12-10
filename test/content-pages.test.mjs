// The server-rendered content pages (scripts/content-pages.mjs, research/positioning-2026-12-09.md): guides,
// comparisons, FAQ, install, changelog, press and about. Automated site only, each at a clean address (vercel.json),
// in the sitemap, readable with no JavaScript. Plus the claims these pages and the home page must keep true.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { contentPages, COMPARISONS, LAST_VERIFIED, PRICE } from '../scripts/content-pages.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DIST = path.join(ROOT, 'dist');
const KEY = '0x4AAAAAAAtestsitekeyonly';
const ORIGIN = 'https://example.test';
const build = (mode) => spawnSync(process.execPath, ['scripts/build-site.mjs'], { cwd: ROOT, env: { PATH: process.env.PATH, VERCEL: '1', SITE_MODE: mode, TURNSTILE_SITE_KEY: KEY, APP_ORIGIN: ORIGIN }, encoding: 'utf8' });
const read = (f) => fs.readFileSync(path.join(DIST, f), 'utf8');
const has = (f) => fs.existsSync(path.join(DIST, f));
const restoreLocal = () => execFileSync(process.execPath, ['scripts/build-site.mjs', '--local'], { cwd: ROOT, stdio: 'ignore' });
const visible = (html) => html.replace(/<head>[\s\S]*?<\/head>/, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ');
const distText = () => { const out = []; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const q = path.join(d, e.name); if (e.isDirectory()) walk(q); else if (/\.(html|js|json|txt|xml)$/.test(e.name)) out.push([path.relative(DIST, q), fs.readFileSync(q, 'utf8')]); } }; walk(DIST); return out; };
const PAGES = contentPages();

// The products whose every printed fact was verified on their own pages (research/competitors-verified-2026-12-09.md,
// scripts/record.py). A comparison page for anything else needs that verification first, then a line here.
const VERIFIED_FOR_COMPARISON = ['kde-connect', 'localsend', 'scrcpy', 'quick-share'];

test('every content page has exactly one vercel.json rewrite to its file, and no rewrite points at a page that is not one', () => {
  const rw = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8')).rewrites;
  const toPages = rw.filter(r => /\.html$/.test(r.destination) && r.source !== '/');
  assert.deepEqual(toPages.map(r => [r.source, r.destination]), PAGES.map(p => [p.path, '/' + p.file]));
  assert.equal(new Set(PAGES.map(p => p.path)).size, PAGES.length, 'paths are unique');
});

test('automated build: each content page is complete HTML a crawler can read, with its own title, description and canonical', () => {
  const r = build('automated');
  assert.equal(r.status, 0, r.stderr);
  const titles = new Set(), descs = new Set();
  for (const p of PAGES) {
    assert.ok(has(p.file), `${p.file} is built`);
    const html = read(p.file);
    const head = html.split('</head>')[0];
    assert.match(html, /^<!DOCTYPE html>\n<html lang="en">/, `${p.file}: doctype and lang`);
    assert.equal((html.match(/<h1>/g) || []).length, 1, `${p.file}: one h1`);
    assert.ok(!html.includes('{{'), `${p.file}: no template placeholders`);
    const title = head.match(/<title>([^<]+)<\/title>/)[1];
    const desc = head.match(/<meta name="description" content="([^"]+)">/)[1];
    assert.ok(title.length <= 60, `${p.file}: title ${title.length} chars`);
    assert.ok(desc.length >= 70 && desc.length <= 160, `${p.file}: description ${desc.length} chars`);
    titles.add(title); descs.add(desc);
    assert.deepEqual([...head.matchAll(/<link rel="canonical" href="([^"]+)">/g)].map(m => m[1]), [ORIGIN + p.path], `${p.file}: one canonical`);
    assert.match(head, new RegExp(`<meta property="og:image" content="${ORIGIN.replace(/\./g, '\\.')}/icons/og-image\\.png">`));
    assert.ok(!/name="robots"/.test(head), `${p.file}: indexable`);
    assert.ok(head.includes('/_vercel/insights/script.js'), `${p.file}: counted like the other pages (Support › Privacy says so)`);
    for (const q of PAGES) assert.ok(html.includes(`href="${q.path}"`), `${p.file}: links to ${q.path}`);
    assert.ok(visible(html).split(/\s+/).filter(Boolean).length >= 120, `${p.file}: has real text`);
  }
  assert.equal(titles.size, PAGES.length, 'titles are unique');
  assert.equal(descs.size, PAGES.length, 'descriptions are unique');
  const footer = read('SiteFooter.dc.html');
  for (const p of PAGES.filter(p => p.kind !== 'info' || ['/faq', '/install-mac', '/press', '/about'].includes(p.path))) assert.ok(footer.includes(`'${p.path}'`), `the site footer links ${p.path}`);
  restoreLocal();
});

test('manual build: no content page and no footer link to one', () => {
  const r = build('manual');
  assert.equal(r.status, 0, r.stderr);
  for (const p of PAGES) assert.ok(!has(p.file), `${p.file} is not in the manual site`);
  const footer = read('SiteFooter.dc.html');
  for (const p of PAGES) assert.ok(!footer.includes(`'${p.path}'`), `manual footer does not link ${p.path}`);
  restoreLocal();
});

test('comparison pages: only verified products, each dated, sourced, fair both ways, with a way to ask for corrections', () => {
  assert.deepEqual(COMPARISONS.map(c => c.slug), VERIFIED_FOR_COMPARISON);
  const r = build('automated');
  assert.equal(r.status, 0, r.stderr);
  for (const c of COMPARISONS) {
    const html = read(`vs-${c.slug}.html`);
    assert.ok(html.includes(`Last verified on ${LAST_VERIFIED}.`), `${c.slug}: dated`);
    assert.match(html, /href="mailto:[^"?]+\?subject=Correction/, `${c.slug}: corrections link`);
    const sources = [...html.matchAll(/<a href="(https:[^"]+)" rel="noopener noreferrer">/g)].map(m => m[1]).filter(u => !/sidekickapp\.in|com\.chetan\.connectsuite/.test(u));
    assert.ok(sources.length >= 1, `${c.slug}: links its sources`);
    assert.ok(html.includes(`<h2>${c.name} is the better choice if</h2>`), `${c.slug}: says when the other product is better`);
  }
  restoreLocal();
});

test('claims: no file says macOS 11 (the app is built for macOS 12), no superlatives, and the price line is the owner’s', () => {
  assert.match(JSON.parse(fs.readFileSync(path.join(ROOT, 'data/releases.json'), 'utf8')).mac.minOS, /^macOS 12 /);
  for (const mode of ['manual', 'automated']) {
    const r = build(mode);
    assert.equal(r.status, 0, r.stderr);
    const bad = distText().filter(([, t]) => /macOS 11|Big Sur/.test(t)).map(([f]) => f);
    assert.deepEqual(bad, [], `${mode}: files that still say macOS 11`);
  }
  // The automated build is the one in dist/ now.
  for (const p of PAGES) {
    const text = visible(read(p.file));
    assert.ok(!/\b(best|#1|number one|fastest|the only (app|one|tool|way)|the first (app|tool|one) to)\b/i.test(text), `${p.file}: no superlatives`);
  }
  assert.equal(PRICE, 'Free during the beta; we’ll tell you before anything changes.');
  assert.ok(read('Home.dc.html').includes(PRICE), 'the home page carries the price line');
  restoreLocal();
});

test('home: SoftwareApplication data on the automated site with no rating or review markup; no SMS feature advertised', () => {
  const r = build('automated');
  assert.equal(r.status, 0, r.stderr);
  const home = read('Home.dc.html');
  const blocks = [...home.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)].map(m => JSON.parse(m[1]));
  assert.equal(blocks.length, 1);
  // One @graph: the website, its maker and the app, joined by @id.
  const graph = blocks[0]['@graph'];
  assert.deepEqual(graph.map(n => n['@type']), ['WebSite', 'Person', 'SoftwareApplication']);
  const ids = new Set(graph.map(n => n['@id']));
  for (const ref of [graph[0].publisher, graph[2].author, graph[2].publisher]) assert.ok(ids.has(ref['@id']), `${ref['@id']} points at a node in the graph`);
  const app = graph[2];
  assert.match(app.operatingSystem, /macOS 12/);
  assert.ok(!('aggregateRating' in app) && !('review' in app), 'no rating markup without real ratings');
  assert.deepEqual(app.sameAs, ['https://play.google.com/store/apps/details?id=com.chetan.connectsuite'], 'sameAs: the Play listing only');
  // Shipped features only: nothing from the roadmap (webcam, microphone) and no texts.
  assert.ok(app.featureList.length >= 5 && !/webcam|camera|microphone|SMS|text messages/i.test(app.featureList.join(' ')), 'featureList: shipped features only');
  // The Android app ships only on Google Play, and that build has no SMS: the home page must not offer texts.
  assert.ok(!/Your texts, at keyboard size|label: 'Messages'/.test(home));
  // No READ_CALL_LOG in that build, so Android gives it no caller's number: no caller names or "who's calling".
  assert.ok(!/who's calling|Lena Fischer/i.test(home));
  assert.equal(build('manual').status, 0);
  assert.ok(!read('Home.dc.html').includes('application/ld+json'), 'manual home: no structured data');
  restoreLocal();
});

test('content pages: a BreadcrumbList on each, and a FAQPage on /faq with exactly the questions the page prints', () => {
  const r = build('automated');
  assert.equal(r.status, 0, r.stderr);
  for (const p of PAGES) {
    const html = read(p.file);
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)].map(m => JSON.parse(m[1]));
    const crumbs = blocks.find(b => b['@type'] === 'BreadcrumbList');
    assert.ok(crumbs, `${p.file}: BreadcrumbList`);
    assert.deepEqual(crumbs.itemListElement.map(i => i.item), [ORIGIN + '/', ORIGIN + p.path], `${p.file}: Home, then the page`);
    const faq = blocks.find(b => b['@type'] === 'FAQPage');
    if (p.path !== '/faq') { assert.ok(!faq, `${p.file}: no FAQPage`); continue; }
    const h2s = [...html.matchAll(/<h2>([^<]+)<\/h2>/g)].map(m => m[1].replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>'));
    assert.deepEqual(faq.mainEntity.map(q => q.name), h2s, '/faq: FAQPage questions = the page\'s questions, in order');
    for (const q of faq.mainEntity) assert.ok(q.acceptedAnswer.text.length > 10, `/faq: an answer for "${q.name}"`);
  }
  restoreLocal();
});
