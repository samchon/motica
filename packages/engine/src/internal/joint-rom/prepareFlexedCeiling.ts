import type {
  IAutoMovieAngleRange,
  IAutoMovieFlexedCeiling,
  IAutoMovieJointConstraint,
} from "@automovie/interface";

/**
 * Prepare the ceiling of an axis that rises with flexion: the interval's `max`
 * raised linearly by the coupling (`abductionFlexed`, `twistFlexed`) up to the
 * coupling's flexion and held beyond; extension keeps the neutral ceiling.
 * `null` when the axis is immobile or carries no coupling, so its interval
 * holds as declared.
 */
export function prepareFlexedCeiling(
  constraint: IAutoMovieJointConstraint,
  axis: "abduction" | "twist",
): ((flexion: number | null) => number) | null {
  const allowed: IAutoMovieAngleRange | null = constraint[axis];
  const flexed: IAutoMovieFlexedCeiling | null | undefined =
    axis === "abduction" ? constraint.abductionFlexed : constraint.twistFlexed;
  if (allowed === null || flexed === undefined || flexed === null) return null;
  const neutral: number = allowed.max;
  const rise: number = flexed.max - neutral;
  const full: number = flexed.flexion;
  return (flexion: number | null): number => {
    const raised: number = Math.min(1, Math.max(0, (flexion ?? 0) / full));
    return raised === 0 ? neutral : neutral + rise * raised;
  };
}
