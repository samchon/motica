import type {
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Resolve an authored body site, preferring a region over a socket. */
export function findHumanBodySurfaceFrame(
  body: IAutoMovieMotionHumanBody,
  site: string,
): IAutoMovieResult<IAutoMovieHumanoidSurfaces.IFrame, IAutoMovieMotionError, null> {
  type Sites = Partial<Record<string, IAutoMovieHumanoidSurfaces.IFrame>>;
  const { regions, sockets }: IAutoMovieMotionHumanBody["surfaces"] = body.surfaces;
  const frame: IAutoMovieHumanoidSurfaces.IFrame | undefined =
    Object.hasOwn(regions, site)
      ? (regions as Sites)[site]
      : Object.hasOwn(sockets, site) ? (sockets as Sites)[site] : undefined;
  return frame === undefined
    ? refuseHumanMotion({
        kind: "affordance",
        axis: "target.site",
        value: site,
        reason: `The body has no region or socket ${site}`,
        fix: "name a region or socket on the target body",
      })
    : { success: true, value: frame };
}
