import { AutoMovieEngineKinematics } from "@automovie/engine";
import type {
  IAutoMovieHelperPose,
  IAutoMovieHumanPreparedSkin,
  IAutoMovieHumanTongueMotion,
  IAutoMovieHumanTonguePose,
  IAutoMoviePose,
} from "@automovie/interface";

/**
 * Prepare the helper articulation a tongue pose gives a prepared skin's tongue
 * helpers, as RigLogic sums the deltas its tongue controls give the tongue
 * joints.
 *
 * A field value `v` moves each joint by `|v|` times the motions of its sign;
 * the motions of every field add on each joint, and the sum is clamped to the
 * helper's constraint and slide range.
 *
 * @param prepared The prepared skin: its skeleton and tongue motions.
 * @returns The reader of a tongue pose, listing a new array of the moved
 *   helpers.
 */
export function humanTonguePosePrepare(
  prepared: Pick<IAutoMovieHumanPreparedSkin, "skeleton" | "tongueMotions">,
): (tongue: IAutoMovieHumanTonguePose) => IAutoMovieHelperPose[] {
  const motions: readonly IAutoMovieHumanTongueMotion[] = prepared.tongueMotions;
  const add: (pose: IAutoMoviePose, weights: readonly number[]) => IAutoMoviePose =
    AutoMovieEngineKinematics.prepareAddJointMotions(prepared.skeleton, motions);
  const weights: number[] = new Array<number>(motions.length).fill(0);
  const rest: IAutoMoviePose = {
    skeleton: prepared.skeleton.id,
    root: null,
    joints: [],
  };
  return (tongue: IAutoMovieHumanTonguePose): IAutoMovieHelperPose[] => {
    for (let i: number = 0; i < motions.length; ++i) {
      const motion: IAutoMovieHumanTongueMotion = motions[i]!;
      const value: number = tongue[motion.field] ?? 0;
      weights[i] = Math.sign(value) === motion.direction ? Math.abs(value) : 0;
    }
    return [...(add(rest, weights).helpers ?? [])];
  };
}
