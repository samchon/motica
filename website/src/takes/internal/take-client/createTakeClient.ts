import type {
  IPlaygroundComposition,
  ITake,
  ITakeRequest,
  ITakeResponse,
  IVerdictsReady,
} from "@automovie/gallery";
import type { ITakeResult } from "../../structures/ITakeResult";
import type { ICostCache } from "../cost-cache/ICostCache";
import { readCostCache } from "../cost-cache/readCostCache";
import { writeCostCache } from "../cost-cache/writeCostCache";
import type { ITakeClient } from "./ITakeClient";
import type { ITakeHost } from "./ITakeHost";
import type { ITakeJob } from "./ITakeJob";
import type { ITakePending } from "./ITakePending";
import type { ITakeSlot } from "./ITakeSlot";

/**
 * A take client over a host's workers and a cache of recent results.
 *
 * Requests wait in one queue and run on workers started on demand. Each caller
 * names its composition by a key its owner computed once, as Gaffer's
 * `LRUCache::get` takes the hash its node computed (GafferHQ/gaffer
 * include/Gaffer/Private/IECorePreview/LRUCache.inl), so the client never
 * serializes a composition. Callers of one key share its pending request; a
 * queued request leaves the queue when its last waiter leaves. A settled take
 * or refusal enters `recent`, which charges the packed backing buffer and
 * sampled surface data against the page's byte and entry budgets.
 * A failed request is never retained, so a later call retries it. Evicting a
 * result only stops the cache holding it: a view that holds the take keeps it.
 *
 * @param host Where the workers start.
 * @param recent The cache of settled results.
 * @returns The client.
 */
export function createTakeClient(
  host: ITakeHost,
  recent: ICostCache<ITakeResult>,
): ITakeClient {
  const queue: ITakeJob[] = [];
  const pool: ITakeSlot[] = [];
  const pending: Map<string, ITakePending> = new Map();

  // The latest successful composition on each worker, in completion order.
  // A worker keeps only its last performance for a subsequent verdict.
  const builders: Map<ITakeSlot, string> = new Map();
  let next: number = 0;

  function take(
    identity: string,
    composition: IPlaygroundComposition,
    fps: number,
    signal?: AbortSignal,
    preview: boolean = false,
  ): Promise<ITakeResult> {
    if (signal?.aborted === true) return Promise.reject(aborted());
    const key = takeKey(identity, preview);
    const cached: ITakeResult | undefined = readCostCache(recent, key);
    if (cached !== undefined)
      return follow(key, Promise.resolve(cached), signal);

    let entry: ITakePending | undefined = pending.get(key);
    if (entry === undefined) {
      const { job, response }: { job: ITakeJob; response: Promise<ITakeResponse> } =
        enqueue({ kind: "take", id: next++, composition, fps, ...(preview ? { preview } : {}) }, null, key);
      const made: ITakePending = {
        job,
        result: response
          .then((answer: ITakeResponse): ITakeResult => {
            if (answer.kind === "take")
              return retain(key, { kind: "take", take: answer.take });
            if (answer.kind === "refusal")
              return retain(key, { kind: "refusal", refusal: answer.refusal, value: answer.value });
            throw new Error(
              answer.kind === "error"
                ? answer.message
                : `The take worker answered a take with ${answer.kind}`,
            );
          })
          .finally((): void => {
            if (pending.get(key) === made) pending.delete(key);
          }),
      };
      pending.set(key, made);
      entry = made;
    }
    return follow(key, entry.result, signal, entry.job);
  }

  /** Enter a settled result at the cost of its recorded motion data. */
  function retain(key: string, result: ITakeResult): ITakeResult {
    const value = result.kind === "take" ? result.take : result.value;
    writeCostCache(
      recent,
      key,
      result,
      value === null ? 0 : takeCost(value),
    );
    return result;
  }

  async function verdicts(
    identity: string,
    composition: IPlaygroundComposition,
  ): Promise<IVerdictsReady["verdicts"]> {
    const key = takeKey(identity, false);
    let builder: ITakeSlot | null = null;
    for (const [slot, built] of builders) if (built === key) builder = slot;
    const answer: ITakeResponse = await enqueue(
      { kind: "verdicts", id: next++, composition },
      builder,
      key,
    ).response;
    if (answer.kind === "verdicts") return answer.verdicts;
    throw new Error(
      answer.kind === "error"
        ? answer.message
        : `The take worker answered verdicts with ${answer.kind}`,
    );
  }

  /** One caller's wait on a shared take, which it may abandon. */
  function follow(
    key: string,
    answer: Promise<ITakeResult>,
    signal: AbortSignal | undefined,
    job?: ITakeJob,
  ): Promise<ITakeResult> {
    // A caller without a signal waits to the end, so it keeps the take queued.
    if (job !== undefined) job.waiting++;
    if (signal === undefined) return answer;
    return new Promise(
      (
        resolve: (result: ITakeResult) => void,
        reject: (error: unknown) => void,
      ): void => {
        function finish(): void {
          signal!.removeEventListener("abort", abandon);
          if (job !== undefined) job.waiting--;
        }
        function abandon(): void {
          const error: DOMException = aborted();
          finish();
          reject(error);
          if (job === undefined || job.waiting !== 0) return;

          const at: number = queue.indexOf(job);
          if (at !== -1) {
            queue.splice(at, 1);
            pending.delete(key);
            job.fail(error);
          }
        }
        answer.then(
          (result: ITakeResult): void => {
            if (signal.aborted) return;
            finish();
            resolve(result);
          },
          (error: unknown): void => {
            if (signal.aborted) return;
            finish();
            reject(error);
          },
        );
        if (signal.aborted) abandon();
        else signal.addEventListener("abort", abandon, { once: true });
      },
    );
  }

  /** Queue a request and start whatever the pool can take. */
  function enqueue(
    request: ITakeRequest,
    owner: ITakeSlot | null,
    key: string,
  ): { job: ITakeJob; response: Promise<ITakeResponse> } {
    let job!: ITakeJob;
    const response: Promise<ITakeResponse> = new Promise(
      (
        resolve: (response: ITakeResponse) => void,
        reject: (error: Error) => void,
      ): void => {
        job = { request, key, owner, waiting: 0, answer: resolve, fail: reject };
      },
    );
    queue.push(job);
    dispatch();
    return { job, response };
  }

  /** Hand every queued request a worker can take to one, in the queue's order. */
  function dispatch(): void {
    for (const job of [...queue]) {
      let slot: ITakeSlot | undefined;
      if (job.owner !== null && pool.includes(job.owner)) {
        // A verdict waits for the worker that keeps its performance.
        if (job.owner.job !== null) continue;
        slot = job.owner;
      } else
        slot =
          pool.find((s: ITakeSlot): boolean => s.job === null) ??
          (pool.length < host.limit() ? spawn() : undefined);
      if (slot === undefined) return;
      queue.splice(queue.indexOf(job), 1);
      slot.job = job;
      slot.worker.postMessage(job.request);
    }
  }

  /** Start one worker; a worker that throws outside an answer is replaced. */
  function spawn(): ITakeSlot {
    const made: ITakeSlot = {
      worker: host.spawn(
        (response: ITakeResponse): void => {
          const job: ITakeJob | null = made.job;
          made.job = null;
          if (job !== null) {
            builders.delete(made);
            if (
              response.kind === job.request.kind &&
              (response.kind === "take" || response.verdicts.value !== null)
            ) {
              builders.set(made, job.key);
            }
            job.answer(response);
          }
          dispatch();
        },
        // Its request fails and the queue goes on.
        (message: string): void => {
          pool.splice(pool.indexOf(made), 1);
          builders.delete(made);
          made.worker.terminate();
          made.job?.fail(new Error(message));
          made.job = null;
          dispatch();
        },
      ),
      job: null,
    };
    pool.push(made);
    return made;
  }

  /** The caller stopped waiting before its result arrived. */
  function aborted(): DOMException {
    return new DOMException("The view stopped waiting", "AbortError");
  }

  return { take, verdicts };
}

/** A preview can retain motion from a refusal, so it owns a different cache entry. */
function takeKey(identity: string, preview: boolean): string {
  return `${preview ? "preview" : "take"}:${identity}`;
}

/** Count the data retained by one cached take, including shared mesh topology once. */
function takeCost(take: ITake): number {
  let bytes: number = take.track.values.buffer.byteLength;
  const arrays: Set<readonly number[]> = new Set();
  function add(data: readonly number[] | null): void {
    if (data === null || arrays.has(data)) return;
    arrays.add(data);
    // Numeric fields occupy up to eight bytes each in the stored arrays.
    bytes += 32 + 8 * data.length;
  }
  for (const track of take.water ?? []) {
    add(track.topology.uvs);
    add(track.topology.indices);
    for (const { mesh, flow } of track.surfaces) {
      add(mesh.positions);
      add(mesh.normals);
      add(flow);
    }
    for (const spray of track.spray ?? [])
      bytes += (spray?.particles.length ?? 0) * 96;
  }
  const softTracks = take.cloth === undefined
    ? take.textiles ?? []
    : [take.cloth, ...(take.textiles ?? [])];
  for (const { topology, frames } of softTracks) {
    add(topology.uvs);
    add(topology.indices);
    for (const { mesh } of frames) {
      add(mesh.positions);
      add(mesh.normals);
    }
  }
  for (const fracture of take.fractures ?? [])
    for (const { geometry } of fracture.parts)
      if (geometry.type === "mesh") {
        add(geometry.mesh.indices);
        add(geometry.mesh.uvs);
        add(geometry.mesh.positions);
        add(geometry.mesh.normals);
      }
  return bytes;
}
