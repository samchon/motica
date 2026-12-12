import type {
  IAutoMovieCollectPhysicalSupports,
  IAutoMovieFootfallPattern,
  IAutoMoviePhysicalSimulationInput,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieSamplePhysicalTarget,
  IAutoMovieVector3,
} from "@automovie/interface";

import { preparePhysicalRootDemand } from "../internal/physical-root-demand/preparePhysicalRootDemand";
import { preparePhysicalRootDemandIntegrate } from "../internal/physical-root-demand/preparePhysicalRootDemandIntegrate";
import type { AutoMovieEnginePhysicalIcpController } from "./AutoMovieEnginePhysicalIcpController";
import type { AutoMovieEnginePhysicalStanceBalance } from "./AutoMovieEnginePhysicalStanceBalance";
import type { AutoMovieEnginePhysicalStanceDemand } from "./AutoMovieEnginePhysicalStanceDemand";
import type { AutoMovieEngineXpbdBody } from "./AutoMovieEngineXpbdBody";
import type { AutoMovieEngineXpbdWorld } from "./AutoMovieEngineXpbdWorld";
import type { IAutoMovieEnginePhysicalBalanceTrace } from "./IAutoMovieEnginePhysicalBalanceTrace";

/** The demands {@link physicalRootDemand} computes. */
export namespace AutoMovieEnginePhysicalRootDemand {
  /**
   * Prepare the root's demand under internal actuation (`trackPhysicalRoot`):
   * the momentum task the supports are asked to realize in the motors'
   * whole-body solve, and the centre-of-pressure integral after it.
   *
   * Internal actuation balances by the centre of pressure, not by holding the
   * pelvis (`AutoMovieEnginePhysicalStanceBalance`). While a stance is planted
   * the supports carry the pendulum's force and the moment asked of them, the
   * trunk's servo and any swinging hip's reaction (Yin, Loken and van de Panne
   * 2007, Section 3.2), within the centre of pressure's room
   * (`AutoMovieEnginePhysicalStanceDemand.prepareDemand`), each stance foot by its
   * bearing and flatness shares. A foot that is not flat bears toward its
   * ankle joint centre or its declared support point on a jointless carrier.
   * An unseated foot bears on its current edge (Coros, Beaudoin and van de
   * Panne 2010, Section 3.3). The trunk is held in the
   * world frame as motion, its angular velocity after the step turning it
   * toward the intended attitude at its servo's rate, stiffness over damping,
   * on an error saturated as Feng et al. 2013 saturate theirs (Section III-B),
   * but along the hip strategy's axis while the strategy turns it, where its
   * spin is left as it is. Otherwise the task is the
   * mass centre's servo (`physicalCentroidalTask`). The integral reads the
   * realized centre of pressure from the actual contact points weighted by
   * their normal impulses (Stephens 2011, Eq. 5.31), frozen while the command
   * is clamped, a push lands, a limb swings or a foot is not fully in, and
   * reset when the swinging limbs change. A balancing body's centre of pressure
   * and pivot are IHMC's capture-point controller's
   * (`AutoMovieEnginePhysicalBipedPressure`) on its planted contacts, whatever
   * their number, which keeps no integral.
   *
   * @param prepared The simulation's settings, the simulated body, its segments
   *   and root body, the root's bone, the limbs a stance is named from and the
   *   integration duration.
   * @returns From the root's intent, goal and tracking strength, the stance
   *   limbs and their seating, the planted poses and authored centre of mass,
   *   whether a step has landed, the integral, whether a push lands, the
   *   measured supports, the lifted limbs, the moment asked of the stance, the
   *   trunk servo's moment and intended attitude and the segments' goals: the
   *   task's wrench; while a stance is planted and an integral is kept, the
   *   integral after this step, the step's trace; and the hip strategy's axis
   *   while it runs. The input is never written.
   */
  export function prepareCompute(
    prepared: IPrepareInput,
  ): (input: IInput) => AutoMovieEnginePhysicalRootDemand.IResult {
    return preparePhysicalRootDemand(prepared);
  }

  /** What every control step of a body shares. */
  export interface IPrepareInput {
    /** Gravity and floor settings of the simulation. */
    settings: Pick<
      IAutoMoviePhysicalSimulationInput.IInput,
      "gravity" | "floor"
    >;
    /** Admitted body and physical controller settings. */
    body: IAutoMoviePhysicalSimulationInput.IBody;
    /** Native segments keyed by bone. */
    segments: readonly AutoMovieEngineXpbdBody[];
    /** Native body at the root. */
    base: AutoMovieEngineXpbdBody;
    /** Root bone identifier. */
    root: string;
    /** The limbs a stance is named from. */
    limbs: readonly IAutoMovieFootfallPattern.ILimb[];
    /** The integration duration, seconds. */
    dt: number;
  }

  /** Inputs for one control step. */
  export interface IInput {
    /** Sampled authored root target. */
    rootIntent: IAutoMovieSamplePhysicalTarget.IResult;
    /** World-space root goal. */
    rootGoal: IAutoMovieVector3;
    /** Current controller strength. */
    strength: number;
    /** The places in the prepared limbs of those admitted in the stance. */
    stance: readonly number[];
    /** Foot seating data by endpoint bone. */
    seating?: Readonly<Record<string, IInputSeatingEntry>>;
    /** Planted foot frames by endpoint bone. */
    planted?: Readonly<Record<string, IAutoMovieRigidTransform>>;
    /** Current centre of mass. */
    center?: IAutoMovieVector3;
    /** Whether the current push has landed. */
    landed?: boolean;
    /** Previous centre-of-pressure integral. */
    integral?: Readonly<AutoMovieEnginePhysicalStanceBalance.IIntegral>;
    /** Capture-point feedback state and optional desired motion. */
    icp?: IInputIcp;
    /** Pendulum frequency when supplied. */
    omega?: number;
    /** Whether the body is responding to a push. */
    pushed?: boolean;
    /** Measured supports admitted to the demand. */
    supports: readonly IAutoMovieCollectPhysicalSupports.ISupport[];
    /** Endpoint bones currently in swing. */
    swinging: readonly string[];
    /** Requested root moment. */
    moment: IAutoMovieVector3;
    /** Root orientation servo moment. */
    orientation: IAutoMovieVector3;
    /** Intended world root orientation. */
    intended: IAutoMovieQuaternion;
    /** Sampled targets keyed by bone. */
    goals: Readonly<Record<string, IAutoMovieSamplePhysicalTarget.IResult>>;
    /** Current simulation time in seconds. */
    t: number;
  }

  /** The icp object of {@link IInput}. */
  export interface IInputIcp {
    /** The capture-point controller's state before the step. */
    state: AutoMovieEnginePhysicalIcpController.IState;
    /**
     * The planned capture point and its rate this substep; absent for the
     * authored centre of mass's at rest.
     */
    desired?: IInputIcpDesired;
  }

  /** The internal demand's result. */
  export interface IResult {
    /** The momentum task's wrench, before its support transitions. */
    wrench: AutoMovieEngineXpbdWorld.IRootTask;
    /**
     * The centre-of-pressure integral after this step, while one is kept and a
     * stance is planted.
     */
    integral?: AutoMovieEnginePhysicalStanceBalance.IIntegral;
    /**
     * The world axis, unit length, the stance's hip strategy turns the trunk
     * about this step, which the stance hips release; absent without it.
     */
    release?: IAutoMovieVector3;

    /** The biped's capture-point feedback controller's next state, when it ran. */
    icp?: AutoMovieEnginePhysicalIcpController.IState;

    /** The stance's demand as traced, while a stance is planted. */
    trace?: IAutoMovieEnginePhysicalBalanceTrace;
  }

  /**
   * Prepare the centre-of-pressure integral after one step of the stance's
   * demand (`AutoMovieEnginePhysicalStanceBalance.prepareIntegrate`): the realized
   * centre of pressure from the measured contacts weighted by their normal
   * impulses, the swinging limbs as the key whose change resets the bias, and
   * the command kept for the step choice, since a limb whose remaining supports
   * hold it can be unloaded at once (`AutoMovieEnginePhysicalBalance.assess`).
   *
   * @param dt The integration duration, seconds.
   * @returns From the integral, the stance's demand, the stance feet's shares,
   *   the measured supports, the lifted limbs and whether a push lands, the
   *   integral after the step; the input is never written.
   */
  export function prepareIntegrate(
    dt: number,
  ): (
    input: IIntegrateInput,
  ) => AutoMovieEnginePhysicalStanceBalance.IIntegral {
    return preparePhysicalRootDemandIntegrate(dt);
  }

  /** The `desired` of `IInputIcp`. */
  export interface IInputIcpDesired {
    /** The planned capture point this substep, world x and z, metres. */
    position: IInputIcpDesiredPosition;
    /** The planned capture point's rate, world x and z, metres per second. */
    velocity: IInputIcpDesiredVelocity;
  }

  /** The `input` argument of the prepared integral. */
  export interface IIntegrateInput {
    /** The integral before the step; never written. */
    integral: Readonly<AutoMovieEnginePhysicalStanceBalance.IIntegral>;
    /** The stance's demand this step. */
    stance: AutoMovieEnginePhysicalStanceDemand.IResult;
    /** The stance feet's shares; any share below one freezes the integral. */
    feet: readonly IIntegrateInputFoot[];
    /**
     * The measured supports, whose centres of pressure weighted by their normal
     * impulses give the realized centre of pressure.
     */
    supports: readonly IAutoMovieCollectPhysicalSupports.ISupport[];
    /** The lifted limbs; a change of this set resets the bias. */
    swinging: readonly string[];
    /** Whether a push lands this step, which freezes the integral. */
    pushed?: boolean;
  }

  /** The `seating` of `IInput`. */
  export interface IInputSeatingEntry {
    /**
     * The bearing share in [0, 1], ramping toward whether the foot is grounded.
     *
     * @minimum 0
     * @maximum 1
     */
    bearing?: number;
    /**
     * The flatness share in [0, 1], ramping toward whether the foot is grounded
     * and seated.
     *
     * @minimum 0
     * @maximum 1
     */
    flat?: number;
    /**
     * The low-passed measured floor load, newtons, which decides lift-off and
     * touchdown only.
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

  /** One element of `feet` of `IIntegrateInput`. */
  export interface IIntegrateInputFoot {
    /**
     * The foot's bearing share, in [0, 1].
     *
     * @minimum 0
     * @maximum 1
     */
    bearing: number;
    /**
     * The foot's flatness share, in [0, 1].
     *
     * @minimum 0
     * @maximum 1
     */
    flat: number;
  }
}
