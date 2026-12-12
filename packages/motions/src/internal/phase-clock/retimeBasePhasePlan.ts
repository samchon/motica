import {
  AutoMovieEngineMath,
  AutoMovieEngineMotionKeyCurve,
} from "@automovie/engine";
import type {
  AutoMovieMotionHumanChannel,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanContactWindow,
} from "@automovie/interface";

import type { IHumanPlan } from "../action-preparation/IHumanPlan";
import { admitHumanKeyCurve } from "../prepared-tracks/admitHumanKeyCurve";
import type { IBasePhaseKey } from "./IBasePhaseKey";

/** Map a source plan to the authored clock before applying film-time support. */
export function retimeBasePhasePlan(
  plan: IHumanPlan,
  keys: readonly IBasePhaseKey[],
  end: number,
  events: readonly IAutoMovieMotionEvent[],
  context?: Pick<IAutoMovieMotionHumanActionContext, "subject" | "offset">,
): IAutoMovieResult<IHumanPlan, IAutoMovieMotionError, null> {
  const curve: IAutoMovieResult<AutoMovieEngineMotionKeyCurve.IPrepared, IAutoMovieMotionError, null> = admitHumanKeyCurve(
    AutoMovieEngineMotionKeyCurve.prepare(
      keys.map(
        ({ time, source }: IBasePhaseKey): AutoMovieEngineMotionKeyCurve.IKey => ({
          type: "pass",
          time,
          value: source,
        }),
      ),
    ),
    context,
  );
  if (!curve.success) return curve;
  const clock: AutoMovieEngineMotionKeyCurve.IPrepared = curve.value;
  const opening: IBasePhaseKey = keys[0]!;
  const closing: IBasePhaseKey = keys[keys.length - 1]!;
  const contacts: IAutoMovieMotionHumanContactWindow[] = plan.contacts.map(
    (contact: IAutoMovieMotionHumanContactWindow): IAutoMovieMotionHumanContactWindow => ({
      ...contact,
      start: toShare(contact.start),
      end: toShare(contact.end),
    }),
  );
  const { posture, preparePosture, still, legsStill, ...fixed }: IHumanPlan =
    plan;
  const value: IHumanPlan = {
    ...fixed,
    end,
    events,
    contacts,
    posture: retime(posture),
    ...(preparePosture === undefined
      ? {}
      : {
          preparePosture: (
            channels: readonly AutoMovieMotionHumanChannel[],
          ): IAutoMovieMotionHumanActionPlan.Read =>
            retime(preparePosture(channels)),
        }),
    ...(still === undefined
      ? {}
      : { still: { start: toTime(still.start), end: toTime(still.end) } }),
    ...(legsStill === undefined
      ? {}
      : {
          legsStill: {
            start: toTime(legsStill.start),
            end: toTime(legsStill.end),
          },
        }),
  };

  return { ...curve, value };

  function retime(
    read: IAutoMovieMotionHumanActionPlan.Read,
  ): IAutoMovieMotionHumanActionPlan.Read {
    return (...[t, projection, evaluation]: Parameters<IAutoMovieMotionHumanActionPlan.Read>): ReturnType<IAutoMovieMotionHumanActionPlan.Read> =>
      read(clock.at(t), projection, evaluation);
  }

  function toShare(share: number): number {
    if (share === 0 || share === 1) return share;
    const exact: IBasePhaseKey | undefined = keys.find((key: IBasePhaseKey): boolean => key.source / plan.end === share);
    return (exact === undefined ? toTime(share * plan.end) : exact.time) / end;
  }

  function toTime(source: number): number {
    if (source <= opening.source) return opening.time;
    if (source >= closing.source) return closing.time;
    const next: number = keys.findIndex((key: IBasePhaseKey): boolean => source <= key.source);
    const upper: IBasePhaseKey = keys[next]!;
    if (source === upper.source) return upper.time;
    return AutoMovieEngineMath.bracketedRoot(
      (t: number): number => clock.at(t) - source,
      keys[next - 1]!.time,
      upper.time,
      1e-9,
    );
  }
}
