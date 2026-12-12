import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  AutoMovieHumanSide,
  IAutoMovieMotionHumanPropFlight,
  IAutoMovieMotionPropLaunch,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { IHumanPerformanceState } from "../../performance-state/IHumanPerformanceState";
import { prepareTouches as humanPropCatchHandsPrepareTouches } from "../../prop-interception/human-prop-catch-hands/prepareTouches";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Verify opted-in palm handbacks after placement and collision resolution.
 * Legacy launches use no tagged predecessor.
 */
export function admitHandbacks(
  self: IHumanPerformanceState,
  subject: string,
  flights: readonly IAutoMovieMotionHumanPropFlight.IFlight[],
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  for (const [index, flight] of flights.entries()) {
    const incoming: IAutoMovieMotionPropLaunch | undefined =
      flight.published.continues;
    if (incoming === undefined) continue;

    const before: IAutoMovieMotionHumanPropFlight.IFlight | undefined =
      flights[index - 1];
    if (
      before?.published !== incoming ||
      before.launch >= flight.launch ||
      before.supersededAt !== flight.launch
    )
      return refuseHumanMotion({
        kind: "reach",
        performer: flight.source.subject,
        act: flight.source.name,
        axis: "ball",
        value: subject,
        reason:
          "the anchored launch does not own the ball at the final palm touch",
        fix: "anchor the immediate incoming ball launch",
      }, flight.launch);

    const origin: IAutoMovieRigidTransform = before.frame(flight.launch);
    const next: IAutoMovieRigidTransform = flight.frame(flight.launch);
    const error: number = Math.hypot(
      origin.position.x - next.position.x,
      origin.position.y - next.position.y,
      origin.position.z - next.position.z,
    );
    const turn: IAutoMovieQuaternion = origin.rotation;
    const other: IAutoMovieQuaternion = next.rotation;
    const aligned: number = Math.hypot(
      turn.x - other.x,
      turn.y - other.y,
      turn.z - other.z,
      turn.w - other.w,
    );
    const negated: number = Math.hypot(
      turn.x + other.x,
      turn.y + other.y,
      turn.z + other.z,
      turn.w + other.w,
    );
    if (error > 1e-6 || Math.min(aligned, negated) > 1e-6)
      return refuseHumanMotion({
        kind: "reach",
        performer: flight.source.subject,
        act: flight.source.name,
        axis: "ball",
        value: subject,
        reason: `the final flight changes the ball's frame at the palm touch (${error} m position error)`,
        fix: "keep the ball at its displayed incoming frame",
      }, flight.launch);

    const { sphere, touching }: IAutoMovieMotionPropLaunch = flight.published;
    if (
      sphere !== undefined &&
      touching !== undefined &&
      touching.length > 0 &&
      touching.every((side: AutoMovieHumanSide): boolean =>
        humanPropCatchHandsPrepareTouches(
          self,
          flight.source.subject,
          side,
          sphere,
        )(flight.launch, origin),
      )
    )
      continue;

    return refuseHumanMotion({
      kind: "reach",
      performer: flight.source.subject,
      act: flight.source.name,
      axis: "ball",
      value: subject,
      reason: "the final fitted palm misses the ball at the touch",
      fix: "bring the touching hand to the incoming sphere",
    }, flight.launch);
  }
  return { success: true, value: undefined };
}
