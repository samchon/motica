import type { AutoMovieArchetypeVendingMachine } from "../../architecture/AutoMovieArchetypeVendingMachine";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";

import { beginServiceCabinet } from "./beginServiceCabinet";
import { facesServiceCabinet } from "./facesServiceCabinet";

/**
 * A snack vending machine with the front and right side of its standing cabinet
 * available for actor contacts.
 */
export function createVendingMachineArchetype(
  params: AutoMovieArchetypeVendingMachine.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeVendingMachine.Affordance,
  AutoMovieArchetypeVendingMachine.Dimension
> {
  const admitted = beginServiceCabinet<AutoMovieArchetypeVendingMachine.Affordance>(
    "vendingMachine",
    "vending machine",
    "#b3202a",
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const cabinet = admitted.value;
  facesServiceCabinet(cabinet);
  return { success: true, value: cabinet.builder.build(cabinet.mass) };
}
