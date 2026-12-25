import { useAtomValue } from "@effect/atom-react";
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { restrictToHorizontalAxis } from "@dnd-kit/modifiers";
import { SortableContext, horizontalListSortingStrategy, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  scopedProjectKey,
  scopedThreadKey,
  scopeProjectRef,
  scopeThreadRef,
} from "@t3tools/client-runtime/environment";
import {
  deriveLogicalProjectKeyFromSettings,
  getProjectOrderKey,
  selectProjectGroupingSettings,
} from "@t3tools/client-runtime/state/project-grouping";
import { settlePromise } from "@t3tools/client-runtime/state/runtime";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { T, useGT } from "gt-react";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ChartNoAxesColumnIcon,
  CheckIcon,
  FolderPlusIcon,
  PanelLeftIcon,
  PlusIcon,
  SearchIcon,
  SettingsIcon,
} from "lucide-react";
import { memo, useEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react";

import { openCommandPalette } from "../commandPaletteBus";
import { useComposerDraftStore } from "../composerDraftStore";
import { contextMenuSourceOf } from "../contextMenuSource";
import { isElectron } from "../env";
import { useCopyToClipboard } from "../hooks/useCopyToClipboard";
import { useNewThreadHandler } from "../hooks/useHandleNewThread";
import { useNowMinute } from "../hooks/useNowMinute";
import { useProjectPin } from "../hooks/useProjectGroupUpdate";
import { updateClientSettings, useClientSettings } from "../hooks/useSettings";
import { useSidebarProjectGroups } from "../hooks/useSidebarProjectGroups";
import { useThreadActionMenu } from "../hooks/useThreadActionMenu";
import { useThreadActions } from "../hooks/useThreadActions";
import { useThreadRouteTarget } from "../hooks/useThreadRouteTarget";
import { shortcutLabelForCommand } from "../keybindings";
import { cn, isMacPlatform } from "../lib/utils";
import { readLocalApi } from "../localApi";
import { navigateHistory, useCanNavigateHistory } from "../navigationHistory";
import {
  getSidebarProjectSettingsKey,
  type SidebarProjectSnapshot,
} from "../sidebarProjectGrouping";
import { useDelegatedUnderParent, useProjects, useQuietThreadShells } from "../state/entities";
import { useIssuesSupported, usePullRequestsSupported } from "../state/environments";
import { primaryServerKeybindingsAtom } from "../state/server";
import { buildThreadRouteParams } from "../threadRoutes";
import { useUiStateStore } from "../uiStateStore";
import { ProjectFavicon } from "./ProjectFavicon";
import { selectProjectTabThreads } from "./ProjectTabsBar.logic";
import { RelativeTime } from "./RelativeTime";
import { resolveThreadStatusPill, useSnoozeWakeClock } from "./Sidebar.logic";
import { readIssueListPreferences } from "./issue/issueListPreferences";
import { IssueGlyph } from "./issue/issuePresentation";
import { PullRequestGlyph } from "./pullRequest/pullRequestIcons";
import { readPullRequestListPreferences } from "./pullRequest/pullRequestListPreferences";
import { Button } from "./ui/button";
import { SharedTooltipTrigger } from "./ui/shared-tooltip";
import { toastManager } from "./ui/toast";
import { T3Wordmark } from "./T3Wordmark";

const HOVER_CLOSE_DELAY_MS = 260;
const MAX_POPOVER_THREADS = 12;

function resolveNowIso(nowMinuteMs: number, snoozeWakeClock: number): string {
  return new Date(
    Math.max(Number.isNaN(nowMinuteMs) ? 0 : nowMinuteMs, snoozeWakeClock),
  ).toISOString();
}

export const ProjectTabsBar = memo(function ProjectTabsBar() {
  const gt = useGT();
  const navigate = useNavigate();
  const isMacosDesktop = isElectron && isMacPlatform(navigator.platform);
  const allProjectGroups = useSidebarProjectGroups();
  const projects = useProjects();
  const threads = useQuietThreadShells();
  const delegatedUnderParent = useDelegatedUnderParent();
  const hiddenProjectRefs = useUiStateStore((store) => store.hiddenProjectRefs);
  const setHiddenProjectRefs = useUiStateStore((store) => store.setHiddenProjectRefs);
  const showHiddenProjects = useUiStateStore((store) => store.showHiddenProjects);
  const reorderProjects = useUiStateStore((store) => store.reorderProjects);
  const projectOrder = useUiStateStore((store) => store.projectOrder);
  const threadSortOrder = useClientSettings((s) => s.sidebarThreadSortOrder);
  const projectSortOrder = useClientSettings((s) => s.sidebarProjectSortOrder);
  const projectGroupingSettings = useClientSettings(selectProjectGroupingSettings);
  const handleNewThread = useNewThreadHandler();
  const routeTarget = useThreadRouteTarget();
  const draftSession = useComposerDraftStore((store) =>
    routeTarget?.kind === "draft" ? store.getDraftSession(routeTarget.draftId) : null,
  );
  const { canPinProjectGroup, setProjectGroupPinned } = useProjectPin();
  const { copyToClipboard: copyPathToClipboard } = useCopyToClipboard<{ path: string }>({
    onError: () => {
      toastManager.add({ type: "error", title: gt("Failed to copy path") });
    },
  });
  const nowMinute = useNowMinute();
  const snoozeWakeClock = useSnoozeWakeClock(threads);
  const nowMinuteMs = Date.parse(nowMinute);
  const nowIso = resolveNowIso(nowMinuteMs, snoozeWakeClock);

  const hiddenProjectRefSet = new Set(hiddenProjectRefs);
  const visibleProjectGroups = (
    showHiddenProjects
      ? allProjectGroups
      : allProjectGroups.filter(
          (group) =>
            !group.memberProjectRefs.some((ref) =>
              hiddenProjectRefSet.has(`${ref.environmentId}:${ref.projectId}`),
            ),
        )
  ).filter((group) => !group.archived);

  const activeThreadRef = routeTarget?.kind === "server" ? routeTarget.threadRef : null;
  const activeThread = activeThreadRef
    ? threads.find(
        (t) =>
          t.environmentId === activeThreadRef.environmentId && t.id === activeThreadRef.threadId,
      )
    : null;
  const activeProjectRef = activeThread
    ? scopeProjectRef(activeThread.environmentId, activeThread.projectId)
    : draftSession
      ? scopeProjectRef(draftSession.environmentId, draftSession.projectId)
      : null;
  const activeProject = activeProjectRef
    ? projects.find(
        (p) =>
          p.environmentId === activeProjectRef.environmentId && p.id === activeProjectRef.projectId,
      )
    : null;
  const activeLogicalProjectKey = activeProject
    ? deriveLogicalProjectKeyFromSettings(activeProject, projectGroupingSettings)
    : activeProjectRef
      ? scopedProjectKey(activeProjectRef)
      : null;

  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [pinnedKey, setPinnedKey] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const barRef = useRef<HTMLElement | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
  );

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- closes pinned popover on outside click or Escape and clears hover close timer on unmount
  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (pinnedKey === null) return;
      const target = event.target;
      if (
        barRef.current &&
        target instanceof Node &&
        (barRef.current.contains(target) ||
          (target instanceof Element && target.closest("[data-project-tab-popover]") !== null))
      ) {
        return;
      }
      setPinnedKey(null);
      setHoveredKey(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && (pinnedKey !== null || hoveredKey !== null)) {
        setPinnedKey(null);
        setHoveredKey(null);
      }
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown);
      if (closeTimerRef.current !== null) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, [pinnedKey, hoveredKey]);

  const openProjectKey = isDragging ? null : (pinnedKey ?? hoveredKey);

  const handleScheduleClose = (projectKey: string) => {
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      setHoveredKey((current) => (current === projectKey ? null : current));
    }, HOVER_CLOSE_DELAY_MS);
  };

  const handleSwitchToSidebar = () => {
    setPinnedKey(null);
    setHoveredKey(null);
    void updateClientSettings({ projectTabsEnabled: false });
  };

  const openProjectSettings = (projectGroup: SidebarProjectSnapshot) => {
    setPinnedKey(null);
    setHoveredKey(null);
    const projectKey = getSidebarProjectSettingsKey(
      projectGroup,
      projectGroupingSettings,
      projects,
    );
    void navigate({
      to: "/projects/$projectKey",
      params: { projectKey },
    });
  };

  const isProjectGroupHidden = (group: SidebarProjectSnapshot) =>
    group.memberProjectRefs.some((ref) =>
      hiddenProjectRefSet.has(`${ref.environmentId}:${ref.projectId}`),
    );

  const setProjectGroupHidden = (group: SidebarProjectSnapshot, hidden: boolean) => {
    const groupRefs = new Set(
      group.memberProjectRefs.map((ref) => `${ref.environmentId}:${ref.projectId}`),
    );
    setHiddenProjectRefs(
      hidden
        ? [...hiddenProjectRefs, ...groupRefs]
        : hiddenProjectRefs.filter((ref) => !groupRefs.has(ref)),
    );
  };

  const handleProjectTabContextMenu = (
    group: SidebarProjectSnapshot,
    event: MouseEvent<HTMLElement>,
  ) => {
    event.preventDefault();
    event.stopPropagation();
    const api = readLocalApi();
    if (!api) return;
    const position = { x: event.clientX, y: event.clientY };
    const source = contextMenuSourceOf(event.nativeEvent);
    const summary = selectProjectTabThreads({
      projectGroup: group,
      threads,
      delegatedUnderParent,
      threadSortOrder,
      nowIso,
    });
    void (async () => {
      const clicked = await settlePromise(() =>
        api.contextMenu.show(
          [
            ...(summary.defaultProject ? [{ id: "new-thread", label: gt("New thread") }] : []),
            { id: "copy-path", label: gt("Copy path") },
            {
              id: isProjectGroupHidden(group) ? "unhide-project" : "hide-project",
              label: isProjectGroupHidden(group) ? gt("Unhide project") : gt("Hide project"),
            },
            ...(canPinProjectGroup(group)
              ? [
                  group.pinned
                    ? { id: "unpin", label: gt("Unpin project"), icon: "pin-off" }
                    : { id: "pin", label: gt("Pin project"), icon: "pin" },
                ]
              : []),
            { id: "project-settings", label: gt("Project settings"), icon: "settings" },
          ],
          position,
          source,
        ),
      );
      if (clicked._tag === "Failure") return;
      switch (clicked.value) {
        case "new-thread": {
          if (!summary.defaultProject) return;
          setPinnedKey(null);
          setHoveredKey(null);
          void handleNewThread(
            scopeProjectRef(summary.defaultProject.environmentId, summary.defaultProject.id),
          );
          return;
        }
        case "copy-path":
          copyPathToClipboard(group.workspaceRoot, { path: group.workspaceRoot });
          return;
        case "hide-project":
          setProjectGroupHidden(group, true);
          return;
        case "unhide-project":
          setProjectGroupHidden(group, false);
          return;
        case "pin":
        case "unpin":
          setProjectGroupPinned(group, clicked.value === "pin");
          return;
        case "project-settings":
          openProjectSettings(group);
          return;
      }
    })();
  };

  const handleDragStart = () => {
    setIsDragging(true);
    setHoveredKey(null);
    setPinnedKey(null);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setIsDragging(false);
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const draggedGroup = visibleProjectGroups.find((g) => g.projectKey === String(active.id));
    const targetGroup = visibleProjectGroups.find((g) => g.projectKey === String(over.id));
    if (!draggedGroup || !targetGroup) return;

    const currentOrder =
      projectOrder.length > 0
        ? projectOrder
        : visibleProjectGroups.flatMap((g) => g.memberProjects.map(getProjectOrderKey));
    const draggedIds = draggedGroup.memberProjects.map(getProjectOrderKey);
    const targetIds = targetGroup.memberProjects.map(getProjectOrderKey);
    reorderProjects(currentOrder, draggedIds, targetIds);
    if (projectSortOrder !== "manual") {
      void updateClientSettings({ sidebarProjectSortOrder: "manual" });
    }
  };

  const sortableProjectKeys = visibleProjectGroups.map((group) => group.projectKey);

  return (
    <header
      ref={barRef}
      data-project-tabs-bar="true"
      className={cn(
        "relative z-40 flex h-12 shrink-0 items-center gap-2 border-b border-border/70 bg-sidebar/90 px-3 backdrop-blur-md surface-grain",
        isElectron && "drag-region",
        isMacosDesktop && "pl-(--workspace-controls-left)",
        isElectron && "wco:pr-(--workspace-native-controls-inset)",
      )}
    >
      <div className="flex shrink-0 items-center gap-1">
        <SharedTooltipTrigger
          render={
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              aria-label={gt("Switch to sidebar")}
              onClick={handleSwitchToSidebar}
            >
              <PanelLeftIcon className="size-3.5" />
            </Button>
          }
          label={gt("Switch to sidebar")}
          side="bottom"
        />
        <button
          type="button"
          onClick={() => void navigate({ to: "/" })}
          aria-label={gt("T3 Code home")}
          className="flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-md px-1.5 text-sm font-medium tracking-tight text-foreground hover:bg-sidebar-row-hover focus-visible:outline-2 focus-visible:outline-ring"
        >
          <T3Wordmark aria-label="T3" className="h-[1cap] w-auto shrink-0" />
        </button>
        {isElectron ? (
          <div className="hidden items-center sm:flex">
            <TopbarHistoryButton direction="back" />
            <TopbarHistoryButton direction="forward" />
          </div>
        ) : null}
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        modifiers={[restrictToHorizontalAxis]}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={() => setIsDragging(false)}
      >
        <SortableContext items={sortableProjectKeys} strategy={horizontalListSortingStrategy}>
          <nav
            aria-label={gt("Projects")}
            className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto py-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {visibleProjectGroups.map((projectGroup) => {
              const isActiveProject = activeLogicalProjectKey === projectGroup.projectKey;
              const isPinned = pinnedKey === projectGroup.projectKey;
              const isOpen = openProjectKey === projectGroup.projectKey;
              const summary = selectProjectTabThreads({
                projectGroup,
                threads,
                delegatedUnderParent,
                threadSortOrder,
                nowIso,
              });

              return (
                <ProjectTabItem
                  key={projectGroup.projectKey}
                  projectGroup={projectGroup}
                  summary={summary}
                  isActiveProject={isActiveProject}
                  isPinned={isPinned}
                  isOpen={isOpen}
                  activeThreadKey={activeThreadRef ? scopedThreadKey(activeThreadRef) : null}
                  onMouseEnter={() => {
                    if (isDragging) return;
                    clearCloseTimer();
                    setHoveredKey(projectGroup.projectKey);
                  }}
                  onMouseLeave={() => handleScheduleClose(projectGroup.projectKey)}
                  onClick={() => {
                    clearCloseTimer();
                    const target = summary.defaultProject;
                    if (target) {
                      setPinnedKey(null);
                      setHoveredKey(null);
                      void handleNewThread(scopeProjectRef(target.environmentId, target.id));
                      return;
                    }
                    setPinnedKey((current) =>
                      current === projectGroup.projectKey ? null : projectGroup.projectKey,
                    );
                    setHoveredKey(projectGroup.projectKey);
                  }}
                  onContextMenu={(event) => handleProjectTabContextMenu(projectGroup, event)}
                  onSelectThread={(thread) => {
                    setPinnedKey(null);
                    setHoveredKey(null);
                    void navigate({
                      to: "/$environmentId/$threadId",
                      params: buildThreadRouteParams(scopeThreadRef(thread.environmentId, thread.id)),
                    });
                  }}
                  onNewThread={() => {
                    const target = summary.defaultProject;
                    if (!target) return;
                    setPinnedKey(null);
                    setHoveredKey(null);
                    void handleNewThread(scopeProjectRef(target.environmentId, target.id));
                  }}
                  onOpenProjectSettings={() => openProjectSettings(projectGroup)}
                />
              );
            })}

            <SharedTooltipTrigger
              render={
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost-muted"
                  aria-label={gt("Add project")}
                  onClick={() => openCommandPalette({ open: "add-project" })}
                  className="shrink-0"
                >
                  <FolderPlusIcon className="size-3.5" />
                </Button>
              }
              label={gt("Add project")}
              side="bottom"
            />
          </nav>
        </SortableContext>
      </DndContext>
    </header>
  );
});

/** Vertical utility buttons positioned to the right of the left conversation minimap dots. */
export const ProjectTabsUtilityRail = memo(function ProjectTabsUtilityRail() {
  const gt = useGT();
  const navigate = useNavigate();
  const pathname = useLocation({ select: (loc) => loc.pathname });
  const pullRequestsSupported = usePullRequestsSupported();
  const issuesSupported = useIssuesSupported();

  return (
    <aside
      data-project-tabs-utility-rail="true"
      aria-label={gt("Workspace tools")}
      className="pointer-events-auto absolute top-1/2 left-16 z-40 hidden -translate-y-1/2 flex-col items-center gap-1 rounded-xl border border-border/60 bg-sidebar/75 p-1 backdrop-blur-md md:flex"
    >
      <SharedTooltipTrigger
        render={
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            aria-label={gt("Search threads and commands")}
            onClick={() => openCommandPalette()}
          >
            <SearchIcon className="size-3.5" />
          </Button>
        }
        label={gt("Command palette")}
        side="right"
      />
      {pullRequestsSupported ? (
        <SharedTooltipTrigger
          render={
            <Button
              type="button"
              size="icon-sm"
              variant={pathname === "/pull-requests" ? "secondary" : "ghost"}
              aria-label={gt("Pull requests")}
              onClick={() =>
                void navigate({
                  to: "/pull-requests",
                  search: readPullRequestListPreferences(),
                })
              }
            >
              <PullRequestGlyph.pullRequest className="size-3.5" />
            </Button>
          }
          label={gt("Pull requests")}
          side="right"
        />
      ) : null}
      {issuesSupported ? (
        <SharedTooltipTrigger
          render={
            <Button
              type="button"
              size="icon-sm"
              variant={pathname === "/issues" ? "secondary" : "ghost"}
              aria-label={gt("Issues", { $context: "sidebar link to the list of issues" })}
              onClick={() =>
                void navigate({
                  to: "/issues",
                  search: readIssueListPreferences(),
                })
              }
            >
              <IssueGlyph.issue className="size-3.5" />
            </Button>
          }
          label={gt("Issues", { $context: "sidebar link to the list of issues" })}
          side="right"
        />
      ) : null}
      <SharedTooltipTrigger
        render={
          <Button
            type="button"
            size="icon-sm"
            variant={pathname === "/usage" ? "secondary" : "ghost"}
            aria-label={gt("Usage")}
            onClick={() => void navigate({ to: "/usage" })}
          >
            <ChartNoAxesColumnIcon className="size-3.5" />
          </Button>
        }
        label={gt("Usage")}
        side="right"
      />
      <SharedTooltipTrigger
        render={
          <Button
            type="button"
            size="icon-sm"
            variant={pathname.startsWith("/settings") ? "secondary" : "ghost"}
            aria-label={gt("Settings")}
            onClick={() => void navigate({ to: "/settings" })}
          >
            <SettingsIcon className="size-3.5" />
          </Button>
        }
        label={gt("Settings")}
        side="right"
      />
    </aside>
  );
});

function TopbarHistoryButton({ direction }: { direction: "back" | "forward" }) {
  const keybindings = useAtomValue(primaryServerKeybindingsAtom);
  const enabled = useCanNavigateHistory(direction);
  const gt = useGT();
  const label = direction === "back" ? gt("Go back") : gt("Go forward");
  const shortcutLabel = shortcutLabelForCommand(
    keybindings,
    direction === "back" ? "navigation.back" : "navigation.forward",
  );
  const Icon = direction === "back" ? ArrowLeftIcon : ArrowRightIcon;

  return (
    <SharedTooltipTrigger
      render={
        <Button
          aria-label={label}
          disabled={!enabled}
          onClick={() => navigateHistory(direction)}
          size="icon-sm"
          variant="ghost"
        >
          <Icon className="size-3.5" />
        </Button>
      }
      label={shortcutLabel ? `${label} (${shortcutLabel})` : label}
      side="bottom"
    />
  );
}

const ProjectTabItem = memo(function ProjectTabItem({
  projectGroup,
  summary,
  isActiveProject,
  isPinned,
  isOpen,
  activeThreadKey,
  onMouseEnter,
  onMouseLeave,
  onClick,
  onContextMenu,
  onSelectThread,
  onNewThread,
  onOpenProjectSettings,
}: {
  projectGroup: SidebarProjectSnapshot;
  summary: ReturnType<typeof selectProjectTabThreads>;
  isActiveProject: boolean;
  isPinned: boolean;
  isOpen: boolean;
  activeThreadKey: string | null;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onClick: () => void;
  onContextMenu: (event: MouseEvent<HTMLElement>) => void;
  onSelectThread: (thread: EnvironmentThreadShell) => void;
  onNewThread: () => void;
  onOpenProjectSettings: () => void;
}) {
  const gt = useGT();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const [popoverCoords, setPopoverCoords] = useState<{ left: number; top: number } | null>(null);
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging: isTabDragging,
  } = useSortable({ id: projectGroup.projectKey });

  const sortableStyle: CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
  };

  // Compute viewport coordinates directly below the tab so there is no hover gap.
  const updatePopoverPosition = () => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const maxLeft = Math.max(8, window.innerWidth - 312);
    setPopoverCoords({
      left: Math.min(Math.max(8, rect.left), maxLeft),
      top: rect.bottom,
    });
  };

  const handleMouseEnter = () => {
    updatePopoverPosition();
    onMouseEnter();
  };

  const handleClick = () => {
    updatePopoverPosition();
    onClick();
  };

  const visibleThreads = summary.activeThreads.slice(0, MAX_POPOVER_THREADS);
  const hasMoreThreads = summary.activeThreads.length > MAX_POPOVER_THREADS;

  return (
    <div
      ref={setNodeRef}
      style={sortableStyle}
      className={cn("relative shrink-0", isTabDragging && "z-10 opacity-75")}
      data-project-tab={projectGroup.projectKey}
      data-pinned={isPinned ? "true" : "false"}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <button
        ref={triggerRef}
        type="button"
        {...attributes}
        {...listeners}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        onClick={handleClick}
        onContextMenu={onContextMenu}
        className={cn(
          "relative flex h-8 max-w-48 cursor-pointer items-center gap-2 rounded-lg border px-2.5 text-xs font-medium transition-colors select-none",
          "focus-visible:outline-2 focus-visible:outline-ring",
          isActiveProject || isOpen
            ? "border-border/80 bg-sidebar-row-selected text-sidebar-foreground shadow-xs"
            : "border-transparent text-sidebar-muted-foreground hover:border-border/50 hover:bg-sidebar-row-hover hover:text-sidebar-foreground",
        )}
      >
        <ProjectFavicon project={projectGroup} className="size-4 shrink-0 rounded-sm" />
        <span className="min-w-0 truncate">{projectGroup.displayName}</span>
        {summary.totalActiveCount > 0 ? (
          <span className="shrink-0 text-2xs tabular-nums text-sidebar-muted-foreground">
            {summary.totalActiveCount}
          </span>
        ) : null}
        {summary.attentionCount > 0 ? (
          <span
            aria-label={gt("{count} needs attention", { count: summary.attentionCount })}
            className="size-1.5 shrink-0 rounded-full bg-warning"
          />
        ) : summary.workingCount > 0 ? (
          <span
            aria-label={gt("{count} running", { count: summary.workingCount })}
            className="size-1.5 shrink-0 rounded-full bg-info motion-safe:animate-status-pulse"
          />
        ) : null}
        {isActiveProject ? (
          <span
            aria-hidden
            className="pointer-events-none absolute right-2 bottom-0 left-2 h-0.5 rounded-full bg-primary"
          />
        ) : null}
      </button>

      {isOpen && popoverCoords ? (
        <div
          data-project-tab-popover={projectGroup.projectKey}
          style={{ left: popoverCoords.left, top: popoverCoords.top }}
          onMouseEnter={onMouseEnter}
          onMouseLeave={onMouseLeave}
          className="fixed z-50 pt-1.5"
        >
          <div
            role="menu"
            className="w-76 rounded-xl border border-border/80 bg-popover/95 p-1.5 text-popover-foreground shadow-xl backdrop-blur-md"
          >
            <div className="flex items-center justify-between gap-2 px-2 py-1.5">
            <div className="flex min-w-0 items-center gap-2">
              <ProjectFavicon project={projectGroup} className="size-4 shrink-0 rounded-sm" />
              <span className="truncate text-xs font-semibold">{projectGroup.displayName}</span>
              <span className="shrink-0 text-2xs text-muted-foreground tabular-nums">
                {summary.totalActiveCount}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-0.5">
              {summary.defaultProject ? (
                <SharedTooltipTrigger
                  render={
                    <Button
                      type="button"
                      size="icon-micro"
                      variant="ghost"
                      aria-label={gt("New thread in {project}", {
                        project: projectGroup.displayName,
                      })}
                      onPointerDown={(event) => event.stopPropagation()}
                      onClick={(event) => {
                        event.stopPropagation();
                        onNewThread();
                      }}
                    >
                      <PlusIcon className="size-3.5" />
                    </Button>
                  }
                  label={gt("New thread")}
                  side="bottom"
                />
              ) : null}
              <SharedTooltipTrigger
                render={
                  <Button
                    type="button"
                    size="icon-micro"
                    variant="ghost"
                    aria-label={gt("Project settings for {project}", {
                      project: projectGroup.displayName,
                    })}
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={(event) => {
                      event.stopPropagation();
                      onOpenProjectSettings();
                    }}
                  >
                    <SettingsIcon className="size-3" />
                  </Button>
                }
                label={gt("Project settings")}
                side="bottom"
              />
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto py-0.5">
            {visibleThreads.length === 0 ? (
              <div className="px-2.5 py-4 text-center text-xs text-muted-foreground">
                <T>No active threads</T>
              </div>
            ) : (
              visibleThreads.map((thread) => {
                const key = scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id));
                return (
                  <ProjectTabThreadRow
                    key={key}
                    thread={thread}
                    projectCwd={projectGroup.workspaceRoot}
                    isActive={key === activeThreadKey}
                    onSelect={() => onSelectThread(thread)}
                  />
                );
              })
            )}
          </div>

          {hasMoreThreads ? (
            <div className="border-t border-border/60 px-2 pt-1.5 pb-1 text-center text-2xs text-muted-foreground">
              {gt("Showing {shown} of {total} active threads", {
                shown: MAX_POPOVER_THREADS,
                total: summary.totalActiveCount,
              })}
            </div>
          ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
});

const ProjectTabThreadRow = memo(function ProjectTabThreadRow({
  thread,
  projectCwd,
  isActive,
  onSelect,
}: {
  thread: EnvironmentThreadShell;
  projectCwd: string;
  isActive: boolean;
  onSelect: () => void;
}) {
  const gt = useGT();
  const threadRef = scopeThreadRef(thread.environmentId, thread.id);
  const { openMenu } = useThreadActionMenu({
    threadRef,
    projectCwd,
    canShareWithGuest: false,
  });
  const { settleThread } = useThreadActions();
  const statusPill = resolveThreadStatusPill({ thread });
  const title = thread.title.trim() || gt("Untitled thread");

  return (
    <div
      role="menuitem"
      onPointerDown={(event) => event.stopPropagation()}
      onContextMenu={(event) => {
        event.preventDefault();
        event.stopPropagation();
        openMenu({ x: event.clientX, y: event.clientY }, contextMenuSourceOf(event.nativeEvent));
      }}
      className={cn(
        "group/tab-thread flex w-full items-center gap-1 rounded-lg px-2 py-1 text-xs transition-colors",
        isActive
          ? "bg-accent text-accent-foreground font-medium"
          : "text-foreground/85 hover:bg-accent/60 hover:text-foreground",
      )}
    >
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          onSelect();
        }}
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 py-0.5 text-left"
      >
        <span
          aria-hidden
          className={cn(
            "size-1.5 shrink-0 rounded-full",
            statusPill
              ? cn(statusPill.dotClass, statusPill.pulse && "motion-safe:animate-status-pulse")
              : "bg-muted-foreground/45",
          )}
        />
        <span className="min-w-0 flex-1 truncate">{title}</span>
      </button>
      <div className="relative flex shrink-0 items-center">
        <span className="text-2xs text-muted-foreground tabular-nums transition-opacity group-hover/tab-thread:opacity-0">
          <RelativeTime timestamp={thread.updatedAt} />
        </span>
        <SharedTooltipTrigger
          render={
            <button
              type="button"
              aria-label={gt("Settle thread")}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                void settleThread(threadRef);
              }}
              className="pointer-events-none absolute right-0 inline-flex size-5 cursor-pointer items-center justify-center rounded text-muted-foreground opacity-0 transition-opacity hover:bg-accent hover:text-foreground focus-visible:pointer-events-auto focus-visible:opacity-100 group-hover/tab-thread:pointer-events-auto group-hover/tab-thread:opacity-100"
            >
              <CheckIcon className="size-3.5" />
            </button>
          }
          label={gt("Settle thread")}
          side="top"
        />
      </div>
    </div>
  );
});
