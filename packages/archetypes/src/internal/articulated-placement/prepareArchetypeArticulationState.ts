import {
  AutoMovieEngineAffordanceArticulation,
  AutoMovieEngineAffordanceValidation,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieAffordanceArticulation,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * Resolves authored articulation inputs to independent leaders, reversing only
 * couplings that explicitly permit it.
 *
 * @param archetype The producer's name for refusals.
 * @param byId The model's affordances by id.
 * @param articulations The model's articulation ids.
 * @returns A reader from authored travels to one travel per independently
 *   driven leader, without changing the authored state.
 * Returns findings for an unknown articulation, an
 *   out-of-range travel, a non-reversible follower, a non-invertible or
 *   unresolved coupling, a follows cycle, or two inputs driving the same
 *   leader. Redundant inputs are refused too, so input order never decides
 *   the state.
 */
export function prepareArchetypeArticulationState(
  archetype: string,
  byId: ReadonlyMap<string, IAutoMovieAffordance>,
  articulations: readonly string[],
): (state: ReadonlyMap<string, number>) => AutoMovieArchetype.IAdmission<ReadonlyMap<string, number>> {
  const read = AutoMovieEngineAffordanceArticulation.prepareInputs(byId);
  return (state) => {
    const inputs: Map<string, number> = new Map();
    const errors: IAutoMovieArchetypeError[] = [];
    for (const [id, input] of state) {
      const resolved: IAutoMovieAffordanceArticulation.IInput =
        read(id, input);
      if (!resolved.success) {
        for (const error of resolved.errors)
          errors.push(describe(id, error));
        continue;
      }
      const { id: leader, travel } = resolved.value;
      if (inputs.has(leader)) {
        errors.push(createArchetypeError({
          kind: "articulation",
          archetype,
          axis: id,
          value: input,
          feasible: { kind: "alternatives", values: [leader] },
          reason: `more than one input drives "${leader}"`,
          fix: "name exactly one articulation of each coupled degree of freedom",
        }));
      } else inputs.set(leader, travel);
    }
    return errors.length === 0
      ? { success: true, value: inputs }
      : refusedArchetypeConstruction(errors);
  };

  function describe(
    id: string,
    error: IAutoMovieAffordanceArticulation.IError,
  ): IAutoMovieArchetypeError {
    const at: IAutoMovieAffordance | undefined = byId.get(error.id);
    if (error.type === "range" && at !== undefined) {
      const { minimum, maximum } = AutoMovieEngineAffordanceValidation.affordanceTravelRange(at);
      return createArchetypeError({
        kind: "articulation",
        archetype,
        axis: at.id,
        value: error.travel,
        feasible: {
          kind: "range",
          minimum,
          maximum,
          unit: ["hinge", "knob", "crank", "wheel"].includes(at.kind) ? "degrees" : "m",
        },
        reason: `the ${at.kind} "${at.id}" cannot travel ${error.travel}`,
        fix: "set the travel inside the articulation's range",
      });
    }
    return createArchetypeError({
      kind: "articulation",
      archetype,
      axis: error.type === "reference" ? "articulation" : error.id,
      value: error.type === "reference" ? id : error.travel,
      feasible: {
        kind: "alternatives",
        values: error.leader === undefined ? [...articulations] : [error.leader],
      },
      reason:
        error.type === "reference"
          ? `"${id}" has no acyclic articulation chain in this model`
          : error.type === "follower"
            ? `"${error.id}" follows "${error.leader}", which sets its travel`
            : `the coupling from "${error.id}" has no unique legal leader travel for ${error.travel}`,
      fix:
        error.type === "reference"
          ? "name an articulation with an acyclic, resolved follows chain"
          : "set its leader or use a travel in the reversible coupling's image",
    });
  }
}
