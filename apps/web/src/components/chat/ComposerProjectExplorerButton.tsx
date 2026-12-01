import { useAtomValue } from "@effect/atom-react";
import { useGT } from "gt-react";
import { FileExplorerIcon } from "../Icons";
import { Button } from "../ui/button";
import { AuthOrchestrationOperateScope, type EnvironmentId } from "@t3tools/contracts";
import { useRemoteOpenResolution } from "../../remoteOpen";
import { useEnvironmentScope } from "../../state/session";
import { serverEnvironment } from "../../state/server";
import { shellEnvironment } from "../../state/shell";
import { useAtomCommand } from "../../state/use-atom-command";

export function ComposerProjectExplorerButton({
  cwd,
  environmentId,
}: {
  readonly environmentId: EnvironmentId;
  readonly cwd: string | null;
}) {
  const gt = useGT();
  const remote = useRemoteOpenResolution(environmentId);
  const canOperateHost = useEnvironmentScope(environmentId, AuthOrchestrationOperateScope);
  const serverConfig = useAtomValue(serverEnvironment.configValueAtom(environmentId));
  const openInEditor = useAtomCommand(shellEnvironment.openInEditor, "open in editor");
  if (
    !cwd ||
    remote.state.mode !== "local-exec" ||
    !canOperateHost ||
    !serverConfig?.availableEditors.includes("file-manager")
  ) {
    return null;
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label={gt("File Explorer")}
      title={gt("File Explorer")}
      onClick={() =>
        openInEditor({
          environmentId,
          input: { cwd, editor: "file-manager" },
        })
      }
    >
      <FileExplorerIcon aria-hidden="true" className="size-4" />
    </Button>
  );
}
