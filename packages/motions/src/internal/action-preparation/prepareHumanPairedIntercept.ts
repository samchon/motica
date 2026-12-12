import type {
  AutoMovieMotionHumanChannel,
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanCatchObject,
  IAutoMovieMotionHumanIntercept,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { motionHumanChannel } from "../action-channels/motionHumanChannel";
import { admitHumanEntryBase } from "../action-entry/requireHumanEntryBase";
import { admitHumanEntryFreeHand } from "../action-entry/requireHumanEntryFreeHand";
import { admitHumanEntryPlanted } from "../action-entry/requireHumanEntryPlanted";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareStageCatch } from "../prop-interception/prepareStageCatch";
import type { IHumanPlan } from "./IHumanPlan";
import { planHumanAction } from "./planHumanAction";
import { prepareHumanPlan } from "./prepareHumanPlan";
import { readPreparedHumanPlan } from "./readPreparedHumanPlan";

/** Bind the staged spherical reception and the base it takes over. */
export function prepareHumanPairedIntercept(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanIntercept.IPaired,
): IAutoMovieResult<IAutoMovieMotionHumanIntercept.IPreparedPaired, IAutoMovieMotionError, Omit<IAutoMovieMotionHumanIntercept.IPreparedPaired, "part"> | null> {
  const carried: boolean = context.carrier !== undefined;
  if (!carried) {
    const standing: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["standing"]);
    if (!standing.success) return standing;
    const planted: ReturnType<typeof admitHumanEntryPlanted> = admitHumanEntryPlanted(context);
    if (!planted.success) return planted;
  }
  const left: ReturnType<typeof admitHumanEntryFreeHand> = admitHumanEntryFreeHand(context, { side: "left", axis: "hands" });
  if (!left.success) return left;
  const right: ReturnType<typeof admitHumanEntryFreeHand> = admitHumanEntryFreeHand(context, { side: "right", axis: "hands" });
  if (!right.success) return right;
  const { partner, ball, intercept }: IAutoMovieMotionHumanIntercept.IPaired = props;
  const staged: ReturnType<typeof prepareStageCatch> = prepareStageCatch({
    ...context,
    params: { partner, ball, intercept, hands: "two" },
  });
  function preview(
    refused: IAutoMovieResult.IFailure<IAutoMovieMotionHumanActionPlan | null, IAutoMovieMotionError>,
  ): ReturnType<typeof prepareHumanPairedIntercept> {
    if (refused.value === null) return { ...refused, value: null };
    const motion: IHumanPlan = planHumanAction(refused.value, true);
    const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"waiting">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "waiting", length: motion.end, fixed: true, event: false }],
    });
    if (!clock.success) return withContactWarnings({ ...clock, errors: [...refused.errors, ...clock.errors] }, refused);
    return withContactWarnings({
      success: false,
      errors: refused.errors,
      value: { phases: clock.value, base: prepareHumanPlan(motion) },
    }, refused, clock);
  }
  if (!staged.success) return preview(staged);
  const { plan, launch }: typeof staged.value = staged.value;
  if (launch.sphere === undefined)
    return withContactWarnings(refuseHumanMotion({
      kind: "affordance",
      axis: "ball",
      value: ball,
      reason: "a paired catch needs a spherical launch",
      fix: "use a launch that declares the ball's sphere",
    }, context.offset), staged);
  const fitted: ReturnType<typeof readPreparedHumanPlan> = readPreparedHumanPlan(plan);
  if (!fitted.success) return preview(withContactWarnings(fitted, staged));
  // The trajectory preparation supplies the readers. The staged plan owns
  // the hands and their capture receipts.
  const motion: IHumanPlan = planHumanAction(
    {
      ...fitted.value,
      ...(plan.hands === undefined ? {} : { hands: plan.hands }),
      ...(plan.holds === undefined ? {} : { holds: plan.holds }),
    },
    true,
  );
  const events: IAutoMovieMotionHumanCatchObject.IPlan["events"] = plan.events;
  const reach: number = events[0]!.time;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<string>> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "waiting", length: { type: "at", time: reach }, event: false },
        ...events.map(
          (event: IAutoMovieMotionEvent, i: number): IAutoMovieMotionHumanPhases.IPhase => ({
            name: event.name,
            length: { type: "at", time: events[i + 1]?.time ?? plan.end },
          }),
        ),
      ],
    });
  if (!clock.success) return withContactWarnings(clock, staged, fitted);
  const phases: IAutoMovieMotionHumanPhases<string> = clock.value;
  const channels: readonly AutoMovieMotionHumanChannel[] = [
    "leftArm",
    "leftHand",
    "rightArm",
    "rightHand",
  ];
  const entered: IAutoMovieMotionHumanPreparedPart =
    AutoMovieMotionHumanBase.entered(context, { phases });
  const base: IAutoMovieMotionHumanPreparedPart = carried
    ? entered
    : {
        ...entered,
        // The entered joints rank after the fitted posture track. End the
        // arm and digit writers as the reach takes over those channels.
        tracks: entered.tracks.flatMap(
          (track: IAutoMovieMotionHumanPreparedTrack): IAutoMovieMotionHumanPreparedTrack[] => {
            if (
              track.type !== "joint" ||
              !channels.includes(motionHumanChannel(track.bone))
            )
              return [track];
            return reach > track.start ? [{ ...track, end: reach }] : [];
          },
        ),
      };
  return withContactWarnings({
    success: true,
    value: {
      phases,
      base,
      part: prepareHumanPlan(
        { ...motion, events: [], contacts: [] },
        { name: "stageCatch.palms", channels, start: reach, end: plan.end },
      ),
    },
  }, staged, fitted, clock);
}
