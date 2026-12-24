import { createServer, get, Agent } from "node:http";
import { writeFileSync, existsSync } from "node:fs";
import { once } from "node:events";
import { cpus } from "node:os";
import assert from "node:assert/strict";
import { Pool } from "pg";
import { experiment, scenarios } from "../src/experiment.ts";
import { simulate } from "../src/engine.ts";
const host = process.argv[2];
assert(
  /^\/tmp\/circuit\.[A-Za-z0-9]+$/.test(host) &&
    existsSync(host + "/data/postmaster.pid"),
);
const round = (x) => Math.round(x * 10) / 10;
const pool = new Pool({
  host,
  port: 55039,
  user: "circuit",
  database: "postgres",
  max: 2,
  ssl: false,
});
const sql = "SELECT label,pg_sleep(0.020) FROM catalog WHERE id=$1";
const percentile = (values, n) =>
  round([...values].sort((a, b) => a - b)[Math.ceil(n * values.length) - 1]);
const agent = new Agent({ keepAlive: true });
let limit = 1,
  active = 0;
const waiting = [];
async function serve(res, id) {
  active++;
  try {
    const result = await pool.query(sql, [id]);
    res.end(result.rows[0].label);
  } catch {
    res.writeHead(500).end();
  } finally {
    active--;
    if (waiting.length) serve(...waiting.shift());
  }
}
const server = createServer((req, res) => {
  if (req.method !== "GET" || !/^\/\d+$/.test(req.url)) {
    res.writeHead(404).end();
    return;
  }
  const id = Number(req.url.slice(1));
  if (active < limit) serve(res, id);
  else if (waiting.length < 8) waiting.push([res, id]);
  else res.writeHead(503).end();
});
try {
  await pool.query(
    "CREATE TABLE catalog(id int PRIMARY KEY, label text); INSERT INTO catalog SELECT i, 'item-'||i FROM generate_series(1,256) i",
  );
  const postgres = (await pool.query("SHOW server_version")).rows[0]
    .server_version;
  await Promise.all([pool.query(sql, [1]), pool.query(sql, [2])]);
  const calibration = [];
  for (let i = 1; i <= 40; i++) {
    const start = performance.now();
    await pool.query(sql, [i]);
    calibration.push(performance.now() - start);
  }
  const service = Math.round(percentile(calibration, 0.5));
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const port = server.address().port;
  const rows = scenarios.map((scenario, index) => {
    const p = experiment(index, service),
      r = simulate(p);
    return {
      ...scenario,
      offered: r.offered,
      model: { p95: r.p95, rejected: r.rejected },
      trials: [],
    };
  });
  for (let trial = 0; trial < 3; trial++)
    for (let step = 0; step < rows.length; step++) {
      const row = rows[(step + trial) % rows.length];
      limit = row.workers;
      const base = performance.now() + 30;
      const observations = await Promise.all(
        Array.from(
          { length: row.offered },
          (_, i) =>
            new Promise((resolve, reject) => {
              const when = base + (i * 1000) / row.rate,
                id = (i % 256) + 1;
              setTimeout(
                () => {
                  const sent = performance.now();
                  get(
                    { host: "127.0.0.1", port, path: "/" + id, agent },
                    (res) => {
                      let data = "";
                      res.on("data", (x) => (data += x));
                      res.on("end", () => {
                        if (
                          res.statusCode !== 503 &&
                          (res.statusCode !== 200 || data !== "item-" + id)
                        )
                          return reject(Error("Unexpected response"));
                        resolve({
                          latency: performance.now() - sent,
                          skew: Math.abs(sent - when),
                          ok: res.statusCode === 200,
                        });
                      });
                    },
                  ).on("error", reject);
                },
                Math.max(0, when - performance.now()),
              );
            }),
        ),
      );
      const ok = observations.filter((x) => x.ok);
      assert.equal(active + waiting.length, 0);
      const stats = {
        p95: percentile(
          ok.map((x) => x.latency),
          0.95,
        ),
        rejected: row.offered - ok.length,
        sendSkewP95: percentile(
          observations.map((x) => x.skew),
          0.95,
        ),
      };
      row.trials.push(stats);
      console.log(row.name, stats);
    }
  writeFileSync(
    "src/measurements.json",
    JSON.stringify(
      {
        postgres,
        cpu: cpus()[0].model,
        node: process.version,
        service,
        calibration: calibration.map(round),
        rows,
      },
      null,
      2,
    ) + "\n",
  );
} finally {
  agent.destroy();
  server.close();
  await pool.end();
}
