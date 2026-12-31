# Senate Oversight Dashboard

A mobile-first dashboard for tracking the U.S. Senate: committee rosters, a full senator directory, and a bill tracker. Every senator carries their party, DC office phone (click-to-call), and mailing address, each with a copy button. Built with React + Vite and installable as a **Progressive Web App** (add to home screen, works offline).

## Tabs

Three tabs, switched from the bar at the bottom; the chamber toggle sits in the header.

| Tab | What it shows |
|---|---|
| **Committees** | All 17 standing committees as expanding panels, majority listed first, with each member's phone and DC address inline. The default tab. |
| **Roster** | Every sitting senator A→Z. Tapping the ID card opens a full card: photo, leadership title, next election, official site, contact details, and their committee assignments — each of which jumps back to that committee with the senator highlighted. |
| **Bills** | Senate bills newest-first, filterable by category, 50 at a time. Currently placeholder data; the expanded card is a stub. |

House tabs render a placeholder — the data pipeline is Senate-only today.

Pages stay mounted while hidden, so filters, open panels and scroll position survive switching tabs.

### URLs

The app is a hash router, so every view is linkable and the back button works:

```
#/senate/committees                      # a tab
#/senate/roster/B001288                  # a senator's card
#/senate/committees?q=Tim+Scott          # a tab with a filter applied
#/senate/committees?c=banking&who=A000382  # open that committee, highlight that senator
```

## Getting started

```bash
npm install          # install dependencies
npm run dev          # start the dev server (hot reload) at the printed localhost URL
npm run fetch-data   # refresh src/data/ from the APIs (needs CONGRESS_API_KEY)
```

`npm run fetch-data` needs a [Congress.gov API key](https://api.congress.gov/sign-up/) in a
gitignored `.env` as `CONGRESS_API_KEY`. It is used **only** at build time — this is a static
site, so a runtime fetch from the browser would expose the key. The committed JSON in
`src/data/` is last-known-good: if the fetch fails or the key is missing, the existing data is
kept and the build still succeeds.

## Build & preview the production app

```bash
npm run build    # output an optimized bundle to dist/
npm run preview  # serve the built bundle locally to test the PWA
```

## Deployment

Live site: **https://austin-j-vincent.github.io/Senate-Oversight-Dashboard/**

Every push to `main` triggers the [Deploy to GitHub Pages](.github/workflows/deploy.yml) workflow, which builds the app and publishes `dist/` to GitHub Pages. The app is served from the `/Senate-Oversight-Dashboard/` subpath (set via Vite's `base` in [vite.config.js](vite.config.js)) — keep that in mind if you fork or rename the repo.

## Install as an app (PWA)

After `npm run preview` (or once deployed), open the site in a supported browser:

- **Desktop (Chrome/Edge):** click the install icon in the address bar.
- **iOS Safari:** Share → *Add to Home Screen*.
- **Android Chrome:** menu → *Install app* / *Add to Home Screen*.

The service worker precaches the app shell, so it launches full-screen and works without a connection after the first load.

## Icons

PWA icons are generated from [`public/icon.svg`](public/icon.svg):

```bash
npm run gen-icons   # regenerates public/pwa-192x192.png and pwa-512x512.png
```

Replace `public/icon.svg` with real branding and rerun the command to swap them.

## Data

Membership and contact details come from the **Congress.gov API**, with committee rosters from **[unitedstates/congress-legislators](https://github.com/unitedstates/congress-legislators)** (the Congress API carries no roster data). Both are fetched at build time by `npm run fetch-data` and committed to [`src/data/`](src/data).

CI refreshes the data twice weekly (Mondays and Thursdays) and **commits any real change back to `main`**, so the repo, the deployed bundle and the git history all agree on what the Senate looked like on a given date.

A few things worth knowing before reading the data or the workflow:

- **`lastUpdated` means "the date the data changed", not "the date CI last checked."** When a run finds nothing new it deliberately discards its own restamp, so the footer date sits still for weeks and then jumps. That is intended.
- **The Congress number is stored alongside the roster** rather than computed in the browser, so the header always describes the data on screen — a frozen fetch shows a stale-but-honest label instead of a confidently wrong one.
- **The member fetch is Congress-agnostic.** It asks for current members rather than a pinned Congress number, so a turnover needs no code change.
- **Committee assignments lag a new Congress by weeks**, because `congress-legislators` only republishes rosters once committees re-organize. The fetch raises a CI annotation while that is happening rather than failing.

US Capitol switchboard: 202-224-3121.
