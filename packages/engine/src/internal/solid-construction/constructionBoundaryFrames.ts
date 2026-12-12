import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  IAutoMovieLoftChain,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { validate } from "../surface-frame/engineLoftFrameSource/validate";
import type { ConstructionBoundaryFrameJets } from "./ConstructionBoundaryFrameJets";
import { constructionBoundaryClose } from "./constructionBoundaryClose";

/*
 * Read complete numeric frame2 and verify any retained callable against its
 * snapshot.
 */
export function constructionBoundaryFrames(layer: IAutoMovieLoftChain.ILayer): IAutoMovieResult<ConstructionBoundaryFrameJets, IAutoMovieGeometryError, null> {
  validate(layer);
  if (
    layer.frame === undefined ||
    layer.frameSlopes === undefined ||
    layer.frameCurvatures === undefined
  )
    return refuseGeometry("construction", "A shared native end needs actual complete frame2.");
  const result: ConstructionBoundaryFrameJets = [
    layer.frame,
    layer.frameSlopes,
    layer.frameCurvatures,
  ];
  if (layer.frameSource !== undefined) {
    const actual: ReturnType<NonNullable<typeof layer.frameSource.axis.jet>> =
      layer.frameSource.axis.jet!(layer.y);
    if (actual === null)
      return refuseGeometry("construction", "A shared native end has unavailable actual axis2.");
    const original: ConstructionBoundaryFrameJets = [
      actual.value,
      actual.first,
      actual.second,
    ];
    for (let derivative: number = 0; derivative < 3; derivative++)
      for (const key of ["origin", "u", "v"] as const)
        for (let k: number = 0; k < 3; k++)
          if (
            !constructionBoundaryClose(original[derivative]![key][k]!, result[derivative]![key][k]!)
          )
            return refuseGeometry("construction", "The actual native-end axis2 differs from its retained frame2.");
  }
  return { success: true, value: result };
}
