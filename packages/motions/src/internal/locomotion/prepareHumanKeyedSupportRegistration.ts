import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanPosture,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { preparePoseBones } from "../body-kinematics/preparePoseBones";
import type { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import type { IPrepareHumanKeyedSupportGoal as IGoal } from "./IPrepareHumanKeyedSupportGoal";

/**
 * Register the preferred shape to its settled material sites before fitting.
 *
 * A key states the body's shape and its pitch about the entry root, which
 * stands at the floor, so a folded or pitched key seeds its contacts far from
 * their supports: a squat's feet under the floor, a handstand's 1.6 m off.
 * The seed is moved rigidly until the mean of its bearing contact points
 * meets the mean of their targets, and the fit starts from the key's own
 * shape on its supports.
 *
 * Parameter resolve: The body's posture resolver.
 * Parameter frames: The body's pose-to-bones reader.
 * Returns: The seed moved onto the contacts, or unmoved with none.
 */
export function prepareHumanKeyedSupportRegistration(
  resolve: ReturnType<typeof prepareResolveHumanPosture>,
  frames: ReturnType<typeof preparePoseBones>,
): (
  seed: IAutoMovieMotionHumanPosture,
  goals: readonly IGoal[],
) => IAutoMovieMotionHumanPosture {
  return (seed, goals) => {
    if (goals.length === 0) return seed;
    const bones: IAutoMovieResolvedBones = frames(resolve(seed).pose);
    const points: IAutoMovieVector3[] = goals.map(
      ({ contact }: IGoal): IAutoMovieVector3 => {
        const bone = bones[AutoMovieEngineBoneIndex[contact.frame.bone]]!;
        return AutoMovieEngineVector3.add(
          bone.worldPosition,
          AutoMovieEngineQuaternion.rotateVector(
            bone.worldRotation,
            contact.frame.point,
          ),
        );
      },
    );
    const targets: IAutoMovieVector3[] = goals.map(
      ({ frame }: IGoal): IAutoMovieVector3 => frame.position,
    );
    return {
      ...seed,
      root: AutoMovieEngineVector3.add(
        seed.root,
        AutoMovieEngineVector3.subtract(
          AutoMovieEngineVector3.mean(targets),
          AutoMovieEngineVector3.mean(points),
        ),
      ),
    };
  };
}
