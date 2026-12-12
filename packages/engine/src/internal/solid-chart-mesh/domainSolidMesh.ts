import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  AutoMovieVector2Tuple,
  IAutoMovieSolidMeshConstraints,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import type { ISolidMeshDomainSide } from "./ISolidMeshDomainSide";
import { solidMeshDomainRow } from "./solidMeshDomainRow";

export function domainSolidMesh(
  vertices: ReadonlyMap<number, Readonly<AutoMovieVector2Tuple>>,
  trim: readonly IAutoMovieSolidMeshConstraints.ISegment[],
  stations: readonly number[],
  phases: readonly number[],
  at: (i: number, j: number) => number,
  period?: number,
): IAutoMovieResult<IAutoMovieSolidMeshConstraints.ISegment[], IAutoMovieGeometryError, null> {
  if (period !== undefined && period <= 0)
    return refuseGeometry("mesh", "domain period must be positive");
  if (
    stations.some(
      (value: number, k: number): boolean => k > 0 && value <= stations[k - 1]!,
    ) ||
    phases.some(
      (value: number, k: number): boolean => k > 0 && value <= phases[k - 1]!,
    )
  )
    return refuseGeometry("mesh", "domain grid needs strictly increasing coordinates");
  if (stations.length < 2 || phases.length < 2)
    return { success: true, value: [] };
  const sides: ISolidMeshDomainSide[] = [
    { axis: 0, index: 0 },
    { axis: 0, index: stations.length - 1 },
  ];
  if (period === undefined)
    sides.push({ axis: 1, index: 0 }, { axis: 1, index: phases.length - 1 });
  const result: IAutoMovieSolidMeshConstraints.ISegment[] = [];
  for (const side of sides) {
    const made: IAutoMovieResult<IAutoMovieSolidMeshConstraints.ISegment[], IAutoMovieGeometryError, null> =
      solidMeshDomainRow(
        vertices,
        trim,
        stations,
        phases,
        at,
        side.axis,
        side.index,
        period,
      );
    if (!made.success) return made;
    result.push(...made.value);
  }
  return { success: true, value: result };
}
