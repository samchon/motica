/**
 * The COCO-18 face keypoints' proportions, in eye spacings (the distance
 * between the eye joints), in the head frame `derivePoseCoco18Pose` builds:
 * `up` from the shoulders' midpoint to the head joint, `forward` the way the
 * face looks, perpendicular to `up`, and `side` toward the figure's left.
 *
 * Measured on MakeHuman's CC0 base mesh (makehuman a8bc2d54,
 * `makehuman/data/3dobjs/base.obj`, joint vertex groups from
 * `makehuman/data/rigs/default.mhskel`), in decimetres with +Y up, +Z forward
 * and +X left: eye joints `eye.L`/`eye.R` (±0.30775, 7.28415, 1.24535), so a
 * spacing of 0.6155; head joint `head` (0, 6.97495, 0.16075); upper-arm heads
 * `upperarm01.L`/`upperarm01.R` (±1.67713, 5.24580, 0.14605); the nose tip,
 * pronasale vertex 297, (0, 6.9090, 1.6807); the left ear, the centroid of
 * the 508 vertices `makehuman/data/targets/ears/l-ear-scale-incr.target`
 * moves, (0.71758, 7.12353, 0.54351). The head frame's `up` there leans
 * 0.49° forward of +Y, and each offset is projected onto that frame.
 */
export const POSE_COCO18_FACE = {
  /** Eye spacing over the head joint's distance from the shoulders' midpoint. */
  spacing: 0.35594,
  /** The eyes' midpoint from the head joint. */
  eyes: { up: 0.51732, forward: 1.75781 },
  /** The nose tip from the eyes' midpoint. */
  nose: { up: -0.60347, forward: 0.71247 },
  /** The left ear from the eyes' midpoint; the right ear mirrors `side`. */
  ear: { side: 1.16585, up: -0.27064, forward: -1.13802 },
} as const;
