import type {
  AutoMovieMotionHumanChannel,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanPreparedDrive,
  IAutoMovieMotionHumanPreparedPosture,
  IAutoMovieMotionPropDrive,
  IAutoMovieMotionWeaponContact,
} from "@automovie/interface";

import { prepareHumanStopScalarCurve } from "../prepared-tracks/prepareHumanStopScalarCurve";
import type { IHumanPlan } from "./IHumanPlan";

/** Lower an already selected action without running its deferred placement. */
export function planHumanAction(
  plan: IAutoMovieMotionHumanActionPlan,
  settled: boolean = false,
): IHumanPlan {
  const { preparePlaced }: IAutoMovieMotionHumanActionPlan = plan;
  const { read, prepareRead }: IAutoMovieMotionHumanPreparedPosture.IReads =
    readPlan(plan);
  return {
    end: plan.end,
    events: plan.events,
    ...(plan.contact === undefined ? {} : { decisive: plan.contact }),
    contacts: plan.contacts,
    posture: read,
    ...(prepareRead === undefined ? {} : { preparePosture: prepareRead }),
    ...(plan.enteredChannels === undefined
      ? {}
      : { enteredChannels: plan.enteredChannels }),
    ...(plan.legsStill === undefined ? {} : { legsStill: plan.legsStill }),
    ...(plan.follows === undefined ? {} : { follows: plan.follows }),
    ...(plan.still === undefined ? {} : { still: plan.still }),
    ...(plan.balanceWindow === undefined
      ? {}
      : { balanceWindow: plan.balanceWindow }),
    ...(plan.physicalWindow === undefined
      ? {}
      : { physicalWindow: plan.physicalWindow }),
    ...(preparePlaced === undefined ? {} : { preparePlaced }),
    ...(settled === true || plan.stop === undefined
      ? {}
      : {
          stop: (
            contacts: readonly IAutoMovieMotionWeaponContact[],
          ): IAutoMovieMotionHumanPreparedPosture.IReads => {
            plan.stop!(contacts);
            return readPlan(plan);
          },
        }),
    ...(plan.verifyDisplayed === undefined
      ? {}
      : { verifyDisplayed: plan.verifyDisplayed }),
    ...(plan.hands === undefined ? {} : { hands: plan.hands }),
    ...(plan.base === undefined ? {} : { base: plan.base }),
    ...(plan.holds === undefined ? {} : { holds: plan.holds }),
    ...(plan.claims === undefined ? {} : { claims: plan.claims }),
    ...(plan.mounts === undefined ? {} : { mounts: plan.mounts }),
    ...(plan.wears === undefined ? {} : { wears: plan.wears }),
    ...(plan.defaults === undefined ? {} : { defaults: plan.defaults }),
    ...(plan.variations === undefined ? {} : { variations: plan.variations }),
    ...(plan.wields === undefined ? {} : { wields: plan.wields }),
    driven: (plan.drives ?? []).map(
      (
        drive: IAutoMovieMotionPropDrive,
      ): IAutoMovieMotionHumanPreparedDrive => {
        const start: number = drive.start * plan.end;
        const end: number = drive.end * plan.end;
        return {
          prop: drive.prop,
          articulation: drive.articulation,
          travel: prepareHumanStopScalarCurve(
            { type: "stop", time: start, value: drive.travel(start) },
            { type: "stop", time: end, value: drive.travel(end) },
          ),
        };
      },
    ),
  };

  /** The full and channel-specific readers of the same prepared result. */
  function readPlan(
    plan: IAutoMovieMotionHumanActionPlan,
  ): IAutoMovieMotionHumanPreparedPosture.IReads {
    const { preparePosture }: IAutoMovieMotionHumanActionPlan = plan;
    return {
      read: plan.posture.bind(plan),
      ...(preparePosture === undefined
        ? {}
        : {
            prepareRead: (
              channels: readonly AutoMovieMotionHumanChannel[],
            ): IAutoMovieMotionHumanActionPlan.Read =>
              preparePosture.call(plan, channels),
          }),
    };
  }
}
