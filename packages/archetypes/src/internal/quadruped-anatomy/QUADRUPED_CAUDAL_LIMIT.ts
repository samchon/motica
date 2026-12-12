import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";

/**
 * The most each caudal bar's joint flexes or extends, degrees, either way:
 * DeepMind's dm_control dog (`suite/dog.xml`, class `caudal_extend`) carries 11
 * sagittal caudal joints of ±15° along its 21 caudal vertebrae, and each of the
 * tail's caudal bars (`AutoMovieArchetypeQuadrupedBody.TAIL`) stands for an
 * equal share of them.
 */
export const QUADRUPED_CAUDAL_LIMIT: number =
  (15 * 11) / AutoMovieArchetypeQuadrupedBody.TAIL.length;
