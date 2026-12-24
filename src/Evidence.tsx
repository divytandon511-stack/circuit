import { useState } from "react";
import { ArrowLeft, ArrowUpRight, Download } from "lucide-react";
import measurements from "./measurements.json";
import { experiment } from "./experiment";
import { simulate } from "./engine";
import "./evidence.css";
const median = (values: number[]) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const { rows, service } = measurements;
export function Evidence() {
  const [idx, choose] = useState(2),
    [ms, tune] = useState(service);
  const row = rows[idx];
  const observed = ["p95", "rejected"].map((k) =>
    median(row.trials.map((t) => t[k as "p95" | "rejected"])),
  );
  const simulated = simulate(experiment(idx, ms));
  const pairs = [
    [simulated.p95 ?? 0, observed[0]],
    [simulated.rejected, observed[1]],
  ];
  return (
    <main className="evidence">
      <nav>
        <a href="#home">
          <ArrowLeft size={17} /> Circuit
        </a>
        <a href="#studio">
          Studio <ArrowUpRight size={16} />
        </a>
      </nav>
      <div className="eyeline">FIELD TEST / POSTGRESQL</div>
      <h1>
        Can the model predict
        <br />a full queue?
      </h1>
      <p>
        Compare Circuit with a real HTTP service backed by PostgreSQL. Switch
        workloads to see when adding a second database connection helps.
      </p>
      <div className="presets">
        {rows.map((r, i) => (
          <button
            key={r.name}
            aria-pressed={idx === i}
            onClick={() => choose(i)}
          >
            <small>
              0{i + 1} / {r.rate} req/s
            </small>
            {r.name}
          </button>
        ))}
      </div>
      <div className="comparison">
        <section>
          <div className="legend">
            <b>Model</b>
            <b>Measured median</b>
          </div>
          {pairs.map(([a, b], i) => {
            const diff = +(a - b).toFixed(1);
            const suffix = i ? "" : " ms";
            return (
              <div className="bars" key={i}>
                <h2>
                  {i ? "Rejected requests" : "P95 response time"}
                  <small>
                    {diff === 0
                      ? "Exact match"
                      : Math.abs(diff) +
                        suffix +
                        (diff > 0 ? " over" : " under")}
                  </small>
                </h2>
                {[a, b].map((n, j) => (
                  <div className="bar" key={j}>
                    <div>
                      <span
                        style={{ width: (n / Math.max(a, b, 1)) * 100 + "%" }}
                      />
                    </div>
                    <strong aria-label={j ? "Observed" : "Predicted"}>
                      {n}
                      {suffix}
                    </strong>
                  </div>
                ))}
              </div>
            );
          })}
          <p>
            {row.offered} requests over 5 seconds · {row.workers} active
            connection{row.workers === 1 ? "" : "s"} · 8 waiting places
          </p>
        </section>
        <section>
          <div className="eyeline">SENSITIVITY TEST</div>
          <label htmlFor="duration">
            Service time <strong>{ms} ms</strong>
          </label>
          <input
            id="duration"
            type="range"
            min={10}
            max={40}
            step={1}
            value={ms}
            onChange={(e) => tune(+e.target.value)}
          />
          <p>
            Move the slider to change only the prediction. Recorded trials stay
            fixed. Calibration used the median of 40 queries, rounded to{" "}
            {service} ms.
          </p>
          <button onClick={() => tune(service)} disabled={ms === service}>
            Reset calibration
          </button>
          <a href={"#experiment" + idx + "-" + ms}>
            Explore in studio <ArrowUpRight size={16} />
          </a>
        </section>
      </div>
      <h2>Recorded trials</h2>
      <div className="trial">
        <table>
          <thead>
            <tr>
              <th>Run</th>
              <th>P95</th>
              <th>Rejected</th>
              <th>Send jitter P95</th>
            </tr>
          </thead>
          <tbody>
            {row.trials.map((t, i) => (
              <tr key={i}>
                <td>0{i + 1}</td>
                <td>{t.p95} ms</td>
                <td>{t.rejected}</td>
                <td>{t.sendSkewP95} ms</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2>What this tests</h2>
      <p>
        A local service read synthetic catalog rows with a controlled 20 ms SQL
        delay. The model uses fixed service time. Recorded latency includes
        HTTP, scheduling and database overhead. Small variations can compound
        near saturation. Each metric uses the median of three trials. P95
        includes successful requests only. Jitter measures the absolute
        difference between planned and actual send times.
      </p>
      <p>
        {measurements.cpu} · Node {measurements.node} · PostgreSQL{" "}
        {measurements.postgres}. These results describe one controlled
        experiment. No traffic is sent from this page.
      </p>
      <a
        download="circuit-trials.json"
        href={
          "data:application/json;charset=utf-8," +
          encodeURIComponent(JSON.stringify(measurements, null, 2))
        }
      >
        <Download size={17} /> Download trial data
      </a>
    </main>
  );
}
