import type {
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

/** Report the premise of a geometric operation that could not be realized. */
export function refuseGeometry(
  kind: IAutoMovieGeometryError["kind"],
  reason: string,
  evidence: Partial<Pick<IAutoMovieGeometryError, "path" | "value" | "expected" | "fix" | "location">> = {},
): IAutoMovieResult.IFailure<null, IAutoMovieGeometryError> {
  const expected: string = {
    construction: "Geometry that realizes the requested construction and retains its topology.",
    measurement: "A representable measurement on the requested geometric domain.",
    mesh: "An admissible mesh with consistent vertices, edges and faces.",
    surface: "A representable surface or curve on the requested domain.",
  }[kind];
  const fix: string = {
    construction: "Adjust the named construction inputs to satisfy the refused premise.",
    measurement: "Use a reference and measurement location inside the admitted domain.",
    mesh: "Repair the named mesh boundary, incidence or vertex geometry.",
    surface: "Adjust the named surface or curve input to satisfy the refused premise.",
  }[kind];
  return {
    success: false,
    value: null,
    errors: [{
      domain: "geometry",
      kind,
      severity: "error",
      path: "$input",
      value: undefined,
      expected,
      reason,
      fix,
      ...evidence,
    }],
  };
}
