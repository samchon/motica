import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieConstraintError } from "../errors/IAutoMovieConstraintError";
import type { IAutoMovieHumanoidRetargetCharacterization } from "./IAutoMovieHumanoidRetargetCharacterization";
import type { IAutoMovieMotion } from "./IAutoMovieMotion";

/**
 * Result of retargeting. The clip and its characterization are available
 * after structural, scale, and target-ROM admission. Contact residual warnings
 * retain the admitted clip. If pinning makes that clip invalid, its diagnostics
 * accompany the target-valid clip with the authored joint angles. The output
 * borrows unchanged pose and expression data from the source.
 */
export type IAutoMovieHumanoidRetargetResult = IAutoMovieResult<
  IAutoMovieHumanoidRetargetResult.IValue,
  IAutoMovieConstraintError,
  IAutoMovieHumanoidRetargetResult.IValue | null
>;

export namespace IAutoMovieHumanoidRetargetResult {
  /** An admitted clip and the binding needed to play it. */
  export interface IValue {
    /** Retargeted clip. */
    motion: IAutoMovieMotion;

    /** The rig characterization required to play the clip on the target. */
    characterization: IAutoMovieHumanoidRetargetCharacterization;
  }
}
