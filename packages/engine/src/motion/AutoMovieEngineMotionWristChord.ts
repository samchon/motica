import type { IAutoMovieQuaternion } from "@automovie/interface";

/**
 * A squared angular lower bound on how far a wrist, clamped to its cardinal
 * flexion and deviation ranges, misses a requested local rotation.
 *
 * A distal twist solve reads it to skip a candidate whose bound already
 * exceeds the best miss, without projecting that candidate.
 *
 * @param rotation The requested bone-local rotation.
 * @returns The squared lower bound, radians squared.
 */
export type AutoMovieEngineMotionWristChord = (
  rotation: IAutoMovieQuaternion,
) => number;
