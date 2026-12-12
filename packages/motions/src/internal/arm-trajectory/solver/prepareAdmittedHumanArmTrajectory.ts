import type { AutoMovieHumanSide } from "@automovie/interface";

import type { IContext as IHumanArmTrajectoryModelContext } from "../human-arm-trajectory-model/IContext";
import type { IArm as IHumanArmTrajectoryArm } from "../human-arm-trajectory/IArm";
import type { IProblem as IHumanArmTrajectoryProblem } from "../human-arm-trajectory/IProblem";
import { mirrorHumanArmTrajectory } from "../mirrorHumanArmTrajectory";
import {
  prepareHumanArmTrajectoryContext,
} from "../prepareHumanArmTrajectoryContext";
import type { IAdmittedHumanArmTrajectory } from "./IAdmittedHumanArmTrajectory";
import type { IHumanArmTrajectoryHeldWaypoints } from "./IHumanArmTrajectoryHeldWaypoints";
import { isHumanArmMirrorLeftFirst } from "./isHumanArmMirrorLeftFirst";
import { prepareLaidHumanArmTrajectory } from "./prepareLaidHumanArmTrajectory";

/**
 * A trajectory laid without optimisation, admitted when it meets what a solved
 * trajectory must meet. The caller gives each arm on the hold, where its
 * goal's fit puts it; the reach and the return are laid here, in the model's
 * own coordinates (`encodeHumanArm`: the upper arm on its swing-twist chart, so no
 * clinical alias turns a continuous arm into a jump): every arm of the group
 * blended on one ratio from its rest to its arm at the hold's first waypoint,
 * and from the hold's last to its return. The ratio is timed along the arc of
 * the fastest bounded probe (`HUMAN_ARM_TRAJECTORY_SPEED`: elbow, wrist, fingertips) of any arm,
 * using minimum jerk (Flash and Hogan 1985). The straight trajectory fixes the
 * law's own pace, `HumanArmTrajectoryModel.UNIT` times its arc over the transport's seconds. The
 * arc is read on the first waypoint's base. The model measures actual speed
 * on each waypoint's own base, including changes such as fingers closing.
 * Where the reading finds a transport inside a shape past what the admission
 * allows, the transport is laid again round a detour of its deepest waypoint
 * (`prepareHumanArmTrajectoryDetour`), `DETOURS` rounds at most.
 *
 * The trajectory is read by the model's own evaluation (`HumanArmTrajectoryModel.evaluate`: every site,
 * range, clearance, crossing and speed bound) at the problem's own waypoints,
 * its first and its returned last waypoint the problem's rest and back, and
 * admitted only when its worst violation is within `HumanArmTrajectoryModel.TOLERANCE`, the test
 * `solve` refuses by. The caller gives waypoints no more than a frame apart,
 * so the trajectory is read on the frame grid a solved trajectory is admitted
 * on.
 * Parameter problem: The problem on the trajectory's waypoints.
 * Parameter held: Each arm's clinical triples at each waypoint of the hold, in
 * the problem's order; a waypoint of the reach or the return is not read.
 * Parameter tempo: The explicit replan's duration multiplier. It recovers the
 * original seconds for the law's pace, which is never held below
 * `HumanArmTrajectoryModel.ENVELOPE`, whether or not the span stretches.
 * Parameter inheritedPace: The original action's speed bound in metres per second
 * by time, retained on another contact branch.
 * Parameter contextOf: The prepared geometry for this body's canonical arm group.
 * Returns: The trajectory's readers, its admission with the refusing term, and
 * its reading; a trajectory not admitted is `solve`'s seed.
 */
export function prepareAdmittedHumanArmTrajectory(
  problem: IHumanArmTrajectoryProblem,
  held: IHumanArmTrajectoryHeldWaypoints,
  tempo: number = 1,
  inheritedPace?: IHumanArmTrajectoryModelContext["speed"],
  contextOf?: ReturnType<typeof prepareHumanArmTrajectoryContext>,
): IAdmittedHumanArmTrajectory {
  // Read in the mirror image when the first arm is the left, as `solve`
  // reads it, so a trajectory and its mirror are admitted alike to the bit;
  // clinical triples read the same on either side.
  const mirrored: boolean = isHumanArmMirrorLeftFirst(problem);
  const read: IHumanArmTrajectoryProblem = mirrored
    ? mirrorHumanArmTrajectory(problem)
    : problem;
  const of: ReturnType<typeof prepareHumanArmTrajectoryContext> =
    contextOf ?? prepareHumanArmTrajectoryContext(
      read.body,
      read.arms.map(
        (arm: IHumanArmTrajectoryArm): AutoMovieHumanSide => arm.side,
      ),
    );
  return prepareLaidHumanArmTrajectory(
    { problem: read, of, context: of(read), ...(mirrored ? { mirrored: true } : {}) },
    held,
    tempo,
    inheritedPace,
  );
}
