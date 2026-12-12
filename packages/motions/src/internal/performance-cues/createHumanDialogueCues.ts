import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanCue,
  IAutoMovieResult,
  IAutoMovieScheduleCue,
} from "@automovie/interface";

import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { sortIndexedHumanCues } from "./sortIndexedHumanCues";

/** Interleave line boundaries and emphasis cues, refusing instants outside their line. */
export function createHumanDialogueCues(
  lines: readonly IAutoMovieMotionHumanCue.ILine[],
): IAutoMovieResult<IAutoMovieScheduleCue[], IAutoMovieMotionError, IAutoMovieScheduleCue[] | null> {
  const track: IAutoMovieScheduleCue[] = [];
  for (const [index, line] of lines.entries()) {
    if (line.end < line.start)
      return {
        success: false,
        value: track.length === 0 ? null : ordered(),
        errors: [toHumanMotionError({
          kind: "parameter", axis: `lines[${index}].end`, value: line.end,
          reason: `Line ${index} ends before it starts`,
          fix: "place the end at or after the line's start",
        }, line.end)],
      };
    const cues: IAutoMovieScheduleCue[] = [{ name: "lineStart", time: line.start }];
    for (const field of ["accents", "phrases"] as const) {
      const times: readonly number[] = line[field] ?? [];
      const name: string = field === "accents" ? "accent" : "phraseEnd";
      for (const [at, time] of times.entries()) {
        if (time < line.start || time > line.end)
          return {
            success: false,
            value: track.length === 0 ? null : ordered(),
            errors: [toHumanMotionError({
              kind: "parameter", axis: `lines[${index}].${field}[${at}]`, value: time,
              feasible: { kind: "range", minimum: line.start, maximum: line.end, unit: "s" },
              reason: `Line ${index} has ${name === "accent" ? "an accent" : "a phrase end"} at ${time} s, outside its ${line.start} to ${line.end} s`,
              fix: "put the cue within its line's interval",
            }, time)],
          };
        cues.push({ name, time });
      }
    }
    for (const cue of cues) track.push(cue);
    track.push({ name: "lineEnd", time: line.end });
  }
  return { success: true, value: ordered() };

  function ordered(): IAutoMovieScheduleCue[] {
    return sortIndexedHumanCues(track.map((cue, order) => ({ cue, order })));
  }
}
