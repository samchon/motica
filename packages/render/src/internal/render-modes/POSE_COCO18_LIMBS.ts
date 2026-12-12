/**
 * The BODY_18 limb sequence DWPose iterates (`for i in range(17)` over
 * `limbSeq`), as zero-indexed joint pairs parallel to `POSE_COCO18_COLORS`:
 * neck→shoulders, shoulder→elbow→wrist chains, neck→hip→knee→ankle chains,
 * then neck→nose→eye→ear. Joints: 0 nose, 1 neck, 2/5 right/left shoulder,
 * 3/6 elbow, 4/7 wrist, 8/11 hip, 9/12 knee, 10/13 ankle, 14/15 right/left
 * eye, 16/17 ear.
 */
export const POSE_COCO18_LIMBS: readonly (readonly [number, number])[] = [
  [1, 2],
  [1, 5],
  [2, 3],
  [3, 4],
  [5, 6],
  [6, 7],
  [1, 8],
  [8, 9],
  [9, 10],
  [1, 11],
  [11, 12],
  [12, 13],
  [1, 0],
  [0, 14],
  [14, 16],
  [0, 15],
  [15, 17],
];
