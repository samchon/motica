import type {
  IAutoMovieConstructionOutlineParameter,
  IAutoMovieNaturalCubicSpline,
  IAutoMovieResult,
  IAutoMovieViewHermite,
  IAutoMovieViewOutline,
  IAutoMovieViewPart,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { AutoMovieEngineConstructionRelativeTolerance } from "../../../geometry/AutoMovieEngineConstructionRelativeTolerance";
import { AutoMovieEngineLoftContract } from "../../../geometry/AutoMovieEngineLoftContract";
import { AutoMovieEngineNaturalSpline } from "../../../geometry/AutoMovieEngineNaturalSpline";
import { AutoMovieEngineMath } from "../../../math/AutoMovieEngineMath";
import { create as createViewHermite } from "../engineViewHermite/create";
import { at as atViewParameter } from "../engineViewParameter/at";
import { contains as containsViewParameter } from "../engineViewParameter/contains";
import { prepare as prepareViewParameter } from "../engineViewParameter/prepare";
import { readViewOutlineError } from "./readViewOutlineError";

/**
 * Prepare an outline from copied knots with authored derivatives.
 *
 * A refused premise or unrepresentable interpolation returns its diagnostic.
 */
export function create(
  outline: IAutoMovieViewPart.IOutline,
  ends: Readonly<IAutoMovieViewOutline.IEnds> = {},
): IAutoMovieViewOutline.IResult {
  const warnings: IAutoMovieViewOutline.IError[] = [];
  const knots: IAutoMovieViewPart.IKnot[] = outline.knots.map(
    (k: IAutoMovieViewPart.IKnot): IAutoMovieViewPart.IKnot => ({
      ...k,
      ...(k.jet === undefined ? {} : { jet: { ...k.jet } }),
    }),
  );
  const xs: number[] = [];
  for (const knot of knots) xs.push(knot.station);
  const gap: number = AutoMovieEngineLoftContract.splineGap(xs);
  if (
    knots.length < 2 ||
    !knots.every(
      (k: IAutoMovieViewPart.IKnot, i: number): boolean =>
        i === 0 || (k.station > xs[i - 1]! && k.station - xs[i - 1]! >= gap),
    )
  )
    return refuse("outline", "$input.knots", knots,
      `knots ${knots.map((k: IAutoMovieViewPart.IKnot): string => `${k.site}@${k.station}=${k.value}`).join(", ")} are not at least two values by strictly increasing station`,
    );
  const poleErrors: IAutoMovieViewOutline.IError[] = [];
  for (const end of ["bottom", "top"] as const) {
    const tip: number | undefined = ends[end];
    if (tip === undefined) continue;
    const knot: IAutoMovieViewPart.IKnot =
      end === "bottom" ? knots[0]! : knots[knots.length - 1]!;
    if (
      knot.station !== tip ||
      Math.abs(knot.value) >
        AutoMovieEngineConstructionRelativeTolerance *
          Math.max(
            ...knots.map((k: IAutoMovieViewPart.IKnot): number =>
              Math.abs(k.value),
            ),
          )
    )
      poleErrors.push(readViewOutlineError(
        "pole knot", `$input.knots[${end === "bottom" ? 0 : knots.length - 1}]`, knot,
        `its ${end} knot ${knot.site}@${knot.station}=${knot.value} is not 0 at the pole station ${tip}`,
      ));
  }
  if (
    ends.bottom !== undefined &&
    ends.top !== undefined &&
    ends.top <= ends.bottom
  )
    poleErrors.push(readViewOutlineError("pole knot", "$input.ends", ends, "the top pole does not stand above the bottom pole"));
  if (poleErrors.length !== 0) return { success: false, value: null, errors: poleErrors };
  const inferred: IAutoMovieConstructionOutlineParameter | undefined =
    ends.bottom !== undefined && ends.top !== undefined
      ? { type: "angle", bottom: ends.bottom, top: ends.top }
      : ends.bottom !== undefined
        ? { type: "root", end: "bottom", pole: ends.bottom }
        : ends.top !== undefined
          ? { type: "root", end: "top", pole: ends.top }
          : undefined;
  const prepared: IAutoMovieResult<
    IAutoMovieConstructionOutlineParameter | undefined,
    IAutoMovieGeometryError,
    null
  > = prepareViewParameter(outline.parameter ?? inferred);
  if (!prepared.success)
    return prefix(prepared);
  retainWarnings(prepared.warnings);
  const chosen: IAutoMovieConstructionOutlineParameter | undefined =
    prepared.value;
  if (inferred !== undefined && outline.parameter !== undefined) {
    const same: boolean =
      chosen?.type === "angle"
        ? (ends.bottom === undefined || chosen.bottom === ends.bottom) &&
          (ends.top === undefined || chosen.top === ends.top)
        : chosen?.type === "root" &&
          inferred.type === "root" &&
          chosen.end === inferred.end &&
          chosen.pole === inferred.pole;
    if (!same)
      return refuse("pole parameter", "$input.parameter", outline.parameter,
        "the explicit source parameter does not match the closing part's pole parameter",
      );
  }
  // A knot outside the parameter's domain has no source parameter.
  if (
    !xs.every((s: number): boolean =>
      containsViewParameter(chosen, s),
    )
  )
    return refuse("outline", "$input.knots", knots, "source parameters do not increase through the source knots");
  const parameters: number[] = xs.map((s: number): number =>
    atViewParameter(chosen, s),
  );
  if (
    !parameters.every(
      (s: number, i: number): boolean => i === 0 || s > parameters[i - 1]!,
    )
  )
    return refuse("outline", "$input.knots", knots, "source parameters do not increase through the source knots");
  // The slope of each interval is the operation that can overflow binary64.
  for (let i: number = 0; i + 1 < parameters.length; i++) {
    const h: number = parameters[i + 1]! - parameters[i]!;
    const rise: number = knots[i + 1]!.value - knots[i]!.value;
    if (
      AutoMovieEngineMath.overflowsBinary64(h) ||
      AutoMovieEngineMath.overflowsBinary64(rise) ||
      AutoMovieEngineMath.overflowsBinary64(rise / h)
    )
      return refuse("outline", `$input.knots[${i}]`, [knots[i], knots[i + 1]],
        `source interval ${i} has unrepresentable cubic derivative coefficients`,
      );
  }
  const spline: IAutoMovieNaturalCubicSpline =
    AutoMovieEngineNaturalSpline.create(
      parameters,
      knots.map((k: IAutoMovieViewPart.IKnot): number => k.value),
    );

  // Detects overflow of this code's own spline solve, not an invalid input.
  if (spline.curvatures.some(AutoMovieEngineMath.overflowsBinary64))
    return refuse("outline", "$input.knots", knots, "source has unrepresentable natural cubic coefficients");
  const requested: boolean =
    outline.range !== undefined ||
    knots.some((k: IAutoMovieViewPart.IKnot): boolean => k.jet !== undefined);
  const hermite: IAutoMovieResult<IAutoMovieViewHermite.ICurve, IAutoMovieGeometryError, null> | undefined =
    requested ? createViewHermite(spline, knots, outline.range) : undefined;
  // An outline without declared jets or range has no Hermite curve to refuse.
  if (hermite !== undefined && !hermite.success)
    return prefix(hermite);
  retainWarnings(hermite?.warnings);
  return {
    success: true,
    ...(warnings.length === 0 ? {} : { warnings }),
    value: {
      knots,
      domain: [xs[0]!, xs[xs.length - 1]!],
      ends: { ...ends },
      parameter: chosen,
      spline,
      ...(hermite === undefined ? {} : { hermite: hermite.value }),
    },
  };

  function refuse(
    contract: IAutoMovieViewOutline.IError["contract"],
    path: string,
    value: unknown,
    reason: string,
  ): IAutoMovieResult.IFailure<null, IAutoMovieViewOutline.IError> {
    return {
      success: false,
      value: null,
      errors: [readViewOutlineError(contract, path, value, reason)],
      ...(warnings.length === 0 ? {} : { warnings }),
    };
  }

  function prefix(
    failed: IAutoMovieResult.IFailure<unknown, IAutoMovieGeometryError>,
  ): IAutoMovieResult.IFailure<null, IAutoMovieViewOutline.IError> {
    retainWarnings(failed.warnings);
    return {
      success: false,
      value: null,
      errors: failed.errors.map(outlineFinding),
      ...(warnings.length === 0 ? {} : { warnings }),
    };
  }

  function retainWarnings(source: readonly IAutoMovieGeometryError[] | undefined): void {
    if (source !== undefined) warnings.push(...source.map(outlineFinding));
  }

  function outlineFinding(error: IAutoMovieGeometryError): IAutoMovieViewOutline.IError {
    return { ...error, contract: "outline" };
  }
}
