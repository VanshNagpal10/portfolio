"use client";

import { PROJECTS } from "@/lib/projects";
import type { DeckEngine, DeckSnapshot } from "@/lib/deck/engine";

export function ProjectIndexTable({
  engine,
  snap,
  onLoad,
}: {
  engine: DeckEngine | null;
  snap: DeckSnapshot | null;
  onLoad: (id: string) => void;
}) {
  const activeId = snap?.loadedId ?? snap?.pendingId ?? null;
  return (
    <section className="index" id="index" aria-labelledby="index-title">
      <div className="index-head">
        <h2 id="index-title">All projects</h2>
        <span className="mono">{PROJECTS.length} DISCS · DIRECT LINKS</span>
      </div>
      <div className="table-wrap">
        <table>
          <caption className="sr-only">
            Every project with its year, recognition, stack, key metric and direct links.
          </caption>
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">Project</th>
              <th scope="col">Year</th>
              <th scope="col">Recognition</th>
              <th scope="col">Stack</th>
              <th scope="col">Key metric</th>
              <th scope="col">Links</th>
              <th scope="col">
                <span className="sr-only">Load</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {PROJECTS.map((project) => {
              const active = project.id === activeId;
              return (
                <tr key={project.id} className={active ? "active" : undefined}>
                  <td className="num">{project.track}</td>
                  <td className="name">{project.title}</td>
                  <td className="num">{project.year}</td>
                  <td className="award">{project.award}</td>
                  <td className="num stack-cell">
                    {project.stack.slice(0, 3).join(" · ")}
                    {project.stack.length > 3 ? ` +${project.stack.length - 3}` : ""}
                  </td>
                  <td className="num">
                    {project.metrics[0].value} {project.metrics[0].label}
                  </td>
                  <td className="links">
                    <a href={project.repoUrl} target="_blank" rel="noreferrer">
                      GITHUB ↗
                    </a>
                    <a href={project.liveUrl} target="_blank" rel="noreferrer">
                      LIVE ↗
                    </a>
                  </td>
                  <td className="action">
                    <button
                      type="button"
                      className="row-load"
                      disabled={!engine}
                      aria-pressed={active}
                      onClick={() => onLoad(project.id)}
                    >
                      {active ? "LOADED" : "LOAD DISC"}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
