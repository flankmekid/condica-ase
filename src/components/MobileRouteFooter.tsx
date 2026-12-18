"use client";

import { createContext, useContext, type ReactNode } from "react";
import { createPortal } from "react-dom";

// Route-owned controls render into the shell's non-scrolling footer, without
// moving the route's navigation state into the global application shell.
export const MobileRouteFooterContext = createContext<HTMLDivElement | null>(null);

export function MobileRouteFooter({ children }: { children: ReactNode }) {
  const target = useContext(MobileRouteFooterContext);
  return target ? createPortal(children, target) : null;
}
