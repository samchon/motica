import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanPropReader,
} from "@automovie/interface";

import { refuse } from "./refuse";

export function site(
  model: IAutoMovieMotionHumanPropReader,
  id: string,
  kind: IAutoMovieAffordance["kind"],
): IAutoMovieResult<IAutoMovieAffordance, IAutoMovieMotionError, null> {
  const found: IAutoMovieAffordance | undefined = model.prop.affordances?.find(
    (site): boolean => site.id === id && site.kind === kind,
  );
  if (found === undefined)
    return refuse("affordance", kind === "socket" ? "wear" : "prop", id, `the helmet needs its "${id}" ${kind}`);
  return { success: true, value: found };
}
