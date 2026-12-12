/**
 * The translation between the skeleton's places
 * (`QUADRUPED_SKELETON_BONES`) and an engine rig reader's places (its
 * `bones`), so neither order is assumed to be the other.
 */
export interface IQuadrupedRigOrder {
  /**
   * Values listed at the reader's places, moved to the skeleton's; a bone the
   * rig lacks has none.
   */
  skeleton<T>(values: readonly (T | undefined)[]): (T | undefined)[];

  /**
   * Values listed at the skeleton's places, moved to the reader's; a value of
   * a bone the rig lacks is dropped.
   */
  reader<T>(values: readonly (T | undefined)[]): (T | undefined)[];
}
