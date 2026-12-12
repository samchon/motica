import {
  IAutoMovieGeometryResult,
  type IAutoMovieGeometryError,
  type IAutoMovieResult,
  type IAutoMovieGeometryMeasurementInput,
  type IAutoMovieGeometryQueryGround,
  type IAutoMovieReadGeometryGround,
} from "@automovie/interface";

import { prepareGeometryGround } from "./prepareGeometryGround";

/**
 * Answer terrain height, surface id and walkability under a world XZ point in
 * metres, including the explicit off-world result.
 */
export function measureGeometryGround(
  props: IAutoMovieGeometryMeasurementInput,
  request: IAutoMovieGeometryQueryGround,
): IAutoMovieResult<IAutoMovieGeometryResult, IAutoMovieGeometryError, null> {
  const sample: IAutoMovieReadGeometryGround.IResult = prepareGeometryGround(
    props.design.world,
  )(
    request.point,
  );

  return {
    success: true,
    value: {
      kind: "ground",
      height: sample.height,
      surface: sample.surface,
      walkable: sample.walkable,
    },
  };
}
