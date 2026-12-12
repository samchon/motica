import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanLimb,
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEffectorGoal,
  IAutoMovieMotionHumanGrip,
  IAutoMovieMotionHumanPosture,
  IAutoMoviePose,
  IAutoMovieResolvedBone,
  IAutoMovieResult,
  IAutoMovieSeededChainFit,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareFitHumanLimb } from "../arm-pose-planning/prepareFitHumanLimb";
import { prepareAssembleHumanPosture } from "../body-kinematics/prepareAssembleHumanPosture";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareOffset as humanHandPrepareOffset } from "../hand-placement/human-hand/prepareOffset";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import { prepareFitHumanLimbKeyContact } from "../prepared-tracks/prepareFitHumanLimbKeyContact";
import { observeHumanReach } from "./observeHumanReach";
import { humanReachTrajectoryOwn } from "./humanReachTrajectoryOwn";
import { BODY_ROLLS } from "./prepare-human-grip-body-goal/BODY_ROLLS";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanReachTrajectoryArmResult } from "./prepareHumanReachTrajectoryArmResult";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * Fit the palm to a body site at closure. A body site's tangent frame labels
 * the surface but supplies no handle axis. Rank rolls about its normal, with
 * the declared tangent first, and keep the first that seats the palm with a
 * hinged arm. The contact point and opposing normals are common to all rolls.
 */
export function prepareHumanGripBodyGoal<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanGrip.IOn<Instant>,
  time: number,
): IAutoMovieResult<IAutoMovieMotionHumanEffectorGoal, IAutoMovieMotionError, null> {
  const { body, entry }: IAutoMovieMotionHumanActionContext = context;
  const side: AutoMovieHumanSide = props.side;
  const limb: AutoMovieHumanLimb = side === "left" ? "leftArm" : "rightArm";
  const on: AutoMovieHumanoidBone | undefined =
    humanReachTrajectoryOwn(context, props.target);
  const base: IAutoMovieMotionHumanEffectorGoal = {
    effector: { type: "hand", side, surface: "palm" },
    target:
      props.offset === undefined
        ? props.target
        : { type: "surfacePatch", of: props.target, placement: props.offset },
    align: "contact",
    freedom: props.freedom ?? { type: "fixed" },
  };
  // A partner's position can recruit the base through Reach.arm. A self site
  // rides the body and needs a roll resolved against that body's contact pose.
  if (on === undefined) return { success: true, value: base };
  const chain: NonNullable<(typeof body.chains)[typeof limb]>["chain"] = body.chains[limb]!.chain;
  if (on === chain.upper || on === chain.lower || on === chain.effector)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "target",
      value: props.target.site,
      reason: `the ${limb} would have to follow a site on its own moving chain`,
      fix: "use the other hand to grip this site",
    }], time);
  const beneath: IAutoMovieMotionHumanActionContext =
    props.beneath === undefined
      ? context
      : { ...context, beneath: [...(context.beneath ?? []), props.beneath] };
  const observed: ReturnType<ReturnType<typeof prepareHumanBeneathObservation>> = prepareHumanBeneathObservation(beneath)(time);
  if (!observed.success) return observed;
  const posture: IAutoMovieMotionHumanPosture = observed.value;
  const pose: IAutoMoviePose = beneath.beneath?.length
    ? prepareAssembleHumanPosture(body)(posture).pose
    : entry.pose;
  const wrist: AutoMovieHumanoidBone = `${side}Hand`;
  const readHand: ReturnType<typeof preparePoseBones> = preparePoseBones(body, [wrist]);
  const palm: ReturnType<ReturnType<typeof humanHandPrepareOffset>> = humanHandPrepareOffset(body, side, "palm", "relaxed")();
  const fit: ReturnType<typeof prepareFitHumanLimb> = prepareFitHumanLimb(body, limb);
  const close: ReturnType<typeof prepareFitHumanLimbKeyContact> = prepareFitHumanLimbKeyContact(body, side);
  const roll: ReturnType<typeof AutoMovieEngineQuaternion.prepareAxisAngle> = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 });
  const normalLimit: number = Math.cos(
    (AutoMovieEngineFilmTolerance.SITE_ATTITUDE * Math.PI) / 180,
  );
  const warnings: IAutoMovieMotionError[] = [...(observed.warnings ?? [])];
  let first: IAutoMovieMotionError | undefined;
  for (const turn of BODY_ROLLS) {
    const goal: IAutoMovieMotionHumanEffectorGoal =
      turn === 0
        ? base
        : {
            ...base,
            offset: { position: { x: 0, y: 0, z: 0 }, rotation: roll(turn) },
          };
    const trajectory: ReturnType<typeof prepareHumanReachTrajectoryArmResult> = prepareHumanReachTrajectoryArmResult(context, {
      side,
      goal,
      shape: "relaxed",
      opening: time,
      contact: time,
      back: 0,
      uses: [],
      variations: [],
      ...(props.elbow === undefined ? {} : { bend: props.elbow }),
    });
    if (!trajectory.success) return withContactWarnings(trajectory, { warnings });
    warnings.push(...(trajectory.warnings ?? []));
    const aimed: ReturnType<typeof observeHumanReach<IAutoMovieHumanLimbGoal>> =
      observeHumanReach(trajectory.value, posture, time);
    if (!aimed.success) return withContactWarnings(aimed, { warnings });
    warnings.push(...(aimed.warnings ?? []));
    const key: IAutoMovieHumanLimbGoal = { ...aimed.value, touch: true };
    const tested: ReturnType<typeof fit> = fit(
      pose, key, [], undefined, undefined, context.offset + time,
    );
    if (!tested.success) {
      if (tested.errors.some((error: IAutoMovieMotionError): boolean => error.kind !== "reach"))
        return withContactWarnings(tested, { warnings });
      first ??= tested.errors[0];
      continue;
    }
    warnings.push(...(tested.warnings ?? []));
    const fitted: IAutoMovieSeededChainFit = tested.value;
    if (fitted.seed === null) continue;
    const index: number = AutoMovieEngineBoneIndex[wrist];
    let shown: IAutoMovieResolvedBone = readHand(fitted.pose)[index]!;
    const contact: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      key.point,
      AutoMovieEngineQuaternion.rotateVector(key.rotation!, palm.point),
    );
    let displayed: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      shown.worldPosition,
      AutoMovieEngineQuaternion.rotateVector(shown.worldRotation, palm.point),
    );
    // Score the same own-body contact correction as the retained wrist key.
    if (key.restsOwn !== undefined && key.contact !== undefined &&
        AutoMovieEngineVector3.distance(displayed, contact) > AutoMovieEngineFilmTolerance.REFINEMENT) {
      const refined: IAutoMovieSeededChainFit = close(fitted, key, []);
      if (refined !== fitted) {
        shown = readHand(refined.pose)[index]!;
        displayed = AutoMovieEngineVector3.add(
          shown.worldPosition,
          AutoMovieEngineQuaternion.rotateVector(shown.worldRotation, palm.point),
        );
      }
    }
    if (
      AutoMovieEngineVector3.distance(displayed, contact) <=
        AutoMovieEngineFilmTolerance.SITE &&
      AutoMovieEngineVector3.dot(
        AutoMovieEngineQuaternion.rotateVector(shown.worldRotation, palm.normal),
        AutoMovieEngineQuaternion.rotateVector(key.rotation!, palm.normal),
      ) >= normalLimit
    )
      return withContactWarnings({ success: true, value: goal }, { warnings });
  }
  return withContactWarnings(humanValidationFailure(context, [{
    kind: "reach",
    axis: "target",
    value: props.target.site,
    feasible: null,
    ...(first === undefined ? {} : { source: first }),
    reason: `the ${limb} cannot seat its palm on ${props.target.site} at ${time} s with its wrist and elbow in range`,
    fix: "bring the site into the hand's reach or stage the body to expose the site",
  }], time), { warnings });
}
