import type {
  IAutoMovieResult,
  IAutoMovieSteerCrowd,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareFlock } from "../internal/crowd-motion/prepareFlock";
import { crowdSteer } from "../internal/motion-crowd/crowdSteer";
import type { IAutoMovieEngineMotionPlan } from "./IAutoMovieEngineMotionPlan";
import { admitKernelResult } from "../internal/validation-shared/admitKernelResult";
import type { IAutoMovieEngineKernelError } from "./IAutoMovieEngineKernelError";

/** Public crowd steering operations for Engine Motion. */
export namespace AutoMovieEngineMotionCrowd {
  /** Relaxation time of the driving term, seconds. */
  export const RELAXATION: number = 0.5;
  /** Interaction horizon, seconds. */
  export const HORIZON: number = 3;
  /** Energy scale, square metres per second squared. */
  export const K: number = 1.5;
  /** Largest steering push, metres per second squared. */
  export const CAP: number = 20;
  /** Neighbourhood distance used for heading alignment, metres. */
  export const NEIGHBOURHOOD: number = 2;
  /** Desired travel time ahead of the nearest goal, seconds. */
  export const LOOKAHEAD: number = 1;
  /**
   * Seconds of desired travel from the destination within which an agent
   * slows, its desired speed falling linearly to rest. At four `RELAXATION`
   * times the relaxed approach is critically damped, so an agent stops at its
   * destination without passing it.
   */
  export const ARRIVAL: number = 2;
  /** Maximum speed multiplier when an agent gives none. */
  export const MAXIMUM: number = 1.3;

  /**
   * Plan trajectories for a crowd while agents anticipate nearby agents and
   * obstacles.
   *
   * The pass plans each trajectory once. Every agent heads for its goals at its
   * own desired speed and avoids the others and the obstacles by anticipation,
   * the whole crowd integrated together on a fixed step and each agent's
   * trajectory read back by time.
   *
   * Each agent's acceleration is the social force model's driving term toward
   * its desired velocity, `(v0 e0 - v) / tau` with the relaxation time `tau`
   * (Helbing and Molnar 1995, Phys Rev E 51:4282), plus the anticipatory
   * interaction of the universal power law (Karamouzas, Skinner and Guy 2014,
   * Phys Rev Lett 113:238701): with every other agent and obstacle it would
   * meet within the time to collision `t` at the current velocities, the force
   * is minus the spatial gradient of `E(t) = k t^-2 exp(-t / t0)`, cut at the
   * horizon: a contact predicted later than `t0` exerts nothing. The paper's
   * `t0`, about 3 s, is its estimate of the interaction's intrinsic range, and
   * its measured energy "quickly vanishes" past the observed range, "suggesting
   * a truncation of the interaction when the time-to-collision is large"; the
   * cut makes that truncation exact at `t0` (this repository's ruling: the
   * paper's law itself decays smoothly and its simulation code could not be
   * read). The cut makes the interaction local. Two discs `d` apart with summed
   * radii `R` close their gap no faster than their relative speed
   * `|v_i - v_j|`, so when `d - R > |v_i - v_j| t0` they cannot touch within
   * the horizon and their term is exactly zero; such a pair's reciprocal
   * half-plane is dropped with it, as van den Berg et al.'s RVO2 library keeps
   * only the agents within its neighbour distance (Agent::computeNeighbors,
   * eighborDist). An obstacle is cut alike: when the agent's gap to its
   * footprint exceeds `(max(|v|, maximum) + |w|) t0`, `w` the obstacle's
   * velocity, the agent cannot reach it within the horizon at its speed or its
   * cap, so the obstacle exerts nothing and adds no half-plane, as RVO2 keeps
   * only the obstacles within imeHorizonObst * maxSpeed + radius. Each
   * evaluation finds the pairs inside that bound with a uniform grid whose cell
   * is the largest reach any agent has,
   * `max(NEIGHBOURHOOD, 2 (r_max + v_max t0))`, then tests each candidate
   * exactly; candidates are visited in ascending order, the order of a full
   * scan, so every sum is formed as before and the trajectories stay
   * deterministic. That gradient is `k exp(-t / t0) t^-2 (2 / t + 1 / t0)`
   * along the contact normal `n` at the predicted collision, divided by the
   * closing speed along it, `-(n . u)`, so the push grows as a collision nears
   * in time and is aimed away from where it would happen. The desired direction
   * `e0` follows the goals as Reynolds's path following does (Reynolds 1999):
   * toward the point `LOOKAHEAD` seconds of desired travel past the agent's
   * nearest point on the polyline of its start and goals, slowed linearly
   * within `ARRIVAL` seconds of desired travel from its destination; with a
   * herding share `p` it is `N[(1 - p) e0 + p <v_j> / v0]` (Helbing, Farkas and
   * Vicsek 2000, Nature 407:487), `<v_j>` the mean velocity of the agents
   * within `NEIGHBOURHOOD`, each weighted by Tukey's biweight kernel
   * `(1 - (d / NEIGHBOURHOOD)^2)^2` (Beaton and Tukey 1974; the compactly
   * supported smoothing kernels of SPH and Wendland's family are of the same
   * kind): the paper's mean heading of the neighbours, read with a compact,
   * continuously differentiable weight that falls to nothing at the
   * neighbourhood's edge and a velocity that grows from rest, so the right-hand
   * side is Lipschitz, which a well-posed integration needs (Picard and
   * Lindelof), and no neighbour's entry or start jumps it. At each integration
   * stage, the position rate comes from projecting the agent's own velocity
   * into its `maximum` speed disc and the reciprocal avoidance half-planes over
   * the horizon `t0` (van den Berg, Guy, Lin and Manocha 2011,
   * `solveHalfPlaneProgram`): the anticipatory force steers, and the half-plane
   * program supplies a projected position rate at each integration stage. The
   * program can return a fallback when its constraints are infeasible. An
   * obstacle takes part in the anticipatory push and also in the program. Its
   * half-plane is the agent's own exit from the obstacle's velocity obstacle
   * relative to its motion (Fiorini and Shiller 1998), so an obstacle that
   * overtakes, meets or crosses the agent is anticipated by its velocity. The
   * exit is the nearest the agent's speed can reach. The program keeps the
   * obstacles' half-planes hard when it falls back, as van den Berg et al. keep
   * theirs, so agents may crowd one another but do not give way into an
   * obstacle. The sampled diagnostics cannot certify clearance between knots.
   *
   * The state of the whole crowd is one vector handed to the engine's one
   * fixed-step integrator, `integrateMotionTrajectory` (#3424), so every agent
   * sees every other at the same instant (a synchronous update) and the
   * trajectories are read back by its Hermite interpolation. Agents with
   * distinct sort keys are integrated in a canonical order, so listing them in
   * another order gives bit-identical trajectories. Interaction couples agents:
   * adding one changes the others' trajectories. The pass is kinematic and
   * reports a pair in `contacts` when the pair overlaps at two successive
   * knots.
   *
   * For disc animation, `panic` adds overlap-proportional outward acceleration
   * and tangential damping. An onset inside the pass splits integration at
   * that film second. The coefficients are mass-normalized, in s^-2 and
   * (m s)^-1, respectively. The response uses
   * the relative planar velocity of two discs or the obstacle's translation
   * rate. A coincident disc pair has no contact normal. The authored speed
   * becomes each disc's desired speed and its existing position-speed cap still
   * applies. Use a step that resolves the authored contact coefficients.
   *
   * The force scale `K` is the energy's normalisation, which the paper fixes
   * only up to units (E(1) = 1 in its figure); the published simulation's own
   * constants, its force cap and its sensing range were searched for (the
   * paper's supplement and the authors' page could not be read) and are
   * provisional here, as is every other named constant marked so.
   * @param props Agents, obstacles, integration interval and step, steering law
   * times and optional overlap response.
   * @returns Each agent's trajectory in the order given, and the contacts.
   * @throws For a nonpositive agent radius or speed, an empty goal list, or a
   * nonforward interval. An active contact law requires nonnegative
   * coefficients and a positive desired speed.
   */
  export function steer(
    props: IAutoMovieSteerCrowd.IProps,
  ): IAutoMovieSteerCrowd.IResult {
    return crowdSteer(props);
  }

  /** One animal of a flock. */
  export interface IFlockAgent {
    /** Where it starts, world metres. */
    at: IAutoMovieVector3;

    /** Its velocity then, metres per second, nonzero. */
    velocity: IAutoMovieVector3;
  }

  /** What everyone in a flock does. */
  export interface IFlock {
    /** The animals, at least one. */
    agents: readonly IFlockAgent[];

    /** Metres within which an animal moves away from the others. */
    repulsion: number;

    /** Metres within which it turns the way they go, at least `repulsion`. */
    orientation: number;

    /** Metres within which it moves toward them, at least `orientation`. */
    attraction: number;

    /**
     * The angle it sees over, degrees, above 0 to 360.
     *
     * @exclusiveMinimum 0
     * @maximum 360
     */
    vision: number;

    /**
     * The speed it flies or swims, metres per second, positive.
     *
     * @exclusiveMinimum 0
     */
    speed: number;

    /**
     * The fastest it turns, degrees per second, positive.
     *
     * @exclusiveMinimum 0
     */
    turn: number;

    /** The spread of its heading's noise, degrees, not negative. */
    noise: number;

    /** Where the flock heads at a film second, world metres; nowhere absent. */
    goal?: (t: number) => IAutoMovieVector3;

    /** The goal's weight against the others, 0 to 1; 0.5 when absent. */
    lead?: number;

    /** Spheres it avoids; none when absent. */
    obstacles?: readonly IFlockObstacle[];

    /** The lowest world height flown; unlimited when absent. */
    floor?: number;

    /** The highest world height; unlimited when absent. */
    ceiling?: number;

    /** The first film second. */
    start: number;

    /** The last film second, after `start`. */
    end: number;

    /** Seconds between the planned keys; 0.1 when absent. */
    step?: number;

    /** The seed of the noise; equal seeds give equal flocks. */
    seed: string;
  }

  /** A sphere a flock avoids. */
  export interface IFlockObstacle {
    /** Its centre at a film second, world metres. */
    centre: (t: number) => IAutoMovieVector3;

    /**
     * Its radius, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    radius: number;

    /** Metres beyond it at which animals flee it as a predator; 0 absent. */
    fear?: number;
  }

  /** A planned flock. */
  export interface IFlockPlan {
    /** Each animal's motion, in the agents' order. */
    agents: readonly IAutoMovieEngineMotionPlan[];

    /** How aligned the flock is at a film second, 0 to 1. */
    polarization: (t: number) => number;

    /** How much it turns about its centre at a film second, 0 to 1. */
    milling: (t: number) => number;
  }

  /** Why a flock is refused. */
  export type FlockRefusal = "agents" | "zones" | "speed" | "seconds";

  /**
   * Plans a flock, a school or a swarm in three dimensions.
   *
   * Use it for birds, fish and insects. For people on a floor use `steer`. The
   * seed draws each animal's heading noise; skill changes nothing.
   *
   * A wide `orientation` zone gives a flock that flies together, and a narrow
   * one a mill or a swarm. `polarization` and `milling` report which.
   *
   * Follows Couzin, Krause, James, Ruxton and Franks 2002, "Collective memory
   * and spatial sorting in animal groups", J. Theor. Biol. 218:1.
   *
   * @param props The animals, their zones and the window.
   * @returns The flock, or a refusal: `agents` (axis `agents`) for none: give
   *   one; `zones` (axis `orientation` or `attraction`) out of order: use one
   *   in `feasible`; `speed` (axis `speed` or `turn`) not positive: give one
   *   that is; `seconds` (axis `end`) not after `start`: move it later.
   */
  export function flock(
    props: IFlock,
  ): IAutoMovieResult<IFlockPlan, IAutoMovieEngineKernelError<FlockRefusal>, null> {
    return admitKernelResult(prepareFlock(props));
  }
}
