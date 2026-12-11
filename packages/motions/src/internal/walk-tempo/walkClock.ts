import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanWalkGait,
  IAutoMovieMotionHumanWalkParams,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareWalkStation } from "../locomotion/prepareWalkStation";
import type { IPreparedWalkStation } from "../locomotion/IPreparedWalkStation";
import { type IWalkStationPlan } from "./IWalkStationPlan";
import { type IWalkTempoClock } from "./IWalkTempoClock";
import { type IWalkTempoPlan } from "./IWalkTempoPlan";
import { retimeWalk } from "./retimeWalk";
import { prepareUnevenness } from "./walk-clock/prepareUnevenness";
import { walkClockEntrainment } from "./walkClockEntrainment";
import type { IWalkDrill } from "../locomotion/IWalkDrill";
import { walkTempo } from "./walkTempo";

/**
 * A stepping plan's timing, the last step of `walk.locomote`: the steps taken a
 * little unevenly in time, called externally, or entrained to a beat track
 * when the walker locks to one. A gait that draws its own tempo keeps a
 * moving station by speed matching.
 *
 * A stride time varies by 3 % in a novice down to 1 % in an expert (the 1 to 3
 * % of healthy adults, Hausdorff; the mapping onto skill is provisional), which
 * each step's own draw carries as the square root of two times that, two
 * independent steps making a stride (`walkTempo`). On a beat track a locked
 * walker lands each strike by its phase correction toward its beat
 * (`walkCadence`, `walkTempo.entrainment`). A cadenced gait keeps its count,
 * its station kept by the length of its steps when it was planned
 * (`walkStation.cadenced`); any other keeps its station by matching the slot's
 * speed (`walkStation`).
 * @param context The walk's context, its station resolved.
 * @param planned The stepping plan on its own clock.
 * @param gait The gait.
 * @param clock The entrained clock already used to plan a timed station, when
 * present.
 * @returns The plan on its film clock.
 */
export function walkClock(
  context: IAutoMovieMotionHumanActionContext<
    Omit<IAutoMovieMotionHumanWalkParams, "pace">
  >,
  planned: IWalkTempoPlan,
  gait: IAutoMovieMotionHumanWalkGait,
  clock?: IWalkTempoClock | null,
  station?: IPreparedWalkStation,
  drill?: IWalkDrill,
): IAutoMovieResult<IWalkStationPlan, IAutoMovieMotionError> {
  const entrained: ReturnType<typeof walkClockEntrainment> = clock === undefined
    ? walkClockEntrainment(context, planned, drill)
    : { success: true as const, value: clock, warnings: undefined };
  const placed: IWalkTempoClock | null = entrained.value;
  const tempo: IWalkStationPlan =
    placed !== null
      ? retimeWalk(planned, placed)
      : gait.called === true
        ? planned
        : walkTempo(planned, prepareUnevenness(context, gait), gait.limp);

  // A gait that draws its own tempo keeps its station by matching the slot's speed; a cadenced one keeps its count.
  const stationed: IAutoMovieResult<IWalkStationPlan, IAutoMovieMotionError> =
    station === undefined || gait.called === true
    ? { success: true, value: tempo }
    : prepareWalkStation(
        context,
        tempo,
        station.point,
        context.offset,
        station.end,
      );
  const warnings: IAutoMovieMotionError[] = [...(entrained.warnings ?? []), ...(stationed.warnings ?? [])];
  const notes: Pick<IAutoMovieResult<unknown, IAutoMovieMotionError>, "warnings"> = warnings.length === 0 ? {} : { warnings };
  if (entrained.success && stationed.success) return { ...stationed, ...notes };
  return {
    success: false,
    value: {
      ...stationed.value,
      events: stationed.value.events.filter(({ name }) => name !== "arrive"),
    },
    errors: [
      ...(entrained.success ? [] : entrained.errors),
      ...(stationed.success ? [] : stationed.errors),
    ],
    ...notes,
  };
}
