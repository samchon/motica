import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPropReader,
  IAutoMoviePhysicalShape,
  IAutoMovieResult,
} from "@automovie/interface";

import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";

import type { IBallCourtSphere } from "./IBallCourtSphere";
import { holdsCourtBall } from "./holdsCourtBall";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Admit the held sphere and preserve the collider centre when it is launched. */
export function ballCourtSphere(
  context: IAutoMovieMotionHumanActionContext,
  subject: string,
  hands: readonly AutoMovieHumanSide[],
): IAutoMovieResult<IBallCourtSphere, IAutoMovieMotionError, null> {
  const read: ReturnType<typeof readHumanPropBinding> =
    readHumanPropBinding(context, subject);
  if (!read.success) return read;
  const reader: IAutoMovieMotionHumanPropReader = read.value;
  if (
    !hands.some(
      (side: AutoMovieHumanSide): boolean =>
        context.entry.holds[side] === subject,
    )
  )
    return refuseHumanMotion({
      kind: "affordance",
      axis: "prop",
      value: subject,
      reason: "a court release needs the ball already held by a releasing hand",
      fix: "pick up or catch the ball before releasing it, or choose its holding hand",
    }, context.entry.time);
  const shape: IAutoMoviePhysicalShape | undefined = reader.prop.shapes?.[0];
  if (
    !holdsCourtBall(context, subject) ||
    shape?.kind !== "sphere"
  )
    return refuseHumanMotion({
      kind: "affordance",
      axis: "prop",
      value: subject,
      reason: "a court release needs one portable spherical prop",
      fix: "give the held ball's subject with its spherical collider",
    }, context.entry.time);
  const body: IAutoMovieMotionHumanPropReader["prop"]["body"] =
    reader.prop.body;
  const friction: number | null | undefined =
    body?.kineticFriction ?? body?.friction;
  return {
    success: true,
    value: {
      reader,
      sphere: {
        radius: shape.radius,
        centre: shape.transform.position,
        // An underside-height drop determines normal restitution only. Use
        // no tangential loss in that provisional isolated court-ball fixture.
        ...(body?.restitution !== undefined &&
        (friction === null || friction === undefined)
          ? { tangentialFriction: 0 }
          : {}),
      },
    },
  };
}
