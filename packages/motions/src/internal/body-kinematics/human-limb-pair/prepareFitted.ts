import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanBody,
  IAutoMoviePose,
  IAutoMovieSwivelNear,
} from "@automovie/interface";

import { mirrored as humanArmMirrorMirrored } from "../../arm-trajectory/human-arm-mirror/mirrored";
import { isHumanArmMirrorLeftFirst } from "../../arm-trajectory/solver/isHumanArmMirrorLeftFirst";
import { mirrorHumanLimbGoal } from "../../bone-symmetry/mirrorHumanLimbGoal";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import type { Assessment as HumanLimbPairAssessment } from "./Assessment";
import type { IFitted as IHumanLimbPairFitted } from "./IFitted";
import type { ISolved } from "./ISolved";
import { prepareSolved } from "./prepareSolved";

/**
 * Two arms with goals fitted as one coupled problem, symmetric in the two arms
 * by construction.
 *
 * Each arm is first fitted on its own (`applyHumanLimbFit`), the other arm only
 * a coming wrist, so neither fit depends on the other's. Arms whose fits keep
 * clear of each other (`HumanArmClearance.overshoot` against the other arm's
 * segments alone) are done: their fits are independent and need no order. Arms
 * that meet are solved together, the still configuration of both arms
 * (`HumanArmTrajectoryModel`, the two arms' probes kept clear of each other)
 * drawn to the two independent fits, each hand held on its goal, by the
 * trajectory's own optimiser. Arms both placed at a prescribed swivel trajectory (a
 * display read of a trajectory or an anchor whose swivels the coupled solve left)
 * are decoupled: each hand's goal is the plan's own contact frame at that
 * second and each arm its own closed-form fit, so the coupled solve runs only
 * where the trajectory is made.
 *
 * Each arm's own fit solves it as the right arm in its own side's frame
 * (`fitHumanLimb`), so a posture and its mirror image give mirror images of
 * those fits. Only the coupled solve depends on the arms' order: of the coupled
 * problem and its mirror image, the one first in the problems' total order
 * (`isHumanArmMirrorLeftFirst`) is solved and the other read as its mirror, so
 * a posture and its mirror image give mirror images to the bit, and a posture
 * that is its own mirror image is its own representative. The image is built
 * only where the arms meet.
 *
 * Each arm's own fit may continue a nearby one (`IAutoMovieSwivelNear`), and
 * reports the seed it was chosen at; arms solved together report the swivel and
 * branch their coupled configuration sits at, so a placement prescribed there
 * reproduces it in closed form. An arm's seed and its `near` are that arm's
 * whichever problem is solved.
 *
 * Parameter body: The body.
 * Returns: The reader, at the pose before the arms, its legs fitted, each
 * arm's goal and each arm's nearby fit to continue, if any, of the pose with
 * both arms fitted, and the seed each arm's own fit was chosen at.
 */
export function prepareFitted(
  body: IAutoMovieMotionHumanBody,
): (
  pose: IAutoMoviePose,
  goals: Readonly<Record<AutoMovieHumanSide, IAutoMovieHumanLimbGoal>>,
  near?: Readonly<Partial<Record<AutoMovieHumanSide, IAutoMovieSwivelNear>>>,
  assess?: HumanLimbPairAssessment,
) => IAutoMovieResult<IHumanLimbPairFitted, IAutoMovieMotionError, null> {
  const solved: ReturnType<typeof prepareSolved> = prepareSolved(body);
  return (
    pose: IAutoMoviePose,
    goals: Readonly<Record<AutoMovieHumanSide, IAutoMovieHumanLimbGoal>>,
    near: Readonly<
      Partial<Record<AutoMovieHumanSide, IAutoMovieSwivelNear>>
    > = {},
    assess?: HumanLimbPairAssessment,
  ): IAutoMovieResult<IHumanLimbPairFitted, IAutoMovieMotionError, null> => {
    const direct: ReturnType<typeof solved> = solved(pose, goals, near, assess !== undefined, false);
    if (!direct.success) return direct;
    const own: ISolved = direct.value;
    if (own.coupled === false) {
      if (own.reading !== undefined) assess?.inspect(own.reading);
      return { ...direct, value: own.fitted };
    }
    // The image's left arm is this pose's right arm, solved alike.
    const reflected: IAutoMoviePose = humanArmMirrorMirrored({
      pose,
      others: [],
    }).pose;
    const mirroredGoals: Record<AutoMovieHumanSide, IAutoMovieHumanLimbGoal> = {
      left: mirrorHumanLimbGoal(goals.right),
      right: mirrorHumanLimbGoal(goals.left),
    };
    const image: ReturnType<typeof solved> = solved(
      reflected,
      mirroredGoals,
      {
        ...(near.right === undefined ? {} : { left: near.right }),
        ...(near.left === undefined ? {} : { right: near.left }),
      },
      assess !== undefined,
      true,
    );
    if (!image.success) return withContactWarnings({ ...image, errors: image.errors.map(reflect) }, direct);
    const coupled: ISolved = image.value;
    // An image whose arms stand where this pose's meet is no mirror image of
    // it to the bit; the pose is solved as it is. Of the two coupled problems,
    // the one first in their total order is solved.
    if (
      coupled.coupled === false ||
      !isHumanArmMirrorLeftFirst(own.problem, () => coupled.problem)
    )
      return withContactWarnings(own.finish(assess), direct, image);
    const result: ReturnType<typeof coupled.finish> = coupled.finish(assess);
    if (!result.success) return withContactWarnings({ ...result, errors: result.errors.map(reflect) }, direct, image);
    const out: IHumanLimbPairFitted = result.value;
    return withContactWarnings({ ...result, value: {
      pose: humanArmMirrorMirrored({ pose: out.pose, others: [] }).pose,
      seeds: { left: out.seeds.right, right: out.seeds.left },
      values: { left: out.values.right, right: out.values.left },
    } }, direct, image);
  };

  function reflect(error: IAutoMovieMotionError): IAutoMovieMotionError {
    if (error.kind !== "reach" || error.axis !== "rotation" ||
        (error.value !== "leftArm" && error.value !== "rightArm")) return error;
    const limb: "leftArm" | "rightArm" = error.value === "leftArm" ? "rightArm" : "leftArm";
    return { ...error, value: limb, reason: error.reason.replace(error.value, limb) };
  }
}
