import { readGeometryFailureReason } from "../geometry-result/readGeometryFailureReason";
import type {
  IAutoMovieResult,
  AutoMovieVector3Tuple,
  IAutoMovieLoftContract,
  IAutoMovieSolidSurface,
  IAutoMovieSolidTrim,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import type { AutoMovieEngineSolidTrim } from "../../geometry/AutoMovieEngineSolidTrim";
import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";
import { AutoMovieEngineSplineCurve } from "../../geometry/AutoMovieEngineSplineCurve";
import { solidFootOf } from "../solid-join/solidFootOf";
import { solidRibbonOf } from "../solid-join/solidRibbonOf";
import { solidDomainJet } from "../solid-trace/solidDomainJet";
import { solidIntersectionTraceBeyond } from "../solid-trace/solidIntersectionTraceBeyond";
import { SOLID_TRIM_DENSITY } from "./SOLID_TRIM_DENSITY";
import { solidTrimSelfCrossing } from "./solidTrimSelfCrossing";

/** Point and normalized transverse direction of the trim on its chart. */
interface ITrimDirection {
  u: number;
  v: number;
  du: number;
  dv: number;
}

export function solidTrimCreate(
  surface: IAutoMovieSolidSurface,
  landmarks: readonly Readonly<AutoMovieVector3Tuple>[],
  guesses: readonly AutoMovieEngineSolidTrim.IGuess[],
  tolerance: number,
): IAutoMovieSolidTrim.IResult {
  const producer: string = `solid.trim.${surface.name}`;
  const diagnostics: IAutoMovieLoftContract.IDiagnostic[] = [];
  const warnings: IAutoMovieGeometryError[] = [];
  function fail(
    contract: string,
    detail: string,
    errors?: readonly IAutoMovieGeometryError[],
  ): IAutoMovieSolidTrim.IResult {
    diagnostics.push({ producer, level: 5, contract, detail });
    return {
      trim: null,
      diagnostics,
      ...(errors === undefined ? {} : { errors }),
      ...(warnings.length === 0 ? {} : { warnings }),
    };
  }
  if (landmarks.length < 4 || guesses.length !== landmarks.length)
    return fail(
      "margin landmarks",
      `${landmarks.length} landmarks and ${guesses.length} guesses; at least 4, one guess each`,
    );

  // The feet.
  const feet: [number, number][] = [];
  for (let m: number = 0; m < landmarks.length; m++) {
    const sampled = solidFootOf(
      surface,
      landmarks[m]!,
      [guesses[m]!.station, guesses[m]!.phase],
      tolerance,
    );
    if (sampled.warnings !== undefined) warnings.push(...sampled.warnings);
    if (!sampled.success)
      return fail("landmark foot", `landmark ${m}: ${readGeometryFailureReason(sampled)}`, sampled.errors);
    const foot = sampled.value;
    if (foot === null)
      return fail(
        "landmark foot",
        `no foot for landmark ${m} at ${landmarks[m]!.join(", ")}`,
      );
    const placement: IAutoMovieResult<null, IAutoMovieGeometryError, null> =
      solidIntersectionTraceBeyond(surface, foot.u);
    if (placement.warnings !== undefined) warnings.push(...placement.warnings);
    if (!placement.success)
      return fail(
        "landmark foot",
        `landmark ${m}'s foot lies past the face: ${readGeometryFailureReason(placement)}`,
        placement.errors,
      );
    feet.push([foot.u, foot.v]);
  }
  const loop: number[] = AutoMovieEngineSplineCurve.interpolate(feet);
  const count: number = feet.length;
  function at(t: number): [number, number, number, number] {
    return AutoMovieEngineSplineCurve.evaluate(loop, count, t);
  }

  // The dense polygon the inside test and the crossing check read.
  const polygon: [number, number][] = Array.from(
    { length: count * SOLID_TRIM_DENSITY },
    (_: unknown, i: number): [number, number] => {
      const p: [number, number, number, number] = at(
        (2 * Math.PI * i) / (count * SOLID_TRIM_DENSITY),
      );
      return [p[0], p[1]];
    },
  );
  const crossing: number = solidTrimSelfCrossing(polygon);
  if (crossing >= 0)
    return fail(
      "simple margin",
      `the loop through the landmarks crosses itself at sample ${crossing}`,
    );
  const mean: number =
    polygon.reduce(
      (sum: number, p: [number, number]): number => sum + p[1],
      0,
    ) / polygon.length;

  // `e = G^-1 (-dv, du)` always lies left of the loop's tangent, since
  // `det[c', G^-1 R c'] = (R c')^T G^-1 (R c') > 0` for the positive definite
  // `G^-1`; the opening is on the left of a counter-clockwise loop, so the
  // loop's signed area in the chart turns `e` toward it.
  let area: number = 0;
  for (
    let i: number = 0, j: number = polygon.length - 1;
    i < polygon.length;
    j = i++
  )
    area += polygon[j]![0] * polygon[i]![1] - polygon[i]![0] * polygon[j]![1];
  const turning: number = area > 0 ? 1 : -1;
  function inside(u: number, v: number): boolean {
    // The phase on the branch nearest the loop's mean, as a root loop does.
    const w: number =
      surface.period === undefined
        ? v
        : v + surface.period * Math.round((mean - v) / surface.period);
    let odd: boolean = false;
    for (
      let i: number = 0, j: number = polygon.length - 1;
      i < polygon.length;
      j = i++
    ) {
      const a: [number, number] = polygon[i]!;
      const b: [number, number] = polygon[j]!;
      if (
        a[0] > u !== b[0] > u &&
        w < ((b[1] - a[1]) * (u - a[0])) / (b[0] - a[0]) + a[1]
      )
        odd = !odd;
    }
    return odd;
  }

  // Square to the loop in the first fundamental form, of unit world speed,
  // turned toward the opening; null where the chart degenerates.
  function square(
    t: number,
  ): IAutoMovieResult<ITrimDirection | null, IAutoMovieGeometryError, null> {
    const [u, v, du, dv]: [number, number, number, number] = at(t);
    const sampled = solidDomainJet(surface, u, v);
    if (!sampled.success) return sampled;
    const j = sampled.value;
    if (j === null) return { ...sampled, value: null };
    const E: number = AutoMovieEngineSolidVector.dot(j.u, j.u);
    const F: number = AutoMovieEngineSolidVector.dot(j.u, j.v);
    const G: number = AutoMovieEngineSolidVector.dot(j.v, j.v);
    const e: [number, number] | null = AutoMovieEngineSolidVector.solve2(
      E,
      F,
      F,
      G,
      [-dv, du],
    );
    if (e === null) return { ...sampled, value: null };
    // Rounding can leave a degenerate metric's quadratic form below zero.
    const squared: number =
      E * e[0] * e[0] + 2 * F * e[0] * e[1] + G * e[1] * e[1];
    if (squared <= 0) return { ...sampled, value: null };
    const speed: number = Math.sqrt(squared);
    const k: number = turning / speed;
    return { ...sampled, value: { u, v, du: e[0] * k, dv: e[1] * k } };
  }
  for (let i: number = 0; i < polygon.length; i++) {
    const sampled = square((2 * Math.PI * i) / polygon.length);
    if (sampled.warnings !== undefined) warnings.push(...sampled.warnings);
    if (!sampled.success)
      return fail("regular chart", `sample ${i}: ${readGeometryFailureReason(sampled)}`, sampled.errors);
    if (sampled.value === null)
      return fail(
        "regular chart",
        `the surface's chart degenerates on the loop at sample ${i}`,
      );
  }
  function ribbon(t: number, a: number): ReturnType<typeof solidRibbonOf> {
    // Sampled regularity does not certify the intervals between samples;
    // the existing zero-direction fallback remains an explicit limitation.
    const sampled = square(t);
    if (!sampled.success) return sampled;
    const direction = sampled.value;
    let value: ReturnType<typeof solidRibbonOf>;
    if (direction === null) {
      const [u, v] = at(t);
      value = solidRibbonOf(surface, u, v, 0, 0, a);
    } else {
      value = solidRibbonOf(surface, direction.u, direction.v, direction.du, direction.dv, a);
    }
    return sampled.warnings === undefined
      ? value
      : { ...value, warnings: [...sampled.warnings, ...(value.warnings ?? [])] };
  }

  return {
    trim: { surface: surface.name, loop, feet, at, inside, ribbon },
    diagnostics,
    ...(warnings.length === 0 ? {} : { warnings }),
  };
}
