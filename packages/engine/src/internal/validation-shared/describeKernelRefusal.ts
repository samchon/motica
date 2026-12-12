import type { IAutoMovieEngineKernelError } from "../../motion/IAutoMovieEngineKernelError";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";

/** Translate a kernel refusal while retaining its observed input and repair. */
export function describeKernelRefusal<Cause extends string>(
  result: IKernelRefusal<Cause>,
): IAutoMovieEngineKernelError<Cause> {
  const { type: cause, axis, value, feasible, fix }: IKernelRefusal<Cause> = result;
  return {
    domain: "constraint",
    kind: feasible === null ? "physics" : "range",
    severity: "error",
    cause,
    axis,
    path: axis.startsWith("$") ? axis : `$input.${axis}`,
    value,
    feasible: feasible === null
      ? null
      : {
          kind: "range",
          minimum: feasible.minimum,
          maximum: feasible.maximum,
          unit: feasible.unit,
        },
    expected: fix,
    reason: `${axis} violates the kernel's ${cause} constraint.`,
    fix,
  };
}
