import { Router } from 'express';
import { getDb } from './db.js';
import { scrapeCompetitor, scrapeAllCompetitors } from './scraper.js';
import { summarizeChange } from './diffService.js';

const router = Router();

const scrapingJobs = new Map();

function formatCompetitor(row, db) {
  const changesFromLastCheck = db.prepare(`
    SELECT * FROM changes
    WHERE competitor_id = ?
    ORDER BY detected_at DESC
  `).all(row.id);

  let hasChanges = false;
  let changeSummary = null;
  let changeCount = 0;

  if (row.last_checked) {
    const checkTime = new Date(row.last_checked).getTime();
    const matching = changesFromLastCheck.filter((c) => {
      return Math.abs(new Date(c.detected_at).getTime() - checkTime) < 120000;
    });
    hasChanges = matching.length > 0;
    changeCount = matching.length;
    if (hasChanges && matching[0]) {
      changeSummary = summarizeChange(matching[0].diff_added, matching[0].diff_removed);
    }
  }

  const extraPages = db
    .prepare('SELECT id, url FROM extra_pages WHERE competitor_id = ?')
    .all(row.id);

  return {
    id: row.id,
    name: row.name,
    url: row.url,
    frequency: row.frequency,
    lastChecked: row.last_checked,
    hasChanges,
    changeSummary,
    changeCount,
    extraPages,
  };
}

router.get('/competitors', (req, res) => {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM competitors ORDER BY name').all();
  res.json(rows.map((row) => formatCompetitor(row, db)));
});

router.get('/competitors/:id', (req, res) => {
  const db = getDb();
  const row = db.prepare('SELECT * FROM competitors WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Not found' });
  res.json(formatCompetitor(row, db));
});

router.post('/competitors', (req, res) => {
  const { name, url, frequency = 'weekly', extraPages = [] } = req.body;
  if (!name || !url) {
    return res.status(400).json({ error: 'Name and URL are required' });
  }

  const db = getDb();
  try {
    const result = db.prepare(
      'INSERT INTO competitors (name, url, frequency) VALUES (?, ?, ?)'
    ).run(name, url, frequency);

    const competitorId = result.lastInsertRowid;
    const insertPage = db.prepare(
      'INSERT INTO extra_pages (competitor_id, url) VALUES (?, ?)'
    );
    for (const pageUrl of extraPages) {
      if (pageUrl?.trim()) insertPage.run(competitorId, pageUrl.trim());
    }

    const row = db.prepare('SELECT * FROM competitors WHERE id = ?').get(competitorId);
    res.status(201).json(formatCompetitor(row, db));
  } catch (err) {
    if (err.message.includes('UNIQUE')) {
      return res.status(409).json({ error: 'URL already tracked' });
    }
    res.status(500).json({ error: err.message });
  }
});

router.patch('/competitors/:id', (req, res) => {
  const { frequency } = req.body;
  const db = getDb();
  const existing = db.prepare('SELECT * FROM competitors WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Not found' });

  if (frequency) {
    db.prepare('UPDATE competitors SET frequency = ? WHERE id = ?').run(frequency, req.params.id);
  }

  const row = db.prepare('SELECT * FROM competitors WHERE id = ?').get(req.params.id);
  res.json(formatCompetitor(row, db));
});

router.get('/competitors/:id/changes', (req, res) => {
  const db = getDb();
  const competitor = db.prepare('SELECT * FROM competitors WHERE id = ?').get(req.params.id);
  if (!competitor) return res.status(404).json({ error: 'Not found' });

  const changes = db.prepare(`
    SELECT * FROM changes
    WHERE competitor_id = ?
    ORDER BY detected_at DESC
  `).all(req.params.id);

  const grouped = {};
  for (const change of changes) {
    const dateKey = change.detected_at.split('T')[0];
    if (!grouped[dateKey]) grouped[dateKey] = [];
    grouped[dateKey].push({
      id: change.id,
      pageUrl: change.page_url,
      added: change.diff_added,
      removed: change.diff_removed,
      detectedAt: change.detected_at,
      note: change.note,
      summary: summarizeChange(change.diff_added, change.diff_removed),
    });
  }

  res.json({
    competitor: { id: competitor.id, name: competitor.name, url: competitor.url },
    changesByDate: grouped,
    changes: changes.map((c) => ({
      id: c.id,
      pageUrl: c.page_url,
      added: c.diff_added,
      removed: c.diff_removed,
      detectedAt: c.detected_at,
      note: c.note,
      summary: summarizeChange(c.diff_added, c.diff_removed),
    })),
  });
});

router.patch('/changes/:id/note', (req, res) => {
  const { note } = req.body;
  const db = getDb();
  const change = db.prepare('SELECT * FROM changes WHERE id = ?').get(req.params.id);
  if (!change) return res.status(404).json({ error: 'Not found' });

  db.prepare('UPDATE changes SET note = ? WHERE id = ?').run(note ?? '', req.params.id);
  const updated = db.prepare('SELECT * FROM changes WHERE id = ?').get(req.params.id);
  res.json(updated);
});

router.post('/competitors/:id/check', async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (scrapingJobs.has(id)) {
    return res.status(409).json({ error: 'Scrape already in progress' });
  }

  scrapingJobs.set(id, true);
  try {
    const result = await scrapeCompetitor(id);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    scrapingJobs.delete(id);
  }
});

router.post('/check-all', async (req, res) => {
  if (scrapingJobs.has('all')) {
    return res.status(409).json({ error: 'Bulk scrape already in progress' });
  }

  scrapingJobs.set('all', true);
  try {
    const results = await scrapeAllCompetitors();
    res.json({ results });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    scrapingJobs.delete('all');
  }
});

router.get('/status', (req, res) => {
  res.json({
    scrapingInProgress: [...scrapingJobs.keys()],
  });
});

export default router;
