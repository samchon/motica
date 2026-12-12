import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionFrameTargetSurfacePatch,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanTouch,
  IAutoMovieMotionHumanTouchSiteSite,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../../authoring/AutoMovieMotionHumanFrame";
import { IDENTITY } from "../../reference-frames/IDENTITY";
import { readHumanTouchPropTarget } from "../readHumanTouchPropTarget";

/**
 * The first goal, with a hand-dependent site chosen on that hand's shoulder.
 */
export function prepareSitedFrame(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanTouch.IParams>,
  placement: IAutoMovieMotionHumanTouchSiteSite | undefined,
): IAutoMovieResult<
  (side: AutoMovieHumanSide) => IAutoMovieResult<IAutoMovieMotionFrameTarget, IAutoMovieMotionError, null>,
  IAutoMovieMotionError,
  null
> {
  const { target }: IAutoMovieMotionHumanTouch.IParams = context.params;
  if (
    placement === undefined ||
    (placement.type === "offset" &&
      (placement.up ?? 0) === 0 &&
      (placement.out ?? 0) === 0)
  ) {
    const frame: IAutoMovieMotionFrameTarget = AutoMovieMotionHumanFrame.relativePoint(context, target);
    return { success: true, value: fixed(frame) };
  }
  if (placement.type === "along") {
    const prop: ReturnType<typeof readHumanTouchPropTarget> = readHumanTouchPropTarget(target, context.offset);
    if (!prop.success) return prop;
    const distance: ReturnType<typeof AutoMovieMotionHumanFrame.affordanceDistance> =
      AutoMovieMotionHumanFrame.affordanceDistance(context, prop.value.subject, prop.value.point, placement.along);
    if (!distance.success) return distance;
    const frame: IAutoMovieMotionFrameTarget = {
      type: "offset",
      of: AutoMovieMotionHumanFrame.relativePoint(context, target),
      transform: {
        position: { x: distance.value, y: 0, z: 0 },
        rotation: IDENTITY,
      },
    };
    return { ...distance, value: fixed(frame) };
  }
  const of: IAutoMovieMotionFrameTargetSurfacePatch.IHumanCentre =
    target.kind === "point" || target.kind === "none"
      ? target
      : AutoMovieMotionHumanFrame.relativePoint(context, target);
  if (placement.type === "reach")
    return { success: true, value: (side: AutoMovieHumanSide): ReturnType<typeof AutoMovieMotionHumanFrame.surfacePatch> =>
      AutoMovieMotionHumanFrame.surfacePatch(context, {
        of,
        placement: {
          type: "nearest",
          radius: placement.within,
          toward: { type: "link", link: `${side}UpperArm` },
        },
        axis: "site.within",
      }) };
  const placed: ReturnType<typeof AutoMovieMotionHumanFrame.surfacePatch> =
    AutoMovieMotionHumanFrame.surfacePatch(context, {
      of,
      placement:
        placement.type === "draw"
          ? { type: "draw", radius: placement.draw, series: "site" }
          : { type: "offset", up: placement.up ?? 0, out: placement.out ?? 0 },
      axis: "site.draw",
    });
  if (!placed.success) return placed;
  return { ...placed, value: fixed(placed.value) };
}

/** Keep a hand-independent site in one frame for all reach candidates. */
function fixed(frame: IAutoMovieMotionFrameTarget): () => IAutoMovieResult<IAutoMovieMotionFrameTarget, IAutoMovieMotionError, null> {
  return (): IAutoMovieResult<IAutoMovieMotionFrameTarget, IAutoMovieMotionError, null> => ({ success: true, value: frame });
}
