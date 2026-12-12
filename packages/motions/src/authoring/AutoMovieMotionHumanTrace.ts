import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEffectorHeld,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanTrace,
  IAutoMovieMotionHumanTracePolyline,
  IAutoMovieMotionHumanVariation,
} from "@automovie/interface";

import { traceAlong } from "../internal/trace/traceAlong";
import { traceLength } from "../internal/trace/traceLength";
import { traceStart } from "../internal/trace/traceStart";
import { traceSwipe } from "../internal/trace/traceSwipe";
import { traceTool } from "../internal/trace/traceTool";

/**
 * Moves a hand surface or a held tool's material point along a path.
 *
 * Use `along` for a hand that is already on the path's start when the window
 * opens. For a hand that must first reach the path and leave it afterwards, use
 * `AutoMovieMotionHumanReach.arm` with a goal stage at {@link start} followed by
 * a `trace` stage: one trajectory then joins the approach, the path and the
 * return with matched rates. For a stroke repeated back and forth, use
 * `AutoMovieMotionHumanRepeat`.
 *
 * A held tool follows a polyline. Use {@link tool} for a pace in metres per
 * second or {@link along} for an authored window or beat ratios.
 *
 * A hand surface follows a minimum-jerk path through its points, at rest at
 * both ends and at every pen transition, so a pen-down stretch stays on its surface
 * (Flash and Hogan 1985, J Neurosci 5:1688), timed by time-optimal path
 * parameterisation under the hand's rate limits (TOPP-RA, Pham and Pham 2018,
 * IEEE T-RO 34:645; the defaults keys `trace.velocity` and
 * `trace.acceleration`) and stretched uniformly to fill the window (Hollerbach
 * 1984). A path in a moving frame (a partner's arm, a moving prop) is read at
 * every second, so the hand follows the frame.
 *
 * Variation: one size per pass. `along` scales the path in the frame's XZ
 * plane by a draw of {@link AMPLITUDE} (nominal 1, a scatter that falls with
 * skill), a polyline about its first point and a circle about its centre, so
 * points on the surface stay on it and two passes of one performer differ in
 * size. A circle whose radius is a site's aperture keeps the site's size. Its
 * timing varies with its window, a phase length, and its points with the
 * places the law draws them from. A closed path traced over and over is
 * `AutoMovieMotionHumanRepeat.of` with a `trace` stroke, which varies each
 * cycle.
 */
export namespace AutoMovieMotionHumanTrace {
  /** A straight index-pad swipe over a named screen. */
  export interface ISwipe<Instant extends string> {
    /** The action's phase clock. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** Contact opening and closing instants, in that order. */
    at: readonly [start: Instant, end: Instant];

    /** Optional instants to begin the approach and finish withdrawing. */
    travel?: readonly [approach: Instant, withdrawn: Instant];

    /** The free hand that swipes. */
    side: AutoMovieHumanSide;

    /** A named surface affordance on a fixed prop. */
    screen: IAutoMovieMotionFrameTargetSite & { entity: string };

    /** Opening position as a share of the screen's full width from its centre. */
    from: number;

    /** Closing position in the same units as `from`. */
    to: number;
  }

  /**
   * Slide the index pad along the centreline of a fixed screen.
   *
   * `from` and `to` are distinct shares in [-0.5, 0.5] along the screen's
   * local X. The pad faces the glass and travels between them at minimum jerk,
   * without amplitude variation. Preparation chooses one in-plane wrist
   * turn for both endpoints and checks the displayed pad against the glass.
   * The arm and fingers are driven over the half-open `at` window, with one
   * unloaded bearing contact. `travel` joins the displayed hand beneath to
   * the same fitted stroke at either end. Its instants must strictly surround
   * contact, and the displayed hand must stay on the outward side of the
   * glass through both free spans. The contact still covers only `at`.
   *
   * @param context The occurrence and its props and entry supports.
   * @param props The clock, contact instants, hand, screen and width shares.
   * @returns The prepared arm, finger and contact tracks, or a refusal with no part.
   * Reports an occupied hand, an unsuitable
   *   screen, coincident or out-of-range shares, a window too short for the
   *   trace rate limits, or a screen the hand cannot reach with its pad
   *   seated and facing the glass, or a withdrawal or approach that crosses it.
   */
  export function swipe<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: ISwipe<Instant>,
  ): ReturnType<typeof traceSwipe> {
    return traceSwipe<Instant>(context, props);
  }

  /**
   * How much a traced path's size differs from pass to pass and from person to
   * person: the scale {@link along} draws for one pass through
   * `AutoMovieMotionHumanVariation.quantity`, nominal 1 at every skill, with a
   * coefficient of variation of 10 % for a novice and 5 % for an elite on the
   * `path` axis.
   */
  export const AMPLITUDE: IAutoMovieMotionHumanVariation.IRange = {
    key: "trace.amplitude",
    novice: 1,
    elite: 1,
    unit: "",
    source: {
      type: "provisional",
      missing:
        "the pass-to-pass coefficient of variation of a traced path's size for novice and skilled adults (about 5 % for skilled adult handwriting, attributed to van Galen 1991; the novice's 10 % is unmeasured)",
    },
    axis: "path",
    scatter: [0.1, 0.05],
  };

  /**
   * Trace a held tool's point along a polyline at a specified pace.
   *
   * The prop must already be held when the action enters. The named material
   * point, or the prop's origin when no site is named, starts at the first
   * waypoint at `start`. Travel ends after course length divided by `speed`.
   * Speed is in metres per second relative to the course's live frame. A corner
   * changes direction at its waypoint. The tool keeps its opening turn
   * relative to the course frame. The elbow uses its opening bend or the
   * requested hint fitted at the waypoints. Place the tool at the first point
   * before the stroke and compose any follow-through from the final waypoint.
   * The part writes the holding arm.
   *
   * @param context The occurrence and its displayed entry grip.
   * @param props The phases, start, rigid held effector, polyline, frame, speed
   *   and optional elbow rule.
   * @returns The arm track spanning the stroke, or a refusal with no part.
   * Reports an unheld effector, a missing
   *   site, a held axis request, a course on the same prop, an invalid path
   *   or pace, a stroke that
   *   outlasts the action, or an arm key that cannot be fitted.
   */
  export function tool<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: Pick<
      IAutoMovieMotionHumanTrace.IAlong<Instant>,
      "phases" | "start" | "frame" | "elbow"
    > & {
      effector: IAutoMovieMotionHumanEffectorHeld;
      path: IAutoMovieMotionHumanTracePolyline;
      speed: number;
    },
  ): ReturnType<typeof traceTool> {
    return traceTool<Instant>(context, props);
  }

  /**
   * Move a hand surface or a point of a held prop along a path over a window.
   *
   * Use it for writing, wiping, a bow on a string, a brush, a baton or a
   * fingertip swiped along a screen (`indexPad` with a slab `contact`). Use
   * `AutoMovieMotionHumanRepeat` for a repeated stroke.
   *
   * Inputs: `effector` is the hand surface that follows the path (the palm
   * when the surface is absent), or a held prop's site, which the hand follows
   * rigidly; `ratios` fixes the seconds of a polyline's points; `elbow` sets
   * the bend rule for a held prop; `path` is points in `frame`, metres, or a
   * circle in the frame's XZ plane; `frame` is read at every second; `contact`
   * marks the path as lying on the frame's entity, so the part opens a contact
   * window on it; `start` and `end` are the phases' instants the path starts and
   * ends at. A pen-up segment is written as points off the surface (positive
   * Y in the frame).
   *
   * A held prop follows the authored polyline at constant frame-local speed
   * over the window, or at its point ratios when supplied. It keeps the turn
   * at the opening in the frame and uses the opening elbow bend or the
   * supplied rule at the waypoints. See {@link tool} to give an explicit speed.
   * Use the course itself to place a held tool on a surface.
   *
   * A hand-surface trace writes one limb track (`leftArm` or `rightArm`) from
   * `start` to `end`, held in the frame read live as the input
   * `trace.<side>`, keyed at rest at both ends and at every pen transition and
   * passing through the knots placed between them where the keyed curve would
   * stray more than a film refinement from the path (AutoKnots, Vitenti et al.
   * 2024). With `ratios`, it fits each point at the authored beat and uses
   * the common stop/pass interpolation, subject to the hand's coordinate
   * rate and acceleration limits. The opening elbow supplies the bend hint.
   * Preparation prefers the
   * opening hand turn and checks the displayed contact after joint
   * projection. When the opening turn takes the surface off the path, it
   * tries turns toward the hand's neutral placement on the stroke. The
   * selected turn stays fixed in the path frame over the half-open window.
   * When `contact` is given, a `bear` contact window of no load on a
   * site frame's entity over each stretch the path lies on the surface (its
   * height within `contact.touch`), none while the pen is up; the defaults
   * `trace.velocity`, `trace.acceleration` and `contact.touch` reported, and
   * the pass's size (`trace.amplitude`) in `variations`. The fingers are left
   * to `AutoMovieMotionHumanHand.shape`.
   *
   * Variation: the pass's size is drawn from {@link AMPLITUDE} and scales the
   * path in the frame's XZ plane, a polyline about its first point and a
   * circle about its centre; a circle sized by a site's aperture keeps it. The
   * spread is shrunk until the largest drawn size still fits the window at the
   * hand's rate limits, and the reach is judged at the smallest and the largest
   * size the draw can give, so no refusal depends on the seed.
   *
   * Source: the minimum-jerk path (Flash and Hogan 1985), timed time-optimally
   * (TOPP-RA, Pham and Pham 2018) and stretched uniformly over the window
   * (Hollerbach 1984); the size's scatter is provisional (`AMPLITUDE`).
   *
   * @param context The occurrence's context.
   * @param props The phases, the effector, the path, its frame, the contact
   *   and the window.
   * @returns The prepared part, or a refusal with no part.
   * Reports `parameter` (axis `effector`) for an
   *   effector that is neither a hand surface nor a held prop's point: for a
   *   foot or another body part, use `AutoMovieMotionHumanReach`. `parameter`
   *   (axis `ratios`) for ratios on a circle or ratios that do not match the
   *   points or increase from 0 to 1. `parameter` (axis `end`)
   *   when `end` is not after `start`, or when the window is shorter than the
   *   path's timing at the rate limits, with `feasible` the shortest window: lengthen
   *   the phase, or shorten the path. `parameter` (axis `path.points[i]`) for a
   *   point that repeats the one before it, or a polyline of fewer than two
   *   points: remove the repeat. `affordance` (axis `path.radius.site`) for a
   *   circle whose site states no aperture: give the radius in metres. `reach`
   *   (axis `path.points[i]`) for the first point the arm cannot reach from
   *   where the shoulder is as the body is entered, at the smallest or the
   *   largest size the draw can give, with `feasible` the reachable distance:
   *   move the frame or the performer nearer. A far point within about 28 %
   *   (novice) or 14 % (elite) of the path's extent of the arm's limit is
   *   refused this way although the nominal path would reach it.
   *   A key the arm cannot take refuses with the limb fit's kind, its axis
   *   under `keys[i]`. The path also refuses when no tried turn places the
   *   displayed hand surface within the film contact bounds.
   *   Held strokes also refuse a non-polyline path, an effector axis or a
   *   `contact` request.
   *   An explicit hand elbow rule refuses on `elbow` when the displayed arm
   *   cannot keep it and clear the body along the course. The fitted wrist
   *   and elbow are checked together at keys and along the interpolated path.
   */
  export function along<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanTrace.IAlong<Instant>,
  ): ReturnType<typeof traceAlong> {
    return traceAlong<Instant>(context, props);
  }

  /**
   * Where a path starts, as a frame target: the target an approach goal takes
   * before a `trace` stage, and the place an aimed approach's time is read to
   * (`AutoMovieMotionHumanReach.measure`).
   *
   * Use it to bring the hand onto a path before {@link along} or a `trace`
   * stage: give it as the goal of the stage that precedes the path. For a
   * repeated stroke, use `AutoMovieMotionHumanRepeat.start`.
   *
   * The target is the first point in the path's frame, turned as the frame is.
   * A circle starting `near` starts at the point of its rim nearest the
   * performer as the action is entered.
   *
   * Variation: none. The start is the path's own first point; a pass's drawn
   * size scales a polyline about that point and a circle about its centre, so
   * a polyline starts there at every size.
   *
   * Source: the path's geometry.
   *
   * @param context The occurrence's context.
   * @param props The path and its frame.
   * @returns The first point's frame target, or the path or radius refusal
   *   reported by {@link along} with no target.
   */
  export function start(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanTrace.IStart,
  ): ReturnType<typeof traceStart> {
    return traceStart(context, props);
  }

  /**
   * How many seconds a path takes, for sizing the phase {@link along} or a
   * `trace` stage runs over: its length over the tracing speed, and never less
   * than its time-optimal timing at the hand's rate limits, so a window this
   * long is never refused.
   *
   * Use it to size the phase a path runs over before laying the phases out,
   * so the window is long enough for the path at the law's pace. For a
   * repeated stroke, use `AutoMovieMotionHumanRepeat.length`.
   *
   * The length is the sum of the path's straight segments, the circle's drawn
   * through its points. The speed is the law's own: a pen writing and a cloth
   * wiping differ by an order of magnitude, so no one default fits; a law
   * whose pace differs with skill reads it through
   * `AutoMovieMotionHumanVariation.quantity` from its discipline's range. The
   * rate limits are the defaults keys `trace.velocity` and
   * `trace.acceleration`.
   *
   * Variation: none of its own; the pace's is the law's. The length is read at
   * the path's nominal size: a pass drawn larger fits the window as
   * {@link along} shrinks its spread to.
   *
   * Source: the time-optimal timing (TOPP-RA, Pham and Pham 2018) of the
   * minimum-jerk path (Flash and Hogan 1985), stretched uniformly over a longer
   * window (Hollerbach 1984).
   *
   * @param context The occurrence's context.
   * @param props The path, its frame and the pace.
   * @returns The duration in seconds, or a refusal with no duration.
   * Reports `parameter` (axis `speed`) for a pace
   *   that is not positive: give the pace in metres per second. As
   *   {@link along} does for the path's points and a circle's radius.
   */
  export function length(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanTrace.ILength,
  ): ReturnType<typeof traceLength> {
    return traceLength(context, props);
  }
}
