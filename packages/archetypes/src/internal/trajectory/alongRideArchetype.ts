import type {
  IAutoMovieAffordance,
  IAutoMovieTransform,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";

/** A ride of an archetype along a trajectory. */
export function alongRideArchetype<Id extends string, D extends string>(
  archetype: AutoMovieArchetype<Id, D>,
  plan: AutoMovieArchetypeTrajectory.IPlan,
  pose?: (
    state: AutoMovieArchetypeTrajectory.IState,
    t: number,
  ) => AutoMovieArchetypeRide.IPose<Id, D>,
  instants: readonly AutoMovieArchetypeRide.IAlongInstant[] = [],
): AutoMovieArchetypeRide.IRide<Id, D> {
  function read(t: number): AutoMovieArchetypeRide.IReading<Id, D> {
    const state: AutoMovieArchetypeTrajectory.IState = plan.at(t);
    const posed: AutoMovieArchetypeRide.IPose<Id, D> | undefined = pose?.(
      state,
      t,
    );
    const placement: IAutoMovieTransform = posed?.placement ?? state.placement;
    // The posed model is read only when the caller first reads it, and
    // once: a caller of the placement or the trajectory alone poses nothing.
    let model: AutoMovieArchetype<Id, D> | undefined;
    const sample: AutoMovieArchetypeRide.ISample<Id, D> = {
      get archetype(): AutoMovieArchetype<Id, D> {
        model ??= posed?.archetype ?? archetype;
        return model;
      },
      placement,
      trajectory: state,
    };
    if (posed !== undefined && "articulation" in posed)
      Object.defineProperty(sample, "articulation", {
        enumerable: true,
        get: () => posed.articulation,
      });
    return { sample, frame };

    function frame(id: Id): IAutoMovieTransform {
      const rest: IAutoMovieAffordance = archetype.affordance(id);
      return AutoMovieArchetypeFrame.compose(
        placement,
        posed === undefined
          ? rest.frame
          : (posed.frame?.(id) ?? sample.archetype.affordance(id).frame),
      );
    }
  }
  const ride: AutoMovieArchetypeRide.IRide<Id, D> = {
    plan,
    duration: plan.end,
    instants: [...plan.instants, ...instants].sort(
      (first, second): number => first.time - second.time,
    ),
    at: (t: number): AutoMovieArchetypeRide.ISample<Id, D> => read(t).sample,
    read,
    frame: (id: Id, t: number): IAutoMovieTransform => read(t).frame(id),
  };
  return ride;
}
