import {
  AutoMovieEngineMotionSecondary,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanBody,
  IAutoMovieRigidTransform,
  IAutoMovieSecondaryChain,
  IAutoMovieSkeletonPoseResolution,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_KEY_FINEST } from "./HUMAN_KEY_FINEST";
import type { IHumanFollow } from "./IHumanFollow";
import { prepareReadHumanChainTip } from "./prepareReadHumanChainTip";

/**
 * A driven chain, its joints in the driver's frame as the window opens, its
 * driver read at knots as close as a body's motion resolves.
 */
export function prepareHumanFollowChain(
  body: IAutoMovieMotionHumanBody,
  props: IHumanFollow,
  driver: (t: number) => IAutoMovieRigidTransform,
  opening: IAutoMovieSkeletonPoseResolution.IReading,
  opened: IAutoMovieRigidTransform,
  links: readonly IAutoMovieRigidTransform[],
): IAutoMovieSecondaryChain.IResult {
  const local: (point: IAutoMovieVector3) => IAutoMovieVector3 =
    AutoMovieEngineRigidTransform.prepareLocalPoint(opened);
  return AutoMovieEngineMotionSecondary.prepare({
    root: local(links[0]!.position),
    joints: props.chain.map(
      (
        bone: AutoMovieHumanoidBone,
        i: number,
      ): IAutoMovieSecondaryChain.IJoint => ({
        tip: local(
          i + 1 < links.length
            ? links[i + 1]!.position
            : prepareReadHumanChainTip(body, bone)(opening),
        ),
        frequency: props.frequency,
        damping: props.damping,
        gravity: 0,
        radius: 0,
      }),
    ),
    anchor: (t: number): IAutoMovieTransform => {
      const frame: IAutoMovieRigidTransform = driver(t);
      return {
        translation: frame.position,
        rotation: frame.rotation,
        scale: { x: 1, y: 1, z: 1 },
      };
    },
    start: props.window.start,
    end: props.window.end,
    step: HUMAN_KEY_FINEST,
  });
}
