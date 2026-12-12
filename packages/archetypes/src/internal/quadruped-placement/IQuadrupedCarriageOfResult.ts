import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";

/** The result of `of`. */
export interface IQuadrupedCarriageOfResult {
  /**
   * The carrier of each part, at the part's place; a bone part and a
   * part-skinned part have none.
   */
  parts: readonly (AutoMovieArchetypeQuadrupedBody.Bone | undefined)[];

  /** The carrier of each contact, at the contact's place. */
  contacts: readonly AutoMovieArchetypeQuadrupedBody.Bone[];
}
