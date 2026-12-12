import type { IKernelRefusal } from "./IKernelRefusal";
import type { IFeasible as IRefuseKernelFeasible } from "./refuse-kernel/IFeasible";

/**
 * A kernel's typed refusal: the failed condition, the input at fault, the
 * value measured there and the fix. `feasible` states the admitted range in
 * the value's unit; an absent bound is open.
 */
export function refuseKernel<Kind extends string>(
  type: Kind,
  axis: string,
  value: number,
  fix: string,
  feasible: IRefuseKernelFeasible | null = null,
): IKernelRefusal<Kind> {
  return {
    success: false,
    type,
    axis,
    value,
    feasible:
      feasible === null
        ? null
        : {
            type: "range",
            minimum: feasible.minimum ?? null,
            maximum: feasible.maximum ?? null,
            unit: feasible.unit,
          },
    fix,
  };
}
