import type { IAutoMovieConstraintError, IAutoMovieResult } from "@automovie/interface";

import type { AutoMovieViewerAudio } from "../../audio/AutoMovieViewerAudio";

/** Plan source starts in wall time for one film instant. */
export function planAudioPlayback(
  request: AutoMovieViewerAudio.IPlanPlaybackRequest,
): IAutoMovieResult<AutoMovieViewerAudio.IStart[], IAutoMovieConstraintError, AutoMovieViewerAudio.IStart[] | null> {
  const { cues, seconds, rate, lengths } = request;
  if (rate <= 0) throw new Error("Invalid audio playback instant or rate");
  const starts: AutoMovieViewerAudio.IStart[] = [];
  const errors: IAutoMovieConstraintError[] = [];
  for (const [index, cue] of cues.entries()) {
    const speed: number = cue.rate ?? 1;
    const offset: number = cue.offsetSeconds ?? 0;
    const length: number | undefined = Object.hasOwn(lengths, cue.asset)
      ? lengths[cue.asset]
      : undefined;
    if (length === undefined) {
      errors.push({
        domain: "constraint",
        kind: "coverage",
        severity: "error",
        path: `cues[${index}].asset`,
        value: cue.asset,
        expected: "An asset with a decoded source length.",
        reason: `Unknown audio asset ${cue.asset}`,
        fix: "Supply the referenced asset or correct the cue's asset id.",
        location: { filmTime: cue.seconds },
      });
      continue;
    }
    const duration: number = cue.durationSeconds ?? (length - offset) / speed;
    const elapsed: number = Math.max(0, seconds - cue.seconds);
    if (elapsed >= duration) continue;
    starts.push({
      asset: cue.asset,
      delay: Math.max(0, cue.seconds - seconds) / rate,
      offset: offset + elapsed * speed,
      duration: (duration - elapsed) / rate,
      gain: cue.gain,
      pan: cue.pan ?? 0,
      playbackRate: speed * rate,
    });
  }
  return errors.length === 0
    ? { success: true, value: starts }
    : { success: false, value: starts.length === 0 ? null : starts, errors };
}
