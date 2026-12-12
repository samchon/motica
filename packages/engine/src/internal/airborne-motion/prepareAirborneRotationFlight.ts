import type {
  IAutoMovieIntegrateAirborneRotation,
  IAutoMovieIntegrateMotionTrajectory,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

/**
 * Expose an admitted numeric interval as an airborne flight.
 */
export function prepareAirborneRotationFlight(
  trajectory: IAutoMovieIntegrateMotionTrajectory.ITrajectory,
  count: number,
): IAutoMovieIntegrateAirborneRotation.IFlight {
  const variations: readonly number[] = Array.from(
    { length: count },
    (_: unknown, i: number): number => 3 * i,
  );
  const orientation: (t: number) => IAutoMovieQuaternion | null =
    trajectory.orientation ??
    ((t: number): IAutoMovieQuaternion | null => trajectory.at(t).q);
  return {
    start: trajectory.start,
    end: trajectory.end,
    h: trajectory.h,
    knots: trajectory.knots,
    orientation: (t: number): IAutoMovieQuaternion => orientation(t)!,
    variations: (t: number): IAutoMovieVector3[] => {
      const x: number[] = trajectory.at(t).x;
      return variations.map(
        (first: number): IAutoMovieVector3 => ({
          x: x[first]!,
          y: x[first + 1]!,
          z: x[first + 2]!,
        }),
      );
    },
  };
}
