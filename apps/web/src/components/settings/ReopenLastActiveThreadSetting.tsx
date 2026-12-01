import { useGT } from "gt-react";

import {
  updateClientSettings,
  useClientSettings,
  useClientSettingsHydrated,
} from "../../hooks/useSettings";
import { Switch } from "../ui/switch";
import { SettingsRow } from "./settingsLayout";
import { useSearchableSetting } from "./settingsSearch";

export function ReopenLastActiveThreadSetting() {
  const gt = useGT();
  const setting = useSearchableSetting();
  const enabled = useClientSettings((settings) => settings.reopenLastActiveThreadOnLaunch);
  const hydrated = useClientSettingsHydrated();
  const { id, title } = setting("reopen-last-active-thread");
  return (
    <SettingsRow
      id={id}
      title={title}
      devicePreference
      description={gt("Open the last thread you viewed when T3 Code starts on this device.")}
      control={
        <Switch
          checked={enabled}
          disabled={!hydrated}
          onCheckedChange={(reopenLastActiveThreadOnLaunch) =>
            void updateClientSettings({ reopenLastActiveThreadOnLaunch })
          }
          aria-label={gt("Reopen last active thread on launch")}
        />
      }
    />
  );
}
