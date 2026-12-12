import type {
  IAutoMovieGeometryError,
  IAutoMovieLoftChain,
  IAutoMovieLoftPhaseReading,
  IAutoMovieResult,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { AutoMovieEngineSplineCurve } from "../../../geometry/AutoMovieEngineSplineCurve";
import { normal } from "../../surface-frame/engineLoftFrame/normal";
import { place } from "../../surface-frame/engineLoftFrame/place";
import { phase as capPhase } from "../engineLoftCapRead/phase";
import { phase as reliefPhase } from "../engineLoftReliefCompose/phase";
import { phase as sectionPhase } from "../engineLoftSection/phase";
import { readLoftChainCoefficients } from "../loftChainSampling/readLoftChainCoefficients";
import { readLoftChainFrame } from "../loftChainSampling/readLoftChainFrame";
import { admitLayerStation } from "../loftChainSampling/admitLayerStation";
import { readLoftChainLift } from "../loftChainSampling/readLoftChainLift";
import type { IPhaseSamplerLocal } from "./IPhaseSamplerLocal";
import { legacyPhase } from "./legacyPhase";

/**
 * Prepare a reader of a section's point and phase tangent at a station.
 *
 * A solid surface, a cap, a native section or the coefficient basis answers, in
 * that order.
 */
export function phaseSampler(
  chain: IAutoMovieLoftChain,
  s: number,
): IAutoMovieLoftChain.IPhaseSamplerResult {
  if (chain.solid !== undefined) {
    const admitted: ReturnType<typeof admitLayerStation> = admitLayerStation(chain, s);
    if (!admitted.success) return admitted;
    const surface: IAutoMovieSolidSurface = chain.solid.surface;
    return { success: true, value(t: number): IAutoMovieResult<IAutoMovieLoftPhaseReading, IAutoMovieGeometryError, null> {
      const j: ReturnType<typeof surface.jet> = surface.jet(s, t);
      return j.success ? { ...j, value: { p: j.value.p, t: j.value.v } } : j;
    } };
  }
  const cap: ReturnType<typeof capPhase> = capPhase(
    chain,
    s,
  );
  if (!cap.success) return cap;
  if (cap.value !== null) return { ...cap, value: cap.value };
  const admitted: ReturnType<typeof admitLayerStation> = admitLayerStation(chain, s);
  if (!admitted.success) return admitted;
  const source: ReturnType<typeof sectionPhase> =
    sectionPhase(chain, s);
  if (!source.success) return source;
  const c: number[] | null =
    source.value === null ? readLoftChainCoefficients(chain, s) : null;
  const frame = readLoftChainFrame(chain, s);
  if (!frame.success) return frame;
  const f = frame.value;
  const n: [number, number, number] = normal(f);
  const l: number[] | null = readLoftChainLift(chain, s);
  const lifted: number[] | null = l === null ? null : [...l, ...l];
  return { ...source, value(t: number): IAutoMovieResult<IAutoMovieLoftPhaseReading, IAutoMovieGeometryError, null> {
    const at = source.value?.(t);
    if (at?.success === false) return at;
    const local: IPhaseSamplerLocal =
      at === undefined ? legacyPhase(chain, c!, t) : at.value;
    const p: [number, number, number] = place(f, local.p[0]!, local.p[1]!);
    const dt: [number, number, number] = [0, 0, 0];
    for (let k: number = 0; k < 3; k++)
      dt[k] = f.u[k]! * local.t[0]! + f.v[k]! * local.t[1]!;
    if (lifted !== null) {
      const h: [number, number, number, number] = AutoMovieEngineSplineCurve.evaluate(
        lifted,
        chain.order,
        t,
      );
      for (let k: number = 0; k < 3; k++) {
        p[k]! += h[0] * n[k]!;
        dt[k]! += h[2] * n[k]!;
      }
    }
    const relieved: ReturnType<typeof reliefPhase> = reliefPhase({ p, t: dt }, chain.reliefs ?? [], s, t);
    return relieved.success ? { ...relieved, value: { p, t: dt } } : relieved;
  } };
}
