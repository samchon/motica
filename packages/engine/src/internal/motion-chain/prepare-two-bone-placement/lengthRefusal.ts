import type { IKernelRefusal } from "../../motion-validation/IKernelRefusal";

export function lengthRefusal(
  axis: "mid" | "end",
  value: number,
): IKernelRefusal<"length"> {
  return {
    success: false,
    type: "length",
    axis,
    value,
    feasible: null,
    fix: "Give the bone a positive length.",
  };
}
