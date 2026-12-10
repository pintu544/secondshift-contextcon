"use client";

import { ArrowLeft, ArrowUpRight, CircleAlert, ListChecks } from "lucide-react";
import { useEffect, useState } from "react";
import type { Trace } from "../lib/types";

type Loaded = { id: string; trace: Trace } | { id: string; error: string };

export default function TraceInspector({
  id, sourceId, onSource,
}: {
  id: string | null;
  sourceId: string | null;
  onSource: (id: string | null) => void;
}) {
  const selectedId = sourceId ?? id;
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const current = loaded?.id === selectedId ? loaded : null;
  const trace = current && "trace" in current ? current.trace : null;

  useEffect(() => {
    const id = selectedId;
    if (!id) return;
    const controller = new AbortController();
    const load = async () => {
      try {
        const response = await fetch(`/api/trace/${encodeURIComponent(id)}`, { signal: controller.signal });
        const body = await response.json();
        if (!response.ok) throw new Error(body.error ?? "The trace could not be loaded.");
        if (!controller.signal.aborted) setLoaded({ id, trace: body });
      } catch (cause) {
        if (controller.signal.aborted) return;
        setLoaded({ id, error: cause instanceof Error ? cause.message : "The trace could not be loaded." });
      }
    };
    void load();
    return () => controller.abort();
  }, [selectedId]);

  return (
    <section className="panel inspector" aria-labelledby="trace-heading">
      <div className="panel-heading">
        <h2 id="trace-heading" tabIndex={-1}><ListChecks size={19} aria-hidden="true" /> Trace replay</h2>
        {sourceId && <button type="button" className="text-button" onClick={() => onSource(null)}><ArrowLeft size={15} aria-hidden="true" /> Back to repeat</button>}
      </div>
      {!selectedId && <p className="empty">Select a repeat ticket to replay its decision.</p>}
      <p className="sr-only" role="status">{trace ? `Loaded trace for ${trace.ticketId}` : selectedId && !current ? "Loading trace." : ""}</p>
      {selectedId && !current && <p className="empty">Loading trace…</p>}
      {current && "error" in current && <p className="empty attention" role="alert"><CircleAlert size={16} aria-hidden="true" /> {current.error}</p>}
      {trace && (
        <div className="trace-content">
          <div className="trace-title">
            <span><code>{trace.ticketId}</code> · Shift {trace.shift} · {trace.mode === "baseline" ? "Baseline" : trace.backend === "meko" ? "Live Meko" : "In-memory fallback"}</span>
            <h3>{trace.title}</h3>
            <p>{trace.body}</p>
          </div>
          <ol className="timeline" role="list">
            {trace.steps.map((step) => (
              <li key={step.title}>
                <span>{step.agent}</span>
                <h4>{step.title}</h4>
                <p>{step.detail}</p>
              </li>
            ))}
          </ol>
          {(trace.sourceTraceId || trace.retrievedIds.length > 0) && (
            <div className="trace-evidence">
              <h4>Evidence</h4>
              {trace.sourceTraceId && <button type="button" className="text-button" onClick={() => onSource(trace.sourceTraceId)}>
                Open prior trace <ArrowUpRight size={15} aria-hidden="true" />
              </button>}
              {trace.retrievedIds.length > 0 && <> <p>Retrieved memory IDs</p>
                <ul role="list">{trace.retrievedIds.map((id) => <li key={id}><code>{id}</code></li>)}</ul></>}
            </div>
          )}
          <details className="trace-records">
            <summary>Local replay records</summary>
            <dl>
              <dt>Decision trace</dt><dd><code>{trace.id}</code></dd>
              <dt>Conversation</dt><dd><code>{trace.conversation.id}</code></dd>
              {trace.knowledge && <><dt>Knowledge</dt><dd><code>{trace.knowledge.id}</code></dd></>}
              {trace.artifact && <><dt>Artifact</dt><dd>{trace.artifact.resolution}<br /><code>{trace.artifact.id}</code></dd></>}
              {trace.memory && <><dt>Local memory record</dt><dd><code>{trace.memory.id}</code></dd></>}
            </dl>
          </details>
        </div>
      )}
    </section>
  );
}
