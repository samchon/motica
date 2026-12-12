import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";
import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { solidDomainContains } from "../solid-trace/solidDomainContains";
import { solidDomainJet } from "../solid-trace/solidDomainJet";

export function solidRailSolveSection(
  surface: IAutoMovieSolidSurface,
  start: readonly [number, number],
  from: Readonly<AutoMovieVector3Tuple>,
  m: Readonly<AutoMovieVector3Tuple>,
  width: number,
  steps: number,
  rounding: number,
): IAutoMovieResult<[number, number] | null, IAutoMovieGeometryError, null> {
  if (AutoMovieEngineSolidVector.norm(m) <= 0)
    return refuseGeometry("construction", "The supplied normal cannot define a section plane.", {
      path: "$input.normal",
      value: [...m],
      expected: "A nonzero section-plane normal.",
      fix: "Supply a nonzero normal to the requested section plane.",
    });
  const warnings: IAutoMovieGeometryError[] = [];
  /** Return the settled chart with the warnings from its jet reads. */
  function settled(
    value: [number, number] | null,
  ): IAutoMovieResult.ISuccess<[number, number] | null, IAutoMovieGeometryError> {
    return warnings.length === 0
      ? { success: true, value }
      : { success: true, value, warnings };
  }
  const scale: number = width + AutoMovieEngineSolidVector.norm(from);
  let x: [number, number] = [start[0], start[1]];
  for (let step: number = 0; step < steps; step++) {
    const sampled = solidDomainJet(surface, x[0], x[1]);
    if (sampled.warnings !== undefined) warnings.push(...sampled.warnings);
    if (!sampled.success)
      return warnings.length === 0 ? sampled : { ...sampled, warnings };
    const j = sampled.value;
    if (j === null) return settled(null);
    const r: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.sub(j.p, from);
    const f1: number = AutoMovieEngineSolidVector.dot(r, m);
    const f2: number = AutoMovieEngineSolidVector.dot(r, r) - width * width;
    const done: boolean =
      Math.abs(f1) <= rounding * scale &&
      Math.abs(f2) <= 2 * width * rounding * scale;
    const dx: [number, number] | null = AutoMovieEngineSolidVector.solve2(
      AutoMovieEngineSolidVector.dot(j.u, m),
      AutoMovieEngineSolidVector.dot(j.v, m),
      2 * AutoMovieEngineSolidVector.dot(r, j.u),
      2 * AutoMovieEngineSolidVector.dot(r, j.v),
      [-f1, -f2],
    );
    if (dx === null) return settled(null);
    let k: number = 1;
    let trial: number = 0;
    while (
      !solidDomainContains(surface, x[0] + k * dx[0]) &&
      trial++ < 20
    )
      k /= 2;
    if (!solidDomainContains(surface, x[0] + k * dx[0])) return settled(null);
    x = [x[0] + k * dx[0], x[1] + k * dx[1]];
    if (done) return settled(x);
  }
  return settled(null);
}
