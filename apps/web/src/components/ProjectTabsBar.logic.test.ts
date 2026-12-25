import { describe, expect, it } from "vite-plus/test";
import { EnvironmentId, ProjectId, ProviderInstanceId, ThreadId } from "@t3tools/contracts";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";
import type { SidebarProjectSnapshot } from "../sidebarProjectGrouping";
import {
  computeVisibleProjectTabCount,
  orderProjectTabGroups,
  selectProjectTabThreads,
} from "./ProjectTabsBar.logic";

function makeProjectSnapshot(projectId: string, title: string): SidebarProjectSnapshot {
  const envId = EnvironmentId.make("env-1");
  const id = ProjectId.make(projectId);
  const member = {
    id,
    environmentId: envId,
    title,
    workspaceRoot: `/tmp/${projectId}`,
    repositoryIdentity: null,
    defaultModelSelection: null,
    scripts: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    physicalProjectKey: `env-1:/tmp/${projectId}`,
    environmentLabel: null,
  };
  return {
    ...member,
    projectKey: `project:${projectId}`,
    displayName: title,
    groupedProjectCount: 1,
    environmentPresence: "local-only",
    allRemoteMembersAreDesktopLocal: false,
    allRemoteMembersAreWsl: false,
    memberProjects: [member],
    memberProjectRefs: [{ environmentId: envId, projectId: id }],
    remoteEnvironmentLabels: [],
    pinned: false,
    archived: false,
  };
}

function makeShell(overrides: {
  id: string;
  projectId: string;
  title?: string;
  archivedAt?: string | null;
  settledOverride?: "settled" | null;
  snoozedUntil?: string | null;
  updatedAt?: string;
  hasPendingApprovals?: boolean;
  runtimeStatus?: "idle" | "running";
}): EnvironmentThreadShell {
  const id = ThreadId.make(overrides.id);
  const ts = overrides.updatedAt ?? "2026-01-01T00:00:00.000Z";
  return {
    environmentId: EnvironmentId.make("env-1"),
    id,
    projectId: ProjectId.make(overrides.projectId),
    title: overrides.title ?? overrides.id,
    providerInstanceId: ProviderInstanceId.make("codex"),
    modelSelection: { instanceId: ProviderInstanceId.make("codex"), model: "gpt-5.4" },
    runtimeMode: "full-access",
    interactionMode: "default",
    branch: null,
    worktreePath: null,
    pullRequests: [],
    linkedPullRequest: null,
    branchPullRequest: null,
    lineage: { rootThreadId: id, parentThreadId: null, relationshipToParent: null },
    createdAt: ts,
    updatedAt: ts,
    lastActivityAt: ts,
    archivedAt: overrides.archivedAt ?? null,
    settledOverride: overrides.settledOverride ?? null,
    settledAt: null,
    snoozedUntil: overrides.snoozedUntil ?? null,
    snoozedWokeAt: null,
    pinnedAt: null,
    pinOrderKey: null,
    activeOrderKey: null,
    autoSettleDisabled: false,
    lastVisitedAt: null,
    latestTurn: null,
    latestRun: null,
    runtime: {
      status: overrides.runtimeStatus ?? "idle",
      updatedAt: ts,
    } as EnvironmentThreadShell["runtime"],
    blockedOnThreadWait: false,
    pendingBackgroundTasks: [],
    hasPendingApprovals: overrides.hasPendingApprovals ?? false,
    hasPendingUserInput: false,
    pendingSubagentRequest: null,
    hasActionableProposedPlan: false,
    pendingGuestMessageCount: 0,
    linkOrigin: null,
    tags: [],
    queuedRunCount: 0,
  } as unknown as EnvironmentThreadShell;
}

describe("selectProjectTabThreads", () => {
  it("filters to active, non-archived, non-settled, non-snoozed threads for the project", () => {
    const projectGroup = makeProjectSnapshot("proj-a", "Project A");
    const threads = [
      makeShell({ id: "t-active", projectId: "proj-a", updatedAt: "2026-01-02T00:00:00.000Z" }),
      makeShell({
        id: "t-archived",
        projectId: "proj-a",
        archivedAt: "2026-01-02T00:00:00.000Z",
      }),
      makeShell({ id: "t-settled", projectId: "proj-a", settledOverride: "settled" }),
      makeShell({
        id: "t-snoozed",
        projectId: "proj-a",
        snoozedUntil: "2026-01-05T00:00:00.000Z",
      }),
      makeShell({ id: "t-other-project", projectId: "proj-b" }),
    ];

    const result = selectProjectTabThreads({
      projectGroup,
      threads,
      delegatedUnderParent: new Set(),
      threadSortOrder: "updated_at",
      nowIso: "2026-01-03T00:00:00.000Z",
    });

    expect(result.totalActiveCount).toBe(1);
    expect(result.activeThreads.map((t) => t.id)).toEqual([ThreadId.make("t-active")]);
  });

  it("counts working and attention threads", () => {
    const projectGroup = makeProjectSnapshot("proj-a", "Project A");
    const working = makeShell({ id: "t-work", projectId: "proj-a", runtimeStatus: "running" });
    const approval = makeShell({
      id: "t-app",
      projectId: "proj-a",
      hasPendingApprovals: true,
    });

    const result = selectProjectTabThreads({
      projectGroup,
      threads: [working, approval],
      delegatedUnderParent: new Set(),
      threadSortOrder: "updated_at",
      nowIso: "2026-01-03T00:00:00.000Z",
    });

    expect(result.workingCount).toBe(1);
    expect(result.attentionCount).toBe(1);
    expect(result.totalActiveCount).toBe(2);
  });
});

describe("orderProjectTabGroups", () => {
  it("places pinned projects first while preserving relative order", () => {
    const groups = [
      { projectKey: "a", pinned: false },
      { projectKey: "b", pinned: true },
      { projectKey: "c", pinned: false },
      { projectKey: "d", pinned: true },
    ];
    expect(orderProjectTabGroups(groups).map((g) => g.projectKey)).toEqual(["b", "d", "a", "c"]);
  });
});

describe("computeVisibleProjectTabCount", () => {
  it("shows every tab when all tabs and add button fit", () => {
    expect(
      computeVisibleProjectTabCount({
        itemWidths: [100, 100, 100],
        availableWidth: 400,
        gap: 4,
        addButtonWidth: 32,
        overflowTriggerWidth: 48,
      }),
    ).toBe(3);
  });

  it("drops trailing tabs so none render half-clipped when overflowing", () => {
    // Total with all 4 tabs: 4*(100+4)+32 = 448 > 320.
    // Budget with overflow + add: 320 - 48 - 32 - 4 = 236.
    // 2 tabs = 100 + 4 + 100 = 204 <= 236; 3rd tab would be 308 > 236.
    expect(
      computeVisibleProjectTabCount({
        itemWidths: [100, 100, 100, 100],
        availableWidth: 320,
        gap: 4,
        addButtonWidth: 32,
        overflowTriggerWidth: 48,
      }),
    ).toBe(2);
  });

  it("returns 0 when empty", () => {
    expect(
      computeVisibleProjectTabCount({
        itemWidths: [],
        availableWidth: 400,
        gap: 4,
        addButtonWidth: 32,
        overflowTriggerWidth: 48,
      }),
    ).toBe(0);
  });
});
