import { AutoMovieEngineViewOutline } from "@automovie/engine";
import type {
  IAutoMovieHumanHeadNeckCurves,
  IAutoMovieHumanHeadNeckScalars,
  IAutoMovieViewOutline,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { humanHeadNeckScalarsAxis } from "./humanHeadNeckScalarsAxis";
import { humanResultReason } from "../../result/humanResultReason";

/** Author common controls before the radius-dependent side-site/height trial; no external anterior-support estimate constrains front X. */
export function humanHeadNeckScalarsCreate(
  input: IAutoMovieHumanHeadNeckCurves.IInputs,
  first: number,
  lower: number,
  upper: number,
): IAutoMovieHumanHeadNeckScalars.IOutput {
  const r: number = input.neck.radius;
  const affine: IAutoMovieHumanHeadNeckScalars.IAxis = humanHeadNeckScalarsAxis(
    input.neck,
  );
  const m: number = affine.first[0];

  const axisSpan: number = input.crown - first;

  // The same adopted axis continues below the normal band. Its slope is
  // a documented pose proxy, not a posterior skin or front-point tape.
  // Both source consumers read this declaration before either is lofted.
  const centre: IAutoMovieViewPart.IOutline = {
    knots: [
      {
        site: "neck.origin.bottom",
        station: first,
        value: affine.point(first)[0],
        jet: { first: m * axisSpan, second: 0 },
      },
      {
        site: "base.front",
        station: input.base.suprasternaleHeight,
        value: affine.point(input.base.suprasternaleHeight)[0],
        jet: { first: m * axisSpan, second: 0 },
      },
      {
        site: "neck.cylinder.lower",
        station: lower,
        value: affine.point(lower)[0],
        jet: { first: m * axisSpan, second: 0 },
      },
      {
        site: "neck.cylinder.upper",
        station: upper,
        value: affine.point(upper)[0],
        jet: { first: m * axisSpan, second: 0 },
      },
      {
        site: "tragion",
        station: input.tragion,
        value: input.cranialCentre,
        jet: { first: 0, second: 0 },
      },
      {
        site: "vertex",
        station: input.crown,
        value: input.cranialCentre,
        jet: { first: 0, second: 0 },
      },
    ].filter(
      (
        knot: IAutoMovieViewPart.IKnot,
        i: number,
        rows: IAutoMovieViewPart.IKnot[],
      ): boolean => i === 0 || knot.station !== rows[i - 1]!.station,
    ),
  };
  const clock: number = input.base.girth;
  function radius(
    base: number,
    normal: number = r,
  ): IAutoMovieViewPart.IOutline {
    const rows: [string, number, number][] = [
      ["neck.radius.bottom", first, base],
      ["base.front", input.base.suprasternaleHeight, base],
      ["neck.cylinder.lower", lower, normal],
      ["neck.cylinder.upper", upper, normal],
    ];
    return {
      parameter: { type: "root", end: "top", pole: input.crown },
      knots: rows
        .filter(
          (entry: [string, number, number], i: number): boolean =>
            i === 0 || entry[1] !== rows[i - 1]![1],
        )
        .map(
          ([site, station, value]: [
            string,
            number,
            number,
          ]): IAutoMovieViewPart.IKnot => ({
            site,
            station,
            value,
            jet: { first: 0, second: 0 },
          }),
        ),
    };
  }

  // The authored zero jets and fixed parameter make every radius value

  // linear in the two original knot ordinates: C(y) + base * B(y).

  // These are declared knot bases, not sampled or fitted completed curves.
  const constant: IAutoMovieViewOutline.IOutline = prepare(radius(0, r));
  const basis: IAutoMovieViewOutline.IOutline = prepare(radius(1, 0));

  return {
    radius,
    centre,
    preparedCentre: prepare(centre),
    clock,
    constant,
    basis,
  };
}

/**
 * Prepare only the authored scalar; admission failure is not a replacement source.
 */
function prepare(
  outline: IAutoMovieViewPart.IOutline,
): IAutoMovieViewOutline.IOutline {
  const preparedResult: IAutoMovieViewOutline.IResult =
    AutoMovieEngineViewOutline.create(outline);
  if (!preparedResult.success)
    throw new Error("Neck original source: " + humanResultReason(preparedResult));
  return preparedResult.value;
}
