import {
  AutoMovieEngineLoftChain,
  AutoMovieEngineLoftFrame,
  AutoMovieEngineLoftFrameSource,
} from "@automovie/engine";
import type {
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieHumanSurfaceContext,
  IAutoMovieLoftChain,
} from "@automovie/interface";

import { humanLoftMeshPosition } from "../../loft-sampling/loft-mesh/humanLoftMeshPosition";

/**
 * Phases of inherited ring vertices on the chain's own end section.
 *
 * Each vertex takes the phase of its nearest point on the section the chain
 * itself evaluates at the inheriting end (a dense scan refined on the two
 * neighbouring chords), so the inherited ring is parametrized exactly as
 * the chain's own rings, whatever rule or matching fitted them. Phases are
 * then made to increase along the ring order, which the zipper requires.
 */
export function humanBodySurfacePhasesInheritedPhases(
  context: IAutoMovieHumanSurfaceContext,
  target: IAutoMovieLoftChain,
  station: number,
  ring: readonly number[],
): IAutoMovieResult<number[], IAutoMovieGeometryError, null> {
  // Dense samples of the chain's own section at this station.
  const n: number = Math.max(1024, 8 * target.order);
  const sampled: ReturnType<typeof AutoMovieEngineLoftChain.ring> = AutoMovieEngineLoftChain.ring(
    target,
    station,
    Array.from({ length: n }, (_: unknown, k: number): number => (2 * Math.PI * k) / n),
  );
  if (!sampled.success) return sampled;
  const section: ReturnType<typeof AutoMovieEngineLoftFrameSource.frame> =
    AutoMovieEngineLoftFrameSource.frame(target, station);
  const warnings: IAutoMovieGeometryError[] = [...(sampled.warnings ?? []), ...(section.warnings ?? [])];
  if (!section.success) return { ...section, warnings };
  const outline: [number, number][] = ring.map((v: number): [number, number] =>
    AutoMovieEngineLoftFrame.local(section.value, humanLoftMeshPosition(context.mesh, v)),
  );
  const curve: [number, number][] = sampled.value.map((point: [number, number, number]): [number, number] =>
    AutoMovieEngineLoftFrame.local(section.value, point),
  );

  // Cumulative chord length of the dense samples: a sample closes on a
  // point by no more than the curve's length to it.
  const along: number[] = [0];
  for (let k: number = 1; k < n; k++)
    along.push(
      along[k - 1]! +
        Math.hypot(
          curve[k]![0] - curve[k - 1]![0],
          curve[k]![1] - curve[k - 1]![1],
        ),
    );

  // Nearest sample, then the nearest point on its two chords. The ring is
  // walked in order, so the last point's sample bounds the scan from the
  // first step and the length bound passes over the rest; the nearest
  // sample is the one the full scan finds.
  let previous: number = -1;
  const projected: number[] = outline.map((p: [number, number]): number => {
    let best: number = 0;
    let distance: number = Infinity;
    if (previous >= 0) {
      best = previous;
      distance =
        (curve[previous]![0] - p[0]) ** 2 + (curve[previous]![1] - p[1]) ** 2;
    }
    for (let k: number = 0; k < n; ) {
      const q: [number, number] = curve[k]!;
      const d: number = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2;
      if (d < distance) {
        distance = d;
        best = k;
      }
      const reach: number =
        along[k]! + Math.sqrt(d) - Math.sqrt(distance) - 1e-9;
      let low: number = k + 1;
      let high: number = n;
      while (low < high) {
        const middle: number = (low + high) >> 1;
        if (along[middle]! < reach) low = middle + 1;
        else high = middle;
      }
      k = low;
    }
    previous = best;
    let phase: number = best;
    let closest: number = Infinity;
    for (const k of [best - 1, best]) {
      const a: [number, number] = curve[(k + n) % n]!;
      const b: [number, number] = curve[(k + 1 + n) % n]!;
      const dx: number = b[0] - a[0];
      const dz: number = b[1] - a[1];
      const L: number = dx * dx + dz * dz;
      const u: number =
        L > 0
          ? Math.min(
              1,
              Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L),
            )
          : 0;
      const d: number =
        (a[0] + u * dx - p[0]) ** 2 + (a[1] + u * dz - p[1]) ** 2;
      if (d < closest) {
        closest = d;
        phase = k + u;
      }
    }
    return (2 * Math.PI * phase) / n;
  });

  // Increase along the ring: unwrap, never step backward, wrap again.
  const out: number[] = [];
  projected.forEach((t: number, i: number): void => {
    if (i === 0) {
      out.push(t);
      return;
    }
    const previous: number = out[i - 1]!;
    const step: number =
      ((((t - previous) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) -
      Math.PI;
    out.push(previous + Math.max(step, 1e-6));
  });
  const value: number[] = out.map(
    (t: number): number =>
      ((t % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI),
  );
  return { success: true, value, warnings };
}
