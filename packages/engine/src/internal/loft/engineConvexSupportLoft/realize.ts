import type {
  IAutoMovieConvexSupportLoftSpan,
  IAutoMovieGeometryError,
  IAutoMovieRealizeConvexSupportLoft,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import { emitSupportLoft64 } from "../emitSupportLoft64";
import { planSupportLoft64 } from "../planSupportLoft64";
import { isValidControls } from "./isValidControls";

/**
 * Generate an open lateral mesh from cubic support coefficients.
 *
 * Validate the fields before planning, then emit the admitted intervals.
 */
export function realize(
  input: IAutoMovieRealizeConvexSupportLoft.IInput,
): IAutoMovieResult<
  IAutoMovieRealizeConvexSupportLoft.IResult,
  IAutoMovieGeometryError,
  IAutoMovieRealizeConvexSupportLoft.IResult | null
> {
  function invalid(path: string, value: unknown): IAutoMovieResult.IFailure<null, IAutoMovieGeometryError> {
    return refuseGeometry(
      "surface",
      "invalid-support-loft: complete fields and positive work budgets required",
      { path, value },
    );
  }
  if (!input.loft.spans.length) return invalid("$input.loft.spans", 0);
  if (!isValidControls(input)) return invalid("$input", input);
  if (!input.topologyDomain.trim())
    return invalid("$input.topologyDomain", input.topologyDomain);
  if (input.loft.planes.length < 3 || input.loft.planes.length > input.maxPlanes)
    return invalid("$input.loft.planes", input.loft.planes.length);
  const names: Set<string> = new Set();
  const angles: number[] = [];
  for (const [index, plane] of input.loft.planes.entries()) {
    if (
      !plane.id.trim() ||
      names.has(plane.id) ||
      Math.abs(Math.hypot(...plane.normal) - 1) > 64 * Number.EPSILON
    )
      return refuseGeometry(
        "surface",
        "invalid-support-plane: unique identities and unit XZ normals required",
        { path: `$input.loft.planes[${index}]`, value: plane },
      );
    names.add(plane.id);
    angles.push(Math.atan2(plane.normal[1], plane.normal[0]));
  }
  angles.sort((a: number, b: number): number => a - b);
  for (let i: number = 0; i < angles.length; i++)
    if (
      (i + 1 === angles.length ? angles[0] + 2 * Math.PI : angles[i + 1]) -
        angles[i] >=
      Math.PI
    )
      return refuseGeometry(
        "surface",
        "unbounded-support-directions: oriented normals must surround the section",
        { path: "$input.loft.planes", value: input.loft.planes },
      );
  for (let i: number = 0; i < input.loft.spans.length; i++) {
    const field: IAutoMovieConvexSupportLoftSpan = input.loft.spans[i];
    const previous: IAutoMovieConvexSupportLoftSpan | undefined =
      input.loft.spans[i - 1];
    if (
      field.interval.lowerY >= field.interval.upperY ||
      (previous !== undefined &&
        previous.interval.upperY !== field.interval.lowerY) ||
      field.offsets.length !== input.loft.planes.length
    )
      return refuseGeometry(
        "surface",
        "invalid-support-span: ordered adjacent intervals and every plane offset required",
        { path: `$input.loft.spans[${i}]`, value: field },
      );
    for (let plane: number = 0; plane < field.offsets.length; plane++) {
      const coefficients: number[] = field.offsets[plane];
      if (
        previous !== undefined &&
        previous.offsets[plane][3] !== coefficients[0]
      )
        return refuseGeometry(
          "surface",
          "invalid-support-coefficients: exact shared endpoints required",
          { path: `$input.loft.spans[${i}].offsets[${plane}][0]`, value: coefficients[0] },
        );
    }
  }
  const plan: ReturnType<typeof planSupportLoft64> = planSupportLoft64(
    input.loft,
    input.minimumDirectionSine,
    input.tolerance,
    input.maxEvents,
    input.maxCells,
  );
  if (!plan.success && plan.value === null) return { ...plan, value: null };
  const emitted: ReturnType<typeof emitSupportLoft64> = emitSupportLoft64(plan.value!, input.topologyDomain, input.maxVertices);
  if (plan.success) return emitted;
  return {
    success: false,
    value: emitted.value,
    errors: [...plan.errors, ...(emitted.success ? [] : emitted.errors)],
    warnings: [...(plan.warnings ?? []), ...(emitted.warnings ?? [])],
  };
}
