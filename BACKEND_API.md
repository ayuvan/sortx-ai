# Data Dynamos — Backend Integration Contract

The frontend communicates with the backend through a single client adapter at `src/services/wasteAiClient.ts`.

By default, requests go to same-origin `/api/*` endpoints served by `server.ts`. To connect a separately built backend (such as the Express + Supabase service described in `CLAUDE.md`), set:

```bash
VITE_AI_API_BASE_URL="https://your-backend.example.com"
```

## Four-Bin Colour Codes
| Code | Colour | Waste |
|---|---|---|
| `wet` | Green | Food and other biodegradable waste |
| `dry` | Blue | Paper, plastic, metal, glass, recyclables |
| `sanitary` | Red | Diapers, sanitary napkins (wrapped) |
| `special` | Black | Batteries, bulbs, e-waste, expired medicines, chemicals |

## Waste Guide Endpoints (`CLAUDE.md` Section 5)
- `GET /api/health` → `{ "ok": true }`
- `GET /api/search?q=` → `{ status: "found" | "question" | "choose" | "unknown", ... }`
- `GET /api/items/:id/result?answer=` → `{ status: "found" | "question" | "unknown", ... }`
- `POST /api/reports` → body `{ type: "missing" | "wrong", item_text, item_id?, note? }` (rate-limited)
- `GET /api/reports?status=pending` → requires `x-review-key` header matching `REVIEW_KEY`
- `POST /api/reports/:id/approve` → requires `x-review-key`; body `{ name, aliases, bin, reason, prepare, warning, source_name, source_url }` (`source_url` must start with `https://`)
- `POST /api/reports/:id/reject` → requires `x-review-key`

Error responses use `{ "error": { "code": "...", "message": "..." } }`.

## Optional AI Fallback Endpoints
- `POST /api/classify` → body `{ item: string }` → `{ item: WasteItem }`
- `POST /api/classify-batch` → body `{ items: string[] }` → `{ items: WasteItem[] }`

`category` supports `"wet"`, `"dry"`, `"sanitary"`, and `"special"`. Unknown items passed into the 3D scene automatically map to the best-fitting procedural 3D shape (`inferMeshKindFromItem`) so no item is rejected from sorting.
