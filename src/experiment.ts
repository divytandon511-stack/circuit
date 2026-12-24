import { template, unit } from "./engine.ts";
export const scenarios = [
  { name: "Headroom", rate: 25, workers: 1 },
  { name: "Near capacity", rate: 45, workers: 1 },
  { name: "Overload", rate: 70, workers: 1 },
  { name: "Second connection", rate: 70, workers: 2 },
];
export function experiment(index: number, ms: number) {
  const { name, rate, workers } = scenarios[index];
  const p = template(2);
  p.name = name;
  p.rate = rate;
  p.seconds = 5;
  p.pattern = "Constant";
  const db = unit("Database", 290, 0, "db", "Catalog DB");
  Object.assign(db.data, { workers, ms, limit: 8 });
  p.nodes.push(db);
  p.edges.push({ id: "request", source: "0", target: "db" });
  return p;
}
