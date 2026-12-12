import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionParams,
  IAutoMovieMotionHumanCrossing,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanFootOffset } from "../jump/prepareHumanFootOffset";
import type { IHumanFramePrepared } from "../stair-contact/IHumanFramePrepared";
import type { IExtent as ICrossingSurfaceExtent } from "../terrain/crossing-surface/IExtent";
import { prepareRead as crossingSurfacePrepareRead } from "../terrain/crossing-surface/prepareRead";
import { refusal as crossingSurfaceRefusal } from "../terrain/crossing-surface/refusal";
import type { ILanding as IStepOverLandingLanding } from "./step-over-landing/ILanding";

/**
 * Where a step over's feet land: on the floor the step leaves at the stride's
 * landing, or on the named landing surface (`onto`), drawn back from the
 * stride's landing so the toes stay on it but never nearer than the obstacle
 * allows.
 * @param context The action's context, whose `onto` names the surface.
 * @param framed The crossing frame on the starting floor.
 * @param rest Each foot's lateral rest coordinate in that frame, metres.
 * @param nearest The nearest landing the obstacle allows, metres along the
 * path.
 * @param stride The stride's own landing, metres along the path.
 * @returns The landing's height and place.
 * When the surface is not fixed, level and square to the
 * path, or a landing foot cannot lie on it.
 */
export function stepOverLanding(
  context: IAutoMovieMotionHumanActionContext<
    IAutoMovieMotionHumanActionParams["stepOver"]
  >,
  framed: IHumanFramePrepared,
  rest: Record<AutoMovieHumanSide, number>,
  nearest: number,
  stride: number,
): IAutoMovieResult<IStepOverLandingLanding, IAutoMovieMotionError, null> {
  const onto: IAutoMovieMotionHumanCrossing.ISurface | undefined =
    context.params.onto;
  if (onto === undefined) return { success: true, value: { height: 0, z: stride } };
  const surface: ReturnType<ReturnType<typeof crossingSurfacePrepareRead>> = crossingSurfacePrepareRead(
    context,
    framed,
  )(onto);
  if (!surface.success) return surface;
  const extent: ICrossingSurfaceExtent = surface.value;
  const toes: Record<AutoMovieHumanSide, IAutoMovieVector3> = {
    left: prepareHumanFootOffset(context.body, "left", "toe")(),
    right: prepareHumanFootOffset(context.body, "right", "toe")(),
  };
  const heels: Record<AutoMovieHumanSide, IAutoMovieVector3> = {
    left: prepareHumanFootOffset(context.body, "left", "heel")(),
    right: prepareHumanFootOffset(context.body, "right", "heel")(),
  };
  const reach: number = Math.max(toes.left.z, toes.right.z);
  const landing: number = Math.max(
    nearest,
    Math.min(stride, extent.far - reach),
  );
  for (const side of ["left", "right"] as const) {
    const heel: number = landing + heels[side].z;
    const toe: number = landing + toes[side].z;
    if (
      heel < extent.near ||
      toe > extent.far ||
      rest[side] < extent.left ||
      rest[side] > extent.right
    )
      return crossingSurfaceRefusal(
        context,
        "onto.point",
        onto.point,
        `the ${side} foot would land from ${heel.toFixed(3)} to ${toe.toFixed(3)} m along the path at ${rest[side].toFixed(3)} m across, off the surface's ${extent.near.toFixed(3)} to ${extent.far.toFixed(3)} m by ${extent.left.toFixed(3)} to ${extent.right.toFixed(3)} m`,
      );
  }
  return { success: true, value: { height: extent.height, z: landing } };
}
