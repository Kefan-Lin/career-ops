#!/usr/bin/env node
// liepin-scraper.mjs — 猎聘 (liepin.com) scraper for providers/local-parser.mjs.
//
// Emits a JSON array of {title,url,company,location} to stdout. Relative urls are
// resolved by local-parser against the entry's careers_url.
//
// Requires LIEPIN_COOKIE (logged-in session). Without it, prints [] and exits 0
// (no Playwright import). On any scrape error it prints [] and exits 0.
//
// Tunables: LIEPIN_KEYWORD (default 算法工程师), LIEPIN_CITY (default 010 = 北京).
//
// ⚠️ 猎聘 prohibits scraping. Self-use only, logged-in session, low frequency.
// See docs/scrapers/china-local-parser.md.

const COOKIE = process.env.LIEPIN_COOKIE || '';
const KEYWORD = process.env.LIEPIN_KEYWORD || '算法工程师';
const CITY = process.env.LIEPIN_CITY || '010';
const BASE = 'https://www.liepin.com';

function emit(jobs) { process.stdout.write(JSON.stringify(jobs)); }

async function main() {
  if (!COOKIE) {
    process.stderr.write('liepin-scraper: LIEPIN_COOKIE not set — emitting []. See docs/scrapers/china-local-parser.md\n');
    emit([]);
    return;
  }
  let chromium;
  try {
    ({ chromium } = await import('playwright'));
  } catch (err) {
    process.stderr.write(`liepin-scraper: playwright not installed (${err.message}) — emitting []\n`);
    emit([]);
    return;
  }
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36',
    });
    const cookies = COOKIE.split(';').map(s => s.trim()).filter(Boolean).map(pair => {
      const i = pair.indexOf('=');
      if (i < 1) return null; // no '=' or empty name → skip (avoids a corrupted cookie)
      return { name: pair.slice(0, i).trim(), value: pair.slice(i + 1).trim(), domain: '.liepin.com', path: '/' };
    }).filter(c => c && c.name);
    await context.addCookies(cookies);
    const page = await context.newPage();
    const url = `${BASE}/zhaopin/?key=${encodeURIComponent(KEYWORD)}&dqs=${encodeURIComponent(CITY)}`;
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 });
    await page.waitForTimeout(2500);
    // Selectors centralized here — update if 猎聘 redesigns the search page.
    const jobs = await page.evaluate(() => {
      const out = [];
      const cards = document.querySelectorAll('.job-list-box .job-card-pc-container, .job-list-item, .sojob-item-main');
      for (const card of cards) {
        const titleEl = card.querySelector('.job-title-box .ellipsis-1, .job-info h3, .job-title');
        const linkEl = card.querySelector('a[href*="/job/"], a.job-card-pc, a[href*="liepin.com/job"]');
        const companyEl = card.querySelector('.company-name, .company-info .company-name, .job-company-info-box .ellipsis-1');
        const locEl = card.querySelector('.job-dq-box .ellipsis-1, .job-info .area, .job-dq');
        const title = titleEl ? titleEl.textContent.trim() : '';
        const href = linkEl ? linkEl.getAttribute('href') : '';
        if (!title || !href) continue;
        out.push({
          title,
          url: href,
          company: companyEl ? companyEl.textContent.trim() : '',
          location: locEl ? locEl.textContent.trim() : '',
        });
      }
      return out;
    });
    emit(jobs);
  } catch (err) {
    process.stderr.write(`liepin-scraper: scrape failed (${err.message}) — emitting []\n`);
    emit([]);
  } finally {
    try { await browser.close(); } catch { /* ignore */ }
  }
}

main().catch(err => {
  process.stderr.write(`liepin-scraper: fatal (${err.message}) — emitting []\n`);
  process.stdout.write('[]');
});
