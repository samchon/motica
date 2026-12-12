import type {
  IAutoMovieResult,
  IAutoMovieAffordance,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPropReader,
} from "@automovie/interface";

import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import type { IHumanFramePrepared } from "../stair-contact/IHumanFramePrepared";
import type { IExtent as ICrossingSurfaceExtent } from "../terrain/crossing-surface/IExtent";
import { prepareRead as crossingSurfacePrepareRead } from "../terrain/crossing-surface/prepareRead";

/** Resolve a subject-only crossing deck when its top is unambiguous. */
export function readHumanFrameBeyondDeck(
  context: IAutoMovieMotionHumanActionContext,
  frame: IHumanFramePrepared,
  reader: IAutoMovieMotionHumanPropReader,
  axis: "obstacle" | "landing",
): IAutoMovieResult<ICrossingSurfaceExtent, IAutoMovieMotionError, null> {
  const subject: string = reader.prop.subject;
  const sites: IAutoMovieAffordance[] = (reader.prop.affordances ?? []).filter(
    (site: IAutoMovieAffordance): boolean =>
      site.kind === "surface" && site.width !== undefined && site.depth !== undefined,
  );
  if (sites.length !== 1)
    return humanValidationFailure(context, [{
      kind: "affordance",
      axis,
      value: subject,
      feasible: null,
      reason: `${subject} declares ${sites.length} dimensioned surfaces`,
      fix: "name a deck with one fixed level top surface",
    }]);
  const read: ReturnType<ReturnType<typeof crossingSurfacePrepareRead>> =
    crossingSurfacePrepareRead({ ...context, prop: () => reader }, frame)({
      prop: subject,
      point: sites[0]!.id,
    });
  if (read.success) return read;
  return {
    ...read,
    errors: read.errors.map((finding: IAutoMovieMotionError): IAutoMovieMotionError => ({
      ...finding,
      performer: finding.performer || context.subject,
      path: axis,
      axis,
      value: subject,
      source: finding,
      location: {
        ...finding.location,
        subject: finding.location?.subject ?? context.subject,
        filmTime: finding.location?.filmTime ?? context.offset,
      },
    })),
  };
}
