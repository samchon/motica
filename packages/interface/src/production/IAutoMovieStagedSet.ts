import type { IAutoMovieStageSupportWindow } from "../authoring/IAutoMovieStageSupportWindow";
import type { IAutoMovieMountBinding } from "../harness/IAutoMovieMountBinding";
import type { IAutoMovieScene } from "../scene/IAutoMovieScene";
import type { IAutoMovieConstraintError } from "../errors/IAutoMovieConstraintError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";

/**
 * A set composed by `stageScene`, including its persistent mount couplings.
 *
 * Mounts stay beside the scene rather than inside it because a scene node is a
 * flat world placement: a mounted rider's per-frame world transform comes from
 * the parent's posed skeleton, which the scene graph does not have.
 * `performShot` bakes each mount into the rider's follow clip through
 * `compileAttach`, so the rider rides every beat without re-issuing `attachTo`
 * and the host only plays the clip.
 */
export interface IAutoMovieStagedSet {
  /** Rest placements, cameras, lights and environment ready for a shot. */
  scene: IAutoMovieScene;

  /** One admitted coupling per mounted rider, in actor order. */
  mounts: IAutoMovieStagedSet.IMount[];

  /** Actor-owned ground windows admitted against the scene space. */
  supports?: readonly IAutoMovieStagedSet.ISupport[];
}

/** Data and callback contracts shared by the StagedSet operations. */
export namespace IAutoMovieStagedSet {
  /** A staged set or the findings that prevent it from being composed. */
  export type IResult = IAutoMovieResult<IAutoMovieStagedSet, IAutoMovieConstraintError, null>;

  /**
   * One rider-to-parent-bone coupling. `performShot` bakes it into the rider's
   * per-frame follow clip; the host plays that clip and never resolves the
   * coupling itself. An explicit `attachTo` for the same rider in a beat
   * overrides the mount for that beat.
   */
  export interface IMount {
    /** The mounted rider's scene node id. */
    node: string;

    /** The coupling it rides, the staging input's own `attach` record. */
    binding: IAutoMovieMountBinding;
  }

  /** An actor's staged support windows. */
  export interface ISupport {
    /** Staged actor id. */
    node: string;

    /** Windows on this shot's local clock, in authored order. */
    windows: readonly IAutoMovieStageSupportWindow[];
  }
}
