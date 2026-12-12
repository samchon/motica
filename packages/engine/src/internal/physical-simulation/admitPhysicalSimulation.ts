import type {
  IAutoMoviePhysicalSimulationError,
  IAutoMoviePhysicalSimulationInput,
  IAutoMovieResult,
} from "@automovie/interface";

import { preparePhysicalContactBindingAdmission } from "../physical-contact-targets/preparePhysicalContactBindingAdmission";
import { validatePhysicalProfile } from "../physical-profile/validatePhysicalProfile";
import { admitPhysicalTrackingReleasePolicy } from "../physical-tracking/admitPhysicalTrackingReleasePolicy";
import { PHYSICAL_SIMULATION_ADMITTED } from "./PHYSICAL_SIMULATION_ADMITTED";
import { admitPhysicalBody } from "./admitPhysicalBody";
import { admitPhysicalTargets } from "./admitPhysicalTargets";
import { refusePhysicalSimulation } from "./refusePhysicalSimulation";

/**
 * Admit complete populations, floor dimensions and work budgets before identity
 * or world allocation.
 */
export function admitPhysicalSimulation(
  input: IAutoMoviePhysicalSimulationInput.IInput,
): IAutoMovieResult<null, IAutoMoviePhysicalSimulationError> {
  const floor: IAutoMoviePhysicalSimulationInput.IInput["floorBounds"] =
    input.floorBounds;
  if (
    floor.min.x >= floor.max.x ||
    floor.min.z >= floor.max.z ||
    floor.thickness <= 0
  )
    return settings("floorBounds", floor, "ordered horizontal bounds and positive thickness");
  if (input.substeps! < 1 || input.substeps! > 128)
    return settings("substeps", input.substeps, "1–128 native substeps per output interval");

  if (input.contactTolerance! <= 0)
    return settings("contactTolerance", input.contactTolerance, "positive contact tolerance in metres");
  if (input.contactFrequency! <= 0)
    return settings("contactFrequency", input.contactFrequency, "positive contact frequency in hertz");
  const count: number = Math.round(input.duration * input.rate);
  if (input.duration <= 0) return settings("duration", input.duration, "positive duration in seconds");
  if (input.rate <= 0) return settings("rate", input.rate, "positive output rate in hertz");
  if (input.maximumSteps <= 0)
    return settings("maximumSteps", input.maximumSteps, "a positive fixed-step budget");
  if (count > input.maximumSteps)
    return budget("maximumSteps", count, input.maximumSteps, "output steps");
  if (input.maximumSegments <= 0)
    return settings("maximumSegments", input.maximumSegments, "a positive segment budget");
  if (input.checkpointEvery <= 0)
    return settings("checkpointEvery", input.checkpointEvery, "a positive checkpoint interval in steps");
  if (input.yieldEvery <= 0)
    return settings("yieldEvery", input.yieldEvery, "a positive yield interval in steps");

  let segments: number = 0;
  for (const [index, body] of input.bodies.entries()) {
    if (
      !body.id.trim() ||
      body.id.includes("/") ||
      body.id === "floor" ||
      input.bodies
        .slice(0, index)
        .some((earlier): boolean => earlier.id === body.id)
    )
      return refusePhysicalSimulation({
        kind: "body",
        path: `$input.bodies[${index}].id`,
        value: body.id,
        expected: "a unique nonempty body id without a slash or the reserved floor name",
        reason: "The body id cannot uniquely address one physical body.",
        fix: "Give the body a unique id and use that id in its relationships.",
      });

    const errors: string[] = validatePhysicalProfile(body.profile);
    if (errors.length)
      return refusePhysicalSimulation({
        kind: "body",
        path: `$input.bodies[${index}].profile`,
        value: errors,
        expected: "a valid physical profile",
        reason: errors.join("; "),
        fix: "Correct the listed segment, shape, material or articulation properties.",
        location: { subject: body.id },
      });
    segments += body.profile.segments.length;
  }
  if (segments > input.maximumSegments)
    return budget("maximumSegments", segments, input.maximumSegments, "segments");
  const admission: ReturnType<typeof preparePhysicalContactBindingAdmission> =
    preparePhysicalContactBindingAdmission(input.bodies);
  for (const body of input.bodies) {
    const admittedBody = admitPhysicalBody(input, body);
    if (!admittedBody.success) return admittedBody;
    const release = admitPhysicalTrackingReleasePolicy(input, body);
    if (!release.success) return release;
    const targets = admitPhysicalTargets(input, body, admission);
    if (!targets.success) return targets;
  }
  for (const [index, impulse] of input.impulses.entries()) {
    const body: IAutoMoviePhysicalSimulationInput.IBody | undefined =
      input.bodies.find(
        (candidate: IAutoMoviePhysicalSimulationInput.IBody): boolean =>
          candidate.id === impulse.body,
      );
    if (
      !body ||
      impulse.step < 1 ||
      impulse.step > count ||
      !body.profile.segments.some(
        (
          segment: IAutoMoviePhysicalSimulationInput.IBody["profile"]["segments"][number],
        ): boolean => segment.bone === impulse.bone,
      )
    )
      return refusePhysicalSimulation({
        kind: "target",
        path: `$input.impulses[${index}]`,
        value: impulse,
        expected: `a declared body and segment at an output step from 1 through ${count}`,
        reason: "The impulse does not have a recipient at a simulated step.",
        fix: "Choose a declared segment and an impulse step within the simulation.",
        location: {
          subject: impulse.body,
          ...(impulse.step < 1 || impulse.step > count
            ? {}
            : { filmTime: (impulse.step - 1) / input.rate }),
        },
      });
  }
  return PHYSICAL_SIMULATION_ADMITTED;

  function settings(
    field: keyof IAutoMoviePhysicalSimulationInput.IInput,
    value: unknown,
    expected: string,
  ): IAutoMovieResult.IFailure<null, IAutoMoviePhysicalSimulationError> {
    return refusePhysicalSimulation({
      kind: "settings", path: `$input.${field}`, value, expected,
      reason: "The simulation setting is outside the supported range.",
      fix: `Set ${field} to ${expected}.`,
    });
  }

  function budget(
    field: "maximumSteps" | "maximumSegments",
    requested: number,
    limit: number,
    unit: string,
  ): IAutoMovieResult.IFailure<null, IAutoMoviePhysicalSimulationError> {
    return refusePhysicalSimulation({
      kind: "budget",
      path: `$input.${field}`,
      value: requested,
      expected: `at most ${limit} ${unit}`,
      reason: `The simulation requests ${requested} ${unit} with a budget of ${limit}.`,
      fix: `Reduce the requested ${unit} or provision sufficient ${field} for the simulation.`,
    });
  }
}
