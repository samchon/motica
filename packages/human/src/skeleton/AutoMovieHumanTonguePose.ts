import type {
  IAutoMovieHelperPose,
  IAutoMovieHumanPreparedSkin,
  IAutoMovieHumanTonguePose,
} from "@automovie/interface";

import { humanTonguePosePrepare } from "../internal/head/tongue-pose/humanTonguePosePrepare";

/**
 * The tongue's articulation on a prepared skin's tongue helpers, from the
 * MetaHuman tongue controls a tongue pose names.
 */
export namespace AutoMovieHumanTonguePose {
  /**
   * Prepare the helper articulation of tongue poses, to patch a skin instance
   * with or to author a pose's `helpers` from.
   *
   * @evidence contracts/common.md#principled-implementation Sums the prepared skin's tongue motions by the field values of their sign, the linear control-to-joint sum RigLogic evaluates, through the engine's one joint-motion owner.
   * @evidence contracts/common.md#clear-and-simple-design One reader per prepared skin turns a tongue pose into the helper poses its skeleton declares; the skin instance and the motion author take the same rows.
   * @evidence contracts/performance.md#reuse-equivalent-work Groups the motions per joint and allocates the weight array once; each read fills it and sums only the moved joints.
   *
   * @param prepared The prepared skin: its skeleton and tongue motions.
   * @returns The reader of a tongue pose, listing a new array of the moved
   *   helpers; empty while the skin has no tongue motions.
   */
  export function prepare(
    prepared: Pick<IAutoMovieHumanPreparedSkin, "skeleton" | "tongueMotions">,
  ): (tongue: IAutoMovieHumanTonguePose) => IAutoMovieHelperPose[] {
    return humanTonguePosePrepare(prepared);
  }
}
