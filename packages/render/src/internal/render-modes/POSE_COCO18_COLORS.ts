/**
 * The OpenPose BODY_18 limb/keypoint palette DWPose draws with, verbatim from
 * `annotator/dwpose/util.py`, as RGB triplets in 0-1: limb `i` is filled with
 * `colors[i]`, and keypoint `j`'s circle with `colors[j]`.
 */
export const POSE_COCO18_COLORS: readonly (readonly [number, number, number])[] =
  [
    [1, 0, 0],
    [1, 85 / 255, 0],
    [1, 170 / 255, 0],
    [1, 1, 0],
    [170 / 255, 1, 0],
    [85 / 255, 1, 0],
    [0, 1, 0],
    [0, 1, 85 / 255],
    [0, 1, 170 / 255],
    [0, 1, 1],
    [0, 170 / 255, 1],
    [0, 85 / 255, 1],
    [0, 0, 1],
    [85 / 255, 0, 1],
    [170 / 255, 0, 1],
    [1, 0, 1],
    [1, 0, 170 / 255],
    [1, 0, 85 / 255],
  ];
