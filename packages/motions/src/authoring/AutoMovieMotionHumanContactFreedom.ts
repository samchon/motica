import type {
  IAutoMovieMotionContactFreedom,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanContactFreedom } from "../internal/contact-freedom/prepareHumanContactFreedom";
import { prepareResolvedContactFreedomMirror } from "../internal/contact-freedom/prepareResolvedContactFreedomMirror";
import { prepareResolvedContactFreedomPoint } from "../internal/contact-freedom/prepareResolvedContactFreedomPoint";
import { prepareResolvedContactFreedomRotation } from "../internal/contact-freedom/prepareResolvedContactFreedomRotation";
import { readResolvedContactFreedomResidualAxes } from "../internal/contact-freedom/readResolvedContactFreedomResidualAxes";
import { readResolvedContactFreedomTurnAxis } from "../internal/contact-freedom/readResolvedContactFreedomTurnAxis";

/** Resolve and project the turns and slides of a limb's held contact. */
export namespace AutoMovieMotionHumanContactFreedom {
  /** The turn available to a limb fit, in the limb's rest frame. */
  export interface ITurnAxis extends IAutoMovieMotionContactFreedom.ITurn {
    /** The unit axis the fit turns about. */
    axis: IAutoMovieVector3;

    /** The preferred starting turn, degrees. Zero when absent. */
    start?: number;
  }

  /** One contact freedom in the limb's rest frame, at action-local seconds. */
  export type Read = (
    t: number,
    contact: IAutoMovieVector3,
    hand: IAutoMovieQuaternion,
  ) => IAutoMovieResult<IAutoMovieMotionContactFreedom | undefined, IAutoMovieMotionError, null>;

  /**
   * Resolve a named slab normal or sliding run into the limb's rest frame.
   *
   * A path becomes a cylinder. Its slide reaches both ends from the nearest
   * point on the run to the contact. A named slab keeps its spin range and
   * preference. Other freedoms pass through.
   *
   * The reader takes the action second, the world contact point in metres,
   * and the world rotation of the limb. The frame follows
   * `AutoMovieMotionHumanFrame.prepareAt` binding and refusal semantics.
   * A literal world frame fixes its world direction in preparation. A moving
   * frame supplies its direction once per read before conversion to the limb.
   */
  export function prepareAt(
    context: IAutoMovieMotionHumanActionContext,
    freedom?: IAutoMovieMotionContactFreedom,
  ): Read {
    return prepareHumanContactFreedom(context, freedom);
  }

  /**
   * Prepare the rotation that results from the limb taking its free turns.
   *
   * Read with the site's and the limb's world rotations. Freedom axes and
   * bounds prepare once. A sample evaluates only the variant's free turns.
   * The solver uses swing–twist decomposition (Dobrowolski 2015, arXiv:1506.05481).
   * The projection API follows OMPL `Constraint::project` (`8aac764`,
   * `src/ompl/base/Constraint.h`).
   *
   * @returns The requested geometry or a finding for an unresolved slab or path.
   */
  export function prepareRotation(
    freedom?: IAutoMovieMotionContactFreedom,
  ): ReturnType<typeof prepareResolvedContactFreedomRotation> {
    return prepareResolvedContactFreedomRotation(freedom);
  }

  /**
   * Prepare the held point after the limb takes its slide or roll.
   *
   * The site and read contact are in world metres. Read with the limb's
   * world contact and rotation. The site's geometry prepares once. With
   * no site rotation or no translation freedom, each read returns the site.
   *
   * @returns The requested geometry or a finding for an unresolved slab or path.
   */
  export function preparePoint(
    site: IAutoMovieVector3,
    asked: IAutoMovieQuaternion | undefined,
    freedom?: IAutoMovieMotionContactFreedom,
  ): ReturnType<typeof prepareResolvedContactFreedomPoint> {
    return prepareResolvedContactFreedomPoint(site, asked, freedom);
  }

  /**
   * Read a limb fit's free turn axis and bounds in degrees.
   *
   * Returns undefined for a fixed or absent freedom. A slab's bias is the
   * initial turn. Compare Jolt `SwingTwistConstraint`'s constraint frame and
   * twist limit getters (`7f019b7`, `Jolt/Physics/Constraints/SwingTwistConstraint.h`).
   *
   * @returns The requested geometry or a finding for an unresolved slab or path.
   */
  export function turnAxis(
    freedom?: IAutoMovieMotionContactFreedom,
  ): ReturnType<typeof readResolvedContactFreedomTurnAxis> {
    return readResolvedContactFreedomTurnAxis(freedom);
  }

  /**
   * Read the limb-frame unit axes along which the fit linearizes rotation error.
   *
   * Undefined means every axis for a fixed or absent freedom. An empty list
   * means no fixed residual axis, as for a cone with bounded swing.
   *
   * @returns The requested geometry or a finding for an unresolved slab or path.
   */
  export function residualAxes(
    freedom?: IAutoMovieMotionContactFreedom,
  ): ReturnType<typeof readResolvedContactFreedomResidualAxes> {
    return readResolvedContactFreedomResidualAxes(freedom);
  }

  /**
   * Prepare reflection by the direction transform of the mirrored limb.
   *
   * A read reflects the freedom's limb-frame directions, reverses signed
   * turn bounds and negates the slab bias. Cone inclinations keep their bounds.
   *
   * @returns A reader that reports unresolved slabs and paths.
   */
  export function prepareMirror(
    flip: (direction: IAutoMovieVector3) => IAutoMovieVector3,
  ): ReturnType<typeof prepareResolvedContactFreedomMirror> {
    return prepareResolvedContactFreedomMirror(flip);
  }
}
