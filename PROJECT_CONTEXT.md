# ConstructTrack Dashboard — Project Context

## 1. Project Structure

```
D:\opencode\report_app\
│
├── .firebaserc                         # Firebase project aliases
├── .gitignore                          # Project-level git ignore
├── firebase.json                       # Firebase deployment config
├── firestore.indexes.json              # Firestore composite indexes
├── firestore.rules                     # Firestore security rules
├── storage.rules                       # Cloud Storage security rules
│
├── functions/                          # Cloud Functions v2 (Node.js 22, ESM)
│   ├── .env                            # TELEGRAM_BOT_TOKEN
│   ├── index.js                        # telegramWebhook, handleTelegramMedia, retryProcessing, ocrBatch, locationExtractBatch
│   ├── telegram.js                     # parseMessage, processMediaUpload, downloadFile helpers
│   ├── package.json
│   └── node_modules/
│
├── hosting/                            # React frontend (Vite + React + Tailwind)
│   ├── .env                            # Firebase config vars
│   ├── package.json
│   ├── vite.config.js
│   ├── postcss.config.js               # Tailwind + autoprefixer
│   ├── tailwind.config.js              # Content paths, Inter font
│   ├── index.html                      # Inter font (400-800), ConstructTrack title
│   ├── dist/                           # Production build output
│   └── src/
│       ├── main.jsx                    # BrowserRouter + App
│       ├── App.jsx                     # All route definitions
│       ├── App.css                     # Tailwind directives + custom CSS
│       ├── firebase.js                 # Firebase client init (db, storage, functions exports)
│       ├── Layout.jsx                  # Sidebar + <Outlet /> layout
│       ├── components/
│       │   ├── Sidebar.jsx             # Dark nav with icons, orange active state
│       │   ├── ProjectCard.jsx         # Card for project grid (gradient header, status, progress)
│       │   ├── StatusBadge.jsx         # Colored status pill
│       │   ├── DateRangePicker.jsx     # react-datepicker start/end wrapper
│       │   ├── MediaLightbox.jsx       # Fullscreen img/video/text modal
│       │   └── MediaCard.jsx           # Individual update card (text/image/video)
│       └── pages/
│           ├── Dashboard.jsx           # / — KPI cards, gradient title, project grid
│           ├── ProjectsList.jsx        # /projects — project grid + New button
│           ├── ProjectNew.jsx          # /projects/new — create form
│           ├── ProjectDetail.jsx       # /projects/:id — detail + progress slider + updates
│           ├── ProjectEdit.jsx         # /projects/:id/edit — edit form
│           ├── ProjectLinkTelegram.jsx # /projects/:id/link-telegram — keyword match + link
│           ├── TelegramMedia.jsx       # /telegram — media grid + date filter + retry
│           ├── OcrTextExtraction.jsx   # /ocr-text-extraction — batch OCR
│           ├── LocationExtraction.jsx  # /location-extraction — batch location extraction
│           └── Settings.jsx            # /settings — placeholder
│
└── PROJECT_CONTEXT.md                  # This file
```

## 2. Firebase Configuration

| Item | Value |
|------|-------|
| Project ID | `reportbuilder-180eb` |
| Function region | `asia-southeast1` |
| Storage bucket | `reportbuilder-180eb.firebasestorage.app` |

**Services used:** Hosting, Cloud Functions v2 (HTTP + Task Queue), Firestore, Cloud Storage.

## 3. Cloud Functions v2

All functions use the **Firebase Functions v2 SDK** (`firebase-functions/v2`) with ES modules, Node 22.

### `telegramWebhook`

**File:** `functions/index.js:21`

**Type:** `onRequest` (HTTP) — `POST` only.

**Secrets:** `TELEGRAM_BOT_TOKEN`

**Flow:**
1. Parses Telegram update via `parseMessage()` from `telegram.js`
2. Deduplicates by `fileId` against `update_info` collection
3. Writes document to `update_info/{uuid}` with fields: `type`, `chatId`, `createdAt`, `text` (optional), `processing: true` (if media), `fileId`
4. If media present, enqueues a Task Queue task to `handleTelegramMedia` for async processing

### `handleTelegramMedia`

**File:** `functions/index.js:113`

**Type:** `onTaskDispatched` (Task Queue)

**Flow:**
1. Receives `{ uuid, fileId, mimeType, fileName }` from task queue
2. Calls `processMediaUpload()` — downloads file from Telegram, uploads to Storage at `updates/{uuid}/{fileName}`
3. Updates `update_info/{uuid}` with `processing: false`, `storagePath`, `url`, `fileName`, `fileSize`, `mimeType`

**Retry:** 3 attempts, 10s min backoff.

### `retryProcessing`

**File:** `functions/index.js:90`

**Type:** `onCall` (Callable)

**Input:** `{ items: [{ uuid, fileId, mimeType, fileName, type }] }`

**Flow:** Re-enqueues failed/processing items to `handleTelegramMedia` task queue.

**Returns:** `{ re_enqueued: number }`

### `ocrBatch`

**File:** `functions/index.js:155`

**Type:** `onCall` (Callable)

**Input:** `{ uuids: string[] }`

**Flow:**
1. For each UUID, fetches `update_info` doc, skips if `text` already exists
2. Uses `@google-cloud/vision` text detection on the image/video thumbnail
3. Updates `update_info/{uuid}.text` with detected text (or `"NA"` if none)

**Returns:** `{ processed: number }`

### `locationExtractBatch`

**File:** `functions/index.js:196`

**Type:** `onCall` (Callable)

**Input:** `{ uuids: string[] }`

**Flow:**
1. For each UUID, fetches `update_info` doc, skips if `location` already exists
2. Runs regex-based location extraction on the `text` field (GPS coordinates, addresses, location keywords, city/country patterns)
3. Updates `update_info/{uuid}.location` with extracted location (or skips if none found)

**Returns:** `{ processed: number }`

## 4. Firestore Schemas

### `update_info/{uuid}`
| Field | Type | Description |
|-------|------|-------------|
| `type` | `string` | `"text"`, `"image"`, `"video"`, or `"file"` |
| `chatId` | `number\|null` | Telegram chat ID |
| `createdAt` | `Timestamp` | Message timestamp |
| `text` | `string\|null` | Text content or OCR result |
| `processing` | `boolean` | Whether media is still being downloaded |
| `fileId` | `string\|null` | Telegram file_id (for dedup) |
| `storagePath` | `string\|null` | Storage path of uploaded file |
| `url` | `string\|null` | Public download URL |
| `fileName` | `string\|null` | Original filename |
| `mimeType` | `string\|null` | MIME type |
| `fileSize` | `number\|null` | File size in bytes |
| `error` | `string\|null` | Error message if processing failed |
| `thumbnailStoragePath` | `string\|null` | Video thumbnail storage path |
| `thumbnailUrl` | `string\|null` | Video thumbnail download URL |
| `location` | `string\|null` | Extracted location from text/caption |
| `projectId` | `string\|null` | ID of the project this update is linked to. `null`/absent = unlinked. Single field enforces one project per update. |

### `projects/{docId}/updates/{updateId}` (subcollection — deprecated, unused)

**Legacy link table.** Previously the link was the presence of a doc here (doc ID = `update_info` UUID). **This is no longer written or read** — the link now lives as `update_info/{uuid}.projectId`. The subcollection and its Firestore rule have been removed; old data was deleted.

**Note:** An update is linked to exactly one project via `update_info.projectId`. To find updates for a project, query `update_info` with `where("projectId", "==", projectId)`. Unlinked updates are those without a `projectId`. Queries use `where` + client-side sort (no `orderBy`) so **no composite indexes are required**.

### `projects/{docId}`
| Field | Type | Description |
|-------|------|-------------|
| `name` | `string` | Project name |
| `status` | `string` | `"planned"`, `"active"`, `"on-hold"`, or `"completed"` |
| `location` | `string\|null` | Project location |
| `description` | `string\|null` | Project description |
| `keywords` | `string[]` | Keywords for auto-matching Telegram updates |
| `budget` | `number\|null` | Budget amount |
| `startDate` | `Timestamp\|null` | Start date |
| `endDate` | `Timestamp\|null` | End date |
| `progress` | `number` | Progress percentage (0-100) |
| `createdAt` | `Timestamp` | Creation timestamp |
| `shareToken` | `string\|null` | 12-char random token for full timeline public share link |
| `shareTokenCustom` | `string\|null` | 12-char random token for custom timeline public share link |
| `customTimelineUpdates` | `string[]` | Array of update UUIDs selected for custom timeline |

## 5. Frontend — React + Vite + Tailwind CSS

### Design System
- **Font:** Inter (Google Fonts) — 400/500/600/700/800 weights
- **Sidebar:** Dark `bg-slate-900` with orange (`#f97316`) active indicator
- **Content bg:** `#f1f5f9` (slate-100)
- **Accent:** Blue-600 (`#2563eb`) primary actions, Teal-600 for linking
- **Cards:** White with `border-gray-200`, hover shadow lift
- **Gradient text:** Blue gradient on "ConstructTrack" branding
- **Status colors:** Blue (planned), Green (active), Yellow (on-hold), Gray (completed)
- **Animations:** Pulse dot for live indicator, progress bar fill, KPI card hover, sidebar slide-in

### Routes
| Path | Page | Description |
|------|------|-------------|
| `/` | Dashboard | KPI cards, project grid |
| `/projects` | ProjectsList | Responsive project card grid |
| `/projects/new` | ProjectNew | Create project form |
| `/projects/:id` | ProjectDetail | Tabbed detail view: Overview (metadata, progress slider, delete), Linked Updates (share link, date filter, upload, unlink selection), Custom Timeline (manual selection with media/selection filter toggles, save, share link) |
| `/projects/:id/edit` | ProjectEdit | Edit project form |
  | `/projects/:id/link-telegram` | ProjectLinkTelegram | Loads unlinked updates via a scoped live query (`update_info` where `projectId == null`, client-side sorted desc), then filters by date and keyword matches in text. Linking writes `projectId` onto the `update_info` doc. Unlink is `projectId: null`. **No composite index needed — queries avoid `orderBy` and sort client-side.** |
  | `/telegram` | TelegramMedia | Real-time media grid, date filter, column toggle, retry, lightbox |
  | `/ocr-text-extraction` | OcrTextExtraction | Shows images/videos with empty text, then runs batch OCR with frame extraction |
  | `/location-extraction` | LocationExtraction | Batch location extraction from update text/captions |
  | `/settings` | Settings | Placeholder |
  | `/share/:token` | ProjectShare | Public standalone timeline page (no sidebar). Queries `projects` by `shareToken` or `shareTokenCustom` to determine project and mode. Full mode shows all updates; custom mode shows only selected updates. |

### Components
- **Sidebar** — Fixed dark sidebar with nav links and active state
- **ProjectCard** — Card with gradient header, status badge, progress bar
- **StatusBadge** — Colored pill for project status
- **DateRangePicker** — Start/end date inputs wrapping `react-datepicker`
- **MediaLightbox** — Fullscreen modal for images/videos/text with Escape close
- **MediaCard** — Individual update card with thumbnail and checkbox
- **ProjectShare** — Public standalone timeline page with PDF export (jsPDF), 2-column media grid, line-clamped text

### Key State (per page)
- **Dashboard:** `projects[]`, `loading`
- **ProjectsList:** `projects[]`, `loading`, `error`
- **ProjectNew/Edit:** `form` object, `keywords[]`, `saving`
- **ProjectDetail:** `project`, `updates[]`, `progressSaved`, `deleteConfirm`, `deletingProject`, `selectMode`, `selectedIds`, `unlinking`, `lightboxItem`, `activeTab`, `customSelectedIds`, `customFilter`, `customMediaType`
- **ProjectShare:** `project`, `updates[]`, `mode` ("full"|"custom"), `lightboxItem`, `generatingPdf`
- **ProjectLinkTelegram:** `allUpdates[]`, `selectedIds` (Set), `keywords[]`, `invertFilter`
- **TelegramMedia:** Real-time `updates[]` via `onSnapshot`, `startDate`, `endDate`, `columns`
- **OcrTextExtraction:** `items[]`, `mediaType`, `ocrRunning`, `statusText`
- **LocationExtraction:** `items[]`, `mediaType`, `extractRunning`, `statusText`

### Layout
- Desktop: Sidebar (64rem) + main content
- Mobile: Hamburger toggle → overlay + slide-in sidebar panel
- Responsive breakpoints: sm (40rem), md (48rem), lg (64rem), xl (80rem)
- `ProjectNew` and `ProjectEdit` temporarily switch the `body` to a light
  theme while mounted so inherited form text stays readable.

**PDF Export:** Uses `jspdf` directly (client-side). Generates PDF in new browser tab via blob URL. Images pre-fetched as base64 data URLs to avoid CORS/canvas tainted issues. 2-column image grid with date headers (14pt bold), images scaled proportionally (max 60mm height), captions with location/text. Each date starts on new page (first date stays on page 1). Newlines in captions/text converted to `" | "`.
**Share page layout:** 2-column image grid, text updates line-clamped to 4 rows with newlines → `" | "`. Images use `h-64` (256px).
**Location extraction:** Regex-based on `text` field. No external API. Results stored in `update_info/{uuid}.location`.

## 6. Hosting Rewrites

From `firebase.json`:
| Source | Destination |
|--------|-------------|
| `/api/**` | `api` function |
| `**` | `/index.html` (SPA fallback) |

## 7. Deployment

```bash
firebase deploy                          # Everything
firebase deploy --only functions         # Functions only
cd hosting && npm run build && cd .. && firebase deploy --only hosting
```

## 8. Telegram Webhook

**Set webhook:**
```
https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/setWebhook?url=https://asia-southeast1-reportbuilder-180eb.cloudfunctions.net/telegramWebhook
```

**Check webhook:**
```
https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/getWebhookInfo
```

## 9. Environment Variables

Secrets are stored in `.env` files:

| File | Purpose |
|------|---------|
| `functions/.env` | `TELEGRAM_BOT_TOKEN` |
| `hosting/.env` | Firebase config vars (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`) |

## 10. Progress Tracking

- `progress.md` is the live to-do list for the next session.
- Add new work items there as checkbox tasks.
- When discussing the todo list, update `progress.md` first so the plan stays
  current.
- If the session crashes or ends because credits run out, resume by
  reconciling `progress.md` before starting new work.
- When a task is finished, remove it from `progress.md`.
- After removing completed items, update this `PROJECT_CONTEXT.md` file so the
  project handoff stays in sync.
- Firebase deploys can be done manually and do not need to stay on
  `progress.md` unless we intentionally want to track them.
- If there are no open tasks, leave `progress.md` with an explicit
  `No pending tasks.` note.
