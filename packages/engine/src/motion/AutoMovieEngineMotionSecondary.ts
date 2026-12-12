import type {
  IAutoMovieConstraintError,
  IAutoMovieError,
  IAutoMovieResult,
  IAutoMovieSecondaryChain,
  IAutoMovieTransform,
} from "@automovie/interface";

import { secondaryPrepare } from "../internal/motion-secondary/secondaryPrepare";
import { SECONDARY_STEP } from "../internal/secondary-motion/SECONDARY_STEP";
import { prepareSecondaryChain } from "../internal/secondary-motion/prepareSecondaryChain";

/** Passive chains that follow a moving anchor. */
export namespace AutoMovieEngineMotionSecondary {
  /** The longest default knot spacing, in seconds. */
  export const STEP: number = SECONDARY_STEP;

  /**
   * Prepare a dangling chain to lag and settle behind its anchor.
   *
   * Preparation estimates anchor acceleration at knots at most `step` seconds
   * apart. Each segment responds to the interpolated acceleration and extra
   * gravity in its centre space. Use a smaller step for a drive that varies
   * appreciably between knots. The displacement starts at its gravity-only
   * equilibrium and returns to it after `end` when damping is positive.
   *
   * Each sample uses the anchor, centre and colliders at that time. Supply pure
   * callbacks for repeatable reads. A later collider can push a tip back into
   * an earlier one. Leave enough clearance on each segment's length sphere
   * for the tip to escape.
   *
   * @param props The chain, its anchor, centre space, colliders and interval.
   * @returns The prepared chain, or a refusal when the interval is empty, the
   *   knot step is not positive, or a joint has a nonpositive frequency, a
   *   negative damping ratio or zero length.
   */
  export function prepare(
    props: IAutoMovieSecondaryChain.IProps,
  ): IAutoMovieSecondaryChain.IResult {
    return secondaryPrepare(props);
  }

  /** Prepare through the last admitted anchor knot. */
  export function prepareObserved<Finding extends IAutoMovieError>(
    props: IObservedProps<Finding>,
  ): IObservedResult<Finding> {
    return prepareSecondaryChain(props, props.step ?? SECONDARY_STEP);
  }

  /** A secondary chain whose anchor can be unavailable at a computed time. */
  export interface IObservedProps<Finding extends IAutoMovieError>
    extends Omit<IAutoMovieSecondaryChain.IProps, "anchor"> {
    observeAnchor: (t: number) => IAutoMovieResult<IAutoMovieTransform, Finding, null>;
  }

  /** A chain whose current anchor is supplied by the caller when sampled. */
  export interface IObservedPrepared {
    /** The last sampled anchor knot, in seconds. */
    end: number;
    sample: (t: number, anchor: IAutoMovieTransform) => IAutoMovieSecondaryChain.IPose;
  }

  /** The chain's actual solved prefix, with the original findings if it stopped. */
  export type IObservedResult<Finding extends IAutoMovieError> = IAutoMovieResult<
    IObservedPrepared,
    IAutoMovieConstraintError | Finding,
    IObservedPrepared | null
  >;
}
