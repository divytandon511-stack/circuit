# Circuit · Distributed systems simulator

[Open the studio](https://circuit-system-studio.onrender.com/#studio) · [Watch the 72-second demo](https://divytandon.tech/project-circuit.html#demo) · [Case study](https://divytandon.tech/project-circuit.html) · [Engineering notes](docs/ENGINEERING.md)

A browser-based lab for experimenting with queues, routing and infrastructure failures. Draw a system, run a reproducible workload, then change one assumption and compare the results.

![Circuit simulation studio displaying a catalog workload](docs/studio.png)

## [Field test with PostgreSQL](https://circuit-system-studio.onrender.com/#evidence)

How closely does the simulation match an actual queue? At 70 requests per second with one database connection, Circuit predicted 115 rejections out of 350. A local HTTP service rejected 109 in the median trial. Allowing two concurrent queries eliminated rejections in all three runs.

Change the model’s service time, inspect the recorded trials, or open the same workload in an isolated studio. [Method and reproduction instructions](docs/ENGINEERING.md#postgresql-field-test) · [Trial data](src/measurements.json)

![Circuit comparing simulated and measured overload](docs/field-test.png)

## Guided labs

![Interactive failure experiment](docs/home.png)

Open the landing page to try an API failure, then choose **Challenges** for a fixed-workload exercise. Practice mode leaves the autosaved studio unchanged. Each exercise checks the original workload and topology, a resource budget, request failures and p95 latency.

| Lab | Experiment |
| --- | --- |
| One server down | Recover from a failed API by sizing the surviving worker pool. |
| Hot catalog | Tune a capacity-limited LRU cache to reduce primary traffic. |
| Results day | Separate reads and writes, then inspect the freshness tradeoff. |

**Traces** samples up to eight requests per arrival second. Filter by outcome or request ID to follow service, queue waits, cache decisions, replication delay and failures. Reports use all requests. Edge activity follows actual per-second routing counts during replay.

## Try a controlled failure

1. Open the **Pathways · Catalog** template. This is an illustrative system with no connection to the deployed school app.
2. Pin the baseline. Select **API 02** and choose **Take offline**.
3. Run the replay and open **Compare**. Inspect rejection counts at the remaining API.
4. Change its worker count from two to four. Observe where requests wait next.

The default 30-second wave, seed 42, gives these simulated outcomes.

| Scenario | Offered | Completed | Rejected | Successful p95 |
| --- | ---: | ---: | ---: | ---: |
| Two API servers | 10,671 | 10,671 | 0 | 35.5 ms |
| API 02 offline | 10,671 | 7,600 | 3,071 | 430.6 ms |

## Architecture and performance

![Circuit architecture](docs/architecture.svg)

In a six-node Chrome benchmark on an Apple M4, the simulator processed **200,000 virtual requests in a median 268 ms** across five measured runs. See [conditions, raw data and complexity](docs/ENGINEERING.md) and the [interview guide](docs/INTERVIEW.md).

![Simulation flow](docs/simulation.svg)

## Run locally

Use Node.js 24 or 26 and npm. Chrome is needed for browser tests.

```sh
npm ci
npx playwright install firefox webkit
npm run dev
```

| Command | Purpose |
| --- | --- |
| npm test | Run deterministic model tests |
| npm run browser | Exercise Chrome, Firefox and WebKit, with automated accessibility checks in Chrome |
| npm run benchmark | Reproduce the simulation timing experiment |
| npm run build | Type-check and generate static assets in dist |
| npm run portable | Also package Circuit Studio.html for offline use |

The app needs no API keys or hosted backend. Each browser keeps one autosaved workspace and named snapshots in local storage. Use project JSON for durable copies or device transfers. Local file storage behavior varies by browser. Reports include the full project, aggregate metrics and optional baseline.

## Sharing

Choose **Share** to create an editable copy in a compressed URL fragment. Anyone with the link can read your project labels. Use **Save snapshot** to keep edits to a shared copy, or export a JSON project for large designs.

## Controls

Drag a component from the left rail or click to add it. Connect output ports on the right to inputs on the left. Select a wire to remove it. Keyboard users can use Components & links in the inspector. Use the canvas toolbar for automatic layout and zoom. Undo and redo use Cmd/Ctrl Z and Shift Cmd/Ctrl Z. The project menu contains templates, snapshots and import.

Edits start a fresh computation. Run replays the calculated time series. Scrub to inspect a second, change playback speed or reset to see full-run aggregates. Pin a complete run in memory for comparison. Export before closing to preserve the comparison.

## Model

React Flow supplies the graph editor. A dedicated Web Worker runs the TypeScript engine. A min-heap orders events by timestamp, event priority and insertion order. Service completions release capacity before routing and new arrivals tied at the same time. Workload generation uses a separate deterministic random stream so changing the graph preserves arrival times.

- One source feeds an acyclic graph. Each request takes a single path with round robin, least busy or seeded random routing. Queue and balancer nodes skip destinations that are down.
- Nodes use fixed service times, parallel workers and finite FIFO waiting rooms. Queue and delay nodes model bounded dispatch and transit stages. A cache hit ends the request. At zero capacity, hits use a configured probability. Positive capacity enables least-recently-used eviction, a fixed TTL and fill on successful downstream return. Reads draw from a skewed 256-key space. Writes bypass caches and primary commits invalidate that key across the model.
- Each database can have up to six read pools. Reads rotate between replicas while writes remain on the primary. A replica returns a stale result if the latest key commit occurred within the configured lag. This models freshness with fixed delay, without copying real data. Stale reads count as completed responses and have a separate counter.
- Outages stop new admissions to the affected node. Accepted work drains. Late responses count against the timeout budget while their underlying work continues.
- Successful latency percentiles use nearest rank. Throughput divides successful requests by the generation window, including those completed during drain. Graphs group responses by arrival second. Component visit counters use local arrival time. Animated edges illustrate routing.
- Limits are 32 nodes, 100 links, 120 seconds and 2,000 configured requests per second. Spike traffic can temporarily double the rate.

These are educational estimates. Real capacity depends on measured service distributions, contention, network behavior and deployment details. This version does not implement production database protocols, real network load, shared editing or cloud accounts.

## Code map

- [Engine and graph validation](src/engine.ts)
- [Worker boundary](src/worker.ts)
- [Studio](src/main.tsx)
- [Engine tests](tests/engine.test.ts)
- [Browser tests](tests/studio.spec.ts)
