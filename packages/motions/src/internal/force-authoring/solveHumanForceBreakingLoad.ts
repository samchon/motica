import type { IAutoMovieMotionError, IAutoMovieResult,  IAutoMovieMotionHumanForce } from "@automovie/interface";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";


/** The constant horizontal pull that breaks a base at a declared instant. */
export function solveHumanForceBreakingLoad(
  props: IAutoMovieMotionHumanForce.IBreakingProps,
  filmTime?: number,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  const { mass, frequency, edge, duration: seconds } = props;
  const positive: readonly {
    axis: string;
    value: number;
    unit: string;
  }[] = [
    { axis: "mass", value: mass, unit: "kg" },
    { axis: "frequency", value: frequency, unit: "1/s" },
    { axis: "edge", value: edge, unit: "m" },
    { axis: "seconds", value: seconds, unit: "s" },
  ];
  for (const { axis, value, unit } of positive)
    if (value <= 0)
      return refuseHumanMotion({
        kind: "parameter",
        axis,
        value,
        feasible: {
          kind: "range",
          minimum: 0,
          maximum: null,
          unit,
          open: "minimum",
        },
        reason: `a pull breaks a base only with a positive ${axis}`,
        fix: `give a positive ${axis}`,
      }, filmTime);
  return { success: true, value: (edge * mass * frequency * frequency) / Math.expm1(frequency * seconds) };
}
