import type {
  IAutoMovieConstraintError,
  IAutoMovieMotionHumanAudit,
  IAutoMovieMotionHumanAuditContinuity,
  IAutoMovieMotionHumanAuditMotion,
  IAutoMovieMotionHumanAuditTangle,
  IAutoMovieMotionHumanBody,
} from "@automovie/interface";

import { measure as autoMovieMotionHumanAuditTangleMeasure } from "../collider-audit/auto-movie-motion-human-audit-tangle/measure";
import { measureHumanAuditGroundPenetration } from "../floor-contact-audit/measureHumanAuditGroundPenetration";
import { measureHumanAuditPlantedTravel } from "../floor-contact-audit/measureHumanAuditPlantedTravel";
import { measureHumanAuditContinuity } from "../motion-continuity-audit/measureHumanAuditContinuity";
import { measureHumanAuditBalance } from "../support-balance-audit/measureHumanAuditBalance";
import { HUMAN_MOTION_AUDIT_LIMITS } from "./HUMAN_MOTION_AUDIT_LIMITS";
import { prepareHumanMotionAuditFrames } from "./prepareHumanMotionAuditFrames";

/** Evaluate shared grid bones once before applying the selected bounds. */
export function runHumanMotionAudit(
  source: IAutoMovieMotionHumanAuditMotion,
  subject: string,
  body: IAutoMovieMotionHumanBody,
  options: IAutoMovieMotionHumanAudit.IOptions = {},
): IAutoMovieMotionHumanAudit.IReport {
  const rate: number = options.rate ?? 24;
  const motion: IAutoMovieMotionHumanAuditMotion = prepareHumanMotionAuditFrames(
    source,
    subject,
    rate,
  );
  const limits: IAutoMovieMotionHumanAudit.ILimits = {
    ...HUMAN_MOTION_AUDIT_LIMITS,
    ...options.limits,
  };
  const measures: IAutoMovieMotionHumanAudit.IReport["measures"] = {};
  let pairs: IAutoMovieMotionHumanAuditTangle.IPair[] = [];
  let errors: readonly IAutoMovieConstraintError[] | undefined;
  if (limits.tangle !== null) {
    const tangle: ReturnType<typeof autoMovieMotionHumanAuditTangleMeasure> =
      autoMovieMotionHumanAuditTangleMeasure(motion, subject, body, rate);
    measures.tangle = tangle.value.worst;
    pairs = tangle.value.pairs;
    if (!tangle.success) errors = tangle.errors;
  }
  if (limits.floor !== null)
    measures.floor = measureHumanAuditGroundPenetration(
      motion,
      subject,
      body,
      rate,
    );
  if (limits.slip !== null)
    measures.slip = measureHumanAuditPlantedTravel(
      "slip",
      motion,
      subject,
      body,
      rate,
    );
  if (limits.lift !== null)
    measures.lift = measureHumanAuditPlantedTravel(
      "lift",
      motion,
      subject,
      body,
      rate,
    );
  if (
    limits.jump !== null ||
    limits.reversal !== null ||
    limits.speed !== null
  ) {
    const continuity: IAutoMovieMotionHumanAuditContinuity.IResult =
      measureHumanAuditContinuity(
        motion,
        subject,
        rate,
        limits.jump ?? HUMAN_MOTION_AUDIT_LIMITS.jump,
        limits.reversal ?? HUMAN_MOTION_AUDIT_LIMITS.reversal,
      );
    if (limits.jump !== null) measures.jump = continuity.jump;
    if (limits.reversal !== null) measures.reversal = continuity.reversal;
    if (limits.speed !== null) measures.speed = continuity.speed;
  }
  if (limits.balance !== null)
    measures.balance = measureHumanAuditBalance(
      motion,
      subject,
      body,
      rate,
    );
  const findings: IAutoMovieMotionHumanAudit.IFinding[] = [];
  for (const [check, measure, limit] of [
    ["tangle", measures.tangle, limits.tangle],
    ["floor", measures.floor, limits.floor],
    ["slip", measures.slip, limits.slip],
    ["lift", measures.lift, limits.lift],
    ["jump", measures.jump, limits.jump],
    ["reversal", measures.reversal, limits.reversal],
    ["speed", measures.speed, limits.speed],
    ["balance", measures.balance, limits.balance],
  ] as const)
    if (
      measure !== undefined &&
      limit !== null &&
      measure.value > limit + 1e-9
    )
      findings.push({ check, limit, ...measure });
  return { measures, pairs, findings, ...(errors === undefined ? {} : { errors }) };
}
