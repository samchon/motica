import type { IAutoMovieErrorRange } from "@automovie/interface";

import { admitHumanFloor } from "./admitHumanFloor";
import { admitHumanRefusalAlternative } from "./admitHumanRefusalAlternative";
import { admitHumanRefusalBand } from "./admitHumanRefusalBand";
import { admitHumanRefusalInteger } from "./admitHumanRefusalInteger";
import { admitHumanRefusalReach } from "./admitHumanRefusalReach";
import { roundHumanRefusalCount } from "./roundHumanRefusalCount";
import { createHumanMotionAbort } from "./humanMotionAbort";

/** Read the admissible authored parameter while preparing a motion stage. */
export namespace HumanMotionBound {
  /**
   * Round to a whole count above or at the minimum.
   *
   * @param axis The parameter's name.
   * @param value The value given.
   * @param minimum The least count; 1 when absent.
   * @returns The whole count.
   * @throws {Error} `parameter` on `axis` when the
   *   count is below the floor (fix: set the axis to the stated range).
   */
  export function whole(
    axis: string,
    value: number,
    minimum: number = 1,
  ): number {
    return roundHumanRefusalCount(
      axis,
      value,
      minimum,
      createHumanMotionAbort,
    );
  }

  /**
   * Require a whole count without rounding.
   *
   * @param axis The parameter's name.
   * @param value The value given.
   * @param minimum The least count; 1 when absent.
   * @returns The count.
   * @throws {Error} `parameter` on `axis` when the
   *   value is not a whole number or is below the floor.
   */
  export function integer(
    axis: string,
    value: number,
    minimum: number = 1,
  ): number {
    return admitHumanRefusalInteger(
      axis,
      value,
      minimum,
      createHumanMotionAbort,
    );
  }

  /**
   * Require a value at or above the minimum.
   *
   * @param axis The parameter's name.
   * @param value The value given.
   * @param minimum The floor.
   * @param unit The value's unit; a pure number when empty.
   * @returns The value.
   * @throws {Error} `parameter` on `axis` when the
   *   value is below the floor.
   */
  export function least(
    axis: string,
    value: number,
    minimum: number,
    unit: string = "",
  ): number {
    return admitHumanFloor(
      axis,
      value,
      minimum,
      unit,
      false,
      createHumanMotionAbort,
    );
  }

  /**
   * Require a value strictly above the minimum.
   *
   * @param axis The parameter's name.
   * @param value The value given.
   * @param minimum The excluded floor.
   * @param unit The value's unit; a pure number when empty.
   * @returns The value.
   * @throws {Error} `parameter` on `axis` when the
   *   value is not above the floor.
   */
  export function above(
    axis: string,
    value: number,
    minimum: number,
    unit: string = "",
  ): number {
    return admitHumanFloor(
      axis,
      value,
      minimum,
      unit,
      true,
      createHumanMotionAbort,
    );
  }

  /**
   * Require a value in the band.
   *
   * `open` excludes the named ends. Infinite ends are reported as `null`.
   *
   * @param axis The parameter's name.
   * @param value The value given.
   * @param minimum The band's lower end.
   * @param maximum The band's upper end.
   * @param unit The value's unit; a pure number when empty.
   * @param open Which ends are excluded; none when absent.
   * @returns The value.
   * @throws {Error} `parameter` on `axis` when the
   *   value lies outside the band.
   */
  export function within(
    axis: string,
    value: number,
    minimum: number,
    maximum: number,
    unit: string = "",
    open?: IAutoMovieErrorRange["open"],
  ): number {
    return admitHumanRefusalBand(
      axis,
      value,
      minimum,
      maximum,
      unit,
      open,
      createHumanMotionAbort,
    );
  }

  /**
   * Require a length in the body's reachable band, in metres.
   *
   * @param axis The input that places the target, such as `handle`.
   * @param value The measured length, metres.
   * @param maximum The greatest length the body covers, metres.
   * @param minimum The least; 0 when absent.
   * @returns The length.
   * @throws {Error} `reach` on `axis` when the length
   *   lies outside the band (fix: place the target within it).
   */
  export function reach(
    axis: string,
    value: number,
    maximum: number,
    minimum: number = 0,
  ): number {
    return admitHumanRefusalReach(
      axis,
      value,
      maximum,
      minimum,
      createHumanMotionAbort,
    );
  }

  /**
   * Require one of the authored alternatives.
   *
   * @param axis The parameter's name.
   * @param value The value given.
   * @param values What it accepts.
   * @returns The value, as one of the alternatives.
   * @throws {Error} `parameter` on `axis` when the
   *   value is none of the alternatives.
   */
  export function one<Value extends string>(
    axis: string,
    value: string,
    values: readonly Value[],
  ): Value {
    return admitHumanRefusalAlternative(
      axis,
      value,
      values,
      createHumanMotionAbort,
    );
  }
}
