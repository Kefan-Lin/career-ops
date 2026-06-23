#!/usr/bin/env node
// zhipin-scraper.mjs — Boss直聘 (zhipin.com) scraper for providers/local-parser.mjs.
//
// Emits a JSON array of {title,url,company,location} to stdout. Relative urls are
// resolved by local-parser against the entry's careers_url.
//
// Requires the user's logged-in session cookie in ZHIPIN_COOKIE. Without it, prints
// [] and exits 0 (Playwright is NOT imported on that path — the script runs anywhere).
// On any scrape error it also prints [] and exits 0, so it never breaks a scan run.
//
// Tunables via env: ZHIPIN_KEYWORD (default 算法工程师), ZHIPIN_CITY (default 101010100 = 北京).
//
// ⚠️ Boss直聘 prohibits scraping (and has litigated against scrapers in CN). Self-use
// only, logged-in session, low frequency. See docs/scrapers/china-local-parser.md.

const COOKIE = process.env.ZHIPIN_COOKIE || '';
const KEYWORD = process.env.ZHIPIN_KEYWORD || '算法工程师';
const CITY = process.env.ZHIPIN_CITY || '101010100';
const BASE = 'https://www.zhipin.com';

function emit(jobs) { process.stdout.write(JSON.stringify(jobs)); }

async function main() {
  if (!COOKIE) {
    process.stderr.write('zhipin-scraper: ZHIPIN_COOKIE not set — emitting []. See docs/scrapers/china-local-parser.md\n');
    emit([]);
    return;
  }
  let chromium;
  try {
    ({ chromium } = await import('playwright'));
  } catch (err) {
    process.stderr.write(`zhipin-scraper: playwright not installed (${err.message}) — emitting []\n`);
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
      return { name: pair.slice(0, i).trim(), value: pair.slice(i + 1).trim(), domain: '.zhipin.com', path: '/' };
    }).filter(c => c && c.name);
    await context.addCookies(cookies);
    const page = await context.newPage();
    const url = `${BASE}/web/geek/job?query=${encodeURIComponent(KEYWORD)}&city=${encodeURIComponent(CITY)}`;
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 });
    await page.waitForTimeout(2500);
    // Selectors centralized here — update if Boss redesigns the search page.
    const jobs = await page.evaluate(() => {
      const out = [];
      const cards = document.querySelectorAll('li.job-card-wrapper, .job-list-box li, ul.job-list-box > li');
      for (const card of cards) {
        const titleEl = card.querySelector('.job-name, .job-title .name, .job-card-body .job-name');
        const linkEl = card.querySelector('a.job-card-left, a[href*="/job_detail/"], a[ka^="search_list"]');
        const companyEl = card.querySelector('.company-name a, .company-name, .boss-name');
        const locEl = card.querySelector('.job-area, .company-location, .job-area-wrapper');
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
    process.stderr.write(`zhipin-scraper: scrape failed (${err.message}) — emitting []\n`);
    emit([]);
  } finally {
    try { await browser.close(); } catch { /* ignore */ }
  }
}

main().catch(err => {
  process.stderr.write(`zhipin-scraper: fatal (${err.message}) — emitting []\n`);
  process.stdout.write('[]');
});
