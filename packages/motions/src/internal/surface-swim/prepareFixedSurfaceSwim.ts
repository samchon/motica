import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import type { AutoMovieMotionHumanAquatic } from "../../sport/AutoMovieMotionHumanAquatic";
import { prepareSurfaceSwimInPlace } from "./prepareSurfaceSwimInPlace";

/** Prepare the fixed stroke selected by the authored command. */
export function prepareFixedSurfaceSwim(
  context: IAutoMovieMotionHumanActionContext<
    Omit<AutoMovieMotionHumanAquatic.ISurfaceInPlace, "kind">
  >,
  kind: "treadWater" | "float",
): ReturnType<typeof prepareSurfaceSwimInPlace> {
  return prepareSurfaceSwimInPlace({
    ...context,
    params: { ...context.params, kind },
  });
}
