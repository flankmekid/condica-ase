import type { ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import { OfflineProvider } from "@/components/OfflineProvider";
import { ToastProvider } from "@/components/ToastProvider";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <OfflineProvider>
      <ToastProvider>
        <AppShell>{children}</AppShell>
      </ToastProvider>
    </OfflineProvider>
  );
}
