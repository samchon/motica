import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCrossingVault,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";

import { checkHumanCrossing } from "../internal/terrain/checkHumanCrossing";
import { prepareCrossingVault } from "../internal/terrain/prepareCrossingVault";

/** Prepare body motion across a named fixture. */
export namespace AutoMovieMotionHumanCrossing {
  /** The grounded step vault or its admitted support prefix, ready to place. */
  export interface IPreparedVault {
    /** The crossing's length in action seconds. */
    end: number;

    /** The posture, plants and crossing cues over that interval. */
    base: IAutoMovieMotionHumanPreparedPart;
  }

  /**
   * Fit the grounded step vault over a fixed, level top.
   *
   * The selected palm plants before the opposite foot bears on the top. The
   * free foot passes between the supports, then both feet plant beyond the
   * fixture. The standing exit leaves only the feet planted. The existing
   * planner checks the displayed body against the fixture's stationary shapes.
   * This is the supported step vault taught in London Parkour's Step Vault 02.
   *
   * @param context The planted entry, raised top and optional bearing hand.
   * @returns The fitted base and its duration, or findings with any admitted support prefix.
   */
  export function prepareVault(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCrossingVault>,
  ): ReturnType<typeof prepareCrossingVault> {
    return prepareCrossingVault(context);
  }

  /**
   * Admit the body already prepared beneath this command against fixed solids.
   * The motion's displayed colliders must clear each named fixture over the
   * supplied action seconds. This form names uncontacted obstacles such as a
   * high-jump bar, with empty fixture contact windows.
   *
   * @param context The prepared body parts and stationary props.
   * @param props The obstacles and the number of action seconds to check.
   * @returns Admission or findings for unavailable stationary shapes or
   *   displayed body colliders that enter them beyond crossing tolerance.
   */
  export function clear(
    context: IAutoMovieMotionHumanActionContext,
    props: ICrossingAdmission,
  ): ReturnType<typeof checkHumanCrossing> {
    return checkHumanCrossing(context, props);
  }

  /** An obstacle reservation within the crossing's local clock. */
  export interface ICrossingAdmission {
    /** Fixed fixture subjects whose shapes the performer must clear. */
    obstacles: readonly string[];
    /** Last action second to check, inclusive. */
    end: number;
  }
}
