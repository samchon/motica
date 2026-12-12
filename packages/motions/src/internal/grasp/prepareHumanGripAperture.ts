import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieCurlChainUntilContact,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieSkeletonPoseResolution,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanGripChain } from "./prepareHumanGripChain";

/**
 * Prepare the thumb and index geometry for one synchronous aperture search.
 * Parameter body: The body and its digit capsules, unchanged through the search.
 * Parameter side: The hand whose shapes are searched.
 * Returns: A reader of the thumb-index tip distance, metres, of a clinical
 * hand shape.
 */
export function prepareHumanGripAperture(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
): (joints: IAutoMovieMotionHumanPosture["joints"]) => number {
  const chainOf: ReturnType<typeof prepareHumanGripChain> =
    prepareHumanGripChain(body, side);
  const thumb: ITip = prepareTip(chainOf("Thumb"));
  const index: ITip = prepareTip(chainOf("Index"));
  const readTips: ReturnType<IAutoMovieSkeletonPoseResolution.IRig["prepareTuples"]> =
    body.poseResolution.prepareTuples(
      side === "left"
        ? ["leftThumbDistal", "leftIndexDistal"]
        : ["rightThumbDistal", "rightIndexDistal"],
    );
  const skeleton: string = body.skeleton.id;
  return (joints: IAutoMovieMotionHumanPosture["joints"]): number => {
    const resolved: IAutoMovieResolvedBones = readTips(joints)({
      skeleton,
      root: null,
    });
    return AutoMovieEngineVector3.distance(thumb(resolved), index(resolved));
  };
}

/** A digit's tip, world metres, on the resolved bones. */
type ITip = (resolved: IAutoMovieResolvedBones) => IAutoMovieVector3;

/**
 * Prepare a digit's tip: its distal bone and the tip's place on it.
 */
function prepareTip(chain: IAutoMovieCurlChainUntilContact.IChain): ITip {
  const { tip } = chain;
  const distal: number = AutoMovieEngineBoneIndex[chain.bones[2]!];
  return (resolved: IAutoMovieResolvedBones): IAutoMovieVector3 => {
    const bone: IAutoMovieResolvedBone = resolved[distal]!;
    return AutoMovieEngineVector3.add(
      bone.worldPosition,
      AutoMovieEngineQuaternion.rotateVector(bone.worldRotation, tip),
    );
  };
}
