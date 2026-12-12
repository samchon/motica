import type {
  IAutoMovieMotionTrajectory,
  IAutoMovieMotionTrajectoryStraight,
  IAutoMovieMotionTrajectoryTurn,
  IAutoMovieTransform,
} from "@automovie/interface";

import { admitLeanTrajectoryArchetype } from "../internal/trajectory/admitLeanTrajectoryArchetype";
import { admitRadiusTrajectoryArchetype } from "../internal/trajectory/admitRadiusTrajectoryArchetype";
import { admitSteeringTrajectoryArchetype } from "../internal/trajectory/admitSteeringTrajectoryArchetype";
import { bankedTrajectoryArchetype } from "../internal/trajectory/bankedTrajectoryArchetype";
import { leanTrajectoryArchetype } from "../internal/trajectory/leanTrajectoryArchetype";
import { planArchetypeTrajectoryLegs as archetypeTrajectoryLegsPlan } from "../internal/trajectory/planArchetypeTrajectoryLegs";
import { planArchetypeTrajectoryTimed as archetypeTrajectoryTimedPlan } from "../internal/trajectory/planArchetypeTrajectoryTimed";
import type { AutoMovieArchetype } from "./AutoMovieArchetype";

/**
 * The path a moving support follows and how fast it goes along it: straight
 * legs and circular turns with speeds, or a path timed by samples.
 *
 * A trajectory of legs is what an author writes for a vehicle, a cart or a ridden
 * animal. Its curvature is piecewise constant, which is what lets a car's
 * steering angle, a motorcycle's lean and a crank's turn be read from it in
 * closed form, and its speed is the engine's `speedProfile`: without speed
 * marks, a constant acceleration from the start speed up to the cruising speed
 * and a constant braking to the end speed at the end of the last leg, which
 * from rest to rest is a trapezoid and on a trajectory too short to cruise peaks
 * below the cruising speed; with a speed mark at each leg's end, each leg is
 * driven from the speed it starts at to its mark at the trajectory's rates, holding
 * the faster of the two, so a car brakes late into a slow corner and
 * accelerates early out of it, and a leg between two stops runs up to the
 * cruising speed. A leg may climb or fall at a constant grade and may be driven
 * in reverse, and the support may stand at a stop for a pause. A timed trajectory
 * instead passes through points at stated seconds (`timed`). Either form plans
 * into the same `IPlan`, which every ride reads.
 *
 * The engine's `AutoMovieEngineMotionTrajectoryPlanner` plans both forms; this namespace
 * keeps the archetype rides' names for its contract and turns the engine's
 * failures into `IAutoMovieArchetypeError`s with the same fields. A
 * `transition` eases each join where the curvature would step with a clothoid,
 * so a steering wheel or a lean read from it never jumps.
 *
 * Headings are degrees about `+Y`: 0 faces `+Z` and a positive heading turns
 * toward `+X`, the left of someone facing `+Z`, so a positive turn is a left
 * turn.
 */
export namespace AutoMovieArchetypeTrajectory {
  /**
   * One leg of an archetype trajectory: a straight or a circular turn. The engine's
   * trajectory also takes clothoid legs (`IAutoMovieMotionTrajectory.ILeg`); the
   * archetype rides read each leg's shape by these two kinds, so they plan
   * clothoids only through `ITrajectory.transition`.
   */
  export type Leg = IStraight | ITurn;

  /**
   * What every leg may carry beside its shape
   * (`IAutoMovieMotionTrajectory.ILegBase`).
   */
  export type ILegBase = IAutoMovieMotionTrajectory.ILegBase;

  /** A straight leg (`IAutoMovieMotionTrajectoryStraight`). */
  export type IStraight = IAutoMovieMotionTrajectoryStraight;

  /** A circular turn (`IAutoMovieMotionTrajectoryTurn`). */
  export type ITurn = IAutoMovieMotionTrajectoryTurn;

  /**
   * A trajectory of legs (`IAutoMovieMotionTrajectory.ITrajectory`) whose legs are
   * straights and turns; its `transition` eases every join where curvature
   * steps.
   */
  export interface ITrajectory extends Omit<
    IAutoMovieMotionTrajectory.ITrajectory,
    "legs"
  > {
    /** The legs in order, at least one. */
    legs: readonly Leg[];
  }

  /** Where a trajectory starts (`IAutoMovieMotionTrajectory.ITrajectoryStart`). */
  export type ITrajectoryStart = IAutoMovieMotionTrajectory.ITrajectoryStart;

  /** One sample of a timed trajectory (`IAutoMovieMotionTrajectory.ISample`). */
  export type ISample = IAutoMovieMotionTrajectory.ISample;

  /** A trajectory timed by samples (`IAutoMovieMotionTrajectory.ITimed`). */
  export type ITimed = IAutoMovieMotionTrajectory.ITimed;

  /**
   * The state of a support on its trajectory at a second: the fields the archetype
   * rides read of `IAutoMovieMotionTrajectory.IState`.
   */
  export interface IState {
    /** Distance travelled along the path, metres. */
    distance: number;

    /** Speed along the path, metres per second. */
    speed: number;

    /**
     * Distance travelled forward less distance travelled in reverse, metres:
     * what a road wheel rolls, as `distance` is what the path covers.
     */
    progress: number;

    /**
     * The path's signed curvature seen from above, one over metres: positive
     * where it bends to the left of the way the support travels, zero on a
     * straight leg.
     */
    curvature: number;

    /** Whether the support travels backward, facing against its motion. */
    reverse: boolean;

    /**
     * The root's placement in the world: on the path, facing the way the
     * support faces, pitched with the grade.
     */
    placement: IAutoMovieTransform;
  }

  /** Where a planned path bends (`IAutoMovieMotionTrajectory.IBend`). */
  export type IBend = IAutoMovieMotionTrajectory.IBend;

  /** One leg of a planned trajectory (`IAutoMovieMotionTrajectory.ILegSpan`). */
  export type ILegSpan = IAutoMovieMotionTrajectory.ILegSpan;

  /**
   * A trajectory made ready to sample: the fields the archetype rides read of
   * `IAutoMovieMotionTrajectory.IPlan`.
   */
  export interface IPlan {
    /**
     * The discriminator: a planned trajectory, told from an unplanned one
     * (`ITrajectory.kind`) by it, so a ride taking either narrows by type, not by
     * which members it happens to have.
     */
    kind: "plan";

    /** The trajectory, of legs or timed. */
    trajectory: ITrajectory | ITimed;

    /** The path's length, metres. */
    length: number;

    /**
     * The film second the trajectory ends: from 0, through any start second, to the
     * end.
     */
    end: number;

    /** The greatest speed reached, metres per second. */
    peak: number;

    /**
     * Named instants in time order: `depart` where the trajectory begins and `stop`
     * where it ends; without speed marks, `cruise` when the cruising speed is
     * reached and held and `brake` when the final braking starts, which on a
     * trajectory too short to cruise is the peak; with speed marks, `leg<k>Start`
     * where the k-th leg from 1 begins after the first, and `stop<k>` and
     * `depart<k>` where the support stops at the end of the k-th leg and drives
     * on; `turn<k>Start` and `turn<k>End` for the k-th leg when it is a turn.
     */
    instants: readonly IPlanInstant[];

    /** Where the path bends, for the rides' limits. */
    bends: readonly IBend[];

    /**
     * Each leg's stretch of the path and the fastest it is taken, in the legs'
     * order; none for a timed trajectory.
     */
    legSpans: readonly ILegSpan[];

    /**
     * The film second at which a distance along the path is first reached; a
     * distance before the start gives the start and one past the end the end.
     */
    when: (distance: number) => number;

    /**
     * The state at a second; before the trajectory begins it is the start and after
     * it ends the end.
     */
    at: (t: number) => IState;
  }

  /**
   * The lean a single-track vehicle holds on its trajectory: the angle from upright
   * at which gravity and the turn's centripetal pull balance.
   *
   * @param state The trajectory's state.
   * @returns The lean, degrees, positive toward the vehicle's left; into a left
   *   turn going forward and, reversing, toward the path's left, which is the
   *   vehicle's right. Zero on a straight leg.
   */
  export function lean(state: IState): number {
    return leanTrajectoryArchetype(state);
  }

  /**
   * A trajectory placement rolled about the direction the vehicle faces, for a
   * vehicle that leans.
   *
   * @param state The trajectory's state.
   * @param degrees The lean, positive toward the vehicle's left.
   * @returns The root's placement: at the same point, facing the same way,
   *   leaned.
   */
  export function banked(state: IState, degrees: number): IAutoMovieTransform {
    return bankedTrajectoryArchetype(state, degrees);
  }

  /**
   * Admit a trajectory for a single-track vehicle that cannot lean beyond a limit.
   *
   * @param archetype The name a refusal carries.
   * @param trajectory The trajectory, or its plan.
   * @param limit The greatest lean, degrees.
   * The failure reports these input findings. When a bend taken at the fastest its
   *   trajectory lets it be taken needs more lean than the limit: without speed
   *   marks, at the turn's radius, giving the least radius at the cruising
   *   speed; with marks, at the mark that sets the leg's top speed, giving the
   *   fastest speed the turn allows; on a timed trajectory, at the sample where the
   *   balance is worst, naming its second. As `plan` does for a malformed
   *   trajectory.
   */
  export function admitLean(
    archetype: string,
    trajectory: ITrajectory | IPlan,
    limit: number,
  ): AutoMovieArchetype.IAdmission<null> {
    return admitLeanTrajectoryArchetype(archetype, trajectory, limit);
  }

  /**
   * Admit a trajectory for a support that cannot follow a path tighter than a least
   * radius, such as a car at its steering lock.
   *
   * @param archetype The name a refusal carries.
   * @param planned The trajectory's plan.
   * @param least The least radius the support follows, metres.
   * @param reason Why, as a refusal states it after the radius, such as `needs
   *   more steering than the car's lock gives`.
   * Reports each bend tighter than `least`:
   *   its radius field with the least radius, naming the second on a timed
   *   trajectory.
   */
  export function admitRadius(
    archetype: string,
    planned: IPlan,
    least: number,
    reason: string,
  ): AutoMovieArchetype.IAdmission<null> {
    return admitRadiusTrajectoryArchetype(archetype, planned, least, reason);
  }

  /**
   * A trajectory of legs made ready to sample.
   *
   * @param archetype The name a refusal carries.
   * @param trajectory The trajectory.
   * @returns The plan; a trajectory using none of the optional members plans to the
   *   same instants and states, bit for bit, as before they existed.
   * The failure reports these input findings. When the trajectory has no leg, a length,
   *   radius, cruising speed or given rate is not positive, a rate is missing
   *   where the trajectory speeds up or slows, a turn's angle is zero, a speed is
   *   negative, the speed marks do not give one per leg, `endSpeed` is given
   *   beside them, a mark or the end speed lies outside what its leg reaches
   *   from the speed before it (naming the reachable range), the start speed of
   *   a trajectory without marks is above its cruising speed, or a pause is not
   *   positive or falls where the support does not stop.
   */
  export function plan(archetype: string, trajectory: ITrajectory): AutoMovieArchetype.IAdmission<IPlan> {
    return archetypeTrajectoryLegsPlan(archetype, trajectory);
  }

  /**
   * Admit a trajectory for a support whose steering turns no faster than a bound,
   * such as a car's steering wheel under a driver's hands: the curvature may
   * not jump, and on a clothoid it may turn no faster in time than the bound at
   * the fastest speed the stretch is taken.
   *
   * @param archetype The name a refusal carries.
   * @param planned The trajectory's engine plan
   *   (`AutoMovieEngineMotionTrajectoryPlanner.plan`), which publishes its curvature steps
   *   and clothoid stretches.
   * @param bound The greatest rate of curvature in time, one over metres per
   *   second, positive.
   * @param reason Why, as a refusal states it after the stretch, such as `turns
   *   the steering wheel faster than a driver's hands`.
   * Reports each curvature step, naming the
   *   leg after it and asking for a `transition`, and each clothoid
   *   whose curvature turns faster than the bound, naming its leg or
   *   `trajectory.transition` with the shortest length that keeps within it.
   */
  export function admitSteering(
    archetype: string,
    planned: IAutoMovieMotionTrajectory.IPlan,
    bound: number,
    reason: string,
  ): AutoMovieArchetype.IAdmission<null> {
    return admitSteeringTrajectoryArchetype(archetype, planned, bound, reason);
  }

  /**
   * A timed trajectory passes through every position at its film second, with
   * continuous speed and heading. Equal consecutive positions hold at zero
   * speed. An interior hold requires a common arrival and departure direction
   * to preserve its standing pose.
   *
   * @param archetype The name a refusal carries.
   * @param samples The samples, at least two, their seconds strictly
   *   increasing.
   * @returns The plan; the rides read it like any trajectory, and refuse it where
   *   it bends or goes faster than they allow, naming the second.
   * The failure reports these input findings. When there are fewer than two samples,
   *   seconds do not increase, or an interior hold cannot preserve its facing.
   */
  export function timed(archetype: string, samples: readonly ISample[]): AutoMovieArchetype.IAdmission<IPlan> {
    return archetypeTrajectoryTimedPlan(archetype, samples);
  }

  /**
   * One element of `instants` of `IPlan`
   * (`IAutoMovieMotionTrajectory.IPlanInstant`).
   */
  export type IPlanInstant = IAutoMovieMotionTrajectory.IPlanInstant;
}
