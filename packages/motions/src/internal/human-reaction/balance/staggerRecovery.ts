import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanStagger,
  IAutoMovieVector3,
} from "@automovie/interface";

import { readMotionManner } from "../../phase-clock/readMotionManner";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { HUMAN_TARGET_DEFAULTS } from "../../reference-frames/HUMAN_TARGET_DEFAULTS";
import { prepareHumanFramePoint } from "../../reference-frames/prepareHumanFramePoint";
import { STRIKING_TARGET_LOOK_BACK } from "../../striking-target/STRIKING_TARGET_LOOK_BACK";
import { humanTimingSeconds } from "./humanTimingSeconds";
import { prepareReactionSourceAt } from "./reaction-source/prepareReactionSourceAt";
import { STAGGER_RIGHTING } from "./stagger-bounds/STAGGER_RIGHTING";
import {
  prepareStaggerPendulumEntry,
} from "./stagger-pendulum-entry/prepareStaggerPendulumEntry";
import type { IStaggerRecovery } from "./stagger-recover/IStaggerRecovery";
import { prepareStaggerRecovery } from "./stagger-recover/prepareStaggerRecovery";
import type { IAdmittedStagger } from "./stagger-recovery/IAdmittedStagger";
import type { StaggerFixedEntry } from "./stagger-recovery/StaggerFixedEntry";
import { admitHumanNumericRange } from "../../human-refusal-diagnostics/admitHumanNumericRange";
import { readHumanValidation } from "../../human-refusal-diagnostics/readHumanValidation";

/**
 * Admit a stagger: read its push and lay the recovery that catches it.
 *
 * @param context The stagger's context.
 * @returns The push, the entry geometry and the recovery, null when no
 *   `STEPS` recovery steps catch the push.
 *   A nonpositive speed, an invalid manner or a missing source returns a finding.
 */
export function staggerRecovery(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanStagger.IParams>,
): IAutoMovieResult<IAdmittedStagger, IAutoMovieMotionError, null> {
  const p: IAutoMovieMotionHumanStagger.IParams = context.params;
  const speed: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("speed", p.speed, {
    kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "m/s",
  });
  if (!speed.success) return speed;
  const manner: ReturnType<typeof readMotionManner> = readMotionManner(context, p.manner);
  if (!manner.success) return manner;
  const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
  const duration: ReturnType<typeof humanTimingSeconds> = humanTimingSeconds(STAGGER_RIGHTING);
  if (!duration.success) return withContactWarnings(duration, manner);
  const righting: number = manner.value.tempo * duration.value;

  // The push, read where its source is as the plan begins, the causal read
  // a reaction makes (`ReactionSource`), and the recovery it asks for.
  const reading: ReturnType<typeof readHumanValidation<ReturnType<ReturnType<typeof prepareReactionSourceAt>>>> =
    readHumanValidation(context, (): ReturnType<ReturnType<typeof prepareReactionSourceAt>> =>
      prepareReactionSourceAt(context, p.target, HUMAN_TARGET_DEFAULTS.ahead)(
        context.offset - STRIKING_TARGET_LOOK_BACK, entry,
      ),
    -STRIKING_TARGET_LOOK_BACK);
  if (!reading.success) return withContactWarnings(reading, manner, duration);
  const target: ReturnType<ReturnType<typeof prepareReactionSourceAt>> = reading.value;
  if (!target.success) return withContactWarnings(target, manner, duration, reading);
  const source: IAutoMovieVector3 = target.value.point;
  const away: IAutoMovieVector3 = {
    x: entry.root.x - source.x,
    y: 0,
    z: entry.root.z - source.z,
  };
  const heading: IAutoMovieVector3 =
    AutoMovieEngineVector3.length(away) > 1e-6
      ? AutoMovieEngineVector3.normalize(away)
      : prepareHumanFramePoint({
          origin: { x: 0, y: 0, z: 0 },
          yaw: entry.yaw,
        })({ x: 0, y: 0, z: -1 });
  const push: IAutoMovieVector3 = AutoMovieEngineVector3.normalize({
    ...heading,
    y: 0,
  });
  const fixed: StaggerFixedEntry = prepareStaggerPendulumEntry(
    context.body,
    context.entry,
  );
  const catches: (speed: number) => IStaggerRecovery | null =
    prepareStaggerRecovery(
      context.body,
      context.entry,
      push,
      righting,
      true,
      fixed,
    );
  return withContactWarnings({ success: true, value: { push, righting, fixed, recovery: catches(speed.value), catches } }, manner, duration, reading, target);
}
