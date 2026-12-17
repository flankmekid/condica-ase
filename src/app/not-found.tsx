import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { BrandWordmark } from "@/components/BrandWordmark";
import { buttonClass } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-5 py-10">
      <div className="w-full max-w-md">
        <div className="panel p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <BrandMark size={34} knockout="var(--surface)" />
            <BrandWordmark primary="apocrypha" size="md" />
          </div>
          <p className="section-heading mt-8">
            <span className="index">404</span>
            <span>not found</span>
          </p>
          <h1 className="mt-3 text-3xl font-semibold leading-tight tracking-[-0.04em] text-text">
            This page is not on the timetable.
          </h1>
          <p className="mt-3 text-sm leading-6 text-text-muted">
            The link may be old, or the page may live somewhere else. The week is still where you left it.
          </p>
          <Link href="/" className={buttonClass("primary", "md", "mt-6 w-full")}>
            Back to today
          </Link>
        </div>
      </div>
    </main>
  );
}
