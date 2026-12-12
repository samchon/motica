import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";

export function refuseWindField(
  axis: string,
  value: number,
  fix: string,
): IKernelRefusal<"gusts"> {
  return { success: false, type: "gusts", axis, value, feasible: null, fix };
}
