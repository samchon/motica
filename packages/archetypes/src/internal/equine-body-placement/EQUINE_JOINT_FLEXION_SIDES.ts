import type { AutoMovieArchetypeEquineJointLimits } from "../../animals/AutoMovieArchetypeEquineJointLimits";

/**
 * The side of the limb each measured joint's flexion closes, where every
 * retained study reads its included angle (`EQUINE_JOINT_LIMIT_OBSERVATIONS`):
 * the elbow's dorsal angle and the tarsus's dorsal or cranial angle on the
 * front, the carpus's and the fetlocks' palmar or plantar angles and the
 * stifle's caudal angle on the back.
 */
export const EQUINE_JOINT_FLEXION_SIDES: Readonly<
  Record<
    AutoMovieArchetypeEquineJointLimits.Joint,
    AutoMovieArchetypeEquineJointLimits.ILimits["side"]
  >
> = {
  foreElbow: "cranial",
  foreCarpus: "caudal",
  foreFetlock: "caudal",
  hindStifle: "caudal",
  hindTarsus: "cranial",
  hindFetlock: "caudal",
};
