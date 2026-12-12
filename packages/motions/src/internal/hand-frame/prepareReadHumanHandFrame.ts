import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanHand,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import type {
  HumanHandFrameBoneReaders as Bones,
} from "./HumanHandFrameBoneReaders";
import type {
  HumanHandFrameWorldBone as WorldBone,
} from "./HumanHandFrameWorldBone";
import { humanDigitForward } from "./humanDigitForward";
import { humanHandFrameRegion as region } from "./humanHandFrameRegion";
import {
  prepareHumanHandFrameBones as requiredBones,
} from "./prepareHumanHandFrameBones";
import {
  prepareHumanHandFrameWorldPoint as prepareWorldPoint,
} from "./prepareHumanHandFrameWorldPoint";

/** Bind the surface's geometry and the bones that carry it. */
export function prepareReadHumanHandFrame(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
  surface: IAutoMovieMotionHumanHand.Surface,
  offset: () => IAutoMovieMotionHumanHand.IFrame,
  digital: boolean,
): IHumanHandFrameRead {
  const hand: AutoMovieHumanoidBone = `${side}Hand`;
  const wrist: number = AutoMovieEngineBoneIndex[hand];
  if (!digital) {
    const local: IAutoMovieMotionHumanHand.IFrame = offset();
    const point = prepareWorldPoint(local.point);
    const normal = prepareTurn(local.normal);
    const forward = prepareTurn(local.forward);
    return {
      requiredBones: () => [hand],
      read: (bones: Bones): IAutoMovieMotionHumanHand.IFrame => {
        const posed: WorldBone = bones[wrist]!;
        return {
          point: point(posed.worldPosition, posed.worldRotation),
          normal: normal(posed.worldRotation),
          forward: forward(posed.worldRotation),
        };
      },
    };
  }
  const actual: IAutoMovieHumanoidSurfaces.IFrame = region(body, side, surface);
  const bone: AutoMovieHumanoidBone = actual.bone;
  const digit: number = AutoMovieEngineBoneIndex[bone];
  const missing: AutoMovieHumanoidBone | undefined =
    body.rest[digit] === undefined
      ? bone
      : body.rest[wrist] === undefined
        ? hand
        : undefined;
  if (missing !== undefined)
    throw new TypeError(`Cannot prepare ${side} ${surface}: missing ${missing} bone`);
  const place =
    AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePointNormal(
      actual,
    );
  const palm: IAutoMovieHumanoidSurfaces.IFrame =
    body.surfaces.sockets[side === "left" ? "palmLeft" : "palmRight"];
  const forward = prepareTurn(humanDigitForward(palm, surface));
  return {
    requiredBones: () => requiredBones(hand, bone),
    read: (bones: Bones): IAutoMovieMotionHumanHand.IFrame => ({
      ...place(bones[digit]!),
      forward: forward(bones[wrist]!.worldRotation),
    }),
  };
}

/** The fixed demand and projection for one surface. */
interface IHumanHandFrameRead {
  requiredBones(): readonly AutoMovieHumanoidBone[];
  read(bones: Bones): IAutoMovieMotionHumanHand.IFrame;
}

/** Rotate a fixed hand-frame direction at each pose. */
function prepareTurn(
  v: IAutoMovieVector3,
): (rotation: IAutoMovieQuaternion) => IAutoMovieVector3 {
  return (rotation: IAutoMovieQuaternion): IAutoMovieVector3 =>
    AutoMovieEngineQuaternion.rotateVector(rotation, v);
}
