import type * as THREE from "three";

import type { HelperStretchSkeleton } from "./HelperStretchSkeleton";

/** Whether a skeleton hands its helpers' stretches apart from their rigid parts. */
export function isHelperStretchSkeleton(
  skeleton: THREE.Skeleton,
): skeleton is HelperStretchSkeleton {
  return (
    (skeleton as Partial<Pick<HelperStretchSkeleton, "isHelperStretchSkeleton">>)
      .isHelperStretchSkeleton === true
  );
}
