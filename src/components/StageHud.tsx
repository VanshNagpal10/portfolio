"use client";

import { useEffect, useRef } from "react";
import { PROJECT_BY_ID } from "@/lib/projects";
import type { DeckEngine, DeckPhase, DeckSnapshot } from "@/lib/deck/engine";
import type { ButtonId } from "@/lib/deck/models";

const PHASE_LABEL: Record<DeckPhase, string> = {
  closed: "STANDBY · LID CLOSED",
  opening: "OPENING",
  standby: "READY",
  loading: "LOADING DISC",
  playing: "PLAYING",
  paused: "PAUSED",
  ejecting: "EJECTING",
  closing: "CLOSING",
};

function TransportButton({
  engine,
  id,
  label,
  hint,
  active,
  disabled,
}: {
  engine: DeckEngine | null;
  id: ButtonId;
  label: string;
  hint: string;
  active?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className="tbtn"
      aria-pressed={active}
      disabled={!engine || disabled}
      onClick={(e) => {
        engine?.commands.pressButton(id);
        if (e.detail > 0) e.currentTarget.blur();
      }}
    >
      <span>{label}</span>
      <kbd>{hint}</kbd>
    </button>
  );
}

export function StageHud({
  engine,
  snap,
  failed,
}: {
  engine: DeckEngine | null;
  snap: DeckSnapshot | null;
  failed: boolean;
}) {
  const tooltipRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    engine?.setTooltipElement(tooltipRef.current);
    return () => engine?.setTooltipElement(null);
  }, [engine]);

  const phase = snap?.phase ?? "closed";
  const project = snap ? PROJECT_BY_ID[snap.loadedId ?? snap.pendingId ?? ""] : undefined;
  const hovered = snap?.hoveredId ? PROJECT_BY_ID[snap.hoveredId] : null;
  const lidOpen = snap?.lidOpen ?? false;
  const playing = snap?.playing ?? false;
  const loaded = !!snap?.loadedId;

  return (
    <div className="hud">
      <div className="hud-status" aria-live="polite">
        <dl>
          <dt>STATE</dt>
          <dd>
            <span className={phase === "playing" ? "dot live" : "dot"} />
            {failed ? "WEBGL UNAVAILABLE" : engine ? PHASE_LABEL[phase] : "INITIALISING DECK"}
          </dd>
          <dt>DISC</dt>
          <dd>{project ? `${project.track} — ${project.title.toUpperCase()}` : "— NONE —"}</dd>
          <dt>SPIN</dt>
          <dd>{playing ? "200 RPM" : "0 RPM"}</dd>
        </dl>
      </div>

      <div className="hud-actions">
        <button
          type="button"
          className="chip"
          aria-pressed={snap?.screenView ?? false}
          disabled={!engine || !lidOpen}
          onClick={(e) => {
            engine?.commands.toggleScreenView();
            if (e.detail > 0) e.currentTarget.blur();
          }}
        >
          SCREEN VIEW
        </button>
        <button
          type="button"
          className="chip"
          aria-pressed={snap?.soundOn ?? true}
          disabled={!engine}
          onClick={(e) => {
            engine?.commands.toggleSound();
            if (e.detail > 0) e.currentTarget.blur();
          }}
        >
          SOUND {snap?.soundOn ?? true ? "ON" : "OFF"}
        </button>
      </div>

      <div className="hud-bottom">
        {lidOpen || phase === "opening" ? (
          <div className="transport" role="group" aria-label="Deck controls">
            <TransportButton engine={engine} id="open" label={lidOpen ? "CLOSE" : "OPEN"} hint="O" active={lidOpen} />
            <TransportButton engine={engine} id="eject" label="EJECT" hint="E" disabled={!loaded} />
            <TransportButton engine={engine} id="prev" label="PREV" hint="←" />
            <TransportButton
              engine={engine}
              id="play"
              label={playing ? "PAUSE" : "PLAY"}
              hint="SPACE"
              active={playing}
            />
            <TransportButton engine={engine} id="next" label="NEXT" hint="→" />
          </div>
        ) : (
          <button
            type="button"
            className="open-deck"
            disabled={!engine}
            onClick={(e) => {
              engine?.commands.openDeck();
              if (e.detail > 0) e.currentTarget.blur();
            }}
          >
            <span>OPEN DECK</span>
            <small>OR CLICK THE BRASS CLASP</small>
          </button>
        )}
        <p className="hud-hint mono">
          {lidOpen
            ? "CLICK OR DRAG A DISC ONTO THE PLATTER · DRAG TO ORBIT · SCROLL TO ZOOM"
            : "CLICK THE BRASS CLASP TO UNLATCH · DRAG TO ORBIT · SCROLL TO ZOOM"}
        </p>
      </div>

      <div className="tooltip" ref={tooltipRef} aria-hidden={!hovered}>
        {hovered ? (
          <div className="tooltip-card">
            <div className="tooltip-title">
              <span className="mono">{hovered.track}</span> {hovered.title}
            </div>
            <div className="tooltip-meta">{hovered.stack.slice(0, 3).join(" · ")}</div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
