import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  AutoMovieVector3Tuple,
  IAutoMovieConstructionSplitSeam,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";

export function straightConstructionSplitSeam(
  input: IAutoMovieConstructionSplitSeam.IStraightInput,
): IAutoMovieResult<IAutoMovieConstructionSplitSeam.ISeam, IAutoMovieGeometryError, null> {
  const pa = input.host.jet(
    input.station,
    input.seam.startPhaseRad,
  );
  const pb = input.host.jet(
    input.station,
    input.seam.endPhaseRad,
  );
  if (!pa.success) return pa;
  if (!pb.success) return pb;
  const A: AutoMovieVector3Tuple = pa.value.p;
  const B: AutoMovieVector3Tuple = pb.value.p;
  const e1: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
    AutoMovieEngineSolidVector.sub(B, A),
  );
  if (e1 === null)
    return refuseGeometry("construction", "the seam's ends coincide");
  // The plane's second axis, as `create` takes it: a composed end's bisector when one is given, else the end normal.
  const toward: AutoMovieVector3Tuple = input.heading ?? input.normal;
  const square: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
    AutoMovieEngineSolidVector.sub(
      toward,
      AutoMovieEngineSolidVector.scale(
        e1,
        AutoMovieEngineSolidVector.dot(toward, e1),
      ),
    ),
  );
  if (square === null)
    return refuseGeometry("construction", input.heading === undefined
          ? "the host end's normal runs along the chord, so no seam plane stands"
          : "the seam's heading runs along the chord, so no seam plane stands");
  const e2: AutoMovieVector3Tuple =
    AutoMovieEngineSolidVector.dot(square, input.normal) < 0
      ? AutoMovieEngineSolidVector.scale(square, -1)
      : square;
  const length: number = AutoMovieEngineSolidVector.norm(
    AutoMovieEngineSolidVector.sub(B, A),
  );
  const value: IAutoMovieConstructionSplitSeam.ISeam = {
    ends: [A, B],
    normal: AutoMovieEngineSolidVector.cross(e1, e2),
    length,
    at: (t: number): IAutoMovieConstructionSplitSeam.IPoint => ({
      point: AutoMovieEngineSolidVector.add(
        A,
        AutoMovieEngineSolidVector.scale(
          e1,
          Math.min(1, Math.max(0, t)) * length,
        ),
      ),
      tangent: e1,
      bend: [0, 0, 0],
    }),
  };
  return { success: true, value };
}
