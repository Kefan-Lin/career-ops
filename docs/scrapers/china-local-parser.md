# Scraping Boss直聘 / 猎聘 via local-parser (zero LLM tokens)

Boss直聘 (`zhipin.com`) and 猎聘 (`liepin.com`) are login-walled and anti-bot, so
career-ops's zero-token HTTP providers cannot reach them. This guide wires a
Playwright scraper that uses **your own logged-in browser session** through the
existing `local-parser` provider. The scan loop stays zero-token.

> ⚠️ **Terms of Service / legal.** Both portals prohibit automated access, and
> Boss直聘 has litigated against scrapers in China. Use this for **personal job
> search only**: a logged-in session, low frequency, and never redistribute scraped
> data. You are responsible for your use.

## 1. Install Playwright Chromium

```bash
npm install playwright   # if not already present
npx playwright install chromium
```

(Without Playwright the scraper simply emits `[]` — it never crashes a scan.)

## 2. Get your session cookie

1. Log in to https://www.zhipin.com (or https://www.liepin.com) in your browser.
2. Open DevTools → Network → click any request to the site → copy the `Cookie:`
   request header value (the whole `name=value; name2=value2; …` string).

## 3. Export the cookie as an env var

```bash
export ZHIPIN_COOKIE='paste-the-whole-cookie-string-here'
export LIEPIN_COOKIE='paste-the-whole-cookie-string-here'
# optional search tuning:
export ZHIPIN_KEYWORD='算法工程师'   # default 算法工程师
export ZHIPIN_CITY='101010100'       # Boss city code; 101010100 = 北京
export LIEPIN_KEYWORD='后端工程师'
export LIEPIN_CITY='010'             # 猎聘 dqs code; 010 = 北京
```

## 4. Enable the portal entries

In your `portals.yml` (copy from `templates/portals.example.yml`), set
`enabled: true` on the `Boss直聘 AI/Backend` and/or `猎聘 AI/Backend` entries.

## 5. Run

```bash
node scan.mjs --company "Boss直聘"     # single portal
node scan.mjs                          # full scan
```

New postings land in `data/pipeline.md`. Then `/career-ops pipeline` to evaluate.

## Troubleshooting

- **`[]` every run:** cookie missing/expired, or the search returned nothing. Re-copy
  the cookie (sessions expire), check stderr for the reason.
- **0 jobs but you see them in the browser:** two common causes —
  1. **Title filter.** These scrapers emit **Chinese** titles (e.g. `算法工程师`). Your
     `title_filter.positive` in `portals.yml` must contain Chinese role terms
     (`工程师`, `算法工程师`, `后端工程师`, `机器学习`, …) or `scan.mjs` drops every
     result. The shipped `portals.example.yml` already includes these — keep them if
     you target China roles.
  2. **DOM drift.** Boss/猎聘 changed their layout. Update the selectors at the top of
     `scripts/scrapers/zhipin-scraper.mjs` / `liepin-scraper.mjs` (centralized in the
     `page.evaluate` block).
- **Blocked / captcha:** you are scraping too fast or your session is flagged. Slow
  down, re-login, and keep frequency low.

## How it plugs in

`providers/local-parser.mjs` runs `node scripts/scrapers/<site>-scraper.mjs`
(sandboxed: whitelisted interpreter + in-repo script only), reads the JSON array from
stdout, and normalizes each item to `{title, url, company, location}`, resolving
relative URLs against the entry's `careers_url`.
