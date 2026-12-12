import type { IAutoMovieTrajectoryIntegrationError } from "@automovie/interface";

/** Include the last rejected step when the time resolution stops integration. */
export function formatMotionTrajectoryFailure(
  time: number,
  rejection: IAutoMovieTrajectoryIntegrationError.IRejection | undefined,
): string {
  return (
    `integrateMotionTrajectory: the step shrank below the resolution of ${time} s` +
    (rejection === undefined
      ? ""
      : `; last rejection ${rejection.kind}, h ${rejection.step} s, RMS ${rejection.rms}` +
        (rejection.physical === undefined ? "" : `, physical ${rejection.physical}`) +
        (rejection.probe === undefined ? "" : `, probe ${rejection.probe.time} s`))
  );
}
