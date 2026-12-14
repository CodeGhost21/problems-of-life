// A grand bounty's living 3D object: a morphing glossy blob with a moving decoration (orb-config.ts).
// three.js is fetched only when the card comes near the screen, and the loop runs only while the canvas
// is on screen and the tab is showing. Until the first frame is drawn, and wherever WebGL is missing or
// fails, the card's own badge (children) shows instead. With reduced motion it draws one still frame.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { orbConfig, type OrbToken } from "./orb-config";
import type { Orb } from "./orb-scene";

const frames = {
  compact: "h-33 w-44",
  full: "h-42 w-56",
};

/** Whether this browser could run WebGL at all. A context can still fail to start; that is caught later. */
export function mightHaveWebGL(): boolean {
  return typeof window !== "undefined" && typeof window.WebGLRenderingContext !== "undefined";
}

interface BountyOrbProps {
  /** The grand bounty's id: picks the colours and the decoration. */
  id: string;
  /** The card's place in the list: varies the shape and starts each card at a different moment. */
  seed: number;
  size: keyof typeof frames;
  /** Classes for the orb's frame (not used by the fallback). */
  className?: string;
  /** The fallback: shown while three.js loads, and instead of the orb when WebGL is not there. */
  children: ReactNode;
}

export function BountyOrb({ id, seed, size, className = "", children }: BountyOrbProps) {
  const [supported] = useState(mightHaveWebGL);
  const [phase, setPhase] = useState<"waiting" | "ready" | "failed">("waiting");
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!supported || !canvas) return;
    let orb: Orb | null = null;
    let stopped = false;
    let loading = false;
    let onScreen = typeof IntersectionObserver === "undefined";
    let raf = 0;
    let last = 0;
    let clock = seed * 2.3;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const read = (token: OrbToken) => getComputedStyle(canvas).getPropertyValue(`--orb-${token}`);

    const tick = (now: number) => {
      raf = 0;
      if (!orb) return;
      clock += Math.min(0.1, Math.max(0, now - last) / 1000);
      last = now;
      orb.frame(clock);
      raf = requestAnimationFrame(tick);
    };
    const sync = () => {
      const run = orb && onScreen && !document.hidden && !reduced;
      if (run && !raf) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      } else if (!run && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };
    const drop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      canvas.removeEventListener("webglcontextlost", lost);
      orb?.dispose();
      orb = null;
    };
    const lost = (event: Event) => {
      event.preventDefault();
      drop();
      setPhase("failed");
    };
    const load = async () => {
      if (loading) return;
      loading = true;
      fetcher?.disconnect();
      try {
        const { createOrb } = await import("./orb-scene");
        if (stopped) return;
        orb = createOrb(canvas, orbConfig(id), read, seed);
        canvas.addEventListener("webglcontextlost", lost);
        orb.resize(canvas.clientWidth, canvas.clientHeight);
        orb.frame(clock);
        setPhase("ready");
        sync();
      } catch {
        drop();
        if (!stopped) setPhase("failed");
      }
    };

    // Fetch three a little before the card scrolls in; run only while it is actually showing.
    const fetcher =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(
            (entries) => {
              if (entries.some((e) => e.isIntersecting)) void load();
            },
            { rootMargin: "300px" },
          );
    const watcher =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver((entries) => {
            onScreen = entries.some((e) => e.isIntersecting);
            sync();
          });
    fetcher?.observe(canvas);
    watcher?.observe(canvas);
    if (!fetcher) void load();

    document.addEventListener("visibilitychange", sync);
    // The theme can change while the page is open: reread the colours, and redraw a still frame.
    const theme = new MutationObserver(() => {
      if (!orb) return;
      orb.recolour();
      orb.frame(clock);
    });
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    return () => {
      stopped = true;
      fetcher?.disconnect();
      watcher?.disconnect();
      theme.disconnect();
      document.removeEventListener("visibilitychange", sync);
      drop();
    };
  }, [id, seed, supported]);

  if (!supported || phase === "failed") return <>{children}</>;

  const ready = phase === "ready";
  return (
    <span aria-hidden className={`relative grid shrink-0 place-items-center ${frames[size]} ${className}`}>
      <span className={`transition-[opacity,visibility] duration-500 ${ready ? "invisible opacity-0" : "opacity-100"}`}>{children}</span>
      <canvas ref={canvasRef} data-orb={id} className={`absolute inset-0 size-full transition-opacity duration-700 ${ready ? "opacity-100" : "opacity-0"}`} />
    </span>
  );
}
