# Circuit · Interview guide

## Thirty-second pitch

I built Circuit to answer a question I kept running into while designing backends. If a server fails, which requests get rejected and why? The editor lets me draw a system, replay a fixed workload, inspect a rejected request and compare a fix. I wrote the event scheduler in TypeScript and run it in a browser worker. A design can travel in a link without a database.

## Walkthrough

1. Pin the catalog baseline of 10,671 completed requests. Take API 02 offline.
2. Explain the bottleneck. Two workers at 8 ms each can handle 250 requests per second. The surviving API rejects 3,071 requests during the 30-second scenario.
3. Filter Traces to Rejected and find the full queue. Raise the surviving API to four workers. Compare against the original baseline.
4. Share a copy. Explain what travels in the link and why the recipient’s local project stays intact.

## Follow-up questions

**Why use a heap?** Most simulated milliseconds do not require polling every server. The heap jumps to the earliest scheduled event. Walk through the tie-order bug in the [engineering notes](ENGINEERING.md).

**How do you know the comparison is fair?** I isolated arrival randomness from routing and cache draws. Tests compare arrival counts for every second. Changing the traffic settings still changes the experiment, so the UI warns about mismatched workloads.

**What does the performance claim mean?** Five measured Chrome runs on an M4 had a median of 268 ms for 200,000 virtual requests on six nodes. That includes worker communication. It does not estimate real backend throughput.

**What happens when all requests fail?** The sample of successful response times is empty. Circuit keeps the rejection count and reports unavailable percentiles. A zero would imply an instant response.

**Where would you improve the model?** Calibrate service-time distributions from observed traces. Replace array queues with ring buffers, measure peak worker memory and evaluate heavy queueing separately. Replication currently models freshness with fixed lag.

## Résumé copy

**Circuit · Distributed systems simulator** | TypeScript, React Flow, Web Workers

- Built a browser-based discrete-event simulator with a binary-heap scheduler, bounded queues, LRU caching, replica lag and request-level diagnostics.
- Simulated 200,000 virtual requests in a median 268 ms across five Chrome runs on an Apple M4 using a six-node workload.
- Implemented compressed, editable architecture links and automated cross-browser tests for failover experiments, project persistence and sharing.

## Demonstrate a prediction

Open Field test and ask what will happen if 70 requests arrive each second while one query takes 22 ms. Compare the predicted 115 rejects with the observed 108–111. Change the service time to show how rounding affects the prediction, then reset and select Second connection. Explain why doubling concurrency helped for a sleeping query and why a CPU-bound query would need a separate experiment.
