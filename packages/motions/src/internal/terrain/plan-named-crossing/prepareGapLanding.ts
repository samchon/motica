import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCrossingGap,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanFootSockets } from "../../foot-support/prepareHumanFootSockets";
import type { IHumanFramePrepared } from "../../stair-contact/IHumanFramePrepared";
import type { IExtent as ICrossingSurfaceExtent } from "../crossing-surface/IExtent";
import { prepareRead as crossingSurfacePrepareRead } from "../crossing-surface/prepareRead";
import { refusal as crossingSurfaceRefusal } from "../crossing-surface/refusal";
import { GAP } from "./GAP";
import type { ILanding } from "./ILanding";
import { LANDING_DEPTH } from "./LANDING_DEPTH";
import { LANDING_ROOM } from "./LANDING_ROOM";
import { LANE_MARGIN } from "./LANE_MARGIN";
import { SOLE } from "./SOLE";

/**
 * Land on the far deck of a gap after checking the departure stance.
 */
export function prepareGapLanding(
  context: IAutoMovieMotionHumanActionContext,
  frame: IHumanFramePrepared,
): (request: IAutoMovieMotionHumanCrossingGap) => IAutoMovieResult<ILanding, IAutoMovieMotionError, null> {
  const foot: number = context.body.measure.footLength;
  const surface: ReturnType<typeof crossingSurfacePrepareRead> = crossingSurfacePrepareRead(
    context,
    frame,
  );
  const sockets: Record<
    "left" | "right",
    ReturnType<typeof prepareHumanFootSockets>
  > = {
    left: prepareHumanFootSockets(context.body, "left"),
    right: prepareHumanFootSockets(context.body, "right"),
  };
  return (request: IAutoMovieMotionHumanCrossingGap): IAutoMovieResult<ILanding, IAutoMovieMotionError, null> => {
    const readFrom: ReturnType<typeof surface> = surface(request.from);
    if (!readFrom.success) return readFrom;
    const readTo: ReturnType<typeof surface> = surface(request.to);
    if (!readTo.success) return readTo;
    const from: ICrossingSurfaceExtent = readFrom.value;
    const to: ICrossingSurfaceExtent = readTo.value;
    const entry: IAutoMovieResolvedBones = context.body.poseResolution.resolveMap(
      context.entry.pose,
    );
    for (const side of ["left", "right"] as const) {
      const contact: IAutoMovieVector3 = frame.local(
        sockets[side](entry)[1]!.point,
      );
      if (
      Math.abs(contact.y - from.height) > SOLE ||
      contact.z < from.near ||
      contact.z > from.far ||
      contact.x < from.left ||
      contact.x > from.right
    )
      return crossingSurfaceRefusal(
        context,
        "from.point",
        request.from.point,
        "the entering sole does not bear on the named side",
      );
    }
    if (
    from.far >= to.near - GAP ||
    to.near <= 0 ||
    to.far - to.near < LANDING_ROOM * foot
  )
    return crossingSurfaceRefusal(
      context,
      "to.point",
      request.to.point,
      "the destination needs a clear gap and room beyond its near edge",
    );

  // Land on the path's line when the deck spans it, else nearest it.
    const lane: number = Math.max(
      to.left + foot * LANE_MARGIN,
      Math.min(0, to.right - foot * LANE_MARGIN),
    );
    return { success: true, value: {
      params: {
        to: frame.point({
          x: lane,
          y: to.height,
          z: to.near + LANDING_DEPTH * foot,
        }),
        on: request.to.prop,
      },
      subjects: [request.from.prop, request.to.prop],
    } };
  };
}
