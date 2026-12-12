import type {
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { shift } from "../human-physics-2/shift";
import type { IBalanced } from "./IBalanced";
import type { ILaw } from "./ILaw";
import type { ITiming } from "./ITiming";
import { prepareWindow } from "./prepareWindow";

/** Distinguish an inactive balance window from a rejected request. */
export function readBalanceWindow(
  params: IBalanced,
  law: ILaw,
  offset: number,
  timing: ITiming,
  resolve?: IAutoMovieMotionHumanActionContext.Instant,
  clockEvents?: () => readonly IAutoMovieMotionEvent[],
): ReturnType<typeof prepareWindow> {
  const request: ReturnType<typeof shift> = shift(params, law);
  if (!request.success) return request;
  return withContactWarnings(
    prepareWindow(request.value, offset, timing, resolve, clockEvents), request,
  );
}
