import { createHumanMotionAbort, type HumanMotionAbort } from "../human-refusal-diagnostics/humanMotionAbort";

const MISSING_SUBJECT = Symbol("missing performance subject");

/**
 * The missing-performer or missing-prop refusal, listing the performance's own
 * performers or props as its alternatives. The caller throws it.
 * Parameter what: Whether a performer or a prop is missing.
 * Parameter subject: The missing subject.
 * Parameter known: The subjects of that kind the performance has.
 * Parameter axis: The refusal's axis; `what` when absent.
 * Returns: The refusal.
 */
export function refuseHumanMissing(
  what: "performer" | "prop",
  subject: string,
  known: readonly string[],
  axis: string = what,
): HumanMotionAbort {
  return Object.assign(createHumanMotionAbort({
    structural: true,
    kind: what === "prop" ? "affordance" : "participant",
    axis,
    value: subject,
    feasible: { kind: "alternatives", values: known },
    reason: `the performance has no ${what} named ${subject}`,
    fix: `name one of the performance's ${what}s, or add ${subject} to them`,
  }), { [MISSING_SUBJECT]: what });
}

/** Recognize a missing authored reference from the performance lookup. */
export function isHumanMissing(
  error: unknown,
  what: "performer" | "prop",
  subject: string,
): error is HumanMotionAbort {
  return typeof error === "object" && error !== null && MISSING_SUBJECT in error &&
    error[MISSING_SUBJECT] === what && "value" in error && error.value === subject;
}
