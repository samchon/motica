import type {
  IAutoMoviePhysicalJoint,
  IAutoMoviePhysicalJointAxis,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { XpbdJointPlace } from "../internal/xpbd-joint/XpbdJointPlace";
import { prepareProjectPhysicalJointRotation } from "../internal/physical-joint-targets/prepareProjectPhysicalJointRotation";
import { prepareReadXpbdJointDirections } from "../internal/xpbd-joint/prepareReadXpbdJointDirections";
import { prepareReadXpbdJointRelation } from "../internal/xpbd-joint/prepareReadXpbdJointRelation";
import { prepareXpbdJointAxes } from "../internal/xpbd-joint/prepareXpbdJointAxes";
import { prepareXpbdJointChart } from "../internal/xpbd-joint/prepareXpbdJointChart";
import { prepareXpbdJointMotorCap } from "../internal/xpbd-joint/prepareXpbdJointMotorCap";
import { prepareXpbdJointPlace } from "../internal/xpbd-joint/prepareXpbdJointPlace";
import { prepareXpbdJointTwistLimit } from "../internal/xpbd-joint/prepareXpbdJointTwistLimit";
import type { AutoMovieEngineXpbdBody } from "./AutoMovieEngineXpbdBody";

/**
 * A joint between two XPBD world bodies, with limits and axis motors.
 *
 * The anchors coincide, a ball joint (Müller et al. 2020, 3.3.1). The
 * relative anchor rotation stays inside the profile: free coordinates
 * `2 atan(q.axis / w)` in their boxes, locked ones at zero, and the clinical
 * swing-twist limit when declared. A motor damps its axis's relative angular
 * velocity toward a speed up to a torque cap.
 */
export class AutoMovieEngineXpbdJoint {
  /** Its handle, unique in its world. */
  public readonly handle: number;

  /** The parent body. */
  public readonly parent: AutoMovieEngineXpbdBody;

  /** The child body. */
  public readonly child: AutoMovieEngineXpbdBody;

  /** The profile's joint: frames, axes and limits. */
  public readonly joint: IAutoMoviePhysicalJoint;
  /** The chart's prepared rotation and direction operations. */
  public readonly chart: AutoMovieEngineXpbdJoint.IChart | undefined;
  /** Project the live relative rotation into the joint's profile limits. */
  public readonly project: (relative: IAutoMovieQuaternion) => IAutoMovieQuaternion;
  /** Apply the clinical swing-twist limit when declared. */
  public readonly limit: ((relative: IAutoMovieQuaternion) => IAutoMovieQuaternion) | undefined;
  /** Its free axes, in the profile's order. */
  public readonly axes: readonly AutoMovieEngineXpbdJoint.IAxis[];
  /** Read its motion directions, free then locked, at a relative rotation. */
  public readonly directions: (
    relative: IAutoMovieQuaternion,
    angles?: readonly number[],
  ) => IAutoMovieVector3[];
  /** Place the child from the parent's pose at new position variables. */
  public readonly place: XpbdJointPlace;
  /** Read the anchor frames' normalised relative rotation, live. */
  public readonly relation: () => IAutoMovieQuaternion;
  /** Velocity motors by free axis. */
  public readonly motors: (AutoMovieEngineXpbdJoint.IMotor | undefined)[] = [];

  /**
   * Join two bodies.
   *
   * @param handle Its handle, unique in its world.
   * @param parent The parent body.
   * @param child The child body.
   * @param joint The profile's joint: frames, axes and limits.
   */
  public constructor(
    handle: number,
    parent: AutoMovieEngineXpbdBody,
    child: AutoMovieEngineXpbdBody,
    joint: IAutoMoviePhysicalJoint,
  ) {
    this.handle = handle;
    this.parent = parent;
    this.child = child;
    this.joint = joint;
    this.chart = prepareXpbdJointChart(joint);
    this.project = prepareProjectPhysicalJointRotation(joint);
    this.limit = prepareXpbdJointTwistLimit(joint.swingTwist);
    this.place = prepareXpbdJointPlace(this);
    this.relation = prepareReadXpbdJointRelation(this);
    this.directions = prepareReadXpbdJointDirections(joint, this.chart);
    this.axes = prepareXpbdJointAxes(joint);
  }

  /**
   * Read the anchor frame on the parent, in the parent's body frame.
   *
   * @returns The profile joint's own record, not a copy; metres.
   */
  public parentFrame(): IAutoMovieRigidTransform {
    return this.joint.parentFrame;
  }

  /**
   * Read the anchor frame on the child, in the child's body frame.
   *
   * @returns The profile joint's own record, not a copy; metres.
   */
  public childFrame(): IAutoMovieRigidTransform {
    return this.joint.childFrame;
  }
}

/** Companion types of {@link AutoMovieEngineXpbdJoint}. */
export namespace AutoMovieEngineXpbdJoint {
  /** The fixed operations of a sequential joint chart. */
  export interface IChart {
    /** Read the chart coordinates nearest a relative rotation. */
    nearest: (relative: IAutoMovieQuaternion) => number[];

    /** Compose the relative rotation of chart coordinates. */
    compose: (values: readonly number[]) => IAutoMovieQuaternion;

    /** Read the motion directions at chart coordinates. */
    directions: (values: readonly number[]) => IAutoMovieVector3[];
  }

  /** One free axis of the joint and its fixed values. */
  export interface IAxis {
    /** The profile's axis. */
    declared: IAutoMoviePhysicalJointAxis;

    /** Its unit vector in the joint frame. */
    unit: IAutoMovieVector3;

    /** Its place in a sequential chart's order; absent without a chart. */
    turn: number | undefined;

    /** Its coordinate in the child frame's rotation relative to the parent's. */
    coordinate: (
      relative: IAutoMovieQuaternion,
      angles: readonly number[] | undefined,
    ) => number | null;

    /** Whether a coordinate lies on or past one of its bounds, radians. */
    reaches: (coordinate: number) => boolean;
  }

  /** One free axis's velocity motor. */
  export interface IMotor {
    /** Target relative angular speed about the axis, radians per second. */
    speed: number;

    /** Implicit damping, newton metre seconds per radian. */
    damping: number;

    /** Torque cap toward the axis's positive direction, newton metres. */
    maximumTorque: number;

    /**
     * Torque cap toward the axis's negative direction, newton metres.
     *
     * Absent, `maximumTorque` holds both ways (Herzog et al. 2016, 2.1).
     */
    reverseTorque?: number;

    /**
     * The PD's relative speed without feed-forward, radians per second.
     *
     * A support cascade moves the joint toward it; `speed` when absent.
     */
    target?: number;
  }

  /**
   * Prepare a motor's impulse cap over a substep, by impulse direction.
   *
   * @param h The substep, seconds.
   * @returns The cap of a motor and the impulse whose direction picks it,
   *   newton metre seconds, never negative.
   */
  export function prepareCap(
    h: number,
  ): (motor: AutoMovieEngineXpbdJoint.IMotor, impulse: number) => number {
    return prepareXpbdJointMotorCap(h);
  }
}
