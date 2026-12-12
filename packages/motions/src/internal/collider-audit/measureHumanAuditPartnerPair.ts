import type {
  IAutoMovieConstraintError,
  IAutoMovieMotionHumanAuditPartner,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IHumanAuditPartnerDirection } from "./IHumanAuditPartnerDirection";
import type { IHumanAuditPartnerPlaced } from "./IHumanAuditPartnerPlaced";
import type { IHumanAuditPartnerRecord } from "./IHumanAuditPartnerRecord";
import { prepareEnteringReadings } from "./auto-movie-motion-human-audit-tangle-margin/prepareEnteringReadings";
import { prepareHumanAuditPartnerRecord } from "./prepareHumanAuditPartnerRecord";

/**
 * Keep each body's worst directed overlap of two placed people in pair order.
 *
 * A directed part pair read at a sample is next read at the first sample its
 * margin does not certify (`advanceGrid`). Samples where the two people's
 * boxes are apart are not read: no part pair can read a depth there, so its
 * record cannot grow. A part pair gets its record when first read.
 *
 * @param one The first person, placed, with a frame at every sample `meets`.
 * @param other The second person, placed, likewise.
 * @param times The audit samples, seconds.
 * @param meets Per sample, 1 where the two people's boxes meet.
 * @returns The worst overlap and every kept pair, deepest first.
 */
export function measureHumanAuditPartnerPair(
  one: IHumanAuditPartnerPlaced,
  other: IHumanAuditPartnerPlaced,
  times: readonly number[],
  meets: Uint8Array,
): IAutoMovieResult<IAutoMovieMotionHumanAuditPartner.IResult, IAutoMovieConstraintError> {
  const pairs: IAutoMovieMotionHumanAuditPartner.IPair[] = [];
  const errors: IAutoMovieConstraintError[] = [];
  const pairIndex: Map<string, number> = new Map();
  let sampleIndex: number = 0;
  const directions: readonly (IHumanAuditPartnerDirection & {
    readonly isDue: (index: number) => boolean;
  })[] = [
    [one, other],
    [other, one],
  ].map(([from, to]: IHumanAuditPartnerPlaced[]) => {
    const records: (IHumanAuditPartnerRecord | undefined)[] = new Array(
      from!.model.parts.length * to!.model.parts.length,
    );
    return {
      from: from!,
      to: to!,
      read: prepareEnteringReadings(from!.model, to!.model),
      records,
      isDue: (index: number): boolean =>
        sampleIndex >= (records[index]?.due ?? 0),
    };
  });
  for (let k: number = 0; k < times.length; k++) {
    if (meets[k] === 0) continue;
    sampleIndex = k;
    for (const direction of directions) {
      const { from, to, read, records, isDue } = direction;
      const readings = read(from.frames[k]!, to.frames[k]!, isDue);
      for (let r: number = 0; r < readings.length; ++r) {
        const { index, base, apart, depth, pair } = readings[r]!;
        // A pair read here cannot add to its record while both segments
        // travel less than its base plus the depth recorded for it (the
        // nanometre a depth must pass to be recorded at all, before any); a
        // pair whose bounding spheres were apart is not read before the two
        // travel the gap between them.
        const record: IHumanAuditPartnerRecord = (records[index] ??=
          prepareHumanAuditPartnerRecord(direction, index, times.length));
        record.recorded = Math.max(record.recorded, depth);
        const advance: ReturnType<IHumanAuditPartnerRecord["advance"]> =
          record.advance(k, apart ? base : base + record.recorded);
        record.due = advance.value;
        if (!advance.success)
          for (const error of advance.errors)
            errors.push({
              ...error,
              location: { ...error.location, subject: from.person.subject, filmTime: times[k]! },
            });
        if (pair === undefined) continue;
        const subject: string = from.person.subject;
        const found: IAutoMovieMotionHumanAuditPartner.IPair = {
          subject,
          part: pair.a,
          other: to.person.subject,
          into: pair.b,
          depth,
          time: times[k]!,
        };
        // A subject's part is kept once for the bone of the other it enters.
        const key: string = `${subject}\0${pair.a}\0${pair.b}`;
        const place: number | undefined = pairIndex.get(key);
        if (place === undefined) {
          pairIndex.set(key, pairs.length);
          pairs.push(found);
        } else if (depth > pairs[place]!.depth) {
          pairs[place] = found;
        }
      }
    }
  }
  pairs.sort(
    (
      x: IAutoMovieMotionHumanAuditPartner.IPair,
      y: IAutoMovieMotionHumanAuditPartner.IPair,
    ): number => y.depth - x.depth,
  );
  const top: IAutoMovieMotionHumanAuditPartner.IPair | undefined = pairs[0];
  const value: IAutoMovieMotionHumanAuditPartner.IResult = {
    worst:
      top === undefined
        ? { value: 0, time: 0, where: "none" }
        : {
            value: top.depth,
            time: top.time,
            where: `${top.subject} ${top.part} in ${top.other} ${top.into}`,
          },
    pairs,
  };
  return errors.length === 0 ? { success: true, value } : { success: false, value, errors };
}
