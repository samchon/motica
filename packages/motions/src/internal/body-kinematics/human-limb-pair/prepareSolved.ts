import {
  AutoMovieEngineHingedArmSwivel,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanArmClearance,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanColliders,
  IAutoMoviePose,
  IAutoMovieResolvedBones,
  IAutoMovieSeededChainFit,
  IAutoMovieSwivelNear,
  IAutoMovieSwivelSeed,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareDecodeHumanArm } from "../../arm-placement/prepareDecodeHumanArm";
import { prepareEncodeHumanArm } from "../../arm-placement/prepareEncodeHumanArm";
import type { IContext as IHumanArmTrajectoryModelContext } from "../../arm-trajectory/human-arm-trajectory-model/IContext";
import type { IEvaluation as IHumanArmTrajectoryModelEvaluation } from "../../arm-trajectory/human-arm-trajectory-model/IEvaluation";
import type { ISite as IHumanArmTrajectoryModelSite } from "../../arm-trajectory/human-arm-trajectory-model/ISite";
import type { IHumanArmBase } from "../../arm-trajectory/kinematics/IHumanArmBase";
import type { IHumanArmTrajectoryContextProblem } from "../../arm-trajectory/kinematics/IHumanArmTrajectoryContextProblem";
import { prepareHumanArmTrajectoryContext } from "../../arm-trajectory/prepareHumanArmTrajectoryContext";
import { prepareHumanArmTrajectoryEvaluate } from "../../arm-trajectory/solver/prepareHumanArmTrajectoryEvaluate";
import type { IOptimised as IHumanArmOptimiserOptimised } from "../../arm-trajectory/timing/human-arm-optimiser/IOptimised";
import { prepareOptimise } from "../../arm-trajectory/timing/human-arm-optimiser/prepareOptimise";
import { clearHumanLimbGoal } from "../../limb-chain-placement/clearHumanLimbGoal";
import { HUMAN_ARM_TRAJECTORY_TOLERANCE } from "../HUMAN_ARM_TRAJECTORY_TOLERANCE";
import { HUMAN_BONES_ARMS } from "../HUMAN_BONES_ARMS";
import { prepareAdmitHumanLimbPose } from "../prepareAdmitHumanLimbPose";
import { preparePoseBones } from "../preparePoseBones";
import type { Assessment as HumanLimbPairAssessment } from "./Assessment";
import type { IFitted as IHumanLimbPairFitted } from "./IFitted";
import type { IPairArm } from "./IPairArm";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import type { ISolved } from "./ISolved";
import { preparePairArm } from "./preparePairArm";

/**
 * The pair fitted as far as either of it and its mirror image gives the same:
 * the arms' own fits where they are prescribed, apart or clear together;
 * otherwise the coupled problem of arms that meet, whose solve
 * (`ISolvedCoupled.finish`) depends on the arms' order.
 * Parameter body: The body.
 * Returns: The reader, at the pose before the arms, its legs fitted, each
 * arm's goal, each arm's nearby fit to continue, whether an assessment
 * observes the pair, and whether the pose is the caller's own fresh record.
 */
export function prepareSolved(
  body: IAutoMovieMotionHumanBody,
): (
  pose: IAutoMoviePose,
  goals: Readonly<Record<AutoMovieHumanSide, IAutoMovieHumanLimbGoal>>,
  near: Readonly<Partial<Record<AutoMovieHumanSide, IAutoMovieSwivelNear>>>,
  assessing: boolean,
  ownedPose: boolean,
) => IAutoMovieResult<ISolved, IAutoMovieMotionError, null> {
  const admit: ReturnType<typeof prepareAdmitHumanLimbPose> =
    prepareAdmitHumanLimbPose(body);
  const leftArm: IPairArm = preparePairArm(body, "left");
  const rightArm: IPairArm = preparePairArm(body, "right");
  const sides: readonly [IPairArm, IPairArm] = [rightArm, leftArm];
  const armBones: ReturnType<typeof preparePoseBones> = preparePoseBones(
    body,
    HUMAN_BONES_ARMS,
  );
  const contextOf: ReturnType<typeof prepareHumanArmTrajectoryContext> =
    prepareHumanArmTrajectoryContext(body, ["right", "left"]);
  return (
    pose: IAutoMoviePose,
    goals: Readonly<Record<AutoMovieHumanSide, IAutoMovieHumanLimbGoal>>,
    near: Readonly<Partial<Record<AutoMovieHumanSide, IAutoMovieSwivelNear>>>,
    assessing: boolean,
    ownedPose: boolean,
  ): IAutoMovieResult<ISolved, IAutoMovieMotionError, null> => {
    const requested: AutoMovieHumanoidBone[] = [];
    if (goals.left.on !== undefined) requested.push(goals.left.on);
    if (goals.right.on !== undefined && goals.right.on !== goals.left.on)
    requested.push(goals.right.on);
  // The bones the goals ride, resolved once for both, where the first goal that
  // rides one does not ride its own chain.
    const rides: boolean =
    goals.left.on === undefined
      ? goals.right.on !== undefined && !rightArm.chain(goals.right.on)
      : !leftArm.chain(goals.left.on);
    const authored: IAutoMovieResolvedBones | undefined = rides
      ? preparePoseBones(body, requested)(pose)
      : undefined;
    function readAuthored(): IAutoMovieResolvedBones {
      return authored!;
    }
    const world: Record<AutoMovieHumanSide, IAutoMovieHumanLimbGoal> = {
      left: leftArm.world(pose, goals.left, readAuthored),
      right: rightArm.world(pose, goals.right, readAuthored),
    };
  // Both arms are fitted on this one pose, so it is admitted once for both.
    admit(pose);
    const left: ReturnType<typeof leftArm.apply> =
      leftArm.apply(pose, goals.left, [], world.right.point, near.left, true);
    const right: ReturnType<typeof rightArm.apply> =
      rightArm.apply(pose, goals.right, [], world.left.point, near.right, true);
    if (!left.success || !right.success)
      return withContactWarnings({
        success: false,
        value: null,
        errors: [...(left.success ? [] : left.errors), ...(right.success ? [] : right.errors)],
      }, left, right);
    const own: Record<AutoMovieHumanSide, IAutoMovieSeededChainFit> = {
      left: left.value,
      right: right.value,
    };
    const seeds: Record<AutoMovieHumanSide, IAutoMovieSwivelSeed | null> = {
      left: own.left.seed,
      right: own.right.seed,
    };
    const fits: Record<
    AutoMovieHumanSide,
    IAutoMovieMotionHumanArmClearance.IArm
  > = {
    left: leftArm.read(own.left.pose),
    right: rightArm.read(own.right.pose),
  };
    const both: IAutoMoviePose = rightArm.posed(
      leftArm.posed(pose, fits.left),
      fits.right,
    );

  // Both arms placed at a prescribed trajectory (a display read): the trajectory's
  // swivels come from coupled solves at its knots and anchors, and each
  // hand's goal is the plan's own contact frame at this second, so the arms
  // are decoupled, each its own closed-form fit clear of its obstruction,
  // and the coupled solve never runs per displayed second.
    const standing: IHumanLimbPairFitted = {
      pose: both,
      seeds,
      values: { left: own.left.value, right: own.right.value },
    };
    if (
      !assessing &&
      near.left?.prescribed === true &&
      near.right?.prescribed === true
    )
      return withContactWarnings<IAutoMovieResult.ISuccess<ISolved, IAutoMovieMotionError>>({ success: true, value: { coupled: false, fitted: standing } }, left, right);

  // Each arm's forearm against the other arm's segments alone.
    const bones: IAutoMovieResolvedBones = armBones(both);
    const independent: boolean = !leftArm.meets(bones) && !rightArm.meets(bones);
    if (independent && !assessing) return withContactWarnings<IAutoMovieResult.ISuccess<ISolved, IAutoMovieMotionError>>({ success: true, value: { coupled: false, fitted: standing } }, left, right);

  // The arms meet: one still configuration of both, drawn to their fits,
  // each hand on its goal, the two arms' probes clear of each other.
    function site(side: AutoMovieHumanSide): IHumanArmTrajectoryModelSite {
      const goal: IAutoMovieHumanLimbGoal = world[side];
      const contact: IAutoMovieVector3 = goal.contact ?? { x: 0, y: 0, z: 0 };
      return {
        point: AutoMovieEngineVector3.add(
          goal.point,
          AutoMovieEngineQuaternion.rotateVector(
            goal.rotation ?? AutoMovieEngineQuaternion.identity(),
            contact,
          ),
        ),
        contact,
        disc: HUMAN_ARM_TRAJECTORY_TOLERANCE / 1000,
        ...(goal.rotation === undefined ? {} : { rotation: goal.rotation }),
        ...(goal.freedom === undefined ? {} : { freedom: goal.freedom }),
      };
    }
    const others: IAutoMovieMotionHumanColliders.IPlaced[] = (
    ["left", "right"] as const
  ).flatMap(
    (side: AutoMovieHumanSide): IAutoMovieMotionHumanColliders.IPlaced[] => [
      ...clearHumanLimbGoal(goals[side]),
      ...(goals[side].rests ?? []),
    ],
  );
    const rests: IAutoMovieMotionHumanColliders.IPlaced[] = (
    ["left", "right"] as const
  ).flatMap(
    (side: AutoMovieHumanSide): IAutoMovieMotionHumanColliders.IPlaced[] => [
      ...(goals[side].rests ?? []),
    ],
  );
    const base: IHumanArmBase = {
      pose,
      others,
      ...(rests.length === 0 ? {} : { rests }),
    };
    const problem: IHumanArmTrajectoryContextProblem = {
    body,
    times: [0, 1, 2],
    bases: [base, base, base],
    arms: sides.map(
      ({
        side,
        read,
      }: IPairArm): IHumanArmTrajectoryContextProblem["arms"][number] => ({
        side,
        rest: read(pose),
        sites: [undefined, site(side), undefined],
        anchor: fits[side],
      }),
    ),
    still: true,
  };
  // The owned mirror also snapshots the root's translation and rotation.
  // The original may still observe an authored root through its references.
    const context: IHumanArmTrajectoryModelContext = contextOf(
      problem,
      undefined,
      ownedPose
        ? { base, bones: body.poseResolution.resolveMap(pose) }
        : undefined,
    );
    const evaluate: ReturnType<typeof prepareHumanArmTrajectoryEvaluate> =
    prepareHumanArmTrajectoryEvaluate(context);
    const encode: readonly ReturnType<typeof prepareEncodeHumanArm>[] =
    context.setups.map((setup) => prepareEncodeHumanArm(setup));
    const start: number[][][] = sides.map(
      ({ side }: IPairArm, a: number): number[][] => [
        [...context.rest[a]!],
        encode[a]!(fits[side]),
        [...context.back[a]!],
      ],
    );
  // The segment clearance precheck is conservative. Admission by the
  // complete posed two-arm model is sufficient at this static instant.
    const initial: IHumanArmTrajectoryModelEvaluation = evaluate(start);
    if (independent || initial.worst.value <= HUMAN_ARM_TRAJECTORY_TOLERANCE)
      return withContactWarnings<IAutoMovieResult.ISuccess<ISolved, IAutoMovieMotionError>>({ success: true, value: { coupled: false, fitted: standing, reading: initial } }, left, right);
    return withContactWarnings<IAutoMovieResult.ISuccess<ISolved, IAutoMovieMotionError>>({ success: true, value: {
      coupled: true,
      problem,
      finish: (assess?: HumanLimbPairAssessment): IAutoMovieResult<IHumanLimbPairFitted, IAutoMovieMotionError, null> => {
        const warnings: IAutoMovieMotionError[] = [];
      // A free elbow swivel can separate a pair with both hands already on
      // their sites. Keep one arm fixed, fit the other around its actual
      // colliders, and require the same two-arm model before using the pose.
        for (const { side, other, apply, read } of sides) {
          const checkedFit: ReturnType<typeof apply> = apply(
            both,
            goals[side],
            [other],
            world[other].point,
            own[side].seed === null
              ? near[side]
              : {
                  ...own[side].seed,
                  tolerance: AutoMovieEngineHingedArmSwivel.RESOLUTION,
                },
          );
          if (!checkedFit.success) return withContactWarnings(checkedFit, { warnings });
          if (checkedFit.warnings !== undefined) warnings.push(...checkedFit.warnings);
          const fitted: IAutoMovieSeededChainFit = checkedFit.value;
          const candidate: number[][][] = start.map(
            (frames: number[][], a: number): number[][] =>
              sides[a]!.side === side
                ? [frames[0]!, encode[a]!(read(fitted.pose)), frames[2]!]
                : frames,
          );
          const checked: IHumanArmTrajectoryModelEvaluation = evaluate(candidate);
          if (checked.worst.value <= HUMAN_ARM_TRAJECTORY_TOLERANCE) {
            assess?.inspect(checked);
            return withContactWarnings({ success: true, value: {
            pose: fitted.pose,
            seeds:
              side === "left"
                ? { ...seeds, left: fitted.seed }
                : { ...seeds, right: fitted.seed },
            values: { left: undefined, right: undefined },
          } }, { warnings });
          }
        }

      // A speculative posture which no ordinary direct branch admits is a
      // rejected proposal. Only the selected candidate needs the general solve.
        if (assess?.analytic) {
          assess.inspect(initial);
          return withContactWarnings({ success: true, value: standing }, { warnings });
        }

        const result: IHumanArmOptimiserOptimised =
        prepareOptimise(context)(start);
        assess?.inspect(result.evaluation);
        const out: IAutoMoviePose = sides.reduce(
          (posed: IAutoMoviePose, arm: IPairArm, a: number): IAutoMoviePose =>
            arm.posed(
              posed,
              prepareDecodeHumanArm(context.setups[a]!)(result.x[a]![1]!),
            ),
          pose,
        );

      // Each arm's seed is the swivel and branch the coupled solve left it at,
      // the one free parameter of an arm on its goal (Tolani, Goswami and Badler
      // 2000, §3.2.4), so a placement prescribed at it, or between two such
      // solves, reproduces the pair's clear configuration in closed form and
      // needs this solve again only where it does not stay clear.
        return withContactWarnings({ success: true, value: {
          pose: out,
          seeds: {
            left: leftArm.seed(out) ?? seeds.left,
            right: rightArm.seed(out) ?? seeds.right,
          },
          values: { left: undefined, right: undefined },
        } }, { warnings });
      },
    } }, left, right);
  };
}
