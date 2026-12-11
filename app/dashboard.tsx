"use client";

import { ArrowRight, Check, ChevronRight, CircleAlert, Database, History, Layers3, LoaderCircle, Play, RotateCcw } from "lucide-react";
import { useState } from "react";
import type { DemoState, RunMode, Scenario } from "../lib/types";
import TraceInspector from "./trace-inspector";

const integer = new Intl.NumberFormat("en-US");

async function post<T>(path: string, body?: object): Promise<T> {
  const response = await fetch(path, {
    method: "POST",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    // A cold host plus twenty Meko calls can take a while; fail visibly
    // instead of spinning forever.
    signal: AbortSignal.timeout(90_000),
  }).catch((cause: unknown) => {
    if (cause instanceof Error && cause.name === "TimeoutError") {
      throw new Error("The run timed out after 90 seconds. Check the connection and try again.");
    }
    throw cause;
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error ?? "The request failed.");
  return payload;
}

function duration(ms: number) {
  return ms < 0.01 ? "<0.01 ms" : `${ms.toFixed(2)} ms`;
}

function Summary({ baseline, shared }: DemoState["runs"]) {
  const saving = baseline && shared
    ? Math.round((1 - shared.tokensEstimate / baseline.tokensEstimate) * 100)
    : null;
  const largest = Math.max(baseline?.tokensEstimate ?? 0, shared?.tokensEstimate ?? 0, 1);
  return (
    <section className="panel" aria-labelledby="comparison">
      <div className="panel-heading">
        <h2 id="comparison">Handoff comparison</h2>
        {saving !== null && <span className="delta">
          {saving === 0 ? "Same token estimate" : `${Math.abs(saving)}% ${saving > 0 ? "fewer" : "more"} estimated tokens`}
        </span>}
      </div>
      <table className="metrics">
        <caption className="sr-only">Measured results on the same repeat tickets</caption>
        <thead>
          <tr>
            <th scope="col">Metric</th>
            <th scope="col"><History size={16} aria-hidden="true" /> Baseline</th>
            <th scope="col"><Database size={16} aria-hidden="true" /> Shared context</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Input tokens <small>Estimate · chars / 4</small></th>
            {[baseline, shared].map((run, index) => (
              <td key={index}>
                <strong>{run ? integer.format(run.tokensEstimate) : "—"}</strong>
                {run && <div className="meter" aria-hidden="true">
                  <div className={index === 0 ? "bar baseline" : "bar shared"} style={{ width: `${run.tokensEstimate / largest * 100}%` }} />
                </div>}
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row">Resolution latency <small>Mean per ticket</small></th>
            {[baseline, shared].map((run, index) => <td key={index}>{run ? duration(run.latencyMs) : "—"}</td>)}
          </tr>
          <tr>
            <th scope="row">Correct resolutions <small>Exact fixture match</small></th>
            {[baseline, shared].map((run, index) => <td key={index}>{run ? `${run.correct} / ${run.outcomes.length}` : "—"}</td>)}
          </tr>
        </tbody>
      </table>
      <p className="panel-note">Baseline gives each Resolver the full prior shift. Shared context searches for a matching handoff.</p>
    </section>
  );
}

export default function Dashboard({ initialState }: { initialState: DemoState }) {
  const [state, setState] = useState(initialState);
  const [busy, setBusy] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [scenario, setScenario] = useState<Scenario>(initialState.runs.shared?.scenario ?? "standard");
  const [view, setView] = useState<RunMode>(initialState.runs.baseline && !initialState.runs.shared ? "baseline" : "shared");
  const [ticketId, setTicketId] = useState<string | null>(null);
  const [sourceId, setSourceId] = useState<string | null>(null);
  const { baseline, shared } = state.runs;
  const live = shared?.backend === "meko";
  const configured = state.configuredMode === "meko";
  const outcomes = state.runs[view]?.outcomes;
  const selected = outcomes?.find((outcome) => outcome.ticketId === ticketId) ?? outcomes?.[0];

  function openTicket(id: string) {
    setTicketId(id);
    setSourceId(null);
    if (window.matchMedia("(max-width: 860px)").matches) {
      const heading = document.getElementById("trace-heading");
      heading?.focus({ preventScroll: true });
      heading?.scrollIntoView({ block: "start" });
    }
  }

  async function run() {
    setBusy("Running comparison…");
    setStatus("");
    setError("");
    try {
      const result = await post<DemoState>("/api/run", { mode: "compare", scenario });
      setState(result);
      setView("shared");
      setTicketId(scenario === "missing-context" ? "SS-110" : null);
      setSourceId(null);
      setStatus("Comparison complete.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The comparison failed.");
    } finally {
      setBusy("");
    }
  }

  async function reset() {
    setBusy("Resetting…");
    setStatus("");
    setError("");
    try {
      setState(await post<DemoState>("/api/reset"));
      setScenario("standard");
      setView("shared");
      setTicketId(null);
      setSourceId(null);
      setStatus("Demo reset.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The reset failed.");
    } finally {
      setBusy("");
    }
  }

  return (
    <>
      <a href="#main" className="skip">Skip to comparison</a>
      <header className="topbar">
        <div className="frame masthead">
          <div className="wordmark"><span className="brand-icon"><Layers3 size={20} aria-hidden="true" /></span>SecondShift</div>
          <span className="top-label">Support operations</span>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="frame" aria-busy={Boolean(busy)}>
        <div className="intro">
          <div>
            <h1>Shift handoff</h1>
            <p>Compare how a fresh Resolver handles repeat support tickets with full history or shared memory.</p>
          </div>
          <div className="actions">
            <label className="sr-only" htmlFor="scenario">Comparison scenario</label>
            <select id="scenario" className="scenario" value={scenario} disabled={Boolean(busy)} onChange={(event) => setScenario(event.target.value as Scenario)}>
              <option value="standard">Standard handoff</option>
              <option value="missing-context">Missing context</option>
            </select>
            <button type="button" className="button secondary" onClick={reset} disabled={Boolean(busy) || (!baseline && !shared)} aria-busy={busy === "Resetting…"}>
              {busy === "Resetting…" ? <LoaderCircle className="spinner" size={16} aria-hidden="true" /> : <RotateCcw size={16} aria-hidden="true" />}
              {busy === "Resetting…" ? "Resetting…" : "Reset"}
            </button>
            <button type="button" className="button primary" onClick={run} disabled={Boolean(busy)} aria-busy={busy === "Running comparison…"}>
              {busy === "Running comparison…" ? <LoaderCircle className="spinner" size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
              {busy === "Running comparison…" ? "Running…" : "Run comparison"}
            </button>
          </div>
        </div>

        <div className={`mode-banner ${live ? "live" : ""}`}>
          <Database size={18} aria-hidden="true" />
          <strong>{live ? "Live Meko" : configured && !shared ? "Meko configured" : "In-memory fallback"}</strong>
          <span>{shared?.notice ?? (live ? "Shared mode queried Meko MCP — backend: meko, no fallback." : configured && !shared ? "Connection will be checked on the first shared run." : "Synthetic handoffs are stored in this server process — not Meko.")}</span>
          <span className="meko-flow" aria-label="Meko memory flow">
            <code>memory_add</code> handoffs <ArrowRight size={13} aria-hidden="true" /> <code>memory_search</code> retrieval <ArrowRight size={13} aria-hidden="true" /> cited memory IDs in trace
          </span>
        </div>

        <div className="workflow">
          <div><span>First shift</span><strong>{state.ticketCount - state.repeatCount} original tickets</strong></div>
          <ArrowRight size={18} aria-hidden="true" />
          <div><span>Second shift</span><strong>{state.repeatCount} repeat tickets</strong></div>
          <ArrowRight size={18} aria-hidden="true" />
          <div><span>Audit</span><strong>Exact resolution check</strong></div>
        </div>

        {busy ? (
          <div className="run-progress" role="status" aria-live="polite">
            <LoaderCircle className="spinner" size={20} aria-hidden="true" />
            <div>
              <strong>{busy}</strong>
              <span>Writing handoffs, searching shared memory, resolving repeat tickets…</span>
              <div className="progress-track" aria-hidden="true"><div className="progress-bar" /></div>
            </div>
          </div>
        ) : (
          <div className="feedback">
            <p role="status">{status}</p>
            {error && <p role="alert"><CircleAlert size={16} aria-hidden="true" /> {error}</p>}
          </div>
        )}

        <Summary baseline={baseline} shared={shared} />

        {shared?.scenario === "missing-context" && <p className="scenario-note">Missing-context scenario · The shared run withheld one prior handoff.</p>}
        <div className="review-grid">
          <section className="panel tickets" aria-labelledby="outcomes">
            <div className="panel-heading">
              <h2 id="outcomes">Repeat tickets</h2>
              {(baseline || shared) && <div className="switch" role="group" aria-label="Ticket run">
                {(["baseline", "shared"] as const).map((mode) => (
                  <button type="button" key={mode} aria-pressed={view === mode} disabled={!state.runs[mode]}
                    onClick={() => { setView(mode); setSourceId(null); }}>{mode === "baseline" ? "Baseline" : "Shared"}</button>
                ))}
              </div>}
            </div>
            {outcomes ? (
              <ul className="ticket-list" role="list">
                {outcomes.map((outcome) => (
                  <li key={outcome.ticketId}>
                    <button type="button" className="ticket-row" aria-pressed={outcome.ticketId === selected?.ticketId}
                      onClick={() => openTicket(outcome.ticketId)}>
                      <code>{outcome.ticketId}</code>
                      <span>{outcome.title}</span>
                      <span className={outcome.correct ? "correct" : "attention"}>
                        {outcome.correct ? <Check size={15} aria-hidden="true" /> : <CircleAlert size={15} aria-hidden="true" />}
                        {outcome.correct ? "Correct" : outcome.status === "missing-context" ? "Missing context" : "Mismatch"}
                      </span>
                      <ChevronRight className="ticket-arrow" size={16} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : <p className="empty">Run the comparison to see ticket outcomes.</p>}
          </section>
          <TraceInspector id={selected?.traceId ?? null} sourceId={sourceId} onSource={setSourceId} />
        </div>
      </main>
    </>
  );
}
