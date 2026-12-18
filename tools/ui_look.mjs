#!/usr/bin/env node
// Render and look: take a screenshot of a page and report what a person would notice first.
//
// Usage:
//   node tools/ui_look.mjs <url> <out.png> [width]
//
// Example:
//   node tools/ui_look.mjs "http://localhost:5173/?variant=A#bericht/ausgaben" /tmp/a.png
//
// The script opens the page in headless Chromium at scale 1 (default width 1440), waits until the
// network is quiet, writes a full-page PNG and prints a JSON summary:
//   - console errors and uncaught page errors,
//   - horizontal overflow of the page,
//   - cutText: elements whose own text is wider than the element, without a tooltip,
//   - clippedText: text that goes more than 1px past the padding box of a container that clips
//     it. That container is the nearest ancestor with overflow `hidden` or `clip` on that axis.
//     The script follows the containing block of absolute and fixed boxes. These do not count:
//     a scroll container (`auto`, `scroll`), an ellipsis with a `title`, text for screen readers
//     only, text with `visibility: hidden`, text in an `inert` element (for example the content of
//     a closed EuiAccordion). The script does not use `html` and `body` as
//     containers. It does not check text in a `canvas` or an `svg`,
//   - buttons and links without an accessible name.
// Exit code 0: no problem found. 1: a problem found. 2: the page did not load.
//
// The script does not replace the look: open the PNG and name at least one defect
// (.claude/skills/feature-design/prototype.md, check step 2).
//
// Playwright is a dev dependency of plugin/ui. Set-up: dev/README.md, section "Tests".

import { createRequire } from 'node:module';

const SETUP = 'Run "npm ci" and then "npx playwright install chromium" in plugin/ui (dev/README.md, section "Tests"). '
  + 'If you cannot install it, write "automatisch geprüft, nicht visuell geprüft" into the review.';

const require = createRequire(new URL('../plugin/ui/package.json', import.meta.url));
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error(`Playwright is not installed. ${SETUP}`);
  process.exit(2);
}

const [url, out, widthArg] = process.argv.slice(2);
if (!url || !out) {
  console.error('Usage: node tools/ui_look.mjs <url> <out.png> [width]');
  process.exit(2);
}
const width = Number(widthArg ?? 1440);

let browser;
try {
  browser = await chromium.launch();
} catch (err) {
  console.error(`Chromium of Playwright does not start: ${err.message.split('\n')[0]}. ${SETUP}`);
  process.exit(2);
}
const page = await browser.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
const consoleErrors = [];
page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(msg.text());
});
page.on('pageerror', (err) => consoleErrors.push(String(err)));

let status = 0;
try {
  const response = await page.goto(url, { waitUntil: 'networkidle', timeout: 30_000 });
  if (response && !response.ok()) throw new Error(`HTTP ${response.status()}`);
  await page.waitForTimeout(500); // let charts finish their first render
} catch (err) {
  console.error(`The page did not load: ${err.message}`);
  await browser.close();
  process.exit(2);
}

const findings = await page.evaluate(() => {
  const doc = document.documentElement;
  const overflow = doc.scrollWidth > doc.clientWidth
    ? [`The page is ${doc.scrollWidth - doc.clientWidth}px wider than the window.`]
    : [];
  const describe = (el) => {
    const id = el.id ? `#${el.id}` : '';
    const cls = typeof el.className === 'string' && el.className
      ? `.${el.className.trim().split(/\s+/).slice(0, 2).join('.')}` : '';
    return `${el.tagName.toLowerCase()}${id}${cls}`;
  };
  const cut = [];
  for (const el of document.querySelectorAll('body *')) {
    if (el.children.length > 0 || !el.textContent.trim()) continue;
    const style = getComputedStyle(el);
    if (style.overflow === 'visible' && style.textOverflow !== 'ellipsis') continue;
    // Text for screen readers only is hidden on purpose (1px box or clip).
    const box = el.getBoundingClientRect();
    if (box.width <= 1 || box.height <= 1 || style.clip !== 'auto' || style.clipPath !== 'none') continue;
    if (el.scrollWidth > el.clientWidth + 1 && !el.getAttribute('title')) {
      cut.push(`${describe(el)}: "${el.textContent.trim().slice(0, 60)}"`);
    }
  }
  // Text that a container clips (clippedText): compare the box of the text with the padding box
  // of the nearest ancestor that clips it on that axis (overflow `hidden` or `clip`).
  const clips = (value) => value === 'hidden' || value === 'clip';
  const scrolls = (value) => value === 'auto' || value === 'scroll';
  // Overflow does not apply to an inline box or to a box with `display: contents`.
  const boxClips = (s, axis) => !['inline', 'contents'].includes(s.display) && clips(axis);
  const boxScrolls = (s, axis) => !['inline', 'contents'].includes(s.display) && scrolls(axis);
  const pad = (node) => {
    const r = node.getBoundingClientRect();
    const left = r.left + node.clientLeft;
    const top = r.top + node.clientTop;
    return { left, top, right: left + node.clientWidth, bottom: top + node.clientHeight };
  };
  // An ancestor that is a containing block for absolute and fixed boxes, other than by position.
  const formsContainingBlock = (s) => s.transform !== 'none' || s.filter !== 'none'
    || s.perspective !== 'none' || (s.backdropFilter ?? 'none') !== 'none'
    || /transform|perspective|filter/.test(s.willChange)
    || /paint|layout|strict|content/.test(s.contain);
  const nextContainer = (node) => {
    // The next ancestor whose overflow applies to node: for absolute and fixed boxes, skip
    // ancestors that are not their containing block.
    const position = getComputedStyle(node).position;
    let anc = node.parentElement;
    while (anc && anc !== document.body && anc !== doc) {
      const s = getComputedStyle(anc);
      const block = formsContainingBlock(s);
      if (position === 'fixed' && !block) { anc = anc.parentElement; continue; }
      if (position === 'absolute' && s.position === 'static' && !block) { anc = anc.parentElement; continue; }
      return anc;
    }
    return null;
  };
  // An ellipsis with a tooltip is a known way to shorten text (the same rule as cutText).
  const titledEllipsis = (node, el) => getComputedStyle(node).textOverflow === 'ellipsis'
    && [...node.querySelectorAll('[title]'), node].some((t) => t.hasAttribute('title') && t.contains(el));
  const clipped = [];
  for (const el of document.querySelectorAll('body *')) {
    if (el.children.length > 0 || !el.textContent.trim()) continue;
    // An inert element is not shown to the user and not reachable, for example a closed accordion.
    if (el.closest('canvas, svg, script, style, noscript, template, [inert]')) continue;
    const style = getComputedStyle(el);
    if (style.visibility === 'hidden' || style.display === 'none') continue;
    const box = el.getBoundingClientRect();
    if (box.width <= 1 || box.height <= 1 || style.clip !== 'auto' || style.clipPath !== 'none') continue;
    const range = document.createRange();
    range.selectNodeContents(el);
    const r = range.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1) continue;
    const text = { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    // An element that clips its own text shows only its padding box. cutText reports that cut.
    const own = pad(el);
    if (boxClips(style, style.overflowX)) {
      text.left = Math.max(text.left, own.left);
      text.right = Math.min(text.right, own.right);
    }
    if (boxClips(style, style.overflowY)) {
      text.top = Math.max(text.top, own.top);
      text.bottom = Math.min(text.bottom, own.bottom);
    }
    // Find the clipping container for each axis. A scroll container on an axis ends the search
    // on that axis.
    let x = null;
    let y = null;
    let doneX = false;
    let doneY = false;
    for (let anc = nextContainer(el); anc && !(doneX && doneY); anc = nextContainer(anc)) {
      const s = getComputedStyle(anc);
      if (!doneX && (boxClips(s, s.overflowX) || boxScrolls(s, s.overflowX))) {
        doneX = true;
        if (clips(s.overflowX)) x = anc;
      }
      if (!doneY && (boxClips(s, s.overflowY) || boxScrolls(s, s.overflowY))) {
        doneY = true;
        if (clips(s.overflowY)) y = anc;
      }
    }
    if (x && titledEllipsis(x, el)) x = null;
    const edges = [];
    if (x) {
      const p = pad(x);
      if (p.left - text.left > 1) edges.push([p.left - text.left, 'left']);
      if (text.right - p.right > 1) edges.push([text.right - p.right, 'right']);
    }
    if (y) {
      const p = pad(y);
      if (p.top - text.top > 1) edges.push([p.top - text.top, 'top']);
      if (text.bottom - p.bottom > 1) edges.push([text.bottom - p.bottom, 'bottom']);
    }
    if (edges.length) {
      const where = edges.map(([n, side]) => `${Math.round(n)}px past the ${side} edge`).join(', ');
      clipped.push(`${describe(el)}: "${el.textContent.trim().slice(0, 60)}" (${where})`);
    }
  }
  const unnamed = [];
  for (const el of document.querySelectorAll('button, a[href], [role="button"]')) {
    const name = (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby')
      || el.getAttribute('title') || el.textContent || '').trim();
    if (!name) unnamed.push(describe(el));
  }
  return { overflow, cut: cut.slice(0, 20), clipped: clipped.slice(0, 20), unnamed: unnamed.slice(0, 20) };
});

await page.screenshot({ path: out, fullPage: true });
await browser.close();

const summary = {
  url,
  screenshot: out,
  width,
  consoleErrors,
  horizontalOverflow: findings.overflow,
  cutText: findings.cut,
  clippedText: findings.clipped,
  controlsWithoutName: findings.unnamed,
  next: 'Open the PNG. Name at least one defect, or tell for each item of the list in prototype.md why it does not apply.',
};
console.log(JSON.stringify(summary, null, 2));
if (consoleErrors.length || findings.overflow.length || findings.cut.length || findings.clipped.length
  || findings.unnamed.length) {
  status = 1;
}
process.exit(status);
