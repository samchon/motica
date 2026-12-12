import {
  AutoMovieEngineLoftChain,
  AutoMovieEngineLoftParameter,
  AutoMovieEngineLoftFrame,
  AutoMovieEngineSolidVector,
} from "@automovie/engine";
import type {
  IAutoMovieGeometryError,
  IAutoMovieResult,
  AutoMovieVector3Tuple,
  IAutoMovieHumanNeckSurface,
  IAutoMovieLoftChain,
} from "@automovie/interface";

import { HUMAN_NECK_SURFACE_SAMPLING_PHASES } from "./HUMAN_NECK_SURFACE_SAMPLING_PHASES";

/**
 * Copy one source ring and its independent dense measurement in metres.
 *
 * @evidence contracts/common.md#principled-implementation Loft.ring preserves source frame and lift; cyclic Euclidean segment lengths and world extrema measure the separate 256-phase source ring.
 * @evidence contracts/common.md#clear-and-simple-design Sampling, display coordinates and unit conversion stay together so the consumer needs neither a calibration nor a second fit.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts The eight-point display perimeter is not labelled as the dense source circumference, and no measured value resizes geometry.
 * @evidence contracts/common.md#meaningful-documentation The result interface states physical units, source address, sampling density and world-axis extent meanings.
 * @evidence contracts/performance.md#efficient-algorithms Two fixed-size ring evaluations and one 256-point measurement pass dominate; only eight points are copied to the output.
 * @evidenceExclude contracts/performance.md#reuse-equivalent-work This function copies one addressed section synchronously and coordinates no external effects.
 * @evidence contracts/performance.md#bound-retention-and-release-resources Dense and unscaled points are local temporaries; output frame vectors and points are independent copies without chain references.
 */
export function humanNeckSurfaceSamplingSection(
  chain: IAutoMovieLoftChain,
  station: number,
  requestedHeight: number,
  phases: readonly number[],
  scale: number,
  placement: ReturnType<typeof AutoMovieEngineLoftChain.placement> =
    AutoMovieEngineLoftChain.placement(chain, station),
): IAutoMovieResult<IAutoMovieHumanNeckSurface.ISection, IAutoMovieGeometryError, null> {
  if (!placement.success) return placement;
  const { frame, axis }: typeof placement.value = placement.value;
  // An emitted phase may also measure the perimeter. Observe it just once.
  const unique: number[] = [...new Set([...phases, ...HUMAN_NECK_SURFACE_SAMPLING_PHASES])];
  const sampled: ReturnType<typeof AutoMovieEngineLoftChain.ring> =
    AutoMovieEngineLoftChain.ring(chain, station, unique);
  const warnings: IAutoMovieGeometryError[] = [...(placement.warnings ?? []), ...(sampled.warnings ?? [])];
  if (!sampled.success) return { ...sampled, warnings };
  const byPhase: Map<number, AutoMovieVector3Tuple> = new Map();
  for (const [index, phase] of unique.entries()) byPhase.set(phase, sampled.value[index]!);
  const points: AutoMovieVector3Tuple[] =
    phases.map((phase: number): AutoMovieVector3Tuple => byPhase.get(phase)!);
  const dense: AutoMovieVector3Tuple[] = HUMAN_NECK_SURFACE_SAMPLING_PHASES.map(
    (phase: number): AutoMovieVector3Tuple => byPhase.get(phase)!,
  );
  let circumference: number = 0;
  let minX: number = Infinity;
  let maxX: number = -Infinity;
  let minZ: number = Infinity;
  let maxZ: number = -Infinity;
  for (let i: number = 0; i < dense.length; ++i) {
    const point: AutoMovieVector3Tuple = dense[i]!;
    const next: AutoMovieVector3Tuple = dense[(i + 1) % dense.length]!;
    circumference += Math.hypot(
      next[0] - point[0],
      next[1] - point[1],
      next[2] - point[2],
    );
    minX = Math.min(minX, point[0]);
    maxX = Math.max(maxX, point[0]);
    minZ = Math.min(minZ, point[2]);
    maxZ = Math.max(maxZ, point[2]);
  }
  const value: IAutoMovieHumanNeckSurface.ISection = {
    chain: chain.name,
    stationMm: station,
    requestedHeight: requestedHeight * scale,
    centre: AutoMovieEngineSolidVector.scale(
      axis,
      scale,
    ),
    frame: {
      origin: AutoMovieEngineSolidVector.scale(frame.origin, scale),
      u: [...frame.u],
      v: [...frame.v],
    },
    points: points.map((point: AutoMovieVector3Tuple): AutoMovieVector3Tuple =>
      AutoMovieEngineSolidVector.scale(point, scale),
    ),
    sourcePhases: [...phases],
    displayCoordinates: AutoMovieEngineLoftParameter.phases(
      "arclength",
      points.map((point: AutoMovieVector3Tuple): [number, number] => AutoMovieEngineLoftFrame.local(frame, point)),
    ),
    circumference: circumference * scale,
    breadth: (maxZ - minZ) * scale,
    depth: (maxX - minX) * scale,
  };
  return { success: true, value, warnings };
}
