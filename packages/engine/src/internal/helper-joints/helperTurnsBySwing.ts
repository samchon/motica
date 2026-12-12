import type { IAutoMovieHelperBone } from "@automovie/interface";

/** Whether a helper turns by shares of a bone's twist and swing. */
export function helperTurnsBySwing(helper: IAutoMovieHelperBone): boolean {
  return helper.twistSwing !== undefined && helper.twistSwing !== null;
}
