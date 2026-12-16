import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { SettingsAllowlist } from "@/components/settings/SettingsAllowlist";
import { SettingsInstall } from "@/components/settings/SettingsInstall";
import { SettingsProfile } from "@/components/settings/SettingsProfile";
import { SettingsReminders } from "@/components/settings/SettingsReminders";
import { SettingsSemester } from "@/components/settings/SettingsSemester";

export const metadata: Metadata = {
  title: "Settings"
};

export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        index="08"
        label="settings"
        title="Settings"
        description="Your name, the semester clock, the allowlist, and the reminder token. Shared edits are versioned; device preferences stay local."
      />
      <div className="space-y-4">
        <SettingsProfile />
        <SettingsSemester />
        <SettingsAllowlist />
        <SettingsReminders />
        <SettingsInstall />
      </div>
    </div>
  );
}
