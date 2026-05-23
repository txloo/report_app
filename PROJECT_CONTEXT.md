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
│   ├── index.js                        # telegramWebhook function
│   └── package.json
│
├── hosting/                            # React frontend (Vite + React)
│   ├── .env                            # Firebase config vars
│   ├── package.json
│   ├── vite.config.js
│   ├── index.html
│   ├── public/_redirects               # SPA redirect for Hosting
│   └── src/
│       ├── main.jsx                    # React entry point
│       ├── App.jsx                     # Root component (state, tabs, PDF gen)
│       ├── App.css                     # All styles
│       ├── firebase.js                 # Firebase client init
│       ├── components/
│       │   ├── Header.jsx              # App bar
│       │   ├── ChatFilter.jsx          # Sidebar chat list
│       │   └── FileGallery.jsx         # Message/image gallery
│       └── utils/
│           └── generatePdf.js          # Client-side PDF generation
│
└── PROJECT_CONTEXT.md                  # This file
```

## 2. Firebase Configuration

| Item | Value |
|------|-------|
| Project ID | `reportbuilder-180eb` |
| Function region | `asia-southeast1` |
| Storage bucket | `reportbuilder-180eb.firebasestorage.app` |

**Services used:** Hosting, Cloud Functions, Firestore, Cloud Storage.

## 3. Cloud Function — `telegramWebhook`

**File:** `functions/index.js`

Triggers on `POST` to `https://asia-southeast1-{projectId}.cloudfunctions.net/telegramWebhook` (Telegram webhook).

**Flow:**
1. Extract `chatId`, `chatTitle`, `messageId`, `text`, `caption`, `fileId`, `mimeType`, `fileName` from the Telegram update
2. If a `fileId` exists, download from Telegram and upload to Storage at `files/{chatId}/{uuid}_{fileName}` (public read)
3. Upsert chat document in Firestore `chats/{chatId}`
4. Add message document to Firestore `messages/{autoId}`

**Env vars:** `TELEGRAM_BOT_TOKEN` (in `functions/.env`)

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
| `caption` | `string` | Media caption |
| `fileName` | `string\|null` | Original filename |
| `mimeType` | `string\|null` | MIME type |
| `fileId` | `string\|null` | Telegram file_id |
| `storagePath` | `string\|null` | Storage path (only if upload succeeded) |
| `fileUrl` | `string\|null` | Public URL |
| `createdAt` | `Timestamp` | Server timestamp |

**Index:** `chatId ASC, createdAt DESC` for chat-scoped queries.

## 5. Frontend — React + Vite

### Components
- **Header** — "Report Viewer" title bar
- **ChatFilter** — sidebar listing all chats, click to filter gallery
- **FileGallery** — responsive grid of message cards (text 💬, image with lazy thumbnail, document 📄)

### Features
- **Tabs** — All / Text / Files (filtered by `fileName` presence)
- **Selection mode** — "Select" button toggles checkboxes on image cards
- **PDF generation** — selects images → client-side `pdf-lib` creates A4 PDF (8 images/page in 2×4 grid, 250×180pt each) → uploads to `reports/report_{timestamp}.pdf` → opens in new tab

### Key state (App.jsx)
`messages`, `chats`, `selectedChatId`, `tab`, `selecting`, `selectedIds`, `generating`

## 6. Deployment

```bash
firebase deploy                          # Everything
firebase deploy --only functions         # Functions only
cd hosting && npm run build && cd .. && firebase deploy --only hosting
```

## 7. Telegram Webhook

**Set webhook:**
```
https://api.telegram.org/bot8943891620:AAE6zAW5FGu2SbtKS4X9V368kC0RfDXAyXM/setWebhook?url=https://asia-southeast1-reportbuilder-180eb.cloudfunctions.net/telegramWebhook
```

**Check webhook:**
```
https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/getWebhookInfo
```

## 8. Current Tokens & Keys

**Bot token (functions/.env):** `8943891620:AAE6zAW5FGu2SbtKS4X9V368kC0RfDXAyXM`

**Firebase config (hosting/.env):**
```
VITE_FIREBASE_API_KEY=AIzaSyBOGXeVtL848kH8E2Y3DPLc6KjNBSruB6Q
VITE_FIREBASE_AUTH_DOMAIN=reportbuilder-180eb.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=reportbuilder-180eb
VITE_FIREBASE_STORAGE_BUCKET=reportbuilder-180eb.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=934980189017
VITE_FIREBASE_APP_ID=1:934980189017:web:cd2f9626008866f1766a48
```
