import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import { mapGeometryFailureReason } from "../../geometry-result/mapGeometryFailureReason";
import type {
  IAutoMovieLoftSectionFrame,
  IAutoMovieViewCurves,
  IAutoMovieViewOutline,
  IAutoMovieViewPart,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { at as atViewOutlineRead } from "../engineViewOutlineRead/at";

/** Locate one source edge; invalid input stays an explicit failure. */
export function at(
  curve: IAutoMovieViewCurves.ICurve,
  axis: IAutoMovieViewPart["axis"],
  station: number,
): IAutoMovieResult<IAutoMovieViewCurves.IReading, IAutoMovieGeometryError, null> {
  if (curve.outline === null)
    return refuseGeometry("surface", `${curve.name} has no admitted source outline`);
  const result: IAutoMovieResult<IAutoMovieViewOutline.IReading, IAutoMovieGeometryError, null> =
    atViewOutlineRead(curve.outline, station);
  if (!result.success)
    return mapGeometryFailureReason(result, (reason) => `${curve.name}: ${reason}`);
  const scalar: IAutoMovieViewOutline.IReading = result.value;
  let frame: IAutoMovieLoftSectionFrame;
  try {
    frame = axis.at(station);
  } catch (error: unknown) {
    return refuseGeometry("surface", `${curve.name} at ${station}: the actual source axis failed: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}`);
  }
  const direction: readonly number[] = frame[curve.direction];
  const point: [number, number, number] = [0, 1, 2].map(
    (c: number): number => frame.origin[c]! + scalar.value * direction[c]!,
  ) as [number, number, number];
  return { ...result, value: { scalar, frame, point } };
}
