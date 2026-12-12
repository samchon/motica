import type { IAutoMovieMotionError, IAutoMovieMotionHumanWalkParams, IAutoMovieResult } from "@automovie/interface";

import { WALK_TEMPO_HOLD } from "../walk-tempo/WALK_TEMPO_HOLD";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/**
 * Refuse an unsteady walk option outside the range its gait clock keeps.
 *
 * A limp's share moves stance time between the legs, and the clock holds every
 * step within `WALK_TEMPO_HOLD` of its planned time, so a larger share would
 * be clamped unseen: the share lies in (0, WALK_TEMPO_HOLD]. A step width is a
 * side-to-side distance, at least 0 (0 sets the feet on one line, a tandem
 * walk). An unevenness multiplies the walk's drawn step-to-step variation,
 * which the same hold bounds, so it needs only to be at least 0.
 */
export function admitUnsteadyWalk(
  props: IAutoMovieMotionHumanWalkParams,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  const ranges: readonly [
    axis: string,
    value: number | undefined,
    minimum: number,
    maximum: number | null,
    open: boolean,
  ][] = [
    ["limp.share", props.limp?.share, 0, WALK_TEMPO_HOLD, true],
    ["width", props.width, 0, null, false],
    ["unevenness", props.unevenness, 0, null, false],
  ];
  for (const [axis, value, minimum, maximum, open] of ranges)
    if (
      value !== undefined &&
      !(
        (open ? value > minimum : value >= minimum) &&
        (maximum === null || value <= maximum)
      )
    ) {
      const range: string = `${open ? "(" : "["}${minimum}, ${maximum === null ? "∞)" : `${maximum}]`}`;
      return {
        success: false,
        value: null,
        errors: [toHumanMotionError({
          kind: "parameter",
          axis,
          value,
          feasible: { kind: "range", minimum, maximum, unit: "", ...(open ? { open: "minimum" } : {}) },
          reason: `the walk's ${axis} ${value} lies outside ${range}`,
          fix: `give ${axis} within ${range}`,
        })],
      };
    }
  return { success: true, value: undefined };
}
