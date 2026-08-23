# Progress

## Completed
- [x] Share timeline now renders newest to oldest (ProjectShare + PDF)
- [x] One-project-per-update structure: link moved to `update_info/{uuid}.projectId`
- [x] ProjectLinkTelegram links/unlinks via `projectId` (scoped live query for unlinked only)
- [x] ProjectDetail loads/unlinks/deletes/uploads via `projectId`
- [x] ProjectShare reads updates from `update_info` by `projectId`
- [x] Removed composite index requirement (queries use `where` + client-side sort)
- [x] Removed legacy `projects/{docId}/updates/{updateId}` Firestore rule
- [x] Restored caption text under media cards in ProjectDetail Linked Updates tab
- [x] Custom timeline share link hides captions + location under media (on-screen + PDF)
- [x] Video OCR uses `NA:{n}` attempt counter (10% frame step, base 10%, up to ~10 tries)
- [x] Sticky month scrubber bar on share page (progress-bar style: month chips edge-to-edge, bar track inset, click/drag to jump)
- [x] Build verified successfully
- [x] Add email/password authentication (email/pw only, no Google; all CRUD requires login; share page stays public)
- [x] PDF export: video updates without extracted frame are excluded from PDF

## Pending
- Deploy with `cd hosting && npm run build && firebase deploy` (functions + hosting)
