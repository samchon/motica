import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieArchetypeError,
  IAutoMovieHeightRule,
  IAutoMovieResult,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";

/**
 * Re-express a model-local height rule in a world pose that preserves its kind.
 */
export function placeEnvironmentHeight(
  rule: IAutoMovieHeightRule,
  frame: IAutoMovieTransform,
  id: string,
): IAutoMovieResult<IAutoMovieHeightRule, IAutoMovieArchetypeError, null> {
  switch (rule.kind) {
    case "constant":
      return { success: true, value: { kind: "constant", value: rule.value + frame.translation.y } };
    case "plane": {
      // A yaw rotates the gradient. The transformed local origin supplies its height datum.
      const slope: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        frame.rotation,
        {
          x: rule.slopeX,
          y: 0,
          z: rule.slopeZ,
        },
      );
      return { success: true, value: {
        kind: "plane",
        originHeight:
          rule.originHeight +
          frame.translation.y -
          slope.x * frame.translation.x -
          slope.z * frame.translation.z,
        slopeX: slope.x,
        slopeZ: slope.z,
      } };
    }
    case "heightfield":
      if (frame.rotation.y !== 0)
        return refuseArchetypeOperation({
          kind: "site",
          archetype: id,
          axis: "height",
          path: `${id}.height`,
          value: frame.rotation,
          reason: `${id}.height: place a turned lattice in world coordinates`,
          fix: "Author the field in its world frame or place it without a yaw rotation.",
        });
      return { success: true, value: {
        ...rule,
        originX: rule.originX + frame.translation.x,
        originZ: rule.originZ + frame.translation.z,
        samples: rule.samples.map(
          (height: number): number => height + frame.translation.y,
        ),
      } };
  }
}
