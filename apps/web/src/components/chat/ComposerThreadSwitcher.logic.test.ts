import { EnvironmentId, ProjectId, ThreadId } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";
import {
  resolveComposerThreadSwitcherStatus,
  selectComposerThreadSwitcherItems,
  type ComposerThreadSwitcherCandidate,
} from "./ComposerThreadSwitcher.logic";

const ENV = EnvironmentId.make("env-1");
const PROJECT = ProjectId.make("proj-1");
const NOW = "2026-12-23T12:00:00.000Z";

function makeThread(
  id: string,
  overrides: Partial<ComposerThreadSwitcherCandidate> = {},
): ComposerThreadSwitcherCandidate {
  return {
    id: ThreadId.make(id),
    environmentId: ENV,
    projectId: PROJECT,
    title: `Thread ${id}`,
    archivedAt: null,
    lineage: {
      parentThreadId: null,
      relationshipToParent: null,
      sideChat: false,
      workflowStep: false,
    } as ComposerThreadSwitcherCandidate["lineage"],
    runtime: null,
    latestRun: null,
    lastVisitedAt: "2026-12-23T11:00:00.000Z",
    updatedAt: "2026-12-23T11:05:00.000Z",
    settledOverride: null,
    snoozedUntil: null,
    blockedOnThreadWait: false,
    pendingBackgroundTasks: [],
    hasPendingApprovals: false,
    hasPendingUserInput: false,
    pendingSubagentRequest: null,
    interactionMode: "default",
    hasActionableProposedPlan: false,
    pendingGuestMessageCount: 0,
    ...overrides,
  };
}

describe("resolveComposerThreadSwitcherStatus", () => {
  it("classifies active runtime statuses as running", () => {
    for (const status of ["preparing", "queued", "starting", "running", "waiting"] as const) {
      const thread = makeThread("a", {
        runtime: { status, updatedAt: "2026-12-23T11:50:00.000Z" } as ComposerThreadSwitcherCandidate["runtime"],
      });
      expect(resolveComposerThreadSwitcherStatus(thread, undefined, NOW)).toBe("running");
    }
  });

  it("ignores running threads blocked on child thread wait", () => {
    const thread = makeThread("a", {
      runtime: { status: "running", updatedAt: "2026-12-23T11:50:00.000Z" } as ComposerThreadSwitcherCandidate["runtime"],
      blockedOnThreadWait: true,
    });
    expect(resolveComposerThreadSwitcherStatus(thread, undefined, NOW)).toBeNull();
  });

  it("classifies unseen completed runs as completed", () => {
    const thread = makeThread("a", {
      lastVisitedAt: "2026-12-23T11:00:00.000Z",
      latestRun: {
        status: "completed",
        completedAt: "2026-12-23T11:30:00.000Z",
      } as ComposerThreadSwitcherCandidate["latestRun"],
    });
    expect(resolveComposerThreadSwitcherStatus(thread, undefined, NOW)).toBe("completed");
  });

  it("excludes completed threads once visited, settled, snoozed, or failed", () => {
    const visited = makeThread("a", {
      lastVisitedAt: "2026-12-23T11:40:00.000Z",
      latestRun: {
        status: "completed",
        completedAt: "2026-12-23T11:30:00.000Z",
      } as ComposerThreadSwitcherCandidate["latestRun"],
    });
    expect(resolveComposerThreadSwitcherStatus(visited, undefined, NOW)).toBeNull();

    const settled = makeThread("b", {
      settledOverride: "settled",
      latestRun: {
        status: "completed",
        completedAt: "2026-12-23T11:30:00.000Z",
      } as ComposerThreadSwitcherCandidate["latestRun"],
    });
    expect(resolveComposerThreadSwitcherStatus(settled, undefined, NOW)).toBeNull();

    const snoozed = makeThread("c", {
      snoozedUntil: "2026-12-23T13:00:00.000Z",
      latestRun: {
        status: "completed",
        completedAt: "2026-12-23T11:30:00.000Z",
      } as ComposerThreadSwitcherCandidate["latestRun"],
    });
    expect(resolveComposerThreadSwitcherStatus(snoozed, undefined, NOW)).toBeNull();

    const failed = makeThread("d", {
      latestRun: {
        status: "failed",
        completedAt: "2026-12-23T11:30:00.000Z",
      } as ComposerThreadSwitcherCandidate["latestRun"],
    });
    expect(resolveComposerThreadSwitcherStatus(failed, undefined, NOW)).toBeNull();
  });
});

describe("selectComposerThreadSwitcherItems", () => {
  it("excludes the active thread, archived threads, and hidden projects unless shown", () => {
    const hiddenProject = ProjectId.make("proj-hidden");
    const threads = [
      makeThread("active", {
        runtime: { status: "running", updatedAt: NOW } as ComposerThreadSwitcherCandidate["runtime"],
      }),
      makeThread("archived", {
        archivedAt: "2026-12-23T11:00:00.000Z",
        runtime: { status: "running", updatedAt: NOW } as ComposerThreadSwitcherCandidate["runtime"],
      }),
      makeThread("hidden", {
        projectId: hiddenProject,
        updatedAt: NOW,
        runtime: { status: "running", updatedAt: NOW } as ComposerThreadSwitcherCandidate["runtime"],
      }),
      makeThread("running-old", {
        updatedAt: "2026-12-23T11:10:00.000Z",
        runtime: { status: "running", updatedAt: "2026-12-23T11:10:00.000Z" } as ComposerThreadSwitcherCandidate["runtime"],
      }),
      makeThread("done-new", {
        updatedAt: "2026-12-23T11:20:00.000Z",
        latestRun: {
          status: "completed",
          completedAt: "2026-12-23T11:55:00.000Z",
        } as ComposerThreadSwitcherCandidate["latestRun"],
      }),
    ];

    const hiddenItems = selectComposerThreadSwitcherItems({
      threads,
      activeThreadRef: { environmentId: ENV, threadId: ThreadId.make("active") },
      delegatedUnderParent: new Set(),
      hiddenProjectRefs: [`${ENV}:${hiddenProject}`],
      showHiddenProjects: false,
      localLastVisitedAtByKey: {},
      nowIso: NOW,
    });
    expect(hiddenItems.map((item) => item.thread.id)).toEqual(["done-new", "running-old"]);

    const shownItems = selectComposerThreadSwitcherItems({
      threads,
      activeThreadRef: { environmentId: ENV, threadId: ThreadId.make("active") },
      delegatedUnderParent: new Set(),
      hiddenProjectRefs: [`${ENV}:${hiddenProject}`],
      showHiddenProjects: true,
      localLastVisitedAtByKey: {},
      nowIso: NOW,
    });
    expect(shownItems.map((item) => item.thread.id)).toEqual(["done-new", "hidden", "running-old"]);
  });
});
