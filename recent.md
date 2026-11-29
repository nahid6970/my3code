# Recent Handoff

## Latest Implementation

- **Photo markup** — The shared composer lets users draw on an uploaded image, undo strokes, and save the marked PNG back into the draft attachment. The attachment keeps its ID and its previous upload is released so the edited file uploads.

## Critical Context

The markup editor lives in `apps/web/src/components/chat/ImageMarkupEditor.tsx` and is rendered by `ComposerAttachmentStrip.tsx`; its draft replacement method is in `composerDraftStore.ts`. These shared web components also cover desktop.

## Pending Task

Run the web and mobile surface review for photo markup and decide whether mobile should gain the same editor.
