"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode
} from "react";
import {
  MOTION_STORAGE_KEY,
  refreshScrollTriggers,
  type MotionPreference
} from "@/lib/motion";

type MotionContextValue = {
  preference: MotionPreference;
  setPreference: (next: MotionPreference) => void;
  reducedMotion: boolean;
  systemReduced: boolean;
};

const MotionContext = createContext<MotionContextValue | null>(null);

function readStoredPreference(): MotionPreference {
  if (typeof window === "undefined") {
    return "system";
  }
  try {
    const raw = window.localStorage.getItem(MOTION_STORAGE_KEY);
    if (raw === "full" || raw === "reduced" || raw === "system") {
      return raw;
    }
  } catch (error) {
    void error;
  }
  return "system";
}

function readSystemReduced(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function MotionProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<MotionPreference>("system");
  const [systemReduced, setSystemReduced] = useState(false);

  useEffect(() => {
    setPreferenceState(readStoredPreference());
    setSystemReduced(readSystemReduced());

    if (!window.matchMedia) {
      return;
    }
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const handleChange = (event: MediaQueryListEvent) => {
      setSystemReduced(event.matches);
    };
    media.addEventListener("change", handleChange);
    return () => {
      media.removeEventListener("change", handleChange);
    };
  }, []);

  const reducedMotion =
    preference === "reduced" || (preference === "system" && systemReduced);

  useEffect(() => {
    document.documentElement.dataset.motion = reducedMotion ? "reduced" : "full";
    refreshScrollTriggers();
  }, [reducedMotion]);

  const setPreference = useCallback((next: MotionPreference) => {
    setPreferenceState(next);
    try {
      window.localStorage.setItem(MOTION_STORAGE_KEY, next);
    } catch (error) {
      void error;
    }
  }, []);

  const value = useMemo<MotionContextValue>(
    () => ({ preference, setPreference, reducedMotion, systemReduced }),
    [preference, setPreference, reducedMotion, systemReduced]
  );

  return <MotionContext.Provider value={value}>{children}</MotionContext.Provider>;
}

export function useMotion(): MotionContextValue {
  const context = useContext(MotionContext);
  if (!context) {
    return {
      preference: "system",
      setPreference: () => undefined,
      reducedMotion: false,
      systemReduced: false
    };
  }
  return context;
}
