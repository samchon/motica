import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { refuseQuadrupedLocomotion } from "./refuseQuadrupedLocomotion";

/**
 * Admit a table's collected-gait map: each key an explicit-only gait, each
 * value an automatically ordered gait it is collected out of.
 * @param collected The table's map, if any.
 * @param order The admitted automatic gaits.
 * @param explicit The admitted explicit-only gaits.
 * @returns The copied field to spread into the table or its invalid mapping.
 */
export function collectedQuadrupedGaitAdmission(
  collected: AutoMovieArchetypeQuadrupedGait.ITable["collected"],
  order: readonly AutoMovieArchetypeQuadrupedGait.Gait[],
  explicit: readonly AutoMovieArchetypeQuadrupedGait.Gait[],
): AutoMovieArchetype.IAdmission<Pick<AutoMovieArchetypeQuadrupedGait.ITable, "collected">> {
  if (collected === undefined) return { success: true, value: {} };
  const copy: Partial<
    Record<
      AutoMovieArchetypeQuadrupedGait.Gait,
      AutoMovieArchetypeQuadrupedGait.Gait
    >
  > = {};
  for (const [kind, parent] of Object.entries(collected)) {
    const gait: AutoMovieArchetypeQuadrupedGait.Gait | undefined =
      explicit.find(
        (known: AutoMovieArchetypeQuadrupedGait.Gait): boolean =>
          known === kind,
      );
    if (gait === undefined || parent === undefined || !order.includes(parent))
      return refuseQuadrupedLocomotion(
        `table.collected.${kind}`,
        parent,
        "collect an explicit gait out of an ordered gait",
      );
    copy[gait] = parent;
  }
  return { success: true, value: { collected: copy } };
}
