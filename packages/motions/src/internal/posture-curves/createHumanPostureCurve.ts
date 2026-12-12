import type {
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

/**
 * A constant posture curve: every read is the curve's one record, immutable
 * as every posture read is — a caller that changes it copies on write — so a
 * posture whose goals carry a family's readers (functions a deep clone cannot
 * carry) serves as well as plain data.
 * Parameter posture: The posture the curve holds.
 * Returns: The curve's reader, the same posture at every `t`.
 */
export function createHumanPostureCurve(
  posture: IAutoMovieMotionHumanPosture,
): IAutoMovieMotionHumanActionPlan.Read {
  return (): IAutoMovieMotionHumanPosture => posture;
}
