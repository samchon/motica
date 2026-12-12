import assert from "node:assert/strict";
import { describe, test } from "vitest";

import type {
  IPlaygroundComposition,
  IPlaygroundRefusal,
  ITake,
  ITakeRequest,
  ITakeResponse,
  IVerdictsReady,
} from "@automovie/gallery";
import type { IAutoMovieConstraintError } from "@automovie/interface";
import type { ITakeResult } from "../../structures/ITakeResult";
import type { ICostCache } from "../cost-cache/ICostCache";
import { createCostCache } from "../cost-cache/createCostCache";
import type { ITakeClient } from "./ITakeClient";
import type { ITakeHost } from "./ITakeHost";
import type { ITakeWorker } from "./ITakeWorker";
import { createTakeClient } from "./createTakeClient";

/** One started worker as the host sees it: what it was sent and its callbacks. */
interface IStarted {
  posted: ITakeRequest[];
  answer: (response: ITakeResponse) => void;
  fail: (message: string) => void;
  terminated: boolean;
}

/** A host that keeps every started worker for the case to answer. */
function host(limit: number): { host: ITakeHost; started: IStarted[] } {
  const started: IStarted[] = [];
  return {
    started,
    host: {
      spawn(
        answer: (response: ITakeResponse) => void,
        fail: (message: string) => void,
      ): ITakeWorker {
        const worker: IStarted = { posted: [], answer, fail, terminated: false };
        started.push(worker);
        return {
          postMessage: (request: ITakeRequest): number => worker.posted.push(request),
          terminate: (): void => {
            worker.terminated = true;
          },
        };
      },
      limit: (): number => limit,
    },
  };
}

function composition(seed: string): IPlaygroundComposition {
  return { version: 3, seed, performers: [], mutuals: [] };
}

/** A take whose packed track owns a buffer of `bytes` bytes. */
function made(bytes: number): ITake {
  return {
    duration: 0,
    track: {
      fps: 24,
      frames: 1,
      orders: [["frame"]],
      values: new Int16Array(bytes / 2),
    },
    reflection: [],
    figures: [],
    props: [],
    timeline: { duration: 0, tracks: [] },
  };
}

const REFUSAL: IPlaygroundRefusal = {
  kind: "range",
  message: "out of reach",
  performer: "a",
  act: "reach",
  instance: 0,
  axis: "x",
  value: 2,
  feasible: null,
  alternatives: [],
  fix: "move closer",
};

/** Answer the request a worker is computing with a take of `bytes` bytes. */
function answer(worker: IStarted | undefined, bytes: number): void {
  const request: ITakeRequest | undefined = worker?.posted.at(-1);
  assert.ok(worker !== undefined && request !== undefined, "a posted request");
  worker.answer({ kind: "take", id: request.id, take: made(bytes) });
}

function posts(started: readonly IStarted[]): number {
  return started.reduce((sum: number, w: IStarted): number => sum + w.posted.length, 0);
}

/** The error a promise rejects with; it must reject. */
async function rejection(promise: Promise<unknown>): Promise<Error> {
  try {
    await promise;
  } catch (error: unknown) {
    assert.ok(error instanceof Error, "rejects with an Error");
    return error;
  }
  assert.fail("the promise resolved");
}

/** Wait until every settled answer has run its continuations. */
function settle(): Promise<void> {
  return new Promise((resolve: () => void): void => {
    setImmediate(resolve);
  });
}

describe("createTakeClient", () => {
  test("shares one worker request among waiters and serves revisits from the cache", async () => {
    const { host: h, started } = host(2);
    const recent: ICostCache<ITakeResult> = createCostCache(1024, 4);
    const client: ITakeClient = createTakeClient(h, recent);

    const waiters: Promise<ITakeResult>[] = [0, 1, 2].map(
      (): Promise<ITakeResult> => client.take("a", composition("a"), 24),
    );
    assert.equal(posts(started), 1);
    answer(started[0], 64);
    const [first, second, third] = await Promise.all(waiters);
    assert.equal(first, second);
    assert.equal(first, third);

    // A warm revisit asks no worker.
    assert.equal(await client.take("a", composition("a"), 24), first);
    assert.equal(posts(started), 1);
    assert.equal(recent.cost, 64);
    assert.equal(recent.entries.size, 1);
  });

  test("bounds retained bytes and entries over many compositions and recomputes only evicted ones", async () => {
    const { host: h, started } = host(1);
    const recent: ICostCache<ITakeResult> = createCostCache(1000, 8);
    const client: ITakeClient = createTakeClient(h, recent);
    let largest: number = 0;
    let most: number = 0;
    for (let i: number = 0; i < 100; i++) {
      const pending: Promise<ITakeResult> = client.take(`c${i}`, composition(`c${i}`), 24);
      answer(started[0], 300);
      await pending;
      largest = Math.max(largest, recent.cost);
      most = Math.max(most, recent.entries.size);
    }
    // 300-byte takes: three fit under 1000 bytes.
    assert.equal(largest, 900);
    assert.equal(most, 3);
    assert.equal(posts(started), 100);

    await client.take("c99", composition("c99"), 24);
    assert.equal(posts(started), 100, "a recent key is warm");
    const evicted: Promise<ITakeResult> = client.take("c0", composition("c0"), 24);
    assert.equal(posts(started), 101, "an evicted key is computed again");
    answer(started[0], 300);
    await evicted;
  });

  test("returns a take larger than the whole budget without retaining it", async () => {
    const { host: h, started } = host(1);
    const recent: ICostCache<ITakeResult> = createCostCache(100, 8);
    const client: ITakeClient = createTakeClient(h, recent);
    const pending: Promise<ITakeResult> = client.take("big", composition("big"), 24);
    answer(started[0], 200);
    const result: ITakeResult = await pending;
    assert.equal(result.kind, "take");
    assert.equal(recent.entries.size, 0);
    assert.equal(recent.cost, 0);
  });

  test("keeps a held take whole after the cache evicts it", async () => {
    const { host: h, started } = host(1);
    const recent: ICostCache<ITakeResult> = createCostCache(1000, 1);
    const client: ITakeClient = createTakeClient(h, recent);
    const first: Promise<ITakeResult> = client.take("held", composition("held"), 24);
    answer(started[0], 8);
    const held: ITakeResult = await first;
    assert.ok(held.kind === "take");
    held.take.track.values.set([1, 2, 3, 4]);

    const other: Promise<ITakeResult> = client.take("other", composition("other"), 24);
    answer(started[0], 8);
    await other;
    assert.equal(recent.entries.size, 1);
    assert.deepEqual([...held.take.track.values], [1, 2, 3, 4]);
    assert.equal(held.take.track.values.buffer.byteLength, 8);
  });

  test("drops a queued take when its last waiter aborts, and keeps it while one waits", async () => {
    const { host: h, started } = host(1);
    const client: ITakeClient = createTakeClient(h, createCostCache(1024, 8));
    const busy: Promise<ITakeResult> = client.take("busy", composition("busy"), 24);

    const leaving: AbortController = new AbortController();
    const staying: AbortController = new AbortController();
    const left: Promise<ITakeResult> = client.take("q", composition("q"), 24, leaving.signal);
    const stayed: Promise<ITakeResult> = client.take("q", composition("q"), 24, staying.signal);
    leaving.abort();
    assert.equal((await rejection(left)).name, "AbortError");

    // One waiter remains, so the request runs once the worker is free.
    answer(started[0], 8);
    await busy;
    assert.equal(posts(started), 2);
    answer(started[0], 8);
    assert.equal((await stayed).kind, "take");

    // Its last waiter leaving before dispatch drops it from the queue.
    const busyAgain: Promise<ITakeResult> = client.take("busy2", composition("busy2"), 24);
    const alone: AbortController = new AbortController();
    const dropped: Promise<ITakeResult> = client.take("gone", composition("gone"), 24, alone.signal);
    alone.abort();
    await rejection(dropped);
    answer(started[0], 8);
    await busyAgain;
    assert.equal(posts(started), 3, "the dropped request never reached the worker");

    // Asking again queues it afresh.
    const again: Promise<ITakeResult> = client.take("gone", composition("gone"), 24);
    assert.equal(posts(started), 4);
    answer(started[0], 8);
    await again;
  });

  test("keeps a dispatched take running for reuse after its waiter aborts", async () => {
    const { host: h, started } = host(1);
    const recent: ICostCache<ITakeResult> = createCostCache(1024, 8);
    const client: ITakeClient = createTakeClient(h, recent);
    const stop: AbortController = new AbortController();
    const abandoned: Promise<ITakeResult> = client.take("run", composition("run"), 24, stop.signal);
    assert.equal(posts(started), 1);
    stop.abort();
    await rejection(abandoned);

    answer(started[0], 16);
    await settle();
    const reused: ITakeResult = await client.take("run", composition("run"), 24);
    assert.equal(reused.kind, "take");
    assert.equal(posts(started), 1);
    assert.equal(recent.cost, 16);
  });

  test("rejects at once for a signal that has already aborted", async () => {
    const { host: h, started } = host(1);
    const client: ITakeClient = createTakeClient(h, createCostCache(1024, 8));
    const stop: AbortController = new AbortController();
    stop.abort();
    const error: Error = await rejection(client.take("x", composition("x"), 24, stop.signal));
    assert.equal(error.name, "AbortError");
    assert.equal(started.length, 0);
  });

  test("retains a refusal at no cost", async () => {
    const { host: h, started } = host(1);
    const recent: ICostCache<ITakeResult> = createCostCache(1024, 8);
    const client: ITakeClient = createTakeClient(h, recent);
    const pending: Promise<ITakeResult> = client.take("refused", composition("refused"), 24);
    const request: ITakeRequest | undefined = started[0]?.posted[0];
    assert.ok(request !== undefined);
    started[0]?.answer({ kind: "refusal", id: request.id, refusal: REFUSAL, value: null });
    const result: ITakeResult = await pending;
    assert.deepEqual(result, { kind: "refusal", refusal: REFUSAL, value: null });
    assert.equal(recent.entries.size, 1);
    assert.equal(recent.cost, 0);
    assert.equal(await client.take("refused", composition("refused"), 24), result);
    assert.equal(posts(started), 1);
  });

  test("reuses a drawable refusal only as a preview and charges its packed motion", async () => {
    const { host: h, started } = host(1);
    const recent: ICostCache<ITakeResult> = createCostCache(1024, 8);
    const client = createTakeClient(h, recent);
    const input = composition("blocked");
    const preview = client.take("blocked", input, 24, undefined, true);
    const worker = started[0]!;
    const request = worker.posted[0];
    assert(request?.kind === "take" && request.preview === true);
    const value = made(96);
    worker.answer({ kind: "refusal", id: request.id, refusal: REFUSAL, value });
    const drawable = await preview;
    assert.deepEqual(drawable, { kind: "refusal", refusal: REFUSAL, value });
    assert.equal(recent.cost, 96);
    assert.equal(await client.take("blocked", input, 24, undefined, true), drawable);
    const strict = client.take("blocked", input, 24);
    const normal = worker.posted[1];
    assert(normal?.kind === "take" && normal.preview === undefined);
    worker.answer({ kind: "refusal", id: normal.id, refusal: REFUSAL, value: null });
    assert.deepEqual(await strict, { kind: "refusal", refusal: REFUSAL, value: null });
  });

  test("replaces a failed worker, retains nothing and retries the request", async () => {
    const { host: h, started } = host(1);
    const recent: ICostCache<ITakeResult> = createCostCache(1024, 8);
    const client: ITakeClient = createTakeClient(h, recent);
    const failing: Promise<ITakeResult> = client.take("f", composition("f"), 24);
    started[0]?.fail("worker crashed");
    const error: Error = await rejection(failing);
    assert.equal(error.message, "worker crashed");
    assert.equal(started[0]?.terminated, true);
    assert.equal(recent.entries.size, 0);

    const retried: Promise<ITakeResult> = client.take("f", composition("f"), 24);
    assert.equal(started.length, 2, "a new worker starts");
    assert.equal(started[1]?.posted.length, 1);
    answer(started[1], 8);
    assert.equal((await retried).kind, "take");
  });

  test("reads verdicts on the worker that last built the composition", async () => {
    const { host: h, started } = host(2);
    const client: ITakeClient = createTakeClient(h, createCostCache(1024, 8));
    const a: Promise<ITakeResult> = client.take("a", composition("a"), 24);
    const b: Promise<ITakeResult> = client.take("b", composition("b"), 24);
    answer(started[0], 8);
    answer(started[1], 8);
    await Promise.all([a, b]);

    const verdicts: Promise<unknown> = client.verdicts("b", composition("b"));
    assert.equal(started[0]?.posted.length, 1);
    assert.equal(started[1]?.posted.length, 2);
    const request: ITakeRequest | undefined = started[1]?.posted[1];
    assert.equal(request?.kind, "verdicts");
    started[1]?.answer({ kind: "error", id: request?.id ?? -1, message: "no bounds" });
    assert.equal((await rejection(verdicts)).message, "no bounds");
  });

  test("returns original verdict findings with or without a partial report", async (): Promise<void> => {
    const { host: h, started } = host(1);
    const client: ITakeClient = createTakeClient(h, createCostCache(1024, 8));
    const error: IAutoMovieConstraintError = {
      domain: "constraint", kind: "coverage", severity: "error", path: "performers.body",
      value: "absent", expected: "An installed body.", reason: "The named body is absent.",
      fix: "Select an installed body.", location: { subject: "reader", filmTime: 0 },
    };
    const warning: IAutoMovieConstraintError = {
      ...error, severity: "warning", path: "sway", location: { subject: "actor", filmTime: 1 },
    };
    for (const value of [null, { clean: false, text: "Bounds for the admitted actor", findings: [] }]) {
      const verdict: IVerdictsReady["verdicts"] = { success: false, value, errors: [error], warnings: [warning] };
      const pending = client.verdicts("a", composition("a"));
      const worker = started[0]!;
      const request = worker.posted.at(-1);
      assert(request?.kind === "verdicts");
      worker.answer(structuredClone({ kind: "verdicts", id: request.id, verdicts: verdict }));
      assert.deepEqual(await pending, verdict);
    }
  });

  test("names a composition by its caller's key alone, never by its contents", async () => {
    const { host: h, started } = host(2);
    const client: ITakeClient = createTakeClient(h, createCostCache(1024, 8));
    // One key shares one request whatever composition object it carries.
    const shared: Promise<ITakeResult>[] = [
      client.take("scene#0", composition("a"), 24),
      client.take("scene#0", composition("b"), 24),
    ];
    // Equal contents under two keys are two requests.
    const apart: Promise<ITakeResult> = client.take("scene#1", composition("a"), 24);
    assert.deepEqual(
      started.map((worker: IStarted): number => worker.posted.length),
      [1, 1],
    );
    answer(started[0], 8);
    answer(started[1], 8);
    const [first, second] = await Promise.all(shared);
    assert.equal(first, second);
    assert.notEqual(await apart, first);
  });
});
