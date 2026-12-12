import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBalance,
} from "@automovie/interface";

import {
  prepareAuthoredHumanBalanceCentre,
} from "../internal/balance-authoring/prepareAuthoredHumanBalanceCentre";
import {
  prepareAuthoredHumanBalanceMeasure,
} from "../internal/balance-authoring/prepareAuthoredHumanBalanceMeasure";
import {
  prepareAuthoredHumanBalanceSupport,
} from "../internal/balance-authoring/prepareAuthoredHumanBalanceSupport";
import { prepareHumanBalanceKeep } from "../internal/balance-authoring/prepareHumanBalanceKeep";
import {
  prepareHumanBalanceLateralShift,
} from "../internal/balance-authoring/prepareHumanBalanceLateralShift";
import { prepareHumanBalanceLeanInto } from "../internal/balance-authoring/prepareHumanBalanceLeanInto";
import { prepareHumanBalancePoise } from "../internal/balance-authoring/prepareHumanBalancePoise";

/**
 * The body's balance over its support: the support polygon, the centre of
 * mass and its extrapolation (Hof, Gazendam and Sinke 2005), one reading that
 * judges a posture against its support, the centre kept over the support over
 * a window, and a lean into a sustained force.
 *
 * Balance is evaluated only on request or for a physical outcome (motion
 * laws, effector-goals.md "The root"): the readers cost one posture solve
 * each, and `keep` and `leanInto` add a modifier only where a law asks for
 * one.
 */
export namespace AutoMovieMotionHumanBalance {
  /**
   * Prepare a lateral weight shift over the standing entry's feet.
   *
   * The signed distance is in the performer's frame, positive to the left.
   * Check the static margin at the translated posture once. The centre's
   * straight path stays within the convex support when its endpoints do.
   *
   * @param context The standing entry and its body.
   * @param by The nonzero distance in metres.
   * @returns The heading and unsigned distance for a trunk lean, or findings for the entry, travel or support.
   */
  export function lateralShift(
    context: IAutoMovieMotionHumanActionContext,
    by: number,
  ): ReturnType<typeof prepareHumanBalanceLateralShift> {
    return prepareHumanBalanceLateralShift(context, by);
  }

  /**
   * The ground area a posture stands on: the convex hull of the soles that
   * bear, seen from above.
   *
   * Use it when only the support matters (to draw it, or to test a point you
   * already hold). For the support with the centre and the margin in one
   * reading, use `prepareMeasure`.
   *
   * A sole point bears when it lies within 6 mm of its foot's lowest point,
   * so a raised heel
   * moves the support onto the forefoot. The hull's corners run
   * counter-clockwise seen from above, each at the height of the sole point it
   * came from. Skill and seed change nothing here.
   *
   * Refusals: none.
   *
   * Source: the base of support as the convex hull of the contact area (Hof,
   * Gazendam and Sinke 2005); Andrew's monotone chain for the hull.
   *
   * @param context The occurrence's context; its body sets the soles.
   * @returns The reader, of a posture: the support polygon, world metres.
   */
  export function prepareSupport(
    context: IAutoMovieMotionHumanActionContext,
  ): (
    props: IAutoMovieMotionHumanBalance.ISupportProps,
  ) => IAutoMovieMotionHumanBalance.IPolygon {
    return prepareAuthoredHumanBalanceSupport(context);
  }

  /**
   * Where the body's weight is and where it is heading: the whole-body centre
   * of mass and the extrapolated centre `x + v / omega` balance is judged by.
   *
   * Use it when only the centre matters (to aim a lean, to place a partner).
   * To judge it against the support in the same reading, use `prepareMeasure`.
   *
   * The centre comes from the body's segment masses on one solve of the
   * posture. `omega = sqrt(g / l)` per second, where `l` is the centre's
   * height above the mean height of the support's corners: the linear
   * inverted pendulum's length, right for a crouch, a raised step and a slope
   * where a fixed leg length is not. Only the horizontal part of `velocity`
   * moves the extrapolated centre, which keeps the centre's height. Skill and
   * seed change nothing here.
   *
   * Refusals: none.
   *
   * Source: the extrapolated centre of mass (Hof, Gazendam and Sinke 2005);
   * the linear inverted pendulum (Kajita et al. 2001).
   *
   * @param context The occurrence's context; its body sets the masses.
   * @returns The reader, of a posture and the centre's velocity: the centre,
   *   its extrapolation and omega, world metres.
   */
  export function prepareCentre(
    context: IAutoMovieMotionHumanActionContext,
  ): (
    props: IAutoMovieMotionHumanBalance.ICentre,
  ) => IAutoMovieMotionHumanBalance.ICentred {
    return prepareAuthoredHumanBalanceCentre(context);
  }

  /**
   * The member of a one-parameter family of postures whose centre of mass
   * lies over a point: a limp body folded over a saddle or a rail comes to
   * rest where its centre is over the ridge, its trunk and legs hanging on
   * either side.
   *
   * Use it when a body hangs on one support and only the static equilibrium
   * decides how it hangs. For a body on its feet, judge the stance with
   * `prepareMeasure` and shift it with `keep`.
   *
   * The family's centre must move monotonically along `axis` as the share
   * grows. The share is found on the centre's signed distance past `over`
   * along `axis` by the Illinois variant of regula falsi (Dowell and Jarratt
   * 1971), one posture solve per step, with a budget of 30 steps to bring the
   * centre within 0.1 mm of the point along the axis. The result depends only
   * on the family, so it is the same on every run. Skill
   * and seed change nothing here.
   *
   * Refusals: `base` (axis `posture`) when the centre lies on one side of the
   * point at both ends of the family or a sample never reaches the point
   * within tolerance; use a continuous family that crosses the point.
   *
   * Source: static equilibrium of a body on a single support, its centre of
   * mass on the support's vertical.
   *
   * @param context The occurrence's context; its body sets the masses.
   * @param props The family, the point and the axis.
   * @returns The poised share and its posture, or `base` findings for a poor fit.
   */
  export function poise(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBalance.IPoise,
  ): ReturnType<typeof prepareHumanBalancePoise> {
    return prepareHumanBalancePoise(context, props);
  }

  /**
   * How well a posture stands: its centre of mass, the support under it, and
   * how far the centre may move before the body must step.
   *
   * Use it to test a stance or a moment of a movement before choosing what to
   * do about it. A small or negative `margin` is the cue for `keep` (shift the
   * hips or the trunk over the support) or for a step
   * (`AutoMovieMotionHumanStep.stance` or `capture`). For the support or the
   * centre alone, `prepareSupport` and `prepareCentre` read the same values.
   *
   * `centre`, `extrapolated` and `omega` are as `prepareCentre` gives them and
   * `support` as `prepareSupport` gives it. `margin` is the metres from the
   * extrapolated centre to the support's nearest edge, positive inside and
   * negative outside; with no `velocity` it is the static margin. `offset` is
   * the metres the centre lies ahead of the support's middle along the
   * posture's heading, negative behind. With `shift`, every reading is of
   * the centre moved by it over the same bearing soles: test a weight shift
   * before making it, and refuse or step when its `margin` is negative. The
   * posture is solved once. Skill and seed change nothing here.
   *
   * Source: the margin of stability, the extrapolated centre's distance to the
   * base of support's boundary (Hof, Gazendam and Sinke 2005).
   *
   * @param context The occurrence's context; its body sets masses and soles.
   * @returns The reader, of a posture, the centre's velocity and the shift: the
   *   balance reading.
   */
  export function prepareMeasure(
    context: IAutoMovieMotionHumanActionContext,
  ): (
    props: IAutoMovieMotionHumanBalance.IMeasure,
  ) => IAutoMovieMotionHumanBalance.IMeasured {
    return prepareAuthoredHumanBalanceMeasure(context);
  }

  /**
   * Keeps the centre of mass over the support over a window: a
   * `balance`-stage modifier that shifts the hips (or tips the trunk) by the
   * least amount that brings the centre onto the bearing soles' hull.
   *
   * Use it only on request or for a physical outcome: a reach or a load that
   * would carry the centre off the feet. For a limb held out ahead, the
   * cheaper `AutoMovieMotionHumanTrunk.counterbalance`; for a sustained
   * external force, `leanInto`; when the needed shift is too large, a step
   * (`AutoMovieMotionHumanStep.stance` or `capture`).
   *
   * Two forms. Between two instants (`IKeep`): `by` is the shifted part, the
   * hips when absent, and the shift blends in and out over the phases'
   * default ramps. Over a law's declared physical window (`IKeepWindow`): the
   * window's part, weight and minimum-jerk ramps apply as declared, in action
   * seconds, and a null window keeps nothing. With the hips, the root moves
   * along the heading onto the support's sagittal span; with the trunk, the
   * trunk pitches about the hips. No event, no defaults. Skill and seed change
   * nothing here.
   *
   * Source: the base of support and the centre's projection (Hof, Gazendam
   * and Sinke 2005); the hip strategy of postural control (Horak and Nashner
   * 1986).
   *
   * @param context The action's context.
   * @param props The window: two instants of the phases or a declared window.
   * @returns The part or `base` findings on `by` when the centre lies
   *   more than the shift range, 0.4 m, off the support
   *   at the window's opening, middle or close (fix: step under the load, or
   *   reach less).
   */
  export function keep<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props:
      | IAutoMovieMotionHumanBalance.IKeep<Instant>
      | IAutoMovieMotionHumanBalance.IKeepWindow,
  ): ReturnType<typeof prepareHumanBalanceKeep<Instant>> {
    return prepareHumanBalanceKeep<Instant>(context, props);
  }

  /**
   * Leans the body into a sustained force so the force's moment is met by
   * the body weight's: a change over the body beneath that moves the centre of
   * mass horizontally, the feet staying planted (the ankle strategy).
   *
   * Use it for pushing a cart, pulling a rope, steadying a ladder another
   * person climbs, or carrying a weight at the hands. For a centre that only
   * has to stay over the feet, `keep`; for a limb held out ahead,
   * `AutoMovieMotionHumanTrunk.counterbalance`.
   *
   * The force on the body: a stated `force` acts at its frame as given; a
   * carried `weight` hangs `share` of body mass straight down, split evenly
   * between the holding frames; a partner's `load` reaches the body along the
   * line from the partner's centre of mass to the `through` frame, its
   * vertical part the partner's weight (a strut through the held frame),
   * read live at every second. The centre moves by `delta` with
   * `W delta_z = -tau_x` and `W delta_x = tau_z`, where `W` is the body
   * weight and `tau = r x F` the force's moment about the point between the
   * feet on the floor: the horizontal moment balance of a rigid body on its
   * ankles. With `by` `root` (the default) the hips carry the whole body by
   * `delta`. With `by` `trunk` the head, arms and trunk tip about the hips
   * instead, by the least angle whose centre shift, `HAT_MASS` of the body's
   * mass moved `HAT_CENTRE` of the hips-to-shoulders height up the trunk,
   * equals `delta`: `asin(|delta| / (HAT_MASS · HAT_CENTRE · h))`, shared
   * evenly between the spine and the chest, forward or sideways as `delta`
   * points in the body's frame (the trunk leans away from a bag held at the
   * side, Zhang, Ye and Wang 2010). The lean ramps in and out over the
   * phases' default ramps. No event, no defaults. Skill and seed change
   * nothing here.
   *
   * Source: static moment balance about the ankles (Winter, Biomechanics and
   * Motor Control of Human Movement, 4th ed.); segment masses for the carried
   * weight and the head, arms and trunk (Winter's Table 4.1); the trunk's
   * lateral lean under a one-hand load (Zhang, Ye and Wang 2010, Comput
   * Methods Biomech Biomed Engin 13:339).
   *
   * @param context The action's context.
   * @param props The phases, the force and the window.
   * @returns The part or `base` findings on `force` when the lean the
   *   force needs at the window's opening is longer than the shift range,
   *   0.4 m (fix: brace with a step or take a smaller force).
   */
  export function leanInto<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanBalance.ILeanInto<Instant>,
  ): ReturnType<typeof prepareHumanBalanceLeanInto<Instant>> {
    return prepareHumanBalanceLeanInto<Instant>(context, props);
  }
}
