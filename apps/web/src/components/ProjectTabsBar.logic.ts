import type { EnvironmentProject, EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";
import { selectGroupDefaultProject } from "@t3tools/client-runtime/state/project-grouping";
import { sortThreads } from "@t3tools/client-runtime/state/thread-sort";
import { isShownUnderParent } from "@t3tools/client-runtime/state/threads";
import type { SidebarThreadSortOrder } from "@t3tools/contracts";
import { effectiveSnoozed } from "@t3tools/client-runtime/state/thread-settled";
import type { SidebarProjectSnapshot } from "../sidebarProjectGrouping";

export interface ProjectTabThreadsSummary {
  readonly activeThreads: readonly EnvironmentThreadShell[];
  readonly totalActiveCount: number;
  readonly workingCount: number;
  readonly attentionCount: number;
  readonly defaultProject: EnvironmentProject | null;
}

/** Pinned projects always come first; optionally freezes order by ignoring sort changes while active. */
export function orderProjectTabGroups<TGroup extends { readonly projectKey: string; readonly pinned: boolean }>(
  groups: readonly TGroup[],
): TGroup[] {
  return [...groups.filter((g) => g.pinned), ...groups.filter((g) => !g.pinned)];
}

/**
 * Computes how many leading items fit inside `availableWidth` without clipping any tab,
 * reserving `overflowTriggerWidth` whenever at least one item overflows.
 */
export function computeVisibleProjectTabCount(input: {
  readonly itemWidths: readonly number[];
  readonly availableWidth: number;
  readonly gap: number;
  readonly addButtonWidth: number;
  readonly overflowTriggerWidth: number;
}): number {
  const { itemWidths, availableWidth, gap, addButtonWidth, overflowTriggerWidth } = input;
  if (itemWidths.length === 0) return 0;

  let usedWithAll = addButtonWidth;
  for (let i = 0; i < itemWidths.length; i += 1) {
    usedWithAll += (itemWidths[i] ?? 0) + gap;
  }
  if (usedWithAll <= availableWidth) {
    return itemWidths.length;
  }

  // Reserve room for both the overflow button and the add button so neither is clipped.
  const budget = Math.max(0, availableWidth - overflowTriggerWidth - addButtonWidth - gap);
  let used = 0;
  let visible = 0;
  for (let i = 0; i < itemWidths.length; i += 1) {
    const width = itemWidths[i] ?? 0;
    const nextUsed = i === 0 ? width : used + gap + width;
    if (nextUsed > budget) {
      break;
    }
    used = nextUsed;
    visible += 1;
  }
  return visible;
}

export function selectProjectTabThreads(input: {
  readonly projectGroup: SidebarProjectSnapshot;
  readonly threads: readonly EnvironmentThreadShell[];
  readonly delegatedUnderParent: ReadonlySet<string>;
  readonly threadSortOrder: SidebarThreadSortOrder;
  readonly nowIso: string;
}): ProjectTabThreadsSummary {
  const memberKeys = new Set(
    input.projectGroup.memberProjectRefs.map(
      (ref) => `${ref.environmentId}:${ref.projectId}`,
    ),
  );
  const projectThreads = input.threads.filter((thread) => {
    if (!memberKeys.has(`${thread.environmentId}:${thread.projectId}`)) return false;
    if (thread.archivedAt !== null) return false;
    if (
      isShownUnderParent(
        { environmentId: thread.environmentId, threadId: thread.id },
        thread.lineage,
        input.delegatedUnderParent,
      )
    ) {
      return false;
    }
    if (thread.settledOverride === "settled") return false;
    if (effectiveSnoozed(thread, { now: input.nowIso })) return false;
    return true;
  });

  const sorted = sortThreads(projectThreads, input.threadSortOrder);

  let workingCount = 0;
  let attentionCount = 0;
  for (const thread of sorted) {
    if (
      thread.hasPendingApprovals ||
      thread.hasPendingUserInput ||
      thread.pendingSubagentRequest === "approval" ||
      thread.pendingSubagentRequest === "user_input"
    ) {
      attentionCount += 1;
    }
    if (
      thread.runtime?.status === "running" ||
      thread.runtime?.status === "waiting" ||
      thread.runtime?.status === "preparing" ||
      thread.runtime?.status === "starting" ||
      thread.runtime?.status === "queued"
    ) {
      workingCount += 1;
    }
  }

  return {
    activeThreads: sorted,
    totalActiveCount: sorted.length,
    workingCount,
    attentionCount,
    defaultProject: selectGroupDefaultProject(input.projectGroup.memberProjects) ?? null,
  };
}
