import type { IAutoMovieEngineMotionChainWave } from "../../motion/IAutoMovieEngineMotionChainWave";
import type { ITransverseChord } from "./ITransverseChord";
import type { ITransversePoint } from "./ITransversePoint";
import type { IWaveClock } from "./IWaveClock";
import { transverseJointReach } from "./transverseJointReach";

/**
 * Each joint's turn over a transverse wave.
 *
 * A link's frame turns by its chord's angle, `atan2(v − v_behind, length)`,
 * each station's displacement `v = amplitude · sin(θ − φ)`; a joint turns by
 * the chord behind it less the chord ahead. A travelling wave sweeps every
 * phase `θ` and turns each joint symmetrically, by `transverseJointReach`
 * either way; a still one (zero frequency) holds the phase of second zero.
 */
export function transverseTurns(
  points: readonly ITransversePoint[],
  lengths: readonly number[],
  clock: IWaveClock,
): IAutoMovieEngineMotionChainWave.ITurn[] {
  const chords: ITransverseChord[] = lengths.map(
    (length, i): ITransverseChord => {
      const lead: ITransversePoint = points[i]!;
      const trail: ITransversePoint = points[i + 1]!;
      return {
        sine:
          (lead.amplitude * Math.cos(lead.phase) -
            trail.amplitude * Math.cos(trail.phase)) /
          length,
        cosine:
          (trail.amplitude * Math.sin(trail.phase) -
            lead.amplitude * Math.sin(lead.phase)) /
          length,
      };
    },
  );
  const still: number | null = clock.omega === 0 ? clock.temporal(0) : null;
  return chords
    .slice(1)
    .map((chord, i): IAutoMovieEngineMotionChainWave.ITurn => {
      const ahead: ITransverseChord = chords[i]!;
      if (still !== null) {
        const sine: number = Math.sin(still);
        const cosine: number = Math.cos(still);
        const turn: number =
          ((Math.atan(chord.sine * sine + chord.cosine * cosine) -
            Math.atan(ahead.sine * sine + ahead.cosine * cosine)) *
            180) /
          Math.PI;
        return { minimum: turn, maximum: turn };
      }
      const reach: number = (transverseJointReach(chord, ahead) * 180) / Math.PI;
      return { minimum: -reach, maximum: reach };
    });
}
