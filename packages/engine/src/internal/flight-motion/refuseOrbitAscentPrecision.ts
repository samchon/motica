import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import { refuseKernel } from "../motion-validation/refuseKernel";

/** Report an event or state that cannot be represented on the ascent clock. */
export function refuseOrbitAscentPrecision(axis: string, value: number): IKernelRefusal<"precision"> {
  return refuseKernel(
    "precision",
    axis,
    value,
    "choose a representable clock, mass or thrust scale",
  );
}
