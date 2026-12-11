import {
  AutoMovieEngineCurveMath64,
  AutoMovieEngineSolidVector,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieLoftChain,
} from "@automovie/interface";

import { HUMAN_SKELETON_CHAIN_PHASES } from "../internal/kinematics/skeleton-chain/HUMAN_SKELETON_CHAIN_PHASES";
import { HUMAN_SKELETON_CHAIN_RING } from "../internal/kinematics/skeleton-chain/HUMAN_SKELETON_CHAIN_RING";
import { humanSkeletonChainAxis } from "../internal/kinematics/skeleton-chain/humanSkeletonChainAxis";
import { humanSkeletonChainEnd } from "../internal/kinematics/skeleton-chain/humanSkeletonChainEnd";
import { humanSkeletonChainGirth } from "../internal/kinematics/skeleton-chain/humanSkeletonChainGirth";
import { humanSkeletonChainLevel } from "../internal/kinematics/skeleton-chain/humanSkeletonChainLevel";
import { humanSkeletonChainMean } from "../internal/kinematics/skeleton-chain/humanSkeletonChainMean";
import { humanSkeletonChainStart } from "../internal/kinematics/skeleton-chain/humanSkeletonChainStart";
import { humanSkeletonChainStop } from "../internal/kinematics/skeleton-chain/humanSkeletonChainStop";

/**
 * How the skeleton reads the chains it stands in: a chain's first and last
 * stations, its axis point clamped into it, its girth radius at a station,
 * the mean height of a ring, and the point arithmetic these use, in
 * calibration millimetres.
 */
export namespace AutoMovieHumanSkeletonChain {
  /** Phases sampling a section for perimeters and extremities. */
  export const PHASES = HUMAN_SKELETON_CHAIN_PHASES;

  /** Samples of a ring's arc. */
  export const RING = HUMAN_SKELETON_CHAIN_RING;

  /** First station of a chain. */
  export function start(chain: IAutoMovieLoftChain): number {
    return humanSkeletonChainStart(chain);
  }

  /** Last station of a chain. */
  export function stop(chain: IAutoMovieLoftChain): number {
    return humanSkeletonChainStop(chain);
  }

  /** Axis point at a station, clamped into the chain. */
  export function axis(
    chain: IAutoMovieLoftChain,
    s: number,
  ): AutoMovieVector3Tuple {
    return humanSkeletonChainAxis(chain, s);
  }

  /** Axis point at a chain end. */
  export function end(
    chain: IAutoMovieLoftChain,
    which: "top" | "bottom",
  ): AutoMovieVector3Tuple {
    return humanSkeletonChainEnd(chain, which);
  }

  /** Girth radius, perimeter / 2pi, of the section at a station clamped into the chain. */
  export function girth(chain: IAutoMovieLoftChain, s: number): ReturnType<typeof humanSkeletonChainGirth> {
    return humanSkeletonChainGirth(chain, s);
  }

  /** Mean height of a ring. */
  export function level(ring: AutoMovieVector3Tuple[]): number {
    return humanSkeletonChainLevel(ring);
  }

  /** Mean of one coordinate of points. */
  export function mean(points: AutoMovieVector3Tuple[], c: number): number {
    return humanSkeletonChainMean(points, c);
  }

  /** Euclidean distance. */
  export function distance(
    a: AutoMovieVector3Tuple,
    b: AutoMovieVector3Tuple,
  ): number {
    return AutoMovieEngineSolidVector.distance(a, b);
  }

  /** Linear interpolation a + (b - a) t. */
  export function lerp(
    a: AutoMovieVector3Tuple,
    b: AutoMovieVector3Tuple,
    t: number,
  ): AutoMovieVector3Tuple {
    return AutoMovieEngineCurveMath64.mix(a, b, t);
  }
}
