import { collectLimitAccounts, collectLimitPools } from "@t3tools/shared/usageLimits";
import { useAtomValue } from "@effect/atom-react";
import { useGT } from "gt-react";

import { environmentPresentations } from "../../state/presentation";
import { formatResetsIn } from "@t3tools/shared/usageLimitsCopy";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";

export function CodexUsageIndicator() {
  const gt = useGT();
  const presentations = useAtomValue(environmentPresentations.presentationsWithProvidersAtom);
  const codex = collectLimitPools(collectLimitAccounts(presentations), Date.now()).find(
    (pool) => pool.driver === "codex",
  );
  const windows = codex?.windows ?? [];
  const primaryWindow = windows[0];
  if (!primaryWindow) return null;
  const now = Date.now();
  const remaining = primaryWindow.remainingPercent;
  const accountLabel = codex?.accounts[0]?.displayName ?? codex?.accounts[0]?.email;
  return (
    <SharedTooltipTrigger
      render={
        <span
          aria-label={gt("Codex usage: {remaining}% remaining", { remaining })}
          className="inline-flex h-6 shrink-0 cursor-default items-center rounded-sm border border-emerald-500/30 bg-emerald-500/[0.07] px-1.5 text-[0.68rem] leading-none whitespace-nowrap text-emerald-300"
          role="img"
          tabIndex={0}
        />
      }
      label={
        <div className="flex min-w-40 flex-col gap-1 text-xs">
          <span className="font-medium text-foreground">{gt("Codex usage")}</span>
          {accountLabel ? <span className="text-muted-foreground">{accountLabel}</span> : null}
          {windows.map((window) => {
            const resetsIn = window.members[0]
              ? formatResetsIn(window.members[0].window, now)
              : null;
            return (
              <span key={window.id} className="flex justify-between gap-4 text-muted-foreground">
                <span>{window.label}</span>
                <span className="text-right tabular-nums">
                  {gt("{remaining}% left", { remaining: window.remainingPercent })}
                  {resetsIn ? ` · ${resetsIn}` : ""}
                </span>
              </span>
            );
          })}
        </div>
      }
    >
      {remaining}%
    </SharedTooltipTrigger>
  );
}
