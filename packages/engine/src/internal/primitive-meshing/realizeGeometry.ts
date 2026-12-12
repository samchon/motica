import type {
  IAutoMovieGeometry,
  IAutoMovieRealizeGeometry,
} from "@automovie/interface";

import { readGeometryFailureReason } from "../geometry-result/readGeometryFailureReason";
import { realizeGeometryResult } from "./realizeGeometryResult";

export function realizeGeometry(
  geometry: IAutoMovieGeometry,
  requirement: "complete" | "display" = "display",
): IAutoMovieRealizeGeometry.IResult {
  const realized = realizeGeometryResult(geometry);
  if (realized.success) return realized.value;
  if (requirement === "display" && realized.value !== null)
    return realized.value;
  throw new Error(
    `Bicubic atlas processing is incomplete: ${readGeometryFailureReason(realized)}`,
  );
}
