import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";

/** Refuse speed bounds or a window that do not form a covered interval. */
export function motionCoverageRefusal(
  axis: string,
  value: number,
): IKernelRefusal<"coverage"> {
  return {
    success: false,
    type: "coverage",
    axis,
    value,
    feasible: null,
    fix: "Supply finite nonnegative speed bounds on adjacent spans covering the window.",
  };
}
