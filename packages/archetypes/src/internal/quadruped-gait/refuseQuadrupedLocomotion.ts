import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";

/** Report the input that prevents admission of a locomotion table. */
export function refuseQuadrupedLocomotion(
  axis: string,
  value: unknown,
  reason: string,
): ReturnType<typeof refuseArchetypeOperation> {
  return refuseArchetypeOperation({
    kind: "parameter",
    archetype: "quadrupedLocomotion",
    axis,
    value,
    reason,
    fix: "Supply an explicit valid locomotion table or authored clock.",
  });
}
