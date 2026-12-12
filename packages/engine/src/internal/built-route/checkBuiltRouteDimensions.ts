import type {
  IAutoMovieBuiltRoute,
  IAutoMovieBuiltRouteDimensionError,
} from "@automovie/interface";

/** Check the independent mover dimensions before preparing floors. */
export function checkBuiltRouteDimensions(
  environmentId: string,
  { radius, height }: Pick<IAutoMovieBuiltRoute.IProps, "radius" | "height">,
): IAutoMovieBuiltRouteDimensionError[] {
  const errors: IAutoMovieBuiltRouteDimensionError[] = [];
  // A zero radius would let a segment through an edge pass the clearance test.
  if (radius <= 0)
    errors.push({
      domain: "constraint",
      kind: "range",
      severity: "error",
      path: "$input.radius",
      value: radius,
      expected: "A positive clearance radius in metres",
      reason: `a route through built environment "${environmentId}" needs a positive radius, but was given ${radius}`,
      fix: "Set $input.radius to a positive number of metres, such as half the mover's width",
    });
  if (height < 0)
    errors.push({
      domain: "constraint",
      kind: "range",
      severity: "error",
      path: "$input.height",
      value: height,
      expected: "A nonnegative headroom requirement in metres",
      reason: `a route through built environment "${environmentId}" needs a nonnegative height, but was given ${height}`,
      fix: "Set $input.height to the mover's height in metres, or to 0 to require no additional headroom",
    });
  return errors;
}
