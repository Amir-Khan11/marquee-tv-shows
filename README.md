# Marquee — a TV show directory

A small static site that browses and searches TV shows using the free
[TVmaze API](https://www.tvmaze.com/api). No backend, no build step,
no API key required — it's plain HTML/CSS/JS that calls the API
directly from the browser.

## What it does

- Browse thousands of shows, loaded page by page from `GET /shows`
- Filter the loaded shows by genre
- Search by title (`GET /search/shows?q=...`)
- Click any poster to open a details panel with synopsis, rating,
  network, and an episode list by season (`GET /shows/:id` and
  `GET /shows/:id/episodes`)

## Run it locally

No build tools needed. Any static file server works, for example:

```bash
npx serve .
# or
python3 -m http.server 8000
```

Then open the printed local URL in your browser.

## Deploy to Vercel

**Option A — Vercel CLI**

```bash
npm i -g vercel   # if you don't already have it
cd this-folder
vercel            # follow the prompts
vercel --prod     # promote to production
```

**Option B — Vercel dashboard**

1. Go to https://vercel.com/new
2. Choose "Import" and upload this folder (or push it to a GitHub repo
   first and import the repo).
3. Framework preset: choose **Other** (it's a static site, no build
   command needed).
4. Click **Deploy**.

That's it — there's no environment variable or API key to configure,
since TVmaze's API is public and called straight from the browser.

## Files

```
index.html     the page structure
style.css      the design system (dark, cinema-marquee theme)
app.js         all the logic: fetching, rendering, search, the detail panel
vercel.json    minor Vercel config (clean URLs)
```

## Credit

Show data and images come from [TVmaze](https://www.tvmaze.com/).
This project isn't affiliated with TVmaze, any network, or any studio.
