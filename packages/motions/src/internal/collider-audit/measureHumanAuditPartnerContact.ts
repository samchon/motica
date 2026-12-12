import type {
  IAutoMovieConstraintError,
  IAutoMovieMotionHumanAuditMotion,
  IAutoMovieMotionHumanAuditPartner,
  IAutoMovieResult,
} from "@automovie/interface";

import { readHumanAuditSampleTimes } from "../motion-audit-timing/readHumanAuditSampleTimes";
import type { IHumanAuditPartners } from "./IHumanAuditPartners";
import { measureHumanAuditPartnerPair } from "./measureHumanAuditPartnerPair";
import { placeHumanAuditPartners } from "./placeHumanAuditPartners";

/**
 * Keep each body's worst directed overlap of two people in pair order.
 *
 * Each person is placed once at every audit sample, and only the samples
 * where their boxes of bounding spheres meet are read
 * (`placeHumanAuditPartners`, `measureHumanAuditPartnerPair`).
 *
 * @param motion The motion the two play in.
 * @param one The first person.
 * @param other The second person.
 * @param rate The audit rate, samples per second.
 * @returns The worst overlap and every kept pair, deepest first.
 */
export function measureHumanAuditPartnerContact(
  motion: IAutoMovieMotionHumanAuditMotion,
  one: IAutoMovieMotionHumanAuditPartner.IPerson,
  other: IAutoMovieMotionHumanAuditPartner.IPerson,
  rate: number = 24,
): IAutoMovieResult<IAutoMovieMotionHumanAuditPartner.IResult, IAutoMovieConstraintError> {
  const times: number[] = readHumanAuditSampleTimes(0, motion.end, rate);
  const { placed, candidates }: IHumanAuditPartners = placeHumanAuditPartners(
    motion,
    [one, other],
    times,
  );
  // Two people whose boxes never meet read no sample.
  return measureHumanAuditPartnerPair(
    placed[0]!,
    placed[1]!,
    times,
    candidates[0]?.meets ?? new Uint8Array(times.length),
  );
}
