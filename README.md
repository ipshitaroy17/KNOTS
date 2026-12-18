# KNOTS

**Learn it. Loop it. Make it.**

KNOTS is a crochet learning platform with three connected learning modes:
embedded video, written patterns, and guided steps. Every project in LOOP
keeps these three modes in sync so you can switch between them freely.

---

## What KNOTS is

A crochet learner can open any project and choose how to follow it:

- **Watch** — an embedded video they can pause and rewind freely.
- **Read** — a full written pattern in US crochet terminology, with every
  abbreviation explained.
- **Follow** — a guided step-by-step view where the learner marks each step
  complete themselves.

Watching a video never automatically completes a step. Progress is explicit
and belongs to the learner.

---

## Local setup

### Prerequisites

| Tool | Version used |
|------|-------------|
| Node.js | v24.15.0 |
| npm | 11.12.1 |
| Git | 2.53.0.windows.2 |

### Installed package versions

| Package | Version |
|---------|---------|
| next | 16.4.5 |
| react | 19.3.0 |
| react-dom | 19.3.0 |
| tailwindcss | ^4 (v4 series) |
| typescript | ^5 |
| eslint | ^9 |
| eslint-config-next | 16.4.5 |

### Clone and run

```bash
git clone <your-repo-url>
cd loop
npm install
npm run dev
```

The dev server starts at [http://localhost:3000](http://localhost:3000).

### Available scripts

| Script | What it does |
|--------|-------------|
| `npm run dev` | Starts the local development server (Turbopack) |
| `npm run build` | Produces an optimised production build |
| `npm start` | Serves the production build locally |
| `npm run lint` | Runs ESLint across the project |
| `npm run typecheck` | Runs TypeScript without emitting files (`tsc --noEmit`) |

### Environment variables

Copy `.env.example` to `.env.local` and fill in your Supabase values when you
reach Day 2. The landing page works without any credentials today.

```bash
cp .env.example .env.local
```

---

## Day 1 scope

Day 1 establishes the **project foundation** only:

- Next.js 16 project scaffolded with TypeScript, Tailwind CSS v4, ESLint,
  App Router, `src/` directory, and the `@/*` import alias.
- Responsive landing page: LOOP wordmark, tagline, three-mode explanation,
  LOOP colour palette, accessible focus styles, reduced-motion support.
- Project documentation: README, product plan, status tracker, decision log.
- `.env.example` with blank Supabase keys.
- Local Git checkpoint commit.

### Current limitations (Day 1)

- No authentication, database, or Supabase connection.
- No video playback, written patterns, or guided steps.
- No AI tutor — planned, not built.
- No image upload or image-based features.
- No real user accounts or progress tracking.
- No sign-in UI — no nonfunctional buttons are shown.
- Fonts: system font stack (`system-ui`, platform defaults). Web fonts
  were not tested; system fonts were chosen for reliability in this
  environment. See `docs/decisions.md` for the rationale.

### YouTube video discovery

Open **Discover** at `/explore`, search for **lily**, and select a video to watch it on the same page. Creator timestamps are shown where available; selecting one reloads the player at that point without forcing autoplay. The KNOTS project catalogue and its filters are separate from YouTube results.

The included starter collection works without an API key. To enable broader searches:

1. Enable [YouTube Data API v3](https://console.cloud.google.com/apis/library/youtube.googleapis.com) on your Google Cloud project and create a key restricted to that API.
2. Set `YOUTUBE_DATA_API_KEY` in local `.env.local` or your hosting provider’s server environment. Keep it out of Git and do not prefix it with `NEXT_PUBLIC_`. Restart or redeploy.
3. Search for a term outside the starter collection and use **Load more videos** to check live results. Compare a result to its original YouTube page if the player says embedding is blocked.

Live search asks for embeddable videos and caches repeated requests for an hour per instance. A small per-instance burst cap and the starter fallback protect the experience if YouTube is unavailable. This is not a shared quota across multiple instances; for public scale, enforce a shared quota or rate limit at the hosting edge. YouTube retains its player controls and branding. Newly discovered videos are not automatically published as KNOTS patterns. Existing KNOTS lessons show only verified step timestamps. Run the video tests with `node --test tests/video-discovery.test.mjs` on Node 24.
