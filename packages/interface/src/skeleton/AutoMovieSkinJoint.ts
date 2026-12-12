import type { AutoMovieHumanoidBone } from "./AutoMovieHumanoidBone";
import type { AutoMovieSkinHelperBone } from "./AutoMovieSkinHelperBone";

/**
 * Joint identifier admitted in a mesh skin palette, a morph target driver or an
 * expression binding: either a canonical humanoid bone or a declared helper,
 * a skin's roll helper or a skeleton's helper.
 */
export type AutoMovieSkinJoint =
  | AutoMovieHumanoidBone
  | AutoMovieSkinHelperBone;
