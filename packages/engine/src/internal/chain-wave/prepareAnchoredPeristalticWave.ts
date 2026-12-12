import type {
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IAutoMovieEngineMotionChainWave } from "../../motion/IAutoMovieEngineMotionChainWave";
import type { IAutoMovieEngineMotionChainWavePeristaltic } from "../../motion/IAutoMovieEngineMotionChainWavePeristaltic";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import { refuseKernel } from "../motion-validation/refuseKernel";
import type { IAnchoredLink } from "./IAnchoredLink";
import { axialFrame } from "./axialFrame";
import { straightTurns } from "./straightTurns";
import { wrapTurns } from "./wrapTurns";

/**
 * Bind an ideal, straight no-slip wave with fixed shortened anchors.
 *
 * Boxerbaum et al. (2012), DOI 10.1177/0278364911432486, Fig. 4, integrate
 * a travelling deformation wave to obtain material-point displacement.
 * Full (1997), Ch. 12, Eq. 12-9 relates mean forward speed to the mean
 * unanchored extension. Here the extension lobe uses the same sine-in-out
 * easing as the preview, with a shortened plateau outside the lobe. The
 * point speed is the signed wave speed times its local extension above that
 * plateau. Integrating the same extension over each link gives its length.
 */
export function prepareAnchoredPeristalticWave(
  wave: IAutoMovieEngineMotionChainWavePeristaltic,
  distances: readonly number[],
  speed: number,
):
  | IAutoMovieResult.ISuccess<IAutoMovieEngineMotionChainWave.IPrepared, never>
  | IKernelRefusal<IAutoMovieEngineMotionChainWave.RefusalKind> {
  const { wavelength, frequency, strain, duty } = wave;
  const minimum: number = 1 - strain;
  const moving: number = 1 - duty;
  const mean: number = moving / 2;
  const initial: number = ((wave.phase ?? 0) % 1) + mean;
  const period: number = 1 / Math.abs(frequency);
  const extensionDistance: number = strain * wavelength;
  const extensionRate: number = strain * speed;
  const drift: number = extensionRate * mean;
  const origin: number = centeredPrimitive(initial);
  const links: IAnchoredLink[] = [];
  for (const [i, length] of wave.links.entries()) {
    const start: number = distances[i]!;
    if (start + length * minimum <= start)
      return refuseKernel(
        "amplitude",
        "strain",
        strain,
        `Lower strain until link ${i} has a representable shortened length.`,
      );
    const partialLength: number = length % wavelength;
    links.push({
      length,
      phaseLag: (start % wavelength) / wavelength,
      partialTurns: partialLength / wavelength,
      partialShare: partialLength / length,
    });
  }
  const starts: readonly IAnchoredLink[] = links.slice(0, -1);
  return {
    success: true,
    value: {
      speed,
      advance: Math.sign(frequency) * (extensionDistance * mean),
      at: (t: number): IAutoMovieRigidTransform[] => {
        const phase: number = phaseAt(t);
        let z: number =
          drift * t + extensionDistance * (centeredPrimitive(phase) - origin);
        const frames: IAutoMovieRigidTransform[] = [axialFrame(z)];
        for (const link of starts) {
          z -= link.length * stretch(link, phase);
          frames.push(axialFrame(z));
        }
        return frames;
      },
      stretch: (t: number): number[] => {
        const phase: number = phaseAt(t);
        return links.map((link): number => stretch(link, phase));
      },
      rate: (t: number): IAutoMovieVector3[] => {
        const phase: number = phaseAt(t);
        return links.map((link): IAutoMovieVector3 => ({
          x: 0,
          y: 0,
          z: extensionRate * extension(wrapTurns(phase - link.phaseLag)),
        }));
      },
      turns: (): IAutoMovieEngineMotionChainWave.ITurn[] =>
        straightTurns(starts.length),
    },
  };

  function phaseAt(t: number): number {
    return initial + (t % period) * frequency;
  }

  function extension(phase: number): number {
    if (phase >= moving) return 0;
    return (1 - Math.cos((2 * Math.PI * phase) / moving)) / 2;
  }

  function centeredPrimitive(phase: number): number {
    const p: number = wrapTurns(phase);
    if (p >= moving) return mean * (1 - p);
    return (
      p * (0.5 - mean) -
      (moving / (4 * Math.PI)) * Math.sin((2 * Math.PI * p) / moving)
    );
  }

  function stretch(link: IAnchoredLink, phase: number): number {
    const end: number = wrapTurns(phase - link.phaseLag);
    const width: number = link.partialTurns;
    let part: number;
    if (width > 0) {
      const first: number = Math.min(end, width);
      part = lobeMean(end, first, width) + lobeMean(1, width - first, width);
    } else part = extension(end);
    return (
      minimum +
      strain * (mean * (1 - link.partialShare) + part * link.partialShare)
    );
  }

  function lobeMean(end: number, span: number, whole: number): number {
    const inside: number = Math.min(end, moving);
    const width: number = span - (end - inside);
    if (width <= 0) return 0;
    // Evaluate the difference of sines as a product to keep short links stable.
    const halfAngle: number = Math.PI * (width / moving);
    const center: number = (2 * Math.PI * inside) / moving - halfAngle;
    const sinc: number = halfAngle === 0 ? 1 : Math.sin(halfAngle) / halfAngle;
    return ((width / whole) * (1 - Math.cos(center) * sinc)) / 2;
  }
}
