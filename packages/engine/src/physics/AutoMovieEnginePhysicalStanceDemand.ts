import type {
  IAutoMovieFootfallPattern,
  IAutoMoviePhysicalSimulationInput,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { preparePhysicalStanceDemand } from "../internal/physical-stance/preparePhysicalStanceDemand";
import type { AutoMovieEnginePhysicalIcpController } from "./AutoMovieEnginePhysicalIcpController";
import type { AutoMovieEnginePhysicalStancePressure } from "./AutoMovieEnginePhysicalStancePressure";
import type { AutoMovieEngineXpbdBody } from "./AutoMovieEngineXpbdBody";

/**
 * The stance's support wrench for one balance step
 * (`AutoMovieEnginePhysicalStanceBalance`): its inputs, its result and the
 * demand that builds it.
 */
export namespace AutoMovieEnginePhysicalStanceDemand {
  /** What every balance step of a body shares. */
  export interface IPrepareInput {
    /** Admitted settings. */
    settings: Pick<
      IAutoMoviePhysicalSimulationInput.IInput,
      "gravity" | "floor"
    >;
    /** The body. */
    body: IAutoMoviePhysicalSimulationInput.IBody;
    /** The limbs a stance is named from. */
    limbs: readonly IAutoMovieFootfallPattern.ILimb[];
    /** The capture-point controller's update period, seconds. */
    dt: number;
  }

  /** One balance step's inputs. */
  export interface IInput {
    /** Its native segments. */
    segments: readonly AutoMovieEngineXpbdBody[];
    /**
     * The planted stance limbs, whose outlines bound the command, each with its
     * foot this step: its bearing share, which bounds its normal force and is
     * zero once it bears nothing, and its flatness share, which draws its
     * centre-of-pressure rows from its shrunken outline (flat on its plant) to
     * its ankle joint centre (bearing on an edge as a point foot, where it can
     * transmit no ankle torque; Coros, Beaudoin and van de Panne 2010, Section
     * 3.3), both ramped (`FADE`). One model serves the allocation and the J^T
     * chain: a joint is never dropped after allocating.
     */
    stance: readonly IInputFoot[];
    /**
     * The planted poses of the stance limbs' carriers: authored, moved by a
     * landed step.
     */
    planted: Readonly<Record<string, IAutoMovieRigidTransform>>;
    /** The authored pose's centre of mass, world metres. */
    center: IAutoMovieVector3;
    /**
     * Whether a recovery step has landed, so the stance stands on a new
     * polygon.
     */
    landed?: boolean;
    /**
     * The capture point's shift for the body's angular momentum (`spin`),
     * metres.
     */
    spin?: IAutoMovieVector3;
    /** Its velocity, world metres per second. */
    velocity: IAutoMovieVector3;
    /** The torso's servo moment and any swing hip's reaction, world N m. */
    torque: IAutoMovieVector3;
    /** The point the moment is taken about, world metres. */
    origin: IAutoMovieVector3;
    /**
     * The trunk's intended world rotation, which the hip strategy's angle is
     * measured from (`prepareHip`); absent, no hip strategy.
     */
    intended?: IAutoMovieQuaternion;
    /**
     * The tracking strength in [0, 1].
     *
     * @minimum 0
     * @maximum 1
     */
    strength: number;
    /** The centre-of-pressure integral's bias, world metres (`integrate`). */
    bias?: IAutoMovieVector3;

    /**
     * IHMC's capture-point feedback controller for a two-support body
     * (`AutoMovieEnginePhysicalBipedPressure`): its state, and the plan's
     * capture point and rate, world x and z, absent for the authored centre of
     * mass's at rest. With it the
     * controller sets the centre of pressure and pivot, and the law, the
     * allocation, the bias and the trunk's horizontal moment are not used.
     */
    icp?: IInputIcp;

    /**
     * The pendulum's rate the controller runs at, per second
     * (`IAutoMoviePhysicalRecoveryState.omega`); absent, sqrt(g / h) at the
     * authored centre of mass's height over the floor.
     */
    omega?: number;
  }

  /** The icp object of {@link IInput}. */
  export interface IInputIcp {
    /** The capture-point controller's state, advanced in place. */
    state: AutoMovieEnginePhysicalIcpController.IState;
    /**
     * The planned capture point and its rate this substep; absent for the
     * authored centre of mass's at rest.
     */
    desired?: IInputIcpDesired;

    /** Whether a foot swings, which selects the yaw rate command. */
    swinging?: boolean;
  }

  /** One balance step's demand and bearing. */
  export interface IResult {
    /** The support force, newtons. */
    force: IAutoMovieVector3;
    /** The support moment about the origin, N m. */
    torque: IAutoMovieVector3;
    /**
     * The extrapolated centre of mass, its reference and the command, world
     * metres.
     */
    capture: IAutoMovieVector3;
    /** The reference. */
    reference: IAutoMovieVector3;
    /** The centre of pressure commanded on the support. */
    pressure: IAutoMovieVector3;
    /**
     * The centroidal moment pivot the pendulum's force is aimed through, world
     * metres; it may leave the support (`allocate`).
     */
    pivot: IAutoMovieVector3;
    /** Whether the law's command was trimmed. */
    clamped: boolean;
    /**
     * The actual centre of mass and its velocity, world metres and metres per
     * second.
     */
    center: IAutoMovieVector3;
    /** Its velocity. */
    velocity: IAutoMovieVector3;
    /** The pendulum's natural frequency, per second. */
    omega: number;
    /**
     * The world axis, unit length, the hip strategy turns the trunk about,
     * which the stance hips release while it runs;
     * absent without it.
     */
    release?: IAutoMovieVector3;

    /** The capture-point feedback controller's next state, when it ran. */
    icp?: AutoMovieEnginePhysicalIcpController.IState;

    /**
     * IHMC's weighted objective for the root task, when a controller of IHMC's
     * ran (`IObjective`).
     */
    objective?: AutoMovieEnginePhysicalStancePressure.IObjective;
  }

  /**
   * Prepare a body's demand.
   *
   * @param prepared The settings, the body, the limbs a stance is named from and
   *   the controller's update period.
   * @returns From a step's inputs, the demand and bearing, or undefined with no
   *   stance outline.
   */
  export function prepareDemand(
    prepared: IPrepareInput,
  ): (input: IInput) => IResult | undefined {
    return preparePhysicalStanceDemand(prepared);
  }

  /** One element of `stance` of `IInput`. */
  export interface IInputFoot {
    /** The stance limb's place in the prepared limbs. */
    limb: number;

    /**
     * The bearing share in [0, 1], which bounds the foot's normal force and is
     * zero once it bears nothing.
     *
     * @minimum 0
     * @maximum 1
     */
    bearing: number;
    /**
     * The flatness share in [0, 1], which draws the foot's centre-of-pressure
     * rows from its shrunken outline toward its ankle joint centre.
     *
     * @minimum 0
     * @maximum 1
     */
    flat: number;
    /** The ankle joint centre, world metres. */
    ankle: IAutoMovieVector3;
    /** Where an unseated foot bears now: its bearing face at its present pose. */
    edge?: readonly IAutoMovieVector3[];
    /**
     * Its low-passed measured floor load, newtons, the force its leg's joints
     * carry now (`hipRoom`); absent takes its bearing share of the lift.
     */
    load?: number;
  }

  /** The `position` of `desired` of `IInputIcp`. */
  export interface IInputIcpDesiredPosition {
    /** The world x coordinate, metres. */
    x: number;
    /** The world z coordinate, metres. */
    z: number;
  }

  /** The `velocity` of `desired` of `IInputIcp`. */
  export interface IInputIcpDesiredVelocity {
    /** The world x velocity, metres per second. */
    x: number;
    /** The world z velocity, metres per second. */
    z: number;
  }

  /** The `desired` of `IInputIcp`. */
  export interface IInputIcpDesired {
    /** The planned capture point this substep, world x and z, metres. */
    position: IInputIcpDesiredPosition;
    /** The planned capture point's rate, world x and z, metres per second. */
    velocity: IInputIcpDesiredVelocity;
  }
}
