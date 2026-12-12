import type {
  IAutoMovieAffordance,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";


/**
 * A site's affordance aperture, metres.
 */
export function aperture(
  context: IAutoMovieMotionHumanActionContext,
  site: IAutoMovieMotionFrameTargetSite,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  const found: IAutoMovieAffordance | undefined =
    site.entity === undefined
      ? undefined
      : context
          .prop(site.entity)
          .prop.affordances?.find(
            (a: IAutoMovieAffordance): boolean => a.id === site.site,
          );
  if (found?.aperture === undefined)
    return refuseHumanMotion({
      performer: context.subject,
      kind: "affordance",
      axis: "path.radius.site",
      value: `${site.entity ?? context.subject}.${site.site}`,
      reason: "the circle's radius is read from the site's aperture, and the site states none",
      fix: "give the circle's radius in metres",
    }, context.offset);
  return { success: true, value: found.aperture };
}
