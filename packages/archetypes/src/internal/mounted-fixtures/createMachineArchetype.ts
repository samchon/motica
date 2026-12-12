import type { AutoMovieArchetypeMachine } from "../../architecture/AutoMovieArchetypeMachine";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { MACHINE_PRODUCERS } from "./MACHINE_PRODUCERS";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/** Read a saved machine recipe and call the corresponding fixed producer. */
export function createMachineArchetype(
  params: AutoMovieArchetypeMachine.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeMachine.Affordance,
  AutoMovieArchetypeMachine.Dimension
> {
  const kind: AutoMovieArchetypeMachine.Kind = params.kind;

  // Saved recipes may state any model. The canonical draw checks it against this kind's table.
  if (!Object.hasOwn(MACHINE_PRODUCERS, kind))
    return refuseArchetypeVariant("machine", "kind", kind, MACHINE_PRODUCERS);
  return MACHINE_PRODUCERS[kind](params, seed);
}
