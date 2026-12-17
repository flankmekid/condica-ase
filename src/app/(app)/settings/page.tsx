import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { SettingsGroup } from "@/components/settings/SettingsGroup";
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
        description="Your profile, appearance, active semester, group invites & roles, and reminder token."
      />
      <div className="space-y-4">
        <SettingsProfile />
        <SettingsGroup />
        <SettingsSemester />
        <SettingsReminders />
        <SettingsInstall />
      </div>
    </div>
  );
}
