import { AutoMovieEngineQuaternion, AutoMovieEngineRigidTransform } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEffector,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import { humanStrokeSideOf } from "./humanStrokeSideOf";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * An effector's frame target: a held prop's site as an offset on the held
 * prop, a hand surface's socket.
 */
export function humanStrokeFramed(
  context: IAutoMovieMotionHumanActionContext,
  effector: IAutoMovieMotionHumanEffector,
  time: number = 0,
): IAutoMovieResult<IAutoMovieMotionFrameTarget, IAutoMovieMotionError, null> {
  if (effector.type === "held") {
    if (effector.site === undefined)
      return { success: true, value: { type: "held", prop: effector.prop } };
    const bound: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, effector.prop, time);
    if (!bound.success) return bound;
    const reader: IAutoMovieMotionHumanPropReader = bound.value;
    const name: string = effector.site;
    const point: IAutoMovieMotionHumanPropReader["prop"]["points"][string] | undefined = reader.prop.points[name];
    const affordance: IAutoMovieAffordance | undefined = reader.prop.affordances?.find(
      (entry: IAutoMovieAffordance): boolean => entry.id === name,
    );
    if (point === undefined && affordance === undefined)
      return refuseHumanMotion({
        performer: context.subject,
        kind: "affordance",
        axis: "effector.site",
        value: name,
        reason: `${effector.prop} has no site ${name} to stroke with`,
        fix: "name a site the prop declares",
      }, context.offset + time);
    // The held offset is fixed at entry. A posed site still needs its
    // live material frame there, while a rigid site already names the offset.
    const placed: ReturnType<ReturnType<NonNullable<typeof reader.prepareSite>>> | undefined =
      reader.prepareSite?.(name)(context.offset);
    if (placed?.success === false) return { ...placed, value: null };
    const transform: IAutoMovieRigidTransform = placed !== undefined
      ? AutoMovieEngineRigidTransform.prepareRelative(reader.frame(context.offset))(placed.value)
      : {
          position: affordance?.frame.translation ?? point!.point,
          rotation: affordance === undefined
            ? AutoMovieEngineQuaternion.identity()
            : AutoMovieEngineQuaternion.normalize(affordance.frame.rotation),
        };
    return { success: true, ...(placed?.warnings === undefined ? {} : { warnings: placed.warnings }), value: {
      type: "offset",
      of: { type: "held", prop: effector.prop },
      transform,
    } };
  }
  const side: ReturnType<typeof humanStrokeSideOf> = humanStrokeSideOf(context, effector, time);
  if (!side.success) return side;
  const Side: "Left" | "Right" = side.value === "left" ? "Left" : "Right";
  if (effector.type === "foot")
    return { ...side, value: { type: "site", site: `${effector.point ?? "sole"}${Side}` } };
  return { ...side, value: { type: "site", site: `palm${Side}` } };
}
