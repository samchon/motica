import type {
  AutoMovieHumanLimb,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanResolveHumanPosture,
  IAutoMoviePose,
  IAutoMovieResult,
} from "@automovie/interface";

import type { prepareApplyHumanLimbFit } from "../../limb-chain-placement/prepareApplyHumanLimbFit";
import type { IHumanPostureRoute } from "../IHumanPostureRoute";

/**
 * A body's posture refit and the individual fits it uses.
 */
export interface IHumanPostureRefit {
  (
    pose: IAutoMoviePose,
    limbs: IAutoMovieMotionHumanPosture["limbs"],
    near: IAutoMovieMotionHumanResolveHumanPosture.INear,
    live?: Pick<IHumanPostureRoute, "assess" | "incumbents">,
  ): IAutoMovieMotionHumanResolveHumanPosture.ISeeded;

  /** Fit authored goals and retain the limbs placed before a refusal. */
  result(
    pose: IAutoMoviePose,
    limbs: IAutoMovieMotionHumanPosture["limbs"],
    near: IAutoMovieMotionHumanResolveHumanPosture.INear,
    live?: Pick<IHumanPostureRoute, "assess" | "incumbents">,
  ): IAutoMovieResult<
    IAutoMovieMotionHumanResolveHumanPosture.ISeeded,
    IAutoMovieMotionError,
    IAutoMovieMotionHumanResolveHumanPosture.ISeeded | null
  >;

  /** The prepared fits of single limbs, by limb. */
  readonly single: Readonly<
    Record<AutoMovieHumanLimb, ReturnType<typeof prepareApplyHumanLimbFit>>
  >;
}
