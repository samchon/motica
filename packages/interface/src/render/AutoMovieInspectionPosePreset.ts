/**
 * What the `pose` shade draws of a rig.
 *
 * `coco18` draws the OpenPose COCO-18 keypoints derived from the rig's joints,
 * with the 21-point hands, coloured as the DWPose annotators draw them.
 * `bone-segments` draws every bone-to-child segment of the scene's skeletons
 * as a white line.
 */
export type AutoMovieInspectionPosePreset =
  /** OpenPose COCO-18 joints with hands, DWPose colours. */
  | "coco18"

  /** Bone-to-child segments. */
  | "bone-segments";
