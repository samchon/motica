import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionManner,
} from "@automovie/interface";

import { DRILL_ROWS } from "../internal/exercise-drill/DRILL_ROWS";
import { mirrorDrillRow } from "../internal/exercise-drill/mirrorDrillRow";
import { prepareDrill } from "../internal/exercise-drill/prepareDrill";

/** Bodyweight drills, stretches and balance poses on the standing entry. */
export namespace AutoMovieMotionHumanDrill {
  /**
   * The rows:
   *
   * - `squat`: a bodyweight squat, arms held forward, on both feet;
   * - `kneeRaise`: the working knee drawn to hip height and lowered, on the
   *   other foot;
   * - `quadStretch`: the working heel drawn to the buttock by its hand, on the
   *   other foot;
   * - `sideStretch`: the working arm overhead, the trunk bent away from it;
   * - `shoulderStretch`: the working arm across the chest, the other forearm
   *   pressing it in;
   * - `neckStretch`: the head tilted toward the working shoulder;
   * - `treePose`: the working sole against the bearing thigh, the arms
   *   overhead, on the other foot.
   */
  export type Kind =
    | "squat"
    | "kneeRaise"
    | "quadStretch"
    | "sideStretch"
    | "shoulderStretch"
    | "neckStretch"
    | "treePose";

  /** A drill on the standing entry. */
  export interface IDrill {
    /** The row. */
    kind: Kind;

    /** The working side; `right` when absent. */
    side?: AutoMovieHumanSide;

    /**
     * Positive whole repetitions; the row's own when absent.
     * @minimum 1
     * @multipleOf 1
     */
    count?: number;

    /**
     * Seconds a held pose lasts, at least 0; the row's own when absent.
     * @minimum 0
     */
    hold?: number;

    /** Keep the last pose through the end; return to standing when absent. */
    stay?: boolean;

    /** Tempo of the moves and scale of the holds. */
    manner?: IAutoMovieMotionManner;
  }

  /**
   * Perform a drill row on the standing entry.
   *
   * `enter` sets up the first pose. Each repetition emits its departure and
   * arrival cues with a one-based suffix, such as `lower1`, `bottom1`,
   * `rise1`, `top1`; a held stretch or pose arrives at `held1` and holds.
   * `release` returns to the entry unless `stay` is set, and `relax` ends the
   * act, where cuts to `stand`, `walk` and `workout` are admitted. The row's
   * bearing feet keep their entry soles throughout; the keyed poses are the
   * support's fit preferences. A left side reflects the row through the
   * body's midplane.
   *
   * Row angles and seconds are provisional, after ACSM's Guidelines for
   * Exercise Testing and Prescription, 11th ed.
   *
   * @param context The standing entry with its bearing feet planted.
   * @returns The drill cues and support windows, or findings for an
   *   unavailable entry, invalid count or hold, or refused support fit.
   * @mechanics delegated
   */
  export function drill(
    context: IAutoMovieMotionHumanActionContext<IDrill>,
  ): ReturnType<typeof prepareDrill> {
    const { kind, side, ...options }: IDrill = context.params;
    return prepareDrill(
      context,
      mirrorDrillRow(DRILL_ROWS[kind], side ?? "right"),
      options,
    );
  }
}
