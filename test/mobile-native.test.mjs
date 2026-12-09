// The site on a phone (MOBILE-NATIVE-NOTES.md): every page a visitor can open, in both SITE_MODEs and from the server,
// has the phone viewport (never a zoom lock), a theme-color matching its top, mobile.css, no ungated :hover, no 100vh,
// text fields of 16px or more and touch-action on controls. Real-device behaviour is not provable here: see the notes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { spawnSync, execFileSync } from 'node:child_process';
import { linkPage, messagePage, signupFormPage } from '../server/pages.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DIST = path.join(ROOT, 'dist');
const VIEWPORT = 'width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content';
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

// Every HTML file of a fresh build in one mode: [name, text], plus the built mobile.css.
function built(mode) {
  const env = mode === 'automated' ? { SITE_MODE: 'automated', TURNSTILE_SITE_KEY: '0x4AAAAAAAtestsitekeyonly' } : { SITE_MODE: 'manual' };
  const r = spawnSync(process.execPath, ['scripts/build-site.mjs'], { cwd: ROOT, env: { PATH: process.env.PATH, VERCEL: '1', ...env }, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const files = fs.readdirSync(DIST, { recursive: true }).map(String).filter(f => f.endsWith('.html')).map(f => [f, fs.readFileSync(path.join(DIST, f), 'utf8')]);
  files.css = fs.existsSync(path.join(DIST, 'mobile.css')) ? fs.readFileSync(path.join(DIST, 'mobile.css'), 'utf8') : null;
  return files;
}
const BUILDS = { automated: built('automated'), manual: built('manual') };
execFileSync(process.execPath, ['scripts/build-site.mjs', '--local'], { cwd: ROOT, stdio: 'ignore' }); // as the other tests leave it

// Components (<dc-import name="X">) are fragments other pages pull in, never opened; redirect stubs show nothing.
const components = (files) => new Set(files.flatMap(([, t]) => [...t.matchAll(/<dc-import name="([^"]+)"/g)].map(m => m[1] + '.dc.html')));
const isStub = (t) => /http-equiv="refresh"|location\.replace\(/.test(t) && !/<x-dc>|<main/.test(t);
const pages = (files) => { const c = components(files); return files.filter(([f, t]) => !c.has(f) && !isStub(t)); };
const html = (x) => typeof x === 'string' ? x : x.body;
const SERVER = {
  link: html(linkPage({ purpose: 'confirm', nonce: 'n', siteKey: null, valid: true })),
  message: html(messagePage({ nonce: 'n', title: 'T', text: 'x' })),
  form: html(signupFormPage({ nonce: 'n', siteKey: null }))
};
const metas = (t, name) => [...t.matchAll(new RegExp(`<meta name="${name}"([^>]*)>`, 'g'))].map(m => ({ content: (m[1].match(/content="([^"]*)"/) || [])[1], media: (m[1].match(/media="([^"]*)"/) || [])[1] }));
const styles = (t) => [...t.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m => m[1]).join('\n');
const bodyBg = (t) => (styles(t).match(/(?:^|[}\s])body\{[^}]*background:(#[0-9A-Fa-f]{3,6})/) || [])[1];

// [selector, declarations, inside @media (hover:hover) and (pointer:fine)?] for every style rule, nested @media walked.
function rules(css) {
  css = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const out = [];
  const walk = (s, gated) => {
    let i = 0;
    while (i < s.length) {
      const open = s.indexOf('{', i); if (open < 0) break;
      const head = s.slice(i, open).trim();
      let depth = 1, j = open + 1;
      while (j < s.length && depth) { if (s[j] === '{') depth++; else if (s[j] === '}') depth--; j++; }
      const inner = s.slice(open + 1, j - 1);
      if (head.startsWith('@')) walk(inner, gated || (/^@media\b/.test(head) && /hover:\s*hover/.test(head) && /pointer:\s*fine/.test(head)));
      else out.push([head, inner, gated]);
      i = j;
    }
  };
  walk(css, false);
  return out;
}

test('viewport: every page and server page has the phone viewport, and nothing anywhere locks zoom', () => {
  for (const [mode, files] of Object.entries(BUILDS)) {
    const comp = components(files);
    for (const [f, t] of files) {
      assert.doesNotMatch(t, /user-scalable|maximum-scale/i, `${mode} ${f}: zoom must never be disabled`);
      if (comp.has(f)) continue;
      const vp = metas(t, 'viewport');
      if (isStub(t) && !vp.length) continue; // the manual 404.html is a bare script redirect
      assert.deepEqual(vp.map(m => m.content), [VIEWPORT], `${mode} ${f}`);
    }
  }
  for (const [k, t] of Object.entries(SERVER)) {
    assert.deepEqual(metas(t, 'viewport').map(m => m.content), [VIEWPORT], `server ${k}`);
    assert.doesNotMatch(t, /user-scalable|maximum-scale/i);
  }
});

test('theme-color: one per colour scheme (or one, for this light-only site) matching the colour at the top of the page', () => {
  const check = (where, t) => {
    const tc = metas(t, 'theme-color');
    assert.ok(tc.length, `${where}: no theme-color`);
    if (tc.length === 1) assert.equal(tc[0].media, undefined, `${where}: a single theme-color applies to every scheme`);
    else assert.deepEqual(tc.map(m => m.media).sort(), ['(prefers-color-scheme: dark)', '(prefers-color-scheme: light)'], `${where}: one theme-color per scheme`);
    const bg = bodyBg(t);
    assert.ok(bg, `${where}: no body background to match`);
    if (tc.length === 1) assert.equal(tc[0].content.toLowerCase(), bg.toLowerCase(), `${where}: theme-color is not the page's top colour`);
    assert.equal(metas(t, 'color-scheme').length, 1, `${where}: color-scheme`);
  };
  for (const [mode, files] of Object.entries(BUILDS)) for (const [f, t] of pages(files)) check(`${mode} ${f}`, t);
  for (const [k, t] of Object.entries(SERVER)) check(`server ${k}`, t);
});

test('mobile.css ships in both modes and every page links it', () => {
  for (const [mode, files] of Object.entries(BUILDS)) {
    assert.ok(files.css, `${mode}: dist/mobile.css missing`);
    for (const [f, t] of pages(files)) assert.equal((t.match(/<link rel="stylesheet" href="\/?mobile\.css">/g) || []).length, 1, `${mode} ${f}: link mobile.css once`); // /mobile.css on pages served at clean paths
  }
});

test(':hover only behind @media (hover: hover) and (pointer: fine): stylesheets, page styles, server pages and the runtime', () => {
  const sources = [['mobile.css', BUILDS.automated.css]];
  for (const [mode, files] of Object.entries(BUILDS)) for (const [f, t] of files) sources.push([`${mode} ${f}`, styles(t)]);
  for (const [k, t] of Object.entries(SERVER)) sources.push([`server ${k}`, styles(t)]);
  for (const f of fs.readdirSync(path.join(ROOT, 'fonts')).filter(f => f.endsWith('.css'))) sources.push([f, read('fonts/' + f)]);
  let seen = 0;
  for (const [where, css] of sources) for (const [sel, , gated] of rules(css)) if (sel.includes(':hover')) { seen++; assert.ok(gated, `${where}: ungated ${sel}`); }
  assert.ok(seen > 0, 'the parser found no :hover at all (mobile.css has one)');
  // style-hover="" becomes a rule at runtime (support.js createPseudoSheet): run that code against a fake sheet.
  const src = read('support.js');
  const code = src.slice(src.indexOf('// src/pseudo.ts'), src.indexOf('// src/registry.ts'));
  const inserted = [];
  const doc = { head: { appendChild() {} }, createElement: () => ({ sheet: { cssRules: [], insertRule: (r) => inserted.push(r) } }) };
  const pseudo = vm.runInNewContext(code + '\ncreatePseudoSheet;', {})(doc);
  pseudo('hover', 'color:#17142E;'); pseudo('focus', 'left:16px;');
  assert.equal(inserted.length, 2);
  const [[sel, , gated]] = rules(inserted[0]);
  assert.ok(gated && sel.endsWith(':hover'), `style-hover is not gated: ${inserted[0]}`);
  assert.ok(!inserted[1].startsWith('@media'), 'other pseudo-classes stay as they were');
});

test('heights: no 100vh (or lvh) anywhere a visitor loads', () => {
  const all = [['mobile.css', BUILDS.automated.css], ...Object.entries(SERVER)];
  for (const [mode, files] of Object.entries(BUILDS)) for (const [f, t] of files) all.push([`${mode} ${f}`, t]);
  for (const [where, t] of all) assert.doesNotMatch(t, /\b100l?vh\b/, `${where}: 100vh is taller than the screen while the URL bar shows; use 100dvh (shell) or 100svh (hero)`);
});

test('text fields are 16px or more (iOS zooms into anything smaller)', () => {
  const px = (decl) => { const m = decl.match(/font-size:\s*([\d.]+)px/) || decl.match(/(?:^|;)\s*font:[^;]*?([\d.]+)px/); return m ? parseFloat(m[1]) : null; };
  let fields = 0;
  const check = (where, t) => {
    const css = rules(styles(t));
    for (const [, tag, attrs] of t.matchAll(/<(input|textarea|select)\b([^>]*)>/g)) {
      const type = ((attrs.match(/\stype="([^"]+)"/) || [])[1] || (tag === 'input' ? 'text' : tag)).toLowerCase();
      if (['hidden', 'checkbox', 'radio', 'submit', 'button'].includes(type)) continue;
      fields++;
      let size = px((attrs.match(/\sstyle="([^"]*)"/) || [])[1] || '');
      if (size === null) for (const [sel, decl] of css) if (sel.split(',').some(s => new RegExp(`(^|\\s)${tag}(\\[type=${type}\\])?$`).test(s.trim())) && px(decl) !== null) size = px(decl);
      assert.ok(size !== null && size >= 16, `${where}: <${tag} type=${type}> is ${size === null ? 'unset (the 13.33px default)' : size + 'px'}`);
    }
  };
  for (const [mode, files] of Object.entries(BUILDS)) for (const [f, t] of files) check(`${mode} ${f}`, t);
  for (const [k, t] of Object.entries(SERVER)) check(`server ${k}`, t);
  for (const f of ['Get Sidekick.dc.html', 'Roadmap.dc.html']) check(f, read(f)); // the templates the pages render at runtime
  assert.ok(fields >= 6, `only ${fields} text fields found`);
});

test('controls: touch-action manipulation on links, buttons and role=button; user-select none only on controls; no tap flash', () => {
  for (const [where, css] of [['mobile.css', BUILDS.automated.css], ['server', styles(SERVER.form)]]) {
    const r = rules(css);
    const sels = r.filter(([, d]) => /touch-action:\s*manipulation/.test(d)).flatMap(([s]) => s.split(',').map(x => x.trim()));
    for (const need of where === 'server' ? ['a', 'button'] : ['a', 'button', '[role=button]']) assert.ok(sels.includes(need), `${where}: no touch-action on ${need}`);
    for (const [s, d] of r) if (/user-select:\s*none/.test(d)) for (const x of s.split(',').map(x => x.trim())) assert.ok(!/^(html|body|\*|main|p|li|a|span|div|section|article)$/.test(x), `${where}: user-select:none on ${x} (content must stay selectable)`);
    assert.match(css, /-webkit-tap-highlight-color:\s*transparent/, `${where}: tap highlight`);
  }
});

// Galaxy S25 Ultra, Chrome 158: Home read innerWidth 615 on a 384px screen on 5 of 18 loads and kept the wide diagram;
// SiteHeader read 920 on 3 of 42 Home loads (it corrected on the next resize).
for (const file of ['Home.dc.html', 'SiteHeader.dc.html']) {
  test(`${file} lays out from documentElement.clientWidth, never window.innerWidth (on a phone innerWidth grows with overflow)`, () => {
    const js = read(file).split('data-dc-script')[1];
    assert.ok(js, 'component script found');
    assert.doesNotMatch(js, /window\.innerWidth/);
    assert.equal(js.split('document.documentElement.clientWidth').length - 1, 2, 'the first render and every resize');
  });
}
