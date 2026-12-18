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
