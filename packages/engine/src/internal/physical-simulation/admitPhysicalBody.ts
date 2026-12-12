import type {
  IAutoMoviePhysicalSimulationError,
  IAutoMoviePhysicalSimulationInput,
  IAutoMovieResult,
} from "@automovie/interface";

import { admitPhysicalSupportPattern } from "../physical-support-planning/admitPhysicalSupportPattern";
import { PHYSICAL_SIMULATION_ADMITTED } from "./PHYSICAL_SIMULATION_ADMITTED";
import { refusePhysicalSimulation } from "./refusePhysicalSimulation";
import { resolvePhysicalPerformanceMode } from "./resolvePhysicalPerformanceMode";

/**
 * Admit one body's declared controller policy independently of its sampled
 * target population.
 */
export function admitPhysicalBody(
  input: IAutoMoviePhysicalSimulationInput.IInput,
  body: IAutoMoviePhysicalSimulationInput.IBody,
): IAutoMovieResult<null, IAutoMoviePhysicalSimulationError> {
  function positive(value: number): boolean {
    return value > 0;
  }
  function nonnegative(value: number): boolean {
    return value >= 0;
  }
  const mode = resolvePhysicalPerformanceMode(body.mode);
  if (!mode.success)
    return {
      ...mode,
      errors: mode.errors.map((error): IAutoMoviePhysicalSimulationError => ({
        ...error,
        path: `$input.bodies[${JSON.stringify(body.id)}].mode`,
        location: { subject: body.id },
      })),
    };
  const gravity: number =
    body.mode.kind === "exaggerated" ? body.mode.gravity : 1;
  for (const material of body.profile.materials) {
    const compliance: number =
      material.compliance *
      (body.mode.kind === "exaggerated" ? body.mode.compliance : 1);
    if (material.compliance > 0 && compliance <= 0)
      return invalid("mode", compliance, "positive scaled physical compliance");
  }
  if (body.maximumBindings! < 1 || body.maximumBindings! > 256)
    return invalid("maximumBindings", body.maximumBindings, "a contact binding budget of 1–256 rows", "budget");
  if (body.handoffDuration! <= 0)
    return invalid("handoffDuration", body.handoffDuration, "positive ownership handoff seconds");
  if (
    !body.handoffLimits ||
    ![
      body.handoffLimits.maximumLinearError,
      body.handoffLimits.maximumJointViolation,
    ].every(nonnegative)
  )
    return invalid("handoffLimits", body.handoffLimits, "nonnegative ownership handoff residual limits");
  if (
    body.selfAvoidance &&
    (body.selfAvoidance.iterations < 1 ||
      body.selfAvoidance.iterations > 64 ||
      !positive(body.selfAvoidance.tolerance) ||
      body.profile.joints.reduce(
        (
          sum: number,
          joint: IAutoMoviePhysicalSimulationInput.IBody["profile"]["joints"][number],
        ): number =>
          sum +
          joint.axes.filter(
            (
              axis: IAutoMoviePhysicalSimulationInput.IBody["profile"]["joints"][number]["axes"][number],
            ): boolean => axis.maximum > axis.minimum,
          ).length,
        0,
      ) > 64 ||
      body.profile.segments.reduce(
        (
          sum: number,
          segment: IAutoMoviePhysicalSimulationInput.IBody["profile"]["segments"][number],
        ): number => sum + segment.shapes.length,
        0,
      ) > 40)
  )
    return invalid("selfAvoidance", body.selfAvoidance,
      "positive tolerance, 1–64 iterations, at most 64 free coordinates, and at most 40 shapes",
      "budget");
  if (body.actuation === "internal" && !body.supportTracking && !body.balance)
    return invalid("actuation", body.actuation, "support tracking or balance for internal actuation");
  const controller = {
    rootStiffness: body.rootStiffness,
    rootDamping: body.rootDamping,
    maximumRootForce: body.maximumRootForce,
    complianceDuration: body.complianceDuration,
  };
  for (const [field, value] of Object.entries(controller))
    if (!nonnegative(value)) return invalid(field, value, "a nonnegative controller setting");
  if (!nonnegative(body.complianceStrength) || body.complianceStrength > 1)
    return invalid("complianceStrength", body.complianceStrength, "compliance strength in [0,1]");
  const count = Math.round(input.duration * input.rate) + 1;
  if (body.targets.length !== count)
    return invalid("targets", body.targets.length, `exactly ${count} sampled targets including frame zero`, "target");
  if (
    body.rootTorque &&
    (![body.rootTorque.stiffness, body.rootTorque.damping].every(nonnegative) ||
      !positive(body.rootTorque.maximumTorque))
  )
    return invalid("rootTorque", body.rootTorque, "nonnegative stiffness and damping and positive maximum torque");

  if (body.supportTracking) {
    const policy: NonNullable<
      IAutoMoviePhysicalSimulationInput.IBody["supportTracking"]
    > = body.supportTracking;
    const pattern = admitPhysicalSupportPattern(body.profile, policy.pattern, false);
    if (!pattern.success) return supportPattern(pattern, "supportTracking");
    if (
      ![policy.stiffness, policy.damping, policy.maximumForce].every(
        positive,
      ) ||
      (policy.iterations !== undefined &&
        (policy.iterations < 0 || policy.iterations > 64)) ||
      (policy.tolerance !== undefined && !positive(policy.tolerance))
    )
      return invalid("supportTracking", policy,
        "positive stiffness, damping, force and tolerance, and at most 64 iterations");
  }
  if (body.balance) {
    const policy: NonNullable<
      IAutoMoviePhysicalSimulationInput.IBody["balance"]
    > = body.balance;
    const pattern = admitPhysicalSupportPattern(body.profile, policy.pattern, true);
    if (!pattern.success) return supportPattern(pattern, "balance");
    if (
      Math.abs(input.gravity.y * gravity) <= 0 ||
      ![
        policy.maximumStep,
        policy.duration,
        policy.stiffness,
        policy.damping,
        policy.maximumForce,
      ].every(positive) ||
      ![policy.margin, policy.height].every(nonnegative)
    )
      return invalid("balance", policy,
        "nonzero gravity, positive step, duration, stiffness, damping and maximum force, and nonnegative margin and height");
    if (
      policy.bracing &&
      ![
        policy.bracing.minimumCenterHeight,
        policy.bracing.maximumRootShift,
      ].every(positive)
    )
      return invalid("balance.bracing", policy.bracing, "positive minimum centre height and maximum root shift");
    if (
      (policy.reactionDelay !== undefined &&
        !nonnegative(policy.reactionDelay)) ||
      (policy.iterations !== undefined &&
        (policy.iterations < 1 || policy.iterations > 64)) ||
      (policy.targetTolerance !== undefined &&
        !positive(policy.targetTolerance)) ||
      (policy.maximumRootDrop !== undefined &&
        !nonnegative(policy.maximumRootDrop))
    )
      return invalid("balance", policy,
        "nonnegative reaction delay and root drop, positive tolerance, and 1–64 iterations");
    if (
      [policy.landingTimeout].some(
        (value: number | undefined): boolean =>
          value !== undefined && !positive(value),
      ) ||
      (policy.jointStrength !== undefined &&
        (policy.jointStrength < 0 || policy.jointStrength > 1))
    )
      return invalid("balance", policy, "positive landing timeout and joint strength between zero and one");
  }
  return PHYSICAL_SIMULATION_ADMITTED;

  function supportPattern(
    failure: IAutoMovieResult.IFailure<null, IAutoMoviePhysicalSimulationError>,
    field: "supportTracking" | "balance",
  ): IAutoMovieResult.IFailure<null, IAutoMoviePhysicalSimulationError> {
    return {
      ...failure,
      errors: failure.errors.map((error): IAutoMoviePhysicalSimulationError => ({
        ...error,
        path: `$input.bodies[${JSON.stringify(body.id)}].${field}${error.path.slice("$input".length)}`,
        location: { subject: body.id },
      })),
    };
  }

  function invalid(
    field: string,
    value: unknown,
    expected: string,
    kind: IAutoMoviePhysicalSimulationError["kind"] = "settings",
  ): IAutoMovieResult.IFailure<null, IAutoMoviePhysicalSimulationError> {
    return refusePhysicalSimulation({
      kind, path: `$input.bodies[${JSON.stringify(body.id)}].${field}`, value, expected,
      reason: `${body.id} has an invalid ${field} setting.`,
      fix: `Set ${field} to satisfy ${expected}.`,
      location: { subject: body.id },
    });
  }
}
