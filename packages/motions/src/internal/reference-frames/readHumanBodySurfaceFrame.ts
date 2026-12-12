import type {
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionHumanBody,
} from "@automovie/interface";

import { findHumanBodySurfaceFrame } from "./findHumanBodySurfaceFrame";

/** Read a required rig site for a predeclared body operation. */
export function readHumanBodySurfaceFrame(
  body: IAutoMovieMotionHumanBody,
  site: string,
): IAutoMovieHumanoidSurfaces.IFrame {
  const found: ReturnType<typeof findHumanBodySurfaceFrame> =
    findHumanBodySurfaceFrame(body, site);
  if (!found.success) throw new Error(found.errors[0]!.reason, { cause: found });
  return found.value;
}
