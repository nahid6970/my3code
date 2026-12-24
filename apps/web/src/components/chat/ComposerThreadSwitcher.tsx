import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { ScopedThreadRef } from "@t3tools/contracts";
import { useNavigate } from "@tanstack/react-router";
import { useGT } from "gt-react";
import { AlertCircleIcon, CheckCircle2Icon } from "lucide-react";
import { memo } from "react";

import { useNowMinute } from "../../hooks/useNowMinute";
import { cn } from "../../lib/utils";
import { useDelegatedUnderParent, useProjects, useQuietThreadShells } from "../../state/entities";
import { buildThreadRouteParams } from "../../threadRoutes";
import { useUiStateStore } from "../../uiStateStore";
import { ProjectFavicon } from "../ProjectFavicon";
import { useSnoozeWakeClock } from "../Sidebar.logic";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../ui/tooltip";
import { selectComposerThreadSwitcherItems } from "./ComposerThreadSwitcher.logic";

export const ComposerThreadSwitcher = memo(function ComposerThreadSwitcher(props: {
  readonly activeThreadRef: ScopedThreadRef | null;
}) {
  const gt = useGT();
  const navigate = useNavigate();
  const threads = useQuietThreadShells();
  const delegatedUnderParent = useDelegatedUnderParent();
  const projects = useProjects();
  const hiddenProjectRefs = useUiStateStore((store) => store.hiddenProjectRefs);
  const showHiddenProjects = useUiStateStore((store) => store.showHiddenProjects);
  const localLastVisitedAtByKey = useUiStateStore((store) => store.threadLastVisitedAtById);
  const nowMinute = useNowMinute();
  const snoozeWakeClock = useSnoozeWakeClock(threads);

  const nowMinuteMs = Date.parse(nowMinute);
  const nowIso = new Date(
    Math.max(Number.isNaN(nowMinuteMs) ? 0 : nowMinuteMs, snoozeWakeClock),
  ).toISOString();

  const items = selectComposerThreadSwitcherItems({
    threads,
    activeThreadRef: props.activeThreadRef,
    delegatedUnderParent,
    hiddenProjectRefs,
    showHiddenProjects,
    localLastVisitedAtByKey,
    nowIso,
  });

  if (items.length === 0) return null;

  const projectByKey = new Map(
    projects.map((project) => [`${project.environmentId}:${project.id}`, project]),
  );

  return (
    <div
      data-composer-thread-switcher="true"
      aria-label={gt("Active and completed threads")}
      className="mb-1.5 flex items-center gap-1.5 overflow-x-auto overscroll-x-contain py-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {items.map((item) => {
        const project = projectByKey.get(`${item.thread.environmentId}:${item.thread.projectId}`);
        const isRunning = item.status === "running";
        const statusLabel =
          item.status === "failed"
            ? gt("Failed", { $context: "thread status" })
            : isRunning
              ? gt("Running", { $context: "thread status" })
              : gt("Completed", { $context: "thread status" });
        const title = item.thread.title.trim() || gt("Untitled thread");

        const tooltipLabel = project?.title
          ? `${title} · ${project.title} · ${statusLabel}`
          : `${title} · ${statusLabel}`;

        return (
          <Tooltip key={item.key}>
            <TooltipTrigger
              render={
                <button
                  type="button"
                  data-composer-thread-switcher-status={item.status}
                  aria-label={gt("{title}, {status}", { title, status: statusLabel })}
                  onClick={() => {
                    void navigate({
                      to: "/$environmentId/$threadId",
                      params: buildThreadRouteParams(
                        scopeThreadRef(item.thread.environmentId, item.thread.id),
                      ),
                    });
                  }}
                  className={cn(
                    "group/switcher-chip inline-flex max-w-52 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs/4 font-medium transition-colors",
                    "surface-glass focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                    !isRunning
                      ? "border-success/35 text-success-foreground hover:bg-success/12"
                      : "border-border/70 text-foreground/85 hover:border-border hover:bg-accent/60 hover:text-foreground",
                  )}
                />
              }
            >
              {item.status === "failed" ? (
                <AlertCircleIcon aria-hidden className="size-3 shrink-0 text-destructive" />
              ) : item.status === "completed" ? (
                <CheckCircle2Icon aria-hidden className="size-3 shrink-0 text-success-foreground" />
              ) : (
                <span
                  aria-hidden
                  className="size-1.5 shrink-0 rounded-full bg-info motion-safe:animate-status-pulse"
                />
              )}
              {project ? (
                <ProjectFavicon project={project} className="size-3 shrink-0 opacity-85" />
              ) : null}
              <span className="min-w-0 truncate">{title}</span>
            </TooltipTrigger>
            <TooltipPopup side="top">{tooltipLabel}</TooltipPopup>
          </Tooltip>
        );
      })}
    </div>
  );
});
