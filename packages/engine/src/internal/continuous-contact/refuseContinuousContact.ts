import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";

/** Locate a fixed input that cannot be used to prepare a query. */
export function refuseContinuousContact<Kind extends "pair" | "times">(
  type: Kind,
  axis: string,
  value: number,
  fix: string,
): IKernelRefusal<Kind> {
  return { success: false, type, axis, value, feasible: null, fix };
}
