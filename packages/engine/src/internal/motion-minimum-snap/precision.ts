import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";

/** Report the input span or fit that binary64 could not prepare. */
export function precision(
  axis: string,
  value: number,
  fix: string,
): IKernelRefusal<"precision"> {
  return {
    success: false,
    type: "precision",
    axis,
    value,
    feasible: null,
    fix,
  };
}
