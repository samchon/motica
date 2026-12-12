import type { IAutoMoviePhysicalCoupledTargetError, IAutoMoviePhysicalCoupledTargetFit } from "@automovie/interface";

/** Locate one failed coupled fit without discarding its named witnesses. */
export function reportPhysicalCoupledTargetError(
  fit: IAutoMoviePhysicalCoupledTargetFit.IFailure,
  filmTime: number,
): IAutoMoviePhysicalCoupledTargetError {
  const cause: string = fit.kind === "refused"
    ? fit.detail
    : `Residual ${fit.residual} m after ${fit.iterations} updates, with a ${fit.tolerance} m tolerance.`;
  return {
    domain: "physical-coupled-target",
    kind: fit.kind,
    severity: "error",
    path: `$input.bodies[*].targets[${fit.step}].coupledGroup`,
    value: fit,
    expected: "a declared group whose members fit their coupled targets within the requested tolerance",
    reason: `Physical coupled target fit at step ${fit.step} for "${fit.group}" ${fit.kind} (${fit.reason}). ${cause}`,
    fix: "Adjust the named group's members or their authored target relationships.",
    location: { filmTime, ...(fit.members.length === 1 ? { subject: fit.members[0]! } : {}) },
  };
}
