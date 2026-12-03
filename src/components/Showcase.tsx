"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PROJECTS, SITE } from "@/lib/projects";
import { createDeckEngine, type DeckEngine, type DeckSnapshot } from "@/lib/deck/engine";
import { useDeckSnapshot } from "@/lib/useDeckSnapshot";
import { StageHud } from "./StageHud";
import { SpecPanel } from "./SpecPanel";
import { ProjectIndexTable } from "./ProjectIndexTable";

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function TopBar({ engine, snap }: { engine: DeckEngine | null; snap: DeckSnapshot | null }) {
  const soundOn = snap?.soundOn ?? true;
  return (
    <header className="topbar">
      <a className="brand" href="/">
        {SITE.owner} <span>/ PROJECTS</span>
      </a>
      <nav className="topnav" aria-label="Primary">
        <a href="#spec">NOW PLAYING</a>
        <a href="#index">INDEX</a>
        <a href={SITE.github} target="_blank" rel="noreferrer">
          GITHUB ↗
        </a>
        <button
          type="button"
          className="topnav-sound"
          aria-pressed={soundOn}
          onClick={(e) => {
            engine?.commands.toggleSound();
            if (e.detail > 0) e.currentTarget.blur();
          }}
        >
          SOUND {soundOn ? "ON" : "OFF"}
        </button>
      </nav>
    </header>
  );
}

function SiteFooter() {
  return (
    <footer className="footer">
      <span className="mono">SUITCASE DECK · MODEL 06</span>
      <span className="mono">ALL HARDWARE PROCEDURAL — NO IMAGE OR AUDIO ASSETS</span>
      <a className="mono" href={`mailto:${SITE.email}`}>
        {SITE.email}
      </a>
    </footer>
  );
}

export function Showcase() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLElement>(null);
  const [engine, setEngine] = useState<DeckEngine | null>(null);
  const [failed, setFailed] = useState(false);
  const snap = useDeckSnapshot(engine);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    let instance: DeckEngine | null = null;
    createDeckEngine(canvas, { projects: PROJECTS, reducedMotion: prefersReducedMotion() })
      .then((created) => {
        if (cancelled) {
          created.dispose();
          return;
        }
        instance = created;
        setEngine(created);
      })
      .catch((error) => {
        console.error("Deck engine failed to start", error);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      instance?.dispose();
      setEngine(null);
    };
  }, []);

  // Keyboard shortcuts mirror the deck buttons and depress them in 3D.
  useEffect(() => {
    if (!engine) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || target?.isContentEditable) return;
      const onControl = tag === "BUTTON" || tag === "A";
      switch (event.key) {
        case " ":
        case "Spacebar":
          if (onControl) return;
          if (engine.store.get().loadedId) {
            event.preventDefault();
            engine.commands.pressButton("play");
          }
          break;
        case "ArrowRight":
          event.preventDefault();
          engine.commands.pressButton("next");
          break;
        case "ArrowLeft":
          event.preventDefault();
          engine.commands.pressButton("prev");
          break;
        case "e":
        case "E":
          engine.commands.pressButton("eject");
          break;
        case "o":
        case "O":
          engine.commands.pressButton("open");
          break;
        case "m":
        case "M":
          engine.commands.toggleSound();
          break;
        default:
          break;
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [engine]);

  const load = useCallback(
    (id: string) => {
      engine?.commands.loadDisc(id);
      stageRef.current?.scrollIntoView({
        behavior: prefersReducedMotion() ? "auto" : "smooth",
        block: "start",
      });
    },
    [engine],
  );

  return (
    <div className="page">
      <TopBar engine={engine} snap={snap} />
      <section className="stage" ref={stageRef} aria-label="Interactive 3D suitcase record deck">
        <canvas
          ref={canvasRef}
          className="stage-canvas"
          role="img"
          aria-label="A leather suitcase record deck with six project discs in a rack. Use the controls below or the keyboard shortcuts to operate it."
        />
        <StageHud engine={engine} snap={snap} failed={failed} />
      </section>
      <SpecPanel engine={engine} snap={snap} onLoad={load} />
      <ProjectIndexTable engine={engine} snap={snap} onLoad={load} />
      <SiteFooter />
    </div>
  );
}
