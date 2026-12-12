import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineHumanoidJointAxes,
  AutoMovieEngineHumanoidRestFrame,
  AutoMovieEngineKinematics,
  AutoMovieEngineMath,
  AutoMovieEngineMotionChain,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieFitDigitToTarget,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieJointPose,
  IAutoMovieMotionChain,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanEffectorGoal,
  IAutoMovieMotionHumanEffectorHead,
  IAutoMovieMotionHumanJoints,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanTrunk,
  IAutoMovieMotionInfluence,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareInfluenceKeyWeight } from "../trunk-authoring/prepareInfluenceKeyWeight";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareHumanChainPlace } from "../body-kinematics/prepareHumanChainPlace";
import { prepareReadHumanStanceObservation } from "../foot-support/prepareReadHumanStanceObservation";
import type { IHumanChainPlaced } from "../limb-chain-placement/IHumanChainPlaced";
import type { IHumanChainPrepared } from "../limb-chain-placement/IHumanChainPrepared";
import { humanChainBetween } from "../limb-chain-placement/humanChainBetween";
import { prepareHumanChain } from "../limb-chain-placement/prepareHumanChain";
import { prepareHumanChainWrite } from "../limb-chain-placement/prepareHumanChainWrite";
import { prepareHumanHeadShare } from "../partner-contact/prepareHumanHeadShare";
import type { IHumanChangeKey } from "../prepared-tracks/IHumanChangeKey";
import { prepareHumanChange } from "../prepared-tracks/prepareHumanChange";
import { prepareHumanFrame } from "../reference-frames/prepareHumanFrame";
import type { IInfluenceKeyTime } from "../trunk-authoring/IInfluenceKeyTime";
import { addWeightedTrunkSpineAngles } from "../trunk-authoring/addWeightedTrunkSpineAngles";
import { influenceKeyTimes } from "../trunk-authoring/influenceKeyTimes";
import { prepareAuthoredHumanTrunkPose } from "../trunk-pose/prepareAuthoredHumanTrunkPose";
import { prepareHumanTrunkPoseHingeNearest } from "../trunk-pose/prepareHumanTrunkPoseHingeNearest";
import { prepareHumanTrunkPoseLean } from "../trunk-pose/prepareHumanTrunkPoseLean";
import { HUMAN_HEAD_TARGET_CHAIN_KEY } from "./HUMAN_HEAD_TARGET_CHAIN_KEY";
import type { ISolvedHumanHeadPlacement } from "./ISolvedHumanHeadPlacement";
import { prepareHumanHeadTargetPoint } from "./prepareHumanHeadTargetPoint";
import { prepareTrunkHeadClearance } from "./prepareTrunkHeadClearance";
import { prepareTrunkHeadHangingArms } from "./prepareTrunkHeadHangingArms";
import { prepareTrunkHeadRecourse } from "./prepareTrunkHeadRecourse";
import { resolveHumanHeadTargetRegion } from "./resolveHumanHeadTargetRegion";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { IHumanFrameReader } from "../reference-frames/IHumanFrameReader";

/**
 * Brings a head point to a goal with the spine and the neck: a kiss, a chin
 * on a partner's shoulder, the back of the head or a temple against a
 * partner.
 *
 * Use it when the head itself makes a contact. For a gaze with no contact use
 * `AutoMovieMotionHumanLook.at`; for a head roll use
 * `AutoMovieMotionHumanLook.tilt`.
 *
 * The head point is the goal's `IHead` effector (the forehead, the crown, the
 * mouth, the chin or the back of the head: the body's own surface region of
 * that name), carried onto the goal's frame, offset by the goal's `offset`.
 * A `live` goal (the default for a site on another entity) is read at the
 * contact keys. A `frozen` goal (the default for other frames) is read at
 * the opening. At preparation keys, the engine's FABRIK chain reach
 * (Aristidou and Lasenby 2011) fits the spine through the head within each
 * joint's range, starting from the posture beneath. Playback reads the
 * prepared tracks: zero weight at `start`, full weight at `time` through
 * `holdEnd` (`time` when absent), and zero at `end`. With `turn`, the
 * neck and the head first turn by it, half each, so the noses clear in a
 * cheek kiss and the head point still lands on the goal. For contact with
 * another head, the fit also keeps the two head colliders within the film's
 * skin allowance at each contact key. Where prescribing a tip rotation
 * cannot clear the contact, the joint-limited point-and-normal fit frees
 * rotation about the contact normal while keeping the point on its goal.
 * A remaining overlap is resolved against the displayed collider gap.
 * With `lean`, the
 * body above the hip joints first hinges forward by the hinge that carries
 * the head point nearest the goal (within the hip flexion the planted legs
 * leave; the legs keep their goals), and the spine and the neck close the
 * rest, as a person leans in to kiss; without it the hips and the legs stay
 * as they are. Every stage is weighed by the same weight. Skill and seed
 * change nothing here.
 *
 * The part is a primitive on the trunk and the head (and the root with
 * `lean`); it reports the default `contact.point` it judges the reach by and
 * names no events.
 *
 * @example
 *   // Lean in and kiss a partner's right cheek, the head turned to the right.
 *   AutoMovieMotionHumanTrunk.head(context, {
 *     phases,
 *     start: "start",
 *     time: "contact",
 *     holdEnd: "release",
 *     end: "end",
 *     goal: {
 *       effector: { type: "head", point: "mouth" },
 *       target: { type: "site", entity: "partner", site: "cheekRight" },
 *     },
 *     lean: true,
 *     turn: -30,
 *   });
 *
 * @param context The occurrence's context.
 * @param props The phases, the head goal and its instants.
 * @returns The prepared part or `parameter` on `goal.effector` for an
 *   effector other than a head point (fix: bring a hand with
 *   `AutoMovieMotionHumanReach.arm`, or name a head point); `parameter`, as
 *   the phases' influence refuses its window, when `time` comes before `start`
 *   or `end` before `holdEnd` (fix: order the instants start, time, holdEnd, end);
 *   `reach` on `goal.target` when, at `time` or at `holdEnd`, no pose of the
 *   spine and the neck within their ranges brings the head point within the
 *   `contact.point` default of the goal, with `value` the miss in metres
 *   (fix: bring the target nearer the head, or step or lean closer first).
 * When both feet support the posture, `recourse` tries the requested heel
 * rise or knee lowering in order, fitting only at the prepared keys.
 */
export function prepareAuthoredHumanHeadPlacement<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanTrunk.IHead<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const effector: IAutoMovieMotionHumanEffectorGoal["effector"] =
    props.goal.effector;
  if (effector.type !== "head")
    return refuseHumanMotion({
      kind: "parameter",
      axis: "goal.effector",
      value: effector.type,
      feasible: { kind: "alternatives", values: ["head"] },
      reason: `the spine and the neck carry a head point, not a ${effector.type}`,
      fix: "name a head point, or bring a hand with AutoMovieMotionHumanReach.arm",
    }, context.offset);
  const opening: ReturnType<typeof readHumanValidation<number>> = readHumanValidation(context, (): number => props.phases.time(props.time));
  if (!opening.success) return opening;
  const start: number = opening.value;
  const closing: ReturnType<typeof readHumanValidation<number>> = props.holdEnd === undefined ? opening : readHumanValidation(context, (): number => props.phases.time(props.holdEnd!));
  if (!closing.success) return withContactWarnings(closing, opening);
  const end: number = closing.value;
  const rise: ReturnType<typeof readHumanValidation<number>> =
    readHumanValidation(context, (): number => start - props.phases.time(props.start));
  if (!rise.success) return withContactWarnings(rise, opening, closing === opening ? undefined : closing);
  const fall: ReturnType<typeof readHumanValidation<number>> =
    readHumanValidation(context, (): number => props.phases.time(props.end) - end);
  if (!fall.success) return withContactWarnings(fall, opening, closing === opening ? undefined : closing, rise);
  const timed: ReturnType<typeof props.phases.influence> = withContactWarnings(
    props.phases.influence({ start: props.start, end: props.end, rise: rise.value, fall: fall.value }),
    opening, closing === opening ? undefined : closing, rise, fall,
  );
  if (!timed.success) return timed;
  const influence: IAutoMovieMotionInfluence = timed.value;
  const body: IAutoMovieMotionHumanActionContext["body"] = context.body;
  const headContact: NonNullable<IAutoMovieMotionHumanEffectorHead["point"]> =
    effector.point ?? "forehead";
  const region: IAutoMovieHumanoidSurfaces.IFrame =
    body.surfaces.regions[resolveHumanHeadTargetRegion(headContact)];
  const chain: IHumanChainPrepared = prepareHumanChain(
    body,
    humanChainBetween(body, "spine", region.bone) ?? [region.bone],
  );
  const tolerance: IAutoMovieMotionHumanDefault.INumbered =
    AutoMovieMotionHumanDefaults.number(context, { key: "contact.point" });
  const goal: IAutoMovieMotionHumanEffectorGoal = props.goal;
  const target: IAutoMovieMotionFrameTarget = goal.target;
  const live: boolean =
    goal.track === "live" ||
    (goal.track === undefined &&
      (target.type === "root" ||
        target.type === "site" ||
        target.type === "link" ||
        target.type === "segment") &&
      target.entity !== undefined &&
      target.entity !== context.subject);
  const clearance: ReturnType<typeof prepareTrunkHeadClearance> = prepareTrunkHeadClearance(context, region, target);
  const frame: IHumanFrameReader["at"] | undefined = clearance === undefined ? prepareHumanFrame(context, target)().at : undefined;
  const delayed: typeof frame = frame === undefined || goal.delay === undefined ? frame : prepareHumanFrame(context, target, goal.delay)().at;
  const offset: IAutoMovieVector3 | undefined = goal.offset?.position;
  function targetAt(t: number, shown?: IAutoMovieResolvedBones): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> {
    const targetFrame: IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> = clearance === undefined
      ? (t < start ? delayed! : frame!)(t)
      : { success: true, value: clearance.frame(shown ?? clearance.read(context.offset + t - (t < start ? (goal.delay ?? 0) : 0))) };
    if (!targetFrame.success || offset === undefined) return targetFrame;
    const { position, rotation }: IAutoMovieRigidTransform = targetFrame.value;
    return { ...targetFrame, value: { rotation, position: AutoMovieEngineVector3.add(position, AutoMovieEngineQuaternion.rotateVector(rotation, offset)) } };
  }
  const frozen: ReturnType<typeof targetAt> | undefined = live ? undefined : targetAt(influence.start);
  if (frozen !== undefined && !frozen.success) return withContactWarnings(frozen, timed);
  const warnings: IAutoMovieMotionError[] = [...(timed.warnings ?? []), ...(frozen?.warnings ?? [])];
  // The head's turn, shared by the neck and the head, held inside the solve.
  const turn: IAutoMovieMotionHumanJoints.Angles | undefined =
    props.turn === undefined || props.turn === 0
      ? undefined
      : prepareHumanHeadShare(2)(props.turn);
  const headPoint: (
    posture: IAutoMovieMotionHumanPosture,
  ) => IAutoMovieVector3 = prepareHumanHeadTargetPoint(context, headContact);
  const leans: boolean = props.lean === true;
  const nearest: ReturnType<typeof prepareHumanTrunkPoseHingeNearest> =
    prepareHumanTrunkPoseHingeNearest(body);
  const leaning: ReturnType<typeof prepareHumanTrunkPoseLean> =
    prepareHumanTrunkPoseLean(body);
  const place: ReturnType<typeof prepareHumanChainPlace> =
    prepareHumanChainPlace(body, chain);
  // The posture the chain starts from at a weight: turned, then hinged at
  // the hips by the weight of the hinge that carries the head point nearest
  // the goal.
  function staged(
    posture: IAutoMovieMotionHumanPosture,
    goalPoint: IAutoMovieVector3,
    weight: number,
  ): IAutoMovieMotionHumanPosture {
    const out: IAutoMovieMotionHumanPosture =
      turn === undefined
        ? posture
        : {
            ...posture,
            joints: {
              ...posture.joints,
              neck: addWeightedTrunkSpineAngles(
                posture.joints.neck,
                turn.neck!,
                weight,
              ),
              head: addWeightedTrunkSpineAngles(
                posture.joints.head,
                turn.head!,
                weight,
              ),
            },
          };
    if (!leans) return out;
    const hinge: number = nearest(out, headPoint(out), goalPoint);
    return hinge === 0 ? out : leaning(out, hinge * weight);
  }
  const reach: ReturnType<typeof AutoMovieEngineMotionChain.prepareReach> =
    AutoMovieEngineMotionChain.prepareReach({
      chain: chain.links,
      point: region.point,
      solver: HUMAN_HEAD_TARGET_CHAIN_KEY,
    });
  function fit(goal: AutoMovieEngineMotionChain.IReachGoal): IAutoMovieMotionChain.IReachResult {
    context.work?.({
      kind: "solve",
      operation: "AutoMovieEngineMotionChain.reach",
      command: "AutoMovieMotionHumanTrunk.head",
    });
    return reach(goal);
  }
  // The same chain with the tip's attitude kept. A key's free fit is already
  // in hand when an attitude is tried, so a missed attitude is not solved
  // free again.
  const attitude: ReturnType<typeof AutoMovieEngineMotionChain.prepareReachAttitude> =
    AutoMovieEngineMotionChain.prepareReachAttitude({
      chain: chain.links,
      point: region.point,
      solver: HUMAN_HEAD_TARGET_CHAIN_KEY,
    });
  function fitAttitude(
    goal: AutoMovieEngineMotionChain.IReachGoal & { rotation: IAutoMovieQuaternion },
  ): IAutoMovieMotionChain.IReachResult {
    context.work?.({
      kind: "solve",
      operation: "AutoMovieEngineMotionChain.reachAttitude",
      command: "AutoMovieMotionHumanTrunk.head",
    });
    return attitude(goal);
  }
  function solve(
    posture: IAutoMovieMotionHumanPosture,
    goalPoint: IAutoMovieVector3,
    weight: number,
  ): ISolvedHumanHeadPlacement {
    const opened: IAutoMovieMotionHumanPosture = staged(
      posture,
      goalPoint,
      weight,
    );
    const placed: IHumanChainPlaced = place(opened);
    return {
      opened,
      placed,
      result: fit({
        base: placed.base,
        parent: placed.parent,
        target: goalPoint,
      }),
    };
  }
  const stance: ReturnType<typeof prepareReadHumanStanceObservation> =
    prepareReadHumanStanceObservation(context);
  const recourse: ReturnType<typeof prepareTrunkHeadRecourse> | undefined = props.recourse?.length
    ? prepareTrunkHeadRecourse(body, props.recourse, tolerance.value)
    : undefined;
  const write: ReturnType<typeof prepareHumanChainWrite> =
    prepareHumanChainWrite(body, chain);
  let face:
    | ReturnType<typeof AutoMovieEngineKinematics.prepareFitDigitToTarget>
    | undefined;
  let authored: ReturnType<typeof prepareAuthoredHumanTrunkPose> | undefined;
  function display(solved: ISolvedHumanHeadPlacement, weight: number): IAutoMovieMotionHumanPosture {
    return write(
      solved.opened,
      solved.placed,
      weight === 1
        ? solved.result.rotations
        : solved.result.rotations.map(
            (rotation: IAutoMovieQuaternion, i: number): IAutoMovieQuaternion =>
              AutoMovieEngineQuaternion.prepareSlerp(
                solved.placed.base[i]!,
                rotation,
              )(weight),
          ),
    );
  }
  const weighted: (t: number) => number =
    prepareInfluenceKeyWeight(influence);
  const hang: ReturnType<typeof prepareTrunkHeadHangingArms> | undefined =
    leans && clearance !== undefined
      ? prepareTrunkHeadHangingArms(context)
      : undefined;
  const keys: readonly IInfluenceKeyTime[] = [
    { type: "stop" as const, time: influence.start },
    { type: "stop" as const, time: start },
    ...influenceKeyTimes(influence, live).filter(
      (key: IInfluenceKeyTime): boolean =>
        key.type === "pass" && key.time > start && key.time < end,
    ),
    { type: "stop" as const, time: end },
    { type: "stop" as const, time: influence.end },
  ].filter((key: IInfluenceKeyTime, i: number, all: readonly IInfluenceKeyTime[]): boolean => i === 0 || key.time > all[i - 1]!.time);
  function fitKey(key: IInfluenceKeyTime): IAutoMovieResult<IHumanChangeKey, IAutoMovieMotionError, null> {
    const observed: ReturnType<typeof stance> = stance(key.time);
    if (!observed.success) return observed;
    warnings.push(...(observed.warnings ?? []));
    const beneath: IAutoMovieMotionHumanPosture = observed.value;
    const weight: number = weighted(key.time);
    const contact: boolean = key.time === start || key.time === end;
    if (weight === 0 && !contact)
      return { success: true, value: { ...key, beneath, changed: beneath } };
    // Only the live goal on the actual contact clock can share this
    // head sample with clearance. A frozen goal keeps its own time.
    const shown: IAutoMovieResolvedBones | undefined =
      live && key.time >= start
        ? clearance?.read(context.offset + key.time)
        : undefined;
    const sample: ReturnType<typeof targetAt> = frozen ?? targetAt(key.time, shown);
    if (!sample.success) return sample;
    if (frozen === undefined && sample.warnings !== undefined) warnings.push(...sample.warnings);
    const goalFrame: IAutoMovieRigidTransform = sample.value;
    function from(posture: IAutoMovieMotionHumanPosture): ISolvedHumanHeadPlacement {
      return solve(posture, goalFrame.position, contact ? 1 : weight);
    }
    const first: ISolvedHumanHeadPlacement = from(beneath);
    const solved: ISolvedHumanHeadPlacement =
      recourse === undefined || first.result.residual <= tolerance.value
        ? first
        : recourse(beneath, first, from, (fitted: ISolvedHumanHeadPlacement): number => fitted.result.residual);
    const miss: number = solved.result.residual;
    if (contact && miss > tolerance.value)
      return refuseHumanMotion({
        kind: "reach",
        axis: "goal.target",
        value: miss,
        reason: `at ${key.time.toFixed(3)} s the spine and the neck bring the head point no nearer than ${(miss * 1000).toFixed(1)} mm of the goal`,
        fix: "bring the target nearer the head, or step or lean closer first",
      }, context.offset + key.time, goalFrame.position);
    if (weight === 0) return { success: true, value: { ...key, beneath, changed: beneath } };
    const changed: IAutoMovieMotionHumanPosture = display(solved, weight);
    if (clearance === undefined || key.time < start || key.time > end)
      return { success: true, value: { ...key, beneath, changed } };
    const compare: ReturnType<typeof clearance.compare> = clearance.compare(
      shown ?? clearance.read(context.offset + key.time),
    );
    const { gap } = compare;
    const minimum: number = -AutoMovieEngineFilmTolerance.SELF;
    const distance: number = gap(changed);
    if (distance >= 0) return { success: true, value: { ...key, beneath, changed } };
    let nearest: IAutoMovieMotionHumanPosture = changed;

    // FABRIK with a prescribed tip attitude (Aristidou and Lasenby,
    // 2011, Fig. 11). Keep the staged turn if it clears. If needed,
    // turn by the shortest arc so the two surface normals oppose.
    const tip: IAutoMovieQuaternion = solved.placed.frames.at(-1)!.rotation;
    const outward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      goalFrame.rotation,
      { x: 0, y: -1, z: 0 },
    );
    const aligned: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
      AutoMovieEngineMath.rotationBetween(
        AutoMovieEngineQuaternion.rotateVector(tip, region.normal),
        outward,
      ),
      tip,
    );
    let best: number = distance;
    for (const rotation of [tip, aligned]) {
      const result: IAutoMovieMotionChain.IReachResult = fitAttitude({
        base: solved.placed.base,
        parent: solved.placed.parent,
        target: goalFrame.position,
        rotation,
      });
      // An attitude the point misses with leaves the free fit, whose
      // posture is `changed` and does not clear.
      if (
        result.residual > HUMAN_HEAD_TARGET_CHAIN_KEY.tolerance ||
        result.residual > tolerance.value
      )
        continue;
      const candidate: IAutoMovieMotionHumanPosture = display({ ...solved, result }, weight);
      const separation: number = gap(candidate);
      if (separation >= 0) return { success: true, value: { ...key, beneath, changed: candidate } };
      if (separation > best) {
        best = separation;
        nearest = candidate;
      }
    }
    // Full tip rotation can overconstrain the reach. Fit the contact
    // point first, then oppose its normal using the same prioritized
    // descent that fits a digit's point and facing (Chiaverini 1997).
    face ??= AutoMovieEngineKinematics.prepareFitDigitToTarget({
      skeleton: body.skeleton,
      topology: body.topology,
      rig: body.poseResolution,
      bones: chain.bones,
      effector: region,
      jointAxes: AutoMovieEngineHumanoidJointAxes,
      restFrames: AutoMovieEngineHumanoidRestFrame,
    });
    authored ??= prepareAuthoredHumanTrunkPose(body);
    context.work?.({
      kind: "solve",
      operation: "AutoMovieEngineKinematics.prepareFitDigitToTarget",
      command: "AutoMovieMotionHumanTrunk.head",
    });
    const facing: IAutoMovieFitDigitToTarget.IResult = face(
      authored(changed, changed.joints),
      goalFrame.position,
      outward,
    );
    if (facing.residual <= tolerance.value) {
      const joints: IAutoMovieMotionHumanPosture["joints"] = { ...changed.joints };
      facing.joints.forEach((joint: IAutoMovieJointPose): void => {
        joints[joint.bone] = [
          joint.flexion ?? 0,
          joint.abduction ?? 0,
          joint.twist ?? 0,
        ];
      });
      const candidate: IAutoMovieMotionHumanPosture = { ...changed, joints };
      const separation: number = gap(candidate);
      if (separation >= 0) return { success: true, value: { ...key, beneath, changed: candidate } };
      if (separation > best) {
        best = separation;
        nearest = candidate;
      }
    }
    context.work?.({
      kind: "solve",
      operation: "AutoMovieEngineKinematics.prepareFitDigitDescent",
      command: "AutoMovieMotionHumanTrunk.head",
    });
    const separated: IAutoMovieMotionHumanPosture = compare.fit(
      nearest,
      chain.bones,
      goalFrame.position,
      0,
      tolerance.value,
    );
    const missAfterClearance: number = AutoMovieEngineVector3.distance(
      headPoint(separated),
      goalFrame.position,
    );
    if (missAfterClearance <= tolerance.value) {
      const separation: number = gap(separated);
      if (separation >= minimum) return { success: true, value: { ...key, beneath, changed: separated } };
      if (separation > best) {
        best = separation;
        nearest = separated;
      }
    }
    if (best >= minimum) return { success: true, value: { ...key, beneath, changed: nearest } };
    return refuseHumanMotion({
      kind: "reach",
      axis: "goal.target",
      value: -best,
      feasible: { kind: "range", minimum: 0, maximum: -minimum, unit: "m" },
      reason: `at ${key.time.toFixed(3)} s the head colliders still overlap by ${(-1000 * best).toFixed(1)} mm while holding the head site`,
      fix: "place the performers farther apart or use a head site facing the approach",
    }, context.offset + key.time, goalFrame.position);
  }
  const changes: IHumanChangeKey[] = [];
  for (const key of keys) {
    const fitted: ReturnType<typeof fitKey> = fitKey(key);
    if (!fitted.success) return withContactWarnings(fitted, { warnings });
    const change: IHumanChangeKey = fitted.value;
    changes.push(hang === undefined ? change : { ...change, changed: hang(change.beneath, change.changed) });
  }
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    tracks: prepareHumanChange(context, changes, influence.start, influence.end),
    defaults: [tolerance.use],
  });
  return withContactWarnings({ success: true, value }, { warnings });
}
