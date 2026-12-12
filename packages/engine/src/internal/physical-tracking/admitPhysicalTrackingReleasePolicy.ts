import type {
  IAutoMoviePhysicalSimulationError,
  IAutoMoviePhysicalSimulationInput,
  IAutoMovieResult,
} from "@automovie/interface";

import { PHYSICAL_SIMULATION_ADMITTED } from "../physical-simulation/PHYSICAL_SIMULATION_ADMITTED";
import { refusePhysicalSimulation } from "../physical-simulation/refusePhysicalSimulation";
import { physicalTrackingShapesSelected } from "./physicalTrackingShapesSelected";

/**
 * Admit a body's contact withdrawal: it names actual other-body geometry and
 * a local-time window.
 */
export function admitPhysicalTrackingReleasePolicy(
  input: IAutoMoviePhysicalSimulationInput.IInput,
  body: IAutoMoviePhysicalSimulationInput.IBody,
): IAutoMovieResult<null, IAutoMoviePhysicalSimulationError> {
  if (body.releaseOnContact === undefined) return PHYSICAL_SIMULATION_ADMITTED;
  const policy: NonNullable<
    IAutoMoviePhysicalSimulationInput.IBody["releaseOnContact"]
  > = body.releaseOnContact;
  const other: IAutoMoviePhysicalSimulationInput.IBody | undefined =
    input.bodies.find(
      (candidate: IAutoMoviePhysicalSimulationInput.IBody): boolean =>
        candidate.id === policy.otherBody,
    );
  if (
    body.mode.kind === "kinematic" ||
    policy.start < 0 ||
    policy.end < policy.start ||
    policy.end > input.duration ||
    !other ||
    other === body ||
    !physicalTrackingShapesSelected(body.profile, policy.shapes) ||
    !physicalTrackingShapesSelected(other.profile, policy.otherShapes)
  )
    return refusePhysicalSimulation({
      kind: "relationship",
      path: `$input.bodies[${JSON.stringify(body.id)}].releaseOnContact`,
      value: policy,
      expected: "two declared colliders on distinct bodies during an ordered release window in the film",
      reason: "The contact-triggered release has no admissible receiver, geometry or window.",
      fix: "Name valid colliders on both bodies and put the release window inside the film.",
      location: { subject: body.id },
    });
  return PHYSICAL_SIMULATION_ADMITTED;
}
