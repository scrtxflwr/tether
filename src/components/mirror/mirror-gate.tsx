"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type AnimationEvent,
  type CSSProperties,
} from "react";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";

const PHRASE = "enter the mirror";

const PHRASE_FADE_MS = 1500;
const SCATTER_DURATION_MS = 950;
const STAGGER_MS = 48;
/** If animationend never fires, advance anyway */
const LOGO_OUT_FALLBACK_MS = 1000;

type Phase = "idle" | "logoExiting" | "phraseEntering" | "scattering";

export function MirrorGate() {
  const router = useRouter();
  const reducedMotion = usePrefersReducedMotion();
  const [phase, setPhase] = useState<Phase>("idle");
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const phaseRef = useRef<Phase>(phase);
  const logoExitHandledRef = useRef(false);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  const clearTimers = useCallback(() => {
    for (const t of timersRef.current) clearTimeout(t);
    timersRef.current = [];
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const goCast = useCallback(() => {
    router.push("/cast");
  }, [router]);

  const scheduleScatterAndNav = useCallback(() => {
    const tPhrase = setTimeout(() => {
      setPhase("scattering");
      const lastDelay = (PHRASE.length - 1) * STAGGER_MS;
      const tNav = setTimeout(() => {
        goCast();
      }, SCATTER_DURATION_MS + lastDelay + 80);
      timersRef.current.push(tNav);
    }, PHRASE_FADE_MS);
    timersRef.current.push(tPhrase);
  }, [goCast]);

  const beginPhraseEntering = useCallback(() => {
    if (logoExitHandledRef.current) return;
    logoExitHandledRef.current = true;
    setPhase("phraseEntering");
    scheduleScatterAndNav();
  }, [scheduleScatterAndNav]);

  const onLogoAnimationEnd = useCallback(
    (e: AnimationEvent<HTMLButtonElement>) => {
      if (phaseRef.current !== "logoExiting") return;
      if (e.animationName !== "mirrorLogoOut") return;
      beginPhraseEntering();
    },
    [beginPhraseEntering],
  );

  const startSequence = useCallback(() => {
    if (phase !== "idle") return;
    if (reducedMotion) {
      goCast();
      return;
    }
    logoExitHandledRef.current = false;
    clearTimers();
    setPhase("logoExiting");
    const tFallback = setTimeout(() => {
      if (phaseRef.current === "logoExiting" && !logoExitHandledRef.current) {
        beginPhraseEntering();
      }
    }, LOGO_OUT_FALLBACK_MS);
    timersRef.current.push(tFallback);
  }, [phase, reducedMotion, goCast, clearTimers, beginPhraseEntering]);

  const busy = phase !== "idle";

  const showLogo = phase === "idle" || phase === "logoExiting";
  const showPhrase =
    phase === "phraseEntering" || phase === "scattering";

  return (
    <div className="relative mx-auto flex min-h-[10rem] w-full max-w-xs items-center justify-center py-2">
      {showPhrase && (
        <p
          className="mirror-phrase pointer-events-none absolute inset-0 z-[1] flex items-center justify-center px-3 text-center"
          aria-live="polite"
          aria-atomic="true"
        >
          {PHRASE.split("").map((char, i) => {
            const angle = i * 0.65;
            const tx = Math.cos(angle) * (95 + (i % 4) * 12);
            const ty = Math.sin(angle) * 72 - 28 + (i % 3) * 8;
            const rot = ((i % 5) - 2) * 22 + (i % 2) * 6;
            return (
              <span
                key={`${i}-${char}`}
                className={`mirror-char ${phase === "scattering" ? "mirror-char--scatter" : ""}`}
                style={
                  {
                    "--i": i,
                    "--tx": `${tx}px`,
                    "--ty": `${ty}px`,
                    "--rot": `${rot}deg`,
                  } as CSSProperties
                }
              >
                {char === " " ? "\u00a0" : char}
              </span>
            );
          })}
        </p>
      )}
      {showLogo && (
        <button
          type="button"
          onClick={startSequence}
          onAnimationEnd={onLogoAnimationEnd}
          disabled={busy}
          aria-label="Enter the mirror — go to Cast"
          className={`relative z-[2] shrink-0 rounded-[22%] bg-transparent transition-[opacity,transform] duration-[var(--transition-base)] ease-[var(--ease-soft)] enabled:cursor-pointer enabled:hover:opacity-92 enabled:hover:scale-[1.02] enabled:focus-visible:outline enabled:focus-visible:outline-2 enabled:focus-visible:outline-offset-4 enabled:focus-visible:outline-accent disabled:pointer-events-none ${phase === "logoExiting" ? "mirror-logo--vanish" : ""}`}
        >
          <span className="mirror-icon-feather">
            <Image
              src="/tether-logo.png"
              alt=""
              width={128}
              height={128}
              priority
              className="mx-auto h-28 w-28 rounded-[22%]"
              aria-hidden
            />
          </span>
        </button>
      )}
    </div>
  );
}
