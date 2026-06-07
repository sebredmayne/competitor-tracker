# Competitor Site Tracker

Monitor competitor websites for changes — new sections, copy updates, new pages — with a weekly dashboard.

## Stack

- **Backend:** Node.js, Express, Playwright, SQLite, node-cron
- **Frontend:** React, Tailwind CSS, Vite

## Setup

```bash
# Install all dependencies
npm run install:all

# Install Playwright browsers (required for scraping)
npx playwright install chromium --prefix server

# Start dev servers (API on :3001, UI on :5173)
npm run dev
```

Open [http://localhost:5173](http://localhost:5173)

## Pre-loaded competitors

- Little Joys, Troovy, Whole Truth, Slurrp Farm, Tummy Friendly Foods, PediaSure, Horlicks, Bournvita

## Features

- Dashboard with last-checked timestamps and change badges
- Playwright scraping with one-level-deep internal link crawl
- Line-by-line diff with noise filtering (dates, cookies, whitespace)
- Manual "Check now" per site + "Check All"
- Auto-check every Sunday at 9am (daily sites at 9am daily)
- Notes on detected changes
- Add competitors with custom frequency and extra pages

## Production

```bash
npm run build
npm start
```

Serves the built React app from the Express server on port 3001.
