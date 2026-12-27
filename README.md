# SORTX AI: Waste Segregation Guide for Chennai

**Problem:** HLT-WM-07, Segregation mistakes at source
**Event:** HyperLearningTech Winter Hackathon '26
**Team:** Data Dynamos
**Live site:** https://sortx-ai.onrender.com/ (the free server sleeps when idle, so the first visit can be slow)

## The problem

Chennai homes are asked to sort waste into four bins. Many items are confusing, and a wrong bin can spoil recyclables or hurt a sanitation worker, for example with broken glass or a used syringe.

## Our solution

Type an item, or take a photo, and get the right bin, the reason, what to do first and the source.

- **It asks when the answer depends on something.** A pizza box is dry waste if it is clean, so the app asks "Is it greasy?".
- **It says "Not sure" instead of guessing.** Unlabelled packets are never given a bin or sent to the AI for one.
- **It grows safely.** Residents report missing or wrong items. A reviewer writes the answer with a source before it appears in search.

---

## Features

### Waste guide
- 60 researched items. 50 were checked by a teammate against a government document; the other 10 are marked as not yet checked.
- Finds other names, plurals and small spelling mistakes. A partial match or a typo only gives suggestions, never a bin.
- **Photo search:** the AI names up to 5 items in a photo, and our guide gives the bin for the ones it knows.
- **AI estimate:** for items not in the guide, the AI can suggest a bin. It is shown as an estimate, not a checked rule.
- **Reports:** residents report an item, and a reviewer with a key approves or rejects it.

### Home page
- **Four-Stream Guide (`Dry`, `Wet`, `Sanitary`, `Special`)** with interactive rules flashcards.
- **Material Impact Comparison** pairing landfill persistence timelines against recovery pathways and approximate CO₂e savings (based on U.S. EPA WARM benchmarks).
- **Daily Sorting Habits** covering rinsing, flattening cardboard, removing produce stickers, and separating streams at the source.
- **Interactive 3D Autumn Park Scene** featuring **Broom-Bot** sweeping fallen leaves into the green compost bin.
- Smooth editorial polish with a top scroll progress hairline, subtle scroll-reveal choreography, and a global 8-bit pixel cursor.

### SORTX AI — Interactive 4-Bin Sorting Lab (`#/ai-sorter`)
- **Live 3D Sorting Stage (Three.js)** with selectable garden themes (**Sakura Grove** & **Voxel Garden**), parabolic item launch arcs, sound effects toggle, disposal warning popups, and **Normal / Auto** pace controls.
- **Emerald Conic-Gradient Search Bar** with icon-only magnifying glass (search/check bin) and photo-upload buttons featuring hover/focus tooltips.
- **Multi-Image Waste Uploader & Live Camera Capture**: upload up to 8 images (JPG, JPEG, PNG, WEBP; max 8 MB each), capture directly from your camera, preview/remove thumbnails, and classify each image separately into the 4 waste bins.
- **Batch List Import**: upload `.txt` or `.json` waste lists (with downloadable sample templates) to enqueue items automatically.
- **26-Item Interactive Waste Catalog** with category filter tabs (`All`, `Dry`, `Wet`, `Sanitary`, `Special`, `Remaining`), multi-select batch sorting, and **Review Reports** moderation modal.
- **First-Time Guided Tour** scoped strictly to the Try SortX AI page, saved in `localStorage`, with a **Take a Tour / Replay Guide** button.
- **Animated AI-Meets-Nature Background** with subtle glowing particles, emerald waves, scanning lines, and drifting botanical shapes.

### Estimated Environmental Impact Breakdown
- Displays **Estimated Environmental Impact** separately from recorded item counts, noting that weights use typical single-item reference values.
- Tracks **5 independent metrics** without double counting:
  - CO₂e Avoided (kg CO₂e) — U.S. EPA WARM v16 factors
  - Primary Energy Saved (kWh) — U.S. EPA WARM v16 factors
  - Water Preserved (L) — documented process-water LCA factors
  - Compost Yield (g/kg) — aerobic composting yield ratios
  - Landfill Methane Prevented (g CH₄) — IPCC 2006 Vol. 5 Tier 1 defaults
- **Unavailable metrics**: every unavailable value displays a contextual explanation distinguishing between:
  - **No eligible waste data**
  - **Missing calculation factor**
  - **Insufficient information**
- Includes a collapsible **"How are these impacts calculated?"** panel with formulas, units, material-specific factor table, assumptions, and primary data source links.
- Supports **CSV export** of the detailed per-item segregation ledger.

---

## Four-Bin Colour Codes (Chennai)

| Code | Bin Colour | Waste Stream | Examples |
| --- | --- | --- | --- |
| `wet` | Green | Biodegradable / Wet Waste | Fruit & vegetable peels, coffee grounds, tea leaves, cooked grains, leaves |
| `dry` | Blue | Recyclable / Dry Waste | PET & HDPE bottles, cardboard, newspapers, aluminum/steel cans, glass jars |
| `sanitary` | Red | Sanitary & Hygiene Waste | Wrapped sanitary pads, used diapers, contaminated cotton/gauze |
| `special` | Black | Special & Hazardous Waste | Batteries, CFL/tube lights, e-waste, expired medicines, paint tins |

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons
- **3D Graphics**: Three.js (`src/three/`)
- **Backend**: Node.js, Express 4, TypeScript (`server.ts`, `app.ts`)
- **AI**: `@google/genai` (server-side Gemini API proxy routes using `gemini-3.5-flash-lite`)
- **Database**: Supabase (`@supabase/supabase-js`) with optional in-memory sample data mode (`USE_SAMPLE_DATA=1`)
- **Hosting**: Render, one service for the pages and the API
- **Testing**: Node.js built-in test runner (`node:test`) via `tsx`

---

## Architecture

```text
Browser (React) -> Express server on Render -> Supabase (items and reports)
                                            -> Google Gemini (photos and estimates)
```

- Only the server talks to Supabase and Gemini, so no secret key reaches the browser.
- `src/utils/wasteSearch.ts` decides which item matches. It has no database code, so it is easy to test.
- Approving a report saves the item and closes the report in one database transaction: both happen, or neither does.
- Reports, AI requests and wrong reviewer keys are limited per visitor. Row Level Security blocks everyone except our server.

---

## Getting Started

### Prerequisites
- Node.js `>= 22.18.0`
- npm

### Installation
```bash
npm install
```

### Environment Variables
Copy `.env.example` to `.env` and fill in the values. The server needs both Supabase values to start. To try the app without Supabase, set `USE_SAMPLE_DATA=1`. Clear the example text from `GEMINI_API_KEY` if you have no key; typed search works without AI.

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | For AI routes | Gemini API key for server-side photo & item classification |
| `APP_URL` | Optional | Public URL where the app is hosted |
| `VITE_AI_API_BASE_URL` | Optional | Base URL for a separately hosted backend (leave blank to use same-origin `/api/*`) |
| `REVIEW_KEY` | For reviewers | Server-side key required in the `x-review-key` header for reviewer moderation endpoints |
| `SUPABASE_URL` | Yes, unless using sample data | Supabase project URL |
| `SUPABASE_SERVICE_KEY` | Yes, unless using sample data | Supabase service role key (never commit real secrets) |
| `USE_SAMPLE_DATA` | Dev / Demo only | Set to `1` to run without Supabase (in-memory only; reports reset on restart) |

### Database (first time only)
1. Create a Supabase project and run `db/schema.sql` in its SQL Editor.
2. Run `npm run seed` to load the 60 items. This overwrites those items in the database.

### Running Locally
```bash
npm run dev
```
The server starts on `http://localhost:3000`.

### Production Build & Start
```bash
npm run build
npm run start
```

### Scripts
| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Express + Vite dev server (`tsx server.ts`) |
| `npm run build` | Build production frontend into `dist/` |
| `npm run start` | Serve built app and API via `node server.ts` |
| `npm run lint` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm test` | Run unit and API tests (`tsx --test`) |
| `npm run seed` | Run database seed script (`node scripts/seed.ts`) |
| `npm run clean` | Remove build artifacts (`dist`, `server.js`) |

---

## Backend API Overview

All API requests go through `src/services/wasteAiClient.ts` to same-origin `/api/*` routes (unless `VITE_AI_API_BASE_URL` is set).

- `GET /api/health` — Health check (`{ "ok": true }`)
- `GET /api/search?q=` — Search the waste guide (`found | question | choose | unknown`)
- `GET /api/items/:id/result?answer=` — Resolve follow-up questions or selected matches
- `POST /api/reports` — Submit a missing or wrong-bin report (rate-limited)
- `GET /api/reports?status=pending` — List reports (requires `x-review-key`)
- `POST /api/reports/:id/approve` — Approve a report into the guide (requires `x-review-key`)
- `POST /api/reports/:id/reject` — Reject a report (requires `x-review-key`)
- `POST /api/photo` — Name the items in a photo and look them up in the guide (JPEG, PNG or WebP, up to 8 MB)
- `POST /api/classify` — AI fallback classification for a single item
- `POST /api/classify-batch` — AI fallback classification for multiple items

Error responses use `{ "error": { "code": "...", "message": "..." } }`. See `BACKEND_API.md` for more details.

---

## Project Structure

```text
├── server.ts                  # Express server entry point (dev Vite middleware / prod static)
├── app.ts                     # Express API routes, rate limiting, Gemini & validation logic
├── db.ts                      # Database adapter (Supabase or in-memory sample mode)
├── src/
│   ├── App.tsx                # Root routing (Company Home <-> #/ai-sorter)
│   ├── index.css              # Tailwind v4 theme tokens & scoped animations
│   ├── components/            # UI sections, GuideSearch, Uploaders, ImpactBreakdown, Tour
│   ├── data/                  # Waste catalog, guide items, EPA/IPCC impact factors
│   ├── services/              # Backend API client adapter (wasteAiClient.ts)
│   ├── three/                 # 3D SortingStage, Autumn Park robot scene, gardens & meshes
│   └── utils/                 # Impact metrics, search, file parsing, tour & cursor helpers
├── test/                      # API integration tests
├── db/schema.sql              # Supabase tables and the approve function
├── scripts/                   # Database seed script
├── BACKEND_API.md             # Backend integration contract
└── .env.example               # Environment variable template
```

---

## Test Results

- **Automatic tests:** 104 of 104 pass (`npm test`, 27 Dec 2026).
- **Our 20 test items:** all 20 gave the answer we expected on the live site on 27 Dec 2026. In 4 of them, part or all of the answer is still not checked against an official source.
- **Phone:** Akshay tried the live site on his phone and it worked as it does on a laptop. We have not done a wider user test.

| # | Search | Answer on the live site | Checked against a source |
| --- | --- | --- | --- |
| 1 | vegetable peels | Wet | Yes |
| 2 | leftover rice | Wet | Yes |
| 3 | newspaper | Dry | Yes |
| 4 | empty plastic bottle | Dry | Yes |
| 5 | metal drink can | Dry | Yes |
| 6 | used sanitary pad | Sanitary, wrap it | Yes |
| 7 | used diaper | Sanitary, wrap it | Yes |
| 8 | used battery | Special | Yes |
| 9 | expired tablets | Special | Yes |
| 10 | old phone charger | Special | Yes |
| 11 | pizza box | Asks "Is it greasy?" Clean: dry. Greasy: not sure | No |
| 12 | food-stained foil | Asks "Can it be rinsed clean?" Yes: dry. No: not sure | No |
| 13 | milk packet | Dry, rinse it | Yes |
| 14 | paper cup | Dry, empty it | No |
| 15 | broken drinking glass | Dry, wrap and label it | Yes |
| 16 | broken tube light | Special, wrap it | Yes |
| 17 | paint tin | Special | Yes |
| 18 | coconut shell | Wet | Yes |
| 19 | used syringe | Special, with a sharps warning | Yes |
| 20 | blue powder in an unlabelled packet | Not sure: do not open it, ask the sanitation team | No |

**What did not work:** in our photo tests, the AI could not recognise a tube light, and it once listed a matchstick beside a battery.

---

## Sources for the Waste Rules

- [Solid Waste Management Rules 2026](https://www.mpcb.gov.in/sites/default/files/standing_orders/SWM_2026.pdf)
- [Chennai Solid Waste Management Bye-Laws 2019](https://chennaicorporation.gov.in/images/swm_go.pdf)
- [NIRDPR waste guide, 2018](https://nirdpr.org.in/nird_docs/sb/sb300818.pdf), a government training guide written for villages
- [Citizen Matters Chennai guide](https://citizenmatters.in/getting-started-with-source-segregation/) and [CPCB COVID guidelines 2020](https://www.vmmc-sjh.mohfw.gov.in/sites/default/files/Rev_%204-CPCB-Guidelines.pdf), used only to explain why some items are still "Not sure"

The 2026 Rules give green, blue and red for public bins. **We found no official document that gives black for special care waste.** That colour comes from news reports about the Chennai Corporation.

---

## Known Limits

- For Chennai only, with 60 items. 10 are not checked against an official source: pizza box, food-stained foil, paper cup, unlabelled powder, thermocol, tissue paper, razor blade, bandage, cotton and face mask.
- The AI can name a photo wrongly or give a wrong estimate. Google's free plan allows 15 AI requests a minute for the whole site; typed search does not use AI.
- Impact numbers are rough estimates. We have not checked every figure against its source, and many come from US data.
- The 3D sorter is a demonstration on screen. No real sorting machine, sensor or scanner is connected.

---

## Who Built What

| Person | Work |
| --- | --- |
| Yuvan Siddharth Ashok Raj (Ayuvan) | Frontend, GitHub repository and Render hosting |
| Shree Versha (Shreeversha) | Frontend and the first version of this README |
| Akshay Kumara T | Backend: API, search, database, reports, AI routes and tests |

All three checked the waste items against the sources.

## AI Disclosure

We used AI tools to write most of this project's code.

- **Claude Code** wrote the backend changes, database code and tests. It also wrote some search, photo and reviewer screens, and helped with planning, research and this README. Akshay chose what to build, tested each step and approved it before it was committed.
- **Google AI Studio** made the first version of the app, including the original `server.ts`, and was used for the frontend by Yuvan and Shree Versha.
- **Antigravity** was also used by Yuvan for the frontend.
- **Google Gemini** runs inside the app, for photos and estimates.

## Disclaimer

Waste segregation rules in this guide are tailored for **Chennai** and may differ in other cities. Environmental impact figures are **modeled estimates** using typical single-item reference weights and factors based on EPA WARM v16 and IPCC 2006 Vol. 5, rather than physically measured recovery. Photos are sent to Google to name the items and are not saved by our app.
