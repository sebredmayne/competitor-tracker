import { chromium } from 'playwright';
import { getDb } from './db.js';
import { computeDiff, summarizeChange } from './diffService.js';

const MAX_INTERNAL_PAGES = 15;
const PAGE_TIMEOUT = 45000;

function getOrigin(url) {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

async function extractPageText(page) {
  return page.evaluate(() => {
    const removeSelectors = [
      'script', 'style', 'noscript', 'iframe', 'svg',
      'nav', 'footer', 'header',
      '[class*="cookie"]', '[id*="cookie"]',
      '[class*="popup"]', '[class*="modal"]',
      '[class*="newsletter"]', '[aria-hidden="true"]',
    ];

    const clone = document.body.cloneNode(true);
    for (const sel of removeSelectors) {
      clone.querySelectorAll(sel).forEach((el) => el.remove());
    }

    const blocks = [];
    const walk = (node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const text = node.textContent?.trim();
        if (text && text.length > 1) blocks.push(text);
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        const tag = node.tagName.toLowerCase();
        if (['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'li', 'td', 'th', 'span', 'a', 'div'].includes(tag)) {
          const text = node.innerText?.trim();
          if (text && text.length > 2 && !blocks.includes(text)) {
            blocks.push(text);
          }
          return;
        }
        node.childNodes.forEach(walk);
      }
    };
    walk(clone);

    const seen = new Set();
    const unique = [];
    for (const block of blocks) {
      const key = block.toLowerCase().replace(/\s+/g, ' ').slice(0, 100);
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(block);
      }
    }
    return unique.join('\n');
  });
}

async function getInternalLinks(page, baseOrigin) {
  return page.evaluate((origin) => {
    const links = new Set();
    document.querySelectorAll('a[href]').forEach((a) => {
      try {
        const href = a.href;
        if (!href) return;
        const url = new URL(href);
        if (url.origin === origin && !href.includes('#') && !href.match(/\.(pdf|jpg|jpeg|png|gif|zip|mp4|webp)$/i)) {
          links.add(url.href.split('#')[0].replace(/\/$/, '') || url.href);
        }
      } catch { /* ignore bad urls */ }
    });
    return [...links];
  }, baseOrigin);
}

async function scrapeUrl(browser, url) {
  const page = await browser.newPage();
  try {
    await page.goto(url, { waitUntil: 'networkidle', timeout: PAGE_TIMEOUT });
    await page.waitForTimeout(2000);
    const text = await extractPageText(page);
    return { url, text, error: null };
  } catch (err) {
    return { url, text: '', error: err.message };
  } finally {
    await page.close();
  }
}

export async function scrapeCompetitor(competitorId) {
  const db = getDb();
  const competitor = db.prepare('SELECT * FROM competitors WHERE id = ?').get(competitorId);
  if (!competitor) throw new Error('Competitor not found');

  const extraPages = db
    .prepare('SELECT url FROM extra_pages WHERE competitor_id = ?')
    .all(competitorId)
    .map((r) => r.url);

  const urlsToScrape = [competitor.url, ...extraPages];
  const origin = getOrigin(competitor.url);

  const browser = await chromium.launch({ headless: true });
  const results = [];

  try {
    const firstPage = await browser.newPage();
    try {
      await firstPage.goto(competitor.url, { waitUntil: 'networkidle', timeout: PAGE_TIMEOUT });
      await firstPage.waitForTimeout(2000);

      const mainText = await extractPageText(firstPage);
      results.push({ url: competitor.url, text: mainText, error: null });

      if (origin) {
        const internalLinks = await getInternalLinks(firstPage, origin);
        const normalizedMain = competitor.url.replace(/\/$/, '');
        const additional = internalLinks
          .filter((link) => link.replace(/\/$/, '') !== normalizedMain)
          .filter((link) => !extraPages.includes(link))
          .slice(0, MAX_INTERNAL_PAGES);

        for (const link of additional) {
          if (!urlsToScrape.includes(link)) urlsToScrape.push(link);
        }
      }
    } catch (err) {
      results.push({ url: competitor.url, text: '', error: err.message });
    } finally {
      await firstPage.close();
    }

    const alreadyScraped = new Set(results.map((r) => r.url.replace(/\/$/, '')));
    for (const url of urlsToScrape) {
      const normalized = url.replace(/\/$/, '');
      if (alreadyScraped.has(normalized)) continue;
      const result = await scrapeUrl(browser, url);
      results.push(result);
      alreadyScraped.add(normalized);
    }
  } finally {
    await browser.close();
  }

  const detectedChanges = [];
  const now = new Date().toISOString();

  const insertSnapshot = db.prepare(
    'INSERT INTO snapshots (competitor_id, content, page_url, checked_at) VALUES (?, ?, ?, ?)'
  );
  const getPreviousSnapshot = db.prepare(`
    SELECT * FROM snapshots
    WHERE competitor_id = ? AND page_url = ?
    ORDER BY checked_at DESC LIMIT 1 OFFSET 1
  `);
  const getLatestSnapshot = db.prepare(`
    SELECT * FROM snapshots
    WHERE competitor_id = ? AND page_url = ?
    ORDER BY checked_at DESC LIMIT 1
  `);
  const insertChange = db.prepare(`
    INSERT INTO changes (competitor_id, snapshot_old_id, snapshot_new_id, page_url, diff_added, diff_removed, detected_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const runTransaction = db.transaction(() => {
    for (const { url, text, error } of results) {
      if (error || !text) continue;

      insertSnapshot.run(competitorId, text, url, now);

      const newSnapshot = getLatestSnapshot.get(competitorId, url);
      const oldSnapshot = getPreviousSnapshot.get(competitorId, url);

      if (oldSnapshot) {
        const diff = computeDiff(oldSnapshot.content, text);
        if (diff.hasSignificantChange) {
          insertChange.run(
            competitorId,
            oldSnapshot.id,
            newSnapshot.id,
            url,
            diff.added,
            diff.removed,
            now
          );
          detectedChanges.push({
            pageUrl: url,
            added: diff.added,
            removed: diff.removed,
            summary: summarizeChange(diff.added, diff.removed),
          });
        }
      }
    }

    db.prepare('UPDATE competitors SET last_checked = ? WHERE id = ?').run(now, competitorId);
  });

  runTransaction();

  return {
    competitorId,
    pagesScraped: results.filter((r) => r.text).length,
    changesDetected: detectedChanges.length,
    changes: detectedChanges,
    checkedAt: now,
  };
}

export async function scrapeAllCompetitors() {
  const db = getDb();
  const competitors = db.prepare('SELECT id FROM competitors ORDER BY id').all();
  const results = [];

  for (const { id } of competitors) {
    try {
      const result = await scrapeCompetitor(id);
      results.push(result);
    } catch (err) {
      results.push({ competitorId: id, error: err.message });
    }
  }

  return results;
}
