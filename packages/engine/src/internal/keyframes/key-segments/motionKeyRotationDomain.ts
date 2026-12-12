import type { IKernelRefusal } from "../../motion-validation/IKernelRefusal";

/** Refuse an unusable rotation key or spacing. */
export function motionKeyRotationDomain(
  axis: string,
  value: number,
): IKernelRefusal<"domain"> {
  return {
    success: false,
    type: "domain",
    axis,
    value,
    feasible: null,
    fix: "Use a nonzero finite rotation and key spacing with finite cubic weights.",
  };
}
