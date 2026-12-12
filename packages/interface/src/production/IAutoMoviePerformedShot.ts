import type { IAutoMovieShot } from "../cinematics/IAutoMovieShot";
import type { IAutoMovieBeatEndFootPlant } from "../harness/IAutoMovieBeatEndFootPlant";
import type { IAutoMovieMotion } from "../motion/IAutoMovieMotion";
import type { IAutoMovieConstraintError } from "../errors/IAutoMovieConstraintError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";

/** A performed shot or findings from the first gate that stopped it. */
export type IAutoMoviePerformedShot = IAutoMovieResult<IAutoMoviePerformedShot.IData, IAutoMovieConstraintError, null>;

export namespace IAutoMoviePerformedShot {
  /** Artifacts from the authored performance. */
  export interface IData {
    /** Assembled shot ready for the edit. */
    shot: IAutoMovieShot;

    /** Synthesized clips keyed by performing scene node. */
    motions: Record<string, IAutoMovieMotion>;

    /** World-space stance runs ordered by node, for actors with recognized feet. */
    plants: IPlant[];
  }

  /** Stance runs retained for an actor. */
  export interface IPlant {
    /** Owning scene node. */
    node: string;

    /** Runs available to the next beat's opening. */
    plants: IAutoMovieBeatEndFootPlant[];
  }
}
