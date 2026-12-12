import type { AutoMovieHumanoidBone } from "./AutoMovieHumanoidBone";
import type { IAutoMovieHelperFollowTerm } from "./IAutoMovieHelperFollowTerm";

/**
 * The shares of a humanoid bone's clinical angles a helper adds to its own, as
 * an eyelid follows its eye.
 *
 * In the MetaHuman face rig the left upper lid turns 40.54 degrees as its eye
 * turns 39.95 down and 22.56 as it turns 29.89 up, and the eye's downward and
 * outward turns both twist the lid, so a term names a source axis, a helper
 * axis and one share for each sign of the source angle, and terms add. The
 * source angles are the pose's, after gaze and expression joints are
 * resolved, so a lid follows its eye whether a pose or a channel turned it.
 *
 * Reference: Epic Games, MetaHuman DNA Calibration (8297ff1),
 * `data/dna_files/Ada.dna`, `CTRL_expressions.eyeLook*L` on `FACIAL_L_Eye`
 * and `FACIAL_L_EyelidUpperA`.
 */
export interface IAutoMovieHelperFollow {
  /** Humanoid bone whose pose angles the helper follows. */
  source: AutoMovieHumanoidBone;

  /** The shares added; an empty list follows nothing. */
  terms: IAutoMovieHelperFollowTerm[];
}
