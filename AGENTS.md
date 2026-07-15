# ConstructTrack Dashboard — Agent Guide

## Dev commands (run from `hosting/` for frontend, `functions/` for backend)

```bash
cd hosting && npm run dev        # Vite dev server
cd hosting && npm run build      # Production build -> hosting/dist/
firebase deploy                  # Deploy everything
firebase deploy --only hosting   # Hosting only (run `npm run build` first)
firebase deploy --only functions # Functions only
```

## Architecture

- **Frontend:** `hosting/` — React 18, Vite 5, Tailwind 3, react-router-dom 6, Firebase SDK v10
- **Backend:** `functions/` — Node 22 ESM, Firebase Functions v2 SDK, Admin SDK, `@google-cloud/vision`
- **Auth:** None (everything is `allow read, write: if true` in Firestore/Storage rules)
- **No tests, no linter, no typecheck** — there are no test files, no ESLint/Prettier config, and no CI

## Key quirks

- **Frontend env:** Vite env vars must be prefixed `VITE_` — see `hosting/src/firebase.js` and `hosting/.env`
- **Functions env:** `TELEGRAM_BOT_TOKEN` is stored in `functions/.env` as a plain env var but accessed via `defineSecret` (Firebase Secrets) in `functions/index.js:16` — the `.env` file is for local dev only; deployed functions get the secret from Firebase Secrets Manager
- **Firestore structure:** `update_info/{uuid}` is the global inbox; `projects/{docId}/updates/{uuid}` subcollection is the link table (presence of a doc = linked). No `projectId` field on `update_info`. To find unlinked updates, query `collectionGroup("updates")` for all linked IDs, then cross-reference with `update_info`.
- **`MediaCard.jsx` is unused** — it exists in `hosting/src/components/` but is not imported by any page. Pages use inline card rendering instead.
- **`index.html.bak` and `tailwind.config.js.bak`** in `hosting/` are stale backups — safe to delete.
- **SPA fallback:** `firebase.json` rewrites all routes to `/index.html` for client-side routing.
- **Share links:** Projects have `shareToken` (full timeline) and `shareTokenCustom` (custom selection) fields. The public page at `/share/:token` queries these tokens to determine which project and mode to render. No auth — tokens are the access control.
- **Custom Timeline:** Stored as `customTimelineUpdates: string[]` (array of update UUIDs) on the project doc. The selector UI in the Custom Timeline tab lets users pick updates, save the selection, then generate a share link.

## Deployment flow

1. `cd hosting && npm run build` (outputs to `hosting/dist/`)
2. `firebase deploy` at root (deploys hosting from `hosting/dist/` + functions from `functions/`)
3. After deploying functions, update Telegram webhook:
   ```
   https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/setWebhook?url=https://asia-southeast1-reportbuilder-180eb.cloudfunctions.net/telegramWebhook
   ```

## Progress tracking

- `PROJECT_CONTEXT.md` is the canonical project overview
- `progress.md` is the live todo list for the current session
- Keep both in sync when adding/removing tasks
