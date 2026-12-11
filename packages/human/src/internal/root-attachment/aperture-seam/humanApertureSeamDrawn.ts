import { AutoMovieEngineLoftPoint } from "@automovie/engine";
import type {
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieHumanApertureSeam,
  IAutoMovieHumanApertureSpan,
  IAutoMovieHumanLoftAperture,
  IAutoMovieLoftChain,
} from "@automovie/interface";

import { humanApertureSpanPhaseOf } from "../aperture-span/humanApertureSpanPhaseOf";

/**
 * The trim loop of a slit with its points on the closing line.
 *
 * @param points The trim loop's points on their chains.
 * @param seam The slit's closing line.
 * @param chainOf The chain of a name.
 * @param across The chain beyond an end of a chain, at a phase of its ring, through the ring they share, or null.
 */
export function humanApertureSeamDrawn(
  points: readonly IAutoMovieHumanApertureSpan.IPoint[],
  seam: NonNullable<IAutoMovieHumanLoftAperture["seam"]>,
  chainOf: IAutoMovieHumanApertureSeam.DrawnChainOf,
  across: IAutoMovieHumanApertureSeam.DrawnAcross,
): IAutoMovieResult<IAutoMovieHumanApertureSpan.IPoint[], IAutoMovieGeometryError, null> {
  const n: number = seam.contact.length - 1;
  function line(z: number): number {
    const u: number = Math.min(1, Math.abs(z) / seam.width) * n;
    const i: number = Math.min(n - 1, Math.floor(u));
    return (
      seam.contact[i]! + (u - i) * (seam.contact[i + 1]! - seam.contact[i]!)
    );
  }
  const warnings: IAutoMovieGeometryError[] = [];
  const drawn: IAutoMovieHumanApertureSpan.IPoint[] = [];
  function sample(chain: IAutoMovieLoftChain, s: number, t: number): ReturnType<typeof AutoMovieEngineLoftPoint.point> {
    const result: ReturnType<typeof AutoMovieEngineLoftPoint.point> = AutoMovieEngineLoftPoint.point(chain, s, t);
    if (result.warnings !== undefined) warnings.push(...result.warnings);
    return result;
  }
  for (const p of points) {
      let chain: IAutoMovieLoftChain = chainOf(p.chain);
      let s: number = p.s;
      let t: number = p.t;
      const initial: ReturnType<typeof sample> = sample(chain, s, t);
      if (!initial.success) return { ...initial, warnings };
      const start: typeof initial.value = initial.value;
      const side: number = start[1] >= line(start[2]) ? 1 : -1;
      let crossed: boolean = false;
      for (let k: number = 0; k < STEPS; k++) {
        const y0: number = chain.layers[0]!.y;
        const y1: number = chain.layers[chain.layers.length - 1]!.y;
        const current: ReturnType<typeof sample> = k === 0 ? initial : sample(chain, s, t);
        if (!current.success) return { ...current, warnings };
        const q: typeof current.value = current.value;
        const miss: number = q[1] - (line(q[2]) + side * seam.closed);
        if (Math.abs(miss) < 1e-6) break;
        const h: number = s + STEP <= y1 ? STEP : -STEP;
        const neighbour: ReturnType<typeof sample> = sample(chain, s + h, t);
        if (!neighbour.success) return { ...neighbour, warnings };
        const r: typeof neighbour.value = neighbour.value;
        const rate: number = (r[1] - line(r[2]) - (q[1] - line(q[2]))) / h;
        if (Math.abs(rate) <= 1e-9) break;
        const next: number = s - miss / rate;
        if (next >= y0 && next <= y1) {
          s = next;
          continue;
        }

        // Past the chain's end: on through the ring into the neighbour, once.
        const end: "bottom" | "top" = next > y1 ? "top" : "bottom";
        const ring: number = end === "top" ? y1 : y0;
        const beyond: IAutoMovieLoftChain | null = crossed
          ? null
          : across(chain.name, end, t);
        if (beyond === null) {
          s = ring;
          continue;
        }
        const point: ReturnType<typeof sample> = s === ring ? current : sample(chain, ring, t);
        if (!point.success) return { ...point, warnings };
        const phase: ReturnType<typeof humanApertureSpanPhaseOf> =
          humanApertureSpanPhaseOf(beyond, ring, point.value, t);
        if (phase.warnings !== undefined) warnings.push(...phase.warnings);
        if (!phase.success) return { ...phase, warnings };
        t = phase.value;
        chain = beyond;
        s = ring;
        crossed = true;
      }
      drawn.push({ chain: chain.name, s, t });
  }
  return { success: true, value: drawn, warnings };
}

/**
 * Newton steps of a point's station onto its line.
 */
const STEPS: number = 12;

/**
 * Station step of the height's derivative, mm.
 */
const STEP: number = 0.01;
