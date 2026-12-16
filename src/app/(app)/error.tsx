"use client";

import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";
import { buttonClass, EmptyState, PageHeader } from "@/components/ui";

export default function AppError({
  error,
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    void error;
  }, [error]);

  return (
    <>
      <PageHeader
        index="error"
        label="something went wrong"
        title="This view hit a snag."
        description="The rest of the app is still here. Try the view again, or move to another page."
      />
      <EmptyState
        icon={AlertTriangle}
        title="The page could not be rendered."
        description="A client error interrupted this screen. If it keeps happening, reload the app."
      >
        <button type="button" className={buttonClass("primary")} onClick={reset}>
          Try this view again
        </button>
      </EmptyState>
    </>
  );
}
