import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";

/**
 * The dm_control dog's limb segments at its zero pose, the pose its joint
 * ranges are offsets from (`dm_control/suite/dog.xml` at `f71c077d23`,
 * Apache-2.0), metres in its frame: `x` forward, `y` to the animal's left and
 * `z` up. No body is turned at the zero pose, so each segment runs from a
 * body's origin to its child's position, or to the foot's sole or palm site:
 * the blade from the scapula to the upper arm, the humerus to the lower arm,
 * the forearm to the hand, the metacarpus to the finger and the finger to the
 * palm; the femur to the lower leg, the tibia to the foot, the metatarsus to the
 * toe and the toe to the sole. The right side mirrors `y`.
 */
export const DOG_ZERO_SEGMENTS: Readonly<
  Partial<Record<AutoMovieArchetypeQuadrupedBody.Bone, IAutoMovieVector3>>
> = (() => {
  const fore = {
    Scapula: { x: 0.075, y: 0.033, z: -0.13 },
    Humerus: { x: -0.05, y: 0.015, z: -0.145 },
    Radius: { x: 0.003, y: -0.015, z: -0.19 },
    Cannon: { x: 0.02, y: 0, z: -0.06 },
    Pastern: { x: 0.02, y: 0, z: -0.024 },
  } as const;
  const hind = {
    Femur: { x: -0.023037, y: 0.0311, z: -0.16702 },
    Tibia: { x: -0.17914, y: -0.0056423, z: -0.13824 },
    Cannon: { x: -0.015043, y: 0.0081311, z: -0.11993 },
    Pastern: { x: 0.026, y: 0, z: -0.033 },
  } as const;
  const mirror = (v: IAutoMovieVector3): IAutoMovieVector3 => ({ x: v.x, y: -v.y, z: v.z });
  return {
    leftForeScapula: fore.Scapula,
    rightForeScapula: mirror(fore.Scapula),
    leftForeHumerus: fore.Humerus,
    rightForeHumerus: mirror(fore.Humerus),
    leftForeRadius: fore.Radius,
    rightForeRadius: mirror(fore.Radius),
    leftForeCannon: fore.Cannon,
    rightForeCannon: mirror(fore.Cannon),
    leftForePastern: fore.Pastern,
    rightForePastern: mirror(fore.Pastern),
    leftHindFemur: hind.Femur,
    rightHindFemur: mirror(hind.Femur),
    leftHindTibia: hind.Tibia,
    rightHindTibia: mirror(hind.Tibia),
    leftHindCannon: hind.Cannon,
    rightHindCannon: mirror(hind.Cannon),
    leftHindPastern: hind.Pastern,
    rightHindPastern: mirror(hind.Pastern),
  };
})();
