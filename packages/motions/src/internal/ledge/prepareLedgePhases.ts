import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { admitHumanEntryBase } from "../action-entry/requireHumanEntryBase";

/** Admit the entry hang and the fixed clock before fitting ledge support. */
export function prepareLedgePhases<Name extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanPhases.ISequence<Name>,
): IAutoMovieResult<IAutoMovieMotionHumanPhases<Name | "start" | "end">, IAutoMovieMotionError, null> {
  const entry: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["hanging"]);
  if (!entry.success) return entry;
  return AutoMovieMotionHumanPhases.sequenceResult(context, props);
}
