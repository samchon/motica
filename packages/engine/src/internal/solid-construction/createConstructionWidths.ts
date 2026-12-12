import type {
  IAutoMovieResult,
  IAutoMovieConstructionWidth,
  IAutoMovieConstructionWidths,
  IAutoMovieSolidJoin,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { CONSTRUCTION_VIEWS_SCALE } from "./CONSTRUCTION_VIEWS_SCALE";
import type { CreateConstructionWidthsWidthLaw } from "./CreateConstructionWidthsWidthLaw";
import { createConstructionWidthsFailure } from "./createConstructionWidthsFailure";
import { createConstructionWidthsLaw } from "./createConstructionWidthsLaw";

export function createConstructionWidths(
  part: IAutoMovieConstructionWidth,
  host: IAutoMovieConstructionWidth,
  phase: boolean,
  curve: IAutoMovieConstructionWidths.ITraced | null,
): IAutoMovieResult<IAutoMovieSolidJoin.IInput["width"], IAutoMovieGeometryError, null> {
  if (host.type === "station")
    return createConstructionWidthsFailure("a station width is the part's only, never the host's");
  if (part.type === "station" && !phase)
    return createConstructionWidthsFailure("a station width needs the phase parameter");
  const hostLaw: IAutoMovieResult<CreateConstructionWidthsWidthLaw, IAutoMovieGeometryError, null> = createConstructionWidthsLaw(
    host,
    "host",
    true,
    curve,
  );
  if (!hostLaw.success) return hostLaw;
  if (part.type === "station")
    return {
      success: true,
      value: {
        part: {
          type: "station",
          station: part.value * CONSTRUCTION_VIEWS_SCALE,
        },
        host: hostLaw.value,
      },
    };

  // The part's rail offsets square to the curve unless the curve uses the part's phase (`AutoMovieEngineSolidJoin`'s rail mode).
  const partLaw: IAutoMovieResult<CreateConstructionWidthsWidthLaw, IAutoMovieGeometryError, null> = createConstructionWidthsLaw(
    part,
    "part",
    !phase,
    curve,
  );
  if (!partLaw.success) return partLaw;
  return {
    success: true,
    value: {
      part: { type: "sampled", width: partLaw.value },
      host: hostLaw.value,
    },
  };
}
