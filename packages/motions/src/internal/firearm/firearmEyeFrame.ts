import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionTarget,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

/** The identity rotation. */
const IDENTITY: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };

/** The world origin. */
const ORIGIN: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };

/** A quarter turn about +X that carries the frame's +Z onto the world's +Y. */
const UP: IAutoMovieQuaternion = {
  x: -Math.SQRT1_2,
  y: 0,
  z: 0,
  w: Math.SQRT1_2,
};

/**
 * The frame the firearm carriages are posed in: at the shooting side's eye,
 * its +Y aimed at the target's point as the action starts, its +Z up.
 *
 * With no target, a point 10 m ahead of the root on the heading stands in.
 *
 * @param context The occurrence; its start second reads the target.
 * @param hand The shooting hand, whose side's eye sights.
 * @param target What is aimed at or faced.
 * @returns The frame target.
 */
export function firearmEyeFrame(
  context: IAutoMovieMotionHumanActionContext,
  hand: AutoMovieHumanSide,
  target: IAutoMovieMotionTarget | undefined,
): IAutoMovieResult<IAutoMovieMotionFrameTarget, IAutoMovieMotionError, null> {
  const aimed: ReturnType<ReturnType<typeof context.prepareAim>> | undefined =
    target === undefined ? undefined : context.prepareAim(target)(context.offset);
  if (aimed?.success === false) return aimed;
  const value: IAutoMovieMotionFrameTarget = {
    type: "aimed",
    at: { type: "link", link: `${hand}Eye` },
    toward:
      aimed === undefined
        ? {
            type: "offset",
            of: { type: "root" },
            transform: { position: { x: 0, y: 0, z: 10 }, rotation: IDENTITY },
          }
        : {
            type: "world",
            transform: {
              position: aimed.value.point,
              rotation: IDENTITY,
            },
          },
    roll: { type: "world", transform: { position: ORIGIN, rotation: UP } },
  };
  return { success: true, value, ...(aimed?.warnings === undefined ? {} : { warnings: aimed.warnings }) };
}
