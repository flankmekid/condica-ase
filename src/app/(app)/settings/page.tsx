"use client";

import { useI18n } from "@/components/LanguageProvider";
import { PageHeader } from "@/components/ui";
import { SettingsAcademicCalendar } from "@/components/settings/SettingsAcademicCalendar";
import { SettingsGroup } from "@/components/settings/SettingsGroup";
import { SettingsInstall } from "@/components/settings/SettingsInstall";
import { SettingsProfile } from "@/components/settings/SettingsProfile";
import { SettingsReminders } from "@/components/settings/SettingsReminders";
import { SettingsSemester } from "@/components/settings/SettingsSemester";

export default function SettingsPage() {
  const { copy } = useI18n();
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader index="08" label={copy.settings.label} title={copy.settings.title} />
      <nav aria-label={copy.settings.title} className="mb-3 grid grid-cols-2 gap-2 lg:hidden">
        {(["appearance", "semester", "reminders", "install"] as const).map(section => (
          <a key={section} href={`#${section}`} className="btn btn-secondary btn-sm">
            {copy.settings[`${section}Title`]}
          </a>
        ))}
      </nav>
      <div className="space-y-3 lg:space-y-4">
        <SettingsProfile />
        <SettingsGroup />
        <SettingsSemester />
        <SettingsAcademicCalendar />
        <SettingsReminders />
        <SettingsInstall />
      </div>
    </div>
  );
}
