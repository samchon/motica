import { AutoMovieEngineGravity } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanFlight,
  IAutoMovieMotionHumanJumpAirborne,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResolveCenterOfMass,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanPosturePreparationArticulated } from "../body-kinematics/humanPosturePreparationArticulated";
import type { IHumanPosturePreparationPlaced } from "./IHumanPosturePreparationPlaced";
import type { IJumpAirborneShape } from "./IJumpAirborneShape";
import type { IJumpAirborneTurningReaders } from "./IJumpAirborneTurningReaders";
import type { IJumpAirborneTurningTurning } from "./IJumpAirborneTurningTurning";
import type { IPrepareJumpFlightReader } from "./IPrepareJumpFlightReader";
import type { IPrepareJumpPostureConstruction } from "./IPrepareJumpPostureConstruction";
import type { IPrepareJumpPostureFlight } from "./IPrepareJumpPostureFlight";
import type { IPrepareJumpPostureGround } from "./IPrepareJumpPostureGround";
import type { IPrepareJumpPosturePhase } from "./IPrepareJumpPosturePhase";
import { prepareJumpAirborneTurning } from "./prepareJumpAirborneTurning";
import { prepareJumpFlight } from "./prepareJumpFlight";
import { prepareJumpStagedRotation } from "./prepareJumpStagedRotation";

/**
 * Construct the actual jump phase dispatcher and its free-flight reader. The
 * middle branch owns the copied ballistic coefficients and the genuine
 * immutable foot-curve construction; supplied before/after writers execute
 * strictly outside that branch.
 * Parameter body: Native unchanged body used by this plan.
 * Parameter model: Its actual physical mass model.
 * Parameter shape: Achieved endpoints and fixed heading of this same jump.
 * Parameter phase: The original local phase times, seconds, and ballistic metre
 * coefficients.
 * Parameter rotation: Actual requested turns, delegated unchanged to jumpAirborne.
 * Parameter ground: Original push and landing writers and their native bare-display
 * fit producers.
 * Parameter touchdownRequirement: The optional geometry requirement for a planted
 * rotating jump.
 * Returns: The admitted posture and flight declarations.
 */
export function prepareJumpPosture(
  body: IAutoMovieMotionHumanBody,
  model: IAutoMovieResolveCenterOfMass.IModel,
  shape: IJumpAirborneShape,
  phase: IPrepareJumpPostureFlight,
  rotation: IAutoMovieMotionHumanJumpAirborne.IRotation | undefined,
  ground: IPrepareJumpPostureGround,
  touchdownRequirement?: IAutoMovieMotionHumanFlight.ITouchdown,
): IAutoMovieResult<
  IPrepareJumpPostureConstruction,
  IAutoMovieMotionError,
  null
> {
  const flight: IPrepareJumpFlightReader = prepareJumpFlight(
    body,
    model,
    shape,
    phase.flightEnd,
  );
  const turning: IJumpAirborneTurningTurning = prepareJumpAirborneTurning(
    body,
    rotation,
    phase.takeoff,
    phase.touchdown,
    phase.end,
    phase.settled,
    touchdownRequirement,
  );
  const { start, end: touchdown }: IJumpAirborneTurningTurning = turning;
  const { end, flightEnd }: IPrepareJumpPosturePhase = phase;
  const centre: IAutoMovieVector3 = { ...phase.centre };
  const launch: IAutoMovieVector3 = { ...phase.launch };
  const fall: number = 0.5 * AutoMovieEngineGravity.STANDARD;
  /** Read the ballistic centre in world metres, seconds after take-off. */
  function centreAfter(flown: number): IAutoMovieVector3 {
    return {
      x: centre.x + launch.x * flown,
      y: centre.y + launch.y * flown - fall * flown * flown,
      z: centre.z + launch.z * flown,
    };
  }
  /**
   * The posture at a time with the flight's rotation. In flight it is the
   * articulation its placed solve reached, so a reader of the plan evaluates
   * it by forward kinematics alone.
   */
  function preparePosture({
    flown,
    landed,
  }: IJumpAirborneTurningReaders = {
    flown: (
      value: IHumanPosturePreparationPlaced,
    ): IHumanPosturePreparationPlaced => value,
    landed: (
      value: IAutoMovieMotionHumanPosture,
    ): IAutoMovieMotionHumanPosture => value,
  }): IAutoMovieMotionHumanActionPlan.Read {
    return (t: number): IAutoMovieMotionHumanPosture => {
      const held: number = Math.min(end, Math.max(0, t));
      if (held < start) return ground.pushing(held);
      if (held < touchdown) {
        const elapsed: number = held - start;
        const about: IAutoMovieVector3 = centreAfter(elapsed);
        const placed: IHumanPosturePreparationPlaced = flight(
          elapsed / flightEnd,
          about,
        );
        return humanPosturePreparationArticulated(flown(placed, held, about));
      }
      return landed(ground.landed(held), held);
    };
  }
  function prepareTurned(
    turn: Parameters<IJumpAirborneTurningTurning["turned"]>[0],
  ): IAutoMovieResult<
    IAutoMovieMotionHumanActionPlan.Read,
    IAutoMovieMotionError,
    null
  > {
    const admitted: ReturnType<IJumpAirborneTurningTurning["turned"]> =
      turning.turned(turn);
    return admitted.success
      ? { ...admitted, value: preparePosture(admitted.value) }
      : admitted;
  }
  if (turning.flight === undefined)
    return { success: true, value: { posture: preparePosture(), declared: {} } };
  const staged: ReturnType<typeof prepareTurned> = prepareTurned(
    prepareJumpStagedRotation(
      turning.flight.momentum,
      shape.heading,
      start,
      touchdown,
      (t: number): IAutoMovieVector3 => centreAfter(t - start),
    ),
  );
  return staged.success
    ? {
        ...staged,
        value: {
          posture: staged.value,
          declared: { flight: turning.flight, airborne: prepareTurned },
        },
      }
    : staged;
}
