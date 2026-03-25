import type { Metadata } from "next";
import { AppShell } from "@/components/layout/app-shell";
import { MirrorGate } from "@/components/mirror/mirror-gate";

export const metadata: Metadata = {
  title: "Mirror · Tether",
};

export default function Home() {
  return (
    <AppShell hideNav filmGrainBackdrop>
      <main className="flex flex-1 flex-col items-center justify-center px-6 py-16">
        <div className="max-w-md text-center">
          <h1 className="sr-only">Mirror</h1>
          <MirrorGate />
        </div>
      </main>
    </AppShell>
  );
}
