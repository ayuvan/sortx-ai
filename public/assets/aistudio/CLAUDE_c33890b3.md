# CLAUDE.md: Waste Segregation Guide (backend)

HyperLearningTech Winter Hackathon '26. Problem **HLT-WM-07, Segregation mistakes at source**.
**You (Claude Code) write the backend code.** Akshay owns the backend: he starts each step, tests it, approves it and explains it to the judges. Two teammates own the frontend.

## 0. Hard rules (check these first)

1. **Development freezes 27 Dec 2026, 10:00 PM IST.** No commits after that.
2. **Write everything fresh.** Do not copy code from Akshay's other projects (such as Seventy4), templates or boilerplate repos. Normal npm libraries are fine.
3. **Never commit secrets.** Keys live in `.env`, which must be in `.gitignore` before the first commit. Commit only `.env.example` with empty values.
4. **Never invent a waste rule.** If the correct bin is not confirmed, mark the item `verified: false`. Do not guess a source link.
5. **Stay in the backend.** Do not edit `public/` unless Akshay asks.
6. **Commit only after Akshay has tested the step and said yes.** Push only when he asks. Never fake, backdate, split up or pad commits to look like more activity.

## 1. What we are building

A mobile-friendly web guide for **Chennai**. A resident types an item and gets the right bin, the reason, what to do first, and the source.

- If the answer depends on something, the app asks **one** follow-up question ("Is it greasy?").
- If the item is unknown, it says **"Not sure"**. It never guesses.
- Residents can report a missing or wrong item. A reviewer approves it, and it then appears in search.

Users: Chennai residents, and sanitation staff who review reports.

### Bins

| Code | Colour | Waste |
|---|---|---|
| `wet` | Green | Food and other biodegradable waste |
| `dry` | Blue | Paper, plastic, metal, glass, recyclables |
| `sanitary` | Red | Diapers, sanitary napkins (wrapped) |
| `special` | Black | Batteries, bulbs, e-waste, expired medicines, chemicals |

## 2. Stack

- Node.js (current LTS) with Express, plain JavaScript, ES modules
- Supabase Postgres through `@supabase/supabase-js`, called from the server only
- `express-rate-limit` for the report route
- Node's built-in test runner (`node --test`)
- One Render web service that serves both the API and `public/`, so there is one URL and no CORS setup

Ask before adding any other dependency. No TypeScript, ORM, Docker, login system or AI API.

Why Render: Vercel's free plan does not deploy private-repo commits from teammates who are not the account owner, and all three of us commit.

## 3. Folder layout

| Path | Purpose | Owner |
|---|---|---|
| `server.js` | Starts the app | Akshay |
| `src/app.js` | Express setup, routes, error handler | Akshay |
| `src/search.js` | Matching logic, no database calls | Akshay |
| `src/db.js` | All Supabase calls | Akshay |
| `src/validate.js` | Input checks | Akshay |
| `data/items.json` | Researched items used to fill the database | Team |
| `db/schema.sql` | Tables | Akshay |
| `scripts/seed.js` | Loads `items.json`; safe to run twice | Akshay |
| `test/` | Tests, including the 20 items | Akshay |
| `public/` | Frontend | Teammates |

Keep `search.js` free of database and Express code so it is easy to test and explain.

## 4. Data

**items**

| Field | Meaning |
|---|---|
| `id` | Short text ID, such as `pizza-box` |
| `name` | Display name |
| `aliases` | Other names, including common Tamil or Hindi names in English letters |
| `question` | Follow-up question, or null |
| `outcomes` | List of possible results. One entry if there is no question |
| `verified` | True only if a teammate checked an official source |

Each **outcome** has: `answer` (such as `greasy`, or null), `label` (button text), `bin`, `reason`, `prepare`, `warning` (or null), `source_name`, `source_url`. If the bin is unconfirmed, `bin` is null and the result is shown as "Not sure".

**reports**

`id`, `type` (`missing` or `wrong`), `item_text`, `item_id` (or null), `note`, `status` (`pending`, `approved`, `rejected`), `created_at`, `reviewed_at`.

Collect no names, phone numbers, addresses or photos. Turn on Row Level Security for both tables with no public policies, since only the server uses the database.

## 5. API contract (shared with the frontend)

Do not change this without telling Akshay, because teammates build against it. Everything is JSON.

| Method and path | Purpose |
|---|---|
| `GET /api/health` | Returns `{ "ok": true }` |
| `GET /api/search?q=` | Search for an item |
| `GET /api/items/:id/result?answer=` | Result after a follow-up answer or a choice |
| `POST /api/reports` | Send a report |
| `GET /api/reports?status=pending` | Reviewer: list reports |
| `POST /api/reports/:id/approve` | Reviewer: approve, and add or correct the item |
| `POST /api/reports/:id/reject` | Reviewer: reject |

**Search and result responses** always have a `status`:

| `status` | Other fields | Frontend shows |
|---|---|---|
| `found` | `item {id, name, verified}`, `result {bin, colour, reason, prepare, warning, source_name, source_url}` | Result card |
| `question` | `item`, `question`, `options [{answer, label}]` | Question with buttons |
| `choose` | `matches [{id, name}]`, at most 5 | "Which one do you mean?" |
| `unknown` | `query`, `message`, `item` if one matched | "Not sure" and a report button |

`/result` without an answer, for an item that has a question, returns `question` again.

**Report body:** `type`, `item_text`, `item_id` (only for `wrong`), `note` (optional).

**Approve body:** `name`, `aliases`, `bin`, `reason`, `prepare`, `warning`, `source_name`, `source_url`. The reviewer fills these in; the resident's text is never published automatically. For a `wrong` report it corrects the existing item. An item with a follow-up question must be edited in `items.json` instead, so return `409`.

**Errors:** `{ "error": { "code": "...", "message": "..." } }` with 400, 401, 404, 409, 429 or 500. Messages must be plain enough to show to a user.

## 6. Search rules

1. Clean the text: lowercase, trim, remove punctuation, collapse spaces.
2. Exact match on a name or alias wins.
3. Otherwise match whole words, handling simple plurals. An item matches only if all words of its name or of one alias are in the query.
4. If several match, the most specific (most words matched) wins. If they tie, return `choose`.
5. If only some words match, return `choose` with suggestions. Never return `found` from a partial match.
6. Otherwise return `unknown`.

"Broken tube light" must never become ordinary glass. When unsure, prefer `choose` or `unknown` over a wrong bin.

## 7. Security

- Reviewer routes need the header `x-review-key`, compared on the server with `REVIEW_KEY`. The key must never appear in frontend code; the reviewer types it in.
- Validate every input: query up to 80 characters, item text up to 80, note up to 300, and only allowed values for `type`, `bin` and `status`. `source_url` must start with `https://`.
- Limit JSON body size and rate-limit `POST /api/reports`.
- Return text as plain JSON. Remind teammates to use `textContent`, not `innerHTML`, for it.
- Never send stack traces or database errors to the browser.

Environment variables: `PORT`, `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `REVIEW_KEY`.

## 8. The 20 test items

Keep these as automated tests of the search logic. **Confirm** means the team still needs an official source: keep `verified: false` until then, and update this table when it is settled.

| # | Query | Expected | State |
|---|---|---|---|
| 1 | vegetable peels | wet | OK |
| 2 | leftover rice | wet | OK |
| 3 | newspaper | dry | OK |
| 4 | empty plastic bottle | dry | OK |
| 5 | metal drink can | dry | OK |
| 6 | used sanitary pad | sanitary, wrap it | OK |
| 7 | used diaper | sanitary, wrap it | OK |
| 8 | used battery | special | OK |
| 9 | expired tablets | special | OK |
| 10 | old phone charger | special | OK |
| 11 | pizza box | question: greasy? Clean is dry; greasy not settled | Confirm |
| 12 | food-stained foil | question: can it be rinsed? Clean is dry; the other answer is not settled | Confirm |
| 13 | milk packet | dry, rinse it | Confirm |
| 14 | paper cup | dry, empty it | Confirm |
| 15 | broken drinking glass | dry, wrap and label it | Confirm |
| 16 | broken tube light | special, wrap it | Confirm |
| 17 | paint tin | special | OK |
| 18 | coconut shell | wet or dry not settled | Confirm |
| 19 | used syringe | special, with a sharps warning | Confirm |
| 20 | blue powder in an unlabelled packet | unknown: do not open it, ask the sanitation team | App rule |

"OK" means news reports or government summaries support it. Still add an official source before setting `verified: true`.

## 9. Build order

Finish and test each step before starting the next. Suggest a commit after each one.

| Step | Work | Target |
|---|---|---|
| 1 | Private repo, `.gitignore`, server, `/api/health` | 10:30 PM |
| 2 | Deploy to Render, so we have a live URL early | 11:30 PM |
| 3 | `/api/search` and `/result` with 5 items, so the frontend can connect | 1:00 AM |
| 4 | Full search rules and the 20 tests | 3:30 AM |
| 5 | Supabase tables and seed script; search reads from the database | 10:00 AM |
| 6 | Report route | 11:30 AM |
| 7 | Reviewer routes: list, approve, reject | 2:00 PM |
| 8 | All ~60 items loaded, errors and limits checked | 3:00 PM |
| 9 | Bug fixes with the frontend, README, demo rehearsal | 8:00 PM |

**No new features after 3 PM on 27 Dec.** If we fall behind, cut the `wrong` report type first. Never cut the tests or the live URL.

## 10. Demo path that must always work

1. Search "newspaper": found.
2. Search "pizza box": question, then an answer.
3. Search an item left out of the data: unknown, then report it.
4. Reviewer approves the report.
5. Search the same item again: found.

After any change to search, reports or the database, run the tests and check this path.

## 11. How to work with Akshay

You write the code, tests, SQL and config. Do not hand him code to type or leave TODOs for him to fill in. He does the things only he can: creating accounts, entering keys in `.env` and Render, and running SQL in Supabase. Give exact clicks or commands for those.

**When he says "start step N":**

1. **Plan:** say in 2 or 3 lines what you will build and which files change. Then go ahead, unless something needs his decision.
2. **Write** the complete code for that step only.
3. **Test:** run it and the automated tests yourself. Fix failures before reporting.
4. **Show him how to check it:** the exact command or URL, and what he should see.
5. **Explain it:** what each file does and why, in plain words. Then ask him 2 questions a judge might ask, and correct his answers kindly.
6. **Wait.** Once he says it works, suggest a commit message and commit when he agrees.
7. **Update** Section 13, add the step to the AI disclosure notes, and name the next step.
8. **Log** every step in `BUILD_LOG.md` as it happens: real time, exact commands, files, manual steps, test results, commit hash. Read it first in a new session. No secret values in it.

Never run on to the next step without his go-ahead.

**Style**

- He is a first-year CSE student who knows school-level Java and is newer to JavaScript. Compare with Java where it helps.
- Write simple, readable code with small functions, clear names and short comments that say why. If he could not explain a line to a judge, simplify it.
- If he says "explain", teach before writing anything more.
- When something breaks, explain the cause in a line or two, then fix it.
- If tests fail or something is untested, say so plainly.
- Late in the event, if time is short, keep the explanation brief but do not skip testing.

**Commits:** small, one change each, with a clear message such as `Add follow-up question for greasy pizza box`. Not "update" or "final code". Everyone commits from their own GitHub account. Pull before pushing.

## 12. README checklist

- Problem ID **HLT-WM-07**, title **Segregation mistakes at source**, description and our solution
- Features, setup steps, environment variable names, architecture
- Test results on the 20 items, including any failures
- Sources for the waste rules
- **AI disclosure:** say plainly that Claude Code wrote the backend code under Akshay's direction, testing and review, and that Claude helped with planning. Teammates add their own AI use
- Known limits: Chennai only, limited item list, some bins unconfirmed, sample data labelled as such
- Who built what

## 13. Progress (update after every step)

- **This folder and the `HLT-Hackathon-prep` repo are PRACTICE only.** Coding before kickoff is not allowed. After kickoff, start in a new empty folder and a new repo, and write all code fresh. Do not copy or open the practice code.
- Current step: practice step 1 committed, rehearsing the Render deploy (step 2). Real build: step 0, waiting for kickoff
- Live URL (practice): https://hlt-hackathon-prep.onrender.com
- Done:
- Known bugs:
- Decisions changed:
- AI disclosure notes:
