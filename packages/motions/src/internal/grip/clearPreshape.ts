import {
  AutoMovieEngineMotionSampling,
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieCurlChainUntilContact,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanGrip,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedInput,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPropReader,
  IAutoMoviePhysicalShapeBounds,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { prepareHumanGripClearance } from "../body-kinematics/prepareHumanGripClearance";
import { HUMAN_GRIP_CANDIDATES_CONTACT } from "../grasp/HUMAN_GRIP_CANDIDATES_CONTACT";
import { HUMAN_GRIP_CLOSING } from "../grasp/HUMAN_GRIP_CLOSING";
import { HumanHandShape } from "../hand-kinematics/presets/HumanHandShape";
import { prepareHumanGripBones } from "../pickup/prepareHumanGripBones";
import { prepareHumanShapeBlend } from "../pose-shape-blend/prepareHumanShapeBlend";
import { prepareReadPreparedRotation } from "../prepared-track-sampling/prepareReadPreparedRotation";
import { prepareReadPreparedVector } from "../prepared-track-sampling/prepareReadPreparedVector";
import { ORIGIN } from "../reference-frames/ORIGIN";
import { CLEAR_DEPTH } from "./CLEAR_DEPTH";
import { CLEAR_HALVINGS } from "./CLEAR_HALVINGS";
import { CLEAR_SHARE } from "./CLEAR_SHARE";
import { CLEAR_SPANS } from "./CLEAR_SPANS";
import type { IBound } from "./IBound";
import type { IDigitKey } from "./IDigitKey";
import { armTrack } from "./armTrack";

/**
 * The digits' keys of a preshape's opening and closure clear of the grasped
 * part, on the arm's prepared path (`preshape`). The wrist and the hand's
 * rotation are read from the reach's limb track in its input's frame, and the
 * part's colliders follow the prop's frame, at `CLEAR_SPANS` even spans from
 * the peak aperture to the closing instant. The open shape is the least blend
 * from the aperture's toward the flat hand whose digits clear the part at
 * every one of those knots before the closing instant. At each knot the
 * closure's ratio is bisected to the most that stays clear, the closing
 * instant's held at 1; a middle knot is added wherever the bound interpolated
 * there misses the exact one by more than `CLEAR_SHARE`, to `CLEAR_DEPTH`
 * halvings (AutoKnots' error-bounded refinement), and the bound is made to
 * rise only, so no digit opens again. Each knot keys the closure at its
 * minimum-jerk share under that bound: the opened shape at the peak, the
 * closed digits at the closing instant.
 */
export function clearPreshape(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
  open: IAutoMovieMotionHumanPosture["joints"],
  fingers: IAutoMovieMotionHumanPosture["joints"],
  colliders: readonly IAutoMovieCurlChainUntilContact.ICollider[],
  prop: string | undefined,
  window: { start: number; end: number },
  reach: IAutoMovieMotionHumanPreparedPart,
): IAutoMovieResult<IDigitKey[], IAutoMovieMotionError, null> {
  const { start, end } = window;
  const { share } = AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const body: IAutoMovieMotionHumanBody = context.body;
  const limb: IAutoMovieMotionHumanPreparedLimb = armTrack(reach, side);
  const input: IAutoMovieMotionHumanPreparedInput | undefined =
    limb.input === undefined
      ? undefined
      : reach.inputs.find(
          (named: IAutoMovieMotionHumanPreparedInput): boolean =>
            named.name === limb.input,
        );
  const bonesOf: ReturnType<typeof prepareHumanGripBones> =
    prepareHumanGripBones(side);
  const digits: readonly AutoMovieHumanoidBone[] =
    HUMAN_GRIP_CLOSING.power.flatMap(
      (digit: IAutoMovieMotionHumanGrip.Digit): AutoMovieHumanoidBone[] =>
        bonesOf(digit),
    );
  const position: (t: number) => IAutoMovieVector3 =
    prepareReadPreparedVector(limb.position);
  const rotation: (t: number) => IAutoMovieQuaternion =
    prepareReadPreparedRotation(limb.rotation);
  const closed: IAutoMovieMotionHumanPosture["joints"] = {};
  for (const bone of digits)
    if (fingers[bone] !== undefined) closed[bone] = fingers[bone]!;
  const clearing: ReturnType<typeof prepareHumanGripClearance> =
    prepareHumanGripClearance(body, side);
  // The farthest a digit's surface reaches from the wrist: the hand's length,
  // and half its breadth for the phalanges' radii and the thumb's spread.
  const most: number = body.measure.hand + body.measure.handBreadth / 2;
  const reader: IAutoMovieMotionHumanPropReader | undefined =
    prop === undefined ? undefined : context.prop(prop);
  const closing: IAutoMovieRigidTransform | undefined = reader?.frame(
    context.offset + end,
  );
  const held: ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt> | undefined =
    input === undefined
      ? undefined
      : AutoMovieMotionHumanFrame.prepareAt(context, { target: input.target });
  const delay: number = input?.delay ?? 0;
  // Each collider's frame in the part's frame at the closing instant and its
  // shape's bounds reader: the same at every second.
  const relatives: readonly (IAutoMovieRigidTransform | undefined)[] =
    colliders.map(
      (
        c: IAutoMovieCurlChainUntilContact.ICollider,
      ): IAutoMovieRigidTransform | undefined =>
        closing === undefined
          ? undefined
          : AutoMovieEngineRigidTransform.prepareRelative(closing)(c.frame),
    );
  const bounded: readonly ReturnType<
    typeof AutoMovieEnginePhysics.preparePhysicalShapeBounds
  >[] = colliders.map(
    (
      c: IAutoMovieCurlChainUntilContact.ICollider,
    ): ReturnType<typeof AutoMovieEnginePhysics.preparePhysicalShapeBounds> =>
      AutoMovieEnginePhysics.preparePhysicalShapeBounds(c.shape),
  );
  // The hand where the reach puts it and the part where it is at a second.
  interface IKnot {
    time: number;
    hand: IAutoMovieMotionHumanHand.IWrist;
    part: readonly IAutoMovieCurlChainUntilContact.ICollider[];
    // The hand's clearance from the part at this knot, its phalanx and shape
    // pairs prepared once for every shape of the hand tried there; none where
    // no collider is within reach.
    against:
      | ReturnType<ReturnType<typeof prepareHumanGripClearance>>
      | undefined;
  }
  const warnings: IAutoMovieMotionError[] = [];
  const errors: IAutoMovieMotionError[] = [];
  function knot(t: number): IKnot | undefined {
    // The limb track's goal lives in its input's frame, read as the
    // evaluator reads it: lagged by the input's delay.
    const observed: ReturnType<NonNullable<typeof held>> | undefined = held?.(t - delay);
    warnings.push(...(observed?.warnings ?? []));
    if (observed?.success === false) {
      errors.push(...observed.errors);
      return undefined;
    }
    const base: IAutoMovieRigidTransform = observed?.value ?? ORIGIN;
    const point: IAutoMovieVector3 = AutoMovieEngineRigidTransform.preparePoint(
      base,
    )(position(t));
    const frame: IAutoMovieRigidTransform | undefined = reader?.frame(
      context.offset + t,
    );
    const moved: readonly IAutoMovieCurlChainUntilContact.ICollider[] =
      frame === undefined || closing === undefined
        ? colliders
        : colliders.map(
            (
              c: IAutoMovieCurlChainUntilContact.ICollider,
              i: number,
            ): IAutoMovieCurlChainUntilContact.ICollider => ({
              ...c,
              frame: AutoMovieEngineRigidTransform.prepareCompose(frame)(
                relatives[i]!,
              ),
            }),
          );
    // No digit reaches past the hand's length from the wrist: a collider
    // whose bounds lie farther cannot meet one.
    const part: readonly IAutoMovieCurlChainUntilContact.ICollider[] =
      moved.filter(
        (c: IAutoMovieCurlChainUntilContact.ICollider, i: number): boolean => {
          const box: IAutoMoviePhysicalShapeBounds.IResult = bounded[i]!(
            c.frame,
          );
          return (
            Math.hypot(
              Math.max(0, box.min.x - point.x, point.x - box.max.x),
              Math.max(0, box.min.y - point.y, point.y - box.max.y),
              Math.max(0, box.min.z - point.z, point.z - box.max.z),
            ) <= most
          );
        },
      );
    return {
      time: t,
      hand: {
        point,
        rotation: AutoMovieEngineQuaternion.multiply(
          base.rotation,
          rotation(t),
        ),
      },
      part,
      against: part.length === 0 ? undefined : clearing(part),
    };
  }
  const floor: number = -HUMAN_GRIP_CANDIDATES_CONTACT;
  function clear(
    joints: IAutoMovieMotionHumanPosture["joints"],
    at: IKnot,
  ): boolean {
    return (
      at.against === undefined || at.against(joints, at.hand, floor) >= floor
    );
  }
  // The ratio in [0, 1] where a test monotone in it turns, to
  // `CLEAR_HALVINGS`: the last ratio it admits.
  function turn(admits: (ratio: number) => boolean): number {
    if (admits(1)) return 1;
    if (!admits(0)) return 0;
    let low: number = 0;
    let high: number = 1;
    for (let i: number = 0; i < CLEAR_HALVINGS; ++i) {
      const middle: number = (low + high) / 2;
      if (admits(middle)) low = middle;
      else high = middle;
    }
    return low;
  }
  const times: number[] = Array.from(
    { length: CLEAR_SPANS + 1 },
    (_: unknown, i: number): number =>
      start + ((end - start) * i) / CLEAR_SPANS,
  );
  const coarse: IKnot[] = times.map(knot).filter((at: IKnot | undefined): at is IKnot => at !== undefined);
  if (errors.length > 0) return { success: false, value: null, errors, warnings };

  // Open the least toward flat that clears the part on every knot before the
  // closing instant: the more open the clearer, so the last ratio that does
  // not clear, bisected from the aperture's shape (0) to flat (1).
  const opening: (
    weight: number,
  ) => IAutoMovieMotionHumanPosture["joints"] =
    prepareHumanShapeBlend(open, HumanHandShape(side, "flat"));
  const approaching: readonly IKnot[] = coarse.slice(0, -1);
  function clears(ratio: number): boolean {
    const shape: IAutoMovieMotionHumanPosture["joints"] = opening(ratio);
    return approaching.every((at: IKnot): boolean => clear(shape, at));
  }
  const spread: number = clears(0)
    ? 0
    : clears(1)
      ? Math.min(
          1,
          turn((ratio: number): boolean => !clears(ratio)) +
            2 ** -CLEAR_HALVINGS,
        )
      : 1;
  const opened: IAutoMovieMotionHumanPosture["joints"] = opening(spread);
  const closure: (
    weight: number,
  ) => IAutoMovieMotionHumanPosture["joints"] =
    prepareHumanShapeBlend(opened, closed);
  function limit(at: IKnot): IBound {
    return {
      time: at.time,
      ratio:
        at.time >= end
          ? 1
          : turn((ratio: number): boolean => clear(closure(ratio), at)),
    };
  }

  // The closure bound on the knots, a middle added wherever the bound
  // interpolated there misses the exact one by more than `CLEAR_SHARE`.
  function refine(a: IBound, b: IBound, depth: number): IBound[] {
    if (depth >= CLEAR_DEPTH) return [b];
    const at: IKnot | undefined = knot((a.time + b.time) / 2);
    if (at === undefined) return [];
    const middle: IBound = limit(at);
    return Math.abs(middle.ratio - (a.ratio + b.ratio) / 2) > CLEAR_SHARE
      ? [...refine(a, middle, depth + 1), ...refine(middle, b, depth + 1)]
      : [b];
  }
  const limits: IBound[] = coarse.map(limit);
  const knots: IBound[] = limits.flatMap((b: IBound, i: number): IBound[] =>
    i === 0 ? [b] : refine(limits[i - 1]!, b, 0),
  );
  if (errors.length > 0) return { success: false, value: null, errors, warnings };
  // The bound only rises, so no digit opens again on its way to the closure.
  const bound: number[] = knots.map((k: IBound): number => k.ratio);
  for (let i: number = bound.length - 2; i >= 0; --i)
    bound[i] = Math.min(bound[i]!, bound[i + 1]!);
  const value: IDigitKey[] = knots.map(
    (k: IBound, i: number): IDigitKey => ({
      time: k.time,
      joints: closure(
        Math.min(bound[i]!, share((k.time - start) / (end - start))),
      ),
    }),
  );
  return { success: true, value, warnings };
}
