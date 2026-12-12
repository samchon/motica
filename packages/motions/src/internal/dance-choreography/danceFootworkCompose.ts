import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanDanceTrajectory,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import { composeMotionHumanAction } from "../phase-clock/composeMotionHumanAction";
import { motionClock } from "../phase-clock/motionClock";
import { humanBaseStill } from "../stance-preparation/humanBaseStill";
import type { IDanceFootworkFoot } from "./IDanceFootworkFoot";
import { danceFootworkCarry } from "./danceFootworkCarry";
import { prepareDanceFootworkFeet } from "./prepareDanceFootworkFeet";

/**
 * Compose a keyed dance's trajectory into its plan: both feet's rows and
 * contacts, the carriage row, and the clock of its instants.
 *
 * @param body The dancer's body.
 * @param entry The entry posture, the plan's base.
 * @param trajectory The trajectory.
 * @param support What a bearing foot stands on.
 * @param feet The feet the caller already built from the trajectory's keys
 * and its end under the same support (`foot`); built here when absent.
 * @returns The plan with any composition findings.
 */
export function danceFootworkCompose(
  body: IAutoMovieMotionHumanBody,
  entry: IAutoMovieMotionHumanPosture,
  trajectory: IAutoMovieMotionHumanDanceTrajectory,
  support: IAutoMovieMotionHumanContactWindow["support"],
  feet?: Readonly<Record<AutoMovieHumanSide, IDanceFootworkFoot>>,
): ReturnType<typeof composeMotionHumanAction> {
  const { left, right } = feet ?? prepareDanceFootworkFeet(body, trajectory, support);
  return composeMotionHumanAction({
    base: humanBaseStill(trajectory.end, entry, [
      ...left.contacts,
      ...right.contacts,
      ...(trajectory.holds ?? []).map(
        (
          hold: IAutoMovieMotionHumanDanceTrajectory.IHold,
        ): IAutoMovieMotionHumanContactWindow => ({
          part: `${hold.side}Hand`,
          kind: "grip",
          start: hold.start,
          end: hold.end,
          support: { kind: "person", subject: hold.subject, bone: hold.bone },
        }),
      ),
    ]),
    clock: motionClock(trajectory.end, trajectory.instants),
    primitives: [
      danceFootworkCarry(
        body,
        trajectory.end,
        trajectory.hips,
        trajectory.yaw,
        trajectory.joints,
        trajectory.hands,
      ),
      left.primitive,
      right.primitive,
    ],
  });
}
