# Recent Handoff

## Latest Implementation

- **Sidebar project name search** — Project groups also match each query word anywhere in the normalized displayed name, in any order and including inside underscore-separated names such as `myhome_convex` (`convex home`).
- **Project path settings** — Added editable Project path fields below the project icon on web/desktop and in native mobile settings. A path move creates a missing folder, reuses an existing project at that path, moves every active and archived thread, and removes the old project entry after a merge.
- **Project mutation errors** — Project path and other project edits now show actionable conflict and nested operation error details instead of masking them as “Failed to mutate project.”
- **Project file manager shortcut** — Added a folder icon beside Composer tools that opens the current project in the host file manager through T3's existing open-in-file-manager action.
- **Provider quota indicators** — The chat composer shows Codex usage and, when a Kiro provider is configured, Kiro usage after reasoning controls regardless of the selected model. Kiro usage comes from `kiro-cli chat --no-interactive --v2 /usage` on the provider host and refreshes at the device's configured interval.
- **Startup thread restore** — Added a device setting to reopen the last active server thread when the app starts at Home. The saved thread is restored before the default new-thread draft is created.
- **Composer photo tools** — Added a hammer menu beside Attach with an Insert blank image submenu. White and black landscape PNGs use the normal attachment intake, so each image can be annotated and sent like an uploaded photo.
- **Photo markup** — The shared web composer lets users draw on an image, undo strokes, and save the marked PNG back into the draft attachment.
- **Markup controls** — Added a color palette, three pen widths, and pen, line, rectangle, ellipse, and triangle tools. The editor uses its own close button so it does not overlap Save.

## Critical Context

Sidebar project-name matching is handled in `apps/web/src/components/Sidebar.tsx`; every query word must occur somewhere in the normalized name, so word order and identifier separators do not matter. Project paths use the `projects.moveToPath` RPC and `ProjectPathMoveService`; the service moves active and archived threads sequentially so a retry can continue after a partial failure. The tools menu is in `apps/web/src/components/chat/ComposerToolsButton.tsx`; the adjacent project file manager button uses the same `shellEnvironment.openInEditor` command as `OpenInPicker.tsx`. Blank images use normal composer intake and upload handling. Photo markup uses `ImageMarkupEditor.tsx`, `ComposerAttachmentStrip.tsx`, and `composerDraftStore.ts`. Shared web components also cover desktop.

## Pending Task

Walk through sidebar search for a project whose name contains a query inside an identifier, then verify startup thread restore in a desktop/web client, including a deleted or unreachable saved thread.
