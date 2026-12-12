import { AutoMovieEngineLoftChain } from "@automovie/engine";
import type {
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieHumanSurfaceContext,
  IAutoMovieHumanSurfacePole,
  IAutoMovieLoftChain,
} from "@automovie/interface";

import { humanBodySurfaceReadCapHeight } from "../body-surface-read/humanBodySurfaceReadCapHeight";
import { HUMAN_BODY_SURFACE_POLES_ASPECT } from "./HUMAN_BODY_SURFACE_POLES_ASPECT";
import { HUMAN_BODY_SURFACE_POLES_FLOOR } from "./HUMAN_BODY_SURFACE_POLES_FLOOR";

/**
 * Station where a rounded pole's dome starts, or null to close at the end.
 *
 * The fitter ends a digit chain with a layer of a few tenths of a millimetre
 * round its recovered tip, the next layer 3 to 6 mm inward holding the
 * digit's full section (f1: index finger 0.1 then 5.0 mm radius over 5.4 mm,
 * ring finger 0.7, 1.2 then 5.0 mm). The Hermite interval between them
 * narrows linearly, so the tip lofts as a cone that no dome on its
 * point-sized end ring can round. The dome therefore starts at the first
 * layer from the end whose mean radius reaches {@link FLOOR} of the chain's
 * median layer radius, skipping the point rings. A base whose apex lies
 * closer than {@link ASPECT} of its radius would flatten the end (the crown's
 * last layers are wide and shallow), so such an end keeps its fitted layers.
 */
export function humanBodySurfacePolesDomeBase(
  context: IAutoMovieHumanSurfaceContext,
  target: IAutoMovieLoftChain,
  end: "top" | "bottom",
): IAutoMovieResult<number | null, IAutoMovieGeometryError, null> {
  if (humanBodySurfaceReadCapHeight(target, end) !== null) return { success: true, value: null };
  const calibrated: IAutoMovieHumanSurfacePole | undefined =
    context.poles.get(target.name + ":" + end);
  if (calibrated?.critical !== true) return { success: true, value: null };
  const layers: readonly IAutoMovieLoftChain.ILayer[] = target.layers;
  const probes: number[] = Array.from(
    { length: 32 },
    (_: unknown, i: number): number => (2 * Math.PI * i) / 32,
  );
  const warnings: IAutoMovieGeometryError[] = [];
  const radii: number[] = [];
  const centres: [number, number, number][] = [];
  for (const layer of layers) {
    const sampled: ReturnType<typeof AutoMovieEngineLoftChain.ring> = AutoMovieEngineLoftChain.ring(target, layer.y, probes);
    if (sampled.warnings !== undefined) warnings.push(...sampled.warnings);
    if (!sampled.success) return { ...sampled, warnings };
    const ring: [number, number, number][] = sampled.value;
    const c: [number, number, number] = [0, 1, 2].map(
      (k: number): number =>
        ring.reduce(
          (sum: number, p: [number, number, number]): number => sum + p[k]!,
          0,
        ) / ring.length,
    ) as [number, number, number];
    const radius: number =
      ring.reduce(
        (sum: number, p: [number, number, number]): number =>
          sum + Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]),
        0,
      ) / ring.length;
    centres.push(c);
    radii.push(radius);
  }
  const sorted: number[] = [...radii].sort(
    (a: number, b: number): number => a - b,
  );
  const floor: number = HUMAN_BODY_SURFACE_POLES_FLOOR * sorted[sorted.length >> 1]!;
  const order: number[] = layers.map((_: unknown, k: number): number =>
    end === "bottom" ? k : layers.length - 1 - k,
  );
  if (radii[order[0]!]! >= floor) return { success: true, value: null, warnings };
  const k: number | undefined = order.find(
    (i: number): boolean => radii[i]! >= floor,
  );
  if (k === undefined || k === order[order.length - 1]) return { success: true, value: null, warnings };
  const radius: number = radii[k]!;
  const centre: [number, number, number] = centres[k]!;
  const apex: number = Math.hypot(
    calibrated.point[0] - centre[0],
    calibrated.point[1] - centre[1],
    calibrated.point[2] - centre[2],
  );
  const value: number | null = apex >= HUMAN_BODY_SURFACE_POLES_ASPECT * radius ? layers[k]!.y : null;
  return { success: true, value, warnings };
}
