import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanCue,
  IAutoMovieResult,
  IAutoMovieScheduleCue,
} from "@automovie/interface";

import { createHumanBeatCues } from "../internal/performance-cues/createHumanBeatCues";
import { createHumanDialogueCues } from "../internal/performance-cues/createHumanDialogueCues";
import { createHumanInstantCues } from "../internal/performance-cues/createHumanInstantCues";
import { createHumanOrderCues } from "../internal/performance-cues/createHumanOrderCues";
import { createHumanSectionWaveCues } from "../internal/performance-cues/createHumanSectionWaveCues";

/**
 * Cue tracks: the named instants for speech, music and staged actions, to sync
 * to and cut on (`AutoMovieMotionHumanPerformance.IInput.cues`).
 *
 * The screenplay and the score decide these instants; nothing here listens to
 * audio or guesses a stress. A track is a list of named film seconds, so a
 * production may also write one by hand for anything else that happens at a
 * known time.
 */
export namespace AutoMovieMotionHumanCue {
  /**
   * Emit one `section` cue per authored section, addressed by its zero-based
   * index. Sections may share an authored film second. With path distances, a
   * section responds at `from + distance / speed`.
   *
   * A stadium wave passes from section to section ([Farkas, Helbing and Vicsek,
   * 2002](https://doi.org/10.1038/419131a)). Commencement can cue several
   * sections together ([Penn's ceremony
   * instructions](https://commencement.upenn.edu/graduates)).
   *
   * @param wave The sections' film seconds or their distances, origin second
   *   and speed.
   * On a refusal, retain the placed sections preceding the invalid section.
   */
  export function sectionWave(
    wave: IAutoMovieMotionHumanCue.ISectionWave,
  ): IAutoMovieResult<IAutoMovieScheduleCue[], IAutoMovieMotionError, IAutoMovieScheduleCue[] | null> {
    return createHumanSectionWaveCues(wave);
  }

  /**
   * A command track: for each order its preparatory word `${word}Caution` (when
   * it has one) and its word of execution `${word}`, in film order, as drill
   * gives a command in two parts (US Army TC 3-21.5: the preparatory command
   * and the command of execution). An action synced to a word with `latency:
   * "reaction"` is warned when its preparatory word is on the track. The words'
   * seconds are the screenplay's.
   *
   * @param orders The commands, in the order given.
   * A refused caution leaves only the preceding commands on the track.
   */
  export function orders(
    orders: readonly IAutoMovieMotionHumanCue.IOrder[],
  ): IAutoMovieResult<IAutoMovieScheduleCue[], IAutoMovieMotionError, IAutoMovieScheduleCue[] | null> {
    return createHumanOrderCues(orders);
  }

  /**
   * A cue track from published instants, read structurally from anything that
   * publishes them (an archetype ride's footfalls and gait changes), so a
   * rider, a squadron's riders or a dancer read a support's or a band's events
   * without this package importing what publishes them.
   *
   * @param source What publishes the instants.
   * @param names The labels to keep; every label when absent.
   * @returns The track, in time order, each instant under its label.
   */
  export function instants(
    source: IAutoMovieMotionHumanCue.IInstants,
    names?: readonly string[],
  ): IAutoMovieScheduleCue[] {
    return createHumanInstantCues(source, names);
  }

  /**
   * Emit a beat track: a `beat` at every beat, and at the first beat of each
   * bar a `downbeat` at the same second, listed before that beat.
   *
   * Supply a positive tempo in beats per minute and a positive beat count. The
   * first film second defaults to 0 and the positive meter defaults to four
   * beats per bar. Read the sixth beat as `{ event: "beat", index: 5 }` and the
   * second bar's first beat as `{ event: "downbeat", index: 1 }`.
   *
   * @param beats The tempo, the first beat, the count and the meter.
   * Refuse a nonpositive tempo, count or meter, or a track too large to store.
   */
  export function beats(
    beats: IAutoMovieMotionHumanCue.IBeats,
  ): IAutoMovieResult<IAutoMovieScheduleCue[], IAutoMovieMotionError, null> {
    return createHumanBeatCues(beats);
  }

  /**
   * A dialogue track: for each line `lineStart`, its `accent`s and
   * `phraseEnd`s, and `lineEnd`, in film order across the lines, so `{ event:
   * "accent", index: 3 }` is the fourth stressed syllable of the scene and `{
   * event: "lineEnd", index: 0 }` the end of the first line.
   *
   * @param lines The lines, in the order spoken.
   * A reversed line or a cue outside its line leaves only earlier complete lines.
   */
  export function dialogue(
    lines: readonly IAutoMovieMotionHumanCue.ILine[],
  ): IAutoMovieResult<IAutoMovieScheduleCue[], IAutoMovieMotionError, IAutoMovieScheduleCue[] | null> {
    return createHumanDialogueCues(lines);
  }
}
