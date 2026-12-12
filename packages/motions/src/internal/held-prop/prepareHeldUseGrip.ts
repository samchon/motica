import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  AutoMovieHumanoidRegion,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanGrasp,
  IAutoMovieMotionHumanGrip,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanHeldUse,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareHumanCollidersReading } from "../collider-distance/prepareHumanCollidersReading";
import { prepareGraspUse } from "../grasp/prepareGraspUse";
import { prepareGraspUseGeometry } from "../grasp/prepareGraspUseGeometry";
import { prepareHumanGripChain } from "../grasp/prepareHumanGripChain";
import { prepareHumanGripBones } from "../pickup/prepareHumanGripBones";
import { HELD_USE_GRIP_DIGITS } from "./HELD_USE_GRIP_DIGITS";

/**
 * The pose a held tool is used in at a region of the performer's own: the
 * use's key (`HumanGraspUse.prepare`) with the region as the use's place,
 * from the hand as the entry holds it, turned about the line as the grasp was
 * judged (`HumanGraspUse.prepare`'s chooser), the closed hand kept out of the
 * body.
 * Parameter context: The action's context.
 * Parameter side: The holding hand.
 * Parameter prop: The held prop's subject id.
 * Parameter point: The prop's working point, one of its affordance ids.
 * Parameter grasp: The grasp it was taken up by.
 * Parameter region: The region of the performer's own the point is brought to.
 * Returns: The key: the wrist, its rotation and the elbow's hint.
 * As `HumanGraspUse.prepare` does for a point the
 * prop lacks.
 */
export function prepareHeldUseGrip(
  context: Pick<IAutoMovieMotionHumanActionContext, KeyContext>,
  side: AutoMovieHumanSide,
  prop: string,
  point: string,
  grasp: IAutoMovieMotionHumanHeldUse.IGrasp,
  region: AutoMovieHumanoidRegion,
): IAutoMovieResult<IAutoMovieMotionHumanGrasp.IKey, IAutoMovieMotionError, null> {
  const body: IAutoMovieMotionHumanBody = context.body;
  const bones: IAutoMovieResolvedBones = preparePoseBones(body)(
    context.entry.pose,
  );
  const hand: IAutoMovieResolvedBone | undefined =
    bones[AutoMovieEngineBoneIndex[`${side}Hand`]];

  // The closed hand as the entry holds it, in the hand's frame: each
  // phalanx's joint centre and each digit's tip, with the digit's radius;
  // and the body it must stay out of, all of it but that arm and hand.
  const inverse: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
    hand?.worldRotation ?? AutoMovieEngineQuaternion.identity(),
  );
  function local(point: IAutoMovieVector3): IAutoMovieVector3 {
    return AutoMovieEngineQuaternion.rotateVector(
      inverse,
      AutoMovieEngineVector3.subtract(point, hand?.worldPosition ?? point),
    );
  }
  const digits: IKeyDigitsItem[] = [];
  const chainOf: ReturnType<typeof prepareHumanGripChain> =
    prepareHumanGripChain(body, side);
  const bonesOf: ReturnType<typeof prepareHumanGripBones> =
    prepareHumanGripBones(side);
  for (const digit of HELD_USE_GRIP_DIGITS) {
    const chain: ReturnType<typeof chainOf> = chainOf(digit);
    // A joint centre closes the phalanx before it and opens its own, so it
    // takes the wider of their radii; the tip ends the distal phalanx.
    let distal: IAutoMovieResolvedBone | undefined;
    for (let index: number = 0; index < chain.bones.length; ++index) {
      const phalanx: IAutoMovieResolvedBone | undefined =
        bones[AutoMovieEngineBoneIndex[chain.bones[index]!]];
      if (phalanx === undefined) continue;
      digits.push({
        point: local(phalanx.worldPosition),
        radius: Math.max(chain.radii[index]!, chain.radii[index - 1] ?? 0),
      });
      distal = phalanx;
    }
    if (distal !== undefined)
      digits.push({
        point: local(
          AutoMovieEngineVector3.add(
            distal.worldPosition,
            AutoMovieEngineQuaternion.rotateVector(
              distal.worldRotation,
              chain.tip,
            ),
          ),
        ),
        radius: chain.radii.at(-1)!,
      });
  }
  // The holding arm's own bones, by their place in the pose.
  const holding: boolean[] = [];
  for (const bone of [
    `${side}UpperArm`,
    `${side}LowerArm`,
    `${side}Hand`,
    ...HELD_USE_GRIP_DIGITS.flatMap(
      (digit: IAutoMovieMotionHumanGrip.Digit): AutoMovieHumanoidBone[] =>
        bonesOf(digit),
    ),
  ] as const)
    holding[AutoMovieEngineBoneIndex[bone]] = true;
  const apart: IAutoMovieResolvedBones = bones.map(
    (
      frame: IAutoMovieResolvedBone | undefined,
      index: number,
    ): IAutoMovieResolvedBone | undefined =>
      frame !== undefined && holding[index] === true ? undefined : frame,
  );
  const geometry: ReturnType<ReturnType<typeof prepareHumanCollidersReading>> =
    prepareHumanCollidersReading(body)(apart);
  function clear(wrist: IAutoMovieMotionHumanHand.IWrist): number {
    let least: number = Infinity;
    for (const digit of digits) {
      const point: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        wrist.point,
        AutoMovieEngineQuaternion.rotateVector(wrist.rotation, digit.point),
      );
      least = Math.min(
        least,
        geometry.segment(point, point).distance - digit.radius,
      );
    }
    return least;
  }
  const use: Parameters<typeof prepareGraspUse>[0] = {
    context,
    prop,
    handle: grasp.handle,
    side,
    use: { tip: point, line: grasp.line, at: { region } },
    clear,
  };
  const material: ReturnType<typeof prepareGraspUseGeometry> = prepareGraspUseGeometry(use);
  if (!material.success) return material;
  const value: IAutoMovieMotionHumanGrasp.IKey = prepareGraspUse(use, material.value)({
    point: hand?.worldPosition ?? { x: 0, y: 0, z: 0 },
    rotation: hand?.worldRotation ?? AutoMovieEngineQuaternion.identity(),
  });
  return { ...material, value };
}

/**
 * The record of `IKeyDigitsItem`'s site.
 */
type IKeyDigitsItem = { point: IAutoMovieVector3; radius: number };

/**
 * The alternatives of `KeyContext`'s site.
 */
type KeyContext = "body" | "entry" | "offset" | "prop";
