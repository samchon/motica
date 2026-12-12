import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanSeated,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareSeatTransitionPart } from "../action-preparation/prepareSeatTransitionPart";
import { admitSeatTransitionTimes } from "../assisted-transitions/seat/admitSeatTransitionTimes";
import { admitStationarySeat } from "../assisted-transitions/seat/admitStationarySeat";
import { floor as humanSupportFrameFloor } from "../carrier-support/human-support-frame/floor";
import { admitExpectedHumanBase } from "../entry-support/expectHumanBase";
import { plan as risePlan } from "../floor-support/recovery/rise/plan";
import { preparePerched as seatedPreparePerched } from "../seated-placement/seated/preparePerched";
import { prepareSocket as seatedPrepareSocket } from "../seated-placement/seated/prepareSocket";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Stand up from a fixed seat over the feet, keeping the entry heading.
 */
export function baseStandUp<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IStandUp<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const admitted: ReturnType<typeof admitExpectedHumanBase> = admitExpectedHumanBase(context, "seated");
  if (!admitted.success) return admitted;
  const { phases, times, push = "thighs", to = "front" } = props;
  const seatOff: number = phases.time(times.seatOff);
  const standing: number = phases.time(times.standing);
  const timed = admitSeatTransitionTimes(seatOff, standing, phases.end);
  if (!timed.success) return timed;
  if (to !== "front") return refuseHumanMotion({
    kind: "parameter", axis: "to", value: to,
    feasible: { kind: "alternatives", values: ["front"] },
    reason: `to has no "${to}"`, fix: "set to to one of front",
  });
  const entry: IAutoMovieMotionHumanEntryState = context.entry;
  const under: number = humanSupportFrameFloor(context.body, entry);
  const socket: IAutoMovieVector3 =
    seatedPrepareSocket(context.body)(entry.posture);
  if (seatedPreparePerched(context.body)(entry, socket, under))
    return refuseHumanMotion({
      kind: "base",
      axis: "base",
      value: "a high seat with a foot off the floor",
      reason: "the grounded rise transfers weight onto planted feet",
      fix: "use a dismount for this seat",
    }, context.entry.time, socket);
  const supports = admitStationarySeat(context, phases.end);
  if (!supports.success) return supports;
  const base: IAutoMovieMotionHumanBase = entry.base;
  const seat: IAutoMovieMotionHumanSeated.ISeat | undefined =
    base.kind === "seated" ? base.seat : undefined;
  const rests: IAutoMovieMotionHumanSeated.ISeat["armrests"] = seat?.armrests;
  const armrests: boolean =
    rests?.left !== undefined && rests.right !== undefined;
  if (push === "none" || (push === "armrests" && !armrests))
    return refuseHumanMotion({
      kind: "affordance",
      axis: "push",
      value: push,
      feasible: {
        kind: "alternatives",
        values: armrests ? ["thighs", "armrests"] : ["thighs"],
      },
      reason:
        push === "none"
          ? "the grounded rise uses palm support"
          : "an armrest push requires both armrests",
      fix: "push off the thighs or provide both armrests and push off them",
    });
  const rising: IAutoMovieMotionHumanActionContext =
    push === "thighs" && seat !== undefined && rests !== undefined
      ? {
          ...context,
          entry: {
            ...entry,
            base: { kind: "seated", seat: { ...seat, armrests: {} } },
          },
        }
      : context;
  const planned: ReturnType<typeof risePlan> = risePlan({ ...rising, params: {} });
  if (!planned.success) return planned;
  const transition: ReturnType<typeof prepareSeatTransitionPart> = prepareSeatTransitionPart(
    rising,
    planned.value,
    [
      { name: "seatOff", time: seatOff },
      { name: "standing", time: standing },
    ],
    phases.end,
  );
  return withContactWarnings(transition, planned);
}
