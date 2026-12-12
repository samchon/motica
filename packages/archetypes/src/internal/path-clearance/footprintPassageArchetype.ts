import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";

import { AutoMovieEngineFraming } from "@automovie/engine";
import type {
  IAutoMovieComputeModelRestExtent,
  IAutoMovieModel,
} from "@automovie/interface";

import type { AutoMovieArchetypePassage } from "../../core/AutoMovieArchetypePassage";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";

/**
 * A model's footprint: the floor rectangle of its rest-pose extent, everything
 * its portable parts draw, carried equipment included.
 */
export function footprintPassageArchetype(model: IAutoMovieModel): AutoMovieArchetype.IAdmission<AutoMovieArchetypePassage.IFootprint> {
  const extent: IAutoMovieComputeModelRestExtent.IResult =
    AutoMovieEngineFraming.computeModelRestExtent(model);
  if (extent === null)
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype: model.name ?? model.id,
      axis: "model",
      value: model.id,
      reason:
        "the model draws no portable geometry to measure a footprint from",
      fix: "give the passage the body's footprint outline instead",
    });
  return {
    success: true,
    value: {
      outline: [
        { x: extent.min.x, y: 0, z: extent.min.z },
        { x: extent.max.x, y: 0, z: extent.min.z },
        { x: extent.max.x, y: 0, z: extent.max.z },
        { x: extent.min.x, y: 0, z: extent.max.z },
      ],
      radius: 0,
    },
  };
}
