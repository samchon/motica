/**
 * The userData key that stamps a jointed-body or rigid-assembly part with its
 * uuid at binding.
 *
 * `Object3D.clone()` and `ObjectLoader` carry userData, so a clone's part
 * still names the recorded member it copies while its own uuid is new. three's
 * `SkeletonUtils.clone` relies on carried names the same way to rebind bones.
 */
export const RECORDED_PART: string = "automovieCollisionRecordedPart";
