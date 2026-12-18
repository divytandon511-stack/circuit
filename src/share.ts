import { validate, type Project } from "./engine.ts";
export function clean(p: Project): Project {
  validate(p, false);
  const { name, rate, seconds, pattern, seed, timeout, writes } = p;
  return {
    name,
    rate,
    seconds,
    pattern,
    seed,
    timeout,
    writes,
    nodes: p.nodes.map(({ id, position: { x, y }, data }) => {
      const {
        kind,
        name,
        workers,
        ms,
        hit,
        policy,
        limit,
        offline,
        fail,
        recover,
        ttl,
        capacity,
        lag,
        replicas,
      } = data;
      return {
        id,
        position: { x, y },
        data: {
          kind,
          name,
          workers,
          ms,
          hit,
          policy,
          limit,
          offline,
          fail,
          recover,
          ttl,
          capacity,
          lag,
          replicas,
        },
      };
    }),
    edges: p.edges.map(({ id, source, target }) => ({ id, source, target })),
  };
}
export async function encode(p: Project) {
  const input = new Blob([JSON.stringify(clean(p))])
    .stream()
    .pipeThrough(new CompressionStream("gzip"));
  const packed = new Uint8Array(await new Response(input).arrayBuffer());
  if (packed.length > 5500) throw Error("Use JSON export for large systems.");
  return btoa(String.fromCharCode(...packed))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}
export async function decode(s: string) {
  if (!/^[A-Za-z0-9_-]{1,7400}$/.test(s)) throw Error("Invalid link");
  const buf = Uint8Array.from(
    atob(s.replaceAll("-", "+").replaceAll("_", "/")),
    (c) => c.charCodeAt(0),
  );
  const reader = new Blob([buf])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"))
    .getReader();
  const parts: Uint8Array<ArrayBuffer>[] = [];
  let n = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if ((n += value.byteLength) > 150000) {
      await reader.cancel();
      throw Error("Invalid length");
    }
    parts.push(value as Uint8Array<ArrayBuffer>);
  }
  return clean(JSON.parse(await new Blob(parts).text()));
}
