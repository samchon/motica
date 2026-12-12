import type {
  IAutoMovieConstructionKnownPort,
  IAutoMovieConstructionKnownPortSide,
  IAutoMovieConstructionKnownPortSource,
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { refuseGeometry } from "../geometry-result/refuseGeometry";

/*
 * Resolve explicit original owners and material/binding references without
 * inferred aliases.
 */
export function constructionKnownPortSide(
  source: IAutoMovieConstructionKnownPortSource,
  input: IAutoMovieConstructionKnownPort.ISide,
): IAutoMovieResult<IAutoMovieConstructionKnownPortSide, IAutoMovieGeometryError, null> {
  const field: IAutoMovieSolidSurface | undefined = source.fields.get(
    input.field,
  );
  const map: IAutoMovieConstructionKnownPortSource.IMap | undefined =
    source.maps.get(input.map);
  if (
    field === undefined ||
    map === undefined ||
    !input.boundary ||
    !input.material ||
    !input.binding
  )
    return refuseGeometry("construction",
      "A known port has a missing original field/map/boundary/material/binding owner.",
    );
  return { success: true, value: { field, map } };
}
