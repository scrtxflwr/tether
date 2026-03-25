import { AppNav } from "@/components/layout/app-nav";
import { JournalSwitcher } from "@/components/journal/journal-switcher";

type AppShellProps = {
  children: React.ReactNode;
  /** Hide bottom nav (e.g. landing). */
  hideNav?: boolean;
  /** Full-viewport film grain over backdrop (e.g. Mirror home). */
  filmGrainBackdrop?: boolean;
};

export function AppShell({
  children,
  hideNav = false,
  filmGrainBackdrop = false,
}: AppShellProps) {
  return (
    <div className="relative flex min-h-dvh flex-col bg-background text-foreground">
      <div
        className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,var(--glow),transparent)] opacity-100 transition-opacity duration-[var(--transition-slower)] ease-[var(--ease-soft)]"
        aria-hidden
      />
      {filmGrainBackdrop ? (
        <div className="home-film-grain" aria-hidden />
      ) : null}
      <div className="relative z-10 flex min-h-dvh flex-1 flex-col">
        {!hideNav ? <JournalSwitcher /> : null}
        <div
          className={
            hideNav
              ? "flex min-h-0 flex-1 flex-col"
              : "flex min-h-0 flex-1 flex-col pb-[max(5.75rem,calc(env(safe-area-inset-bottom,0px)+4.75rem))]"
          }
        >
          {children}
        </div>
        {!hideNav ? <AppNav /> : null}
      </div>
    </div>
  );
}
