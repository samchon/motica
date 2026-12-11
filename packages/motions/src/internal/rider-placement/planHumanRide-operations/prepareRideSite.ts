import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
} from "@automovie/interface";

import type { IHumanFrameReader } from "../../reference-frames/IHumanFrameReader";
import { prepareHumanFrame } from "../../reference-frames/prepareHumanFrame";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { mean } from "./mean";

/**
 * Prepare the world frame of the ridden site, or the midpoint frame of two foot
 * sites, at an action second.
 */
export function prepareRideSite(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IRide<string>,
): IHumanFrameReader["at"] {
  if (props.feet === undefined) return prepareHumanFrame(context, props.site)().at;
  const left: IHumanFrameReader["at"] = prepareHumanFrame(context, props.feet.left)().at;
  const right: IHumanFrameReader["at"] = prepareHumanFrame(context, props.feet.right)().at;
  return (t: number): ReturnType<IHumanFrameReader["at"]> => {
    const a: ReturnType<typeof left> = left(t);
    const b: ReturnType<typeof right> = right(t);
    if (!a.success || !b.success)
      return withContactWarnings({
        success: false,
        value: null,
        errors: [...(a.success ? [] : a.errors), ...(b.success ? [] : b.errors)],
      }, a, b);
    return withContactWarnings({ success: true, value: mean([a.value, b.value]) }, a, b);
  };
}
