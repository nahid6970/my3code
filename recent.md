# Recent Handoff

## Latest Implementation

- **Provider quota indicators** — The chat composer shows Codex usage after reasoning controls and Kiro usage when Kiro is selected. Kiro usage comes from `kiro-cli chat --no-interactive --v2 /usage` on the provider host and refreshes at the device's configured interval.
- **Composer photo tools** — Added a hammer menu beside Attach with an Insert blank image submenu. White and black landscape PNGs use the normal attachment intake, so each image can be annotated and sent like an uploaded photo.
- **Photo markup** — The shared web composer lets users draw on an image, undo strokes, and save the marked PNG back into the draft attachment.
- **Markup controls** — Added a color palette, three pen widths, and pen, line, rectangle, ellipse, and triangle tools. The editor uses its own close button so it does not overlap Save.

## Critical Context

The tools menu is in `apps/web/src/components/chat/ComposerToolsButton.tsx`. Blank images use normal composer intake and upload handling. Photo markup uses `ImageMarkupEditor.tsx`, `ComposerAttachmentStrip.tsx`, and `composerDraftStore.ts`. Shared web components also cover desktop.

## Pending Task

Run an integrated composer walkthrough once a dev server can be started against isolated `.t3` state; confirm whether native mobile should support these tools too.
