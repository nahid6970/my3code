import { useAtomValue } from "@effect/atom-react";
import { useGT } from "gt-react";
import { FileExplorerIcon } from "../Icons";
import { Button } from "../ui/button";
import { AuthOrchestrationOperateScope, type EnvironmentId } from "@t3tools/contracts";
import { useAtomCommand } from "../../state/use-atom-command";
import { serverEnvironment } from "../../state/server";
import { shellEnvironment } from "../../state/shell";
import { useEnvironmentScope } from "../../state/session";
import { useRemoteOpenResolution } from "../../remoteOpen";

export function ComposerProjectExplorerButton({
  environmentId,
  cwd,
}: {
  readonly environmentId: EnvironmentId;
  readonly cwd: string | null;
}) {
  const gt = useGT();
  const remote = useRemoteOpenResolution(environmentId);
  const canOperateHost = useEnvironmentScope(environmentId, AuthOrchestrationOperateScope);
  const serverConfig = useAtomValue(serverEnvironment.configValueAtom(environmentId));
  const openInEditor = useAtomCommand(shellEnvironment.openInEditor, "open project in file manager");

  if (
    !cwd ||
    remote.state.mode !== "local-exec" ||
    !canOperateHost ||
    serverConfig?.shellRevealInFileManager !== true ||
    !serverConfig.availableEditors.includes("file-manager")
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
          input: { cwd, editor: "file-manager", reveal: true },
        })
      }
    >
      <FileExplorerIcon aria-hidden="true" className="size-4" />
    </Button>
  );
}
