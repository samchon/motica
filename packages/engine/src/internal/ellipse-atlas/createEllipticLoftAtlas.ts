import type {
  IAutoMovieBicubicAtlasGeometry,
  IAutoMovieCreateEllipticLoftAtlas,
  IAutoMovieEllipticLoft,
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { overflowsBinary64 } from "../binary64/overflowsBinary64";
import { refuseGeometry } from "../geometry-result/refuseGeometry";

export function createEllipticLoftAtlas(
  input: IAutoMovieCreateEllipticLoftAtlas.IInput,
): IAutoMovieResult<IAutoMovieCreateEllipticLoftAtlas.IResult, IAutoMovieGeometryError, null> {
  if (
    !input.loft.spans.length ||
    !input.topologyDomain.trim() ||
    input.tolerance <= 0 ||
    input.maxCells <= 0 ||
    input.maxVertices <= 0
  )
    return refuseGeometry("surface",
      "An ordered elliptic loft, identity and positive atlas budgets are required",
      { value: input },
    );
  const fields: readonly ("radiusX" | "radiusZ" | "centreX" | "centreZ")[] = [
    "radiusX",
    "radiusZ",
    "centreX",
    "centreZ",
  ];
  let maximumRadius: number = 0;
  for (let index: number = 0; index < input.loft.spans.length; index++) {
    const span: IAutoMovieEllipticLoft["spans"][number] =
      input.loft.spans[index];
    const previous: IAutoMovieEllipticLoft["spans"][number] | undefined =
      input.loft.spans[index - 1];
    if (
      span.interval.lowerY >= span.interval.upperY ||
      (previous !== undefined &&
        previous.interval.upperY !== span.interval.lowerY)
    )
      return refuseGeometry("surface",
        "Elliptic loft intervals must be increasing and exactly adjacent",
        { path: `$input.loft.spans[${index}].interval`, value: span.interval },
      );
    for (const field of fields) {
      const radius: boolean = field === "radiusX" || field === "radiusZ";
      for (let control: number = 0; control < 4; control++) {
        const value: number = span[field][control];
        if (radius && value <= 0)
          return refuseGeometry("surface", "Elliptic radii need positive controls", {
            path: `$input.loft.spans[${index}].${field}[${control}]`,
            value,
          });
        if (radius) maximumRadius = Math.max(maximumRadius, value);
      }
      if (previous !== undefined && previous[field][3] !== span[field][0])
        return refuseGeometry("surface",
          "Adjacent elliptic profiles must share their endpoint coefficients exactly",
          { path: `$input.loft.spans[${index}].${field}[0]`, value: span[field][0] },
        );
    }
  }
  const k: number = (4 * (Math.SQRT2 - 1)) / 3;
  const circle: readonly [number, number][] = [
    [1, 0],
    [1, -k],
    [k, -1],
    [0, -1],
    [-k, -1],
    [-1, -k],
    [-1, 0],
    [-1, k],
    [-k, 1],
    [0, 1],
    [k, 1],
    [1, k],
  ];
  const controls: IAutoMovieVector3[] = [];
  const patches: IAutoMovieBicubicAtlasGeometry["patches"] = [];
  for (let index: number = 0; index < input.loft.spans.length; index++) {
    const span: IAutoMovieEllipticLoft["spans"][number] =
      input.loft.spans[index];
    const { lowerY, upperY }: typeof span.interval = span.interval;
    for (let row: number = index === 0 ? 0 : 1; row < 4; row++) {
      const t: number = row / 3;
      const x0: number = span.centreX[row];
      const z0: number = span.centreZ[row];
      const rx: number = span.radiusX[row];
      const rz: number = span.radiusZ[row];
      let y: number =
        row === 0
          ? lowerY
          : row === 3
            ? upperY
            : lowerY + (upperY - lowerY) * t;
      // Overflow of this code's own span difference selects the convex form;
      // this never judges an input.
      if (y === Infinity) y = lowerY * (1 - t) + upperY * t;
      for (const angular of circle) {
        const x: number = x0 + rx * angular[0];
        const z: number = z0 + rz * angular[1];
        // Detects overflow of this code's own control placement, not an
        // invalid input.
        if (
          overflowsBinary64(x) ||
          overflowsBinary64(y) ||
          overflowsBinary64(z)
        )
          return refuseGeometry("surface",
            "Elliptic loft coefficient is not representable in model metres",
            { path: `$input.loft.spans[${index}]`, value: { row, x, y, z } },
          );
        controls.push({ x, y, z });
      }
    }
    for (let quarter: number = 0; quarter < 4; quarter++) {
      const controlIds: number[] = [];
      const quarterStart: number = 3 * quarter;
      for (let row: number = 0; row < 4; row++) {
        const first: number = 12 * (3 * index + row);
        for (let angular: number = 0; angular < 4; angular++)
          controlIds.push(first + ((quarterStart + angular) % 12));
      }
      patches.push({ id: `span.${index}.quarter.${quarter}`, controlIds });
    }
  }
  const boundaryAuthorities: NonNullable<
    IAutoMovieBicubicAtlasGeometry["boundaryAuthorities"]
  > = [];
  const boundaryBindings: NonNullable<
    IAutoMovieBicubicAtlasGeometry["boundaryBindings"]
  > = [];
  const authorities: Map<string, string> = new Map();
  const sides: readonly (readonly number[])[] = [
    [0, 1, 2, 3],
    [3, 7, 11, 15],
    [12, 13, 14, 15],
    [0, 4, 8, 12],
  ];
  for (const patch of patches)
    for (let side: number = 0; side < 4; side++) {
      const ids: number[] = sides[side].map(
        (slot: number): number => patch.controlIds[slot],
      );
      const reversed: boolean = ids[0] > ids[3];
      const canonical: [number, number, number, number] = (
        reversed ? [...ids].reverse() : ids
      ) as [number, number, number, number];
      const key: string = canonical.join(":");
      let authority: string | undefined = authorities.get(key);
      if (authority === undefined) {
        authority = `edge.${authorities.size}`;
        authorities.set(key, authority);
        boundaryAuthorities.push({ id: authority, controlIds: canonical });
      }
      boundaryBindings.push({
        patch: patch.id,
        side: side as 0 | 1 | 2 | 3,
        authority,
        start: reversed ? 1 : 0,
        end: reversed ? 0 : 1,
        normalFan: patch.id,
      });
    }
  return {
    success: true,
    value: {
      geometry: {
        type: "bicubic-atlas",
        topologyDomain: input.topologyDomain,
        controls,
        patches,
        boundaryAuthorities,
        boundaryBindings,
        tolerance: input.tolerance,
        maxCells: input.maxCells,
        maxVertices: input.maxVertices,
      },
      arcDeviationBound: Math.max(Number.MIN_VALUE, 0.000273 * maximumRadius),
    },
  };
}
