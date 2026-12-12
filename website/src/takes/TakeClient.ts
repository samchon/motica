import type {
  IPlaygroundComposition,
  ITakeResponse,
  IVerdictsReady,
} from "@automovie/gallery";
import { createCostCache } from "./internal/cost-cache/createCostCache";
import type { ITakeClient } from "./internal/take-client/ITakeClient";
import type { ITakeWorker } from "./internal/take-client/ITakeWorker";
import { createTakeClient } from "./internal/take-client/createTakeClient";
import type { ITakeResult } from "./structures/ITakeResult";

/**
 * The page's side of the take workers: the one path by which a scene view and
 * the playground compute a composition.
 *
 * Requests wait in one queue and run on workers made on demand. Callers share
 * pending work and reuse recent completed takes and refusals, up to 32 MiB of
 * motion data and 64 results. A queued take leaves the queue when its
 * last waiter leaves, so scrolling past a gallery does not hold the views the
 * visitor stops at.
 */
export namespace TakeClient {
  /** What computing a composition gives. */
  export type Result = ITakeResult;

  /** Motion data bytes the page retains across recent results. */
  const MAX_RETAINED_BYTES: number = 32 * 1024 * 1024;

  /** Recent results the page retains, whatever their bytes. */
  const MAX_RETAINED_ENTRIES: number = 64;

  const client: ITakeClient = createTakeClient(
    {
      spawn(
        answer: (response: ITakeResponse) => void,
        fail: (message: string) => void,
      ): ITakeWorker {
        const worker: Worker = new Worker(
          new URL("./package/TakeWorker.ts", import.meta.url),
        );
        worker.onmessage = (event: MessageEvent<ITakeResponse>): void =>
          answer(event.data);
        // A worker that throws outside an answer, as when its code fails to
        // load, is replaced.
        worker.onerror = (event: ErrorEvent): void => {
          event.preventDefault();
          fail(event.message || "The take worker stopped with an error");
        };
        return worker;
      },
      // One worker per logical core but one, which the page's main thread
      // keeps for drawing and input.
      limit: (): number => Math.max(1, (navigator.hardwareConcurrency || 1) - 1),
    },
    createCostCache<Result>(MAX_RETAINED_BYTES, MAX_RETAINED_ENTRIES),
  );

  /**
   * Compute a composition's take, or read it from this page's cache.
   *
   * @param key The composition's identity at `fps`, computed once by its
   *   owner; equal keys name equal compositions.
   * @param composition The composition.
   * @param fps Frames a second of its track.
   * @param signal Aborted when the caller stops waiting. A take a worker
   *   already started still runs and can be reused.
   * @param preview Whether to request a failed performance's drawable value.
   * @returns The take or the packages' refusal.
   * @throws {DOMException} An `AbortError` when `signal` aborts first.
   * @throws {Error} When the worker fails outside the packages' refusals.
   */
  export function take(
    key: string,
    composition: IPlaygroundComposition,
    fps: number,
    signal?: AbortSignal,
    preview?: boolean,
  ): Promise<Result> {
    return client.take(key, composition, fps, signal, preview);
  }

  /**
   * Read every physical bound on a composition's performance, on the worker
   * that built it when that worker is still there.
   *
   * @param key The composition's identity, as `take` was given it.
   * @param composition The composition.
   * @returns The report and the packages' findings, including any partial report.
   * @throws {Error} When the worker fails or answers with an unexpected message.
   */
  export function verdicts(
    key: string,
    composition: IPlaygroundComposition,
  ): Promise<IVerdictsReady["verdicts"]> {
    return client.verdicts(key, composition);
  }
}
