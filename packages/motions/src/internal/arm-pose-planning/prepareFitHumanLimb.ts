import type {
  AutoMovieHumanLimb,
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMoviePose,
  IAutoMovieSeededChainFit,
  IAutoMovieSwivelNear,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { HumanLimbFitPolicy } from "../limb-chain-placement/HumanLimbFitPolicy";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { readHumanLimbFit } from "../limb-chain-placement/readHumanLimbFit";
import { prepareProjectHumanLimb } from "./prepareProjectHumanLimb";
import { prepareAdmitHumanLimbGoal } from "../limb-chain-placement/prepareAdmitHumanLimbGoal";
import { prepareAdmitHumanLimbReach } from "../limb-chain-placement/prepareAdmitHumanLimbReach";

/**
 * The fit of one limb by the engine's two-bone solver; with a contact, the
 * end joint is re-aimed until the contact stays put, within
 * `refineHumanLimbSocketContact.TOLERANCE`, under the rotation the limb actually reached
 * (`HumanFoot.heelOff`), and a foot's toes take back the pitch that fit lost.
 * The re-aim is a fixed-point iteration with Anderson's mixing of depth three
 * (Anderson 1965, "Iterative procedures for nonlinear integral equations", J.
 * ACM 12; Walker and Ni 2011, SIAM J. Numer. Anal. 49), at most
 * `refineHumanLimbSocketContact.PASSES` fits per phase. A goal attached to a
 * bone (`on`) is first carried into
 * the world by that bone as the pose being fitted places it, so whatever
 * moved the bone before the fit (a trunk joint, a layer, a transition offset)
 * moves the goal with it. An arm fitted after the other arm (one whose goal
 * rides the other, `orderHumanLimbs`) keeps clear of it too; two arms with
 * goals that ride neither are fitted as one coupled problem
 * (`HumanLimbPair`), each first on its own with the other only a coming wrist
 * (`rival`). An arm keeps clear of the other bodies its goal names
 * (`HumanPosture.IGoal.clear`) and of the ones it lays the hand on (`rests`).
 * A left limb is fitted as the right limb in the mirror image of its world
 * (the pose, the goal, the colliders it keeps clear of and the other arm) and
 * mirrored back, so a mirrored posture's fit is the mirror of the original's
 * to the bit: the solver's rounding is not sign-symmetric, and each side
 * solved on its own parted them by up to 6.4e-14 degrees.
 *
 * With `near`, the fit continues a nearby one (`IAutoMovieSwivelNear`): every
 * pass refines that seed instead of sweeping the swivel. The seed returned is
 * the kept pass's, in the frame the limb is solved in (a left limb's in its
 * mirror image), which is the frame a `near` for the same limb is read in.
 * Parameter body: The performer's body.
 * Parameter limb: The limb.
 * Parameter policy: The ordinary fit, or an owned continuous curve's current
 * hinged correction (`HumanLimbFitPolicy`).
 * Returns: The reader, at the pose before the fit, its goal, attached or not,
 * the arms already placed, whose room the arm keeps, where the other arm's
 * wrist will be, while it is still to be fitted, and a nearby fit of the same
 * limb to continue (omitted, the fit is solved cold), of the pose with the limb
 * fitted, and the seed that continues it.
 * The optional final argument locates findings at the supplied film second.
 * Refuses when a continued arm's arc of swivels admitting the
 * hand's asked turn vanished (`IAutoMovieSwivelSeed.vanished`); a `parameter`
 * refusal on `<limb>.<field>` for a goal with a coordinate that is not
 * finite (`prepareAdmitHumanLimbGoal`); a `reach` refusal on `<limb>.point` for
 * an exact goal past the limb's reach (`prepareAdmitHumanLimbReach`).
 */
export function prepareFitHumanLimb(
  body: IAutoMovieMotionHumanBody,
  limb: AutoMovieHumanLimb,
  policy: HumanLimbFitPolicy = "ordinary",
  project: ReturnType<typeof prepareProjectHumanLimb> = prepareProjectHumanLimb(body, limb, policy),
): (
  pose: IAutoMoviePose,
  attached: IAutoMovieHumanLimbGoal,
  placed: readonly AutoMovieHumanSide[],
  rival?: IAutoMovieVector3,
  near?: IAutoMovieSwivelNear,
  filmTime?: number,
) => IAutoMovieResult<IAutoMovieSeededChainFit, IAutoMovieMotionError, null> {
  const admitGoal: ReturnType<typeof prepareAdmitHumanLimbGoal> =
    prepareAdmitHumanLimbGoal(limb);
  const admitReach: ReturnType<typeof prepareAdmitHumanLimbReach> =
    prepareAdmitHumanLimbReach(body, limb);
  return (
    pose: IAutoMoviePose,
    attached: IAutoMovieHumanLimbGoal,
    placed: readonly AutoMovieHumanSide[],
    rival?: IAutoMovieVector3,
    near?: IAutoMovieSwivelNear,
    filmTime?: number,
  ): IAutoMovieResult<IAutoMovieSeededChainFit, IAutoMovieMotionError, null> => {
    const valid: ReturnType<typeof admitGoal> = admitGoal(attached, filmTime);
    if (!valid.success) return valid;
    const reachable: ReturnType<typeof admitReach> = admitReach(pose, valid.value, filmTime);
    if (!reachable.success) return withContactWarnings(reachable, valid);
    const fit: IAutoMovieSeededChainFit = project(pose, reachable.value, placed, rival, near);
    return withContactWarnings(readHumanLimbFit(limb, fit, filmTime), valid, reachable);
  };
}
