import { Smartphone } from "lucide-react";
import { SettingsSection } from "@/components/settings/SettingsSection";

export function SettingsInstall() {
  return (
    <SettingsSection
      icon={Smartphone}
      title="Install on phone"
      description="apocrypha / ase is a PWA. Install it once and it opens without browser chrome."
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="panel-quiet p-4">
          <p className="eyebrow">iphone / ipad</p>
          <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-sm leading-6 text-text-secondary">
            <li>Open the site in Safari while signed in.</li>
            <li>
              Tap the Share button, then <span className="text-text">Add to Home Screen</span>.
            </li>
            <li>Confirm with Add. The mark opens the installed app.</li>
          </ol>
        </div>
        <div className="panel-quiet p-4">
          <p className="eyebrow">android</p>
          <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-sm leading-6 text-text-secondary">
            <li>Open the site in Chrome while signed in.</li>
            <li>
              Open the three-dot menu and choose <span className="text-text">Install app</span> or{" "}
              <span className="text-text">Add to Home screen</span>.
            </li>
            <li>Confirm. The app appears with the other home screen icons.</li>
          </ol>
        </div>
      </div>
      <p className="hint mt-3">
        Load Today and Week once after installing so the service worker has a copy. Live data, attendance edits, and
        shared changes still need a connection.
      </p>
    </SettingsSection>
  );
}
