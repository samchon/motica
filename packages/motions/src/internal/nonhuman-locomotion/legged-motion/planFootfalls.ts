import type {
  IAutoMovieMotionCycle,
  IAutoMovieMotionLegged,
  IAutoMovieSpeedProfile,
} from "@automovie/interface";
import type { ILeggedRefusal } from "../ILeggedRefusal";
import type { ILeggedPlanAdmitted } from "../ILeggedPlanAdmitted";

import { type ILeggedStancesResult } from "../leggedStances-operations/ILeggedStancesResult";
import { planLeggedStances } from "../leggedStances-operations/planLeggedStances";
import { type ILeggedStride } from "../leggedStrides-operations/ILeggedStride";
import { planLeggedStrides } from "../leggedStrides-operations/planLeggedStrides";
import { prepareLeggedStrideDuring } from "../leggedStrides-operations/prepareLeggedStrideDuring";
import type { ILeggedTablePair } from "../leggedTable-operations/ILeggedTablePair";
import { type ILeggedTableReading } from "../leggedTable-operations/ILeggedTableReading";
import { readLeggedTablePairs } from "../leggedTable-operations/readLeggedTablePairs";
import { prepareLeggedLead } from "../prepareLeggedLead";
import { admitLeggedFootfalls } from "./admitLeggedFootfalls";
import { prepareLeggedFootfallClock } from "./prepareLeggedFootfallClock";
import { prepareLeggedStrideFootfalls } from "./prepareLeggedStrideFootfalls";

/**
 * Footfall planning shared by the cue-only and posed plans.
 */
export function planFootfalls<Gait extends string, Effector extends string>(
  props: IAutoMovieMotionLegged.IProps<Gait, Effector, string>,
  reading: ILeggedTableReading<Gait, Effector>,
):
  | ILeggedPlanAdmitted<Gait, Effector>
  | ILeggedRefusal {
  const defect: ILeggedRefusal | null = admitLeggedFootfalls(
    props,
  );
  if (defect !== null) return defect;
  // `admitLeggedFootfalls` refuses a timed or jerk-capped trajectory, whose profile is null.
  const profile: IAutoMovieSpeedProfile.IProfile = props.trajectory.profile!;
  const standing: boolean = props.trajectory.at(profile.start).speed === 0;
  const strides: ILeggedStride<Gait>[] | ILeggedRefusal =
    planLeggedStrides({
      reading,
      trajectory: props.trajectory,
      profile,
      cues: props.cues ?? [],
      direct: props.transition?.direct ?? 1,
      dissociating: props.transition?.dissociating ?? 2.5,
      lead: prepareLeggedLead(props.trajectory),
      standing,
    });
  if (!Array.isArray(strides)) return strides;
  // The stride in progress and each stride's pairs, stated once and read by
  // the stances, their cues and the published clock.
  const during: (t: number) => ILeggedStride<Gait> =
    prepareLeggedStrideDuring(strides);
  const pairs: ILeggedTablePair<Effector>[][] = strides.map(
    (stride: ILeggedStride<Gait>): ILeggedTablePair<Effector>[] =>
      readLeggedTablePairs(reading, stride.slots),
  );
  const feet: ILeggedStancesResult<Effector> | ILeggedRefusal =
    planLeggedStances({
      reading,
      strides,
      during,
      pairs,
      trajectory: props.trajectory,
    });
  if ("success" in feet) return feet;
  // Each stride's footfalls, stated once and read by the published clock too.
  const footfalls: IAutoMovieMotionCycle.IFootfall[][] = strides.map(
    prepareLeggedStrideFootfalls(reading),
  );
  return {
    success: true,
    value: {
      cycle: prepareLeggedFootfallClock(strides, during, footfalls),
      strides: strides.map(
        (
          stride: ILeggedStride<Gait>,
        ): IAutoMovieMotionLegged.IStride<Gait, Effector> => ({
          index: stride.index,
          start: stride.start,
          end: stride.end,
          gait: stride.gait,
          lead: stride.lead,
          footfalls: footfalls[stride.index]!,
          settled: stride.settled,
          pairs: pairs[stride.index]!.map(
            (found: ILeggedTablePair<Effector>): IAutoMovieMotionLegged.IPair<Effector> =>
              found.pair,
          ),
        }),
      ),
      stances: feet.stances,
      instants: feet.instants,
    },
  };
}
