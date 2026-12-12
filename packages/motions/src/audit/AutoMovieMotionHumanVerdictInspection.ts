import type { IAutoMovieActingRhythmError, IAutoMovieMotionError, IAutoMovieMotionHumanVerdicts } from "@automovie/interface";

import type { IHumanVerdictInspectionPacket as Packet } from "../internal/verdict-inspection/IHumanVerdictInspectionPacket";
import { inspectHumanVerdictReport } from "../internal/verdict-inspection/inspectHumanVerdictReport";
import { readHumanVerdictInspection, readPreparedHumanMotion } from "../internal/verdict-inspection/readHumanVerdictInspection";

/**
 * The verdict report of a performance as the shared inspection findings and
 * coverage of a capture or a delivery.
 *
 * A finding's identity is its bound (`check` is `human-<bound>` and `code`
 * `<bound>-exceeded`, `human-timing` and `timing-faulty` for the schedule), the
 * performer's subject or the pair's `a+b` as its key, and the performer's
 * entity path or both paths of a pair. The action and its occurrence stay in
 * the message, so a repair that moves the worst reading into another action
 * keeps the finding. A bound read once per unsolved span (`skate`, `loose`,
 * `afloat`, `unloaded`) keeps its worst reading; the `timing` faults of one
 * performer are one finding whose rank is their count.
 *
 * ```ts
 * const { findings, coverage } =
 *   AutoMovieMotionHumanVerdictInspection.read({
 *     performance,
 *     paths: { a: "film.performers[0]" },
 *   });
 * ```
 */
export namespace AutoMovieMotionHumanVerdictInspection {
  /**
   * Map an existing verdict report to shared inspection findings and coverage.
   *
   * @param report The report.
   * @param performers The report's performers in order, with authored paths.
   * @param start The performance second the film's first frame shows: each
   *   reading's second is reported less it, on the film's clock; 0 when absent.
   *   The schedule's timing faults carry no reading's second and are kept as
   *   they are.
   * @returns The findings and coverage of one inspection packet.
   */
  export function fromReport(
    report: IAutoMovieMotionHumanVerdicts.IReport,
    performers: readonly IAutoMovieMotionHumanVerdicts.IPerformer[],
    start: number = 0,
  ): Packet {
    return inspectHumanVerdictReport(report, performers, start);
  }

  /**
   * Read a performance and its authored paths as an inspection packet.
   *
   * A film that shows part of its performance (`start`, `end`) is judged on
   * the frames it shows: every bound is read over that window as a film of its
   * own (`AutoMovieMotionHumanVerdicts.read`'s span), so a bound that keeps
   * one worst reading takes the worst inside the window and a worse lead-in
   * reading hides nothing the film shows, and each reading is reported on the
   * film's clock.
   *
   * @param source The performance, the film's entity path of each performer
   *   and the window the film shows.
   * @returns The findings and coverage rows of one inspection packet.
   * @throws {Error} When a performer has no path.
   * @throws {Error} When the window does not lie within
   *   the performance or ends before it starts.
   */
  export function read(source: IAutoMovieMotionHumanVerdicts.ISource): Packet {
    return readHumanVerdictInspection(source);
  }

  /**
   * Read prepared motion findings for immediate display. Requires no pose
   * sampling. Timed findings use the displayed film clock, and world points
   * and untimed findings keep their authored locations.
   *
   * @param source The prepared performance and optional displayed window.
   * @returns The prepared errors and warnings inside that window.
   */
  export function readPreparedMotion(
    source: Pick<IAutoMovieMotionHumanVerdicts.ISource, "performance" | "start" | "end">,
  ): readonly (IAutoMovieMotionError | IAutoMovieActingRhythmError)[] {
    return readPreparedHumanMotion(source);
  }
}
