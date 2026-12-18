import { template, type Project, type Result } from "./engine.ts";
export const labs = [
  {
    name: "One server down",
    task: "API 02 is offline. Keep p95 below 100 ms with no rejections using at most four API 01 workers.",
    node: "2",
    field: "workers",
    max: 4,
    hint: "API 01 takes 8 ms per request. Each worker can process 125 requests per second.",
  },
  {
    name: "Hot catalog",
    task: "Keep p95 below 100 ms with no rejections. Fit the working set into 128 cache entries or fewer.",
    node: "4",
    field: "capacity",
    max: 128,
    hint: "Repeated keys compete for space. Increase LRU entries on Redis to reduce database visits.",
  },
  {
    name: "Results day",
    task: "Route reads away from the primary. Reach p95 below 100 ms with no rejections using at most three replicas.",
    node: "5",
    field: "replicas",
    max: 3,
    hint: "Each database pool handles 200 requests per second. Writes always use the primary.",
  },
] as const;
export function labProject(i: number) {
  const p = template();
  p.name = labs[i].name;
  p.pattern = "Constant";
  if (i === 0) p.nodes[3].data.offline = true;
  else if (i === 1) {
    Object.assign(p.nodes[4].data, { capacity: 4, ttl: 15000 });
    p.rate = 310;
  } else {
    p.nodes[4].data.hit = 0;
    p.writes = 10;
    p.nodes[5].data.lag = 80;
    p.nodes[5].data.replicas = 0;
  }
  return p;
}
export function grade(i: number, p: Project, r: Result) {
  const l = labs[i],
    target = labProject(i);
  const value = p.nodes.find((n) => n.id === l.node)?.data[l.field] ?? 0;
  target.nodes.find((n) => n.id === l.node)!.data[l.field] = value;
  const normalize = (v: Project) =>
    JSON.stringify({
      ...v,
      nodes: v.nodes.map(({ id, data }) => ({ id, data })),
    });
  if (value > l.max || normalize(p) !== normalize(target))
    return "Reset the lab and change only " + l.field + " within the budget.";
  return r.rejected === 0 && r.p95 !== null && r.p95 < 100
    ? "Solved"
    : r.rejected +
        " rejected · p95 " +
        (r.p95 === null ? "N/A" : r.p95 + " ms");
}
