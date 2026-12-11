import {
  AutoMovieEngineSolidVector,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieHumanBodyStrip,
  IAutoMovieLoftChain,
  IAutoMovieLoftSurfaceJet,
  IAutoMovieResult,
} from "@automovie/interface";

import { HumanBodyStripH } from "./HumanBodyStripH";
import { humanBodyStripArc } from "./humanBodyStripArc";
import { humanBodyStripJet } from "./humanBodyStripJet";
import { humanBodyStripSurface } from "./humanBodyStripSurface";

/**
 * First and second derivatives of a chain along the chart direction
 * `(dt, ds)` (phase, station) at a chart point, by arc length: from its
 * jet where the chain carries one, otherwise from differences of its
 * points over about {@link H} mm.
 */
export function humanBodyStripAcross(
  chain: IAutoMovieLoftChain,
  s: number,
  t: number,
  dt: number,
  ds: number,
  prepared?: IAutoMovieLoftSurfaceJet | null,
): IAutoMovieResult<IAutoMovieHumanBodyStrip.IAcross, IAutoMovieGeometryError, null> {
  const warnings: IAutoMovieGeometryError[] = [];
  const sampled: IAutoMovieResult<IAutoMovieLoftSurfaceJet | null, IAutoMovieGeometryError, null> =
    prepared === undefined
      ? humanBodyStripJet(chain, s, t)
      : { success: true, value: prepared };
  if (sampled.warnings !== undefined) warnings.push(...sampled.warnings);
  if (!sampled.success) return { ...sampled, warnings };
  const j: IAutoMovieLoftSurfaceJet | null = sampled.value;
  if (j !== null) {
    const value: ReturnType<typeof humanBodyStripArc> = humanBodyStripArc(
      AutoMovieEngineSolidVector.sum(
        AutoMovieEngineSolidVector.scale(j.s, ds),
        AutoMovieEngineSolidVector.scale(j.t, dt),
      ),
      AutoMovieEngineSolidVector.sum(
        AutoMovieEngineSolidVector.scale(j.ss, ds * ds),
        AutoMovieEngineSolidVector.scale(j.st, 2 * ds * dt),
        AutoMovieEngineSolidVector.scale(j.tt, dt * dt),
      ),
    );
    return { success: true, warnings, value };
  }
  const offset: ReturnType<typeof humanBodyStripSurface> = humanBodyStripSurface(chain, s + ds * 1e-4, t + dt * 1e-4);
  if (offset.warnings !== undefined) warnings.push(...offset.warnings);
  if (!offset.success) return { ...offset, warnings };
  const centre: ReturnType<typeof humanBodyStripSurface> = humanBodyStripSurface(chain, s, t);
  if (centre.warnings !== undefined) warnings.push(...centre.warnings);
  if (!centre.success) return { ...centre, warnings };
  const probe: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.sum(
    offset.value,
    AutoMovieEngineSolidVector.scale(centre.value, -1),
  );
  const step: number = HumanBodyStripH / (Math.hypot(...probe) / 1e-4 || 1);
  function q(e: number): ReturnType<typeof humanBodyStripSurface> {
    return humanBodyStripSurface(chain, s + ds * step * e, t + dt * step * e);
  }
  const before: ReturnType<typeof q> = q(-1);
  if (before.warnings !== undefined) warnings.push(...before.warnings);
  if (!before.success) return { ...before, warnings };
  const after: ReturnType<typeof q> = q(1);
  if (after.warnings !== undefined) warnings.push(...after.warnings);
  if (!after.success) return { ...after, warnings };
  const p: AutoMovieVector3Tuple = after.value;
  const c: AutoMovieVector3Tuple = centre.value;
  const m: AutoMovieVector3Tuple = before.value;
  const value: ReturnType<typeof humanBodyStripArc> = humanBodyStripArc(
    AutoMovieEngineSolidVector.scale(
      AutoMovieEngineSolidVector.sum(p, AutoMovieEngineSolidVector.scale(m, -1)),
      1 / (2 * HumanBodyStripH),
    ),
    AutoMovieEngineSolidVector.scale(
      AutoMovieEngineSolidVector.sum(
        p,
        AutoMovieEngineSolidVector.scale(c, -2),
        m,
      ),
      1 / (HumanBodyStripH * HumanBodyStripH),
    ),
  );
  return { success: true, warnings, value };
}
