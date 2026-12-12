import type {
  IAutoMovieContactReceipt,
  IAutoMoviePhysicalJointAxis,
  IAutoMoviePhysicalSimulationError,
  IAutoMoviePhysicalSimulationInput,
  IAutoMovieResult,
  IAutoMoviePhysicalTracking,
  IAutoMoviePhysicalTrackingWithdrawn,
  IAutoMoviePhysicsCache,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareSamplePhysicalContactRelease } from "../internal/physical-contact-release/prepareSamplePhysicalContactRelease";
import { admitPhysicalTrackingReleasePolicy } from "../internal/physical-tracking/admitPhysicalTrackingReleasePolicy";
import { physicalTrackingWithdrawn } from "../internal/physical-tracking/physicalTrackingWithdrawn";
import { preparePhysicalTrackingForce } from "../internal/physical-tracking/preparePhysicalTrackingForce";
import { preparePhysicalTrackingRelease } from "../internal/physical-tracking/preparePhysicalTrackingRelease";
import { preparePhysicalTrackingSample } from "../internal/physical-tracking/preparePhysicalTrackingSample";
import { preparePhysicalTrackingTorque } from "../internal/physical-tracking/preparePhysicalTrackingTorque";
import { type AutoMovieEngineXpbdWorld } from "./AutoMovieEngineXpbdWorld";
import {
  type IAutoMovieEnginePhysicalBinding,
} from "./IAutoMovieEnginePhysicalBinding";

/**
 * Bounded implicit PD in a joint frame. Tan, Liu & Turk (2011), stable PD,
 * motivates solving the next-step damping term rather than an explicit stiff
 * spring. Axis inertia is the caller's effective inertia in kg m². The result
 * is N m, never a pose offset; equal opposite torques act on the joint bodies.
 */
export namespace AutoMovieEnginePhysicalTracking {
  /**
   * Prepare a joint's axes, which read a torque without retaining a controller
   * state or changing inputs.
   */
  export function prepareTorque(
    axes: readonly IAutoMoviePhysicalJointAxis[],
    dt: number,
  ): (
    current: IAutoMovieQuaternion,
    target: IAutoMovieQuaternion,
    velocity: IAutoMovieVector3,
    inertia: IAutoMovieVector3,
    strength: number,
  ) => IAutoMoviePhysicalTracking.IResult {
    return preparePhysicalTrackingTorque(axes, dt);
  }
  /**
   * Prepare root positional PD by its step; gravity compensation is explicit in
   * the caller's acceleration.
   */
  export function prepareForce(
    dt: number,
  ): (
    error: IAutoMovieVector3,
    velocity: IAutoMovieVector3,
    mass: number,
    stiffness: number,
    damping: number,
    maximumForce: number,
  ) => IAutoMovieVector3 {
    return preparePhysicalTrackingForce(dt);
  }

  /**
   * Prepare a run's dense authored-relative joint errors at any cached film
   * second, without retaining film-sized diagnostics. Error is the shortest relative-rotation
   * distance in radians. Recovery retargets can intentionally depart from the
   * original authored hint. Saturation entries remain the most recent completed
   * step's pre-solve demand forecasts, never a claim to a native motor impulse
   * that the pinned SDK does not expose.
   */
  export function prepareSample(
    input: IAutoMoviePhysicalSimulationInput.IInput,
    cache: IAutoMoviePhysicsCache,
    diagnostics: readonly IAutoMoviePhysicalSimulationInput.IDiagnostic[],
  ): (t: number) => IAutoMoviePhysicalSimulationInput.IDiagnostic[] {
    return preparePhysicalTrackingSample(input, cache, diagnostics);
  }

  /**
   * Whether a body's default tracking is withdrawn at one tick.
   *
   * Tracking is withdrawn only when the effective body strength is zero and no
   * explicit per-joint protective strength stays positive; an explicit joint
   * keeps its own motor and therefore keeps the body under tracking.
   */
  export function withdrawn(
    target: IAutoMoviePhysicalTrackingWithdrawn.ITarget,
  ): boolean {
    return physicalTrackingWithdrawn(target);
  }

  /**
   * Prepare a body's declared contact-triggered withdrawal, resolved from causal
   * solver samples. Keep joint overrides for protective effort, and return the
   * transition for the checkpoint-owned state. Geometric, future and
   * zero-impulse observations cannot trigger release.
   */
  export function prepareSampleTarget(
    body: IAutoMoviePhysicalSimulationInput.IBody,
  ): (
    target: IAutoMoviePhysicalSimulationInput.ITarget,
    contacts: readonly IAutoMovieContactReceipt[],
    t: number,
    released: boolean,
  ) => ISampledTarget {
    return prepareSamplePhysicalContactRelease(body);
  }

  /** A body's target at one tick and whether a contact has released it. */
  export interface ISampledTarget {
    /** The target the tick applies. */
    target: IAutoMoviePhysicalSimulationInput.ITarget;

    /** Whether a contact has released the body at or before the tick. */
    released: boolean;
  }

  /**
   * Prepare a body's withdrawal of all default actuator effort, applied once:
   * clear the body's forces and
   * torques and set every joint's motors to zero strength, keeping passive
   * damping and the joint constraints. The caller verifies that no explicit
   * protective joint remains active.
   */
  export function prepareRelease(
    world: AutoMovieEngineXpbdWorld,
    body: IAutoMoviePhysicalSimulationInput.IBody,
    bound: IAutoMovieEnginePhysicalBinding,
  ): () => void {
    return preparePhysicalTrackingRelease(world, body, bound);
  }

  /**
   * Contact withdrawal names actual other-body geometry and a local-time
   * window.
   */
  export function admitReleasePolicy(
    input: IAutoMoviePhysicalSimulationInput.IInput,
    body: IAutoMoviePhysicalSimulationInput.IBody,
  ): IAutoMovieResult<null, IAutoMoviePhysicalSimulationError> {
    return admitPhysicalTrackingReleasePolicy(input, body);
  }
}
