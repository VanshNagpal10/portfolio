"use client";

import { PROJECTS, PROJECT_BY_ID } from "@/lib/projects";
import type { DeckEngine, DeckSnapshot } from "@/lib/deck/engine";

export function SpecPanel({
  engine,
  snap,
  onLoad,
}: {
  engine: DeckEngine | null;
  snap: DeckSnapshot | null;
  onLoad: (id: string) => void;
}) {
  const project = snap ? PROJECT_BY_ID[snap.loadedId ?? snap.pendingId ?? ""] : undefined;

  if (!project) {
    return (
      <section className="spec" id="spec" aria-label="Current project">
        <div className="spec-eyebrow">
          <span className="mono">NO DISC LOADED</span>
          <span className="mono">06 DISCS IN THE RACK</span>
        </div>
        <h2 className="spec-title">Select a disc</h2>
        <p className="spec-summary">
          Open the deck, then click any disc in the rack — or drag it onto the platter. The lid screen plays that
          project&apos;s demo while the spec panel below fills in.
        </p>
        <div className="quick">
          {PROJECTS.map((p) => (
            <button key={p.id} type="button" className="quick-item" disabled={!engine} onClick={() => onLoad(p.id)}>
              <span className="mono">{p.track}</span>
              <span>{p.title}</span>
            </button>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="spec" id="spec" aria-label="Current project">
      <div className="spec-eyebrow">
        <span className="mono">
          {snap?.playing ? "NOW PLAYING" : snap?.loadedId ? "PAUSED" : "LOADING"} — DISC {project.track} / 06
        </span>
        <span className="badge">★ {project.award}</span>
        <span className="mono">{project.year}</span>
      </div>

      <h2 className="spec-title">{project.title}</h2>
      <p className="spec-summary">{project.summary}</p>

      <div className="spec-links">
        <a className="link" href={project.liveUrl} target="_blank" rel="noreferrer">
          LIVE PUBLIC URL <span aria-hidden="true">↗</span>
        </a>
        <a className="link" href={project.repoUrl} target="_blank" rel="noreferrer">
          GITHUB REPOSITORY <span aria-hidden="true">↗</span>
        </a>
      </div>

      <div className="spec-grid">
        <div className="metrics" aria-label="Key metrics">
          {project.metrics.map((metric) => (
            <div className="metric" key={metric.label}>
              <div className="metric-value">{metric.value}</div>
              <div className="metric-label mono">{metric.label}</div>
            </div>
          ))}
        </div>
        <div className="highlights">
          <h3 className="mono">CASE STUDY / HIGHLIGHTS</h3>
          <ul>
            {project.highlights.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </div>

      <ul className="stack" aria-label="Tech stack">
        {project.stack.map((tag) => (
          <li key={tag}>{tag}</li>
        ))}
      </ul>
    </section>
  );
}
