import type {
  AutoMovieVector3Tuple,
  IAutoMovieConstructionPortLoop,
  IAutoMovieHumanConicLoft,
  IAutoMovieHumanF1,
  IAutoMovieLoftRelief,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { HUMAN_F1_BREAST_PROJECTION_MARGIN } from "../internal/chest/f1-breast-projection/HUMAN_F1_BREAST_PROJECTION_MARGIN";
import { humanF1BreastProjectionAttachment } from "../internal/chest/f1-breast-projection/humanF1BreastProjectionAttachment";
import { humanF1BreastProjectionPlace } from "../internal/chest/f1-breast-projection/humanF1BreastProjectionPlace";
import { humanF1BreastProjectionPrepare } from "../internal/chest/f1-breast-projection/humanF1BreastProjectionPrepare";
import { humanF1BreastProjectionReliefs } from "../internal/chest/f1-breast-projection/humanF1BreastProjectionReliefs";
import { humanF1BreastProjectionShift } from "../internal/chest/f1-breast-projection/humanF1BreastProjectionShift";
import type { IHumanBreastAttachmentParams } from "../internal/trunk-connections/breast-projection/IHumanBreastAttachmentParams";
import type { IHumanBreastProjectionParams } from "../internal/trunk-connections/breast-projection/IHumanBreastProjectionParams";
import { HUMAN_F1_BREAST_PROJECTION_PARAMS } from "./f1/HUMAN_F1_BREAST_PROJECTION_PARAMS";

/**
 * Bilateral breast projection scaling and mammary attachment load sharing,
 * delegating to the general parameterized builders with the F1 specimen preset
 * (`HUMAN_F1_BREAST_PROJECTION_PARAMS`) as the default argument.
 */
export namespace AutoMovieHumanF1BreastProjection {
  /**
   * How far outside the port loop the trunk's move fades, as a share of the
   * loop's own radius at each clock: 28 mm along the station on F1.
   */
  export const MARGIN: number = HUMAN_F1_BREAST_PROJECTION_MARGIN;

  /**
   * One side's unit field: the relief at `lambda - 1 = 1`, in the reference
   * frame, and the path station of the chest wall's foot.
   */
  export interface IPrepared {
    /** Breast path station of the chest wall's foot, mm from its first centre. */
    origin: number;
    /** Height over the foot of the loop's first column anchor, mm. */
    anchor: number;
    /** Bilateral trunk unit-change reliefs (+Z side and its median-plane mirror). */
    nets: IAutoMovieLoftRelief[];
  }

  /**
   * Read the chest wall's foot and the trunk's unit field once from the
   * original sources using injected parameters (defaulting to F1 preset).
   */
  export function prepare(
    original: IAutoMovieHumanF1.IAssembly,
    originals: ReadonlyMap<string, IAutoMovieViewPart>,
    params: Pick<
      IHumanBreastProjectionParams,
      "margin" | "netStationMm" | "netPhaseRad"
    > = HUMAN_F1_BREAST_PROJECTION_PARAMS,
  ): IPrepared {
    return humanF1BreastProjectionPrepare(original, originals, params);
  }

  /**
   * The trunk's reliefs at a person's projection scale ratio `lambda`.
   */
  export function reliefs(
    prepared: IPrepared,
    lambda: number,
    axis: AutoMovieVector3Tuple,
  ): IAutoMovieLoftRelief[] {
    return humanF1BreastProjectionReliefs(prepared, lambda, axis);
  }

  /**
   * Distribute measured chord changes across the two owners. If the source
   * refuses a chord, leave the wall in place and retain the geometry findings.
   */
  export function attachment(
    original: IAttachment,
    current: IAttachment,
    underbust: number,
    params: Pick<
      IHumanBreastProjectionParams,
      "margin" | "netStationMm" | "netPhaseRad" | "attachment"
    > = HUMAN_F1_BREAST_PROJECTION_PARAMS,
  ): ReturnType<typeof humanF1BreastProjectionAttachment> {
    return humanF1BreastProjectionAttachment(
      original,
      current,
      underbust,
      params,
    );
  }

  /** Carry the native mound, including its sampled and reflected sources. */
  export function place(
    family: IAutoMovieHumanConicLoft.IFamily,
    rail: number,
    advance: number,
    params: Pick<
      IHumanBreastAttachmentParams,
      "proximalTaperShare" | "proximalPitchMm"
    > = HUMAN_F1_BREAST_PROJECTION_PARAMS.attachment,
  ): IAutoMovieHumanConicLoft.IFamily {
    return humanF1BreastProjectionPlace(family, rail, advance, params);
  }

  /** The measured chest and mound sources at one mammary port. */
  export interface IAttachment {
    /** Actual conic source of the chest. */
    trunk: IAutoMovieViewPart;
    /** Actual conic source of the left mound. */
    breast: IAutoMovieViewPart;
    /** Host loop in the trunk's station and phase chart. */
    loop: IAutoMovieConstructionPortLoop;
    /** Distance from the breast's first station to its rail, millimetres. */
    rail: number;
  }

  /**
   * The world shift the breast's own scale takes, so the root law's move at its
   * anchor does not carry the trunk's relief a second time.
   */
  export function shift(
    prepared: IPrepared,
    lambda: number,
    axis: AutoMovieVector3Tuple,
  ): AutoMovieVector3Tuple {
    return humanF1BreastProjectionShift(prepared, lambda, axis);
  }
}
