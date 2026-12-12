import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanStep,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { carryingCarry } from "../internal/carrying/carryingCarry";
import { carryingCarryBox } from "../internal/carrying/carryingCarryBox";
import { carryingCarryTray } from "../internal/carrying/carryingCarryTray";
import { carryingCarryHang } from "../internal/carrying/carryingCarryHang";
import { carryingTurn } from "../internal/carrying/carryingTurn";
import type { AutoMovieMotionHumanLocomotion } from "../locomotion/AutoMovieMotionHumanLocomotion";

/**
 * Travel or turn with a rigid prop already held in both hands, or carry a
 * load hanging from either hand.
 */
export namespace AutoMovieMotionHumanCarrying {
  /** The ground destination and the load's separate world-space arrival. */
  export interface IParams {
    /** The prop's attitude follows its keys for a box or stays level for a tray. */
    type: "box" | "tray";

    /** Subject of the free rigid prop with grip colliders, held at the entry. */
    prop: string;

    /** The prop's site already gripped by the left hand. */
    leftSite: string;

    /** The prop's site already gripped by the right hand. */
    rightSite: string;

    /** The walk's final floor point, in world metres. */
    to: IAutoMovieVector3;

    /** The prop's final world pose, with its position in metres. */
    arrival: IAutoMovieRigidTransform;

    /** A walking pace or speed in m/s. The gait's comfortable pace by default. */
    speed?: IAutoMovieMotionHumanStep.IMeasureLocomote["speed"];
  }

  /** The load and route left open by a rigid carry row. */
  export type IRigidRow = Omit<IParams, "type">;

  /** The held prop, its two gripped sites and the turn's heading and window. */
  export interface ITurn
    extends Pick<IParams, "prop" | "leftSite" | "rightSite">,
      Omit<AutoMovieMotionHumanLocomotion.ITurnInPlace, "wait"> {}

  /** The loads hanging from the hands and the carry's seconds. */
  export interface IHang {
    /** The prop the left hand holds; that arm is left to the act beneath when absent. */
    left?: string;

    /** The prop the right hand holds; that arm is left to the act beneath when absent. */
    right?: string;

    /**
     * Seconds the carry lasts, longer than the arms take to let the loads
     * down. No measured length of a carry backs a default.
     */
    duration: number;
  }

  /**
   * Carry loads hanging from the hands, the arms straight at the sides: a bag
   * or a bucket carried on a walk, or a farmer's carry.
   *
   * Enter with each named prop already held in its hand, and play it over a
   * walk (`AutoMovieMotionHumanChain.over`) or over a stand. Each named hand's
   * grip socket goes to its `hang` place, an arm hanging straight from its
   * shoulder with the closed hand just clear of the thigh, read on the posture
   * beneath each second so it rides the walk. The hands let their loads down
   * together over the performer's free transport of the farther hand's travel
   * (`AutoMovieMotionHumanVariation.transport`), so a novice lets them down
   * more slowly, and hold them there, anywhere within half a hand of the
   * place, to `duration`. The hand closes round the handle, the elbow hangs,
   * and the act beneath keeps the root and the trunk. The props stay in the
   * hands through the act and after it.
   *
   * Events: `settled` once the loads hang, the decisive instant. The arms may
   * be taken over at any time.
   *
   * @param context The held props and the carry's seconds.
   * @returns The let-down, the hold and the carried props.
   * @throws {Error} `parameter` on `left` when neither
   *   hand names a prop, and on `duration` for a carry no longer than the
   *   let-down. `AutoMovieMotionHumanCustody.carry` refuses a hand that does
   *   not hold its prop, and the reaching command a hand that cannot hang.
   * @mechanics delegated
   */
  export function carryHang(
    context: IAutoMovieMotionHumanActionContext<IHang>,
  ): ReturnType<typeof carryingCarryHang> {
    return carryingCarryHang(context);
  }

  /**
   * Turn in place with a rigid prop already held in both hands.
   *
   * Begin standing on both feet on a level floor, each hand on its named
   * prop site. The feet step the turn of
   * `AutoMovieMotionHumanLocomotion.turnInPlace` toward `facing` within
   * `seconds`, and the stance holds `hold` more seconds, none when absent.
   * The prop keeps where it rode on the body at entry, in the performer's
   * root frame, so it turns with the body, both arms fitted to it and both
   * grips kept past the act. Skill and seed add no variation of their own.
   *
   * Events: the turn's foot events and `arrive` as it settles. A cut to
   * `stand` opens at `arrive` and keeps the grips.
   *
   * @param context The standing performer, carrying sites, heading and window.
   * @returns The prepared turn, the carried prop and its continuing grips.
   * @throws {Error} `base` for a non-standing entry or
   *   a raised foot. `parameter` for nonpositive `seconds`, a negative `hold`
   *   or a turn that needs more time than `seconds`. `affordance` for an
   *   unavailable prop or a hand off its site. `reach` for a grip either arm
   *   cannot keep.
   * @mechanics delegated
   */
  export function turn(
    context: IAutoMovieMotionHumanActionContext<ITurn>,
  ): ReturnType<typeof carryingTurn> {
    return carryingTurn(context);
  }

  /**
   * Walk with a rigid box whose attitude follows the authored course.
   *
   * @param context The entered grips, walking destination and load arrival.
   * @returns The box row of {@link carry}, retaining both grips at arrival.
   * @throws {Error} As {@link carry}.
   * @mechanics delegated
   */
  export function carryBox(
    context: IAutoMovieMotionHumanActionContext<IRigidRow>,
  ): ReturnType<typeof carryingCarryBox> {
    return carryingCarryBox(context);
  }

  /**
   * Serve a rigid tray that stays level on the authored course.
   *
   * @param context The entered grips, walking destination and load arrival.
   * @returns The upright row of {@link carry}, retaining both grips at arrival.
   * @throws {Error} As {@link carry}.
   * @mechanics delegated
   */
  export function carryTray(
    context: IAutoMovieMotionHumanActionContext<IRigidRow>,
  ): ReturnType<typeof carryingCarryTray> {
    return carryingCarryTray(context);
  }

  /**
   * Walk with a box or serve a level tray already in both hands.
   *
   * Begin standing on both feet on a level floor. Each hand starts on its
   * named prop site and keeps its entry grip offset and finger pose. The
   * prop follows one stop-to-stop world course from its displayed entry
   * pose to `arrival`, with both arms fitted to that course. Use a short
   * route whose course stays within reach of both hands throughout.
   *
   * For a tray, stage its local +Y up at entry. The custody command levels
   * its arrival attitude while preserving the position. For a box, the
   * authored arrival attitude is used as given. The speed comes from the
   * walking command and is independent of prop mass. Skill and seed add no
   * variation to this composition.
   *
   * The walk's heel strikes remain on its prepared clock. `arrive` marks
   * both the final footfall and the end of the prop course. Both grips
   * continue after arrival. A cut to `stand` opens at `arrive` and keeps the
   * grips.
   *
   * @param context The standing performer, carrying sites and destinations.
   * @returns The prepared walk, rigid course and continuing grip windows.
   * @throws {Error} `base` for a non-standing entry or
   *   raised foot. `parameter` for a speed outside the walk's range or a
   *   course that would jump from the displayed load. `affordance` for an
   *   unavailable prop or a hand off its site. `reach` for a grip key beyond
   *   either arm. Set both grips before walking and bring the course nearer.
   * @mechanics delegated
   */
  export function carry(
    context: IAutoMovieMotionHumanActionContext<IParams>,
  ): ReturnType<typeof carryingCarry> {
    return carryingCarry(context);
  }
}
