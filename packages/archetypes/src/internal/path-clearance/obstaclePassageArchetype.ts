import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";

import {
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  IAutoMovieCrowdAgent,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetypePassage } from "../../core/AutoMovieArchetypePassage";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import type { IPassageSearchObstaclePlacement } from "./IPassageSearchObstaclePlacement";
import { mitrePassageSearch } from "./mitrePassageSearch";

/**
 * A participant as a moving obstacle crowd steering walks round: its
 * footprint's hull in its own frame, carried by its plan.
 */
export function obstaclePassageArchetype(
  participant: AutoMovieArchetypePassage.IParticipant,
): AutoMovieArchetype.IAdmission<IAutoMovieCrowdAgent.IObstacle> {
  if (participant.footprint.radius !== 0)
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype: participant.id,
      axis: "footprint.radius",
      value: participant.footprint.radius,
      feasible: { kind: "range", minimum: 0, maximum: 0, unit: "m" },
      reason:
        "a steering obstacle is a bare polygon and cannot carry a radius",
      fix: "give the participant an outline that already holds its rounding",
    });
  return {
    success: true,
    value: {
      footprint: mitrePassageSearch(
        AutoMovieEngineMath.prepareConvexHull2D()(
          participant.footprint.outline.map(
            (p: IAutoMovieVector3): IAutoMovieVector3 => ({
              x: p.x,
              y: 0,
              z: p.z,
            }),
          ),
        ),
        participant.margin,
      ),
      motion: (seconds: number): IObstaclePlacement => {
        const state: AutoMovieArchetypeTrajectory.IState =
          participant.plan.at(seconds);
        const ahead: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
          state.placement.rotation,
          { x: 0, y: 0, z: 1 },
        );
        return {
          position: { ...state.placement.translation },
          yaw: (Math.atan2(ahead.x, ahead.z) * 180) / Math.PI,
        };
      },
    },
  };
}

type IObstaclePlacement = IPassageSearchObstaclePlacement;
