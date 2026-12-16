"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

const OfflineContext = createContext<boolean>(true);

export function OfflineProvider({ children }: { children: ReactNode }) {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    setOnline(navigator.onLine);
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);
  return <OfflineContext.Provider value={online}>{children}</OfflineContext.Provider>;
}

export function useOnline(): boolean {
  return useContext(OfflineContext);
}
