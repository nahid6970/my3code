# Recent Handoff

## Latest Implementation

- **Composer photo tools** — Added a tools menu beside Attach with blank white and black PNG options. Each image goes through the normal attachment intake, so it can be annotated and sent like an uploaded photo.
- **Photo markup** — The shared web composer lets users draw on an image, undo strokes, and save the marked PNG back into the draft attachment.

## Critical Context

The tools menu is in `apps/web/src/components/chat/ComposerToolsButton.tsx`. Blank images use normal composer intake and upload handling. Photo markup uses `ImageMarkupEditor.tsx`, `ComposerAttachmentStrip.tsx`, and `composerDraftStore.ts`. Shared web components also cover desktop.

## Pending Task

Run an integrated composer walkthrough once a dev server can be started against isolated `.t3` state; confirm whether native mobile should support these tools too.
