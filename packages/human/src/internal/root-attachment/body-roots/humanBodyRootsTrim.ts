import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieHumanBodyRoots,
  IAutoMovieResult,
  IAutoMovieHumanLoftApertureConstruction,
  IAutoMovieLoftChain,
} from "@automovie/interface";

import { humanBodyStripSurface } from "../../body-anatomy/body-strip/humanBodyStripSurface";

/**
 * Chart points of a chain whose surface points project along an
 * opening's forward axis onto each point of its projected outline: the
 * opening's trim loop on that chain. Each point solves the 2 by 2 system
 * of the projection by Newton's method from its neighbour's solution;
 * the first starts from the nearest forward-facing sample of the chain
 * within the margin's height range.
 *
 * @param chain Base chain.
 * @param outline Projected outline of the opening.
 * @param heights World height range of the opening's margin, mm.
 * @returns `[station, phase]` per outline point.
 */
export function humanBodyRootsTrim(
  chain: IAutoMovieLoftChain,
  outline: IAutoMovieHumanLoftApertureConstruction.IOutline,
  heights: IAutoMovieHumanBodyRoots.TrimHeights,
): IAutoMovieResult<IAutoMovieHumanBodyRoots.TrimResult, IAutoMovieGeometryError, null> {
  const warnings: IAutoMovieGeometryError[] = [];
  function dot(a: AutoMovieVector3Tuple, b: AutoMovieVector3Tuple): number {
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  }
  const y0: number = chain.layers[0]!.y;
  const y1: number = chain.layers[chain.layers.length - 1]!.y;
  function project(
    s: number,
    t: number,
  ): IAutoMovieResult<AutoMovieVector3Tuple, IAutoMovieGeometryError, null> {
    const point: ReturnType<typeof humanBodyStripSurface> = humanBodyStripSurface(chain, s, t);
    if (point.warnings !== undefined) warnings.push(...point.warnings);
    if (!point.success) return { ...point, warnings };
    const p: AutoMovieVector3Tuple = point.value;
    return { success: true, value: [
      dot(p, outline.lateral),
      dot(p, outline.up),
      dot(p, outline.forward),
    ] };
  }
  // Starting point: a coarse search over the margin's heights.
  const target0: [number, number] = outline.points[0]!;
  let guess: [number, number] = [(heights[0] + heights[1]) / 2, 0];
  let best: number = Infinity;
  for (
    let s: number = Math.max(y0, heights[0] - 8);
    s <= Math.min(y1, heights[1] + 8);
    s += 0.5
  )
    for (let i: number = 0; i < 512; i++) {
      const t: number = (2 * Math.PI * i) / 512;
      const sample: ReturnType<typeof project> = project(s, t);
      if (!sample.success) return sample;
      const [a, b, f]: AutoMovieVector3Tuple = sample.value;
      // Forward-facing skin only: the opening's own side of the head.
      const d: number = Math.hypot(a - target0[0], b - target0[1]) - 1e-3 * f;
      if (d < best) {
        best = d;
        guess = [s, t];
      }
    }
  const value: IAutoMovieHumanBodyRoots.TrimResult = [];
  for (const target of outline.points) {
    let [s, t]: [number, number] = guess;
    for (let iteration: number = 0; iteration < 30; iteration++) {
      const sample: ReturnType<typeof project> = project(s, t);
      if (!sample.success) return sample;
      const [a, b]: AutoMovieVector3Tuple = sample.value;
      const ra: number = a - target[0];
      const rb: number = b - target[1];
      if (Math.hypot(ra, rb) < 1e-4) break;
      // The station's difference stays inside the chain: one-sided
      // backward at its top layer, where a forward step would leave it.
      const h: number = s + 0.01 <= y1 ? 0.01 : -0.01;
      const station: ReturnType<typeof project> = project(s + h, t);
      if (!station.success) return station;
      const phase: ReturnType<typeof project> = project(s, t + 1e-4);
      if (!phase.success) return phase;
      const ps: AutoMovieVector3Tuple = station.value;
      const pt: AutoMovieVector3Tuple = phase.value;
      const j11: number = (ps[0] - a) / h;
      const j21: number = (ps[1] - b) / h;
      const j12: number = (pt[0] - a) / 1e-4;
      const j22: number = (pt[1] - b) / 1e-4;
      const det: number = j11 * j22 - j12 * j21;
      if (Math.abs(det) < 1e-12) break;
      let ds: number = (-ra * j22 + rb * j12) / det;
      let dt: number = (ra * j21 - rb * j11) / det;
      // Bound the step to a millimetre of skin.
      const length: number = Math.hypot(ds, dt * 50);
      if (length > 1) {
        ds /= length;
        dt /= length;
      }
      s = Math.min(y1, Math.max(y0, s + ds));
      t += dt;
    }
    guess = [s, t];
    value.push(guess);
  }
  return { success: true, value, warnings };
}
