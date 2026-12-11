import { AutoMovieEngineLoftChain } from "@automovie/engine";
import type {
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieHumanBodyCalibration,
} from "@automovie/interface";

/**
 * The crotch's height: the trunk's lowest skin on the midline.
 *
 * @param calibration The body.
 * @param scale Metres per calibration millimetre.
 * @returns Height in metres, or infinity for a trunk without a midline.
 */
export function humanCrotchBindingHeight(
  calibration: IAutoMovieHumanBodyCalibration,
  scale: number,
): IAutoMovieResult<number, IAutoMovieGeometryError, null> {
  const trunk: IAutoMovieHumanBodyCalibration["chains"][number] | undefined =
    calibration.chains.find(
      (c: IAutoMovieHumanBodyCalibration["chains"][number]): boolean =>
        c.name === "trunk",
    );
  const warnings: IAutoMovieGeometryError[] = [];
  let low: number = Infinity;
  if (trunk !== undefined)
    for (const layer of trunk.layers) {
      const ring: ReturnType<typeof AutoMovieEngineLoftChain.ring> =
        AutoMovieEngineLoftChain.ring(trunk, layer.y, PHASES);
      if (ring.warnings !== undefined) warnings.push(...ring.warnings);
      if (!ring.success) return { ...ring, warnings };
      for (const p of ring.value)
        if (Math.abs(p[2]) < BAND) low = Math.min(low, p[1]);
    }
  return { success: true, value: low * scale, warnings };
}

/**
 * Phases sampling the trunk's sections for its midline, finely enough to land
 * on it (convention: 96, under 4 degrees apart, so a symmetric ring lands on
 * the median plane at its front and back).
 */
const PHASES: number[] = Array.from(
  { length: 96 },
  (_: unknown, i: number): number => (2 * Math.PI * i) / 96,
);

/**
 * Distance from the median plane within which a section's point is on the midline, calibration mm (convention).
 */
const BAND: number = 1;
