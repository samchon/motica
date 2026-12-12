import type { AutoMovieEngineMotionKeyCurve } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedDrive,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanCurve } from "../prepared-tracks/prepareHumanCurve";
import type { IPressStop } from "./IPressStop";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The drive of the pressed site's articulation: from its state at the
 * action's start to its declared travel and back, keyed at the press's
 * stops, so it follows the digit's minimum-jerk depth (Flash and Hogan 1985).
 * Refuses `parameter` on `target` for a target that is not a prop's site, and
 * `affordance` on `drive` for an articulation the prop does not declare with
 * a travel.
 */
export function pressDrive(
  context: IAutoMovieMotionHumanActionContext,
  target: IAutoMovieMotionFrameTarget,
  articulation: string,
  stops: readonly IPressStop[],
): IAutoMovieResult<IAutoMovieMotionHumanPreparedDrive, IAutoMovieMotionError, null> {
  if (target.type !== "site" || target.entity === undefined)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "target",
      value: target.type,
      reason:
        "a press drives an articulation only on a site of the prop that carries it",
      fix: "press a site of the prop whose articulation it drives",
    }, context.offset);
  const subject: string = target.entity;
  const bound: ReturnType<typeof readHumanValidation<IAutoMovieMotionHumanPropReader>> = readHumanValidation(context, () => context.prop(subject));
  if (!bound.success) return bound;
  const reader: IAutoMovieMotionHumanPropReader = bound.value;
  const declared: number | undefined = reader.prop.affordances?.find(
    (a: IAutoMovieAffordance): boolean => a.id === articulation,
  )?.travel;
  if (declared === undefined)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "drive",
      value: articulation,
      reason: `${target.entity} declares no articulation ${articulation} with a travel`,
      fix: "name an articulation the prop declares with its travel",
    }, context.offset);
  const rest: number = reader.state?.(context.offset)?.[articulation] ?? 0;
  const value: IAutoMovieMotionHumanPreparedDrive = {
    prop: subject,
    articulation,
    travel: prepareHumanCurve({
      type: "scalar",
      keys: stops.map(
        (stop: IPressStop): AutoMovieEngineMotionKeyCurve.IKey => ({
          type: "stop",
          time: stop.time,
          value: rest * (1 - stop.depth) + declared * stop.depth,
        }),
      ),
    }),
  };
  return { ...bound, value };
}
