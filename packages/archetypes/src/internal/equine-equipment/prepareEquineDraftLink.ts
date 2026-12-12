import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";

/**
 * Prepare a sprung trace eye that travels along the vehicle's draw axis.
 *
 * The fixed cable bounds the eye inside a sphere around the breast collar.
 * On the pull the eye takes up to the near-side sphere intersection. On the
 * brake it follows the spring's return toward its rest point, constrained by
 * the same cable. Both modes preserve the physical limits of the eye guide.
 */
export function prepareEquineDraftLink(
  length: number,
  travel: number,
): (
  draft: IAutoMovieVector3,
  rest: IAutoMovieVector3,
  axis: IAutoMovieVector3,
  returnShare: number,
) => AutoMovieArchetype.IAdmission<IAutoMovieVector3> {
  return (draft, rest, axis, returnShare) => {
    const difference: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(draft, rest);
    const forward: number = AutoMovieEngineVector3.dot(difference, axis);
    const across: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      difference,
      AutoMovieEngineVector3.scale(axis, forward),
    );
    const lateral: number = AutoMovieEngineVector3.length(across);
    if (lateral > length) return refuse(draft, rest, "the trace cannot span across the guide");
    const half: number = Math.sqrt((length - lateral) * (length + lateral));
    const near: number = forward - half;
    const far: number = forward + half;
    const desired: number = (1 - returnShare) * near;
    // Return only as far as the fixed trace can allow. A negative near-side
    // intersection permits the eye to return into the cable's slack range.
    const position: number = Math.max(near, Math.min(far, desired));
    if (Math.abs(position) > travel)
      return refuse(draft, rest, "the sprung eye would run beyond its physical guide");
    return { success: true, value: AutoMovieEngineVector3.add(
      rest,
      AutoMovieEngineVector3.scale(axis, position),
    ) };
  };

  function refuse(draft: IAutoMovieVector3, rest: IAutoMovieVector3, reason: string): ReturnType<typeof refuseArchetypeOperation> {
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype: "horse",
      axis: "trace",
      value: { draft, rest, length, travel },
      feasible: null,
      reason,
      location: { point: draft },
      fix: "Put the draft point within the fixed trace and the vehicle guide's travel.",
    });
  }
}
