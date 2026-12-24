# Recent Handoff

## 2026-12-23

- **Pi response recovery** — The Pi provider can optionally auto-continue after truncated or malformed response failures, including `MALFORMED_RESPONSE` and `MALFORMED_FUNCTION_CALL`. The setting is off by default; enabled retries send `continue` up to 3 times with a 500 ms delay and stop when the user interrupts.

## Latest Implementation

- **Pi auto-continue toggles** — Added two off-by-default switches in Pi provider settings: `Auto-continue on truncated responses` (for errors such as `Incomplete JSON segment at the end`, `MALFORMED_RESPONSE`, or `MALFORMED_FUNCTION_CALL`, retrying up to 3 times at 500 ms) and `Auto-continue on temporary overload (503)` (for `503 UNAVAILABLE` / high-demand errors, retrying up to 3 times with `10s`, `20s`, `30s` backoff). Both keep the turn open, surface `Provider retry` progress, send `continue` directly to Pi, and cancel cleanly on user interrupt.
- **Hide sidebar projects** — Project settings can hide a project and its threads from the sidebar. The sidebar settings menu has a `Show Hidden Projects` toggle, and right-clicking a project offers Hide/Unhide. The hidden-project list and toggle persist in device UI state.
- **F2 recent thread switcher** — F2 opens a command-palette view containing only recent threads. Each row's relative timestamp uses the same latest message/open activity as its sort order. Rows use each thread project's favicon or icon; F2 on a focused sidebar row remains the existing rename action. The shortcut is configurable as `threadSwitcher.open`.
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

Pi's `autoContinueOnTruncatedResponse` and `autoContinueOnOverload` settings live in `packages/provider-pi/src/settings.ts` with translation entries in `apps/web/src/components/settings/ProviderSettingsForm.tsx`. Auto-continue runs inside `packages/provider-pi/src/server/adapter.ts` on `agent_settled` using the existing `prompt` (`streamingBehavior: "steer"`) and `Provider retry` turn-item UI instead of inserting a fake user message into T3's chat history.

Hidden project refs and the global show-hidden toggle live in `apps/web/src/uiStateStore.ts`. Sidebar filtering covers project rows, scope options, thread rows, drafts, and search results; project settings and right-click actions update the same persisted refs. The settings icon is in `sidebar/SidebarThreadHeader.tsx`, filtering and context-menu behavior in `Sidebar.tsx`, and the project settings switch in `settings/ProjectSettingsPanel.tsx`.

The F2 thread switcher reuses the command palette's recent-thread ordering and visit behavior; it formats the displayed timestamp from the same latest-use value as the sort order so rows do not look older than threads below them. The default binding is in `packages/shared/src/keybindings.ts`; its command is declared in `packages/contracts/src/keybindings.ts` and handled in `apps/web/src/shortcuts/commandPaletteCommands.ts`. Sidebar project-name matching is handled in `apps/web/src/components/Sidebar.tsx`; every query word must occur somewhere in the normalized name, so word order and identifier separators do not matter. Project paths use the `projects.moveToPath` RPC and `ProjectPathMoveService`; the service moves active and archived threads sequentially so a retry can continue after a partial failure. The tools menu is in `apps/web/src/components/chat/ComposerToolsButton.tsx`; the adjacent project file manager button uses the same `shellEnvironment.openInEditor` command as `OpenInPicker.tsx`. Blank images use normal composer intake and upload handling. Photo markup uses `ImageMarkupEditor.tsx`, `ComposerAttachmentStrip.tsx`, and `composerDraftStore.ts`. Shared web components also cover desktop.

## Pending Task

Verify the F2 recent-thread switcher in a paired web/desktop client, including project icon layout and keyboard selection. Then walk through startup thread restore, including a deleted or unreachable saved thread.
