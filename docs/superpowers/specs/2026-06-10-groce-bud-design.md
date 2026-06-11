# Groce-Bud — Design Spec
**Date:** 2026-06-10

## Overview

Groce-Bud is a three-part personal cooking assistant:
1. A Chrome extension that analyzes a YouTube cooking video and extracts a recipe + categorized grocery list
2. A Supabase backend (Edge Functions + PostgreSQL) that handles AI processing and data storage
3. A React Native mobile app for meal planning (calendar) and grocery list management

Scope is strictly cooking for v1. The system is built for a single user but the data model is multi-tenant-ready (all tables have `user_id`) so Supabase Auth can be layered in later without a schema migration.

---

## Architecture

```
YouTube Video
     │
     ▼
Chrome Extension
  1. Fetches transcript from YouTube's caption API
  2. Sends transcript to Supabase Edge Function /analyze
  3. Receives structured recipe + grocery list
  4. Shows preview popup to user
  5. On confirm → calls /save Edge Function
     │
     ▼
Supabase Edge Functions (TypeScript / Deno runtime)
  - /analyze  → calls Gemini 2.0 Flash, returns structured preview data
  - /save     → validates and writes recipe + ingredients to DB
     │
     ▼
Supabase PostgreSQL DB
     │
     ▼
React Native App (Expo managed workflow)
  - Reads via Supabase JS client
  - Calendar view for meal planning
  - Grocery list view (merged, with checkboxes)
```

The extension and mobile app never communicate directly — everything routes through Supabase. The mobile app does not require real-time sync for v1; a simple refresh-on-focus is sufficient.

---

## Data Model

All tables include `user_id` (hardcoded to a fixed UUID constant defined in a config file for v1, ready for real auth in v2 — no schema migration required).

### `recipes`
| column | type | notes |
|---|---|---|
| id | uuid pk | |
| user_id | uuid | hardcoded for v1 |
| title | text | extracted by Gemini |
| source_url | text | YouTube URL |
| channel | text | |
| instructions | text | full recipe steps |
| created_at | timestamptz | |

### `ingredients`
| column | type | notes |
|---|---|---|
| id | uuid pk | |
| recipe_id | uuid fk → recipes | |
| name | text | e.g. "garlic" |
| quantity | text | e.g. "3" or "to taste" |
| unit | text | e.g. "cloves" |
| category | text | produce / dairy / meat / pantry / spices / other |

### `meal_plans`
| column | type | notes |
|---|---|---|
| id | uuid pk | |
| user_id | uuid | |
| recipe_id | uuid fk → recipes | |
| planned_date | date | |

---

## Chrome Extension

**Tech:** Vanilla JavaScript, Manifest V3. No framework required.

**File structure:**
```
extension/
  manifest.json     — Chrome extension config
  popup.html        — UI shown when user clicks the icon
  popup.js          — Core logic: transcript fetch, API calls, preview rendering
  content.js        — Injected into YouTube page to extract video metadata
  background.js     — Service worker (minimal lifecycle handling)
```

**User flow:**
1. User is on a YouTube cooking video and clicks the Groce-Bud icon
2. Popup opens with an "Analyze Video" button
3. User clicks — extension grabs video URL, title, channel, and transcript from YouTube's caption endpoint
4. Sends data to `/analyze` Edge Function, shows a loading spinner
5. Preview appears: recipe title, categorized ingredient list, instructions
6. User clicks "Save to Groce-Bud" → calls `/save` Edge Function
7. Popup confirms "Saved!" 

**Error handling:** If the video has no captions, display a clear message: "This video doesn't have captions — analysis unavailable."

---

## Supabase Edge Functions

Both functions are written in TypeScript (Deno runtime). The extension authenticates using a shared secret header for v1, to be replaced with JWT auth when multi-user support is added.

### `/analyze`
- **Input:** `{ transcript: string, videoUrl: string, videoTitle: string, channel: string }`
- **Action:** Calls Gemini 2.0 Flash with a structured prompt requesting a JSON response containing recipe title, instructions, and categorized ingredients
- **Output:** Parsed JSON recipe object — returned to extension for preview only, nothing saved to DB
- **Prompt note:** The prompt instructs Gemini to use `"quantity": "to taste"` when a quantity is unclear or absent, rather than guessing. Prompt engineering will be revisited in a dedicated planning session to optimize extraction quality and consistency.

### `/save`
- **Input:** Confirmed recipe + ingredient JSON (same shape as `/analyze` output)
- **Action:** Validates structure, inserts one row into `recipes`, batch-inserts all ingredients into `ingredients`
- **Output:** New recipe `id`

**Security:** Gemini API key and Supabase service role key are stored as Supabase environment variables — never exposed in extension code.

---

## Mobile App

**Tech:** React Native with Expo managed workflow (iOS + Android from one codebase). Data access via Supabase JS client. No extra API layer required.

**Screen structure:**

```
Tab 1: Calendar
  - Monthly/weekly calendar view
  - Tap a day → see planned meals
  - Tap a meal → see recipe detail (ingredients + instructions)
  - Long press a day → assign a saved recipe to it

Tab 2: Grocery List
  - All ingredients from upcoming planned meals (planned_date >= today)
  - Merged and deduplicated by ingredient name; quantities summed where units match
  - Grouped by category (produce, dairy, meat, pantry, spices, other)
  - Checkboxes per item
  - "Clear checked items" button to reset after a shopping trip

Tab 3: Recipes
  - All saved recipes
  - Tap to view full recipe (ingredients, instructions, source YouTube link)
```

**Grocery list logic:** Computed client-side. Query all `meal_plans` where `planned_date >= today`, fetch their ingredients, merge duplicates by name. Checked state is stored in AsyncStorage (device-local) for v1.

**UX/UI:** Detailed UX and visual design is deferred to a dedicated planning session. This spec covers structure and data flow only.

---

## Tech Stack Summary

| Layer | Technology | Notes |
|---|---|---|
| Chrome Extension | Vanilla JS, Manifest V3 | No framework needed |
| AI | Gemini 2.0 Flash | Free tier, ~1,500 req/day |
| Transcript source | YouTube captions API | Free, no key needed |
| Backend functions | Supabase Edge Functions (TypeScript/Deno) | `/analyze` and `/save` |
| Database | Supabase PostgreSQL | Free tier |
| Mobile app | React Native + Expo | iOS + Android |
| Mobile data | Supabase JS client | Direct DB reads |
| Grocery check state | AsyncStorage (device-local) | v1 only |
| Auth | Hardcoded single user | v1; Supabase Auth ready for v2 |

---

## Testing

### Supabase Edge Functions (highest priority)
- **Runner:** Deno built-in test runner (`deno test`)
- **Approach:** Mock Gemini API responses — no real AI calls in tests; fast and deterministic
- **Integration:** Test against a local Supabase instance via Supabase CLI (`supabase start`)
- **Key cases:** Malformed transcript input, missing fields in Gemini response, duplicate save attempts, invalid shared secret header

### Chrome Extension
- **Runner:** Jest for pure JS logic
- **Coverage:** Transcript extraction, Gemini response validation, error handling (no captions, network failure)
- **E2E:** Manual testing on real YouTube videos — extension E2E tooling is limited and not worth the setup cost for v1

### React Native
- **Runner:** Jest + React Native Testing Library
- **Priority target:** Grocery list merging logic (deduplication, quantity summing) — pure logic, no UI dependency, highest risk of subtle bugs
- **Component tests:** Grocery List screen rendering, Calendar day assignment

### Out of Scope for v1
- Full E2E device testing (Detox) — high setup cost, low return for a personal app
- Gemini output quality testing — handled separately in the prompt engineering session

---

## Implementation Order

1. **Supabase** — schema, Edge Functions (`/analyze`, `/save`), Gemini integration. Testable via curl before any UI exists.
2. **Chrome Extension** — the data producer. Building this second means real recipes are in the database before the mobile app is developed, making React Native development and testing against realistic data.
3. **React Native** — purely a consumer. Built last once the data pipeline (extension → Supabase) is stable and populated with real content.

---

## Future Considerations (Out of Scope for v1)

- **Calorie tracker:** Add calorie and macro information (protein, carbs, fat) per ingredient and per recipe. Would require either a nutrition API (e.g. USDA FoodData Central, Nutritionix) or having Gemini estimate nutritional values during extraction. The mobile app would show per-meal and daily totals on the calendar, and the grocery list could surface calorie counts alongside ingredient quantities. Schema change required: add `calories`, `protein_g`, `carbs_g`, `fat_g` columns to `ingredients`.

- **Multi-user auth:** Supabase Auth slots in without schema changes (user_id already on all tables)
- **Video frame analysis:** Gemini 2.0 Flash is multimodal — upgrading from transcript-only to frame analysis requires a prompt change and updated `/analyze` logic, no stack change
- **Prompt engineering session:** Dedicated session to optimize Gemini prompts for consistent, high-quality extraction
- **UX/UI design session:** Detailed visual design and interaction patterns for the mobile app
- **Push notifications:** Notify mobile app when a new recipe is saved from the extension
- **Shared lists:** Multi-user grocery list sharing
