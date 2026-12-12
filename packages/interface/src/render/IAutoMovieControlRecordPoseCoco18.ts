/**
 * The OpenPose COCO-18 keypoints of the scene's humanoid rigs drawn as the
 * DWPose annotators draw them: limbs as filled ellipse sticks 4 px wide in
 * the BODY_18 palette, keypoints as filled circles of radius 4 px, hands
 * stroked 2 px wide in the edge-index hue wheel, over black, meshes hidden.
 */
export interface IAutoMovieControlRecordPoseCoco18 {
  /** The pass. */
  pass: "pose";

  /** COCO-18 joints rather than bone segments. */
  kind: "coco18";

  /**
   * Whether the face joints are drawn: nose, eyes and ears, derived from the
   * head frame. A rig has no facial landmarks, so the 68-point face mesh a
   * whole-body detector draws is never drawn.
   */
  face: boolean;

  /** Whether the 21-point hands are drawn. */
  hands: boolean;
}
