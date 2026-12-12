import { Worker } from "node:worker_threads";

/*
 * The watchdog runs on its own thread, so it keeps time while the take blocks
 * the main thread. The inspector interrupts the blocked thread to start and
 * stop its sampling profiler, and the report goes straight to file descriptor
 * 2: a worker's console waits on the main thread's event loop, which a take
 * that overruns never returns to.
 */
const WATCHDOG: string = `
const { parentPort } = require("node:worker_threads");
const { Session } = require("node:inspector");
const fs = require("node:fs");
const session = new Session();
session.connectToMainThread();
const post = (method, params) =>
  new Promise((resolve, reject) =>
    session.post(method, params, (error, result) =>
      error ? reject(error) : resolve(result),
    ),
  );
let take = null;
function frame(node) {
  const f = node.callFrame;
  return (f.functionName || "(anonymous)") + " " + f.url.replace(/^.*?[\\\\/](packages|gallery|website)[\\\\/]/, "$1/") + ":" + (f.lineNumber + 1);
}
function report(id, seconds, profile) {
  const byId = new Map(profile.nodes.map((node) => [node.id, node]));
  const parent = new Map();
  for (const node of profile.nodes)
    for (const child of node.children ?? []) parent.set(child, node);
  const self = new Map();
  const inclusive = new Map();
  for (const sample of profile.samples) {
    const leaf = byId.get(sample);
    self.set(frame(leaf), (self.get(frame(leaf)) ?? 0) + 1);
    const seen = new Set();
    for (let node = leaf; node !== undefined; node = parent.get(node.id)) seen.add(frame(node));
    for (const key of seen) inclusive.set(key, (inclusive.get(key) ?? 0) + 1);
  }
  const total = profile.samples.length;
  const top = (counts) =>
    [...counts]
      .filter(([key]) => !key.startsWith("(root)") && !key.startsWith("(program)"))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 15)
      .map(([key, n]) => "    " + ((100 * n) / total).toFixed(1).padStart(5) + "% " + key)
      .join("\\n");
  fs.writeSync(
    2,
    "  profile of " + id + ", its last " + seconds + " s before the take budget, " + total + " samples\\n" +
      "  self:\\n" + top(self) + "\\n  inclusive:\\n" + top(inclusive) + "\\n",
  );
}
parentPort.on("message", (message) => {
  if (take !== null) {
    clearTimeout(take.start);
    clearTimeout(take.stop);
    // The take ended in time, so its profile is discarded; a stop that fails
    // has nothing to report either.
    if (take.profiling) void post("Profiler.stop").catch(() => {});
    take = null;
  }
  if (message.type !== "start") return;
  const window = Math.min(20_000, message.budget / 4);
  const current = { profiling: false };
  current.start = setTimeout(async () => {
    current.profiling = true;
    await post("Profiler.enable");
    await post("Profiler.setSamplingInterval", { interval: 1_000 });
    await post("Profiler.start");
  }, message.budget - window - 5_000);
  current.stop = setTimeout(async () => {
    if (!current.profiling) return;
    current.profiling = false;
    const { profile } = await post("Profiler.stop");
    report(message.id, Math.round(window / 1_000), profile);
  }, message.budget - 5_000);
  take = current;
});
`;

/**
 * Report where a take that overruns its budget spends its time.
 *
 * A take past its budget is killed by the worker pool with no result, so its
 * own process must speak first. Shortly before the budget expires, a
 * watchdog thread samples the take's last seconds and prints the functions
 * with the most self and inclusive samples. A take that finishes in time
 * cancels the watchdog and is never profiled.
 */
export namespace bakeTakeProfile {
  /**
   * Start a worker process's watchdog, which watches one take at a time. It
   * does not keep the process alive.
   *
   * @returns Watch one take from now, for a budget in milliseconds as the pool
   *   counts it from the computing stage; the returned function cancels the
   *   watch when the take ends.
   */
  export function open(): (id: string, budget: number) => () => void {
    const watchdog: Worker = new Worker(WATCHDOG, { eval: true });
    watchdog.unref();
    return (id: string, budget: number): (() => void) => {
      watchdog.postMessage({ type: "start", id, budget });
      return (): void => watchdog.postMessage({ type: "cancel" });
    };
  }
}
