"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import type { Journal } from "@/types/tether";
import { TetherAboutPanel } from "@/components/web/tether-about-panel";

const DWELL_MS = 2000;
const GRACE_MS = 280;

type TetherTitleBarProps = {
  journalsInGraph: Journal[];
  whisperText: string | null;
  /** When true, include list-view note inside the about content */
  listMode: boolean;
};

export function TetherTitleBar({
  journalsInGraph,
  whisperText,
  listMode,
}: TetherTitleBarProps) {
  const [supportsDwell, setSupportsDwell] = useState<boolean | null>(null);
  const [aboutOpen, setAboutOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const dwellTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearDwellTimer = useCallback(() => {
    if (dwellTimerRef.current) {
      clearTimeout(dwellTimerRef.current);
      dwellTimerRef.current = null;
    }
  }, []);

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const sync = () => setSupportsDwell(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    return () => {
      clearDwellTimer();
      clearHideTimer();
    };
  }, [clearDwellTimer, clearHideTimer]);

  useEffect(() => {
    if (!aboutOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAboutOpen(false);
        clearDwellTimer();
        clearHideTimer();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [aboutOpen, clearDwellTimer, clearHideTimer]);

  const scheduleHide = useCallback(() => {
    clearHideTimer();
    hideTimerRef.current = setTimeout(() => {
      setAboutOpen(false);
      hideTimerRef.current = null;
    }, GRACE_MS);
  }, [clearHideTimer]);

  const onWrapPointerEnter = useCallback(() => {
    clearHideTimer();
  }, [clearHideTimer]);

  const onWrapPointerLeave = useCallback(
    (e: React.PointerEvent) => {
      const next = e.relatedTarget;
      if (next instanceof Node && wrapRef.current?.contains(next)) return;
      clearDwellTimer();
      if (aboutOpen) scheduleHide();
    },
    [aboutOpen, clearDwellTimer, scheduleHide],
  );

  const onH1PointerEnter = useCallback(() => {
    if (!supportsDwell || aboutOpen) return;
    clearDwellTimer();
    dwellTimerRef.current = setTimeout(() => {
      dwellTimerRef.current = null;
      setAboutOpen(true);
    }, DWELL_MS);
  }, [supportsDwell, aboutOpen, clearDwellTimer]);

  const onH1PointerLeave = useCallback(
    (e: React.PointerEvent) => {
      const next = e.relatedTarget;
      if (next instanceof Node && wrapRef.current?.contains(next)) return;
      clearDwellTimer();
    },
    [clearDwellTimer],
  );

  const listModeNote = listMode
    ? "List view (reduced motion): same thoughts and links as the graph. Each row shows which unravel it belongs to."
    : undefined;

  if (supportsDwell === null) {
    return (
      <header>
        <h1
          id="tether-heading"
          className="font-serif text-xl font-normal text-foreground sm:text-2xl"
        >
          Tether
        </h1>
      </header>
    );
  }

  if (!supportsDwell) {
    return (
      <header>
        <h1
          id="tether-heading"
          className="font-serif text-xl font-normal text-foreground sm:text-2xl"
        >
          Tether
        </h1>
        <details className="mt-2 max-w-xl">
          <summary className="cursor-pointer font-sans text-xs font-medium uppercase tracking-[0.2em] text-muted transition-colors hover:text-foreground">
            About Tether
          </summary>
          <div className="mt-3 border-t border-foreground/10 pt-3">
            <TetherAboutPanel
              journalsInGraph={journalsInGraph}
              whisperText={whisperText}
              listModeNote={listModeNote}
            />
          </div>
        </details>
      </header>
    );
  }

  return (
    <header>
      <div
        ref={wrapRef}
        className="relative"
        onPointerEnter={onWrapPointerEnter}
        onPointerLeave={onWrapPointerLeave}
      >
        <h1
          id="tether-heading"
          className="font-serif text-xl font-normal text-foreground sm:text-2xl"
          onPointerEnter={onH1PointerEnter}
          onPointerLeave={onH1PointerLeave}
        >
          Tether
        </h1>
        {aboutOpen ? (
          <div
            id="tether-about-popover"
            role="region"
            aria-labelledby="tether-heading"
            className="absolute left-0 top-full z-30 mt-2 w-[min(100%,36rem)] rounded-xl border border-foreground/10 bg-background/95 p-4 shadow-[0_16px_48px_-12px_rgba(0,0,0,0.2)] backdrop-blur-sm transition-opacity duration-[var(--transition-base)] ease-[var(--ease-soft)] dark:shadow-[0_16px_48px_-12px_rgba(0,0,0,0.45)]"
          >
            <TetherAboutPanel
              journalsInGraph={journalsInGraph}
              whisperText={whisperText}
              listModeNote={listModeNote}
            />
          </div>
        ) : null}
      </div>
    </header>
  );
}
