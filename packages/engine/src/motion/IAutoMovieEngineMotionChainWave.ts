import type {
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IAutoMovieEngineMotionChainWavePeristaltic } from "./IAutoMovieEngineMotionChainWavePeristaltic";
import type { IAutoMovieEngineMotionChainWaveSerpenoid } from "./IAutoMovieEngineMotionChainWaveSerpenoid";
import type { IAutoMovieEngineMotionChainWaveTransverse } from "./IAutoMovieEngineMotionChainWaveTransverse";

/** A wave travelling along a chain of links. */
export type IAutoMovieEngineMotionChainWave =
  | IAutoMovieEngineMotionChainWaveTransverse
  | IAutoMovieEngineMotionChainWaveSerpenoid
  | IAutoMovieEngineMotionChainWavePeristaltic;

/** Companion types of {@link IAutoMovieEngineMotionChainWave}. */
export namespace IAutoMovieEngineMotionChainWave {
  /** What every wave states. */
  export interface IBase {
    /** The links' lengths, head to tail, metres, positive. */
    links: readonly number[];

    /**
     * The wave's length along the chain, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    wavelength: number;

    /** Waves a second, hertz; negative travels toward the head. */
    frequency: number;

    /** The head's phase at second 0, turns; 0 when absent. */
    phase?: number;
  }

  /** A wave in the initial chain frame: +Z ahead, head at origin at second 0. */
  export interface IPrepared {
    /** The wave's speed along the chain, metres per second. */
    speed: number;

    /** The chain's advance included in `at`, metres per period, ahead positive. */
    advance: number;

    /** Each link's frame at a film second, its leading point and +Z ahead. */
    at: (t: number) => IAutoMovieRigidTransform[];

    /** Each link's length at a film second over its rest length. */
    stretch: (t: number) => number[];

    /** Each link's leading point's velocity, metres per second. */
    rate: (t: number) => IAutoMovieVector3[];

    /**
     * Each joint's turn over the whole wave, head to tail: the link behind the
     * joint against the one ahead, about the frames' shared normal `+Z × side`,
     * so a positive turn turns the link behind's `+Z` toward the side. A wave
     * that bends nothing turns every joint by zero. Solved when called, so read
     * it once.
     *
     * @returns One turn range per joint, one fewer than the links.
     */
    turns: () => IAutoMovieEngineMotionChainWave.ITurn[];
  }

  /** The least and greatest turn of one joint over a wave. */
  export interface ITurn {
    /** The least turn, degrees. */
    minimum: number;

    /** The greatest turn, degrees. */
    maximum: number;
  }

  /** Why a wave is refused. */
  export type RefusalKind = "links" | "wavelength" | "amplitude" | "plane";
}
