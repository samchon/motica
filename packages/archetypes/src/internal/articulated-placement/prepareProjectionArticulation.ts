import type { IAutoMovieTransform } from "@automovie/interface";

import type { AutoMovieArchetypeArticulation } from "../../core/AutoMovieArchetypeArticulation";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { IArticulationPosedState } from "./IArticulationPosedState";
import { copyMotionArticulation } from "./copyMotionArticulation";
import type { IPreparedModelArticulation } from "./IPreparedModelArticulation";

/** Expose contact frames and owned motions for a resolved articulation state. */
export function prepareProjectionArticulation(
  rest: AutoMovieArchetypeArticulation.IPosed,
  { byId, project }: IPreparedModelArticulation,
): AutoMovieArchetypeArticulation.Project {
  return (state) => {
    const result = project(state);
    if (!result.success) return result;
    const selected: IArticulationPosedState = result.value;
    const value: AutoMovieArchetypeArticulation.IProjection = {
      travels: selected.travels,
      motion: (contact) =>
        copyMotionArticulation(selected.motion(byId.get(contact.id)!)),
      frame: (id: string): IAutoMovieTransform | undefined => {
        const place: number | undefined = byId.get(id);
        return place === undefined
          ? undefined
          : AutoMovieArchetypeFrame.move(
              selected.motion(place),
              rest.affordances[place]!.frame,
            );
      },
    };
    return { success: true, value };
  };
}
