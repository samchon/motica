import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieHumanPostureRotation,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanFlight,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanFootPoint } from "../dance-choreography/prepareHumanFootPoint";
import { HUMAN_MOTION_AUDIT_LIMITS } from "../human-motion-verdict/HUMAN_MOTION_AUDIT_LIMITS";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { humanFrameTurn } from "../reference-frames/humanFrameTurn";
import type { IJumpLandingLanding } from "./IJumpLandingLanding";

/**
 * Set an angular target for the physical solve and admit the handed-back
 * airborne endpoint against the planned planted footprints.
 * Parameter body: The body used to place the sole contact landmarks.
 * Parameter landed: The landing's world footprints and touchdown root.
 * Parameter centre: The planned touchdown COM in world metres.
 * Parameter headingChange: Signed degrees from flight heading to landing heading.
 * Parameter subject: The performer, for a located refusal.
 * Parameter filmTime: The touchdown instant in film seconds, when placed.
 * Returns: The terminal target and its check on the returned rotation.
 */
export function prepareJumpTouchdownRotation(
  body: IAutoMovieMotionHumanBody,
  landed: IJumpLandingLanding,
  centre: IAutoMovieVector3,
  headingChange: number,
  subject: string,
  filmTime?: number,
): IAutoMovieMotionHumanFlight.ITouchdown {
  const turn: IAutoMovieQuaternion = humanFrameTurn(headingChange);
  let radius: number = AutoMovieEngineVector3.length(
    AutoMovieEngineVector3.subtract(centre, landed.touched),
  );
  for (const point of ["heel", "ball", "toe"] as const) {
    radius = Math.max(
      radius,
      AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.subtract(
          centre,
          prepareHumanFootPoint(body, "left", point)()(landed.feet.left),
        ),
      ),
    );
    radius = Math.max(
      radius,
      AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.subtract(
          centre,
          prepareHumanFootPoint(body, "right", point)()(landed.feet.right),
        ),
      ),
    );
  }

  const limit: number = HUMAN_MOTION_AUDIT_LIMITS.jump;
  const angularTolerance: number =
    (2 * Math.asin(Math.min(1, limit / (4 * radius)))) / Math.sqrt(3);
  return {
    turnedLanding: headingChange !== 0,
    angularTolerance,
    check(
      actual: IAutoMovieHumanPostureRotation,
    ): IAutoMovieResult<IAutoMovieHumanPostureRotation, IAutoMovieMotionError, null> {
      const angle: number = AutoMovieEngineQuaternion.angle(actual.turn, turn);
      const pivotDelta: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
        actual.about,
        centre,
      );
      const pivotDrift: number = AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.subtract(
          pivotDelta,
          AutoMovieEngineQuaternion.rotateVector(actual.turn, pivotDelta),
        ),
      );
      const displacement: number =
        pivotDrift + 2 * radius * Math.sin(angle / 2);
      if (displacement > limit)
        return refuseHumanMotion(
          {
            kind: "reach",
            axis: "turns",
            value: displacement,
            reason:
              "the flight's terminal rotation cannot meet its planted landing within the continuity limit",
            fix: "choose a compatible flight and landing outcome",
            performer: subject,
            act: "jump",
          },
          filmTime,
        );
      return { success: true, value: actual };
    },
  };
}

/*
 * Geometry and read-back for a planted touchdown on the native jump's clock.
 */
