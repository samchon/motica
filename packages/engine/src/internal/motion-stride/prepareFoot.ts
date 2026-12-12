import type {
  IAutoMovieConstraintError,
  IAutoMovieMotionGround,
  IAutoMovieMotionStride,
} from "@automovie/interface";

import type { IFrame } from "./IFrame";
import type { IIndexed } from "./IIndexed";
import type { IStanceResult } from "./IStanceResult";
import { prepareSample } from "./prepareSample";
import { prepareStance } from "./prepareStance";

/**
 * The plan over its windows, each planted once: reads clamp to the planned
 * window.
 */
export function prepareFoot(
  props: IFrame,
  ground: IAutoMovieMotionGround,
  windows: readonly IIndexed[],
  spacing: number,
): IAutoMovieMotionStride.IResult {
  const stance: ReturnType<typeof prepareStance> = prepareStance(
    props,
    ground,
    spacing,
  );
  const stances: IAutoMovieMotionStride.IStance[] = [];
  const errors: IAutoMovieConstraintError[] = [];
  for (const window of windows) {
    const planted: IStanceResult = stance(window);
    if (planted.success) stances.push(planted.value);
    else errors.push(...planted.errors);
  }
  if (errors.length !== 0) return { success: false, value: null, errors };
  const sample: (t: number) => IAutoMovieMotionStride.IFoot = prepareSample(
    props,
    stances,
  );
  const { start, end }: IFrame = props;
  return {
    success: true,
    value: {
      stances: stances.map(
        (
          stance: IAutoMovieMotionStride.IStance,
        ): IAutoMovieMotionStride.IStance => ({
          ...stance,
          position: { ...stance.position },
          ...(stance.normal === null || stance.normal === undefined
            ? {}
            : { normal: { ...stance.normal } }),
        }),
      ),
      sample: (t: number): IAutoMovieMotionStride.IFoot =>
        sample(Math.min(Math.max(t, start), end)),
    },
  };
}
