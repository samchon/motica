import type {
  IAutoMovieAffordance,
  IAutoMovieAffordanceArticulation,
} from "@automovie/interface";

import { affordanceFollowedTravel } from "./affordanceFollowedTravel";
import { articulationChain } from "./articulationChain";
import { indexAffordances } from "./indexAffordances";
import { prepareArticulationInputLink } from "./prepareArticulationInputLink";
import { prepareArticulationInputPath } from "./prepareArticulationInputPath";

/**
 * A joint's actual travel from a state with at most one authored input per
 * independent degree of freedom, or null for an invalid or duplicated one.
 */
export function articulationTravel(
  affordances: readonly IAutoMovieAffordance[],
  state: Readonly<Record<string, number>>,
  id: string,
): number | null {
  const byId: ReadonlyMap<string, IAutoMovieAffordance> =
    indexAffordances(affordances);
  const path: IAutoMovieAffordance[] | null = articulationChain(byId, id);
  if (path === null) return null;
  const degree: string = path[path.length - 1]!.id;
  let value: number = 0;
  let found: boolean = false;
  for (const [authored, requested] of Object.entries(state)) {
    const source: IAutoMovieAffordance[] | null = articulationChain(
      byId,
      authored,
    );
    if (source === null || source[source.length - 1]!.id !== degree) continue;
    if (found) return null;
    const resolved: IAutoMovieAffordanceArticulation.IInput =
      prepareArticulationInputPath(
        source.map((at: IAutoMovieAffordance) =>
          prepareArticulationInputLink(at, byId),
        ),
        authored,
      )(requested);
    if (!resolved.success || resolved.value === null) return null;
    found = true;
    value = resolved.value.travel;
  }
  for (let k: number = path.length - 2; k >= 0; k--)
    value = affordanceFollowedTravel(path[k]!.follows!, value);
  return value;
}
