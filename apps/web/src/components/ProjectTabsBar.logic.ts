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
