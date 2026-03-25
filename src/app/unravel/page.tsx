import { Suspense } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { JournalClient } from "@/components/journal/journal-client";

export default function UnravelPage() {
  return (
    <AppShell>
      <Suspense
        fallback={
          <main className="flex flex-1 items-center justify-center px-6 py-16">
            <p className="text-sm text-muted">Opening your unravel…</p>
          </main>
        }
      >
        <JournalClient />
      </Suspense>
    </AppShell>
  );
}
