import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanExerciseKey,
} from "@automovie/interface";

import { ledgeClimbUp } from "../internal/ledge/ledgeClimbUp";
import { ledgeDropDown } from "../internal/ledge/ledgeDropDown";
import { ledgeHang } from "../internal/ledge/ledgeHang";
import { ledgeMantle } from "../internal/ledge/ledgeMantle";
import { ledgeShimmy } from "../internal/ledge/ledgeShimmy";
import { AutoMovieMotionHumanLadderTreeClimb } from "./AutoMovieMotionHumanLadderTreeClimb";

/** Action templates for a grippable ledge with reachable footholds on top. */
export namespace AutoMovieMotionHumanLedge {
  /** A pair of material frames, one for each side of the performer. */
  export interface ITargets {
    /** The left hand or foot's contact frame. */
    left: IAutoMovieMotionFrameTarget;

    /** The right hand or foot's contact frame. */
    right: IAutoMovieMotionFrameTarget;
  }

  /** A hold entered with both hands already on the ledge. */
  export interface IHang {
    /** Grip frames at the rim, with +Y out of the contact surface. */
    grips: ITargets;

    /**
     * Positive hold duration in seconds.
     * @exclusiveMinimum 0
     */
    hold: number;
  }

  /** One two-hand transfer along the same ledge. */
  export interface IShimmy {
    /** Grip frames already held on entry. */
    grips: ITargets;

    /** The next two grip frames along the ledge. */
    next: ITargets;

    /** The hand that moves first. */
    lead: AutoMovieHumanSide;

    /**
     * Positive seconds on both grips before the first release.
     * @exclusiveMinimum 0
     */
    shift: number;

    /**
     * Positive seconds for the leading hand to reach the next grip.
     * @exclusiveMinimum 0
     */
    leadReach: number;

    /**
     * Positive seconds with both hands bearing before the other hand moves.
     * @exclusiveMinimum 0
     */
    transfer: number;

    /**
     * Positive seconds for the following hand to reach its next grip.
     * @exclusiveMinimum 0
     */
    followReach: number;

    /**
     * Positive seconds with both new grips closed before the action ends.
     * @exclusiveMinimum 0
     */
    hold: number;
  }

  /** A ledge ascent with a crouched or standing finish. */
  export interface IAscent {
    /** The rim grips held from entry through the transfer onto the feet. */
    grips: ITargets;

    /** Sole frames on top of the ledge, with +Y up from the surface. */
    feet: ITargets;

    /** The first foot to plant on top. */
    lead: AutoMovieHumanSide;

    /**
     * Positive seconds from the hang to the press over the rim.
     * @exclusiveMinimum 0
     */
    pull: number;

    /**
     * Positive seconds from the press to the first foot plant.
     * @exclusiveMinimum 0
     */
    step: number;

    /**
     * Positive seconds between the first and second foot plants.
     * @exclusiveMinimum 0
     */
    follow: number;

    /**
     * Positive seconds bearing on both feet before releasing the hands.
     * @exclusiveMinimum 0
     */
    transfer: number;

    /**
     * Positive seconds from hand release to the final posture.
     * @exclusiveMinimum 0
     */
    settle: number;

    /** The shoulders and trunk over the rim before either foot plants. */
    pressPose: IAutoMovieMotionHumanExerciseKey.IKey;

    /** The posture at the first foot plant. */
    stepPose: IAutoMovieMotionHumanExerciseKey.IKey;

    /** The posture at the second foot plant, with both grips still closed. */
    transferPose: IAutoMovieMotionHumanExerciseKey.IKey;

    /** The finishing posture, crouched for mantle and upright for climb-up. */
    finishPose: IAutoMovieMotionHumanExerciseKey.IKey;
  }

  /**
   * Hold an existing two-handed ledge hang.
   *
   * Enter with the hands on the given grips and the legs clear. Both grips
   * bear throughout. `hanging` marks entry and opens cuts to a shimmy, mantle,
   * climb-up or drop-down using the same grips. The ending base is hanging.
   *
   * @param context The occurrence with the displayed hang and rim frames.
   * @returns The held hang at the authored seconds, or the original entry,
   *   clock or grip finding with any usable prepared value.
   * @mechanics delegated
   */
  export function hang(
    context: IAutoMovieMotionHumanActionContext<IHang>,
  ): ReturnType<typeof ledgeHang> {
    return ledgeHang(context);
  }

  /**
   * Shimmy one grip pair along a ledge from an existing hang.
   *
   * The leading hand leaves at `leadRelease` and regrips at `leadGrip`.
   * The following hand stays on its old grip until `followRelease` and
   * regrips at `arrived`. The action ends hanging on the new pair.
   * From `arrived`, cut to a hang, shimmy, mantle, climb-up or drop-down.
   *
   * The staggered transfer uses the sequential hand movements studied by
   * Maselli et al. (2025, doi:10.1152/jn.00341.2024) as a contact-order reference.
   * The scene supplies the timing.
   *
   * @param context The occurrence with the entry hang and both grip pairs.
   * @returns The transfer with `arrived` decisive, or the original entry,
   *   clock or support finding with any usable prepared value.
   * @mechanics delegated
   */
  export function shimmy(
    context: IAutoMovieMotionHumanActionContext<IShimmy>,
  ): ReturnType<typeof ledgeShimmy> {
    return ledgeShimmy(context);
  }

  /**
   * Press over a grippable ledge and finish crouched on top.
   *
   * Enter hanging from the rim. At `pressed` the shoulders come over it.
   * Feet plant in order at `leadFootDown` and `bothFeetDown`. The hands
   * stay on their original grips until `handsFree`, after both feet bear.
   * Both feet stay planted through the crouched finish.
   *
   * Maldonado Toro (2017), fig. 2.8, shows the press and crouched top-out.
   * The scene supplies the phase lengths and posture keys.
   *
   * @param context The occurrence with the rim, top footholds and crouched finish.
   * @returns The mantle, decisive at `bothFeetDown`, or the original entry,
   *   clock or support finding with any usable prepared value.
   * @mechanics delegated
   */
  export function mantle(
    context: IAutoMovieMotionHumanActionContext<IAscent>,
  ): ReturnType<typeof ledgeMantle> {
    return ledgeMantle(context);
  }

  /**
   * Climb from a two-handed ledge hang to standing on top.
   *
   * Use the same over-grip route and contact cues as {@link mantle}, with an
   * upright `finishPose`. After `handsFree` the body rises on both feet.
   * The ending base is standing.
   *
   * @param context The occurrence with the rim, top footholds and upright finish.
   * @returns The climb-up, decisive at `bothFeetDown`, or the authored
   *   findings described by {@link mantle} with any usable prepared value.
   * @mechanics delegated
   */
  export function climbUp(
    context: IAutoMovieMotionHumanActionContext<IAscent>,
  ): ReturnType<typeof ledgeClimbUp> {
    return ledgeClimbUp(context);
  }

  /**
   * Release both hands from a ledge and descend vertically to level ground.
   *
   * Enter hanging with the legs clear. Both grips carry until `release`.
   * The wire descent reserves the final 8% of `dropSeconds` for the held
   * two-foot landing. `land` starts that hold and `arrive` ends it. Hold zero
   * seconds to release on entry. The landing ends standing.
   *
   * @param context The existing ledge hang, authored seconds and landing height.
   * @returns The descent row of {@link AutoMovieMotionHumanLadderTreeClimb.dropFromBranch},
   *   with its original findings and any usable value if preparation is refused.
   * @see https://github.com/mrdoob/three.js/blob/55ac1a2b1c21705e768cac2d0542f48d7e69bd32/src/extras/core/Curve.js#L199-L240
   * @mechanics delegated
   */
  export function dropDown(
    context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanLadderTreeClimb.IBranchDrop>,
  ): ReturnType<typeof ledgeDropDown> {
    return ledgeDropDown(context);
  }
}
