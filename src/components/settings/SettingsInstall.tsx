"use client";

import { Smartphone } from "lucide-react";
import { useI18n } from "@/components/LanguageProvider";
import { SettingsSection } from "@/components/settings/SettingsSection";

export function SettingsInstall() {
  const { mode, copy } = useI18n();
  const isRo = mode === "ro";

  return (
    <SettingsSection icon={Smartphone} id="install" title={copy.settings.installTitle} description={copy.settings.installSubtitle}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="panel-quiet p-4">
          <p className="eyebrow">iphone / ipad</p>
          <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-sm leading-6 text-text-secondary">
            <li>{isRo ? "Deschide site-ul în Safari." : "Open the site in Safari."}</li>
            <li>
              {isRo ? (
                <>
                  Apasă Share, apoi <span className="text-text">Add to Home Screen</span>.
                </>
              ) : (
                <>
                  Tap Share, then <span className="text-text">Add to Home Screen</span>.
                </>
              )}
            </li>
            <li>{isRo ? "Confirmă cu Add." : "Confirm with Add."}</li>
          </ol>
        </div>
        <div className="panel-quiet p-4">
          <p className="eyebrow">android</p>
          <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-sm leading-6 text-text-secondary">
            <li>{isRo ? "Deschide site-ul în Chrome." : "Open the site in Chrome."}</li>
            <li>
              {isRo ? (
                <>
                  Deschide meniul ⋮ și alege <span className="text-text">Install app</span> /{" "}
                  <span className="text-text">Add to Home screen</span>.
                </>
              ) : (
                <>
                  Open the ⋮ menu and choose <span className="text-text">Install app</span> or{" "}
                  <span className="text-text">Add to Home screen</span>.
                </>
              )}
            </li>
            <li>{isRo ? "Confirmă instalarea." : "Confirm."}</li>
          </ol>
        </div>
      </div>
    </SettingsSection>
  );
}
