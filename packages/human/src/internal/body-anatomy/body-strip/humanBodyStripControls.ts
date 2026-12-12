import {
  AutoMovieEngineSolidVector,
  AutoMovieEngineSplineCurve,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieHumanBodyStrip,
  IAutoMovieHumanSurfaceAppendage,
  IAutoMovieLoftChain,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanLimbFrameUnit } from "../../kinematics/limb-frame/humanLimbFrameUnit";
import { humanSeamAdopt } from "../../seam/seam/humanSeamAdopt";

import { humanBodyStripColumn } from "./humanBodyStripColumn";
import { humanBodyStripBlend } from "./humanBodyStripBlend";
import { humanBodyStripVector } from "./humanBodyStripVector";

/**
 * Control rows of the strip's column at ring phase u, from the appendage
 * (first) to the base (last).
 *
 * @param base Base chain.
 * @param appendage Appendage chain.
 * @param root Root description, its reach and interior rows.
 * @param u Ring phase and loop parameter, radians.
 * @param sense Turning sense of the loop in the (phase, station) plane.
 */
export function humanBodyStripControls(
  base: IAutoMovieLoftChain,
  appendage: IAutoMovieLoftChain,
  root: IAutoMovieHumanSurfaceAppendage,
  u: number,
  sense: number,
): IAutoMovieResult<AutoMovieVector3Tuple[], IAutoMovieGeometryError, null> {
  const warnings: IAutoMovieGeometryError[] = [];
  const centre: ReturnType<typeof humanBodyStripColumn> = humanBodyStripColumn(
    base,
    appendage,
    root,
    u,
    sense,
  );
  if (centre.warnings !== undefined) warnings.push(...centre.warnings);
  if (!centre.success) return { ...centre, warnings };
  const c: IAutoMovieHumanBodyStrip.IColumn = centre.value;
  const rows: number[][] = root.rows ?? [];
  const n: number = 6 + rows.length;
  const h: number = 1 / (n - 3);
  const out: AutoMovieVector3Tuple[] = new Array<AutoMovieVector3Tuple>(n);

  // Edge rows from the clamped B-spline's end derivatives.
  // Each edge's arclength jet, copied at the edge speed l (rule J1).
  const [, firstFrom, secondFrom]: ReturnType<typeof humanSeamAdopt> = humanSeamAdopt(
    { point: c.A, tangent: c.a1, curvature: c.a2 },
    c.l,
  );
  const [, firstTo, secondTo]: ReturnType<typeof humanSeamAdopt> = humanSeamAdopt(
    { point: c.C, tangent: c.c1, curvature: c.c2 },
    c.l,
  );
  const a1: ReturnType<typeof humanBodyStripVector> = humanBodyStripVector(firstFrom);
  const a2: ReturnType<typeof humanBodyStripVector> = humanBodyStripVector(secondFrom);
  const c1: ReturnType<typeof humanBodyStripVector> = humanBodyStripVector(firstTo);
  const c2: ReturnType<typeof humanBodyStripVector> = humanBodyStripVector(secondTo);
  out[0] = c.A;
  out[1] = AutoMovieEngineSolidVector.sum(c.A, AutoMovieEngineSolidVector.scale(a1, h / 3));
  out[2] = AutoMovieEngineSolidVector.sum(c.A, AutoMovieEngineSolidVector.scale(a1, h), AutoMovieEngineSolidVector.scale(a2, (h * h) / 3));
  out[n - 1] = c.C;
  out[n - 2] = AutoMovieEngineSolidVector.sum(c.C, AutoMovieEngineSolidVector.scale(c1, -h / 3));
  out[n - 3] = AutoMovieEngineSolidVector.sum(c.C, AutoMovieEngineSolidVector.scale(c1, -h), AutoMovieEngineSolidVector.scale(c2, (h * h) / 3));

  // Interior rows: the blend at each row's Greville abscissa, offset in
  // the blend's frame there; the tangent along the ring is the difference
  // of the blends of the neighbouring columns.
  if (rows.length > 0) {
    const delta: number = 1e-4;
    const before: ReturnType<typeof humanBodyStripColumn> = humanBodyStripColumn(
      base,
      appendage,
      root,
      u - delta,
      sense,
    );
    if (before.warnings !== undefined) warnings.push(...before.warnings);
    if (!before.success) return { ...before, warnings };
    const after: ReturnType<typeof humanBodyStripColumn> = humanBodyStripColumn(
      base,
      appendage,
      root,
      u + delta,
      sense,
    );
    if (after.warnings !== undefined) warnings.push(...after.warnings);
    if (!after.success) return { ...after, warnings };
    const low: IAutoMovieHumanBodyStrip.IColumn = before.value;
    const high: IAutoMovieHumanBodyStrip.IColumn = after.value;
    rows.forEach((row: number[], r: number): void => {
      const i: number = 3 + r;
      function knot(j: number): number {
        return Math.min(1, Math.max(0, (j - 3) * h));
      }
      const xi: number = (knot(i + 1) + knot(i + 2) + knot(i + 3)) / 3;
      const e1: AutoMovieVector3Tuple = humanLimbFrameUnit(
        AutoMovieEngineSolidVector.sum(humanBodyStripBlend(high, xi, 0), AutoMovieEngineSolidVector.scale(humanBodyStripBlend(low, xi, 0), -1)),
      );
      const normal: AutoMovieVector3Tuple = humanLimbFrameUnit(AutoMovieEngineSolidVector.cross(e1, humanBodyStripBlend(c, xi, 1)));
      const e3: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.cross(e1, normal);
      const M: number = row.length / 3;
      const ab: ReturnType<typeof AutoMovieEngineSplineCurve.evaluate> =
        AutoMovieEngineSplineCurve.evaluate(row.slice(0, 2 * M), M, u);
      const cc: number = AutoMovieEngineSplineCurve.evaluate(
        [...row.slice(2 * M), ...row.slice(2 * M)],
        M,
        u,
      )[0];
      out[i] = AutoMovieEngineSolidVector.sum(
        humanBodyStripBlend(c, xi, 0),
        AutoMovieEngineSolidVector.scale(e1, ab[0]),
        AutoMovieEngineSolidVector.scale(normal, ab[1]),
        AutoMovieEngineSolidVector.scale(e3, cc),
      );
    });
  }
  return { success: true, warnings, value: out };
}
