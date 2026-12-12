import { admitQuadrupedLocomotionArchetype } from "../internal/quadruped-gait/admitQuadrupedLocomotionArchetype";
import { camelQuadrupedLocomotionArchetype } from "../internal/quadruped-gait/camelQuadrupedLocomotionArchetype";
import { deerQuadrupedLocomotionArchetype } from "../internal/quadruped-gait/deerQuadrupedLocomotionArchetype";
import type { AutoMovieArchetypeQuadrupedGait } from "./AutoMovieArchetypeQuadrupedGait";
import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";

/**
 * Builds camel and sika speed tables from authored periods and contact times
 * and validates complete caller-supplied gait tables.
 */
export namespace AutoMovieArchetypeQuadrupedLocomotion {
  /** One SI clock with separate fore and hind contact durations. */
  export interface IClock {
    /**
     * Positive speed in metres per second. Speeds increase strictly across
     * rows.
     *
     * @exclusiveMinimum 0
     */
    speed: number;
    /**
     * Positive stride period in seconds.
     *
     * @exclusiveMinimum 0
     */
    stride: number;
    /**
     * Positive fore contact seconds, strictly shorter than the stride.
     *
     * @exclusiveMinimum 0
     */
    foreStance: number;
    /**
     * Positive hind contact seconds, strictly shorter than the stride.
     *
     * @exclusiveMinimum 0
     */
    hindStance: number;
  }

  /** Adds an authored running pace to the camel's observed walk. */
  export interface ICamel {
    /** One or more running-pace clocks in increasing speed order. */
    pace: readonly IClock[];
  }

  /** Supplies an authored sika trot, with an optional faster gallop. */
  export interface IDeerTrot {
    /** Required clocks for the diagonal trot, slowest first. */
    trot: readonly IClock[];
    /** Optional faster rotary-gallop clocks, slowest first. */
    gallop?: readonly IClock[];
  }

  /** Supplies an authored sika rotary gallop without a trot. */
  export interface IDeerGallop {
    /** Omit the trot to use the walk and rotary gallop. */
    trot?: undefined;
    /** Required clocks for the rotary gallop, slowest first. */
    gallop: readonly IClock[];
  }

  /**
   * Adds either or both of the authored sika trot and rotary gallop above the
   * walk.
   */
  export type IDeer = IDeerTrot | IDeerGallop;

  /**
   * Adds authored running-pace clocks above the measured camel walk.
   *
   * Left and right lateral pairs land one half stride apart. The pace uses the
   * walk's pose ranges and the caller's timing, with zero stride spread.
   *
   * @param params One or more pace clocks in increasing speed order.
   * @returns A validated absolute table with walk and pace.
   * The failure reports these input findings. For an empty or invalid authored clock
   *   sequence, including a pace that starts at or below the walk.
   */
  export function camel(
    params: ICamel,
  ): AutoMovieArchetype.IAdmission<AutoMovieArchetypeQuadrupedGait.ITable> {
    return camelQuadrupedLocomotionArchetype(params);
  }

  /**
   * Adds an authored diagonal trot, rotary gallop or both above the sika walk.
   *
   * Trot uses opposite diagonal pairs. The rotary phase order from left fore is
   * left hind, right hind and right fore. The faster gaits use the walk's pose
   * ranges. Their timing uses the caller's clocks with zero stride spread.
   *
   * @param params One or both nonempty authored gait sequences. Within each,
   *   clocks increase by speed. Trot starts below gallop when both are
   *   present.
   * @returns The validated absolute table containing the supplied gaits.
   * The failure reports these input findings. If both authored sequences are absent
   *   or the admitted clock or gait order is invalid.
   */
  export function deer(params: IDeer): AutoMovieArchetype.IAdmission<AutoMovieArchetypeQuadrupedGait.ITable> {
    return deerQuadrupedLocomotionArchetype(params);
  }

  /**
   * Validates and copies the clock and pose inputs for a complete gait table.
   *
   * The table declares the four limbs, left fore first, with their pairs and
   * sides (`AutoMovieArchetypeQuadrupedGait.LIMBS`). Automatic gaits start at
   * increasing speeds. Each after the slowest has an entry rule, and
   * explicit-only gaits have none. The four touchdown phases lie below one,
   * with left fore at zero. A backward gait, when the table names one, is one
   * of its explicit-only gaits.
   *
   * @param table Caller-owned gait table with declared clocks and pose inputs.
   * @returns An independent snapshot of the admitted table, including copied
   *   row, phase and pose records.
   * The failure reports these input findings. For other limbs, invalid scalar
   *   measurements, gait choices, ordering, touchdown phases or transition
   *   rules.
   */
  export function admit(
    table: AutoMovieArchetypeQuadrupedGait.ITable,
  ): AutoMovieArchetype.IAdmission<AutoMovieArchetypeQuadrupedGait.ITable> {
    return admitQuadrupedLocomotionArchetype(table);
  }
}
