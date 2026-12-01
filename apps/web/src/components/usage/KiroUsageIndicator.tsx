import { useAtomValue } from "@effect/atom-react";
import { useGT } from "gt-react";
import { useEffect, useEffectEvent, useRef } from "react";
import type { EnvironmentId, ProviderInstanceId } from "@t3tools/contracts";
import { remainingPercent } from "@t3tools/shared/usageLimits";
import { formatResetsIn } from "@t3tools/shared/usageLimitsCopy";

import { useClientSettings, useClientSettingsHydrated } from "../../hooks/useSettings";
import { environmentPresentations } from "../../state/presentation";
import { serverEnvironment } from "../../state/server";
import { useAtomCommand } from "../../state/use-atom-command";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";

export function KiroUsageIndicator({
  environmentId,
  preferredInstanceId,
  showWhenUnconfigured = false,
}: {
  readonly environmentId: EnvironmentId;
  readonly preferredInstanceId?: ProviderInstanceId;
  readonly showWhenUnconfigured?: boolean;
}) {
  const gt = useGT();
  const refreshProviders = useAtomCommand(serverEnvironment.refreshProviders, {
    reportFailure: false,
  });
  const refreshIntervalSeconds = useClientSettings(
    (settings) => settings.kiroUsageRefreshIntervalSeconds,
  );
  const settingsHydrated = useClientSettingsHydrated();
  const presentations = useAtomValue(environmentPresentations.presentationsWithProvidersAtom);
  const kiroProviders = presentations
    .get(environmentId)
    ?.serverConfig?.providers.filter((entry) => entry.driver === "kiro");
  const provider =
    kiroProviders?.find((entry) => entry.instanceId === preferredInstanceId) ??
    kiroProviders?.find((entry) => (entry.usageLimits?.windows.length ?? 0) > 0) ??
    kiroProviders?.[0];
  const instanceId = provider?.instanceId;
  const usage = provider?.usageLimits;
  const window = usage?.windows[0];
  const inFlight = useRef(false);
  const refresh = useEffectEvent(() => {
    if (!instanceId || inFlight.current || document.visibilityState !== "visible") return;
    inFlight.current = true;
    void refreshProviders({ environmentId, input: { instanceId, refreshUsageOnly: true } })
      .catch(() => undefined)
      .finally(() => {
        inFlight.current = false;
      });
  });

  // Keep the Kiro snapshot fresh while the chat is visible, whichever model is selected.
  useEffect(() => {
    if (!settingsHydrated || !instanceId) return;
    refresh();
    const interval = globalThis.setInterval(refresh, refreshIntervalSeconds * 1_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      globalThis.clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [environmentId, instanceId, refreshIntervalSeconds, settingsHydrated]);

  if (!provider && !showWhenUnconfigured) return null;
  const remaining = window ? remainingPercent(window) : undefined;
  const resetsIn = window ? formatResetsIn(window, Date.now()) : null;
  const accountLabel = provider?.auth.email ?? provider?.auth.label;
  const unavailableMessage = usage?.unavailable?.message;
  const displayValue = remaining === undefined ? (usage ? "—" : "…") : `${remaining}%`;
  return (
    <SharedTooltipTrigger
      render={
        <span
          aria-label={
            remaining === undefined
              ? gt("Kiro usage")
              : gt("Kiro usage: {remaining}% remaining", { remaining })
          }
          className="inline-flex h-6 shrink-0 cursor-default items-center rounded-sm border border-violet-400/35 bg-violet-500/[0.08] px-1.5 text-[0.68rem] leading-none whitespace-nowrap text-violet-300"
          role="img"
          tabIndex={0}
        />
      }
      label={
        <div className="flex min-w-40 flex-col gap-1 text-xs">
          <span className="font-medium text-foreground">{gt("Kiro usage")}</span>
          {accountLabel ? <span className="text-muted-foreground">{accountLabel}</span> : null}
          {window ? (
            <>
              <span className="text-muted-foreground">{window.label}</span>
              <span className="flex justify-between gap-4 whitespace-nowrap text-muted-foreground">
                <span>{gt("{remaining}% left", { remaining: remainingPercent(window) })}</span>
                {resetsIn ? <span className="text-right tabular-nums">{resetsIn}</span> : null}
              </span>
            </>
          ) : (
            <span className="text-muted-foreground">
              {unavailableMessage ?? (usage ? "—" : "…")}
            </span>
          )}
        </div>
      }
    >
      {displayValue}
    </SharedTooltipTrigger>
  );
}
