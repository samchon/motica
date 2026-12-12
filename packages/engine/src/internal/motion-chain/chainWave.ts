import type {
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineVector3 } from "../../math/AutoMovieEngineVector3";
import type { IAutoMovieEngineMotionChainWave } from "../../motion/IAutoMovieEngineMotionChainWave";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import { prepareAnchoredPeristalticWave } from "../chain-wave/prepareAnchoredPeristalticWave";
import { preparePeristalticWave } from "../chain-wave/preparePeristalticWave";
import { refuseKernel } from "../motion-validation/refuseKernel";
import type { IWaveClock } from "./IWaveClock";
import { prepareRestWave } from "./prepareRestWave";
import { prepareSerpenoid } from "./prepareSerpenoid";
import { prepareTransverse } from "./prepareTransverse";
import { prepareWaveClock } from "./prepareWaveClock";

/**
 * Prepares a travelling wave in the chain's own frame.
 */
export function chainWave(
  wave: IAutoMovieEngineMotionChainWave,
):
  | IAutoMovieResult.ISuccess<
      IAutoMovieEngineMotionChainWave.IPrepared,
      never
    >
  | IKernelRefusal<IAutoMovieEngineMotionChainWave.RefusalKind> {
  if (wave.links.length === 0)
    return refuseKernel("links", "links", 0, "Give at least one link.");
  const distances: number[] = [0];
  for (const [index, length] of wave.links.entries()) {
    const next: number = distances[index]! + length;
    // The running distance can overflow or stop growing.
    if (length <= 0 || next === Infinity || next <= distances[index]!)
      return refuseKernel(
        "links",
        `links[${index}]`,
        length,
        "Give a positive representable link length in metres.",
      );
    distances.push(next);
  }
  if (wave.wavelength <= 0)
    return refuseKernel(
      "wavelength",
      "wavelength",
      wave.wavelength,
      "Give a positive wavelength in metres.",
    );
  const speed: number = wave.wavelength * wave.frequency;
  // The propagation speed and angular rate can overflow.
  if (
    Math.abs(speed) === Infinity ||
    Math.abs(2 * Math.PI * wave.frequency) === Infinity
  )
    return refuseKernel(
      "wavelength",
      "frequency",
      wave.frequency,
      "Give a frequency with a representable angular rate and propagation speed.",
    );
  const phase: number = wave.phase ?? 0;
  if (wave.type === "peristaltic") {
    if (wave.strain < 0 || wave.strain >= 1)
      return refuseKernel(
        "amplitude",
        "strain",
        wave.strain,
        "Give strain from zero up to, but below, one.",
      );
    if (wave.duty < 0 || wave.duty > 1)
      return refuseKernel(
        "amplitude",
        "duty",
        wave.duty,
        "Give a duty ratio in [0, 1].",
        { minimum: 0, maximum: 1, unit: "ratio" },
      );
    if (wave.strain === 0)
      return { success: true, value: prepareRestWave(distances, speed) };
    if (wave.duty > 0)
      return prepareAnchoredPeristalticWave(wave, distances, speed);
    return preparePeristalticWave(
      distances,
      wave.strain,
      prepareWaveClock(wave.wavelength, wave.frequency, phase, speed),
    );
  }
  const side: IAutoMovieVector3 = AutoMovieEngineVector3.normalize({
    x: wave.plane.x,
    y: wave.plane.y,
    z: 0,
  });
  if (Math.hypot(side.x, side.y) === 0)
    return refuseKernel(
      "plane",
      "plane",
      Math.hypot(wave.plane.x, wave.plane.y),
      "Give a direction across +Z.",
    );
  const clock: IWaveClock = prepareWaveClock(
    wave.wavelength,
    wave.frequency,
    phase,
    speed,
  );
  return wave.type === "transverse"
    ? prepareTransverse(distances, clock, side, wave.amplitude)
    : prepareSerpenoid(distances, clock, side, wave.winding, wave.bias ?? 0);
}
