import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanEntryState,
} from "@automovie/interface";

import {
  readHumanEntryHoldingHands,
} from "../internal/action-entry/readHumanEntryHoldingHands";
import { readHumanEntrySupport } from "../internal/action-entry/readHumanEntrySupport";
import { requireHumanEntryBase } from "../internal/action-entry/requireHumanEntryBase";
import {
  requireHumanEntryFreeHand,
} from "../internal/action-entry/requireHumanEntryFreeHand";
import { requireHumanEntryHeld } from "../internal/action-entry/requireHumanEntryHeld";
import {
  requireHumanEntryPartner,
} from "../internal/action-entry/requireHumanEntryPartner";
import {
  requireHumanEntryPlanted,
} from "../internal/action-entry/requireHumanEntryPlanted";

/**
 * Admit the state a performer enters an action in: the base it is on, the feet
 * it stands on, the hands it has free, the props it holds and the performer it
 * acts with.
 *
 * Use it at the head of a template, before its phases, in place of comparing
 * the entry state and writing the refusal. A number is checked by
 * `HumanMotionBound`, a prop by `AutoMovieMotionHumanObject`
 * (`check`, `site`), and a target's distance by
 * `AutoMovieMotionHumanReach.prepareMeasure`.
 *
 * Every check reads the entry alone: it moves nothing, reports no default, and
 * skill and seed do not change it. It follows the preconditions of MoveIt
 * `RobotState` (`getAttachedBody`, `getLinkModel` at
 * 5399d2990c1836fbb4ec9b77d08b9d6cb10b3a4b): what is held or borne is read from
 * the state, never inferred from distances.
 */
export namespace AutoMovieMotionHumanEntry {
  /**
   * Require a base the act can start from, such as standing for a step or
   * seated for a shift.
   *
   * @param context The occurrence's context, whose entry is read.
   * @param kinds The bases the act starts from.
   * @returns The base entered on.
   * @throws {Error} `base` on `base` for any other base
   *   (fix: end the preceding action on one of them).
   */
  export function base(
    context: IAutoMovieMotionHumanActionContext,
    kinds: readonly IAutoMovieMotionHumanBase.Kind[],
  ): IAutoMovieMotionHumanBase {
    return requireHumanEntryBase(context, kinds);
  }

  /**
   * Require the feet the act stands on to bear at the entry.
   *
   * @param context The occurrence's context, whose entry is read.
   * @param sides The feet; both when absent.
   * @throws {Error} `base` on `base`, its value the feet
   *   that do not bear (fix: plant them before the act).
   */
  export function planted(
    context: IAutoMovieMotionHumanActionContext,
    sides: readonly AutoMovieHumanSide[] | undefined = undefined,
  ): void {
    return requireHumanEntryPlanted(context, sides);
  }

  /**
   * Find the contact that bears a body part at the entry: what a foot stands
   * on, a seat rests on or a hand leans on.
   *
   * @param context The occurrence's context, whose entry is read.
   * @param part The body part.
   * @returns The contact, or null when the part bears nothing.
   */
  export function support(
    context: IAutoMovieMotionHumanActionContext,
    part: IAutoMovieMotionHumanContactWindow["part"],
  ): IAutoMovieMotionHumanEntryState.ISupport | null {
    return readHumanEntrySupport(context, part);
  }

  /**
   * Find the hands that hold a prop at the entry.
   *
   * @param context The occurrence's context, whose entry is read.
   * @param prop The prop's subject.
   * @returns The hands, left first; none when it is not held.
   */
  export function holding(
    context: IAutoMovieMotionHumanActionContext,
    prop: string,
  ): readonly AutoMovieHumanSide[] {
    return readHumanEntryHoldingHands(context, prop);
  }

  /**
   * Require a hand to hold a prop, and give the hand that holds it.
   *
   * @param context The occurrence's context, whose entry is read.
   * @param props The prop, the hand and the template's input that named them.
   * @returns The holding hand: the one asked for, else the only one, else the
   *   right of two.
   * @throws {Error} `affordance` on `axis`, its value
   *   the prop and its alternatives what the hands hold, when the hand asked
   *   for (either hand when absent) does not hold it (fix: take it up first).
   */
  export function held(
    context: IAutoMovieMotionHumanActionContext,
    props: AutoMovieMotionHumanEntry.IHeld,
  ): AutoMovieHumanSide {
    return requireHumanEntryHeld(context, props);
  }

  /**
   * Require a hand to be free: holding nothing and bearing no weight.
   *
   * @param context The occurrence's context, whose entry is read.
   * @param props The hand and the template's input that chose it.
   * @returns The hand.
   * @throws {Error} `affordance` on `axis`, its value
   *   the prop the hand holds or the contact it bears on (fix: release it, or
   *   use the other hand).
   */
  export function free(
    context: IAutoMovieMotionHumanActionContext,
    props: AutoMovieMotionHumanEntry.IFree,
  ): AutoMovieHumanSide {
    return requireHumanEntryFreeHand(context, props);
  }

  /**
   * Require another performer to act with.
   *
   * @param context The occurrence's context.
   * @param props The partner and the template's input that named it.
   * @returns The other performer's subject or a participant finding for an absent or identical subject.
   */
  export function partner(
    context: IAutoMovieMotionHumanActionContext,
    props: AutoMovieMotionHumanEntry.IPartner,
  ): ReturnType<typeof requireHumanEntryPartner> {
    return requireHumanEntryPartner(context, props);
  }

  /** A prop a hand must hold (`held`). */
  export interface IHeld {
    /** The prop's subject. */
    prop: string;

    /** The hand that must hold it; either when absent. */
    side?: AutoMovieHumanSide;

    /** The template's input that named the prop. */
    axis: string;
  }

  /** A hand that must be free (`free`). */
  export interface IFree {
    /** The hand. */
    side: AutoMovieHumanSide;

    /** The template's input that chose the hand. */
    axis: string;
  }

  /** The performer an act needs (`partner`). */
  export interface IPartner {
    /** The partner's subject; none is named when absent. */
    partner: string | undefined;

    /** The template's input that named it. */
    axis: string;
  }
}
