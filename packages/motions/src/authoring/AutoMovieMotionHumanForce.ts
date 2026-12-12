import type {
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanForce,
  IAutoMovieMotionHumanForceDirected,
  IAutoMovieMotionHumanForceImpulsed,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";
import { readHumanPushImpulse } from "../internal/body-kinematics/readHumanPushImpulse";
import { prepareAuthoredHumanForceEntry } from "../internal/force-authoring/prepareAuthoredHumanForceEntry";
import { prepareAuthoredHumanForcePivot } from "../internal/force-authoring/prepareAuthoredHumanForcePivot";
import {
  prepareAuthoredHumanForceResponse,
} from "../internal/force-authoring/prepareAuthoredHumanForceResponse";
import { prepareAuthoredHumanPull } from "../internal/force-authoring/prepareAuthoredHumanPull";
import { readAuthoredHumanForceResponse } from "../internal/force-authoring/readAuthoredHumanForceResponse";
import { readHumanForceBreakingTime } from "../internal/force-authoring/readHumanForceBreakingTime";
import { readHumanForceDirection } from "../internal/force-authoring/readHumanForceDirection";
import { readHumanForceResistedOffset } from "../internal/force-authoring/readHumanForceResistedOffset";
import { solveHumanForceBreakingLoad } from "../internal/force-authoring/solveHumanForceBreakingLoad";
import { prepareHumanForceExchangeDrawn } from "../internal/force-exchange/prepareHumanForceExchangeDrawn";

/**
 * A force exchanged through grips: the pull one performer exerts on another,
 * the pull that breaks the partner's base at a declared instant (kuzushi), the
 * pulled body's answer (a counter-lean that resists, or a draw along the pull
 * until its base breaks), and the drawn body's turn over the thrower's fulcrum
 * and its flight (the throw).
 *
 * - **Off-balancing.** The partner is a linear inverted pendulum of its own mass
 *   `M` and length `l`
 *   (`AutoMovieEngineKinematics.resolveAutoMovieCenterOfMassPendulum`), with
 *   eigenfrequency `ω = sqrt(g / l)` (Hof, Gazendam and Sinke 2005). A constant
 *   horizontal pull `F` at rest gives `x'' = ω² x + F / M`, so the centre moves
 *   `x(t) = (F / M ω²)(cosh ωt - 1)` along the pull and its extrapolated centre
 *   `x + x' / ω` is `(F / M ω²)(e^{ωt} - 1)`. It leaves the base where the base
 *   ends along the pull, `e` from the centre, at `T = ln(1 + e M ω² / F) / ω`;
 *   the pull that breaks the base at a declared `T` is `F = e M ω² / (e^{ωT} -
 *   1)`.
 * - **Resistance.** A resisting partner leans against the pull until the moments
 *   about the base balance: the pull at grip height `h` shifts the centre of
 *   pressure `F h / (M g)` toward the pull (static moment balance), and the
 *   resistance holds while that shift stays within the base's extent along the
 *   pull.
 * - **Throw.** Once the base is broken, the thrower's fulcrum carries the
 *   partner, who turns about it as a rigid body: `I φ'' = M g r sin φ + τ`,
 *   with `φ` the angle of the centre from the vertical through the fulcrum, `r`
 *   its distance, `I = I_c + M r²` (parallel axes) and `τ` the pull's moment
 *   about the fulcrum while the pull lasts. It starts from the momentum the
 *   pull left and is released where the centre comes level with the fulcrum on
 *   its far side, `φ = π / 2`, then flies with its angular momentum kept
 *   (`AutoMovieEngineMotionAirborneRotation`) until its lowest joint reaches
 *   the floor.
 *
 * The pull, the break and the resistance are closed forms. The swing and the
 * flight are the physical phases, integrated once per answer and read by time.
 * The phases' timing (kuzushi, tsukuri, kake) is not taken from a study of
 * seoi-nage: the instants are the mechanics' own, from the forces and the
 * bodies. The puller plans before the pulled body, which reads the pull in its
 * own `context.forces` (`IAutoMovieMotionHumanPreparedPart.forces`).
 */
export namespace AutoMovieMotionHumanForce {
  /**
   * A pull through grips on a partner, with the puller's lean that meets it.
   *
   * The part records the pull on the partner as one constant sustained force
   * per grip site, the pull spread equally over them, from `from` to `to`
   * (`IAutoMovieMotionHumanPreparedPart.forces`), which the performance
   * adds to the partner's `context.forces`. The pull's reaction acts on the
   * puller at `at`, and the puller leans into it so its moment about the
   * ankles is met by the weight (`AutoMovieMotionHumanBalance.leanInto`).
   *
   * Refuses with `parameter` (axis `to`) for a window that closes at or before
   * its opening, (axis `force`) for a pull that is not positive and (axis
   * `direction`) for a direction with no horizontal part; and as `leanInto`
   * refuses a lean past its range. Skill and seed change nothing.
   *
   * @param context The puller's context.
   * @param props The phases, the partner, the grips, the puller's frame, the
   *   direction, the force and the window.
   * @returns The part: the puller's lean, then the pull's forces.
   */
  export function pull<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanForce.IPull<Instant>,
  ): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
    return prepareAuthoredHumanPull<Instant>(context, { ...props, type: "pull" });
  }

  /**
   * The pull that breaks a partner's base at a declared instant (kuzushi):
   * `pull` with the force `F = e M ω² / (e^{ωT} - 1)`, read from the
   * partner's mass, pendulum and base where the performance places the
   * partner at `from`, and `T` the time from `from` to `until`.
   *
   * Refuses with `parameter` (axis `until`) for a break at or before the
   * start, (axis `edge`) when the partner's centre already lies outside its
   * base along the pull, and as `pull` refuses. Skill and seed change
   * nothing.
   *
   * @param context The puller's context.
   * @param props The phases, the partner, the grips, the puller's frame, the
   *   direction and the window.
   * @returns The part: the puller's lean, then the pull's forces.
   */
  export function unbalance<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanForce.IUnbalance<Instant>,
  ): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
    return prepareAuthoredHumanPull<Instant>(context, { ...props, type: "unbalance" });
  }

  /**
   * A throw's entry (tsukuri): the thrower's body moves so its fulcrum region
   * stands under the partner's region the throw turns over.
   *
   * Use it in the thrower's law before the partner is thrown (a hip throw's
   * turn-in under the gripped partner); the throw itself is the partner's
   * `pivot`, from the partner's own act.
   *
   * Over the window, the root moves across the floor until the fulcrum region
   * stands at the partner's region, and down until it is at the height of the
   * partner's centre of mass (Kano, Kodokan Judo, 1986: the thrower's hips
   * below the thrown body's), never up; the feet keep their plants, so the
   * knees bend. The partner is read where the performance places it at
   * `from`, the fulcrum once on the body the action is entered with. The
   * root moves from the entry's place on the minimum-jerk curve between stops
   * (Flash and Hogan 1985) from `from` to `to` and holds to the end; so enter
   * from where the action is entered, and step to the partner before it.
   *
   * The part is one root track from `from` to the end. No event, no
   * defaults. Skill and seed change nothing here.
   *
   * Example: `Force.enter(context, { phases, partner: "uke", fulcrum:
   * "rightHip", on: "abdomen", from: "start", to: "ready" })`.
   *
   * Refuses with `parameter` (axis `to`) for a window that closes at or before
   * its opening, and with `participant` when the partner is not placed.
   *
   * @param context The thrower's context.
   * @param props The phases, the partner, the two regions and the window.
   * @returns The part.
   */
  export function enter<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanForce.IEnter<Instant>,
  ): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
    return prepareAuthoredHumanForceEntry<Instant>(context, props);
  }

  /**
   * A pulled body's answer to the sustained forces on it.
   *
   * Use it in the pulled body's own law, after the puller's `pull` or
   * `unbalance`: read its instants first with `response`, and turn a drawn
   * body over a fulcrum with `pivot`.
   *
   * The pull is the horizontal sum of the sustained forces open at `from`, or
   * of the first to open after it, answered from its onset, lasting until the
   * first of them ends. The body resists while the counter-lean's shift `F h /
   * (M g)` stays inside its base behind: it leans away about its ankles until
   * its centre has moved back by that shift, over its own time `1 / ω` on a
   * minimum-jerk profile, and holds. Otherwise it is drawn: it tips along the
   * pull about its ankles as its centre travels by the pendulum under the
   * pull, until its extrapolated centre leaves the base (kuzushi), and holds
   * there. The centre moves along the facing by the whole body's tip and
   * across it by the pelvis carried sideways over the planted legs (Winter
   * 1995).
   *
   * The part changes the root and the trunk over the body beneath from `from`
   * to `to`, keyed at the start, at the brace or break, at `to` and every
   * tenth of a second between, and carries the event `braced` when the
   * counter-lean is full or `kuzushi` at the break.
   *
   * Refuses with `parameter` (axis `outcome`) when no sustained pull acts on
   * the body from `from` on, when a stated resist passes the base behind (with
   * the force range that can be resisted), or when a stated draw's pull ends
   * before the base breaks (with the force that breaks it in time); and (axis
   * `to`) when the base breaks after `to`.
   *
   * Skill and seed change nothing.
   *
   * @param context The pulled body's context.
   * @param props The phases, the window and the stated outcome.
   * @returns The part.
   */
  export function respond<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanForce.IRespond<Instant>,
  ): ReturnType<typeof prepareAuthoredHumanForceResponse<Instant>> {
    return prepareAuthoredHumanForceResponse<Instant>(context, props);
  }

  /**
   * A pulled body's answer read before it is planned, so a law sizes its
   * phases on the mechanics: the outcome, the pull's onset, when the
   * counter-lean is full, when the base breaks and, with a fulcrum, when the
   * thrown body leaves it and lands; seconds since `from`.
   *
   * Use it to author the phases that `respond` and `pivot` then fill; it
   * plans nothing.
   *
   * Refuses as `respond` refuses the answer, and as `pivot` refuses the throw.
   * Skill and seed change nothing.
   *
   * @param context The pulled body's context.
   * @param props The answer's start, the stated outcome and the throw.
   * @returns The answer's instants.
   */
  export function response(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanForce.IResponseProps,
  ): ReturnType<typeof readAuthoredHumanForceResponse> {
    return readAuthoredHumanForceResponse(context, props);
  }

  /**
   * A drawn body turned over the thrower's fulcrum and thrown: from the break
   * of the answer that began at `from`, the body, rigid in the pose it was
   * drawn to, turns about the thrower's region placed at the break from the
   * momentum the pull left, leaves it where its centre comes level with it,
   * and flies, its centre on the parabola from the release and its orientation
   * from the kept angular momentum, until its lowest joint reaches the floor.
   *
   * The part places the root and every joint from the break to the end, so
   * the base's planted feet give way there, with the contact window of `on`
   * borne on the thrower's fulcrum from the break to the release, and the
   * events `release` and `land`. A `respond` before it ends at the break.
   *
   * Refuses as `respond` refuses a drawn answer; with `participant` (axis
   * `by`) for a thrower the performance has not placed; with `parameter` (axis
   * `outcome`) when the swing stops before the vertical; and (axis `phases`)
   * when the landing falls after the phases end.
   *
   * Skill and seed change nothing.
   *
   * @param context The thrown body's context.
   * @param props The phases, the answer's start, the thrower and the regions.
   * @returns The part.
   */
  export function pivot<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanForce.IPivot<Instant>,
  ): ReturnType<typeof prepareAuthoredHumanForcePivot<Instant>> {
    return prepareAuthoredHumanForcePivot<Instant>(context, props);
  }

  /**
   * Read the impulse a body's pushes give it over a window, where it acts, and
   * the velocity it gives the whole body.
   *
   * Use it to size a reaction before planning one. Use `response` for a pull
   * through grips. A sustained push counts its force over the part of the window
   * it lasts, and an instantaneous one counts in the half-open window.
   * Push timestamps are film seconds. Pass explicit pushes for another performer.
   *
   * The impulse is world newton seconds. No push gives a zero impulse. Nothing
   * moves, and skill and seed change nothing.
   *
   * Modeled on Bullet `btRigidBody::applyImpulse`
   * (`src/BulletDynamics/Dynamics/btRigidBody.h` at
   * d3afe76132fc76b0f9b2359cbaef47a3766e7fbb).
   *
   * @param context The occurrence's context.
   * @param props The pushed performer, its pushes and the window.
   * @returns The impulse, or `parameter` (axis `end`) for a window that does not
   *   close after it opens, or `participant` (axis `subject`) for an absent one.
   */
  export function impulse(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanForce.IImpulseProps,
  ): IAutoMovieResult<IAutoMovieMotionHumanForceImpulsed, IAutoMovieMotionError, null> {
    return readHumanPushImpulse(context, props);
  }

  /**
   * Read which way an impulse tips a body: to its front, back, left or right, by
   * the body's own heading.
   *
   * Use it to choose a fall or a step from `impulse`. A quarter reaches 45
   * degrees to each side of its axis. Nothing moves, and skill and seed change
   * nothing.
   *
   * Modeled on Godot `Basis::xform_inv` (`core/math/basis.h` at
   * 7c97c297793ce4711679491d34693a5719a79ebe).
   *
   * @param context The occurrence's context.
   * @param props The impulse and the second the heading is read.
   * @returns The quarter, its angle and the horizontal size, or `parameter`
   *   (axis `impulse`) for one with no horizontal part.
   */
  export function direction(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanForce.IDirectionProps,
  ): IAutoMovieResult<IAutoMovieMotionHumanForceDirected, IAutoMovieMotionError, null> {
    return readHumanForceDirection(context, props);
  }

  /**
   * The centre's state along a constant pull, read at a second.
   *
   * The centre moves `x(t) = (F / M ω²)(cosh ωt - 1)` along the pull at the
   * speed `x'(t) = (F / M ω) sinh ωt`; its extrapolated centre is `x + x' /
   * ω`. Negative seconds read the rest state.
   *
   * Use it to read how far a pull has drawn a body by a second, to check or
   * stage a pull; `respond` applies it to a body. Refusals: none. Skill and
   * seed change nothing.
   *
   * @param props The partner's mass, its eigenfrequency and the pull.
   * @returns The reader, at `t` seconds since the pull started: the offset in
   *   metres, the speed in metres per second and the extrapolated offset in
   *   metres, all along the pull.
   */
  export function prepareDrawn(
    props: Pick<
      IAutoMovieMotionHumanForce.IDrawnProps,
      "mass" | "frequency" | "force"
    >,
  ): (t: number) => IAutoMovieMotionHumanForce.IDrawnResult {
    return prepareHumanForceExchangeDrawn(props);
  }

  /**
   * The constant horizontal pull that breaks a base at a declared instant.
   *
   * The pull is `F = e M ω² / (e^{ωT} - 1)`, at which the extrapolated centre
   * reaches the base's edge `e` at `T`.
   *
   * Use it to choose the force `pull` takes so a base breaks on a beat;
   * `unbalance` does this from a partner where the performance places it.
   *
   * Refuses with `parameter` when the mass, the frequency, the edge or the
   * instant is not positive, naming the first at fault. Skill and seed change
   * nothing.
   *
   * @param props The partner's mass, its eigenfrequency, the base's extent
   *   along the pull and the instant.
   * @returns Newtons.
   */
  export function breaking(
    props: IAutoMovieMotionHumanForce.IBreakingProps,
  ): IAutoMovieResult<number, IAutoMovieMotionError, null> {
    return solveHumanForceBreakingLoad(props);
  }

  /**
   * When a constant pull breaks a base: the inverse of `breaking`.
   *
   * The instant is `T = ln(1 + e M ω² / F) / ω`.
   *
   * Refusals: none. Skill and seed change nothing.
   *
   * @param props The partner's mass, its eigenfrequency, the base's extent
   *   along the pull and the pull.
   * @returns Seconds since the pull began; `Infinity` for a pull of zero or
   *   less, which never breaks the base.
   */
  export function broken(
    props: IAutoMovieMotionHumanForce.IBrokenProps,
  ): number {
    return readHumanForceBreakingTime(props);
  }

  /**
   * How far a resisting partner's centre of pressure moves toward a pull.
   *
   * The shift is the pull's moment at grip height over the weight, `F h / (M
   * g)`, by static moment balance.
   *
   * Use it to check whether a partner can resist a pull before stating
   * `respond`'s outcome. Refusals: none. Skill and seed change nothing.
   *
   * @param props The partner's mass, the pull, the grip's height, the base's
   *   extent along the pull and the gravity.
   * @returns Metres toward the pull, or null when the shift passes the base's
   *   extent, where no counter-lean resists.
   */
  export function resisted(
    props: IAutoMovieMotionHumanForce.IResistedProps,
  ): number | null {
    return readHumanForceResistedOffset(props);
  }
}
