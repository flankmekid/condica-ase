"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  COPY_BY_MODE,
  htmlLangForMode,
  isLanguageMode,
  LANGUAGE_STORAGE_KEY,
  localeForMode,
  type CopyBundle,
  type LanguageMode
} from "@/lib/i18n";
import type { DateLocale } from "@/lib/time";
import type { ExamRow } from "@/types/db";

type LanguageContextValue = {
  mode: LanguageMode;
  locale: DateLocale;
  copy: CopyBundle;
  setMode: (next: LanguageMode) => void;
  formatExamTag: (exam: Pick<ExamRow, "exam_type" | "weight">) => string;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<LanguageMode>("hybrid");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (isLanguageMode(saved)) {
        setModeState(saved);
        document.documentElement.lang = htmlLangForMode(saved);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const setMode = useCallback((next: LanguageMode) => {
    setModeState(next);
    document.documentElement.lang = htmlLangForMode(next);
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }, []);

  const value = useMemo<LanguageContextValue>(() => {
    const copy = COPY_BY_MODE[mode];
    const locale = localeForMode(mode);
    return {
      mode,
      locale,
      copy,
      setMode,
      formatExamTag: (exam) =>
        exam.weight === null
          ? copy.examTypeTag[exam.exam_type]
          : `${copy.examTypeTag[exam.exam_type]} / ${exam.weight}%`
    };
  }, [mode, setMode]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useI18n(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    const copy = COPY_BY_MODE.hybrid;
    return {
      mode: "hybrid",
      locale: "ro-RO",
      copy,
      setMode: () => {},
      formatExamTag: (exam) =>
        exam.weight === null
          ? copy.examTypeTag[exam.exam_type]
          : `${copy.examTypeTag[exam.exam_type]} / ${exam.weight}%`
    };
  }
  return ctx;
}
