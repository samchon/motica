import type {
  AutoMovieSkinJoint,
  AutoMovieVector3Tuple,
} from "@automovie/interface";

/** Rest-space anatomical bone segment in body metres (+X forward, +Y up, +Z right). */
export interface IHumanSkinBoneSegment {
  /** Joint identifier in the 61-joint skin palette (55 humanoid + 6 twist helpers). */
  joint: AutoMovieSkinJoint;

  /** Proximal joint origin in rest metres. */
  head: AutoMovieVector3Tuple;

  /** Distal segment endpoint in rest metres. */
  tail: AutoMovieVector3Tuple;

  /** Nominal anatomical cross-section scale, metres, for dimensionless falloff. */
  radius: number;
}
