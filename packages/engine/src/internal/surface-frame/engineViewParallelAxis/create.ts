import { mapGeometryFailureReason } from "../../geometry-result/mapGeometryFailureReason";
import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import { readGeometryFailureReason } from "../../geometry-result/readGeometryFailureReason";
import type {
  IAutoMovieResult,
  AutoMovieVector3Tuple,
  IAutoMovieConstructionOutlineParameter,
  IAutoMovieLoftSectionFrame,
  IAutoMovieViewAxis,
  IAutoMovieViewAxisJet,
  IAutoMovieViewOutline,
  IAutoMovieViewParallelAxis,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { AutoMovieEngineViewAxisJet } from "../../../geometry/AutoMovieEngineViewAxisJet";
import { AutoMovieEngineViewOutline } from "../../../geometry/AutoMovieEngineViewOutline";
import { AutoMovieEngineViewOutlineRead } from "../../../geometry/AutoMovieEngineViewOutlineRead";
import { AutoMovieEngineViewParameter } from "../../../geometry/AutoMovieEngineViewParameter";

/** Admit fixed planes and their coordinate curves. */
export function create(
  origin: IAutoMovieViewParallelAxis.IOrigin,
  u: AutoMovieVector3Tuple,
  v: AutoMovieVector3Tuple,
): IAutoMovieResult<IAutoMovieViewAxis.IAxis, IAutoMovieGeometryError, null> {
  const U: AutoMovieVector3Tuple = [...u];
  const V: AutoMovieVector3Tuple = [...v];
  const tolerance: number = 64 * Number.EPSILON;
  if (
    Math.abs(Math.hypot(...U) - 1) > tolerance ||
    Math.abs(Math.hypot(...V) - 1) > tolerance ||
    Math.abs(U[0] * V[0] + U[1] * V[1] + U[2] * V[2]) > tolerance
  )
    return refuseGeometry("surface", "parallel chart directions must be unit and perpendicular");
  const curves: IAutoMovieViewOutline.IOutline[] = [];
  for (const coordinate of ["x", "y", "z"] as const) {
    const source: IAutoMovieViewOutline.IResult =
      AutoMovieEngineViewOutline.create(origin[coordinate]);
    if (!source.success)
      return mapGeometryFailureReason(source, (reason) => `parallel origin ${coordinate}: ${reason}`);
    curves.push(source.value);
  }
  function at(station: number): IAutoMovieLoftSectionFrame {
    const point: AutoMovieVector3Tuple = [0, 0, 0];
    for (let c: number = 0; c < 3; c++) {
      const value: IAutoMovieResult<number, IAutoMovieGeometryError, null> =
        AutoMovieEngineViewOutlineRead.value(curves[c]!, station);
      if (!value.success)
        throw new Error(`parallel origin ${c}: ${readGeometryFailureReason(value)}`);
      point[c] = value.value;
    }
    return { origin: point, u: [...U], v: [...V] };
  }
  const value: IAutoMovieViewAxis.IAxis = {
    at,
    jet: (
      station: number,
      parameter?: IAutoMovieConstructionOutlineParameter,
    ): IAutoMovieViewAxisJet.IJet | null => {
      const point: AutoMovieVector3Tuple = [0, 0, 0];
      const first: AutoMovieVector3Tuple = [0, 0, 0];
      const second: AutoMovieVector3Tuple = [0, 0, 0];
      for (let c: number = 0; c < 3; c++) {
        const result: IAutoMovieResult<IAutoMovieViewOutline.IReading, IAutoMovieGeometryError, null> =
          AutoMovieEngineViewOutlineRead.at(curves[c]!, station);
        if (!result.success) {
          const value: IAutoMovieResult<number, IAutoMovieGeometryError, null> =
            AutoMovieEngineViewOutlineRead.value(curves[c]!, station);
          if (!value.success)
            throw new Error(`parallel origin ${c}: ${readGeometryFailureReason(value)}`);
          return null;
        }
        const reading: IAutoMovieViewOutline.IReading = result.value;
        const transfer: [number, number] | null =
          AutoMovieEngineViewParameter.transferJet(
            curves[c]!.parameter,
            parameter,
            station,
          );
        if (transfer === null) return null;
        point[c] = reading.value;
        first[c] = reading.parameterJet[0] * transfer[0];
        second[c] =
          reading.parameterJet[1] * transfer[0] * transfer[0] +
          reading.parameterJet[0] * transfer[1];
      }
      return AutoMovieEngineViewAxisJet.fixed(
        { origin: point, u: [...U], v: [...V] },
        first,
        second,
      );
    },
  };
  return { success: true, value };
}
