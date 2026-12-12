import type {
  IAutoMovieMotionError,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionFrameTargetSurfacePatch,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFrame,
  IAutoMovieResult,
} from "@automovie/interface";

import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { drawHumanVariationDisc } from "./drawHumanVariationDisc";

/** Bind a seeded surface-patch offset while leaving its frame live. */
export function prepareHumanSurfacePatchTarget(
  context: Pick<IAutoMovieMotionHumanActionContext, "series">,
  props: IAutoMovieMotionHumanFrame.ISurfacePatch,
): IAutoMovieResult<IAutoMovieMotionFrameTarget, IAutoMovieMotionError, null> {
  const { of, placement } = props;
  function offset(
    coordinates: IAutoMovieMotionFrameTargetSurfacePatch.IOffset,
  ): IAutoMovieMotionFrameTarget {
    return coordinates.up === 0 && coordinates.out === 0 && "type" in of
      ? of
      : { type: "surfacePatch", of, placement: coordinates };
  }
  if (placement.type === "offset") return { success: true, value: offset(placement) };
  const admitted: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(
    props.axis ?? "placement.radius",
    placement.radius,
    { kind: "range", minimum: 0, maximum: null, unit: "m" },
  );
  if (!admitted.success) return admitted;
  const radius: number = admitted.value;
  if (placement.type === "nearest")
    return { success: true, value: radius === 0
      ? offset({ type: "offset", up: 0, out: 0 })
      : { type: "surfacePatch", of, placement } };
  const [up, out]: readonly [number, number] = drawHumanVariationDisc(
    context.series(placement.series),
    radius,
  );
  return { success: true, value: offset({ type: "offset", up, out }) };
}
