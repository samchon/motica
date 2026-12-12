import type { IPlaygroundComposition, IVerdictsReady } from "@automovie/gallery";
import type { ITakeResult } from "../../structures/ITakeResult";

/** A page's take client: shared requests, a worker pool and recent results. */
export interface ITakeClient {
  /**
   * Compute a composition's take, or read it from the recent results.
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
  take(
    key: string,
    composition: IPlaygroundComposition,
    fps: number,
    signal?: AbortSignal,
    preview?: boolean,
  ): Promise<ITakeResult>;

  /**
   * Read every physical bound on a composition's performance, on the worker
   * that built it when that worker is still there.
   *
   * @param key The composition's identity, as `take` was given it.
   * @param composition The composition.
   * @returns The report and the packages' findings, including any partial report.
   * @throws {Error} When the worker fails or answers with an unexpected message.
   */
  verdicts(
    key: string,
    composition: IPlaygroundComposition,
  ): Promise<IVerdictsReady["verdicts"]>;
}
