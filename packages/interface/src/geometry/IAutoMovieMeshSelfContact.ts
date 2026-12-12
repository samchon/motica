import type { IAutoMovieMeshCrossing } from "./IAutoMovieMeshCrossing";
import type { IAutoMovieMeshFacingPair } from "./IAutoMovieMeshFacingPair";

/**
 * Where one posed surface meets itself: the triangle pairs that strictly cross
 * and those that face each other within the measured reach.
 *
 * Pairs sharing a vertex or a physical vertex are never reported, because a
 * surface's own neighbours touch by construction. Every list holds each
 * unordered pair once, `triangle` below `other`, ascending by `triangle` and
 * then `other`.
 */
export interface IAutoMovieMeshSelfContact {
  /**
   * Strictly crossing pairs under the crossing query's predicate: a transverse
   * piercing, or a coplanar overlap with `coplanar` set.
   */
  crossings: IAutoMovieMeshCrossing[];

  /** Facing pairs within reach, empty when delivered through `onFacing`. */
  facing: IAutoMovieMeshFacingPair[];
}
