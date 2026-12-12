import { prepareHumanHandFrameAt } from "../internal/hand-frame/prepareHumanHandFrameAt";
import { prepareHumanHandFrameOf } from "../internal/hand-frame/prepareHumanHandFrameOf";
import { prepareHumanHandFrameOfPose } from "../internal/hand-frame/prepareHumanHandFrameOfPose";

/**
 * Read a posed hand surface's point and directions in world space.
 *
 * Use the returned point and directions to place a prop or measure a contact
 * residual. For instance, stage a ball one radius beyond the palm along its
 * outward normal.
 *
 * As in Godot's `BoneAttachment3D`, the bone is bound once and the attachment
 * follows the current pose.
 *
 * @see https://github.com/godotengine/godot/blob/7c97c297793ce4711679491d34693a5719a79ebe/scene/3d/bone_attachment_3d.cpp#L131
 * @see https://github.com/godotengine/godot/blob/7c97c297793ce4711679491d34693a5719a79ebe/scene/3d/bone_attachment_3d.cpp#L315
 */
export namespace AutoMovieMotionHumanHandFrame {
  /**
   * Bind a hand surface to a performer's displayed bones.
   *
   * Preparation requests only the bones needed to project the surface.
   * The reader includes displayed layers and baked simulation windows. Pass
   * `t` in seconds from the start of the performance.
   *
   * @param performance The view binding a performer to their displayed bones.
   * @param subject The performer's subject id.
   * @param side The hand.
   * @param surface The body site to project.
   * @param shape Optional shape label. Digit articulation comes from the displayed bones.
   * @returns A film-second reader of the point in world metres and both world unit directions.
   * @throws {Error} During preparation for an unknown subject.
   * @throws {Error} During preparation for missing required geometry. During
   *   a read if its required bone slots are absent.
   */
  export const prepareAt: typeof prepareHumanHandFrameAt = prepareHumanHandFrameAt;

  /**
   * Bind a hand surface to poses on the body's canonical rig.
   *
   * The reader composes the hand bone, the digit region's bone for a tip or
   * pad, and their ancestors. For a performance second, use `prepareAt`.
   *
   * @param body The body that owns the poses and surface geometry.
   * @param side The hand.
   * @param surface The body site to project.
   * @param shape Optional shape label. Digit articulation comes from the supplied pose.
   * @returns A pose reader of the point in world metres and both world unit directions.
   * @throws {Error} During preparation for missing required geometry. During
   *   a read if the pose cannot resolve the required bone slots.
   */
  export const prepareOfPose: typeof prepareHumanHandFrameOfPose = prepareHumanHandFrameOfPose;

  /**
   * Bind a hand surface to resolved world bones.
   *
   * Supply bones from the body's canonical rig at their
   * `AutoMovieEngineBoneIndex` slots. Every read needs the hand slot. A digit
   * tip or pad also needs the slot of the bone declared by its region.
   *
   * @param body The body that owns the bones and surface geometry.
   * @param side The hand.
   * @param surface The body site to project.
   * @param shape Optional shape label. Digit articulation comes from the supplied bones.
   * @returns A reader of the surface point in world metres and both world unit directions.
   * @throws {Error} During preparation for missing required geometry. During
   *   a read if the supplied bones omit a required slot.
   */
  export const prepareOf: typeof prepareHumanHandFrameOf = prepareHumanHandFrameOf;
}
