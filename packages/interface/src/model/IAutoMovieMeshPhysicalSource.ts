/**
 * One physical source point that render vertices of a mesh may alias.
 *
 * Equal domain and id identify one actual point duplicated for attributes such
 * as UV or normal seams; coordinate contact alone never identifies two points.
 * Reusing a pair across placed meshes asserts the same point in their shared
 * frame.
 */
export interface IAutoMovieMeshPhysicalSource {
  /**
   * Nonblank equivalence context naming an actual physical instance; not a
   * biological-source name or a normal island.
   */
  domain: string;

  /**
   * Nonnegative safe-integer point identity within `domain`.
   *
   * @minimum 0
   */
  id: number;
}
