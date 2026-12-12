import type {
  IAutoMovieResult,
  IAutoMovieWaterSurfaceGerstner,
  IAutoMovieWaterSurfaceSea,
} from "@automovie/interface";

import type { AutoMovieEngineWaterSurface } from "../../fluid/AutoMovieEngineWaterSurface";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import { STANDARD_GRAVITY } from "../physical-gravity/STANDARD_GRAVITY";
import { drawSpectralWaves } from "../spectral-field/drawSpectralWaves";
import type { IWaterSurfaceWave } from "./IWaterSurfaceWave";
import { SQRT_STANDARD_GRAVITY } from "./SQRT_STANDARD_GRAVITY";
import { prepareWaterSurfaceWaves } from "./prepareWaterSurfaceWaves";
import { refuseWaterSurface } from "./refuseWaterSurface";

/**
 * Admit Gerstner waves, or lower a wind sea to them first, and bind the
 * readers.
 *
 * A wind sea draws a Phillips-spectrum band and rescales its slopes to the
 * choppiness. Authored waves are refused on the first nonpositive amplitude
 * or wavelength, zero direction, steepness sum at or above one, overflowing
 * bound or unrepresentable horizontal shift.
 */
export function prepareWaterSurface(
  sea: IAutoMovieWaterSurfaceGerstner | IAutoMovieWaterSurfaceSea,
):
  | IAutoMovieResult.ISuccess<AutoMovieEngineWaterSurface.IPrepared, never>
  | IKernelRefusal<AutoMovieEngineWaterSurface.RefusalKind> {
  if (sea.type === "sea") {
    const windSpeed: number = Math.hypot(sea.wind.x, sea.wind.z);
    const count: number = sea.count ?? 64;
    const choppiness: number = sea.choppiness ?? 0.5;
    if (windSpeed <= 0)
      return refuseWaterSurface(
        "spectrum",
        "wind",
        windSpeed,
        "Give a nonzero horizontal wind in metres per second.",
      );
    if (sea.shortest <= 0)
      return refuseWaterSurface(
        "spectrum",
        "shortest",
        sea.shortest,
        "Give a positive wavelength in metres.",
      );
    if (!Number.isSafeInteger(count) || count < 1 || count > 0xffffffff)
      return refuseWaterSurface(
        "spectrum",
        "count",
        count,
        "Give a positive integer wave count.",
        {
          type: "range",
          minimum: 1,
          maximum: 0xffffffff,
          unit: "waves",
        },
      );
    if (choppiness < 0 || choppiness > 1)
      return refuseWaterSurface(
        "steepness",
        "choppiness",
        choppiness,
        "Give a choppiness from zero to one.",
        { type: "range", minimum: 0, maximum: 1, unit: "ratio" },
      );
    const inverseScale: number = STANDARD_GRAVITY / windSpeed / windSpeed;
    const highest: number = (2 * Math.PI) / sea.shortest;
    // The Phillips exponential rounds to zero below this band.
    const lowest: number = inverseScale / Math.sqrt(746);
    // The band underflows below or overflows its ratio for extreme winds.
    if (!(lowest > 0 && highest > lowest && Number.isFinite(highest / lowest)))
      return refuseWaterSurface("spectrum", "shortest", sea.shortest,
        "Give a representable band containing wind-wave energy.");
    const dx: number = sea.wind.x / windSpeed;
    const dz: number = sea.wind.z / windSpeed;
    const waves: IAutoMovieWaterSurfaceGerstner.IWave[] = [];
    let totalSlope: number = 0;
    for (const mode of drawSpectralWaves({
      lowest, highest, count, seed: sea.seed, spread: 90,
      direction: { x: dx, y: 0, z: dz },
      // Convert the omega^-5 tail to k using omega^2 = g k.
      density: (k: number): number =>
        0.00405 * Math.exp(-((inverseScale / k) ** 2)) / k / k / k,
      dispersion: (k: number): number => SQRT_STANDARD_GRAVITY * Math.sqrt(k),
    })) {
      const k: number = Math.hypot(mode.vector.x, mode.vector.z);
      // Uniform bearings in the forward half-plane have mean cos^2 = 1/2.
      const alignment: number = Math.abs(
        dx * (mode.vector.x / k) + dz * (mode.vector.z / k),
      );
      const amplitude: number = mode.amplitude * Math.SQRT2 * alignment;
      if (amplitude === 0) continue;
      const slope: number = amplitude * k;
      totalSlope += slope;
      waves.push({
        direction: mode.vector,
        amplitude,
        steepness: slope,
        length: (2 * Math.PI) / k,
        phase: (mode.phase * 180) / Math.PI,
      });
    }
    // The summed slope can overflow for an extreme wind sea.
    if (waves.length === 0 || !Number.isFinite(totalSlope))
      return refuseWaterSurface("spectrum", "wind", windSpeed, "Give a wind sea with representable energy and slopes.");
    const factor: number = choppiness / Math.max(1, 2 * totalSlope);
    for (const wave of waves) wave.steepness *= factor;
    return prepareWaterSurface({ type: "gerstner", level: sea.level, waves });
  }
  if (sea.waves.length === 0)
    return refuseWaterSurface("waves", "waves", 0, "Give at least one authored wave.");
  const waves: IWaterSurfaceWave[] = [];
  let crest: number = 0;
  let heightBound: number = Math.abs(sea.level);
  let steepness: number = 0;
  let maximumWavenumber: number = 0;
  let reachBound: number = 0;
  let slopeBound: number = 0;
  let riseRateBound: number = 0;
  let travelRateBound: number = 0;
  for (const [i, wave] of sea.waves.entries()) {
    const axis: string = `waves[${i}]`;
    if (wave.amplitude <= 0)
      return refuseWaterSurface(
        "waves",
        `${axis}.amplitude`,
        wave.amplitude,
        "Give a positive amplitude in metres.",
      );
    const k: number = (2 * Math.PI) / wave.length;
    // A subnormal wavelength overflows the wavenumber.
    if (!Number.isFinite(k) || !(k > 0))
      return refuseWaterSurface(
        "waves",
        `${axis}.length`,
        wave.length,
        "Give a positive wavelength with a finite positive wavenumber.",
      );
    const directionScale: number = Math.max(
      Math.abs(wave.direction.x),
      Math.abs(wave.direction.z),
    );
    if (directionScale <= 0)
      return refuseWaterSurface(
        "waves",
        `${axis}.direction`,
        directionScale,
        "Give a nonzero horizontal direction.",
      );
    const phase: number = wave.phase ?? 0;
    if (wave.steepness < 0 || steepness + wave.steepness >= 1)
      return refuseWaterSurface(
        "steepness",
        `${axis}.steepness`,
        wave.steepness,
        "Use nonnegative steepnesses whose sum is below one.",
      );
    const frequency: number = SQRT_STANDARD_GRAVITY * Math.sqrt(k);
    const reach: number = wave.steepness / k;
    const x: number = wave.direction.x / directionScale;
    const z: number = wave.direction.z / directionScale;
    const directionLength: number = Math.hypot(x, z);
    const dx: number = x / directionLength;
    const dz: number = z / directionLength;
    const slope: number = wave.amplitude * k;
    const riseRate: number = wave.amplitude * frequency;
    const travelRate: number = reach * frequency;
    crest += wave.amplitude;
    heightBound += wave.amplitude;
    steepness += wave.steepness;
    maximumWavenumber = Math.max(maximumWavenumber, k);
    // Differentiate the Gerstner sum in space and time, then use the triangle
    // inequality with |sin| and |cos| bounded by one (Tessendorf, eqs. 29–30).
    reachBound += reach;
    slopeBound += slope;
    riseRateBound += riseRate;
    travelRateBound += travelRate;
    // The summed bounds can overflow for extreme authored waves.
    if (
      [
        heightBound,
        reachBound,
        slopeBound,
        riseRateBound,
        travelRateBound,
      ].includes(Infinity)
    )
      return refuseWaterSurface(
        "waves",
        axis,
        i,
        "Reduce the combined bound on height, displacement, slope or velocity.",
      );
    const shiftX: number = reach * dx;
    const shiftZ: number = reach * dz;
    if (wave.steepness > 0 && shiftX === 0 && shiftZ === 0)
      return refuseWaterSurface(
        "waves",
        axis,
        i,
        "Use zero steepness or give the wave a representable horizontal displacement.",
      );
    waves.push({
      amplitude: wave.amplitude,
      kx: k * dx,
      kz: k * dz,
      phase: ((phase % 360) * Math.PI) / 180,
      frequency,
      shiftX,
      shiftZ,
      slopeX: slope * dx,
      slopeZ: slope * dz,
      riseRate,
      travelX: travelRate * dx,
      travelZ: travelRate * dz,
      xx: wave.steepness * dx * dx,
      xz: wave.steepness * dx * dz,
      zz: wave.steepness * dz * dz,
    });
  }
  return {
    success: true,
    value: prepareWaterSurfaceWaves(
      sea.level,
      crest,
      steepness,
      maximumWavenumber,
      waves,
    ),
  };
}
