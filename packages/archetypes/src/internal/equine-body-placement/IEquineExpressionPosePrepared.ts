import type { IAutoMovieQuaternion } from "@automovie/interface";

import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";

/**
 * The source's rest frames and carriers, prepared once.
 */
export interface IEquineExpressionPosePrepared {
  /**
   * The trunk bar's rest rotation.
   */
  trunk: IAutoMovieQuaternion;

  /**
   * The head bar's rest rotation.
   */
  head: IAutoMovieQuaternion;

  /**
   * The bone that carries each part, at the part's place in the source's
   * parts: a bone part's own, and none for a part-skinned part, which its
   * joint parts deform where it stays.
   */
  parts: readonly (AutoMovieArchetypeQuadrupedBody.Bone | undefined)[];

  /**
   * The carrier of each contact, at the contact's place in the source's
   * affordances.
   */
  contacts: readonly AutoMovieArchetypeQuadrupedBody.Bone[];
}
