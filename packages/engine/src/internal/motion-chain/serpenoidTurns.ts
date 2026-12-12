import type { IAutoMovieEngineMotionChainWave } from "../../motion/IAutoMovieEngineMotionChainWave";
import type { ISerpenoidLink } from "./ISerpenoidLink";
import type { IWaveClock } from "./IWaveClock";

/**
 * Each joint's turn over a serpenoid wave.
 *
 * A link's heading is its bias heading plus `amplitude · cos(θ − φ)`, so a
 * joint turns by the bias headings' difference plus
 * `amplitude · (cos(θ − φ) − cos(θ − φ_ahead))`, a sinusoid in the wave's
 * phase `θ` of amplitude `2 · amplitude · |sin((φ − φ_ahead) / 2)|`. A
 * travelling wave sweeps every phase; a still one (zero frequency) holds the
 * phase of second zero.
 */
export function serpenoidTurns(
  links: readonly ISerpenoidLink[],
  amplitude: number,
  clock: IWaveClock,
): IAutoMovieEngineMotionChainWave.ITurn[] {
  const still: number | null = clock.omega === 0 ? clock.temporal(0) : null;
  return links.slice(1).map((link, i): IAutoMovieEngineMotionChainWave.ITurn => {
    const ahead: ISerpenoidLink = links[i]!;
    const centre: number = link.heading - ahead.heading;
    if (still !== null) {
      const turn: number =
        ((centre +
          amplitude *
            (Math.cos(still - link.phase) - Math.cos(still - ahead.phase))) *
          180) /
        Math.PI;
      return { minimum: turn, maximum: turn };
    }
    const swing: number =
      2 * amplitude * Math.abs(Math.sin((link.phase - ahead.phase) / 2));
    return {
      minimum: ((centre - swing) * 180) / Math.PI,
      maximum: ((centre + swing) * 180) / Math.PI,
    };
  });
}
