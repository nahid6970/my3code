import {
  CommandId,
  ProjectId,
  ProjectPathMoveError,
  type Project,
  type ProjectMoveToPathInput,
} from "@t3tools/contracts";
import * as Context from "effect/Context";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Orchestrator from "../orchestration-v2/Orchestrator.ts";
import * as ProjectionStore from "../orchestration-v2/ProjectionStore.ts";
import * as WorkspacePaths from "../workspace/WorkspacePaths.ts";
import * as ProjectService from "./ProjectService.ts";

export class ProjectPathMoveService extends Context.Service<
  ProjectPathMoveService,
  {
    readonly moveToPath: (
      input: ProjectMoveToPathInput,
    ) => Effect.Effect<Project, ProjectPathMoveError>;
  }
>()("t3/project/ProjectPathMoveService") {}

const make = Effect.gen(function* () {
  const projects = yield* ProjectService.ProjectService;
  const orchestration = yield* Orchestrator.OrchestratorV2;
  const projections = yield* ProjectionStore.ProjectionStoreV2;
  const workspacePaths = yield* WorkspacePaths.WorkspacePaths;
  const random = yield* SecureRandom.SecureRandom;
  const commandId = Effect.gen(function* () {
    return CommandId.make(`server:project-path-move:${yield* random.uuidV4()}`);
  });

  const moveToPath = Effect.fn("ProjectPathMoveService.moveToPath")(function* (
    input: ProjectMoveToPathInput,
  ) {
    const source = yield* projects.getById(input.projectId).pipe(
      Effect.mapError((cause) => new ProjectPathMoveError({ stage: "update-path", cause })),
    );
    if (Option.isNone(source)) {
      return yield* new ProjectPathMoveError({
        stage: "update-path",
        cause: new Error("The project no longer exists."),
      });
    }

    const workspaceRoot = yield* workspacePaths
      .normalizeWorkspaceRoot(input.workspaceRoot, { createIfMissing: true })
      .pipe(
        Effect.mapError(
          (cause) => new ProjectPathMoveError({ stage: "prepare-destination", cause }),
        ),
      );
    const target = yield* projects.getByWorkspaceRoot(workspaceRoot).pipe(
      Effect.mapError(
        (cause) => new ProjectPathMoveError({ stage: "prepare-destination", cause }),
      ),
    );
    const destination = Option.isSome(target)
      ? target.value
      : yield* projects
          .create({
            projectId: ProjectId.make(yield* random.uuidV4()),
            commandId: yield* commandId,
            title: source.value.title,
            workspaceRoot,
            createWorkspaceRootIfMissing: true,
            defaultModelSelection: source.value.defaultModelSelection,
            scripts: source.value.scripts,
            ...(source.value.trackedFolders === undefined
              ? {}
              : { trackedFolders: source.value.trackedFolders }),
          })
          .pipe(
            Effect.mapError(
              (cause) => new ProjectPathMoveError({ stage: "prepare-destination", cause }),
            ),
          );

    if (destination.id === source.value.id) return destination;

    {
      const snapshot = yield* projections
        .getShellSnapshot({ projectId: source.value.id })
        .pipe(
          Effect.mapError((cause) => new ProjectPathMoveError({ stage: "move-threads", cause })),
        );
      const threads = [...snapshot.threads, ...snapshot.archivedThreads];
      yield* Effect.forEach(
        threads,
        (thread) =>
          Effect.gen(function* () {
            yield* orchestration.dispatch({
              type: "thread.change-project",
              commandId: yield* commandId,
              threadId: thread.id,
              targetProjectId: destination.id,
            });
          }).pipe(
            Effect.mapError((cause) => new ProjectPathMoveError({ stage: "move-threads", cause })),
          ),
        { concurrency: 1, discard: true },
      );

      yield* projects
        .delete({ projectId: source.value.id, commandId: yield* commandId })
        .pipe(
          Effect.mapError((cause) => new ProjectPathMoveError({ stage: "remove-source", cause })),
        );
      return destination;
    }
  });

  return ProjectPathMoveService.of({ moveToPath });
});

export const layer = Layer.effect(ProjectPathMoveService, make);
