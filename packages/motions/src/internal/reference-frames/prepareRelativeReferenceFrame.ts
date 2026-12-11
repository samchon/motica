import { AutoMovieEngineRigidTransform } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFrame,
} from "@automovie/interface";

import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareReferenceFrameAt } from "./prepareReferenceFrameAt";

/** Express one prepared target in another target's frame at the same action second. */
export function prepareRelativeReferenceFrame(
  context: IAutoMovieMotionHumanActionContext,
  props: Pick<IAutoMovieMotionHumanFrame.IRelative, "target" | "in">,
): ReturnType<typeof prepareReferenceFrameAt> {
  const target: ReturnType<typeof prepareReferenceFrameAt> = prepareReferenceFrameAt(
    context,
    {
      target: props.target,
    },
  );
  const base: ReturnType<typeof prepareReferenceFrameAt> = prepareReferenceFrameAt(
    context,
    {
      target: props.in,
    },
  );
  return (t: number): ReturnType<typeof target> => {
    const of: ReturnType<typeof target> = target(t);
    const relative: ReturnType<typeof base> = base(t);
    if (!of.success || !relative.success)
      return withContactWarnings<ReturnType<typeof target>>({
        success: false,
        value: null,
        errors: [...(of.success ? [] : of.errors), ...(relative.success ? [] : relative.errors)],
      }, of, relative);
    return withContactWarnings({
      ...relative, value: AutoMovieEngineRigidTransform.prepareRelative(relative.value)(of.value),
    }, of);
  };
}
