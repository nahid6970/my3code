import { scopeThreadRef, scopedThreadKey } from "@t3tools/client-runtime/environment";
import { isShownUnderParent } from "@t3tools/client-runtime/state/threads";
import {
  effectiveSnoozed,
  hasUnseenRunFailure,
} from "@t3tools/client-runtime/state/thread-settled";
import { backgroundWorkHoldsCompletion } from "@t3tools/shared/orchestrationV2PendingBackgroundWork";
import type { ScopedThreadRef } from "@t3tools/contracts";
import type { SidebarThreadSummary } from "../../types";
import {
  firstValidTimestampMs,
  hasUnseenCompletion,
  resolveThreadLastVisitedAt,
} from "../Sidebar.logic";

export type ComposerThreadSwitcherStatus = "running" | "completed" | "failed";

export type ComposerThreadSwitcherCandidate = Pick<
  SidebarThreadSummary,
  | "id"
  | "environmentId"
  | "projectId"
  | "title"
  | "archivedAt"
  | "lineage"
  | "runtime"
  | "latestRun"
  | "lastVisitedAt"
  | "updatedAt"
  | "settledOverride"
  | "snoozedUntil"
  | "blockedOnThreadWait"
  | "pendingBackgroundTasks"
  | "hasPendingApprovals"
  | "hasPendingUserInput"
  | "pendingSubagentRequest"
  | "interactionMode"
  | "hasActionableProposedPlan"
  | "pendingGuestMessageCount"
>;

export interface ComposerThreadSwitcherItem<T extends ComposerThreadSwitcherCandidate> {
  readonly thread: T;
  readonly key: string;
  readonly status: ComposerThreadSwitcherStatus;
  readonly sortAtMs: number;
}

const ACTIVE_RUNTIME_STATUSES = new Set([
  "preparing",
  "queued",
  "starting",
  "running",
  "waiting",
]);

export function resolveComposerThreadSwitcherStatus(
  thread: ComposerThreadSwitcherCandidate,
  localLastVisitedAt: string | undefined,
  nowIso: string,
): ComposerThreadSwitcherStatus | null {
  const runtimeStatus = thread.runtime?.status;
  if (
    runtimeStatus !== undefined &&
    ACTIVE_RUNTIME_STATUSES.has(runtimeStatus) &&
    !(runtimeStatus === "running" && thread.blockedOnThreadWait === true)
  ) {
    return "running";
  }

  if (thread.settledOverride === "settled") return null;
  if (effectiveSnoozed(thread, { now: nowIso })) return null;
  if (backgroundWorkHoldsCompletion(thread.pendingBackgroundTasks ?? [])) return null;

  const lastVisitedAt = resolveThreadLastVisitedAt(thread.lastVisitedAt, localLastVisitedAt);
  const withVisited = { ...thread, lastVisitedAt };
  if (hasUnseenRunFailure(withVisited)) return "failed";
  if (hasUnseenCompletion(withVisited)) return "completed";

  return null;
}

export function selectComposerThreadSwitcherItems<T extends ComposerThreadSwitcherCandidate>(input: {
  readonly threads: readonly T[];
  readonly activeThreadRef: ScopedThreadRef | null;
  readonly delegatedUnderParent: ReadonlySet<string>;
  readonly hiddenProjectRefs: readonly string[];
  readonly showHiddenProjects: boolean;
  readonly localLastVisitedAtByKey: Readonly<Record<string, string>>;
  readonly nowIso: string;
}): Array<ComposerThreadSwitcherItem<T>> {
  const hiddenProjectRefSet =
    input.showHiddenProjects || input.hiddenProjectRefs.length === 0
      ? null
      : new Set(input.hiddenProjectRefs);
  const activeKey = input.activeThreadRef ? scopedThreadKey(input.activeThreadRef) : null;

  const items: Array<ComposerThreadSwitcherItem<T>> = [];
  for (const thread of input.threads) {
    if (thread.archivedAt !== null) continue;
    const threadRef = scopeThreadRef(thread.environmentId, thread.id);
    const key = scopedThreadKey(threadRef);
    if (activeKey !== null && key === activeKey) continue;
    if (isShownUnderParent(threadRef, thread.lineage, input.delegatedUnderParent)) continue;
    if (hiddenProjectRefSet?.has(`${thread.environmentId}:${thread.projectId}`) === true) {
      continue;
    }

    const status = resolveComposerThreadSwitcherStatus(
      thread,
      input.localLastVisitedAtByKey[key],
      input.nowIso,
    );
    if (status === null) continue;

    const sortAtMs =
      status === "running"
        ? firstValidTimestampMs(thread.updatedAt, thread.runtime?.updatedAt)
        : firstValidTimestampMs(thread.latestRun?.completedAt, thread.updatedAt);

    items.push({ thread, key, status, sortAtMs });
  }

  items.sort((left, right) => {
    if (left.status !== right.status) {
      return left.status === "running" ? 1 : -1;
    }
    if (left.sortAtMs !== right.sortAtMs) {
      return right.sortAtMs - left.sortAtMs;
    }
    return left.key.localeCompare(right.key);
  });

  return items;
}
