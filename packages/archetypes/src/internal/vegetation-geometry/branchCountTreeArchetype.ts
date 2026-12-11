import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import { TREE_MAX_BRANCHES } from "./TREE_MAX_BRANCHES";

/**
 * The admitted branch count.
 *
 * @param value The count asked for.
 * @returns Zero when absent, the admitted count, or a range finding.
 */
export function branchCountTreeArchetype(
  value: number | undefined,
): AutoMovieArchetype.IAdmission<number> {
  const count: number = value ?? 0;
  if (Number.isInteger(count) && count >= 0 && count <= TREE_MAX_BRANCHES)
    return { success: true, value: count };
  const reason: string =
    `tree branches must be a whole number from 0 to ${TREE_MAX_BRANCHES}, but was ${value}`;
  return refuseArchetypeOperation({
    kind: "parameter",
    archetype: "tree",
    axis: "branches",
    value: count,
    feasible: { kind: "range", minimum: 0, maximum: TREE_MAX_BRANCHES, unit: "" },
    reason,
    fix: "choose a whole number of lower branches in the listed range",
  });
}
