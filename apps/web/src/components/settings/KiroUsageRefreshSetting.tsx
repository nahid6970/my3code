import { useGT } from "gt-react";
import type { KiroUsageRefreshIntervalSeconds } from "@t3tools/contracts/settings";
import {
  updateClientSettings,
  useClientSettings,
  useClientSettingsHydrated,
} from "../../hooks/useSettings";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "../ui/select";
import { SettingsRow } from "./settingsLayout";
import { useSearchableSetting } from "./settingsSearch";

const REFRESH_INTERVALS = [15, 30, 60, 120, 300] as const satisfies ReadonlyArray<KiroUsageRefreshIntervalSeconds>;

export function KiroUsageRefreshSetting() {
  const gt = useGT();
  const setting = useSearchableSetting();
  const value = useClientSettings((settings) => settings.kiroUsageRefreshIntervalSeconds);
  const hydrated = useClientSettingsHydrated();
  const { id, title } = setting("kiro-usage-refresh-interval");
  return (
    <SettingsRow
      id={id}
      title={title}
      devicePreference
      description={gt(
        "How often T3 checks Kiro CLI usage while a Kiro model is selected. The check runs on the machine hosting the Kiro provider.",
      )}
      control={
        <Select
          value={value}
          disabled={!hydrated}
          onValueChange={(next) => {
            if (
              next !== null &&
              REFRESH_INTERVALS.includes(Number(next) as KiroUsageRefreshIntervalSeconds)
            ) {
              void updateClientSettings({
                kiroUsageRefreshIntervalSeconds: Number(next) as KiroUsageRefreshIntervalSeconds,
              });
            }
          }}
        >
          <SelectTrigger size="sm" className="w-36" aria-label={gt("Kiro usage refresh interval")}>
            <SelectValue>{gt("{seconds} seconds", { seconds: value })}</SelectValue>
          </SelectTrigger>
          <SelectPopup align="end" alignItemWithTrigger={false}>
            {REFRESH_INTERVALS.map((seconds) => (
              <SelectItem key={seconds} value={seconds}>
                {gt("{seconds} seconds", { seconds })}
              </SelectItem>
            ))}
          </SelectPopup>
        </Select>
      }
    />
  );
}
