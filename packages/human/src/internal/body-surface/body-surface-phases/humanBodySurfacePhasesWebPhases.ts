import { AutoMovieEngineLoftPoint } from "@automovie/engine";
import type {
  IAutoMovieGeometryError,
  IAutoMovieResult,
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
): IAutoMovieResult<number[], IAutoMovieGeometryError, null> {
  const warnings: IAutoMovieGeometryError[] = [];
  const out: number[] = [];
  for (const event of context.events) {
    if (event.parent !== target.name || event.web !== true) continue;
    const s: number =
      event.direction === "down"
        ? target.layers[0]!.y
        : target.layers[target.layers.length - 1]!.y;
    const section: ReturnType<typeof AutoMovieEngineLoftPoint.sampler> = AutoMovieEngineLoftPoint.sampler(target, s);
    if (section.warnings !== undefined) warnings.push(...section.warnings);
    if (!section.success) return { ...section, warnings };
    const at: typeof section.value = section.value;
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
      const readA: ReturnType<typeof at> = at(a);
      if (readA.warnings !== undefined) warnings.push(...readA.warnings);
      if (!readA.success) return { ...readA, warnings };
      const A: [number, number, number] = readA.value;
      const readB: ReturnType<typeof at> = at(b);
      if (readB.warnings !== undefined) warnings.push(...readB.warnings);
      if (!readB.success) return { ...readB, warnings };
      const B: [number, number, number] = readB.value;
      const rho: number =
        Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]) / 2;
      for (const t of [a, b]) {
        const before: ReturnType<typeof at> = at(t - 1e-4);
        if (before.warnings !== undefined) warnings.push(...before.warnings);
        if (!before.success) return { ...before, warnings };
        const p: [number, number, number] = before.value;
        const after: ReturnType<typeof at> = at(t + 1e-4);
        if (after.warnings !== undefined) warnings.push(...after.warnings);
        if (!after.success) return { ...after, warnings };
        const q: [number, number, number] = after.value;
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
  return { success: true, value: out, warnings };
}
