import type {
  IAutoMovieArticulatedRig,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { IPrepareQuadrupedPosePosition } from "./IPrepareQuadrupedPosePosition";
import type { IQuadrupedPosePlanPrepared } from "./IQuadrupedPosePlanPrepared";
import type { QuadrupedPosePlanGoals } from "./QuadrupedPosePlanGoals";

/**
 * The internal ride reader adds achieved geometry to ordinary public
 * preparation.
 */
export interface IPrepareQuadrupedPosePrepared<
  Id extends string,
  Dimension extends string,
> extends IQuadrupedPosePlanPrepared<Id, Dimension> {
  /**
   * Admit exact achieved geometry for independent emission by its owning
   * operation.
   */
  position(
    limbs: Readonly<
      Record<
        AutoMovieArchetypeQuadrupedBody.Limb,
        readonly IAutoMovieVector3[]
      >
    >,
    root?: IAutoMovieTransform,
    axial?: QuadrupedPosePlanGoals,
  ): IPrepareQuadrupedPosePosition<Id, Dimension>;

  /**
   * The skeleton this preparation poses, whose joint ranges every position
   * must hold (`AutoMovieArchetypeQuadrupedSkeleton.prepareOf`).
   */
  readonly rig: IAutoMovieArticulatedRig<AutoMovieArchetypeQuadrupedBody.Bone>;
}
