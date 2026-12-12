import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFrame,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareReferenceFrameAt } from "./prepareReferenceFrameAt";

/** Read the distance between two prepared frame origins at the same second. */
export function prepareHumanReferenceDistance(
  context: IAutoMovieMotionHumanActionContext,
  props: Pick<IAutoMovieMotionHumanFrame.IDistanceProps, "from" | "to">,
): (t: number) => IAutoMovieResult<number, IAutoMovieMotionError, null> {
  type IDistance = IAutoMovieResult<number, IAutoMovieMotionError, null>;
  const from: ReturnType<typeof prepareReferenceFrameAt> = prepareReferenceFrameAt(context, { target: props.from });
  const to: ReturnType<typeof prepareReferenceFrameAt> = prepareReferenceFrameAt(context, { target: props.to });
  return (t: number): IDistance => {
    const first: ReturnType<typeof from> = from(t);
    const last: ReturnType<typeof to> = to(t);
    if (!first.success || !last.success)
      return withContactWarnings<IDistance>({
        success: false, value: null,
        errors: [...(first.success ? [] : first.errors), ...(last.success ? [] : last.errors)],
      }, first, last);
    return withContactWarnings({
      ...last, value: AutoMovieEngineVector3.distance(first.value.position, last.value.position),
    }, first);
  };
}
