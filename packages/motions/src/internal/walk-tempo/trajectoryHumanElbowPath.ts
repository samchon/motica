import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanArmTrajectory,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanArmObservationLimbs } from "../arm-observation/prepareHumanArmObservationLimbs";
import { humanArmPlannedPlanned } from "../arm-pose-planning/humanArmPlannedPlanned";
import type { ITrajectoryHumanElbowPathProps } from "./ITrajectoryHumanElbowPathProps";
import { trajectoryHumanElbowPathSide } from "./trajectoryHumanElbowPathSide";

/**
 * An arm's change of elbow path over a stretch of a continued trajectory, planned
 * by the trajectory planner (`humanArmPlannedPlanned`).
 *
 * A trajectory that continues an arm's swivel from one instant to the next keeps it
 * on one elbow path: where the arc of swivels that takes the hand's asked turn
 * vanishes while another path takes it (`readHumanLimbFit`), no
 * continuation reaches the other path, and a jump between two frames would
 * swing the elbow across in no time. The hand's change is planned instead as
 * one hold over the stretch, from the arm the trajectory had at the stretch's start
 * and on the goal's site at every waypoint, the planner free to move the elbow
 * between them and its own constraints (clearance, speed) admitting the path or
 * refusing it. The rest of the plan is the plan's own.
 * @param props The body, the arm, the stretch's seconds and the plan's
 * instants among them, the plan's posture and the arm the stretch starts with.
 * @returns The arm planned over the stretch.
 * When no trajectory meets the planner's constraints
 * (`HumanArmTrajectory.solve`).
 */
export function trajectoryHumanElbowPath(
  props: ITrajectoryHumanElbowPathProps,
): IAutoMovieResult<IAutoMovieMotionHumanArmTrajectory.Played, IAutoMovieMotionError, null> {
  const { body, limb, times, instants, posture, rest, hold } = props;
  const side: AutoMovieHumanSide = trajectoryHumanElbowPathSide(limb);
  const left: boolean = side === "left";
  const start: number = times[0]!;
  const end: number = times.at(-1)!;
  const others: ReturnType<typeof prepareHumanArmObservationLimbs> =
    prepareHumanArmObservationLimbs(side);
  // The posture so far the arm is planned against: the plan's own, the
  // planned arm's goal left out.
  function without(t: number): IAutoMovieMotionHumanPosture {
    const at: IAutoMovieMotionHumanPosture = posture(t);
    return { ...at, limbs: others(at.limbs) };
  }
  const played: ReturnType<typeof humanArmPlannedPlanned> = humanArmPlannedPlanned(
    body,
    {
      start,
      ready: start,
      relax: end,
      end,
      knots: instants.filter((t: number): boolean => t > start && t < end),
    },
    [
      {
        side,
        rest,
        ...(hold === undefined ? {} : { hold }),
        goal: (
          _: IAutoMovieMotionHumanPosture,
          t: number,
        ): IAutoMovieHumanLimbGoal => {
          const { limbs }: IAutoMovieMotionHumanPosture = posture(t);
          return left ? limbs.leftArm! : limbs.rightArm!;
        },
        weight: (): number => 1,
      },
    ],
    without,
  );
  return played.success ? { ...played, value: played.value[0]! } : played;
}
