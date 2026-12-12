import type {
  IAutoMovieHumanJawArticulation,
  IAutoMovieHumanJawPose,
  IAutoMovieHumanPreparedSkinJaw,
} from "@automovie/interface";

import { readHumanJawPose } from "../internal/skin-rig/readHumanJawPose";

/**
 * The jaw's articulation on a prepared skin, from the opening, protrusion and
 * lateral excursion a jaw pose names.
 */
export namespace AutoMovieHumanJawPose {
  /**
   * Turn a jaw pose into the jaw joint's flexion and the jaw channels'
   * weights, to pose a skin instance with.
   *
   * @evidence contracts/common.md#principled-implementation The opening is the chord the incisors' edge sweeps about the jaw joint, and the channels' weights are the incisal shifts their MetaHuman motions give at weight 1.
   *
   * @param prepared The prepared skin, whose jaw the pose moves.
   * @param pose The jaw pose, millimetres.
   * @returns The flexion, degrees, and the channel weights.
   */
  export function read(
    prepared: { readonly jaw: IAutoMovieHumanPreparedSkinJaw },
    pose: IAutoMovieHumanJawPose,
  ): IAutoMovieHumanJawArticulation {
    return readHumanJawPose(prepared.jaw, pose);
  }

  /**
   * The opening between the incisors at a jaw flexion, the inverse of
   * {@link read}'s.
   *
   * @param prepared The prepared skin.
   * @param flexion The jaw's flexion, degrees.
   * @returns The interincisal opening, millimetres.
   */
  export function opening(
    prepared: { readonly jaw: IAutoMovieHumanPreparedSkinJaw },
    flexion: number,
  ): number {
    return 2 * prepared.jaw.reach * Math.sin((flexion * Math.PI) / 360);
  }
}
