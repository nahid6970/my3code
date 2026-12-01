import { collectLimitAccounts, collectLimitPools } from "@t3tools/shared/usageLimits";
import { useAtomValue } from "@effect/atom-react";
import { useGT } from "gt-react";

import { environmentPresentations } from "../../state/presentation";

export function CodexUsageIndicator() {
  const gt = useGT();
  const presentations = useAtomValue(environmentPresentations.presentationsWithProvidersAtom);
  const codex = collectLimitPools(collectLimitAccounts(presentations), Date.now()).find(
    (pool) => pool.driver === "codex",
  );
  const window = codex?.windows[0];
  if (!window) return null;
  return (
    <span
      aria-label={gt("Codex usage: {remaining}% remaining", {
        remaining: window.remainingPercent,
      })}
      className="inline-flex h-6 shrink-0 items-center rounded-sm border border-emerald-500/30 bg-emerald-500/[0.07] px-1.5 text-[0.68rem] leading-none whitespace-nowrap text-emerald-300"
      title={gt("Codex {window}: {remaining}% remaining", {
        window: window.label,
        remaining: window.remainingPercent,
      })}
    >
      {window.remainingPercent}%
    </span>
  );
}
