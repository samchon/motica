import type { IAutoMovieMotionHumanActionPlan } from "@automovie/interface";

import { readPreparedHumanPlan } from "./readPreparedHumanPlan";

/** Transform the settled plan or its usable partial, preserving all findings. */
export function mapPreparedHumanPlan(
  plan: IAutoMovieMotionHumanActionPlan,
  transform: (value: IAutoMovieMotionHumanActionPlan) => IAutoMovieMotionHumanActionPlan,
): ReturnType<typeof readPreparedHumanPlan> {
  const settled: ReturnType<typeof readPreparedHumanPlan> = readPreparedHumanPlan(plan);
  if (settled.success) return { ...settled, value: transform(settled.value) };
  return settled.value === null ? settled : { ...settled, value: transform(settled.value) };
}
