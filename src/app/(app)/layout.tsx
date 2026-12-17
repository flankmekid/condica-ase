import type { ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import { GroupProvider } from "@/components/GroupProvider";
import { OfflineProvider } from "@/components/OfflineProvider";
import { ToastProvider } from "@/components/ToastProvider";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <OfflineProvider>
      <ToastProvider>
        <GroupProvider>
          <AppShell>{children}</AppShell>
        </GroupProvider>
      </ToastProvider>
    </OfflineProvider>
  );
}
