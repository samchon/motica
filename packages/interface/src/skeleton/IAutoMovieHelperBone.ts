import type { IAutoMovieTransform } from "../geometry/IAutoMovieTransform";
import type { AutoMovieSkinHelperBone } from "./AutoMovieSkinHelperBone";
import type { AutoMovieSkinJoint } from "./AutoMovieSkinJoint";
import type { IAutoMovieHelperClosure } from "./IAutoMovieHelperClosure";
import type { IAutoMovieHelperFollow } from "./IAutoMovieHelperFollow";
import type { IAutoMovieHelperSlide } from "./IAutoMovieHelperSlide";
import type { IAutoMovieHelperTwistSwing } from "./IAutoMovieHelperTwistSwing";
import type { IAutoMovieJointAxes } from "./IAutoMovieJointAxes";
import type { IAutoMovieJointConstraint } from "./IAutoMovieJointConstraint";

/**
 * A joint a pose moves beyond the humanoid bones, such as a tongue segment or
 * an eyelid, as the MetaHuman face rig moves them with joints of their own.
 *
 * The helper rides `parent` at `rest`. Its pose in `IAutoMoviePose.helpers`
 * turns it about `axes` by clinical angles, composed after `rest.rotation` as
 * a humanoid bone's articulation is, and slides its origin by a translation in
 * the parent's frame, as a RigLogic joint both turns and slides.
 * `IAutoMovieModel.expressionJoints` add to that pose, `follow` adds a
 * share of a humanoid bone's angles where the pose is placed, and the
 * skeleton's `drivers` add their interpolated articulations. Each angle is
 * clamped to `constraint` and each slide axis to `slide`, then a `closure`
 * stops two helpers where their margins meet. A helper with
 * `twistSwing` turns by its shares of a bone's twist and swing instead.
 *
 * Reference: Epic Games, MetaHuman DNA Calibration (8297ff1),
 * `data/dna_files/Ada.dna`, the `FACIAL_C_Tongue*` and `FACIAL_*_Eyelid*A`
 * joints.
 */
export interface IAutoMovieHelperBone {
  /**
   * Helper identifier, unique among the skeleton's helpers and the roll
   * helpers of its skins.
   */
  bone: AutoMovieSkinHelperBone;

  /**
   * The humanoid bone or helper this helper rides. A parent helper precedes
   * its children in `IAutoMovieSkeleton.helpers`.
   */
  parent: AutoMovieSkinJoint;

  /**
   * Rest local transform relative to `parent`, metres. Rest scale is ignored,
   * as it is for a humanoid bone.
   */
  rest: IAutoMovieTransform;

  /**
   * Range of each clinical axis in degrees. A `null` axis holds the helper at
   * zero on that axis.
   */
  constraint: Pick<IAutoMovieJointConstraint, "flexion" | "abduction" | "twist">;

  /**
   * Range of the slide on each axis of the parent's frame. Omitted or `null`,
   * the helper does not slide.
   */
  slide?: IAutoMovieHelperSlide | null;

  /**
   * The local axes the helper's flexion, abduction and twist turn about, in its
   * rest frame. Omitted, the default basis: flexion about X, abduction about Z
   * and twist about Y.
   */
  axes?: IAutoMovieJointAxes;

  /**
   * The share of a humanoid bone's angles this helper adds to its own, as an
   * eyelid follows its eye. Omitted or `null`, it follows nothing.
   */
  follow?: IAutoMovieHelperFollow | null;

  /**
   * The shares of a humanoid bone's twist and swing that turn this helper,
   * replacing its clinical angles; its slide and scale still apply. Omitted
   * or `null`, none.
   */
  twistSwing?: IAutoMovieHelperTwistSwing | null;

  /**
   * Where this helper meets the helper closing a fissure with it, as the
   * upper lid meets the lower lid. Applied after the clamp to `constraint`.
   * Omitted or `null`, nothing stops it short of its range.
   */
  closure?: IAutoMovieHelperClosure | null;
}
