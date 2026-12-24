# Circuit engineering notes

## Architecture

![Editor, validation, worker and storage](architecture.svg)

An edit replaces the previous Web Worker. The main thread renders the result, including per-second route counts, without advancing the model on each animation frame. The engine samples up to eight request traces per simulated second. Metrics use all requests.

![Scheduling and queue behavior](simulation.svg)

The calendar releases workers before dispatching arrivals at the same instant. This matters for a server with no waiting room. A single worker taking 20 ms can accept exactly 50 of 100 equally spaced arrivals in one second. Processing tied arrivals first used to admit only 34. A regression test now checks the boundary.

## Costs

Let V and E be nodes and links, H the maximum number of pending events, T the number of processed events, N the successful responses, D a node’s out-degree and Q its queue length.

| Operation | Cost | Explanation |
| --- | --- | --- |
| Validate a design | O(V + E + Σ D²) | Depth-first cycle check plus array scans for duplicate destinations |
| Event calendar | O(T log(H + 1)) time, O(H) space | Binary heap with stable ties |
| Select destination | O(D) worst case | Filtering offline destinations and finding the least busy lane scan outgoing routes |
| FIFO removal | O(Q) worst case | JavaScript array shift. A ring buffer would bound this for longer queues. |
| LRU lookup | Expected O(1) | Ordered Map, delete and reinsert on hit. Commit invalidation visits all V nodes. |
| Percentiles | O(N log N) sorting, O(N) storage | Nearest-rank percentiles for the run and its arrival buckets. Empty samples return null. |

These costs describe individual operations. End-to-end time also includes request paths, queue operations, trace construction and worker message copying.

## Measured performance

Run `npm run benchmark` with Chrome installed and port 5289 free. It writes [raw measurements](benchmark.json). The checked-in sample used headless Chrome 159 on an Apple M4. One warm-up preceded five timed runs per scenario. Timing spans sending the design to an already loaded worker through receiving its result. The main thread counted animation callbacks during the five runs. No real server was load tested.

| Virtual requests | Nodes | Median | Min–max | Page JS heap after batch |
| ---: | ---: | ---: | ---: | ---: |
| 10,000 | 6 | 13 ms | 13–17 ms | 23 MiB |
| 50,000 | 6 | 68 ms | 65–71 ms | 24 MiB |
| 100,000 | 6 | 133 ms | 126–142 ms | 28 MiB |
| 200,000 | 6 | 268 ms | 265–287 ms | 23 MiB |
| 10,000 | 32 | 42 ms | 41–46 ms | 24 MiB |

Each run used 2,000 arrivals per virtual second, the catalog graph with 32 workers per node and the default cache. The 32-node case appended 26 one-millisecond delay stages after the database. It exercises the node limit with a sparse graph. Cache hits end early. All offered requests completed. This workload differs from the deliberately overloaded failover demo.

The largest frame interval observed was 17 ms across the five batches. This is a scheduling observation with an otherwise idle editor. The Chrome-specific heap reading excludes worker memory and gives neither peak process memory nor a leak test. Vary the workload and repeat on target devices before extrapolating.

## Sharing and safety

Share encodes a validated project into the fragment of a URL using gzip and URL-safe Base64. Compression is reversible. Anyone with the link can inspect all labels, so use fictional data. The fragment excludes run reports and local snapshots. Inputs are bounded before and during decompression. A shared design opens as a separate copy. Save a snapshot to retain edits. Export JSON for larger designs.

## PostgreSQL field test

Run `npm ci` then `npm run validate:local` as a non-root user with Bash, Node 24.12+ and PostgreSQL tools (`initdb`, `pg_ctl`) on PATH. Allow about 65 seconds. This replaces `src/measurements.json` with your machine's results. Run `npm test` to check the published predictions against the engine. The browser reads the captured results and runs only the simulation.

The harness starts a temporary PostgreSQL cluster on a private Unix socket, creates 256 synthetic catalog entries and serves indexed reads over loopback HTTP. Each query includes a controlled 20 ms sleep. We warmed both connections and rounded the median of 40 isolated query times to 22 ms for the model. Each five-second workload ran three times in rotating order with eight FIFO waiting places. A full queue returns HTTP 503. The temporary cluster is stopped and removed on exit.

| Requests/s | Concurrent queries | Offered | Predicted p95 | Observed p95 | Predicted rejects | Observed rejects |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 25 | 1 | 125 | 22 ms | 22.7 ms | 0 | 0 |
| 45 | 1 | 225 | 22 ms | 22.7 ms | 0 | 0 |
| 70 | 1 | 350 | 197.4 ms | 193.9 ms | 115 | 109 |
| 70 | 2 | 350 | 22 ms | 22.1 ms | 0 | 0 |

Each observed column uses its own median across trials. Latency covers successful requests from HTTP dispatch to response completion. Dispatch timing error is recorded separately. With one connection, the model can start about 45 queries per second. At 70 arrivals per second, even a fraction of a millisecond of service-time rounding accumulates across a busy five-second run. Real dispatch timing and query durations vary too.

These results test queue saturation under a controlled delay. The HTTP client and server share a Node event loop on an Apple M4 with PostgreSQL 17.11. Network distance, lock contention, variable query costs and multi-service failure behavior remain outside this experiment. Do not use these rates to size a production database.
