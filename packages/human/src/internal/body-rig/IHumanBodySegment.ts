import type {
  AutoMovieHumanoidBone,
  AutoMovieVector3Tuple,
} from "@automovie/interface";

/**
 * A body segment at rest, metres: the axis from its bone's joint to the next
 * joint and the two directions square to it, the frame MetaHuman's body rig
 * data places helpers and weights in.
 */
export interface IHumanBodySegment {
  /** The bone the segment starts at. */
  bone: AutoMovieHumanoidBone;

  /** The bone's joint at rest. */
  origin: AutoMovieVector3Tuple;

  /** Unit direction from the joint to the next joint. */
  along: AutoMovieVector3Tuple;

  /**
   * Unit forward (+X) made square to `along`; up (+Y) for a segment that
   * points within 25.8 degrees of forward, as a foot does.
   */
  anterior: AutoMovieVector3Tuple;

  /** Unit direction square to both, toward the segment's side. */
  outward: AutoMovieVector3Tuple;

  /** Distance from the joint to the next joint. */
  length: number;

  /** The length stations are measured in: `length`, or the forearm's for the hand. */
  reference: number;
}
