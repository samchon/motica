import type {
  IAutoMoviePhysicalCoupledTargetError,
  IAutoMoviePhysicalSimulationError,
  IAutoMoviePhysicalSimulationInput,
  IAutoMovieResult,
} from "@automovie/interface";

import { preparePhysicalCoupledTargetSchedule } from "../physical-contact-tracking/preparePhysicalCoupledTargetSchedule";
import type { IPhysicalSimulationAdmitted } from "./IPhysicalSimulationAdmitted";
import { admitPhysicalSimulation } from "./admitPhysicalSimulation";

/**
 * Admit a simulation input: a deep copy with every default filled in, checked,
 * and its coupled-target schedule.
 */
export function admitPhysicalSimulationInput(
  input: IAutoMoviePhysicalSimulationInput.IInput,
): IAutoMovieResult<
  IPhysicalSimulationAdmitted,
  IAutoMoviePhysicalCoupledTargetError | IAutoMoviePhysicalSimulationError,
  null
> {
  const given: IAutoMoviePhysicalSimulationInput.IInput =
    structuredClone(input);
  const contactTolerance: number = given.contactTolerance ?? 0.0001;
  const owned: IAutoMoviePhysicalSimulationInput.IInput = {
    ...given,
    substeps: given.substeps ?? 16,
    contactTolerance,
    contactFrequency: given.contactFrequency ?? 240,
    settleDuration: given.settleDuration ?? 0.5,
    bodies: given.bodies.map(
      (
        body: IAutoMoviePhysicalSimulationInput.IBody,
      ): IAutoMoviePhysicalSimulationInput.IBody => ({
        ...body,
        maximumBindings: body.maximumBindings ?? 16,
        handoffDuration: body.handoffDuration ?? 0.2,
        handoffLimits: body.handoffLimits ?? {
          maximumLinearError: contactTolerance,
          maximumJointViolation: 64 * Number.EPSILON,
        },
      }),
    ),
  };
  const admitted = admitPhysicalSimulation(owned);
  if (!admitted.success) return admitted;
  const schedule = preparePhysicalCoupledTargetSchedule(owned);
  if (!schedule.success) return schedule;
  return { success: true, value: { owned, schedule: schedule.value } };
}
