import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";

import { admitExpectedHumanBase } from "./expectHumanBase";
import { prepareEnteredBase } from "./prepareEnteredBase";

/** Hold the requested base through the authored phase. */
export function prepareHeldBase(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IProps<string>,
  kind: "seated" | "kneeling" | "lying",
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const entry: ReturnType<typeof admitExpectedHumanBase> = admitExpectedHumanBase(context, kind);
  if (!entry.success) return entry;
  return { ...entry, value: prepareEnteredBase(context, props) };
}
