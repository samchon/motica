import type { IAutoMovieArchetypeError } from "@automovie/interface";

import type { IArchetypeErrorInput } from "./IArchetypeErrorInput";
import { describeArchetypeFeasibility } from "./describeArchetypeFeasibility";

/** Create a transferable finding from a refused archetype input. */
export function createArchetypeError(props: IArchetypeErrorInput): IAutoMovieArchetypeError {
  const feasible: IAutoMovieArchetypeError["feasible"] = props.feasible ?? null;
  return {
    ...props,
    domain: "archetype",
    severity: "error",
    path: props.path ?? props.axis,
    expected: feasible === null ? props.reason : describeArchetypeFeasibility(feasible),
    feasible,
  };
}
