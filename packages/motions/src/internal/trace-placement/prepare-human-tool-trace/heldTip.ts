import { AutoMovieEngineRigidTransform } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEffectorHeld,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieVector3,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import { readHumanPropBinding } from "../../human-performance-reading/readHumanPropBinding";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/** Read the prop's material point on the displayed entry, including a posed site. */
export function heldTip(
  context: IAutoMovieMotionHumanActionContext,
  effector: IAutoMovieMotionHumanEffectorHeld,
): IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
  const time: number = context.entry.time;
  const bound: ReturnType<typeof readHumanPropBinding> =
    readHumanPropBinding(context, effector.prop, time - context.offset);
  if (!bound.success) return bound;
  const reader: IAutoMovieMotionHumanPropReader = bound.value;
  if (effector.site === undefined)
    return { success: true, value: reader.frame(time).position };
  const site: string = effector.site;
  const prop: IAutoMovieMotionHumanProp = reader.prop;
  const point: IAutoMovieMotionHumanProp.IPointsEntry | undefined =
    prop.points[site];
  const affordance: IAutoMovieAffordance | undefined = prop.affordances?.find(
    (candidate: IAutoMovieAffordance): boolean => candidate.id === site,
  );
  if (point === undefined && affordance === undefined)
    return refuseHumanMotion({
      performer: context.subject,
      kind: "affordance",
      axis: "effector.site",
      value: site,
      reason: `${effector.prop} has no material point named ${site}`,
      fix: "name a point declared by the prop",
    }, time);
  if (reader.prepareSite !== undefined) {
    const placed: ReturnType<ReturnType<typeof reader.prepareSite>> =
      reader.prepareSite(site)(time);
    return placed.success
      ? { ...placed, value: placed.value.position }
      : { ...placed, value: null };
  }
  const value: IAutoMovieVector3 = AutoMovieEngineRigidTransform.preparePoint(reader.frame(time))(
        affordance?.frame.translation ?? point!.point,
      );
  return { success: true, value };
}
