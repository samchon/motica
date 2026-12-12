import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import type { AutoMovieMotionHumanApparatus } from "../../exercise/AutoMovieMotionHumanApparatus";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";

/**
 * Mount and cross a fixed level rope with alternating hand grips and foot hooks.
 */
export function apparatusMonkeyTraverse(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanApparatus.IMonkeyTraverse>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { entry, ...route }: AutoMovieMotionHumanApparatus.IMonkeyTraverse = context.params;
  const course: ReturnType<typeof AutoMovieMotionHumanBase.prepareRopeTraverse> = AutoMovieMotionHumanBase.prepareRopeTraverse(context, {
      ...route,
      kind: "traverse",
      style: "monkey",
      ...(entry === undefined ? {} : { entry }),
  });
  const placed: typeof course.value = course.value;
  if (placed === null) return noHumanMotionValue(course);
  return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases: placed.phases,
    base: { ...course, value: placed.base },
    yields: [],
    parts: [],
  });
}
