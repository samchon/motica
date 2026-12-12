import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieHumanPostureRotation,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanFlight,
  IAutoMovieMotionHumanJumpAirborne,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanPosturePreparationTurned } from "../body-kinematics/prepareHumanPosturePreparationTurned";
import type { IHumanPosturePreparationPlaced } from "./IHumanPosturePreparationPlaced";
import type { IJumpAirborneTurningReaders } from "./IJumpAirborneTurningReaders";
import type { IJumpAirborneTurningTurning } from "./IJumpAirborneTurningTurning";
import { jumpAirborneTouchdownOf } from "./jumpAirborneTouchdownOf";
import { prepareJumpAirborneLanded } from "./prepareJumpAirborneLanded";

/**
 * A flight's turns as plan members: the somersault signed by its way, a side
 * salto's somersault frame turned a quarter about the long axis, and the
 * rotation kept once the pass hands it back.
 * Parameter body: The body the flight's solves are placed on.
 * Parameter rotation: The requested turns, none when absent.
 * Parameter takeoff: Seconds of the jump at take-off.
 * Parameter touchdown: Seconds of the jump at touchdown.
 * Parameter jumpEnd: The jump's end, seconds.
 * Parameter settled: Seconds of the jump where the landing's absorption ends.
 * Parameter landing: The native geometry target and check for the
 * returned rotation.
 * Returns: The turning.
 */
export function prepareJumpAirborneTurning(
  body: IAutoMovieMotionHumanBody,
  rotation: IAutoMovieMotionHumanJumpAirborne.IRotation | undefined,
  takeoff: number,
  touchdown: number,
  jumpEnd: number,
  settled: number,
  landing?: IAutoMovieMotionHumanFlight.ITouchdown,
): IJumpAirborneTurningTurning {
  const somersault: number =
    (rotation?.somersault ?? 0) * (rotation?.way === "backward" ? -1 : 1);
  const twist: number = rotation?.twist ?? 0;
  const sideways: boolean =
    rotation?.way === "left" || rotation?.way === "right";
  const flight: IJumpAirborneTurningTurning["flight"] =
    somersault === 0 && twist === 0
      ? undefined
      : {
          start: takeoff / jumpEnd,
          end: touchdown / jumpEnd,
          momentum: {
            kind: "turns",
            somersault,
            twist,
            ...(sideways
              ? {
                  frame: AutoMovieEngineQuaternion.prepareAxisAngle({
                    x: 0,
                    y: 1,
                    z: 0,
                  })(rotation?.way === "left" ? 90 : -90),
                }
              : {}),
          },
          ...(landing === undefined ? {} : { touchdown: landing }),
        };
  // Every reader reconstructs seconds from the public shares. Use those
  // same representable boundaries for both phase selection and handback.
  const start: number =
    flight === undefined ? takeoff : flight.start * jumpEnd;
  const end: number = flight === undefined ? touchdown : flight.end * jumpEnd;
  // Turned footprints already place the body in the admitted terminal stance.
  const settles: boolean =
    landing?.turnedLanding !== true && settled > end;
  return {
    start,
    end,
    flight,
    turned(
      turn: Parameters<IJumpAirborneTurningTurning["turned"]>[0],
    ): IAutoMovieResult<IJumpAirborneTurningReaders, IAutoMovieMotionError, null> {
      const terminal: IAutoMovieHumanPostureRotation | undefined =
        landing === undefined && !settles ? undefined : turn(end);
      const checked:
        | ReturnType<IAutoMovieMotionHumanFlight.ITouchdown["check"]>
        | undefined =
        landing === undefined || terminal === undefined
          ? undefined
          : landing.check(terminal);
      if (checked?.success === false) return checked;
      const settledTurn: IAutoMovieHumanPostureRotation | undefined =
        checked?.value ?? terminal;
      const turnedAt: ReturnType<typeof prepareHumanPosturePreparationTurned> =
        prepareHumanPosturePreparationTurned(body);
      return {
        success: true,
        ...(checked?.warnings === undefined
          ? {}
          : { warnings: checked.warnings }),
        value: {
          flown: (
            placed: IHumanPosturePreparationPlaced,
            t: number,
            centre: IAutoMovieVector3,
          ): IHumanPosturePreparationPlaced =>
            start <= t && t < end ? turnedAt(placed)(turn(t, centre)) : placed,
          landed: settles && settledTurn !== undefined
            ? prepareJumpAirborneLanded(
                jumpAirborneTouchdownOf(settledTurn),
                end,
                settled,
              )
            : (
                posture: IAutoMovieMotionHumanPosture,
              ): IAutoMovieMotionHumanPosture => posture,
        },
      };
    },
  };
}
