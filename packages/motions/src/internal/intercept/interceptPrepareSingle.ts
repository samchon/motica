import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanIntercept,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPlacedAction,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionPropLaunch,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanIntercept } from "../../authoring/AutoMovieMotionHumanIntercept";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { admitHumanEntryBase } from "../action-entry/requireHumanEntryBase";
import { admitHumanEntryFreeHand } from "../action-entry/requireHumanEntryFreeHand";
import { admitHumanEntryPlanted } from "../action-entry/requireHumanEntryPlanted";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/**
 * Receive an anchored launch with one hand at an authored flight second.
 */
export function interceptPrepareSingle(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanIntercept.ISingle,
): IAutoMovieResult<
  IAutoMovieMotionHumanIntercept.IPreparedSingle,
  IAutoMovieMotionError,
  Omit<IAutoMovieMotionHumanIntercept.IPreparedSingle, "part"> | IAutoMovieMotionHumanIntercept.IPreparedSingle | null
> {
  const { partner, ball, hand, intercept, anticipation, recovery }: IAutoMovieMotionHumanIntercept.ISingle = props;
  const carried: boolean = context.carrier !== undefined;
  if (!carried) {
    const standing: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["standing"]);
    if (!standing.success) return standing;
    const planted: ReturnType<typeof admitHumanEntryPlanted> = admitHumanEntryPlanted(context);
    if (!planted.success) return planted;
  }
  const free: ReturnType<typeof admitHumanEntryFreeHand> = admitHumanEntryFreeHand(context, { side: hand, axis: "hand" });
  if (!free.success) return free;
  const positive: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("intercept", intercept, {
    kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum",
  });
  if (!positive.success) return positive;
  const anchor: ReturnType<typeof context.action> = context.action(partner);
  if (!anchor.success) return anchor;
  const source: IAutoMovieMotionHumanPlacedAction = anchor.value;
  const launches: readonly IAutoMovieMotionPropLaunch[] =
    source.motion.launches.filter((launch: IAutoMovieMotionPropLaunch): boolean => launch.prop === ball);
  const launch: IAutoMovieMotionPropLaunch | undefined = launches[0];
  if (launches.length !== 1 || launch === undefined)
    return withContactWarnings(refuseHumanMotion({
      kind: "participant",
      axis: "partner",
      value: partner,
      reason: `the anchored action must publish one launch of ${ball}`,
      fix: "name the action that releases the ball",
    }, context.offset), anchor);
  const released: number = source.offset + launch.time;
  if (released < source.entryTime || released > source.end)
    return withContactWarnings(refuseHumanMotion({
      kind: "reach",
      axis: "partner",
      value: partner,
      reason: "the source playing's release lies outside its placed span",
      fix: "keep the release within the source playing's cut",
    }, context.offset), anchor);
  const minimum: number = context.offset - released + anticipation;
  const placed: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("intercept", intercept, {
    kind: "range", minimum, maximum: null, unit: "s",
  });
  if (!placed.success) return withContactWarnings(placed, anchor);
  const prepare: number = intercept - minimum;
  const contact: number = prepare + anticipation;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"approach" | "prepare" | "contact">> = AutoMovieMotionHumanPhases.sequenceResult(
    context,
    {
      phases: [
        {
          name: "approach",
          length: { type: "at", time: prepare },
          event: false,
        },
        { name: "prepare", length: { type: "at", time: contact } },
        { name: "contact", length: recovery, fixed: true },
      ],
    },
  );
  if (!clock.success) return withContactWarnings(clock, anchor);
  const phases: IAutoMovieMotionHumanPhases<"start" | "approach" | "prepare" | "contact" | "end"> = clock.value;
  const base: IAutoMovieMotionHumanPreparedPart =
    AutoMovieMotionHumanBase.entered(context, { phases });
  const supported: IAutoMovieMotionHumanActionContext = carried
    ? context
    : AutoMovieMotionHumanAuthoring.over(context, [base]);
  const closure: number = phases.time("contact");
  const prefix: Omit<IAutoMovieMotionHumanIntercept.IPreparedSingle, "part"> = { phases, base };
  const meeting: ReturnType<typeof AutoMovieMotionHumanIntercept.solve> = AutoMovieMotionHumanIntercept.solve(supported, {
      prop: ball,
      sides: [hand],
      anchor: partner,
      reachAxis: "partner",
      start: Math.max(0, released - context.offset),
      end: closure,
      time: closure,
    });
  if (!meeting.success) return withContactWarnings({ ...meeting, value: prefix }, anchor, clock);
  const caught: ReturnType<typeof AutoMovieMotionHumanIntercept.take> = AutoMovieMotionHumanIntercept.take(supported, {
      phases,
      prop: ball,
      sides: [hand],
      meeting: meeting.value,
      start: "approach",
      time: "contact",
  });
  return caught.success
    ? withContactWarnings({ ...caught, value: { ...prefix, part: caught.value } }, anchor, clock, meeting)
    : withContactWarnings({ ...caught, value: caught.value === null ? prefix : { ...prefix, part: caught.value } }, anchor, clock, meeting);
}
