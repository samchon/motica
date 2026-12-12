import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanReach,
  IAutoMovieMotionPropLaunch,
  IAutoMovieResult,
} from "@automovie/interface";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";


/**
 * A strike's contact speed: the stated speed, or the released prop's launch
 * speed at the contact.
 */
export function prepareStrikeSpeed(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanReach.IStrike<string>,
  time: number,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  const drive: IAutoMovieMotionHumanReach.IDrive = props.drive;
  if (drive.type === "release") {
    const prop: IAutoMovieMotionHumanPropReader = context.prop(drive.prop);
    const launch: IAutoMovieMotionPropLaunch | undefined = prop.launchAt?.(time);
    if (launch === undefined)
      return refuseHumanMotion({
          performer: context.subject,
          kind: "affordance",
          axis: "drive",
          value: drive.prop,
          reason: `${drive.prop} is not launched at the contact (${time} s), so it gives no speed`,
          fix: "launch the prop at the strike's contact instant, or state the speed",
      }, context.offset + time);
    return { success: true, value: AutoMovieEngineVector3.length(launch.velocity) };
  }
  if (drive.speed <= 0)
    return refuseHumanMotion({
      performer: context.subject,
      kind: "parameter",
      axis: "drive.speed",
      value: drive.speed,
      feasible: { kind: "range", minimum: 0, maximum: Infinity, unit: "m/s" },
      reason: "a strike meets its goal at a positive speed",
      fix: "state the contact speed in metres per second, above 0",
    }, context.offset + time);
  return { success: true, value: drive.speed };
}
