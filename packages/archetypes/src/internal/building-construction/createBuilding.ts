import type {
  IAutoMovieEnvironmentItem,
  IAutoMovieEnvironmentModule,
  IAutoMovieVector3,
} from "@automovie/interface";
import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";

import type { AutoMovieArchetypeEnvironment } from "../../environments/AutoMovieArchetypeEnvironment";
import { assembleBuilding } from "./assembleBuilding";
import { buildingPlans } from "./buildingPlans";
import { refuseBuildingInput } from "./refuseBuildingInput";

/**
 * Prepare a placed building from metre floor plans or an exterior footprint.
 *
 * Drafts and checks its levels once. Each module placement constructs a
 * separately identified building in a world-upright frame. Room anchors are
 * named `<level>/<room>` and openings `<level>/<opening>`, with their +Z
 * pointing from the first room toward the second or outdoors.
 *
 * @param props Floor plans or an exterior shell.
 * @returns A reusable module that builds admitted plans and reports refused
 *   openings, footprints or placements.
 */
export function createBuilding(
  props: AutoMovieArchetypeEnvironment.IBuildingProps,
): IAutoMovieEnvironmentItem["use"] {
  const plan = buildingPlans(props);
  return (
    context: IAutoMovieEnvironmentModule.IContext,
  ): IAutoMovieEnvironmentModule.IResult => {
    if (!plan.success) return plan;
    const vertical: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      context.frame.rotation,
      AutoMovieEngineVector3.create(0, 1, 0),
    );
    if (
      Math.hypot(vertical.x, vertical.y - 1, vertical.z) > 1e-9 ||
      context.frame.scale.x !== 1 ||
      context.frame.scale.y !== 1 ||
      context.frame.scale.z !== 1
    )
      return refuseBuildingInput("frame", context.frame,
        `building "${context.id}" requires an upright unit-scale placement`,
        "Place the building upright with unit scale.",
      );
    return assembleBuilding(plan.value, context);
  };
}
