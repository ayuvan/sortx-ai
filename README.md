# Data Dynamos — Waste Segregation Guide for Chennai (SORTX AI)

An interactive 4-stream waste segregation guide built for Chennai households. It combines an editorial recycling guide, a verified lookup and reporting backend, Gemini-powered photo and item classification, an interactive **3D SORTX AI Sorting Lab**, and a scientifically grounded Environmental Impact Breakdown dashboard.

---

## Features

### Editorial Company Home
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

### Scientifically Grounded Environmental Impact Breakdown
- Displays **Estimated Environmental Impact** separately from recorded item counts, noting that weights use typical single-item reference values.
- Tracks **5 independent metrics** without double counting:
  - CO₂e Avoided (kg CO₂e) — U.S. EPA WARM v16 factors
  - Primary Energy Saved (kWh) — U.S. EPA WARM v16 factors
  - Water Preserved (L) — documented process-water LCA factors
  - Compost Yield (g/kg) — aerobic composting yield ratios
  - Landfill Methane Prevented (g CH₄) — IPCC 2006 Vol. 5 Tier 1 defaults
- **Transparent Unavailable Metrics**: never invents default numbers; every unavailable value displays a contextual explanation distinguishing between:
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
- **Backend**: Express 4, TypeScript (`server.ts`, `app.ts`)
- **AI**: `@google/genai` (server-side Gemini API proxy routes using `gemini-3.5-flash-lite`)
- **Database**: Supabase (`@supabase/supabase-js`) with optional in-memory sample data mode (`USE_SAMPLE_DATA=1`)
- **Testing**: Node.js built-in test runner (`node:test`) via `tsx`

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
Copy `.env.example` to `.env` and fill in the required values:

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | For AI routes | Gemini API key for server-side photo & item classification |
| `APP_URL` | Optional | Public URL where the app is hosted |
| `VITE_AI_API_BASE_URL` | Optional | Base URL for a separately hosted backend (leave blank to use same-origin `/api/*`) |
| `REVIEW_KEY` | Optional | Server-side key required in the `x-review-key` header for reviewer moderation endpoints |
| `SUPABASE_URL` | Production | Supabase project URL |
| `SUPABASE_SERVICE_KEY` | Production | Supabase service role key (never commit real secrets) |
| `USE_SAMPLE_DATA` | Dev / Demo only | Set to `1` to run without Supabase (in-memory only; reports reset on restart) |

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
- `POST /api/classify` — AI fallback classification for a single item
- `POST /api/classify-batch` — AI fallback classification for multiple items

Error responses use `{ "error": { "code": "...", "message": "..." } }`. See `BACKEND_API.md` for full contract details.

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
├── scripts/                   # Database seed script
├── BACKEND_API.md             # Backend integration contract
└── .env.example               # Environment variable template
```

---

## Disclaimer

Waste segregation rules in this guide are tailored for **Chennai** and may differ in other cities. Environmental impact figures are **modeled estimates** using typical single-item reference weights and published lifecycle factors (EPA WARM v16, IPCC 2006 Vol. 5) rather than physically measured recovery. Photos uploaded for AI identification are processed to name the item and are not stored by the app.
