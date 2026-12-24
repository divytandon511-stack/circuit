import test from "node:test";
import assert from "node:assert/strict";
import {
  simulate,
  template,
  unit,
  validate,
  unavailable,
} from "../src/engine.ts";
function simple() {
  const p = template(2);
  p.pattern = "Constant";
  p.rate = 100;
  p.seconds = 1;
  p.nodes.push(unit("Database", 1, 0, "1"));
  p.nodes[1].data.workers = 1;
  p.edges.push({ source: "0", target: "1", id: "01" });
  return p;
}
test("finite FIFO queue drains after arrivals stop", () => {
  const r = simulate(simple());
  assert.equal(r.completed, 100);
  assert.equal(r.elapsed, 2000);
  assert.equal(r.p95, 960);
  assert.equal(r.stats["1"].peak, 50);
});
test("zero waiting capacity and service completion ties", () => {
  const p = simple();
  p.nodes[1].data.limit = 0;
  const r = simulate(p);
  assert.equal(r.completed, 50);
  assert.equal(r.rejected, 50);
});
test("deadlines reject late responses while admitted work drains", () => {
  const p = simple();
  p.timeout = 20;
  const r = simulate(p);
  assert.equal(r.timeouts, 99);
  assert.equal(r.completed, 1);
});
test("seeded traffic reproduces results", () =>
  assert.deepEqual(simulate(template()), simulate(template())));
test("cache always hits, downstream never visited", () => {
  const p = template();
  p.nodes[4].data.hit = 100;
  assert.equal(simulate(p).stats["5"].seen, 0);
});
test("round robin balances and bypasses offline nodes", () => {
  const p = template();
  p.pattern = "Constant";
  let r = simulate(p);
  assert.equal(r.stats["2"].seen, r.stats["3"].seen);
  p.nodes[2].data.offline = true;
  r = simulate(p);
  assert.equal(r.stats["2"].seen, 0);
  assert.ok(r.rejected > 0);
});
test("scheduled outage and recovery boundaries", () => {
  const p = simple();
  p.seconds = 3;
  const d = p.nodes[1].data;
  d.fail = 1;
  d.recover = 2;
  assert.ok(unavailable(d, 1));
  assert.ok(!unavailable(d, 2));
  assert.equal(simulate(p).rejected, 100);
});
test("disconnected and cyclic maps rejected", () => {
  const p = template();
  p.edges.push({ id: "cycle", source: "5", target: "1" });
  assert.throws(() => validate(p), /loop/);
  assert.throws(() => simulate(template(2)), /Connect/);
});
test("request conservation for all routing and arrival strategies", () => {
  for (const pattern of ["Constant", "Wave", "Spike", "Ramp"])
    for (const policy of ["Round robin", "Least busy", "Random"]) {
      const p = template(1);
      p.pattern = pattern;
      p.nodes[2].data.policy = policy;
      const r = simulate(p);
      assert.equal(r.completed + r.rejected, r.offered);
      assert.equal(
        r.series.reduce((n, v) => n + v[0], 0),
        r.completed,
      );
    }
});
test("invalid restore time fails clearly", () => {
  const p = simple();
  p.nodes[1].data.fail = 3;
  p.nodes[1].data.recover = 1;
  assert.throws(() => simulate(p), /Restoration/);
});
test("total service outage counts every request", () => {
  const p = template();
  p.nodes[2].data.offline = true;
  p.nodes[3].data.offline = true;
  const r = simulate(p);
  assert.equal(r.completed, 0);
  assert.equal(r.offered, r.rejected);
});
test("infrastructure changes preserve the per-second arrival trace", () => {
  const p = template();
  const a = simulate(p);
  p.nodes[3].data.offline = true;
  p.nodes[1].data.policy = "Random";
  const b = simulate(p);
  assert.deepEqual(a.stats["0"].visits, b.stats["0"].visits);
});

import { labs, labProject, grade } from "../src/labs.ts";
test("each lab has a failing start, a passing fix and rejects changes to the workload", () => {
  labs.forEach((l, i) => {
    const p = labProject(i);
    assert.match(grade(i, p, simulate(p)), /rejected/);
    p.nodes.find((n) => n.id === l.node)!.data[l.field] = l.max;
    assert.equal(grade(i, p, simulate(p)), "Solved");
    p.rate = 1;
    assert.match(grade(i, p, simulate(p)), /Reset/);
  });
});
test("LRU misses fill on return, evict old keys and check expiry", () => {
  const p = labProject(1);
  const x = simulate(p).stats["4"];
  assert.ok(x.evictions > 0 && x.hits > 0);
  p.nodes[4].data.capacity = 256;
  p.nodes[4].data.ttl = 1;
  const y = simulate(p).stats["4"];
  assert.ok(y.expired > 0);
  p.writes = 100;
  assert.equal(simulate(p).stats["4"].hits, 0);
});
test("replicas route reads separately and expose stale reads", () => {
  const p = labProject(2);
  p.nodes[5].data.replicas = 3;
  const r = simulate(p),
    db = r.stats["5"];
  assert.equal(db.replicaReads + db.writes, r.offered);
  assert.ok(db.stale > 0 && db.writes > 0);
  assert.ok(r.traces.some((t) => t.status === "Stale"));
  p.nodes[5].data.lag = 0;
  assert.equal(simulate(p).stats["5"].stale, 0);
});
test("sampled traces are ordered and follow active routes", () => {
  const r = simulate(labProject(0));
  assert.ok(
    r.traces.some((t) => t.steps.some((step) => step.event === "Queue full")),
  );
  for (const t of r.traces) {
    assert.equal(t.steps.at(-1)?.event, t.status);
    assert.deepEqual(
      t.steps.map((s) => s.at),
      t.steps.map((s) => s.at).sort((a, b) => a - b),
    );
  }
  assert.ok(r.routesBySecond["13"].every((v) => v === 0));
});
import { encode, decode } from "../src/share.ts";
test("total outage has no latency observations or percentiles", () => {
  const p = template();
  for (const n of p.nodes.slice(1)) n.data.offline = true;
  const r = simulate(p);
  assert.deepEqual([r.p50, r.p95, r.p99], [null, null, null]);
  assert.ok(r.series.every((s) => s[1] === null));
  assert.equal(r.rejected, r.offered);
});
test("compressed share round trip, unicode and malformed inputs", async () => {
  const p = template();
  p.name = "Latency · 東京";
  assert.deepEqual(simulate(await decode(await encode(p))), simulate(p));
  await assert.rejects(decode("broken"));
  await assert.rejects(decode("X".repeat(8000)));
  p.nodes[2].data.workers = -5;
  await assert.rejects(encode(p));
});
test("limits and simultaneous failures", () => {
  const p = template();
  p.rate = 2000;
  p.seconds = 120;
  p.nodes[2].data.fail = 1;
  p.nodes[3].data.fail = 1;
  validate(p);
  const r = simulate(p);
  assert.equal(r.offered, r.completed + r.rejected);
  assert.ok(r.rejected > 200000);
  p.seconds++;
  assert.throws(() => validate(p));
});

import { readFileSync } from "node:fs";
import { experiment } from "../src/experiment.ts";
test("Field test reproduces all published predictions", () => {
  const data = JSON.parse(
    readFileSync(new URL("../src/measurements.json", import.meta.url), "utf8"),
  );
  assert.equal(data.rows.length, 4);
  for (const [index, row] of data.rows.entries()) {
    const project = experiment(index, data.service);
    assert.equal(project.name, row.name);
    assert.equal(project.rate * project.seconds, row.offered);
    const result = simulate(project);
    assert.deepEqual({ p95: result.p95, rejected: result.rejected }, row.model);
    assert.equal(row.trials.length, 3);
    for (const trial of row.trials)
      assert.ok(
        trial.p95 > 0 && trial.rejected >= 0 && trial.rejected < row.offered,
      );
  }
});
