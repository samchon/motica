import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieLoftChain,
  IAutoMovieLoftSectionNative,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieEngineSplineCurve } from "../../../geometry/AutoMovieEngineSplineCurve";
import { normal } from "../../surface-frame/engineLoftFrame/normal";
import { place } from "../../surface-frame/engineLoftFrame/place";
import { phase as capPhase } from "../engineLoftCapRead/phase";
import { point as reliefPoint } from "../engineLoftReliefCompose/point";
import { phase as sectionPhase } from "../engineLoftSection/phase";
import { admitLayerStation } from "../loftChainSampling/admitLayerStation";
import { readLoftChainCoefficients } from "../loftChainSampling/readLoftChainCoefficients";
import { readLoftChainFrame } from "../loftChainSampling/readLoftChainFrame";
import { readLoftChainLift } from "../loftChainSampling/readLoftChainLift";
import { readLoftChainSection } from "../loftChainSampling/readLoftChainSection";

/** Sampler that combines the section and lift rows whole, once. */
export function whole(
  chain: IAutoMovieLoftChain,
  s: number,
): IAutoMovieResult<IAutoMovieLoftSectionNative.Reader<AutoMovieVector3Tuple>, IAutoMovieGeometryError, null> {
  const cap: ReturnType<typeof capPhase> = capPhase(
    chain,
    s,
  );
  if (!cap.success) return cap;
  const capRead = cap.value;
  if (capRead !== null)
    return { ...cap, value(t: number): IAutoMovieResult<AutoMovieVector3Tuple, IAutoMovieGeometryError, null> {
      const at: ReturnType<typeof capRead> = capRead(t);
      return at.success ? { ...at, value: at.value.p } : at;
    } };
  const admitted: ReturnType<typeof admitLayerStation> = admitLayerStation(chain, s);
  if (!admitted.success) return admitted;
  const source: ReturnType<typeof sectionPhase> = sectionPhase(chain, s);
  if (!source.success) return source;
  const c: number[] | null =
    source.value === null ? readLoftChainCoefficients(chain, s) : null;
  const frame = readLoftChainFrame(chain, s);
  if (!frame.success) return frame;
  const f = frame.value;

  // A lifted section leaves its plane along the frame normal by the
  // spline of its lift values, evaluated as the x block of a section
  // whose z block repeats it.
  const l: number[] | null = readLoftChainLift(chain, s);
  const lifted: number[] | null = l === null ? null : [...l, ...l];
  const n: [number, number, number] = normal(f);

  return { ...source, value(t: number): IAutoMovieResult<AutoMovieVector3Tuple, IAutoMovieGeometryError, null> {
    const at = source.value?.(t);
    if (at?.success === false) return at;
    const p: readonly number[] =
      at === undefined ? readLoftChainSection(chain, c!, t) : at.value.p;
    const q: [number, number, number] = place(f, p[0]!, p[1]!);
    if (lifted !== null) {
      const h: number = AutoMovieEngineSplineCurve.evaluate(
        lifted,
        chain.order,
        t,
      )[0];
      for (let k: number = 0; k < 3; k++) q[k]! += h * n[k]!;
    }
    const relieved: ReturnType<typeof reliefPoint> = reliefPoint(q, chain.reliefs ?? [], s, t);
    return relieved.success ? { ...relieved, value: q } : relieved;
  } };
}
