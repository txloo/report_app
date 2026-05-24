# Telegram Report App — Project Context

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
├── functions/                          # Cloud Functions (Node.js)
│   ├── .env                            # TELEGRAM_BOT_TOKEN
│   ├── index.js                        # All HTTP + scheduled functions
│   ├── ocr.js                          # OCR helper functions (Vision API)
│   ├── package.json
│   └── node_modules/
│
├── hosting/                            # React frontend (Vite + React)
│   ├── .env                            # Firebase config vars
│   ├── package.json
│   ├── vite.config.js
│   ├── index.html                      # Loads Inter font from Google Fonts
│   ├── public/_redirects               # SPA redirect for Hosting
│   ├── dist/                           # Production build output
│   └── src/
│       ├── main.jsx                    # React entry point
│       ├── App.jsx                     # Root component (state, tabs, PDF gen, OCR)
│       ├── App.css                     # All styles (design system)
│       ├── firebase.js                 # Firebase client init
│       └── components/
│           ├── Header.jsx              # App bar with nav tabs
│           ├── ChatFilter.jsx          # Sidebar chat list (legacy)
│           └── FileGallery.jsx         # Message/image gallery grid
│
└── PROJECT_CONTEXT.md                  # This file
```

## 2. Firebase Configuration

| Item | Value |
|------|-------|
| Project ID | `reportbuilder-180eb` |
| Function region | `asia-southeast1` |
| Storage bucket | `reportbuilder-180eb.firebasestorage.app` |

**Services used:** Hosting, Cloud Functions (HTTP + Cloud Scheduler), Firestore, Cloud Storage.

## 3. Cloud Functions

### `telegramWebhook`

**File:** `functions/index.js:15`

Triggers on `POST` to `https://asia-southeast1-{projectId}.cloudfunctions.net/telegramWebhook` (Telegram webhook).

**Flow:**
1. Extract `chatId`, `chatTitle`, `messageId`, `text`, `caption`, `fileId`, `mimeType`, `fileName` from the Telegram update
2. If a `fileId` exists, download from Telegram and upload to Storage at `files/{chatId}/{uuid}_{fileName}` (public read)
3. Upsert chat document in Firestore `chats/{chatId}`
4. Add message document to Firestore `messages/{autoId}`

**Env vars:** `TELEGRAM_BOT_TOKEN` (in `functions/.env`)

### `generatePdf`

**File:** `functions/index.js:97`

Triggers on `POST` to `https://asia-southeast1-{projectId}.cloudfunctions.net/generatePdf`.

**Flow:**
1. Receives `{ items }` array (storagePath, mimeType, caption, text, createdAt)
2. Downloads each image from Cloud Storage, resizes with `sharp` (max 800px, auto-orient)
3. Embeds resized images into A4 PDF (3 cols per row, 4 rows per page) using `pdf-lib`
4. Supports both images and text blocks in layout
5. Uploads PDF to Storage at `reports/report_{dd}_{mm}_{yy}_{uuid}.pdf` (public read)
6. Records report metadata in Firestore `reports/{autoId}`
7. Returns `{ url }` to the client

### `archiveMonth`

**File:** `functions/index.js:331`

Triggers on `POST` to `/api/archiveMonth` (or direct function URL).

**Flow:**
1. Accepts optional `{ yearMonth }` in body (defaults to current month)
2. Queries all messages in that month's date range
3. Stores them as a single document in `archives/{yearMonth}` with full message data array
4. Returns `{ yearMonth, messageCount }`

**Helper:** `archiveMonthByKey(yearMonth)` is also reused by the scheduler.

### `monthlyArchiveScheduler`

**File:** `functions/index.js:353`

Scheduled via Cloud Scheduler (`0 0 1 * *`, timezone `Asia/Jakarta`). Runs on the 1st of each month to automatically archive the previous month's messages.

### `ocrImages`

**File:** `functions/index.js:366`

Triggers on `POST` to `/api/ocrImages`.

**Flow:**
1. Receives `{ ids: [...] }` — array of Firestore message document IDs
2. For each ID: fetches the message doc, skips if no `storagePath`, runs Vision API text detection
3. If text is detected, updates the message's `caption` field with the extracted text
4. Returns `{ results: [{ id, status, detectedText? }] }`

**Dependencies:** `@google-cloud/vision` ^4.0.0

### OCR Helpers

**File:** `functions/ocr.js`

| Function | Input | Description |
|---|---|---|
| `detectTextFromStorage(storagePath)` | Storage path string | Sends `gs://` URI to Vision API — no download needed |
| `detectTextFromBuffer(imageBuffer)` | Raw image Buffer | Sends base64 image to Vision API |
| `extractTextFromImage(storagePath)` | Storage path string | Downloads file, then runs buffer detection |

All functions return `null` on failure or no text found.

## 4. Firestore Schemas

### `chats/{chatId}`
| Field | Type | Description |
|-------|------|-------------|
| `chatId` | `number` | Telegram chat ID |
| `title` | `string` | Chat title or sender name |
| `lastMessageAt` | `Timestamp` | Last activity |

### `messages/{autoId}`
| Field | Type | Description |
|-------|------|-------------|
| `chatId` | `number` | Links to chat |
| `messageId` | `number` | Telegram message ID |
| `text` | `string` | Text content |
| `caption` | `string` | Media caption (also populated by OCR) |
| `fileName` | `string\|null` | Original filename |
| `mimeType` | `string\|null` | MIME type |
| `fileId` | `string\|null` | Telegram file_id |
| `storagePath` | `string\|null` | Storage path (only if upload succeeded) |
| `fileUrl` | `string\|null` | Public URL |
| `createdAt` | `Timestamp` | Server timestamp |

**Index:** `chatId ASC, createdAt DESC` for chat-scoped queries.

### `archives/{yearMonth}`
| Field | Type | Description |
|-------|------|-------------|
| `yearMonth` | `string` | e.g. `"2026-05"` |
| `messageCount` | `number` | Number of messages archived |
| `messages` | `array` | Full message objects (id, chatId, text, caption, fileName, mimeType, storagePath, fileUrl, createdAt) |
| `updatedAt` | `Timestamp` | Last archive timestamp |

### `reports/{autoId}`
| Field | Type | Description |
|-------|------|-------------|
| `url` | `string` | Public PDF URL |
| `storagePath` | `string` | Storage path of the PDF |
| `imageCount` | `number` | Number of items in the report |
| `createdAt` | `Timestamp` | Generation timestamp |

## 5. Frontend — React + Vite

### Design System
- **Font:** Inter (Google Fonts) — 400/500/600/700 weights
- **Colors:** Cool-gray palette (`#f8f9fb` bg, `#e2e5ea` borders, `#5a5d63` secondary) with single blue accent (`#2563eb`)
- **Cards:** `1px solid` borders instead of heavy shadows, subtle hover lift
- **Responsive:** 3 breakpoints — full (4+ cols), 768px (3 cols), 480px (3 compact cols)

### Components
- **Header** — Sticky white header with SVG document icon brand, segmented-control nav (Messages / Reports)
- **ChatFilter** — Sidebar chat list (legacy, unused in current UI)
- **FileGallery** — Responsive grid of message cards (text preview, image with lazy thumbnail, document with SVG icon)

### Features
- **Tabs** — All / Text / Files (filtered by `fileName` presence), pill segmented-control style
- **Month dropdown** — select a month to view its messages; only one month shown at a time
- **Selection mode** — "Select" button toggles checkboxes on all cards; check overlay shows selection order number
- **Select All** — selects every message in the current month (toggle: click again to deselect all)
- **PDF generation** — selected items rendered in click order → server-side `pdf-lib` creates A4 PDF → opens in new tab
- **OCR (Detect Text)** — selects images with `storagePath`, POSTs to `/api/ocrImages`, detected text is written to the `caption` field and displayed on the card automatically
- **Empty states** — contextual (no messages / no reports / no data in period) with centered icon + message
- **Loading** — spinner with status text

### Key state (App.jsx)
`messages`, `chats`, `reports`, `view`, `tab`, `loading`, `selecting`, `selectedIds`, `generating`, `selectedMonth`, `ocrRunning`, `allInMonthSelected` (derived)

## 6. Hosting Rewrites

From `firebase.json`:
| Source | Target |
|--------|--------|
| `/api/generatePdf` | `generatePdf` function |
| `/api/archiveMonth` | `archiveMonth` function |
| `/api/ocrImages` | `ocrImages` function |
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

Secrets are stored in `.env` files — see:

| File | Purpose |
|------|---------|
| `functions/.env` | `TELEGRAM_BOT_TOKEN` |
| `hosting/.env` | Firebase config vars (`VITE_FIREBASE_*`) |