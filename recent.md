# Recent Handoff

## Latest Implementation

- **Project file manager shortcut** — Added a composer button beside Composer tools that opens the current project directory in the host file manager when the environment supports that action.
- **Provider quota indicators** — The chat composer shows Codex usage and, when a Kiro provider is configured, Kiro usage after reasoning controls regardless of the selected model. Kiro usage comes from `kiro-cli chat --no-interactive --v2 /usage` on the provider host and refreshes at the device's configured interval.
- **Startup thread restore** — Added a device setting to reopen the last active server thread when the app starts at Home. The saved thread is restored before the default new-thread draft is created.
- **Composer photo tools** — Added a hammer menu beside Attach with an Insert blank image submenu. White and black landscape PNGs use the normal attachment intake, so each image can be annotated and sent like an uploaded photo.
- **Photo markup** — The shared web composer lets users draw on an image, undo strokes, and save the marked PNG back into the draft attachment.
- **Markup controls** — Added a color palette, three pen widths, and pen, line, rectangle, ellipse, and triangle tools. The editor uses its own close button so it does not overlap Save.

## Critical Context

The tools menu is in `apps/web/src/components/chat/ComposerToolsButton.tsx`; the adjacent project file manager action is in `ComposerProjectExplorerButton.tsx` and uses the server's file-manager capability. Blank images use normal composer intake and upload handling. Photo markup uses `ImageMarkupEditor.tsx`, `ComposerAttachmentStrip.tsx`, and `composerDraftStore.ts`. Shared web components also cover desktop.

## Pending Task

Walk through startup thread restore in a desktop/web client, including a deleted or unreachable saved thread.
