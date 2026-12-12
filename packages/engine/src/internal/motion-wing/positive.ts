import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import { refuseKernel } from "../motion-validation/refuseKernel";

/** Reports a quantity whose lower endpoint is open. */
export function positive(
  type: "size" | "frequency",
  axis: string,
  value: number,
): IKernelRefusal<"size" | "frequency"> {
  return refuseKernel(type, axis, value, "Give a positive value.");
}
