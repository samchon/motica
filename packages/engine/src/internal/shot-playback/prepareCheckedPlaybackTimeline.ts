import type {
  IAutoMovieConstraintError,
  IAutoMoviePlaybackEntry,
  IAutoMoviePreparePlaybackTimeline,
  IAutoMovieResult,
  IAutoMovieSequence,
  IAutoMovieShot,
} from "@automovie/interface";

import { overflowsBinary64 } from "../binary64/overflowsBinary64";
import type { IAuthoredShot } from "../film-shared/IAuthoredShot";
import type { ICheckedPlaybackPrefix } from "./ICheckedPlaybackPrefix";

/** Lay out an independently supplied cut and its source shots. */
export function prepareCheckedPlaybackTimeline(
  sequence: IAutoMovieSequence,
  shots: readonly IAutoMovieShot[],
): IAutoMovieResult<IAutoMoviePreparePlaybackTimeline.IResult, IAutoMovieConstraintError, ICheckedPlaybackPrefix | null> {
  const errors: IAutoMovieConstraintError[] = [];
  function report(
    kind: "type" | "range" | "temporal",
    path: string,
    value: unknown,
    expected: string,
    reason: string,
    fix: string,
  ): void {
    errors.push({ domain: "constraint", kind, severity: "error", path, value, expected, reason, fix });
  }
  if (sequence.shots.length === 0)
    report("type", "$input.sequence.shots", sequence.shots, "A nonempty shot sequence",
      `sequence "${sequence.id}" must contain at least one shot`,
      "Supply the played entries of the film cut.");
  const shotById: Map<string, IAuthoredShot> = new Map();
  const ambiguous: Set<string> = new Set();
  for (const [index, shot] of shots.entries()) {
    const existing: IAuthoredShot | undefined = shotById.get(shot.id);
    if (existing !== undefined) {
      report("type", `$input.shots[${index}].id`, shot.id, "A unique source shot id",
        `shot id "${shot.id}" is duplicated at shots[${index}].id; first declared at shots[${existing.index}].id`,
        "Supply one source shot for each id the cut plays.");
      ambiguous.add(shot.id);
    }
    else shotById.set(shot.id, { shot, index });
  }
  const entries: IAutoMoviePlaybackEntry[] = [];
  let cursor: number | null = 0;
  let prefixEnd: number = 0;
  let cueEnd: number | null = null;
  for (const [index, entry] of sequence.shots.entries()) {
    const path: string = `$input.sequence.shots[${index}]`;
    const invalidOpening: boolean = index === 0 && entry.transition !== null;
    if (invalidOpening)
      report("temporal", `${path}.transition`, entry.transition, "An opening hard cut",
        "sequence.shots[0].transition has nothing to transition from",
        "Start with a hard cut or place a shot before the transition.");
    const found: IAuthoredShot | undefined = shotById.get(entry.shot);
    if (found === undefined)
      report("type", `${path}.shot`, entry.shot, "An id from the supplied shots",
        `sequence shot "${entry.shot}" at sequence.shots[${index}].shot was not provided`,
        "Supply the source shot or change the sequence entry.");
    const rate: number = entry.playbackRate ?? 1;
    const played: number | null = found === undefined ? null : (entry.trim?.duration ?? found.shot.duration) / rate;
    const start: number | null = cursor === null ? null : cursor - (entry.transition?.duration ?? 0);
    const end: number | null = start === null || played === null ? null : start + played;
    const invalidRate: boolean =
      rate !== 1 &&
      (rate <= 0 ||
        (played !== null && (played <= 0 || overflowsBinary64(played))) ||
        (end !== null && start !== null && end <= start));
    if (invalidRate)
      report("range", `${path}.playbackRate`, rate, "A positive rate with a representable output span",
        `sequence.shots[${index}].playbackRate must be positive and produce a representable output span`,
        "Choose a playback rate and trim that occupy a positive span on the output clock.");
    if (invalidOpening || invalidRate || found === undefined || ambiguous.has(entry.shot)) {
      if (start !== null) cueEnd = Math.min(prefixEnd, start);
      cursor = null;
      continue;
    }
    cursor = end;
    if (start !== null && played !== null && end !== null) {
      entries.push({
        entry: index, shot: entry.shot, start, played,
        offset: entry.trim?.start ?? 0,
        ...(rate === 1 ? {} : { playbackRate: rate }),
      });
      prefixEnd = end;
    }
  }
  const value: IAutoMoviePreparePlaybackTimeline.IResult =
    { timeline: { entries, runtime: prefixEnd }, shotById };
  return errors.length === 0
    ? { success: true, value }
    : { success: false, value: entries.length === 0 ? null : { ...value, cueEnd }, errors };
}
