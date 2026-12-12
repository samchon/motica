import { createHumanMotionAbort } from "./humanMotionAbort";

/** Preserve the declared alternative and the repair for an empty choice. */
export function admitHumanRefusalAlternative<Value extends string>(
  axis: string,
  value: string,
  values: readonly Value[],
  Refusal: typeof createHumanMotionAbort,
): Value {
  const found: Value | undefined = values.find(
    (candidate: Value): boolean => candidate === value,
  );
  if (found !== undefined) return found;
  throw Refusal({
    kind: "parameter",
    axis,
    value,
    feasible: { kind: "alternatives", values },
    reason: `${axis} has no "${value}"`,
    fix:
      values.length === 0
        ? `leave ${axis} out`
        : `set ${axis} to one of ${values.join(", ")}`,
  });
}
