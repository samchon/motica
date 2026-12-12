import type { IKernelRefusalRange } from "./IKernelRefusalRange";

/** Numeric evidence from a kernel before public result translation. */
export interface IKernelRefusal<Cause extends string = string> {
  /** The kernel could not prepare the requested value. */
  success: false;

  /** The numerical condition that failed. */
  type: Cause;

  /** The input or measured axis involved. */
  axis: string;

  /** The measured value in the repair range's unit. */
  value: number;

  /** Available numeric repairs, or null when a range cannot describe them. */
  feasible: IKernelRefusalRange | null;

  /** How the caller can change the input. */
  fix: string;
}
