import type { Metadata } from "next";
import Link from "next/link";
import { site } from "@/content/site";

export const metadata: Metadata = {
  title: "Page not found",
};

export default function NotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <div className="max-w-md text-center">
        <p className="text-sm font-semibold tracking-[0.2em] text-terracotta-dark uppercase">404</p>
        <h1 className="mt-2 font-display text-4xl font-extrabold">This road doesn&apos;t go anywhere</h1>
        <p className="mt-4 text-ink/80">The page you were looking for isn&apos;t here.</p>
        <Link
          href="/"
          className="mt-8 inline-flex min-h-11 items-center rounded-full bg-terracotta px-6 font-display font-bold text-cream hover:bg-terracotta-dark"
        >
          Back to {site.displayName}&apos;s portfolio
        </Link>
      </div>
    </main>
  );
}
