import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";

/**
 * Name the failing count and the count already available when grid placement
 * stops, which furnishes because the same slots take its groups.
 *
 * @param id The occurrence id the refusal names as its archetype.
 * @param key The grid's capacity key, the refused parameter.
 * @param count The requested group count.
 * @param fits The groups placed before the first that found no slot.
 * @returns The parameter refusal.
 */
export function furnishRoomCapacityError(
  id: string,
  key: string,
  count: number,
  fits: number,
): IAutoMovieArchetypeError {
  return createArchetypeError({
    kind: "parameter",
    archetype: id,
    axis: key,
    value: count,
    feasible:
      fits < 1
        ? { kind: "alternatives", values: [] }
        : { kind: "range", minimum: 1, maximum: fits, unit: "" },
    reason: `cannot fit ${count} groups (${fits} available)`,
    fix:
      fits < 1
        ? "widen the room or review the reserved areas"
        : `widen the room, reduce the count to ${fits} or review the reserved areas`,
  });
}
