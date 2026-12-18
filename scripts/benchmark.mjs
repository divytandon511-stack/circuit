import { chromium } from "@playwright/test";
import { createServer } from "vite";
import { cpus } from "node:os";
import { writeFileSync } from "node:fs";
import { template, unit } from "../src/engine.ts";
const server = await createServer({
  server: { host: "127.0.0.1", port: 5289, strictPort: true, open: false },
});
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-precise-memory-info"],
});
try {
  const page = await browser.newPage();
  await page.goto("http://127.0.0.1:5289/#studio");
  await page.waitForSelector("header .primary:enabled");
  const results = [];
  for (const count of [10000, 50000, 100000, 200000, -10000]) {
    const p = template();
    p.seconds = Math.abs(count) / 2000;
    p.rate = 2000;
    p.pattern = "Constant";
    for (const n of p.nodes) n.data.workers = 32;
    if (count < 0)
      for (let i = 6; i < 32; i++) {
        p.nodes.push(unit("Delay", 0, 0, String(i)));
        Object.assign(p.nodes.at(-1).data, { ms: 1, workers: 32 });
        p.edges.push({
          id: "link" + i,
          source: String(i - 1),
          target: String(i),
        });
      }
    const data = await page.evaluate(async (project) => {
      const source =
        'import {simulate} from "http://127.0.0.1:5289/src/engine.ts";self.onmessage=e=>{const r=simulate(e.data);postMessage(r)}';
      const worker = new Worker(
        URL.createObjectURL(new Blob([source], { type: "text/javascript" })),
        { type: "module" },
      );
      const run = () =>
        new Promise((resolve, reject) => {
          worker.onmessage = (e) => resolve(e.data);
          worker.onerror = (e) => reject(Error(e.message));
          worker.postMessage(project);
        });
      await run();
      const times = [];
      let last = performance.now(),
        maxGap = 0,
        frames = 0;
      function frame(now) {
        frames++;
        maxGap = Math.max(maxGap, now - last);
        last = now;
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
      for (let i = 0; i < 5; i++) {
        const start = performance.now(),
          r = await run();
        times.push(Math.round(performance.now() - start));
        if (
          r.completed !== r.offered ||
          r.offered !== project.rate * project.seconds
        )
          throw Error("Accounting mismatch");
      }
      worker.terminate();
      return {
        times,
        median: [...times].sort((a, b) => a - b)[2],
        frames,
        maxFrameGap: Math.round(maxGap),
        pageHeapMiB: Math.round(performance.memory.usedJSHeapSize / 1048576),
      };
    }, p);
    results.push({ requests: Math.abs(count), nodes: p.nodes.length, ...data });
    console.log(results.at(-1));
  }
  writeFileSync(
    "docs/benchmark.json",
    JSON.stringify(
      { cpu: cpus()[0].model, chrome: browser.version(), results },
      null,
      2,
    ) + "\n",
  );
} finally {
  await browser.close();
  await server.close();
}
