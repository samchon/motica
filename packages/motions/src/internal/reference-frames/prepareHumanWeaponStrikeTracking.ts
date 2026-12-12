import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanStrikingAim,
  IAutoMovieMotionHumanVariation,
  IAutoMovieMotionHumanWeapon,
  IAutoMovieResult,
  IAutoMovieSuperposeMinimumJerk,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanVariation } from "../../authoring/AutoMovieMotionHumanVariation";
import { SHORTEST as STRIKING_AIM_SHORTEST } from "../striking-target/striking-aim/SHORTEST";
import { STEP as STRIKING_AIM_STEP } from "../striking-target/striking-aim/STEP";
import { observations } from "../striking-target/striking-aim/observations";
import { predict } from "../striking-target/striking-aim/predict";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { track as strikingAimTrack } from "../striking-target/striking-aim/track";
import type { IHumanTrackedStrike } from "./IHumanTrackedStrike";
import { ZERO } from "./ZERO";
import { prepareHumanFrame } from "./prepareHumanFrame";

/** Bind committed aim and its optional delayed observations on action seconds. */
export function prepareHumanWeaponStrikeTracking(
  context: IAutoMovieMotionHumanActionContext,
  target: IAutoMovieMotionFrameTarget,
  tracking: IAutoMovieMotionHumanWeapon.IStrike["tracking"],
  start: number,
  time: number,
): IAutoMovieResult<IHumanTrackedStrike | undefined, IAutoMovieMotionError, null> {
  if (tracking === undefined || tracking === "live")
    return { success: true, value: undefined };
  const frame: ReturnType<ReturnType<typeof prepareHumanFrame>> =
    prepareHumanFrame(context, target)();
  const launch: ReturnType<typeof frame.at> = frame.at(start);
  if (!launch.success) return launch;
  const position: IAutoMovieVector3 = AutoMovieEngineVector3.copy(launch.value.position);
  const rotation: typeof launch.value.rotation = AutoMovieEngineQuaternion.copy(launch.value.rotation);
  const priorTime: number = start - STRIKING_AIM_STEP;
  const prior: ReturnType<typeof frame.at> = frame.at(priorTime);
  if (!prior.success) return withContactWarnings(prior, launch);
  if (tracking === "launch")
    return withContactWarnings<ReturnType<typeof prepareHumanWeaponStrikeTracking>>({ success: true, value: {
      target: {
        type: "world",
        transform: {
          position: predict(position, prior.value.position, Math.max(0, time - start) / STRIKING_AIM_STEP),
          rotation,
        },
      },
      corrections: [],
      displacement: (): IAutoMovieVector3 => ZERO,
      variations: [],
    } }, launch, prior);

  const reaction: IAutoMovieMotionHumanVariation.IReacted =
    AutoMovieMotionHumanVariation.reaction(context, { stimulus: "weapon.aim" });
  const timing: IAutoMovieMotionHumanStrikingAim.ITiming = {
    launch: start,
    impact: time,
    delay: reaction.delay,
    step: STRIKING_AIM_STEP,
    shortest: STRIKING_AIM_SHORTEST,
  };
  const times: readonly number[] = observations(timing);
  const points: Map<number, IAutoMovieVector3> = new Map([
    [priorTime, AutoMovieEngineVector3.copy(prior.value.position)],
    [start, position],
  ]);
  const warnings: IAutoMovieMotionError[] = [...(launch.warnings ?? []), ...(prior.warnings ?? [])];
  for (let index: number = 1; index < times.length; ++index) {
    const at: number = times[index]!;
    const sample: ReturnType<typeof frame.at> = frame.at(at);
    if (!sample.success) return withContactWarnings(sample, { warnings });
    if (sample.warnings !== undefined) warnings.push(...sample.warnings);
    points.set(at, AutoMovieEngineVector3.copy(sample.value.position));
  }
  const tracker: IAutoMovieMotionHumanStrikingAim.ITracker = strikingAimTrack(
    (t: number): IAutoMovieVector3 => points.get(t)!, timing, ZERO, times,
  );
  return { success: true, ...(warnings.length === 0 ? {} : { warnings }), value: {
    target: {
      type: "world",
      transform: { position: tracker.planned, rotation },
    },
    corrections: tracker.units(time).filter(
      ({ displacement }: IAutoMovieSuperposeMinimumJerk.IUnit): boolean =>
        !AutoMovieEngineVector3.equals(displacement, ZERO),
    ),
    displacement: (): IAutoMovieVector3 =>
      AutoMovieEngineVector3.subtract(tracker.goal(time), tracker.planned),
    variations: reaction.uses,
  } };
}
