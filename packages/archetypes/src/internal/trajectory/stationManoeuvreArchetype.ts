import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { sampledManoeuvre } from "./sampledManoeuvre";

/**
 * The samples of a station kept on a moving carrier: a point fixed in the
 * carrier's frame, such as an escort beside a carriage's wheel.
 */
export function stationManoeuvreArchetype(
  plan: AutoMovieArchetypeTrajectory.IPlan,
  offset: IAutoMovieVector3,
  from: number,
  to: number,
  step: number,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeTrajectory.ISample[]> {
  return sampledManoeuvre(from, to, step, (u: number): IAutoMovieVector3 => {
    const state: AutoMovieArchetypeTrajectory.IState = plan.at(
      from + (to - from) * u,
    );
    const turned: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      state.placement.rotation,
      offset,
    );
    const root: IAutoMovieVector3 = state.placement.translation;
    return { x: root.x + turned.x, y: root.y, z: root.z + turned.z };
  });
}
