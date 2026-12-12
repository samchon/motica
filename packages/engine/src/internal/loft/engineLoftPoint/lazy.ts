import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieLoftChain,
  IAutoMovieLoftCoefficientSource,
  IAutoMovieLoftSectionNative,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieEngineSplineCurve } from "../../../geometry/AutoMovieEngineSplineCurve";
import { AutoMovieEngineStationHermite } from "../../../geometry/AutoMovieEngineStationHermite";
import { normal } from "../../surface-frame/engineLoftFrame/normal";
import { place } from "../../surface-frame/engineLoftFrame/place";
import { controls } from "../engineLoftCoefficientSource/controls";
import { weights as coefficientWeights } from "../engineLoftCoefficientSource/weights";
import { point as reliefPoint } from "../engineLoftReliefCompose/point";
import { admitLayerStation } from "../loftChainSampling/admitLayerStation";
import { readLoftChainFrame } from "../loftChainSampling/readLoftChainFrame";
import { readLoftChainLayerBracket } from "../loftChainSampling/readLoftChainLayerBracket";
import type { Entry } from "./Entry";
import type { Pick } from "./Pick";

/**
 * Spline sampler that combines only the controls a phase reads.
 *
 * A uniform cubic B-spline reads four controls per coordinate, so a search
 * meeting a new station pays for those few. Each control is the same Hermite
 * combination the whole-row readers write, so the points are bit-identical.
 */
export function lazy(
  chain: IAutoMovieLoftChain,
  s: number,
): IAutoMovieResult<IAutoMovieLoftSectionNative.Reader<AutoMovieVector3Tuple>, IAutoMovieGeometryError, null> {
  const admitted = admitLayerStation(chain, s);
  if (!admitted.success) return admitted;
  const layers: readonly IAutoMovieLoftChain.ILayer[] = chain.layers;
  const bracket = readLoftChainLayerBracket(chain, s);
  const [lo, hi] = bracket;
  const a: IAutoMovieLoftChain.ILayer = layers[lo]!;
  const b: IAutoMovieLoftChain.ILayer = layers[hi]!;
  const H: number = b.y - a.y;
  const u: number = Math.min(1, Math.max(0, (s - a.y) / H));
  const frame = readLoftChainFrame(chain, s, bracket);
  if (!frame.success) return frame;
  const f = frame.value;
  const n: [number, number, number] = normal(f);
  const N: number = chain.order;

  // One entry of the row, as `hermite` combines it.
  const entry: Entry = (
    av: (k: number) => number,
    am: (k: number) => number,
    ac: readonly number[] | undefined,
    bv: (k: number) => number,
    bm: (k: number) => number,
    bc: readonly number[] | undefined,
  ): ((k: number) => number) => {
    if (ac !== undefined && bc !== undefined) {
      const w: number[] = AutoMovieEngineStationHermite.weights(u, H, 0, true);
      return (k: number): number =>
        w[0]! * av(k) +
        w[1]! * am(k) +
        w[2]! * ac[k]! +
        w[3]! * bc[k]! +
        w[4]! * bm(k) +
        w[5]! * bv(k);
    }
    const h00: number = 2 * u ** 3 - 3 * u ** 2 + 1;
    const h10: number = u ** 3 - 2 * u ** 2 + u;
    const h01: number = -2 * u ** 3 + 3 * u ** 2;
    const h11: number = u ** 3 - u ** 2;
    return (k: number): number =>
      h00 * av(k) + h10 * H * am(k) + h01 * bv(k) + h11 * H * bm(k);
  };
  const source: IAutoMovieLoftCoefficientSource.IControls | null = controls(
    chain,
    s,
  );
  const weights: readonly number[] | undefined =
    source === null ? undefined : coefficientWeights(source, 0);
  const section: Pick =
    source === null
      ? entry(
          (k: number): number => a.coefficients[k]!,
          (k: number): number => a.slopes[k]!,
          a.curvatures,
          (k: number): number => b.coefficients[k]!,
          (k: number): number => b.slopes[k]!,
          b.curvatures,
        )
      : (k: number): number =>
          AutoMovieEngineStationHermite.component(
            source.a,
            source.b,
            weights!,
            k,
          );
  const lifting: ((k: number) => number) | null = !layers.some(
    (l: IAutoMovieLoftChain.ILayer): boolean => l.lift !== undefined,
  )
    ? null
    : entry(
        (k: number): number => (a.lift !== undefined ? a.lift[k]! : 0),
        (k: number): number => (a.lift !== undefined ? a.liftSlopes![k]! : 0),
        a.liftCurvatures,
        (k: number): number => (b.lift !== undefined ? b.lift[k]! : 0),
        (k: number): number => (b.lift !== undefined ? b.liftSlopes![k]! : 0),
        b.liftCurvatures,
      );

  // The row and the doubled lift, filled where a phase reads them.
  const c: number[] = new Array<number>(2 * N);
  const lifted: number[] | null =
    lifting === null ? null : new Array<number>(2 * N);
  const filled: Uint8Array = new Uint8Array(N);
  function fill(j: number): void {
    if (filled[j] === 1) return;
    c[j] = section(j);
    c[N + j] = section(N + j);
    if (lifted !== null) {
      const h: number = lifting!(j);
      lifted[j] = h;
      lifted[N + j] = h;
    }
    filled[j] = 1;
  }
  const value = (t: number): IAutoMovieResult<AutoMovieVector3Tuple, IAutoMovieGeometryError, null> => {
    // The four controls `evaluatePeriodicBSpline` reads at t.
    const i: number = Math.min(
      N - 1,
      Math.floor(((((t / (2 * Math.PI)) % 1) + 1) % 1) * N),
    );
    for (let d: number = -1; d <= 2; d++) fill((i + d + N) % N);
    const p: [number, number, number, number] = AutoMovieEngineSplineCurve.evaluate(
      c,
      N,
      t,
    );
    const q: [number, number, number] = place(f, p[0], p[1]);
    if (lifted !== null) {
      const h: number = AutoMovieEngineSplineCurve.evaluate(lifted, N, t)[0];
      for (let k: number = 0; k < 3; k++) q[k]! += h * n[k]!;
    }
    const relieved: ReturnType<typeof reliefPoint> = reliefPoint(q, chain.reliefs ?? [], s, t);
    return relieved.success ? { ...relieved, value: q } : relieved;
  };
  return { ...frame, value };
}
