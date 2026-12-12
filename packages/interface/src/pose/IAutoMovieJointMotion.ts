import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { AutoMovieSkinJoint } from "../skeleton/AutoMovieSkinJoint";

/**
 * One joint's motion at full weight in a linear sum of motions, as one column
 * of RigLogic's joint matrix moves one joint: at weight `w` the joint turns by
 * `w` times each angle and a helper slides by `w` times `translation`, added
 * to the pose's own articulation and to the other motions on the joint, then
 * clamped to the joint's constraint and slide range.
 *
 * Reference: Epic Games, MetaHuman DNA Calibration (8297ff1),
 * `dnacalib/DNACalib/include/dna/layers/BehaviorReader.h`, the joint group
 * values.
 */
export interface IAutoMovieJointMotion {
  /** Humanoid bone or declared helper the motion moves. */
  joint: AutoMovieSkinJoint;

  /** Flexion degrees at full weight, finite. */
  flexion: number;

  /** Abduction degrees at full weight, finite. */
  abduction: number;

  /** Twist degrees at full weight, finite. */
  twist: number;

  /**
   * A helper's slide at full weight, metres in its parent's frame. Omitted or
   * `null`, none; a humanoid bone does not slide.
   */
  translation?: IAutoMovieVector3 | null;
}
