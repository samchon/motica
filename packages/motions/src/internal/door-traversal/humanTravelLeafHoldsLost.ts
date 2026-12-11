import { withContactWarnings } from "../partner-contact/withContactWarnings";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRomTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanReach,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import type { IHumanGripChoiceChosen } from "../../internal/grasp/IHumanGripChoiceChosen";
import { prepareHumanGripChoice } from "../grasp/motionHumanGripChoice";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { prepareOffset as humanHandPrepareOffset } from "../hand-placement/human-hand/prepareOffset";
import { prepareHumanTrunkPoseTip } from "../trunk-pose/prepareHumanTrunkPoseTip";
import { HUMAN_TRAVEL_LEAF_HOLDS_HOLD } from "./HUMAN_TRAVEL_LEAF_HOLDS_HOLD";
import type { IHumanTravelLeafHoldsLostFit as IFit } from "./IHumanTravelLeafHoldsLostFit";
import type { IHumanTravelLeafHoldsLostFittedKnot as IFittedKnot } from "./IHumanTravelLeafHoldsLostFittedKnot";
import type { IHumanTravelLeafHoldsLostMiss as IMiss } from "./IHumanTravelLeafHoldsLostMiss";
import type { IHumanTravelLeafHoldsLostPeak as IPeak } from "./IHumanTravelLeafHoldsLostPeak";
import type { IHumanTravelLeafHoldsProps } from "./IHumanTravelLeafHoldsProps";
import { humanTravelLeafHoldsLostAngle as angle } from "./humanTravelLeafHoldsLostAngle";
import { humanTravelLeafHoldsLostShoulder as prepareShoulder } from "./humanTravelLeafHoldsLostShoulder";

/**
 * A second at which standing loses the handle, the earliest knot or refined
 * middle that does, or none.
 * @param context The door law's context.
 * @param props The hand, the handle, the swing and the standing base.
 * @returns Seconds from the act's start, or undefined when standing holds.
 */
export function humanTravelLeafHoldsLost(
  context: IAutoMovieMotionHumanActionContext,
  props: IHumanTravelLeafHoldsProps,
): IAutoMovieResult<number | undefined, IAutoMovieMotionError, null> {
  const left: boolean = props.side === "left";
  const site: ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt> =
    AutoMovieMotionHumanFrame.prepareAt(context, { target: props.handle });
  const opening: ReturnType<typeof site> = site(props.take);
  if (!opening.success) return opening;
  const taken: IAutoMovieRigidTransform = opening.value;
  const observations: IAutoMovieMotionError[] = [...(opening.warnings ?? [])];
  const unturned: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
    taken.rotation,
  );
  const gripped: ReturnType<typeof prepareHumanGripChoice> = prepareHumanGripChoice(context, {
    prop: props.handle.entity ?? context.subject,
    site: props.handle.site,
    side: props.side,
    time: props.take,
  });
  if (!gripped.success) return withContactWarnings({ ...gripped, value: null }, opening);
  const chosen: IHumanGripChoiceChosen = gripped.value;
  // The wrist in the site's frame at the take, bound there.
  const point: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    unturned,
    AutoMovieEngineVector3.subtract(chosen.wrist.point, taken.position),
  );
  const rotation: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
    unturned,
    chosen.wrist.rotation,
  );
  const hand: AutoMovieHumanoidBone = left ? "leftHand" : "rightHand";
  const handAt: number = left
    ? AutoMovieEngineBoneIndex.leftHand
    : AutoMovieEngineBoneIndex.rightHand;
  const projection: IAutoMovieMotionHumanPosture.Projection =
    context.body.projection;
  const forearm: number = context.body.measure.forearm;
  // The lean the reach takes the grasp with at the take: none within the
  // standing reach, else the least forward hinge about the hips that brings
  // the grip socket within it.
  const socket: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    chosen.wrist.point,
    AutoMovieEngineQuaternion.rotateVector(
      chosen.wrist.rotation,
      humanHandPrepareOffset(context.body, props.side, "grip")().point,
    ),
  );
  const measured: ReturnType<ReturnType<typeof AutoMovieMotionHumanReach.prepareMeasure>> =
    AutoMovieMotionHumanReach.prepareMeasure(context, {
      limb: left ? "leftArm" : "rightArm",
      side: props.side,
      target: {
        type: "world",
        transform: { position: socket, rotation: chosen.wrist.rotation },
      },
      effector: { type: "hand", side: props.side, surface: "grip" },
    })(props.take);
  if (!measured.success) return withContactWarnings(measured, opening, gripped);
  observations.push(...(gripped.warnings ?? []), ...(measured.warnings ?? []));
  const reach: IAutoMovieMotionHumanReach.IMeasured = measured.value;
  const lean: number = reach.slack < 0 ? reach.lean : 0;
  const tip: ReturnType<typeof prepareHumanTrunkPoseTip> =
    prepareHumanTrunkPoseTip(context.body);
  function standing(t: number): IAutoMovieMotionHumanPosture {
    return props.standing.posture(t, projection);
  }
  const base: (t: number) => IAutoMovieMotionHumanPosture =
    lean > 0 ? (t) => tip(standing(t), lean, 0) : standing;
  const reached: (
    posture: IAutoMovieMotionHumanPosture,
    goal: IAutoMovieHumanLimbGoal,
  ) => IAutoMovieMotionHumanPosture = left
    ? (posture, goal) => ({
        ...posture,
        limbs: { ...posture.limbs, leftArm: goal },
      })
    : (posture, goal) => ({
        ...posture,
        limbs: { ...posture.limbs, rightArm: goal },
      });
  const resolve: ReturnType<typeof prepareResolveHumanPosture> =
    prepareResolveHumanPosture(context.body, [hand]);
  const bonesOf: ReturnType<typeof preparePoseBones> = preparePoseBones(
    context.body,
    [hand],
  );

  // The arm's fit to the bound grasp at a second, on the standing posture.
  function fit(t: number, now: IAutoMovieRigidTransform): IFit {
    const at: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      now.position,
      AutoMovieEngineQuaternion.rotateVector(now.rotation, point),
    );
    const goal: IAutoMovieHumanLimbGoal = {
      point: at,
      rotation: AutoMovieEngineQuaternion.multiply(now.rotation, rotation),
      // The elbow hint a forearm's length below the wrist, as
      // `AutoMovieMotionHumanGrip.at` gives it.
      bend: { x: at.x, y: at.y - forearm, z: at.z },
    };
    const bone: IAutoMovieResolvedBone = bonesOf(
      resolve(reached(base(t), goal)).pose,
    )[handAt]!;
    return { goal, bone, turn: now.rotation };
  }
  const first: IFit = fit(props.take, taken);
  const held: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
    AutoMovieEngineQuaternion.inverse(first.turn),
    first.bone.worldRotation,
  );
  // The hand's far end, a hand's length out, moves by the wrist's miss and
  // the turn's arc: the planner's own reading of a turn in millimetres.
  const lever: number = context.body.measure.hand;
  // The wrist's miss the take itself leaves, which the reach's own recourse
  // closes and the swing is judged against.
  const missed: number = AutoMovieEngineVector3.distance(
    first.bone.worldPosition,
    first.goal.point,
  );
  // The fit's miss, metres at the hand's far end, and whether it loses the
  // handle there: the wrist farther than `HOLD` past the take's own miss,
  // or the hand turned off the take's attitude carried with the site.
  function miss(now: IFit): IMiss {
    const off: number = AutoMovieEngineVector3.distance(
      now.bone.worldPosition,
      now.goal.point,
    );
    const turned: number = angle(
      AutoMovieEngineQuaternion.multiply(now.turn, held),
      now.bone.worldRotation,
    );
    return {
      error: off + (lever * turned * Math.PI) / 180,
      lost: off > missed + HUMAN_TRAVEL_LEAF_HOLDS_HOLD || turned > AutoMovieEngineRomTolerance,
    };
  }

  // The swing's knots, read from the handle's closed-form frame alone with
  // no fit: the take, the rest, the largest turn of the leaf (where the
  // grasp's attitude asks most of the wrist) and the handle's farthest
  // point from the shoulder (where it asks most of the arm's reach).
  const shoulder: IAutoMovieVector3 = prepareShoulder(
    context.body,
    left,
  )(base(props.take));
  const frames: Map<number, IAutoMovieRigidTransform> = new Map();
  let largest: IPeak = { time: props.take, value: 0 };
  let farthest: IPeak = { time: props.take, value: 0 };
  for (
    let t: number = props.take;
    t <= props.rests + 1e-9;
    t += props.tick
  ) {
    const sampled: ReturnType<typeof site> | undefined = t === props.take ? undefined : site(t);
    if (sampled?.success === false) return withContactWarnings(sampled, { warnings: observations });
    observations.push(...(sampled?.warnings ?? []));
    const now: IAutoMovieRigidTransform = sampled?.value ?? taken;
    frames.set(t, now);
    const turn: number = angle(now.rotation, taken.rotation);
    if (turn > largest.value) largest = { time: t, value: turn };
    const reach: number = AutoMovieEngineVector3.distance(
      AutoMovieEngineVector3.add(
        now.position,
        AutoMovieEngineQuaternion.rotateVector(now.rotation, point),
      ),
      shoulder,
    );
    if (reach > farthest.value) farthest = { time: t, value: reach };
  }
  const knots: number[] = [
    ...[props.take, largest.time, farthest.time, props.rests],
  ].sort((a: number, b: number): number => a - b);

  // The fit at the knots, and between two knots at the interval's middle
  // wherever the miss there is farther than `HOLD` from the line between
  // its ends (AutoKnots, Vitenti et al. 2024), down to one reading apart.
  function refine(a: IFittedKnot, b: IFittedKnot): ReturnType<typeof humanTravelLeafHoldsLost> {
    if (b.time - a.time <= props.tick) return { success: true, value: undefined };
    const middle: number = (a.time + b.time) / 2;
    if (middle === a.time || middle === b.time) return { success: true, value: undefined };
    const sampled: ReturnType<typeof site> = site(middle);
    if (!sampled.success) return sampled;
    observations.push(...(sampled.warnings ?? []));
    const value: IMiss = miss(fit(middle, sampled.value));
    if (value.lost) return { success: true, value: middle };
    if (Math.abs(value.error - (a.error + b.error) / 2) <= HUMAN_TRAVEL_LEAF_HOLDS_HOLD)
      return { success: true, value: undefined };
    const knot: IFittedKnot = { time: middle, ...value };
    const earlier: ReturnType<typeof refine> = refine(a, knot);
    return !earlier.success || earlier.value !== undefined ? earlier : refine(knot, b);
  }
  const anchor: IMiss = miss(first);
  const fitted: IFittedKnot[] = [];
  for (const time of knots) {
    if (fitted.at(-1)?.time === time) continue;
    const saved: IAutoMovieRigidTransform | undefined = frames.get(time);
    const sampled: ReturnType<typeof site> | undefined = saved === undefined ? site(time) : undefined;
    if (sampled?.success === false) return withContactWarnings(sampled, { warnings: observations });
    observations.push(...(sampled?.warnings ?? []));
    const value: IMiss = time === props.take ? anchor : miss(fit(time, saved ?? sampled!.value));
    if (value.lost) return withContactWarnings({ success: true, value: time }, { warnings: observations });
    fitted.push({ time, ...value });
  }
  for (let i: number = 1; i < fitted.length; ++i) {
    const found: ReturnType<typeof refine> = refine(fitted[i - 1]!, fitted[i]!);
    if (!found.success || found.value !== undefined) return withContactWarnings(found, { warnings: observations });
  }
  return withContactWarnings({ success: true, value: undefined }, { warnings: observations });
}
