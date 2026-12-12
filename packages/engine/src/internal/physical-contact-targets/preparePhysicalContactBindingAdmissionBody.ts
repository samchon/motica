import type {
  IAutoMoviePhysicalContactBinding,
  IAutoMoviePhysicalPointBound,
  IAutoMoviePhysicalShape,
  IAutoMoviePhysicalSimulationError,
  IAutoMovieResult,
} from "@automovie/interface";

import { admitPhysicalPointBounds } from "../physical-point-bounds/admitPhysicalPointBounds";
import { PHYSICAL_TARGET_LIMITS } from "../physical-simulation/PHYSICAL_TARGET_LIMITS";
import { PHYSICAL_SIMULATION_ADMITTED } from "../physical-simulation/PHYSICAL_SIMULATION_ADMITTED";
import { refusePhysicalSimulation } from "../physical-simulation/refusePhysicalSimulation";
import type { PhysicalContactBindingAdmissionAdmit } from "./PhysicalContactBindingAdmissionAdmit";
import type { PhysicalContactBindingAdmissionBody } from "./PhysicalContactBindingAdmissionBody";
import type { PhysicalContactBindingAdmissionCoordinates } from "./PhysicalContactBindingAdmissionCoordinates";
import type { PhysicalContactBindingAdmissionProfiles } from "./PhysicalContactBindingAdmissionProfiles";
import { allowancePhysicalContactBindingAdmission } from "./allowancePhysicalContactBindingAdmission";
import { colliderPhysicalContactBindingAdmission } from "./colliderPhysicalContactBindingAdmission";
import { deferPhysicalContactPreparation } from "./deferPhysicalContactPreparation";
import { isPhysicalActuatorChain } from "./isPhysicalActuatorChain";
import { preparePhysicalContactBindingAdmissionCoordinates } from "./preparePhysicalContactBindingAdmissionCoordinates";
import { witnessPhysicalContactBindingAdmissionRows } from "./witnessPhysicalContactBindingAdmissionRows";

/**
 * Fix the witness and coordinate budgets before sampling individual targets.
 * Preserve validation order when a budget's preparation itself cannot finish.
 */
export function preparePhysicalContactBindingAdmissionBody(
  body: PhysicalContactBindingAdmissionBody,
  relationships: boolean,
  receivers: ReadonlyMap<string, PhysicalContactBindingAdmissionBody>,
  profiles: PhysicalContactBindingAdmissionProfiles,
): PhysicalContactBindingAdmissionAdmit {
  const hasSelf: boolean = !!body.selfAvoidance;
  const budgeted: boolean = hasSelf || relationships;
  let fixedRows: (() => number) | undefined = budgeted
    ? deferPhysicalContactPreparation(() =>
        witnessPhysicalContactBindingAdmissionRows(body, hasSelf),
      )
    : undefined;
  let coordinates: PhysicalContactBindingAdmissionCoordinates | undefined = budgeted
    ? preparePhysicalContactBindingAdmissionCoordinates(body, hasSelf)
    : undefined;
  const maximum: number = body.maximumBindings ?? 16;
  return (authoredBindings, authoredBounds): IAutoMovieResult<null, IAutoMoviePhysicalSimulationError> => {
    const bindings: IAutoMoviePhysicalContactBinding[] = authoredBindings ?? [];
    const pointBounds: IAutoMoviePhysicalPointBound[] = authoredBounds ?? [];
    if (bindings.length + pointBounds.length > maximum)
      return budget(bindings.length + pointBounds.length, maximum, "relationships");

    const ids: string[] = [];
    for (const [index, binding] of bindings.entries()) {
      const receiver: PhysicalContactBindingAdmissionBody | undefined = receivers.get(
        binding.target.body,
      );
      const source: IAutoMoviePhysicalShape | undefined = colliderPhysicalContactBindingAdmission(
        body.profile,
        binding.source.bone,
        binding.source.shape,
      );
      const target: IAutoMoviePhysicalShape | undefined =
        receiver === undefined
          ? undefined
          : colliderPhysicalContactBindingAdmission(
              receiver.profile,
              binding.target.bone,
              binding.target.shape,
            );
      const compression: number =
        allowancePhysicalContactBindingAdmission(body.profile, source) +
        (receiver ? allowancePhysicalContactBindingAdmission(receiver.profile, target) : 0);
      if (
        !binding.id.trim() ||
        ids.includes(binding.id) ||
        !receiver ||
        !source ||
        !target ||
        binding.weight < 0 ||
        binding.weight > 1 ||
        binding.compression < 0 ||
        binding.compression > compression ||
        (binding.kind === "separate" && binding.compression !== 0) ||
        binding.iterations < 1 ||
        binding.iterations > 32 ||
        binding.tolerance <= 0 ||
        !isPhysicalActuatorChain(
          body.profile,
          binding.chain,
          binding.source.bone,
        ) ||
        (receiver === body && binding.source.bone === binding.target.bone)
      )
        return invalid(index, binding,
          "a unique id, declared source and target geometry, and a bounded actuator fit");
      ids.push(binding.id);
      if (
        binding.target.normal !== undefined &&
        (Math.hypot(
          binding.target.normal.x,
          binding.target.normal.y,
          binding.target.normal.z,
        ) === 0 ||
          binding.kind !== "contact")
      )
        return invalid(index, binding, "a nonzero surface normal for a contact binding");
    }
    const bounds = admitPhysicalPointBounds(profiles, body.id, pointBounds, ids);
    if (!bounds.success) return bounds;
    if (!hasSelf && bindings.length + pointBounds.length === 0)
      return PHYSICAL_SIMULATION_ADMITTED;
    // A live coupled member may supply rows not present in its stored targets.
    fixedRows ??= deferPhysicalContactPreparation(() => witnessPhysicalContactBindingAdmissionRows(body, hasSelf));
    coordinates ??= preparePhysicalContactBindingAdmissionCoordinates(body, hasSelf);

    const rows: number =
      fixedRows() +
      bindings.reduce(
        (sum: number, binding: IAutoMoviePhysicalContactBinding): number =>
          sum + (binding.kind === "contact" ? 3 : 1),
        0,
      ) +
      pointBounds.reduce(
        (sum: number, bound: IAutoMoviePhysicalPointBound): number =>
          sum +
          Number(bound.minimum !== undefined) +
          Number(bound.maximum !== undefined),
        0,
      );
    if (rows > PHYSICAL_TARGET_LIMITS.rows)
      return budget(rows, PHYSICAL_TARGET_LIMITS.rows, "scalar residual rows");
    const count = coordinates(bindings, pointBounds);
    if (count > PHYSICAL_TARGET_LIMITS.coordinates)
      return budget(count, PHYSICAL_TARGET_LIMITS.coordinates, "free coordinates");
    return PHYSICAL_SIMULATION_ADMITTED;
  };

  function budget(value: number, limit: number, unit: string): IAutoMovieResult.IFailure<null, IAutoMoviePhysicalSimulationError> {
    return refusePhysicalSimulation({
      kind: "budget", path: "$input.bindings", value, expected: `at most ${limit} ${unit}`,
      reason: `The target uses ${value} ${unit}, exceeding the available ${limit}.`,
      fix: "Simplify the relationship geometry or reduce the number of concurrent constraints.",
      location: { subject: body.id },
    });
  }

  function invalid(
    index: number,
    value: IAutoMoviePhysicalContactBinding,
    expected: string,
  ): IAutoMovieResult.IFailure<null, IAutoMoviePhysicalSimulationError> {
    return refusePhysicalSimulation({
      kind: "relationship", path: `$input.bindings[${index}]`, value, expected,
      reason: `Contact binding ${value.id} cannot be prepared.`,
      fix: "Correct the named colliders, normal, actuator chain or fit settings.",
      location: { subject: body.id },
    });
  }
}
