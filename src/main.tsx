import { Evidence } from "./Evidence";
import { experiment } from "./experiment";
import { Share, Shared } from "./Shared";
import { clean } from "./share";
import { Share2 } from "lucide-react";
import { Landing, Mission, Debugger } from "./Experience";
import { labProject, labs } from "./labs";
import { Route, Trophy } from "lucide-react";
import { useState, useEffect, useRef, useMemo } from "react";
import { createRoot } from "react-dom/client";
import {
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  Handle,
  Position,
  Background,
  applyNodeChanges,
  type Node,
} from "@xyflow/react";
import {
  Users,
  Network,
  Server,
  Database,
  Layers,
  Timer,
  Workflow,
  Boxes,
  Play,
  Pause,
  Undo2,
  Redo2,
  Plus,
  Minus,
  Maximize,
  ChevronDown,
  Download,
  Upload,
  Copy,
  Trash2,
  Activity,
  SlidersHorizontal,
  ChartNoAxesCombined,
  Pin,
  X,
  ArrowRight,
  Settings2,
  BookOpen,
  Power,
  RotateCcw,
  Check,
  LayoutGrid,
} from "lucide-react";
import {
  layout,
  unavailable,
  kinds,
  template,
  validate,
  unit,
  type Config,
  type Kind,
  type Project,
  type Result,
  type Unit,
} from "./engine";
import "@xyflow/react/dist/style.css";
import EngineWorker from "./worker?worker&inline";

import "./style.css";
const icons = {
  Traffic: Users,
  Balancer: Network,
  Server: Server,
  Cache: Layers,
  Database,
  Worker: Boxes,
  Queue: Workflow,
  Delay: Timer,
};
const colors = {
  Traffic: "#64e6cd",
  Balancer: "#a599ff",
  Server: "#72b5ff",
  Database: "#ffc578",
  Cache: "#ec93b8",
  Queue: "#f69179",
  Worker: "#84dfee",
  Delay: "#ccd4ed",
};
const uid = () => crypto.randomUUID();
const fmt = (v: number | null) =>
  v === null ? "N/A" : v.toLocaleString("en-US", { maximumFractionDigits: 1 });
const key = "circuit-v1";
function load() {
  try {
    const p = JSON.parse(localStorage.getItem(key) || "null");
    return clean(p);
  } catch {
    return template();
  }
}
function Block({
  data: d,
  selected,
}: {
  data: Config & { seen?: number; bad?: boolean; rate: number };
  selected: boolean;
}) {
  const Icon = icons[d.kind];
  return (
    <div
      className={
        "block " + (selected ? "chosen " : "") + (d.offline ? "down" : "")
      }
      style={{ "--accent": colors[d.kind] } as React.CSSProperties}
    >
      {d.kind !== "Traffic" && (
        <Handle type="target" position={Position.Left} />
      )}
      <div className="row">
        <span className="glyph">
          <Icon size={20} />
        </span>
        <b>{d.name}</b>
        <i className={d.bad || d.offline ? "bad" : ""} />
      </div>
      <div className="sub">
        {d.offline
          ? "Offline"
          : d.kind === "Traffic"
            ? fmt(d.rate) + " req/s"
            : d.kind === "Cache"
              ? d.capacity
                ? "LRU · " + d.capacity
                : d.hit + "% hit rate"
              : d.kind === "Database" && d.replicas
                ? d.replicas + " replicas"
                : d.kind === "Balancer"
                  ? d.policy
                  : d.workers + " × " + d.ms + " ms"}
        {d.seen !== undefined && <span>{fmt(d.seen)}/s</span>}
      </div>
      <Handle type="source" position={Position.Right} />
    </div>
  );
}
const types = { block: Block };
function Spark({ vals, color }: { vals: (number | null)[]; color: string }) {
  if (vals.includes(null)) {
    const max = Math.max(1, ...vals.map((x) => x ?? 0));
    return (
      <svg
        className="spark"
        viewBox="0 0 300 46"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d={vals
            .map((x, i) =>
              x === null
                ? ""
                : (vals[i - 1] == null ? "M" : "L") +
                  (i * 300) / Math.max(1, vals.length - 1) +
                  " " +
                  (43 - (39 * x) / max),
            )
            .join(" ")}
          fill="none"
          stroke={color}
          strokeWidth="2"
        />
      </svg>
    );
  }
  const max = Math.max(...vals.map((x) => x ?? 0), 1),
    pts = vals
      .map((v, i) =>
        [
          (i * 300) / Math.max(1, vals.length - 1),
          43 - (39 * (v ?? 0)) / max,
        ].join(","),
      )
      .join(" ");
  return (
    <svg className="spark" viewBox="0 0 300 46" preserveAspectRatio="none">
      <defs>
        <linearGradient id={"g" + color.slice(1)} x2="0" y2="1">
          <stop stopColor={color} stopOpacity=".26" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon
        points={"0,46 " + pts + " 300,46"}
        fill={"url(#g" + color.slice(1) + ")"}
      />
      <polyline
        fill="none"
        strokeWidth="1.8"
        vectorEffect="non-scaling-stroke"
        stroke={color}
        points={pts}
      />
    </svg>
  );
}
function Num({
  name,
  value,
  min = 1,
  max = 1000,
  onChange,
}: {
  name: string;
  value: number;
  min?: number;
  max?: number;
  onChange: (v: number) => void;
}) {
  return (
    <label>
      {name}
      <input
        key={value}
        type="number"
        min={min}
        max={max}
        defaultValue={value}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        onBlur={(e) => {
          const v = Math.max(min, Math.min(max, Math.round(+e.target.value)));
          e.target.value = String(v);
          if (v !== value) onChange(v);
        }}
      />
    </label>
  );
}
function save(value: unknown, name: string) {
  const a = document.createElement("a");
  a.download = name + ".json";
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function metrics(r: Result, p: Project) {
  return [
    r.completed / p.seconds,
    r.p95,
    (r.rejected * 100) / r.offered,
    Math.max(...Object.values(r.stats).map((s) => s.peak)),
  ];
}
function Studio({
  lab = -1,
  shared,
  field = false,
}: {
  lab?: number;
  shared?: Project;
  field?: boolean;
}) {
  const previousFocus = useRef<HTMLElement | null>(null);
  const [p, set] = useState(
      () => shared ?? (lab >= 0 ? labProject(lab) : load()),
    ),
    [sel, select] = useState<string>(labs[lab]?.node ?? "0"),
    [edge, choose] = useState(""),
    [dialog, show] = useState(""),
    [notice, say] = useState(""),
    [playing, play] = useState(false),
    [tick, time] = useState(0),
    [speed, pace] = useState(2),
    [error, fail] = useState(""),
    [saved, mark] = useState(true);
  const [result, report] = useState<Result>(),
    [baseline, pin] = useState<{ p: Project; r: Result }>();
  const [library, store] = useState<Project[]>(() => {
    try {
      const list = JSON.parse(localStorage.getItem("circuit-library") || "[]");
      return list.map(clean);
    } catch {
      return [];
    }
  });
  function archive(items: Project[]) {
    try {
      localStorage.setItem("circuit-library", JSON.stringify(items));
      store(items);
      say("Local library updated");
    } catch {
      say("Storage full. Export a JSON file instead.");
    }
  }
  const before = useRef<Project[]>([]),
    after = useRef<Project[]>([]),
    flow = useReactFlow(),
    upload = useRef<HTMLInputElement>(null);
  const [nodes, draw] = useState<Node[]>([]);
  const at = Math.max(0, Math.ceil(tick) - 1),
    reading = tick > 0 && tick < p.seconds;
  const active = p.nodes.find((n) => n.id === sel),
    d = active?.data;
  const config = useMemo(
    () =>
      JSON.stringify({
        ...p,
        nodes: p.nodes.map((n) => ({ ...n, position: { x: 0, y: 0 } })),
      }),
    [p],
  );
  function fit() {
    setTimeout(() => flow.fitView({ padding: 0.13, duration: 230 }), 80);
  }
  function change(next: Project, zoom = false) {
    try {
      validate(next, false);
    } catch (e) {
      say(String(e));
      return;
    }
    before.current = [...before.current.slice(-48), p];
    after.current = [];
    set(next);
    if (zoom) fit();
  }
  function history(back: boolean) {
    const [a, b] = back ? [before, after] : [after, before],
      q = a.current.pop();
    if (q) {
      b.current.push(p);
      set(q);
      fit();
    }
  }
  function patch(data: Partial<Config>) {
    change({
      ...p,
      nodes: p.nodes.map((n) =>
        n.id === sel ? { ...n, data: { ...n.data, ...data } } : n,
      ),
    });
  }
  function pick(id: string) {
    choose("");
    select(id);
  }
  function add(k: Kind, pos?: { x: number; y: number }, copy?: Unit) {
    const at = pos || {
      x: Math.max(0, ...p.nodes.map((n) => n.position.x)) + 220,
      y: 100,
    };
    const n = unit(k, at.x, at.y, uid());
    if (copy)
      n.data = { ...copy.data, name: copy.data.name.slice(0, 12) + " copy" };
    change({ ...p, nodes: [...p.nodes, n] }, !pos);
    pick(n.id);
  }
  function remove() {
    if (edge) change({ ...p, edges: p.edges.filter((e) => e.id !== edge) });
    else if (active && d?.kind !== "Traffic")
      change({
        ...p,
        nodes: p.nodes.filter((n) => n.id !== sel),
        edges: p.edges.filter((e) => e.source !== sel && e.target !== sel),
      });
    pick("");
  }
  useEffect(() => {
    if (!notice) return;
    const i = setTimeout(() => say(""), 3400);
    return () => clearTimeout(i);
  }, [notice]);
  useEffect(() => {
    try {
      if (lab < 0 && !shared) localStorage.setItem(key, JSON.stringify(p));
      mark(true);
    } catch {
      mark(false);
    }
  }, [p]);
  useEffect(() => {
    play(false);
    time(0);
    report(undefined);
    fail("");
    const worker = new EngineWorker();
    worker.onmessage = (e) => {
      report(e.data.result);
      fail(e.data.error || "");
      worker.terminate();
    };
    worker.onerror = () => fail("Simulation failed. Try a smaller scenario.");
    const delay = setTimeout(() => worker.postMessage(JSON.parse(config)), 65);
    return () => {
      clearTimeout(delay);
      worker.terminate();
    };
  }, [config]);
  useEffect(() => {
    draw((old) =>
      p.nodes.map((n) => ({
        ...old.find((o) => o.id === n.id),
        ...n,
        type: "block",
        selected: n.id === sel,
        data: {
          ...n.data,
          rate: p.rate,
          offline: reading ? unavailable(n.data, at) : n.data.offline,
          seen:
            reading && n.data.kind !== "Traffic"
              ? result?.stats[n.id]?.visits[at]
              : undefined,
          bad: !!result?.stats[n.id]?.rejected,
        },
      })),
    );
  }, [p, sel, result, reading, at]);
  useEffect(() => {
    if (!playing) return;
    const i = setInterval(
      () => time((t) => Math.min(p.seconds, t + speed / 10)),
      100,
    );
    return () => clearInterval(i);
  }, [playing, p.seconds, speed]);
  useEffect(() => {
    if (tick >= p.seconds) play(false);
  }, [tick, p.seconds]);
  useEffect(() => {
    const keydown = (e: KeyboardEvent) => {
      if (e.key === "Escape") show("");
      if (
        dialog ||
        /INPUT|SELECT|TEXTAREA/.test((e.target as HTMLElement).tagName)
      )
        return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        history(!e.shiftKey);
      }
      if (e.key === "Delete" || e.key === "Backspace") remove();
    };
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  });

  useEffect(() => {
    if (!dialog) {
      previousFocus.current?.focus({ preventScroll: true });
      return;
    }
    previousFocus.current = document.activeElement as HTMLElement;
    document.querySelector<HTMLElement>('[aria-label="Close dialog"]')?.focus();
  }, [dialog]);
  const stats = result?.stats[sel],
    values = result ? metrics(result, p) : [],
    labels = ["Throughput", "P95 latency", "Rejections", "Peak queue"],
    units = ["req/s", "ms", "%", "req"];
  const pinned = baseline ? metrics(baseline.r, baseline.p) : [];
  function scenario(i: number) {
    change(template(i), true);
    pick("0");
    show("");
  }
  return (
    <div className={"app " + (playing ? "running" : "")}>
      <header>
        <a href="#home" className="logo" aria-label="Circuit home">
          <svg width="31" height="31" viewBox="0 0 32 32">
            <path
              d="M26 9L16 3 4 10v13l12 7 10-6M25 15l-9-5-6 4v6l6 3 9-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
          </svg>
          Circuit
        </a>
        <button className="project" onClick={() => show("Projects")}>
          {p.name}
          <ChevronDown />
        </button>
        <small className="saved">
          {saved ? (
            <>
              <Check />{" "}
              {shared
                ? field
                  ? "Field test"
                  : "Shared copy"
                : lab >= 0
                  ? "Practice mode"
                  : "Saved locally"}
            </>
          ) : (
            "Storage unavailable"
          )}
        </small>
        <div className="spacer" />
        <button
          title="Undo"
          onClick={() => history(true)}
          disabled={!before.current.length}
        >
          <Undo2 />
        </button>
        <button
          title="Redo"
          disabled={!after.current.length}
          onClick={() => history(false)}
        >
          <Redo2 />
        </button>
        <a className="lablink" title="Challenges" href="#labs">
          <Trophy size={17} />
        </a>
        <button
          aria-label="Share"
          title="Share architecture"
          onClick={() => show("Share architecture")}
        >
          <Share2 />
        </button>
        <button title="Guide" onClick={() => show("Guide")}>
          <BookOpen />
        </button>
        <button className="outline" onClick={() => save(p, "circuit-project")}>
          <Download /> Export
        </button>
        <button
          className="primary"
          disabled={!result}
          onClick={() => {
            if (tick >= p.seconds) time(0);
            play(!playing);
          }}
        >
          {playing ? <Pause /> : <Play fill="currentColor" />}
          {playing ? "Pause" : reading ? "Resume" : "Run simulation"}
        </button>
      </header>
      <main>
        <aside className="library">
          <h3>
            <Boxes /> Components
          </h3>
          {kinds.slice(1).map((k, i) => (
            <div key={k}>
              {[0, 2, 4, 6].includes(i) && (
                <h5>
                  {["Compute", "Storage", "Processing", "Network"][i / 2]}
                </h5>
              )}
              <button
                draggable
                onDragStart={(e) => e.dataTransfer.setData("circuit", k)}
                onClick={() => add(k)}
              >
                <span className="glyph" style={{ color: colors[k] }}>
                  {(() => {
                    const Icon = icons[k];
                    return <Icon />;
                  })()}
                </span>
                {k === "Server"
                  ? "API server"
                  : k === "Balancer"
                    ? "Balancer"
                    : k}
                <Plus size={14} />
              </button>
            </div>
          ))}
          <div className="spacer" />
          <button className="muted" onClick={() => show("Projects")}>
            <Layers /> Templates
          </button>
        </aside>
        <section className="stage">
          <div
            className="canvas"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const k = e.dataTransfer.getData("circuit") as Kind;
              if (kinds.includes(k))
                add(
                  k,
                  flow.screenToFlowPosition({ x: e.clientX, y: e.clientY }),
                );
            }}
          >
            <ReactFlow
              colorMode="dark"
              nodes={nodes}
              nodeTypes={types}
              edges={p.edges.map((e) => ({
                ...e,
                selected: e.id === edge,
                animated: playing && !!result?.routesBySecond[e.id]?.[at],
                style: {
                  stroke: e.id === edge ? "#fafafa" : "#53cbb5",
                  strokeWidth:
                    playing && result?.routesBySecond[e.id]?.[at] ? 3 : 2,
                  opacity:
                    reading && !result?.routesBySecond[e.id]?.[at] ? 0.25 : 1,
                },
              }))}
              fitView
              fitViewOptions={{ padding: 0.13 }}
              minZoom={0.24}
              maxZoom={2}
              deleteKeyCode={null}
              onNodesChange={(changes) =>
                draw((ns) => applyNodeChanges(changes, ns))
              }
              onNodeDragStop={(_, n, group) =>
                change({
                  ...p,
                  nodes: p.nodes.map((u) => {
                    const updated =
                      group.find((m) => m.id === u.id) ??
                      (n.id === u.id ? n : null);
                    return updated ? { ...u, position: updated.position } : u;
                  }),
                })
              }
              onNodeClick={(_, n) => pick(n.id)}
              onPaneClick={() => pick("")}
              onEdgeClick={(_, e) => {
                select("");
                choose(e.id);
              }}
              onConnect={(c) =>
                change({
                  ...p,
                  edges: [
                    ...p.edges,
                    { id: uid(), source: c.source, target: c.target },
                  ],
                })
              }
            >
              <Background gap={19} color="#303a47" size={1.1} />
            </ReactFlow>
            <div className="badge">
              <i />{" "}
              {playing
                ? "Replaying"
                : reading
                  ? "Paused"
                  : result
                    ? "Simulation ready"
                    : "Editor"}{" "}
              <em /> {p.nodes.length} nodes{" "}
              {shared && (
                <a
                  style={{ pointerEvents: "auto", color: "var(--mint)" }}
                  href={field ? "#evidence" : "#studio"}
                >
                  {field ? "← Field test" : "Shared copy · exit ↗"}
                </a>
              )}
            </div>
            <div className="tools">
              <button
                title="Auto layout"
                onClick={() => change(layout(p), true)}
              >
                <LayoutGrid />
              </button>
              <button onClick={() => flow.zoomOut()} title="Zoom out">
                <Minus />
              </button>
              <button title="Fit canvas" onClick={fit}>
                <Maximize />
              </button>
              <button title="Zoom in" onClick={() => flow.zoomIn()}>
                <Plus />
              </button>
            </div>
            {error && <div className="msg">{error.replace("Error: ", "")}</div>}
          </div>
          <div className="timeline">
            <button
              onClick={() => {
                play(false);
                time(0);
              }}
              title="Reset playback"
            >
              <RotateCcw />
            </button>
            <small>{tick.toFixed(1)}s</small>
            <input
              aria-label="Replay timeline"
              type="range"
              max={p.seconds}
              step=".1"
              value={tick}
              onChange={(e) => {
                play(false);
                time(+e.target.value);
              }}
            />
            <small>{p.seconds}s</small>
            <button
              onClick={() =>
                pace(speed === 10 ? 1 : speed === 1 ? 2 : speed === 2 ? 5 : 10)
              }
            >
              {speed}×
            </button>
          </div>
        </section>
        <aside className="inspector">
          <h3>
            <SlidersHorizontal /> Inspector <div className="spacer" />
            <button
              title="Workload settings"
              onClick={() =>
                pick(p.nodes.find((n) => n.data.kind === "Traffic")!.id)
              }
            >
              <Settings2 />
            </button>
          </h3>
          {lab >= 0 && (
            <Mission
              i={lab}
              p={p}
              r={result}
              reset={() => {
                change(labProject(lab), true);
                pick(labs[lab].node);
              }}
            />
          )}
          <details className="connections">
            <summary>Components & links</summary>
            <label>
              Select
              <select
                aria-label="Select component"
                value={sel}
                onChange={(e) => pick(e.target.value)}
              >
                <option value="">Choose</option>
                {p.nodes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.data.name}
                  </option>
                ))}
              </select>
            </label>
            {active && (
              <>
                <label>
                  Link to
                  <select
                    aria-label="Link to"
                    value=""
                    onChange={(e) => {
                      if (e.target.value)
                        change({
                          ...p,
                          edges: [
                            ...p.edges,
                            { id: uid(), source: sel, target: e.target.value },
                          ],
                        });
                    }}
                  >
                    <option value="">Choose</option>
                    {p.nodes
                      .filter(
                        (n) =>
                          n.id !== sel &&
                          n.data.kind !== "Traffic" &&
                          !p.edges.some(
                            (e) => e.source === sel && e.target === n.id,
                          ),
                      )
                      .map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.data.name}
                        </option>
                      ))}
                  </select>
                </label>
                {p.edges
                  .filter((e) => e.source === sel)
                  .map((link) => (
                    <button
                      key={link.id}
                      onClick={() =>
                        change({
                          ...p,
                          edges: p.edges.filter((e) => e.id !== link.id),
                        })
                      }
                    >
                      <X /> Unlink{" "}
                      {p.nodes.find((n) => n.id === link.target)?.data.name}
                    </button>
                  ))}
              </>
            )}
          </details>
          {edge ? (
            <button onClick={remove}>
              <Trash2 /> Remove link
            </button>
          ) : !active || !d ? (
            <p>
              Select a component to configure it. Drag between ports to connect
              components.
            </p>
          ) : (
            <>
              <h5>{d.kind === "Traffic" ? "Workload" : d.kind}</h5>
              <input
                className="name"
                aria-label="Component name"
                key={sel + d.name}
                defaultValue={d.name}
                maxLength={18}
                onBlur={(e) => {
                  if (e.target.value.trim())
                    patch({ name: e.target.value.trim() });
                }}
              />
              {d.kind === "Traffic" ? (
                <>
                  <Num
                    name="Requests / sec"
                    value={p.rate}
                    max={2000}
                    onChange={(rate) => change({ ...p, rate })}
                  />
                  <input
                    aria-label="Request rate"
                    type="range"
                    min="1"
                    max="2000"
                    value={p.rate}
                    onChange={(e) => change({ ...p, rate: +e.target.value })}
                  />
                  <label>
                    Pattern
                    <select
                      value={p.pattern}
                      onChange={(e) =>
                        change({ ...p, pattern: e.target.value })
                      }
                    >
                      {["Constant", "Wave", "Spike", "Ramp"].map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  </label>
                  <Num
                    name="Writes (%)"
                    min={0}
                    max={100}
                    value={p.writes ?? 0}
                    onChange={(writes) => change({ ...p, writes })}
                  />
                  <Num
                    name="Duration (s)"
                    max={120}
                    value={p.seconds}
                    onChange={(seconds) => change({ ...p, seconds })}
                  />
                  <Num
                    name="Timeout (ms)"
                    max={60000}
                    value={p.timeout}
                    onChange={(timeout) => change({ ...p, timeout })}
                  />
                  <Num
                    name="Random seed"
                    min={0}
                    max={999999}
                    value={p.seed}
                    onChange={(seed) => change({ ...p, seed })}
                  />
                  <h5>Scenario</h5>
                  <p>
                    Try a traffic spike, then add database workers. Pin a run to
                    compare both outcomes.
                  </p>
                </>
              ) : (
                <>
                  <Num
                    name="Service (ms)"
                    value={d.ms}
                    onChange={(ms) => patch({ ms })}
                  />
                  <Num
                    name="Workers"
                    max={128}
                    value={d.workers}
                    onChange={(workers) => patch({ workers })}
                  />
                  <Num
                    name="Queue limit"
                    min={0}
                    max={5000}
                    value={d.limit}
                    onChange={(limit) => patch({ limit })}
                  />
                  {d.kind === "Cache" && (
                    <>
                      <Num
                        name="LRU entries"
                        min={0}
                        max={512}
                        value={d.capacity ?? 0}
                        onChange={(capacity) => patch({ capacity })}
                      />
                      {d.capacity ? (
                        <Num
                          name="TTL (ms)"
                          max={60000}
                          value={d.ttl ?? 5000}
                          onChange={(ttl) => patch({ ttl })}
                        />
                      ) : (
                        <Num
                          name="Hit rate (%)"
                          min={0}
                          max={100}
                          value={d.hit}
                          onChange={(hit) => patch({ hit })}
                        />
                      )}
                      <p>
                        Zero entries uses a fixed hit probability. Set a
                        capacity for key-based caching.
                      </p>
                    </>
                  )}
                  {d.kind === "Database" && (
                    <>
                      <Num
                        name="Replicas"
                        min={0}
                        max={6}
                        value={d.replicas ?? 0}
                        onChange={(replicas) => patch({ replicas })}
                      />
                      {!!d.replicas && (
                        <>
                          <Num
                            name="Lag (ms)"
                            min={0}
                            max={5000}
                            value={d.lag ?? 0}
                            onChange={(lag) => patch({ lag })}
                          />
                          <p>
                            Reads rotate across replicas. Each has its own
                            worker pool and queue. Writes use the primary.
                          </p>
                        </>
                      )}
                    </>
                  )}
                  <label>
                    Routing
                    <select
                      value={d.policy}
                      onChange={(e) => patch({ policy: e.target.value })}
                    >
                      {["Round robin", "Random", "Least busy"].map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  </label>
                  <details>
                    <summary>Failure schedule</summary>
                    <Num
                      name="Fail at (s)"
                      value={d.fail}
                      min={0}
                      max={120}
                      onChange={(fail) => patch({ fail })}
                    />
                    <Num
                      name="Restore (s)"
                      value={d.recover}
                      min={0}
                      max={120}
                      onChange={(recover) => patch({ recover })}
                    />
                    <p>Zero disables the event. Restore must follow failure.</p>
                  </details>
                  <button
                    className="outline danger"
                    onClick={() => patch({ offline: !d.offline })}
                  >
                    <Power />
                    {d.offline ? "Bring online" : "Take offline"}
                  </button>
                  <div className="row">
                    <button onClick={() => add(d.kind, undefined, active)}>
                      <Copy /> Copy
                    </button>
                    <button onClick={remove}>
                      <Trash2 /> Delete
                    </button>
                  </div>
                  {stats && (
                    <p>
                      {fmt(stats.seen)} visits · {fmt(stats.rejected)} rejected
                      · {stats.peak} peak waiting
                    </p>
                  )}
                </>
              )}
            </>
          )}
        </aside>
      </main>
      <footer>
        <div className="row">
          <h3>
            <Activity /> {reading ? "Second " + (at + 1) : "Run overview"}
          </h3>
          <div className="spacer" />
          <button disabled={!result} onClick={() => show("Request traces")}>
            <Route /> Traces
          </button>
          <button
            disabled={!result}
            onClick={() => {
              if (result) {
                pin({ p, r: result });
                say("Baseline pinned for this session");
              }
            }}
          >
            <Pin />
            {baseline ? "Replace baseline" : "Pin baseline"}
          </button>
          <button
            className="outline"
            disabled={!result}
            onClick={() => show("Run report")}
          >
            <ChartNoAxesCombined />
            {baseline ? "Compare" : "Report"}
            <ArrowRight />
          </button>
        </div>
        <div className="metrics">
          {labels.map((name, i) => (
            <div key={name}>
              <small>{name}</small>
              <strong>
                {result
                  ? i === 1 &&
                    (reading ? !result.series[at][0] : !result.completed)
                    ? "—"
                    : fmt(reading ? result.series[at][i] : values[i])
                  : "—"}{" "}
                <small>{units[i]}</small>
              </strong>
              <Spark
                vals={
                  result?.series
                    .slice(0, reading ? at + 1 : undefined)
                    .map((s) => s[i]) || [0, 0]
                }
                color={["#61ebcc", "#9d99ff", "#ff937d", "#66baff"][i]}
              />
            </div>
          ))}
        </div>
      </footer>
      {notice && <div role="status">{notice}</div>}
      {dialog && (
        <div className="veil" onClick={() => show("")}>
          <article
            role="dialog"
            aria-modal="true"
            onKeyDown={(e) => {
              if (e.key !== "Tab") return;
              const focusable = Array.from(
                e.currentTarget.querySelectorAll<HTMLElement>(
                  "a[href],button:not(:disabled),input:not([hidden]),select,summary",
                ),
              );
              const a = focusable[0],
                b = focusable.at(-1);
              if (e.shiftKey && document.activeElement === a) {
                e.preventDefault();
                b?.focus();
              } else if (!e.shiftKey && document.activeElement === b) {
                e.preventDefault();
                a.focus();
              }
            }}
            aria-label={dialog}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="row">
              <h2>{dialog}</h2>
              <div className="spacer" />
              <button aria-label="Close dialog" onClick={() => show("")}>
                <X />
              </button>
            </div>
            {dialog === "Share architecture" ? (
              <Share p={p} />
            ) : dialog === "Request traces" && result ? (
              <Debugger r={result} />
            ) : dialog === "Projects" ? (
              <>
                <input
                  aria-label="Project name"
                  className="name"
                  defaultValue={p.name}
                  maxLength={36}
                  onBlur={(e) => {
                    if (e.target.value.trim())
                      change({ ...p, name: e.target.value.trim() });
                  }}
                />
                <p>
                  Circuit autosaves your current workspace in this browser. Save
                  a snapshot to revisit it later.
                </p>
                <button
                  className="outline"
                  onClick={() => archive([p, ...library])}
                >
                  <Plus /> Save snapshot
                </button>
                {library.length > 0 && <h5>Local snapshots</h5>}
                {library.map((item, i) => (
                  <div className="row" key={i}>
                    <button
                      className="option"
                      onClick={() => {
                        change(item, true);
                        pick("");
                        show("");
                      }}
                    >
                      {item.name} · {item.nodes.length} nodes
                    </button>
                    <button
                      title="Delete snapshot"
                      onClick={() => {
                        if (confirm("Remove this local snapshot?"))
                          archive(library.filter((_, j) => i !== j));
                      }}
                    >
                      <Trash2 />
                    </button>
                  </div>
                ))}
                <button onClick={() => save(p, "circuit-project")}>
                  <Download />
                  Export current project
                </button>
                <h5>Templates</h5>
                {["Pathways · Catalog", "Job pipeline", "Blank canvas"].map(
                  (t, i) => (
                    <button
                      className="option"
                      key={t}
                      onClick={() => scenario(i)}
                    >
                      {t}
                      <ArrowRight />
                    </button>
                  ),
                )}
                <input
                  hidden
                  type="file"
                  accept=".json"
                  ref={upload}
                  onChange={async (e) => {
                    try {
                      const f = e.target.files![0];
                      if (f.size > 150000) throw Error();
                      const data = clean(JSON.parse(await f.text()));
                      validate(data, false);
                      change(data, true);
                      pick("");
                      show("");
                    } catch {
                      say("Unsupported project file");
                    }
                  }}
                />
                <button onClick={() => upload.current?.click()}>
                  <Upload />
                  Import JSON
                </button>
              </>
            ) : dialog === "Guide" ? (
              <>
                <p>
                  Drag a component onto the canvas or click to add it. Connect
                  right ports to left ports. Select links to remove them. The
                  single traffic source controls the scenario.
                </p>
                <p>
                  Every edit calculates a fresh run. Run simulation replays its
                  metrics by arrival second. The moving lines illustrate routes.
                  Node counts show visits per second. Amber means the component
                  rejected requests during the run. Results include requests
                  that drain after the final second.
                </p>
                <p>
                  Each node has parallel workers, fixed service time and a
                  bounded FIFO queue. Balancers and queues skip offline
                  destinations. Each request follows one branch. The queue
                  models a finite dispatch stage with its own service rate. The
                  delay node models a bounded network hop. Cache hits finish
                  early. Already accepted jobs finish during an outage. Timeouts
                  count as rejected but work continues.
                </p>
                <p>
                  Wave varies around the rate. Spike doubles it for the middle
                  fifth. Ramp starts at 10%. These educational estimates use
                  virtual traffic only.
                </p>
              </>
            ) : (
              result && (
                <>
                  {baseline && (
                    <p>
                      Pinned · {baseline.p.name} · {baseline.p.rate} req/s ·{" "}
                      {baseline.p.pattern} · {baseline.p.seconds}s
                    </p>
                  )}
                  {baseline &&
                    (
                      [
                        "rate",
                        "seconds",
                        "pattern",
                        "seed",
                        "timeout",
                        "writes",
                      ] as const
                    ).some((k) => p[k] !== baseline.p[k]) && (
                      <p className="warn">
                        Workload settings differ. Match them for a controlled
                        comparison.
                      </p>
                    )}
                  <p>
                    {fmt(result.completed)} completed of {fmt(result.offered)} ·{" "}
                    {fmt(result.timeouts)} timed out. P50 {fmt(result.p50)} ·
                    P99 {fmt(result.p99)} (ms)
                  </p>
                  <table>
                    <thead>
                      <tr>
                        <th>Metric</th>
                        {baseline && <th>Pinned</th>}
                        <th>Current</th>
                      </tr>
                    </thead>
                    <tbody>
                      {labels.map((l, i) => (
                        <tr key={l}>
                          <td>
                            {l} ({units[i]})
                          </td>
                          {baseline && <td>{fmt(pinned[i])}</td>}
                          <td>{fmt(values[i])}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <h5>Component pressure</h5>
                  {p.nodes.map((n) => {
                    const s = result.stats[n.id];
                    return (
                      <p key={n.id}>
                        {n.data.name} · {fmt(s.seen)} visits · {s.peak} waiting
                        at peak · {fmt(s.rejected)} rejected
                        {n.data.kind === "Cache"
                          ? " · " +
                            s.hits +
                            " hits · " +
                            s.evictions +
                            " evictions · " +
                            s.expired +
                            " expired"
                          : n.data.kind === "Database"
                            ? " · " +
                              s.writes +
                              " writes · " +
                              s.replicaReads +
                              " replica reads · " +
                              s.stale +
                              " stale"
                            : ""}
                      </p>
                    );
                  })}
                  <p>
                    {result.rejected
                      ? "Inspect failed routes and saturated queues. Increase worker capacity on congested nodes and repeat the same workload."
                      : "All requests completed. Try a spike or take one API offline."}
                  </p>
                  <button
                    className="primary"
                    onClick={() =>
                      save({ project: p, result, baseline }, "circuit-report")
                    }
                  >
                    <Download /> Export report
                  </button>
                </>
              )
            )}
          </article>
        </div>
      )}
    </div>
  );
}
function App() {
  const [page, go] = useState(location.hash);
  useEffect(() => {
    const f = () => go(location.hash);
    addEventListener("hashchange", f);
    f();
    return () => removeEventListener("hashchange", f);
  }, []);
  useEffect(() => {
    if (page === "#labs") document.getElementById("courses")?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [page]);
  const lab = /^#lab[012]$/.test(page) ? Number(page.slice(-1)) : -1;
  if (page === "#evidence") return <Evidence />;
  const match = /^#experiment([0-3])-([1-3]\d|40)$/.exec(page);
  if (match)
    return (
      <ReactFlowProvider key={page}>
        <Studio field shared={experiment(+match[1], +match[2])} />
      </ReactFlowProvider>
    );
  if (page.startsWith("#v1="))
    return (
      <Shared
        key={page}
        token={page.slice(4)}
        render={(shared) => (
          <ReactFlowProvider>
            <Studio shared={shared} />
          </ReactFlowProvider>
        )}
      />
    );
  return page === "#studio" || lab >= 0 ? (
    <ReactFlowProvider key={page}>
      <Studio lab={lab} />
    </ReactFlowProvider>
  ) : (
    <Landing />
  );
}
createRoot(document.getElementById("root")!).render(<App />);
