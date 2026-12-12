import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { IBall } from "./IBall";
import type { IPlaced } from "./IPlaced";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/*
 * A ball as a law that meets it reads it: its centre and its radius, from the
 * ball's own `grip` contact, which `createBall` declares at the ball's centre
 * with the ball's diameter as its aperture.
 */

/**
 * Prepare a ball's reader from its declared grip, admitted once before any
 * frame is read.
 * Parameter prop: The ball's prop.
 * Parameter axis: The parameter the ball was named by, for a refusal.
 * Returns: The prepared ball.
 */
export function preparePlaced(
  prop: IAutoMovieMotionHumanPropReader["prop"],
  axis: string,
  filmTime?: number,
): IAutoMovieResult<IPlaced, IAutoMovieMotionError, null> {
  const subject: string = prop.subject;
  const affordances: readonly IAutoMovieAffordance[] = prop.affordances ?? [];
  const grip: IAutoMovieAffordance | undefined = affordances.find(
    (a: IAutoMovieAffordance): boolean => a.id === "grip",
  );
  if (grip === undefined || (grip.aperture ?? 0) <= 0)
    return refuseHumanMotion({
      kind: "affordance",
      axis,
      value: subject,
      feasible: {
        kind: "alternatives",
        values: affordances.map((a: IAutoMovieAffordance): string => a.id),
      },
      reason: `${subject} declares no ${grip === undefined ? "grip" : "aperture on its grip"} to read a ball's centre and size from`,
      fix: "name a ball whose grip is its centre with its diameter as the aperture, as createBall declares",
    }, filmTime);
  const radius: number = grip.aperture! / 2;
  return { success: true, value: {
    grip: grip.frame.translation,
    radius,
    read: (frame: IAutoMovieRigidTransform): IBall => ({
      centre: AutoMovieEngineVector3.add(
        frame.position,
        AutoMovieEngineQuaternion.rotateVector(
          frame.rotation,
          grip.frame.translation,
        ),
      ),
      radius,
    }),
  } };
}
