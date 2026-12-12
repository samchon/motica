import { AutoMovieEngineMotionJointProjection } from "../../motion/AutoMovieEngineMotionJointProjection";
import type { AutoMovieEngineMotionJointProjectionPairReader } from "../../motion/AutoMovieEngineMotionJointProjectionPairReader";

/**
 * A paired effector projection, which may carry its wrist chord bound.
 */
export type PairReader = AutoMovieEngineMotionJointProjectionPairReader &
  AutoMovieEngineMotionJointProjection.IChorded;
