import { useState, useMemo } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Power,
  CheckCircle2,
  RotateCcw,
  FlaskConical,
  Search,
  ChevronRight,
} from "lucide-react";
import { simulate, template, type Result, type Project } from "./engine";
import { grade, labs } from "./labs";
import "./experience.css";
export function Landing() {
  const [down, toggle] = useState(false);
  const r = useMemo(() => {
    const p = template();
    p.nodes[3].data.offline = down;
    return simulate(p);
  }, [down]);
  const paths = [
    "M87 151H185",
    "M185 151C250 151 230 62 310 62",
    "M185 151C250 151 230 240 310 240",
    "M310 62C392 62 370 151 447 151",
    "M310 240C392 240 370 151 447 151",
    "M447 151H560",
  ];
  return (
    <div className="home">
      <nav>
        <b>
          <img
            src={
              document.querySelector<HTMLLinkElement>("link[rel=icon]")?.href
            }
            width="32"
            alt=""
          />
          Circuit
        </b>
        <span />
        <a href="#evidence">Field test</a>
        <a href="#labs">Challenges</a>
        <a href="#studio">
          Studio <ArrowUpRight size={16} />
        </a>
      </nav>
      <div className="intro">
        <section>
          <div className="eyeline">
            <i /> SYSTEM DESIGN PLAYGROUND
          </div>
          <h1>
            Build a system.
            <br />
            <em>Break it safely.</em>
          </h1>
          <p>
            Sketch a backend, send virtual traffic through it and follow a
            single request from arrival to failure.
          </p>
          <a className="launch" href="#studio">
            Open studio <ArrowRight size={20} />
          </a>
          <small>Free · Runs in your browser · No sign-in</small>
        </section>
        <section className={"demo " + (down ? "outage" : "")}>
          <div className="row">
            <span className="eyeline">01 / CATALOG TRAFFIC</span>
            <div className="spacer" />
            <i className={down ? "bad" : ""} />
            {down ? "Degraded" : "Healthy"}
          </div>
          <svg
            className="topology"
            viewBox="0 0 640 302"
            aria-label="Two API servers connected to cache and database"
            role="img"
          >
            {paths.map((path, i) => (
              <g key={path} opacity={down && (i === 2 || i === 4) ? 0.12 : 1}>
                <path fill="none" stroke="#4b7979" strokeWidth={2} d={path} />
                <path
                  className="packet"
                  d={path}
                  stroke="#72f3d1"
                  strokeWidth="4"
                  strokeLinecap="round"
                  fill="none"
                />
              </g>
            ))}
            {["Users", "Router", "API 01", "API 02", "Cache", "SQL"].map(
              (name, i) => (
                <g
                  key={i}
                  transform={
                    "translate(" +
                    [54, 176, 310, 310, 447, 574][i] +
                    "," +
                    [151, 151, 62, 240, 151, 151][i] +
                    ")"
                  }
                >
                  <rect
                    x="-47"
                    y="-26"
                    width="94"
                    height="52"
                    fill="#182531"
                    stroke={i === 3 && down ? "#fa947b" : "#42596a"}
                    rx="13"
                  />
                  <text
                    fill={i === 3 && down ? "#fa947b" : "white"}
                    fontSize="18"
                    textAnchor="middle"
                    y="6"
                  >
                    {name}
                  </text>
                  <circle
                    cx="38"
                    cy="-18"
                    r="3"
                    fill={i === 3 && down ? "#fa947b" : "#72f3d1"}
                  />
                </g>
              ),
            )}
          </svg>
          <div className="numbers">
            {["Completed", "P95 latency", "Rejected"].map((k, i) => (
              <div key={k}>
                {k}
                <strong>
                  {
                    [
                      r.completed.toLocaleString("en-US"),
                      r.p95 + " ms",
                      r.rejected.toLocaleString("en-US"),
                    ][i]
                  }
                </strong>
              </div>
            ))}
          </div>
          <button onClick={() => toggle(!down)}>
            <Power />
            {down ? "Restore API 02" : "Take API 02 offline"}
          </button>
        </section>
      </div>
      <a className="research" href="#evidence">
        <div>
          <div className="eyeline">MODEL VS. POSTGRESQL</div>
          <h2>What changes when the database is real?</h2>
          <p>Explore 12 measured trials and adjust the model’s assumptions.</p>
        </div>
        <ArrowUpRight />
      </a>
      <section className="courses" id="courses">
        <div className="eyeline">GUIDED CHALLENGES / 03</div>
        <h2>What would you change?</h2>
        <div>
          {labs.map((l, i) => (
            <a key={i} href={"#lab" + i}>
              <div className="eyeline">
                0{i + 1} / {["FAILOVER", "CACHING", "REPLICATION"][i]}{" "}
                <ArrowUpRight />
              </div>
              <h3>{l.name}</h3>
              <p>{l.task}</p>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
export function Mission({
  i,
  p,
  r,
  reset,
}: {
  i: number;
  p: Project;
  r?: Result;
  reset: () => void;
}) {
  const status = r ? grade(i, p, r) : "Waiting for a valid run";
  return (
    <div className="mission">
      <b>
        <FlaskConical size={15} /> {labs[i].name}
      </b>
      <p>{labs[i].task}</p>
      <div>
        {status === "Solved" ? (
          <>
            <CheckCircle2 size={15} /> Solved · p95 {r?.p95} ms
          </>
        ) : (
          status
        )}
      </div>
      <details>
        <summary>Hint</summary>
        {labs[i].hint}
      </details>
      <button onClick={reset}>
        <RotateCcw /> Reset lab
      </button>
      <a href="#labs">All challenges ↗</a>
    </div>
  );
}
export function Debugger({ r }: { r: Result }) {
  const [filter, setFilter] = useState("All"),
    [search, setSearch] = useState(""),
    [id, setId] = useState(0);
  const list = r.traces.filter(
    (t) =>
      (filter === "All" || t.status === filter) &&
      String(t.id).includes(search),
  );
  const current = list.find((t) => t.id === id) || list[0];
  return (
    <div className="debug">
      <p>
        Up to eight sampled arrivals per second. Times are relative to each
        request’s arrival.
      </p>
      <div className="row">
        <Search size={16} />
        <input
          className="name"
          type="search"
          placeholder="Request ID"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          aria-label="Outcome"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          {["All", "Completed", "Rejected", "Timeout", "Stale"].map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
      </div>
      {current ? (
        <div className="paths">
          <div>
            {list.map((t) => (
              <button
                className={current === t ? "focus" : ""}
                key={t.id}
                onClick={() => setId(t.id)}
              >
                #{t.id} · {t.status}
                <ChevronRight />
              </button>
            ))}
          </div>
          <section>
            <h3>
              #{current.id} · {current.write ? "Write" : "Read"} key{" "}
              {current.key}
            </h3>
            <small>Started at {(current.start / 1000).toFixed(3)} s</small>
            {current.steps.map((s, i) => (
              <div key={i}>
                <code>+{s.at} ms</code> {s.event}
              </div>
            ))}
          </section>
        </div>
      ) : (
        <p>No sampled requests match.</p>
      )}
    </div>
  );
}
