# Senate Oversight Contact Directory

A single-page directory of U.S. Senate committee rosters, with each senator's party, DC office phone (click-to-call), and mailing address plus copy-to-clipboard buttons. Built with React + Vite and installable as a **Progressive Web App** (add to home screen, works offline).

## Getting started

```bash
npm install      # install dependencies
npm run dev      # start the dev server (hot reload) at the printed localhost URL
```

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

Membership and contact details come from the **Congress.gov API**, with committee rosters from **[unitedstates/congress-legislators](https://github.com/unitedstates/congress-legislators)** (the Congress API carries no roster data). Both are fetched at build time by `npm run fetch-data` and committed to [`src/data/`](src/data); CI refreshes them twice weekly. The Congress number shown in the header is stored alongside the data, so it always describes the roster on screen. Committee assignments are subject to change, and take a few weeks to settle after a new Congress is seated. US Capitol switchboard: 202-224-3121.
