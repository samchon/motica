import type {
  IAutoMovieConstraintError,
  IAutoMovieMotionEntityReader,
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionFrameTarget,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IAt } from "../internal/motion-frame/IAt";
import { frameAttach } from "../internal/motion-frame/frameAttach";
import { framePrepareSample } from "../internal/motion-frame/framePrepareSample";
import { framePrepareTransform } from "../internal/motion-frame/framePrepareTransform";
import { prepareDifference as prepareFrameDifference } from "../internal/motion-frame/prepareDifference";
import { MOTION_TRAJECTORY_INTEGRATION_STEP } from "../internal/motion-trajectory/integration/MOTION_TRAJECTORY_INTEGRATION_STEP";

/**
 * Frames named by what carries them, read at film seconds with their motion:
 * the one evaluator of `IAutoMovieMotionFrameTarget.IEntity` for every entity,
 * person, animal, vehicle or prop.
 *
 * A target is a reference, so the frame moves with what it names. A target
 * without `entity` names the scope's actor. Every read is a pure function of
 * its arguments and the readers': nothing is kept between reads, so a second
 * reads the same in any order and at any rate.
 */
export namespace AutoMovieEngineMotionFrame {
  /**
   * The step of the central differences, seconds: the engine's plan step
   * (`AutoMovieEngineMotionTrajectory.integrateMotionTrajectoryStep`).
   */
  export const STEP: number = MOTION_TRAJECTORY_INTEGRATION_STEP;

  /**
   * Measure motion from three already sampled transforms.
   *
   * @param step Seconds from the centre to either neighbour.
   * @returns The centre transform with its world velocity, angular velocity
   *   and acceleration from the earlier, centre and later samples.
   */
  export function prepareDifference(
    step: number,
  ): ReturnType<typeof prepareFrameDifference> {
    return prepareFrameDifference(step);
  }

  /** An entity reader that can use an input supplied with each timed read. */
  export interface IReader<Input> extends IAutoMovieMotionEntityReader {
    /** The root frame at film second `t`, world metres. */
    root(t: number, input?: Input): IAutoMovieRigidTransform;

    /** A link's frame reader, world metres; refuses a link the rig lacks. */
    link(link: string): IAt<IAutoMovieRigidTransform, Input>;

    /** A site's frame reader, world metres, `+Y` out of the contact. */
    site(site: string): IAt<IAutoMovieRigidTransform, Input>;

    /** A segment's frame reader, as `IAutoMovieMotionEntityReader.segment`. */
    segment(
      ...args: Parameters<IAutoMovieMotionEntityReader["segment"]>
    ): IAt<IAutoMovieRigidTransform, Input>;

    /** A target's rate reader; null where the plan has no closed form. */
    rate(
      target: IAutoMovieMotionEntityReader.ITarget,
    ): IAt<IAutoMovieMotionFrameSample | null, Input>;
  }

  /** The frame readers that accept the caller's optional timed input. */
  export interface IScope<Input> extends IAutoMovieMotionEntityReader.IScope {
    /** The reader of the named entity. */
    reader(entity: string): IReader<Input>;
  }

  /**
   * Prepare a target's world frame.
   *
   * `world` is its own transform. `root`, `link` and `site` are read from the
   * named entity's reader. An `offset` composes its transform on the frame of
   * `of`: with `axes` `of` (the default) the offset is expressed in `of`'s
   * axes, as a child frame is; with `axes` `world` its translation runs along
   * world axes from `of`'s origin while its rotation still composes after
   * `of`'s. A `mirror` reflects `of` in the plane through `plane`'s origin
   * square to its +Y, `p − 2((p − c)·n)n`, and turns its rotation by a half
   * turn about that normal before and a half turn about its own X after,
   * `q_n·q·q_x`, which is the reflected axes with X negated again: a proper
   * rotation.
   * A `surfacePatch` translates its base in the plane perpendicular to the
   * base's +Y, keeping its rotation. A nearest placement projects the other
   * origin onto that plane and limits the displacement to the stated radius.
   *
   * It is made in two stages: the scope and the target's shape, which no read
   * changes (what each node is and which entity, link or site its leaves
   * name), and then the values of one read. The shape is a target whose
   * offsets, planes and `world` frames hold any values: only its nodes' types,
   * axes, plane kinds and leaves are taken. The values are a target of the
   * same shape, whose offsets' transforms, planes' frames and turns' degrees
   * are the read's; a target no read changes passes itself as both.
   *
   * @param scope The performance's entities and the acting one.
   * @param shape The target's shape.
   * @returns The reader of the values of a read, giving the reader of a film
   *   second: the frame, world metres. The timed read passes its optional
   *   input to the entity readers and throws for an unknown entity, link or
   *   site when it reaches that leaf. Each distinct named entity binds with
   *   the shape and supplies all of its leaves.
   *   Prepare the shape again if its scope changes.
   */
  export function prepareTransform<Input = unknown>(
    scope: IScope<Input>,
    shape: IAutoMovieMotionFrameTarget.IEntity,
  ): (
    values: IAutoMovieMotionFrameTarget.IEntity,
  ) => IAt<IAutoMovieRigidTransform, Input> {
    return framePrepareTransform<Input>(scope, shape);
  }

  /**
   * Prepare a target's world frame with its velocity, angular velocity and
   * acceleration.
   *
   * With fixed values, a tree composed entirely of `world` frames is
   * composed once and has zero rates. A root, link, segment
   * or site uses the entity reader's sample when its rate reader returns one.
   * A fixed world-axes offset preserves those rates. A fixed world mirror
   * applies the reflection H to velocity and acceleration and −H to angular
   * velocity, which is an axial vector.
   *
   * Other frames, unavailable analytic rates and all timed value providers
   * use transforms sampled one `STEP` of film time to either side of the
   * query. The origin's derivatives use central differences. Angular
   * velocity is the axis of the shorter world-space turn between the two
   * outer poses, scaled by its angle in radians divided by `2 * STEP`.
   *
   * It is made in two stages as {@link prepareTransform}: the scope and the
   * target's shape, then fixed values or a provider of values of that shape.
   * A provider receives each stencil second and the timed input, because its
   * values can contribute to every rate. The center value provider and its
   * value binding run before either neighboring value provider. Transform
   * evaluation then runs from the earlier to the later stencil instant.
   *
   * @param scope The performance's entities and the acting one.
   * @param shape The target's shape.
   * @returns The reader of the values of a read, giving the reader of a film
   *   second. Each sample owns its transform and all three rate vectors.
   *   It throws as the reader of {@link prepareTransform} does.
   * @throws {Error} As {@link prepareTransform} does.
   */
  export function prepareSample<Input = unknown>(
    scope: IScope<Input>,
    shape: IAutoMovieMotionFrameTarget.IEntity,
  ): (
    values:
      | IAutoMovieMotionFrameTarget.IEntity
      | IAt<IAutoMovieMotionFrameTarget.IEntity, Input>,
  ) => IAt<IAutoMovieMotionFrameSample, Input> {
    return framePrepareSample<Input>(scope, shape);
  }

  /** One frame a child may follow. */
  export interface IParent {
    /** The parent's world frame at a film second. */
    frame: (t: number) => IAutoMovieRigidTransform;

    /** Its weight at a film second, not negative; weights are normalised. */
    weight: (t: number) => number;

    /** The child's place in this parent's frame; read at `time` when absent. */
    offset?: IAutoMovieRigidTransform;
  }

  /** A child held by weighted parents. */
  export interface IAttachment {
    /** The child's world frame where every weight is 0. */
    child: (t: number) => IAutoMovieRigidTransform;

    /** The film second the offsets are read at where a parent gives none. */
    time: number;

    /** The parents, at least one. */
    parents: readonly IParent[];
  }

  /** A child's frame by time. */
  export interface IAttached {
    /** The child's world frame at a film second. */
    transform: (t: number) => IAutoMovieRigidTransform;

    /** The frame with its rates at a film second. */
    sample: (t: number) => IAutoMovieMotionFrameSample;

    /** Each parent's offset, in the parents' order. */
    offsets: readonly IAutoMovieRigidTransform[];
  }

  /** An authored parent or orientation constraint of a frame attachment. */
  export interface IAttachmentError extends IAutoMovieConstraintError {
    /** The rule the attachment failed. */
    readonly cause: "parents" | "opposed";
  }

  /**
   * Holds a frame in parents whose weights change over time, each at a fixed
   * offset.
   *
   * Use it for a prop passed between hands, an object two people carry, or a
   * hand sliding on a rail. For one rigid parent use an `offset` target with
   * `prepareTransform`.
   *
   * Positions blend by weight, and rotations by the weighted mean quaternion.
   * Two active parents in a two-parent attachment use a closed form when
   * their mean is unique.
   * Where the weights sum to 0 the child's own frame holds. A weight that steps
   * makes the frame jump: ramp it.
   *
   * Skill and seed change nothing here.
   *
   * Follows MoveIt 2 5399d29, `moveit_core/robot_state/src/attached_body.cpp`,
   * BSD-3, for the fixed offset, and Markley 2007, "Averaging quaternions", for
   * the blend.
   *
   * @param attachment The child, the second and the parents.
   * @returns The attached frame or authored findings. Supply at least one
   *   parent and an explicit offset for parents half a turn apart at `time`.
   */
  export function attach(
    attachment: IAttachment,
  ): IAutoMovieResult<IAttached, IAttachmentError, null> {
    return frameAttach(attachment);
  }
}
