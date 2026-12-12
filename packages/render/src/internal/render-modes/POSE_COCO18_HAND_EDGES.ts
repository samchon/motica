/**
 * The hand skeleton edges DWPose draws: wrist (0) into each finger's base,
 * then along thumb (1-4), index (5-8), middle (9-12), ring (13-16) and little
 * (17-20). Edge `i` is stroked in the hue `i / 20`, two pixels wide.
 */
export const POSE_COCO18_HAND_EDGES: readonly (readonly [number, number])[] = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [0, 5],
  [5, 6],
  [6, 7],
  [7, 8],
  [0, 9],
  [9, 10],
  [10, 11],
  [11, 12],
  [0, 13],
  [13, 14],
  [14, 15],
  [15, 16],
  [0, 17],
  [17, 18],
  [18, 19],
  [19, 20],
];
