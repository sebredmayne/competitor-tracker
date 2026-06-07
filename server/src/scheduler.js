import cron from 'node-cron';
import { getDb } from './db.js';
import { scrapeCompetitor } from './scraper.js';

function shouldCheckToday(competitor) {
  if (!competitor.last_checked) return true;

  const lastChecked = new Date(competitor.last_checked);
  const now = new Date();
  const daysSince = (now - lastChecked) / (1000 * 60 * 60 * 24);

  if (competitor.frequency === 'daily') return daysSince >= 1;
  return daysSince >= 7;
}

async function runScheduledChecks() {
  const db = getDb();
  const competitors = db.prepare('SELECT * FROM competitors').all();
  console.log(`[Scheduler] Running scheduled check for ${competitors.length} competitors`);

  for (const competitor of competitors) {
    if (!shouldCheckToday(competitor)) {
      console.log(`[Scheduler] Skipping ${competitor.name} (checked recently)`);
      continue;
    }

    try {
      console.log(`[Scheduler] Checking ${competitor.name}...`);
      const result = await scrapeCompetitor(competitor.id);
      console.log(
        `[Scheduler] ${competitor.name}: ${result.pagesScraped} pages, ${result.changesDetected} changes`
      );
    } catch (err) {
      console.error(`[Scheduler] Failed ${competitor.name}:`, err.message);
    }
  }
}

export function startScheduler() {
  cron.schedule('0 9 * * 0', () => {
    console.log('[Scheduler] Weekly Sunday 9am check triggered');
    runScheduledChecks();
  });

  cron.schedule('0 9 * * *', () => {
    const db = getDb();
    const dailyCompetitors = db
      .prepare("SELECT * FROM competitors WHERE frequency = 'daily'")
      .all();

    if (dailyCompetitors.length === 0) return;

    console.log(`[Scheduler] Daily check for ${dailyCompetitors.length} competitors`);
    for (const competitor of dailyCompetitors) {
      scrapeCompetitor(competitor.id).catch((err) => {
        console.error(`[Scheduler] Daily check failed ${competitor.name}:`, err.message);
      });
    }
  });

  console.log('[Scheduler] Cron jobs registered: weekly Sunday 9am, daily 9am for daily-frequency sites');
}

export { runScheduledChecks };
