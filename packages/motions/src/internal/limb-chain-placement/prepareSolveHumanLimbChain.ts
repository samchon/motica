import { AutoMovieEngineMotionKinematics } from "@automovie/engine";
import type {
  AutoMovieHumanLimb,
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanColliders,
  IAutoMoviePlantChain,
  IAutoMoviePose,
  IAutoMovieResolvedBones,
  IAutoMovieSeededChainFit,
  IAutoMovieSwivelNear,
  IAutoMovieSwivelSeed,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanArmObstacles } from "../arm-clearance/HumanArmClearance";
import { prepareHumanArmOvershoot } from "../arm-trajectory/kinematics/prepareHumanArmOvershoot";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import type { HumanLimbFitPolicy } from "./HumanLimbFitPolicy";
import { clearHumanLimbGoal } from "./clearHumanLimbGoal";
import { clearHumanLimbGoalExternal } from "./clearHumanLimbGoalExternal";
import { humanLimbChain } from "./humanLimbChain";
import { prepareFitHumanLimbContact } from "./prepareFitHumanLimbContact";
import { prepareHumanLimbFit } from "./prepareHumanLimbFit";
import { prepareHumanLimbGoalWorld } from "./prepareHumanLimbGoalWorld";

/**
 * The fit of a limb's own chain in the pose and frame given, with no mirror
 * image and no reduction of the pose: what `solveHumanLimbFit` runs on the
 * reduced pose of a right limb, or of a left limb's mirror image, after
 * moving it into the frame it solves in.
 * Parameter body: The performer's body.
 * Parameter limb: The limb whose own chain is solved.
 * Parameter policy: The ordinary fit, or the owned continuous curve's current
 * hinged correction.
 * Returns: The reader of the given pose with the limb fitted, and the seed that
 * continues it, from: the pose the chain is solved in, holding at least the
 * records the fit reads (`HumanLimbView.of`); its goal, attached or not; the
 * arms already placed; where the other arm's wrist will be, while it is still
 * to be fitted; a nearby fit of the same limb to continue, the fit solved cold
 * when omitted; and a nearby target's seed that starts a swept fit's bounded
 * search and never changes its answer.
 */
export function prepareSolveHumanLimbChain(
  body: IAutoMovieMotionHumanBody,
  limb: AutoMovieHumanLimb,
  policy: HumanLimbFitPolicy,
): (
  pose: IAutoMoviePose,
  attached: IAutoMovieHumanLimbGoal,
  placed: readonly AutoMovieHumanSide[],
  rival: IAutoMovieVector3 | undefined,
  near: IAutoMovieSwivelNear | undefined,
  incumbent?: IAutoMovieSwivelSeed,
) => IAutoMovieSeededChainFit {
  const side: AutoMovieHumanSide =
    limb === "leftArm" || limb === "leftLeg" ? "left" : "right";
  const arm: boolean = limb === "leftArm" || limb === "rightArm";
  const chain: IAutoMoviePlantChain = humanLimbChain(limb);

  // Every consumer reads the one unchanged source pose: the body's bound
  // demand of the chain's bones (`IHumanBody.reads`) for a goal on no bone, or
  // on one the demand already holds; another attachment reads its own set.
  const [alone, beside] = body.reads[limb];
  const aloneNames = new Set(alone.requested);
  const besideNames = new Set(beside.requested);
  const world = prepareHumanLimbGoalWorld(body, limb);
  const fit = prepareHumanLimbFit(body, chain);
  const pass = preparePass(policy, arm);
  const contact = prepareFitHumanLimbContact(side, !arm);
  const aloneObstacles = arm ? prepareHumanArmObstacles(body, []) : undefined;
  const besideObstacles = arm
    ? prepareHumanArmObstacles(body, [side === "left" ? "right" : "left"])
    : undefined;
  return (
    pose: IAutoMoviePose,
    attached: IAutoMovieHumanLimbGoal,
    placed: readonly AutoMovieHumanSide[],
    rival: IAutoMovieVector3 | undefined,
    near: IAutoMovieSwivelNear | undefined,
    incumbent?: IAutoMovieSwivelSeed,
  ): IAutoMovieSeededChainFit => {
    const hasOther: boolean =
      arm && placed.some((other: AutoMovieHumanSide): boolean => other !== side);
    const kept: typeof alone = hasOther ? beside : alone;
    const names: ReadonlySet<AutoMovieHumanoidBone> = hasOther
      ? besideNames
      : aloneNames;
    const on: AutoMovieHumanoidBone | undefined = attached.on;
    const authored: IAutoMovieResolvedBones =
      on === undefined || names.has(on)
        ? kept.demand.map(pose)
        : preparePoseBones(body, [...kept.requested, on])(pose);
    function readAuthored(): IAutoMovieResolvedBones {
      return authored;
    }
    const goal: IAutoMovieHumanLimbGoal = world(pose, attached, readAuthored);
    // An arm's forearm stays clear of the trunk, the thighs and an arm fitted
    // before it as the pose being fitted places them (`HumanArmClearance`),
    // whatever the hint or the hand's turn prefer.
    const trunk: IAutoMovieMotionHumanColliders.IPlaced[] | undefined =
      (hasOther ? besideObstacles : aloneObstacles)?.(authored);
    const clear: IObstruction | undefined =
      trunk === undefined
        ? undefined
        : prepareHumanArmOvershoot(
            body,
            side,
            // Another body's colliders and those of what no human body carries
            // (a prop, an animal) alike.
            goal.clearExternal === undefined
              ? clearHumanLimbGoal(goal)
              : [
                  ...clearHumanLimbGoal(goal),
                  ...clearHumanLimbGoalExternal(goal),
                ],
            true,
            goal.rests ?? [],
          )(trunk, rival, goal.bend);
    const fitter: AutoMovieEngineMotionKinematics.ISeededChainFitWorkspace =
      // The chain is placed under this pose from the frame of its root's
      // parent, which the source's one read gives, in place of a second read
      // of the whole pose with the chain left out.
      fit(pose, goal, clear, near, authored);
    const solve = AutoMovieEngineMotionKinematics.prepareSolveSeededChainFit(
      fitter,
    );
    const continuation = policy === "continuous"
      ? AutoMovieEngineMotionKinematics.prepareSolveContinuedChainFit(fitter)
      : undefined;
    const fitted: IAutoMovieSeededChainFit = contact(
      fitter,
      goal,
      (
        point: IAutoMovieVector3,
        continued?: IAutoMovieSwivelNear,
        capture?: AutoMovieEngineMotionKinematics.IChainEffectorReading,
      ): IAutoMovieSeededChainFit =>
        pass(solve, continuation, point, near, continued, incumbent, capture),
      // A leg continuing a seed starts its re-aim where that seed's fit held
      // the contact (`IAutoMovieSwivelSeed.aim`).
      near,
    );
    // The caller decides whether the fitted seed can continue its elbow path.
    // Keep its status through reflection so a refusal names the authored arm.
    return fitted;
  };
}

/**
 * One pass of the fit's workspace toward a point. The continuous policy
 * continues the preceding pass's seed, or the supplied one, and fits the point
 * directly with neither. An ordinary re-aim pass continues its first pass, and
 * keeps the prescription of a prescribed fit at the swivel the first pass
 * settled on: re-aiming moves the target, never the swivel the trajectory
 * chose. A held seed only starts a swept fit's bounded search.
 *
 * An arm's cold fit (no nearby fit to continue) has no frame before it to stay
 * continuous with, so where its re-aim's continued arc vanished while another
 * elbow path takes the hand's turn (`IAutoMovieSwivelSeed.vanished`), the
 * pass sweeps the swivel again at the re-aimed point, as the first pass did:
 * the key takes the elbow path that holds the turn, and a keyed track turns
 * the elbow from the key before it over the span (`prepareHumanLimbTrackResult`'s
 * swivel curve). Only a continued fit is refused for the jump.
 * Parameter policy: The ordinary fit, or the owned continuous curve's current
 * hinged correction.
 * Parameter arm: Whether the chain is an arm's.
 */
function preparePass(policy: HumanLimbFitPolicy, arm: boolean): Pass {
  if (policy === "continuous")
    return (solve, continuation, point, near, continued): IAutoMovieSeededChainFit => {
    const from: IAutoMovieSwivelNear | undefined = continued ?? near;
    return from === undefined ? solve(point) : continuation!(point, from);
  };
  return (
    solve,
    _continuation,
    point,
    near,
    continued,
    incumbent,
    capture,
  ): IAutoMovieSeededChainFit => {
    const from: IAutoMovieSwivelNear | undefined =
      continued !== undefined && near?.prescribed === true
        ? { ...continued, prescribed: true }
        : continued;
    const fitted: IAutoMovieSeededChainFit = solve(
      point,
      from,
      from === undefined ? incumbent : undefined,
      capture,
    );
    return arm &&
      near === undefined &&
      from !== undefined &&
      fitted.seed?.vanished === true &&
      fitted.seed.unreached !== true
      ? solve(point, undefined, incumbent, capture)
      : fitted;
  };
}

type Pass = (
  solve: AutoMovieEngineMotionKinematics.ISolveSeededChainFit,
  continuation: AutoMovieEngineMotionKinematics.ISolveContinuedChainFit | undefined,
  point: IAutoMovieVector3,
  near: IAutoMovieSwivelNear | undefined,
  continued: IAutoMovieSwivelNear | undefined,
  incumbent: IAutoMovieSwivelSeed | undefined,
  capture: AutoMovieEngineMotionKinematics.IChainEffectorReading | undefined,
) => IAutoMovieSeededChainFit;

/**
 * What a limb's fit must keep clear of: the degrees a mid joint and an end
 * joint, world metres, count as out of range.
 */
type IObstruction = (
  mid: IAutoMovieVector3,
  end: IAutoMovieVector3,
) => number;
