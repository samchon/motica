import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPhasesBeats,
  IAutoMovieResult,
} from "@automovie/interface";

import { readHumanBeatTimes } from "./readHumanBeatTimes";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";

/**
 * Prepare beat, bar and accent times from a tempo or cue track.
 *
 * Modeled on Tone.js `b48d299`, `Tone/core/clock/Transport.ts`.
 *
 * Reports `parameter` for a nonpositive tempo,
 *   an invalid count, meter or accent, or a nonpositive beat interval.
 *   A cue source refuses with `participant` for a missing track or no
 *   matching cues from the start, and `parameter` for too few matches.
 */
export function prepareHumanBeatClock(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanPhases.IBeats,
): IAutoMovieResult<IAutoMovieMotionHumanPhasesBeats, IAutoMovieMotionError, IAutoMovieMotionHumanPhasesBeats | null> {
  const meter: number = props.meter ?? 4;
  const accents: readonly number[] = props.accents ?? [1];
  for (const { axis, value } of [
    { axis: "count", value: props.count },
    { axis: "meter", value: meter },
  ] as const)
    if (!(Number.isInteger(value) && value >= 1))
      return refuseHumanMotion({
        kind: "parameter",
        axis,
        value,
        feasible: {
          kind: "range",
          minimum: 1,
          maximum: null,
          unit: "beats",
          whole: true,
        },
        reason: `the clock reads ${value} as its ${axis}, which is no whole number of beats`,
        fix: `give a whole ${axis} of at least 1`,
      });
  for (const [i, accent] of accents.entries()) {
    if (!(Number.isInteger(accent) && accent >= 1 && accent <= meter))
      return refuseHumanMotion({
        kind: "parameter",
        axis: `accents[${i}]`,
        value: accent,
        feasible: { kind: "range", minimum: 1, maximum: meter, unit: "beats" },
        reason: `beat ${accent} is no beat of a ${meter}-beat bar`,
        fix: "accent a beat of the bar, counted from 1",
      });
  }
  const { source, count } = props;
  const found = readHumanBeatTimes(context, source, count);
  if (found.value === null) return noHumanMotionValue(found);
  const beats: readonly number[] = found.value;
  const bars: number[] = [];
  const accented: number[] = [];
  const spans: number[] = [];
  for (const [k, time] of beats.entries()) {
    if (k !== 0) {
      const previous: number = beats[k - 1]!;
      const span: number = time - previous;
      if (span <= 0) {
        const refused = refuseHumanMotion({
        kind: "parameter",
        axis: "beat interval",
        value: span,
        feasible: {
          kind: "range",
          minimum: 0,
          maximum: null,
          open: "minimum",
          unit: "s",
        },
        reason: `beat ${k + 1} at ${time} s must follow beat ${k} at ${previous} s`,
        fix:
          source.type === "tempo"
            ? "choose a tempo and offset that put each beat at a later second"
            : "give the cue track a later instant for each successive beat",
        }, context.offset + time);
        return {
          ...refused,
          value: { beats: beats.slice(0, k), bars, accents: accented, spans },
          errors: found.success ? refused.errors : [...found.errors, ...refused.errors],
          ...(found.warnings === undefined ? {} : { warnings: found.warnings }),
        };
      }
      spans.push(span);
    }
    const position: number = k % meter;
    if (position === 0) bars.push(time);
    if (accents.includes(position + 1)) accented.push(time);
  }
  return { ...found, value: { beats, bars, accents: accented, spans } };
}
