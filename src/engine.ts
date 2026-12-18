export const kinds = [
  "Traffic",
  "Balancer",
  "Server",
  "Cache",
  "Database",
  "Worker",
  "Queue",
  "Delay",
] as const;
export type Kind = (typeof kinds)[number];
export type Config = {
  kind: Kind;
  name: string;
  ms: number;
  workers: number;
  limit: number;
  hit: number;
  policy: string;
  offline: boolean;
  fail: number;
  recover: number;
};
export type Unit = {
  id: string;
  position: { x: number; y: number };
  data: Config;
};
export type Link = { id: string; source: string; target: string };
export type Project = {
  name: string;
  nodes: Unit[];
  edges: Link[];
  rate: number;
  seconds: number;
  pattern: string;
  seed: number;
  timeout: number;
};
export function unit(
  kind: Kind,
  x: number,
  y: number,
  id: string,
  name: string = kind,
): Unit {
  const ms = {
    Traffic: 0,
    Balancer: 1,
    Server: 8,
    Cache: 2,
    Database: 20,
    Worker: 40,
    Queue: 1,
    Delay: 30,
  }[kind];
  return {
    id,
    position: { x, y },
    data: {
      kind,
      name,
      ms,
      workers:
        kind === "Database"
          ? 4
          : kind === "Server"
            ? 2
            : kind === "Worker"
              ? 3
              : 32,
      limit: 100,
      hit: 65,
      policy: "Round robin",
      offline: false,
      fail: 0,
      recover: 0,
    },
  };
}
export function template(t = 0): Project {
  const nodes =
    t === 2
      ? [unit("Traffic", 0, 0, "0")]
      : t === 1
        ? [
            unit("Traffic", 0, 80, "0"),
            unit("Server", 218, 80, "1", "Ingest API"),
            unit("Queue", 436, 80, "2", "Job queue"),
            unit("Worker", 654, -20, "3", "Worker A"),
            unit("Worker", 654, 180, "4", "Worker B"),
          ]
        : [
            unit("Traffic", 0, 120, "0", "Clients"),
            unit("Balancer", 214, 120, "1", "Gateway"),
            unit("Server", 433, 5, "2", "API 01"),
            unit("Server", 433, 235, "3", "API 02"),
            unit("Cache", 657, 120, "4", "Redis"),
            unit("Database", 880, 120, "5", "PostgreSQL"),
          ];
  const edges = (
    t === 2
      ? []
      : t === 1
        ? ["01", "12", "23", "24"]
        : ["01", "12", "13", "24", "34", "45"]
  ).map((s) => ({ source: s[0], target: s[1], id: s }));
  return {
    name: ["Pathways · Catalog", "Job pipeline", "Untitled system"][t],
    nodes,
    edges,
    rate: t === 1 ? 140 : 400,
    seconds: 30,
    pattern: "Wave",
    seed: 42,
    timeout: 2000,
  };
}
const valid = (n: number, a: number, b: number) =>
  Number.isInteger(n) && n >= a && n <= b;
export function validate(p: Project, run = true) {
  if (
    !p ||
    typeof p.name !== "string" ||
    !Array.isArray(p.nodes) ||
    !Array.isArray(p.edges) ||
    !valid(p.nodes.length, 1, 32) ||
    p.edges.length > 100 ||
    !valid(p.rate, 1, 2000) ||
    !valid(p.seconds, 1, 120) ||
    !valid(p.seed, 0, 999999) ||
    !valid(p.timeout, 1, 60000) ||
    !["Wave", "Constant", "Spike", "Ramp"].includes(p.pattern)
  )
    throw Error("Invalid scenario settings.");
  const ids = new Set<string>(),
    out = new Map<string, string[]>();
  for (const { id, data: d, position: v } of p.nodes) {
    if (
      typeof id !== "string" ||
      !/^[-\w]{1,64}$/.test(id) ||
      ids.has(id) ||
      !kinds.includes(d.kind) ||
      typeof d.name !== "string" ||
      typeof d.offline !== "boolean" ||
      !["Round robin", "Least busy", "Random"].includes(d.policy) ||
      !valid(d.ms, d.kind === "Traffic" ? 0 : 1, 1000) ||
      !valid(d.limit, 0, 5000) ||
      !valid(d.workers, 1, 128) ||
      !valid(d.hit, 0, 100) ||
      !valid(d.fail, 0, 120) ||
      !valid(d.recover, 0, 120) ||
      ![v.x, v.y].every(Number.isFinite)
    )
      throw Error("Invalid component configuration.");
    ids.add(id);
    out.set(id, []);
  }
  const roots = p.nodes.filter((n) => n.data.kind === "Traffic");
  if (roots.length !== 1) throw Error("Keep exactly one traffic source.");
  const root = roots[0].id,
    links = new Set();
  for (const e of p.edges) {
    if (
      !ids.has(e.source) ||
      !ids.has(e.target) ||
      e.target === root ||
      links.has(e.id) ||
      typeof e.id !== "string" ||
      out.get(e.source)!.includes(e.target)
    )
      throw Error("Invalid or duplicate connection.");
    links.add(e.id);
    out.get(e.source)!.push(e.target);
  }
  const done = new Set(),
    stack = new Set();
  function visit(id: string) {
    if (stack.has(id)) throw Error("Remove the loop. Routes must be acyclic.");
    if (done.has(id)) return;
    stack.add(id);
    out.get(id)!.forEach(visit);
    stack.delete(id);
    done.add(id);
  }
  visit(root);
  if (run && (done.size !== ids.size || ids.size === 1))
    throw Error("Connect every component to the traffic source.");
  ids.forEach(visit);
  return { out, root };
}
type Event = {
  time: number;
  priority: number;
  order: number;
  execute: () => void;
};
class Calendar {
  heap: Event[] = [];
  serial = 0;
  before(a: Event, b: Event) {
    return (
      a.time < b.time ||
      (a.time === b.time &&
        (a.priority < b.priority ||
          (a.priority === b.priority && a.order < b.order)))
    );
  }
  add(time: number, execute: () => void, priority = 2) {
    const e = { time, priority, execute, order: this.serial++ },
      h = this.heap;
    let i = h.length;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (!this.before(e, h[parent])) break;
      h[i] = h[parent];
      i = parent;
    }
    h[i] = e;
  }
  pop() {
    const h = this.heap,
      first = h[0],
      last = h.pop()!;
    if (h.length) {
      let i = 0;
      while (i * 2 + 1 < h.length) {
        let j = i * 2 + 1;
        if (j + 1 < h.length && this.before(h[j + 1], h[j])) j++;
        if (!this.before(h[j], last)) break;
        h[i] = h[j];
        i = j;
      }
      h[i] = last;
    }
    return first;
  }
}
export const unavailable = (d: Config, t: number) =>
  d.offline || Boolean(d.fail && t >= d.fail && (!d.recover || t < d.recover));
function stats(seconds: number) {
  return {
    visits: Array<number>(seconds).fill(0),
    seen: 0,
    rejected: 0,
    peak: 0,
    hits: 0,
    busy: 0,
  };
}
export function simulate(p: Project) {
  const { root, out } = validate(p);
  for (const { data: d } of p.nodes)
    if (d.fail && d.recover && d.recover <= d.fail)
      throw Error("Restoration must follow failure.");
  let seed = p.seed,
    trafficSeed = p.seed ^ 0x5a5a5a5a,
    clock = 0,
    offered = 0,
    rejected = 0,
    timeouts = 0;
  const rng = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
  // Workload generation must be independent of downstream routing and cache draws.
  const arrivalRandom = () =>
    (trafficSeed = (1664525 * trafficSeed + 1013904223) >>> 0) / 4294967296;
  const cal = new Calendar(),
    times: number[] = [],
    bins = Array.from({ length: p.seconds }, () => ({
      count: 0,
      lost: 0,
      times: [] as number[],
      peak: 0,
    }));
  type Request = { born: number; bin: (typeof bins)[number] };
  const machines = new Map(
    p.nodes.map((n) => [
      n.id,
      {
        d: n.data,
        s: stats(p.seconds),
        q: [] as Request[],
        running: 0,
        turn: 0,
      },
    ]),
  );
  function finish(r: Request, failed = false) {
    const latency = clock - r.born;
    if (failed || latency > p.timeout) {
      rejected++;
      r.bin.lost++;
      if (!failed) timeouts++;
    } else {
      times.push(latency);
      r.bin.times.push(latency);
    }
  }
  function forward(id: string, r: Request) {
    const m = machines.get(id)!,
      dest = out.get(id)!;
    if (!dest.length) return finish(r);
    const routes = ["Balancer", "Queue"].includes(m.d.kind)
      ? dest.filter((k) => !unavailable(machines.get(k)!.d, clock / 1000))
      : dest;
    if (!routes.length) {
      m.s.rejected++;
      return finish(r, true);
    }
    const cost = (key: string) => {
      const a = machines.get(key)!;
      return a.running + a.q.length;
    };
    const key =
      m.d.policy === "Random"
        ? routes[Math.floor(rng() * routes.length)]
        : m.d.policy === "Least busy"
          ? routes.reduce((a, b) => (cost(a) <= cost(b) ? a : b))
          : routes[m.turn++ % routes.length];
    arrive(key, r);
  }
  function arrive(id: string, r: Request) {
    const m = machines.get(id)!,
      { d, s, q } = m;
    s.seen++;
    if (clock < p.seconds * 1000) s.visits[Math.floor(clock / 1000)]++;
    if (
      unavailable(d, clock / 1000) ||
      (m.running >= d.workers && q.length >= d.limit)
    ) {
      s.rejected++;
      return finish(r, true);
    }
    function start(req: Request) {
      m.running++;
      s.busy += d.ms;
      cal.add(
        clock + d.ms,
        () => {
          m.running--;
          if (q.length) start(q.shift()!);
          cal.add(
            clock,
            () => {
              if (d.kind === "Cache" && rng() * 100 < d.hit) {
                s.hits++;
                finish(req);
              } else forward(id, req);
            },
            1,
          );
        },
        0,
      );
    }
    if (m.running < d.workers) start(r);
    else {
      q.push(r);
      s.peak = Math.max(s.peak, q.length);
      r.bin.peak = Math.max(r.bin.peak, q.length);
    }
  }
  function produce(i: number) {
    const bin = bins[i],
      x = i / p.seconds;
    bin.count = Math.max(
      1,
      Math.round(
        p.rate *
          (p.pattern === "Ramp"
            ? 0.1 + 0.9 * x
            : p.pattern === "Spike"
              ? x >= 0.45 && x < 0.65
                ? 2
                : 0.55
              : p.pattern === "Wave"
                ? 0.84 + 0.18 * Math.sin(i * 0.64) + 0.12 * arrivalRandom()
                : 1),
      ),
    );
    offered += bin.count;
    machines.get(root)!.s.visits[i] = bin.count;
    for (let j = 0; j < bin.count; j++) {
      const born = i * 1000 + (j * 1000) / bin.count;
      cal.add(born, () => {
        machines.get(root)!.s.seen++;
        forward(root, { born, bin });
      });
    }
    if (i + 1 < p.seconds) cal.add((i + 1) * 1000, () => produce(i + 1));
  }
  produce(0);
  while (cal.heap.length) {
    const e = cal.pop();
    clock = e.time;
    e.execute();
  }
  const pct = (a: number[], v: number) =>
    Math.round((a[Math.ceil(a.length * v) - 1] || 0) * 10) / 10;
  times.sort((a, b) => a - b);
  return {
    offered,
    rejected,
    timeouts,
    completed: times.length,
    p50: pct(times, 0.5),
    p95: pct(times, 0.95),
    p99: pct(times, 0.99),
    elapsed: clock,
    stats: Object.fromEntries([...machines].map(([id, m]) => [id, m.s])),
    series: bins.map((b) => [
      b.times.length,
      pct(
        b.times.sort((a, b) => a - b),
        0.95,
      ),
      (100 * b.lost) / b.count,
      b.peak,
    ]),
  };
}
export type Result = ReturnType<typeof simulate>;
export function layout(p: Project): Project {
  const { out } = validate(p, false);
  const rank = new Map(p.nodes.map((n) => [n.id, 0]));
  for (let i = 0; i < p.nodes.length; i++)
    for (const [id, children] of out)
      for (const child of children)
        rank.set(child, Math.max(rank.get(child)!, rank.get(id)! + 1));
  return {
    ...p,
    nodes: p.nodes.map((n) => {
      const level = rank.get(n.id)!,
        column = p.nodes.filter((u) => rank.get(u.id) === level);
      return {
        ...n,
        position: {
          x: level * 228,
          y: 150 + (column.indexOf(n) - (column.length - 1) / 2) * 170,
        },
      };
    }),
  };
}
