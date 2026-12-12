import {
  AutoMovieEngineLoftPoint,
  AutoMovieEngineSolidVector,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieHumanWebCrests,
  IAutoMovieLoftChain,
  IAutoMovieResult,
} from "@automovie/interface";

import { HUMAN_WEB_CURVE_H } from "./HUMAN_WEB_CURVE_H";
import type { IHumanWebSection } from "./IHumanWebSection";
import { humanWebCurveLeaving } from "./humanWebCurveLeaving";

/** Prepare one-sided section probes for a web leaving a parent or entering a child. */
export function prepareHumanWebSection(
  chain: IAutoMovieLoftChain,
  station: number,
  down: boolean,
  sense: -1 | 1,
): IAutoMovieResult<IHumanWebSection, IAutoMovieGeometryError, null> {
  const h: number = (down ? -sense : sense) * HUMAN_WEB_CURVE_H;
  const on: ReturnType<typeof AutoMovieEngineLoftPoint.sampler> =
    AutoMovieEngineLoftPoint.sampler(chain, station);
  if (!on.success) return on;
  const inner: ReturnType<typeof AutoMovieEngineLoftPoint.sampler> = AutoMovieEngineLoftPoint.sampler(chain, station + h);
  const warnings: IAutoMovieGeometryError[] = [...(on.warnings ?? []), ...(inner.warnings ?? [])];
  if (!inner.success) return { ...inner, warnings };
  const deep: ReturnType<typeof AutoMovieEngineLoftPoint.sampler> = AutoMovieEngineLoftPoint.sampler(chain, station + 2 * h);
  if (deep.warnings !== undefined) warnings.push(...deep.warnings);
  if (!deep.success) return { ...deep, warnings };
  const point: IHumanWebSection["point"] = on.value;
  const inside: IHumanWebSection["point"] = inner.value;
  const beyond: IHumanWebSection["point"] = deep.value;
  function read(t: number, jet: true): ReturnType<IHumanWebSection["sample"]>;
  function read(t: number, jet: false): ReturnType<IHumanWebSection["tangent"]>;
  function read(t: number, jet: boolean): ReturnType<IHumanWebSection["tangent"]> | ReturnType<IHumanWebSection["sample"]> {
    const a: ReturnType<typeof point> = point(t);
    if (!a.success) return a;
    const b: ReturnType<typeof inside> = inside(t);
    const findings: IAutoMovieGeometryError[] = [...(a.warnings ?? []), ...(b.warnings ?? [])];
    if (!b.success) return { ...b, warnings: findings };
    const direction: AutoMovieVector3Tuple = AutoMovieEngineVector3.normalizeTuple(
      sense === -1
        ? AutoMovieEngineSolidVector.sub(a.value, b.value)
        : AutoMovieEngineSolidVector.sub(b.value, a.value),
    );
    const tangent: IAutoMovieHumanWebCrests.ITangent = { point: a.value, direction };
    if (!jet) return { success: true, value: tangent, warnings: findings };
    const c: ReturnType<typeof beyond> = beyond(t);
    if (c.warnings !== undefined) findings.push(...c.warnings);
    if (!c.success) return { ...c, warnings: findings };
    const value: IAutoMovieHumanWebCrests.ISample = {
      ...tangent,
      jet: humanWebCurveLeaving(a.value, b.value, c.value, sense),
    };
    return { success: true, value, warnings: findings };
  }
  return {
    success: true,
    warnings,
    value: {
      point,
      tangent: (t: number): ReturnType<IHumanWebSection["tangent"]> => read(t, false),
      sample: (t: number): ReturnType<IHumanWebSection["sample"]> => read(t, true),
    },
  };
}
