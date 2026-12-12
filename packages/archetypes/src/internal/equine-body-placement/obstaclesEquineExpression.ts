import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieModelPart,
  IAutoMovieQuaternion,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import type { IQuadrupedBarrelBar } from "../quadruped-anatomy/IQuadrupedBarrelBar";
import { findQuadrupedBarrel } from "../quadruped-anatomy/findQuadrupedBarrel";
import { pointsQuadrupedBarrel } from "../quadruped-anatomy/pointsQuadrupedBarrel";
import type { IEquineHeadTrajectoryObstacle } from "./IEquineHeadTrajectoryObstacle";
import { localEquineExpressionAdmission } from "./localEquineExpressionAdmission";

/**
 * Another body's obstacles in a sample's model space: a quadruped's barrel as
 * a solid hull, and every capsule or cylinder bar as a bar.
 * @param base The sample whose model space receives the obstacles.
 * @param other The other body's pose.
 * @returns The obstacles; parts with no transform and no bar shape add none.
 */
export function obstaclesEquineExpression(
  base: AutoMovieArchetypeRide.IPose<string, string>,
  other: AutoMovieArchetypeRide.IPose<string, string>,
): IEquineHeadTrajectoryObstacle[] {
  return other.archetype.parts.flatMap(
    (part: IAutoMovieModelPart): IEquineHeadTrajectoryObstacle[] => {
      const barrel: IQuadrupedBarrelBar | undefined =
        other.archetype.record?.kind === "quadruped"
          ? findQuadrupedBarrel(other.archetype, part.id)
          : undefined;
      if (barrel !== undefined) {
        const inverse: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
          base.placement.rotation,
        );
        const world: IAutoMovieTransform = AutoMovieArchetypeFrame.compose(
          other.placement,
          barrel.frame,
        );
        return [
          {
            kind: "solid",
            id: part.id,
            shape: {
              id: part.id,
              material: "obstacle",
              kind: "hull",
              points: pointsQuadrupedBarrel(barrel.section, barrel.length, barrel.capDepth),
              transform: {
                position: localEquineExpressionAdmission(
                  base,
                  world.translation,
                ),
                rotation: AutoMovieEngineQuaternion.multiply(
                  inverse,
                  world.rotation,
                ),
              },
            },
          },
        ];
      }
      const transform: IAutoMovieTransform | null = part.transform;
      const geometry: IAutoMovieModelPart["geometry"] = part.geometry;
      if (
        transform === null ||
        geometry.type !== "primitive" ||
        (geometry.shape.type !== "capsule" &&
          geometry.shape.type !== "cylinder")
      )
        return [];
      const half: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        transform.rotation,
        { x: 0, y: geometry.shape.height / 2, z: 0 },
      );
      const end = (sign: number): IAutoMovieVector3 =>
        localEquineExpressionAdmission(
          base,
          AutoMovieArchetypeFrame.point(
            other.placement,
            AutoMovieEngineVector3.addScaled(transform.translation, half, sign),
          ),
        );
      return [
        {
          kind: "bar",
          id: part.id,
          from: end(-1),
          to: end(1),
          radius: geometry.shape.radius,
        },
      ];
    },
  );
}
