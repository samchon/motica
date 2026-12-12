import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanApproach,
  IAutoMovieMotionHumanGait,
  IAutoMovieMotionHumanLexiconPursuitParams,
  IAutoMovieMotionHumanRun,
  IAutoMovieMotionHumanWalkParams,
} from "@automovie/interface";

import {
  prepareHumanApproachAction,
} from "../internal/gait-actions/prepareHumanApproachAction";
import {
  prepareHumanConfrontAction,
} from "../internal/gait-actions/prepareHumanConfrontAction";
import {
  prepareHumanEscortAction,
} from "../internal/gait-actions/prepareHumanEscortAction";
import {
  prepareHumanFollowAction,
} from "../internal/gait-actions/prepareHumanFollowAction";
import { prepareHumanHurry } from "../internal/gait-actions/prepareHumanHurry";
import { prepareHumanJog } from "../internal/gait-actions/prepareHumanJog";
import { prepareHumanRunAction } from "../internal/gait-actions/prepareHumanRunAction";
import { prepareHumanSprint } from "../internal/gait-actions/prepareHumanSprint";
import { prepareHumanStroll } from "../internal/gait-actions/prepareHumanStroll";
import { prepareHumanSwagger } from "../internal/gait-actions/prepareHumanSwagger";
import { prepareHumanTiptoe } from "../internal/gait-actions/prepareHumanTiptoe";
import { prepareHumanTrudge } from "../internal/gait-actions/prepareHumanTrudge";
import {
  prepareHumanWalkAction,
} from "../internal/gait-actions/prepareHumanWalkAction";

/**
 * The gait templates: going somewhere on foot. Each returns its prepared
 * motion.
 */
export namespace AutoMovieMotionHumanGait {
  /** The route and optional carriage controls left open by a stride row. */
  export type IStrideRow = Omit<
    IAutoMovieMotionHumanWalkParams,
    "pace" | "stride" | "armSwing"
  >;

  /** The route and optional stride left open by a carriage row. */
  export type ICarriageRow = Omit<
    IAutoMovieMotionHumanWalkParams,
    "pace" | "armSwing" | "elbows"
  >;

  /** The route and style left open by a running pace row. */
  export type IRunRow = Omit<IAutoMovieMotionHumanRun.IParams, "pace">;

  /**
   * Travel in short, slow steps with the heels raised over the forefeet.
   *
   * The toes articulate as the planted foot rocks over its forefoot. The
   * last footfall also lands on the forefoot, and the feet retain their
   * raised stance at `arrive`. The gait emits numbered `ForefootStrike` and
   * `ToeOff` events. Rise from the displayed entry and maintain the route and
   * the walk's ordinary cut and overlay windows.
   *
   * @param context The route, facing and remaining styled-gait options.
   * @returns The forefoot gait prepared on its own footfall clock.
   * @throws {Error} For route, cadence and stance limits
   *   enforced by the gait command.
   * @see https://doi.org/10.3389/fbioe.2022.810560
   * @see https://pubmed.ncbi.nlm.nih.gov/30326414/
   * @mechanics delegated
   */
  export function tiptoe(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanGait.IParams>,
  ): ReturnType<typeof prepareHumanTiptoe> {
    return prepareHumanTiptoe(context);
  }

  /**
   * Walk at the slow pace with slightly shortened steps and reduced arm swing.
   *
   * @param context The route and remaining walk options.
   * @returns The {@link walk} row with provisional stride 0.9 and arm swing 0.8.
   * @throws {Error} As {@link walk}.
   * @mechanics delegated
   */
  export function stroll(
    context: IAutoMovieMotionHumanActionContext<IStrideRow>,
  ): ReturnType<typeof prepareHumanStroll> {
    return prepareHumanStroll(context);
  }

  /**
   * Walk briskly with longer steps and larger arm swings.
   *
   * @param context The route and remaining walk options.
   * @returns The fast {@link walk} row with provisional stride 1.1 and arm swing 1.3.
   * @throws {Error} As {@link walk}.
   * @mechanics delegated
   */
  export function hurry(
    context: IAutoMovieMotionHumanActionContext<IStrideRow>,
  ): ReturnType<typeof prepareHumanHurry> {
    return prepareHumanHurry(context);
  }

  /**
   * Walk at the slow pace with short steps and small arm swings.
   *
   * @param context The route and remaining walk options.
   * @returns The {@link walk} row with provisional stride 0.8 and arm swing 0.4.
   * @throws {Error} As {@link walk}.
   * @mechanics delegated
   */
  export function trudge(
    context: IAutoMovieMotionHumanActionContext<IStrideRow>,
  ): ReturnType<typeof prepareHumanTrudge> {
    return prepareHumanTrudge(context);
  }

  /**
   * Walk at the normal pace with larger arm swings and elbows held out.
   *
   * @param context The route and remaining walk options.
   * @returns The {@link walk} row with provisional arm swing 1.5 and elbows 20 degrees out.
   * @throws {Error} As {@link walk}.
   * @mechanics delegated
   */
  export function swagger(
    context: IAutoMovieMotionHumanActionContext<ICarriageRow>,
  ): ReturnType<typeof prepareHumanSwagger> {
    return prepareHumanSwagger(context);
  }

  /**
   * Run at the easy continuous pace of the jog.
   *
   * @param context The route and remaining run options.
   * @returns The jog row of {@link run}, with its footfalls and cuts.
   * @throws {Error} As {@link run}.
   * @mechanics delegated
   */
  export function jog(
    context: IAutoMovieMotionHumanActionContext<IRunRow>,
  ): ReturnType<typeof prepareHumanJog> {
    return prepareHumanJog(context);
  }

  /**
   * Run at the sprint pace.
   *
   * @param context The route and remaining run options.
   * @returns The sprint row of {@link run}, with its footfalls and cuts.
   * @throws {Error} As {@link run}.
   * @mechanics delegated
   */
  export function sprint(
    context: IAutoMovieMotionHumanActionContext<IRunRow>,
  ): ReturnType<typeof prepareHumanSprint> {
    return prepareHumanSprint(context);
  }

  /**
   * Run to a floor point at the chosen pace, with a flight between foot plants.
   *
   * The gait command sets the footfalls and contacts. A stand can follow the
   * last footfall. A walk, run, jump or dunk can take over before then.
   * The trunk, head, arms and hands are available to overlays during travel.
   *
   * @param context The occurrence, including the destination and running pace.
   * @returns The prepared run with its footfalls and transition windows.
   * @mechanics delegated
   */
  export function run(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanRun.IParams>,
  ): ReturnType<typeof prepareHumanRunAction> {
    return prepareHumanRunAction(context);
  }

  /**
   * Walk up to a target and stop facing it at the chosen chest-relative gap.
   *
   * The step command sets the route, support contacts and arrival time. It
   * publishes toe-offs, heel strikes, `lastFootfall`, `arrive` and, when the
   * approach waits, `depart`. Standing actions can take over at the last
   * footfall.
   *
   * @param context The occurrence with the target, gap and route options.
   * @returns The prepared approach with its footfalls and arrival.
   * @throws {Error} As {@link AutoMovieMotionHumanStep.approach}
   *   refuses.
   * @mechanics delegated
   */
  export function approach(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanApproach.IParams>,
  ): ReturnType<typeof prepareHumanApproachAction> {
    return prepareHumanApproachAction(context);
  }

  /**
   * Follow a person from behind at social distance.
   *
   * Matches the person's walking pace while they move. Compose the person
   * being followed first so the approach can read their planned route.
   *
   * @param context The person and the remaining approach options.
   * @returns The tracking row of {@link approach}, decisive at `arrive`.
   * @throws {Error} As {@link approach}.
   * @mechanics delegated
   */
  export function follow(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconPursuitParams["follow"]
    >,
  ): ReturnType<typeof prepareHumanFollowAction> {
    return prepareHumanFollowAction(context);
  }

  /**
   * Walk to a person's left side at personal distance, matching their pace.
   *
   * @param context The person, composed first, and the remaining approach options.
   * @returns The left-side tracking row of {@link approach}.
   * @throws {Error} As {@link approach}.
   * @mechanics delegated
   */
  export function escort(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconPursuitParams["escort"]
    >,
  ): ReturnType<typeof prepareHumanEscortAction> {
    return prepareHumanEscortAction(context);
  }

  /**
   * Walk up to a person and stop in front of them at the face-to-face gap.
   *
   * @param context The person and the remaining approach options, including tracking.
   * @returns The front-side row of {@link approach}.
   * @throws {Error} As {@link approach}.
   * @mechanics delegated
   */
  export function confront(
    context: IAutoMovieMotionHumanActionContext<
      IAutoMovieMotionHumanLexiconPursuitParams["confront"]
    >,
  ): ReturnType<typeof prepareHumanConfrontAction> {
    return prepareHumanConfrontAction(context);
  }

  /**
   * Walk to a floor point in whole steps, ending with the feet side by side.
   *
   * The feet follow `AutoMovieMotionHumanStep.locomote`'s walk along `via` to
   * `to` at the `pace`, facing the way or as `facing` asks and turning to `face`
   * by the last step. Its length is the steps' own.
   *
   * Events: `leftHeelStrike1`, `rightHeelStrike1` and on.
   *
   * An unsteady walk takes the gait clock: `limp` cuts each step standing on
   * the spared leg short by its share and draws each on the other leg out by
   * it (the antalgic gait of Perry and Burnfield's _Gait Analysis_), `width`
   * sets the feet apart in hip heights, and `unevenness` scales the walk's
   * own step-to-step variation in time. A drunk wander combines a slow
   * `pace`, a wide `width`, a large `unevenness` and a weaving `via`.
   *
   * @param context The occurrence, with the destination `to`, the waypoints
   *   `via`, the `pace`, `facing`, `face`, `stride`, `armSwing` and `elbows`.
   * @returns The prepared motion.
   * @throws {Error} `parameter` on `limp.share` outside
   *   (0, 0.2], `width` outside (0, 0.4] or `unevenness` outside [0, 4];
   *   otherwise as `AutoMovieMotionHumanStep.locomote` refuses.
   * For a manner, station, cadence, support or authored turn, the gait
   * command plans the timing and contacts together.
   * @mechanics delegated
   */
  export function walk(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanWalkParams>,
  ): ReturnType<typeof prepareHumanWalkAction> {
    return prepareHumanWalkAction(context);
  }
}
