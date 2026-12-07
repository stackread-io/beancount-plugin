#!/usr/bin/env node
// Render and look: take a screenshot of a page and report what a person would notice first.
//
// Usage:
//   node tools/ui_look.mjs <url> <out.png> [width]
//
// Example:
//   node tools/ui_look.mjs "http://localhost:5173/?variant=A#ausgaben" /tmp/a.png
//
// The script opens the page in headless Chromium at scale 1 (default width 1440), waits until the
// network is quiet, writes a full-page PNG and prints a JSON summary:
//   - console errors and uncaught page errors,
//   - horizontal overflow of the page,
//   - elements whose text is cut (text wider than the element, without a tooltip),
//   - buttons and links without an accessible name.
// Exit code 0: no problem found. 1: a problem found. 2: the page did not load.
//
// The script does not replace the look: open the PNG and name at least one defect
// (.claude/skills/feature-design/prototype.md, check step 2).

import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright is not installed. Install it, or write "automatisch geprüft, nicht visuell geprüft" into the review.');
  process.exit(2);
}

const [url, out, widthArg] = process.argv.slice(2);
if (!url || !out) {
  console.error('Usage: node tools/ui_look.mjs <url> <out.png> [width]');
  process.exit(2);
}
const width = Number(widthArg ?? 1440);

const browser = await chromium.launch();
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
  const unnamed = [];
  for (const el of document.querySelectorAll('button, a[href], [role="button"]')) {
    const name = (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby')
      || el.getAttribute('title') || el.textContent || '').trim();
    if (!name) unnamed.push(describe(el));
  }
  return { overflow, cut: cut.slice(0, 20), unnamed: unnamed.slice(0, 20) };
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
  controlsWithoutName: findings.unnamed,
  next: 'Open the PNG. Name at least one defect, or tell for each item of the list in prototype.md why it does not apply.',
};
console.log(JSON.stringify(summary, null, 2));
if (consoleErrors.length || findings.overflow.length || findings.cut.length || findings.unnamed.length) {
  status = 1;
}
process.exit(status);
