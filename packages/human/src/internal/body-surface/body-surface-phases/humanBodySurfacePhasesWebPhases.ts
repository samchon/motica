import { humanCalibratedSection } from "../../result/humanCalibratedSection";
import { AutoMovieEngineLoftPoint } from "@automovie/engine";
import type {
  IAutoMovieHumanSurfaceContext,
  IAutoMovieLoftChain,
} from "@automovie/interface";

import { HUMAN_BODY_SURFACE_PHASES_WEB_REFINE } from "./HUMAN_BODY_SURFACE_PHASES_WEB_REFINE";

/**
 * Phases a parent's ring takes about the pinches of its webs: at distances
 * along the ring growing as the square of their count, `WEB_REFINE k^2` of
 * the web's margin radius, up to the ring's own spacing. A web's columns
 * cross its crest's row at the square root of that distance
 * ({@link AutoMovieHumanBodyWeb}), so they pass the crest at even steps
 * instead of leaving cells there as wide as the ring's spacing.
 */
export function humanBodySurfacePhasesWebPhases(
  context: IAutoMovieHumanSurfaceContext,
  target: IAutoMovieLoftChain,
  spacing: number,
): number[] {
  const out: number[] = [];
  for (const event of context.events) {
    if (event.parent !== target.name || event.web !== true) continue;
    const s: number =
      event.direction === "down"
        ? target.layers[0]!.y
        : target.layers[target.layers.length - 1]!.y;
    const at: (t: number) => [number, number, number] =
      humanCalibratedSection(AutoMovieEngineLoftPoint.sampler(target, s));
    const pairs: Map<string, [number, number]> = new Map();
    for (const split of event.splits)
      split.arcs.forEach((arc: [number, number], k: number): void => {
        const next: [number, number] =
          split.arcs[(k + 1) % split.arcs.length]!;
        const a: number = arc[1];
        const b: number = next[0];
        pairs.set([Math.min(a, b), Math.max(a, b)].join(":"), [a, b]);
      });
    for (const [a, b] of pairs.values()) {
      const A: [number, number, number] = at(a);
      const B: [number, number, number] = at(b);
      const rho: number =
        Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]) / 2;
      for (const t of [a, b]) {
        const p: [number, number, number] = at(t - 1e-4);
        const q: [number, number, number] = at(t + 1e-4);
        const speed: number =
          Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / 2e-4;
        for (let k: number = 1; ; k++) {
          const d: number = HUMAN_BODY_SURFACE_PHASES_WEB_REFINE * k * k * rho;
          if (d > 0.75 * spacing * speed) break;
          for (const sign of [-1, 1]) {
            const u: number = t + (sign * d) / speed;
            out.push(((u % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI));
          }
        }
      }
    }
  }
  return out;
}
