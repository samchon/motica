import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFlight,
} from "@automovie/interface";

import { prepare as prepareHumanFlightTetherPrepare } from "../internal/airborne-motion/prepare-human-flight-tether/prepare";
import { prepareHumanFlightArrest } from "../internal/airborne-motion/prepareHumanFlightArrest";
import { prepareHumanFlightBouncePart } from "../internal/airborne-motion/prepareHumanFlightBouncePart";
import { prepareHumanFlightImpact } from "../internal/airborne-motion/prepareHumanFlightImpact";
import { prepareHumanFlightSwingPart } from "../internal/body-kinematics/prepareHumanFlightSwingPart";
import { flightArc } from "../internal/flight/flightArc";
import { flightBounced } from "../internal/flight/flightBounced";
import { flightFall } from "../internal/flight/flightFall";
import { flightLandOnMat } from "../internal/flight/flightLandOnMat";
import { flightMeasureFall } from "../internal/flight/flightMeasureFall";
import { flightMeasureRotate } from "../internal/flight/flightMeasureRotate";
import { flightPrepareRotate } from "../internal/flight/flightPrepareRotate";
import { flightPrepareTakeoff } from "../internal/flight/flightPrepareTakeoff";
import { flightMeasureTether } from "../internal/flight/flightMeasureTether";
import { flightPrepareDive } from "../internal/flight/flightPrepareDive";
import { flightPrepareFall } from "../internal/flight/flightPrepareFall";
import { flightPrepareFeetFirstWaterEntry } from "../internal/flight/flightPrepareFeetFirstWaterEntry";
import { flightPrepareWaterEntry } from "../internal/flight/flightPrepareWaterEntry";
import { flightRotate } from "../internal/flight/flightRotate";
import { flightSolve } from "../internal/flight/flightSolve";
import { flightVelocityFromPush } from "../internal/flight/flightVelocityFromPush";
import { flightSwung } from "../internal/flight/flightSwung";
import { measureHumanFlightLeap } from "../internal/jump/measureHumanFlightLeap";
import { prepareHumanFlightLanding } from "../internal/jump/prepareHumanFlightLanding";
import { prepareHumanFlightLeap } from "../internal/jump/prepareHumanFlightLeap";
import { prepareHumanFlightRebound } from "../internal/jump/prepareHumanFlightRebound";
import { prepareHumanFlightTakeoff } from "../internal/jump/prepareHumanFlightTakeoff";

/**
 * Moves the body through the air under gravity alone: a jump's rise and
 * fall, a dunk's flight to the rim, a drop from a hang, a dive's entry.
 *
 * Airborne, gravity is the only external force, so the centre of mass rides
 * a parabola fixed by its take-off velocity, `p(t) = p0 + v t - g t² / 2`, and
 * the whole-body angular momentum about it is conserved (Hay 1993, The
 * Biomechanics of Sports Techniques, ch. 2. Yeadon 1990, J Biomech 23:59).
 * `solve` finds the velocity between two points. `arc` places the root on
 * the parabola. `rotate` prepares the body's rotation about its centre of mass
 * through the engine's take-off and airborne rotation solvers.
 * `bounce`, `swing` and `arrest` chain such flights with what launches or
 * stops them: a sprung bed, a rope, a braking line.
 *
 * Use it for any phase where nothing supports the body. A body carried off
 * its feet by a partner or keyed through a fall it does not fly is
 * `AutoMovieMotionHumanPose.root`'s; a hang on hand holds is
 * `AutoMovieMotionHumanBase.hang`'s, which an arc may end into.
 *
 * Skill and seed change nothing here: a jump's height and a flight's time are
 * the law's, read through `AutoMovieMotionHumanVariation` before they reach
 * `solve`.
 */
export namespace AutoMovieMotionHumanFlight {
  /**
   * Prepare a hands-first crossing of a horizontal water plane.
   *
   * The hips fly from the takeoff key. The lower wrist in the entry key
   * fixes the descending root of that flight's plane equation. Author the
   * approach to keep both wrists above water before that second and bring
   * its joint rates to zero at entry. This gives the wrist the hips' rate.
   *
   * The descending root comes from AutoMovie's aquatic departure at
   * `2fe34f097cb399e9fd888cf1e5ec4eeb7f0d7345`, `AquaticDive.departure`.
   * The position and rate are the uniform-gravity equations in
   * [OpenStax University Physics Volume 1, §4.3](https://openstax.org/books/university-physics-volume-1/pages/4-3-projectile-motion).
   *
   * Preparation binds the support once and reads two joint keys. Each
   * `hipsAt` sample evaluates a constant-cost parabola. The optional second
   * preparation stage, `prepareImmersion`, writes the fixed entry shape
   * from line-up through braking and rest. It checks the displayed markers
   * at line-up and stop. Each track sample translates the same direct pose.
   *
   * @param context The occurrence with both feet planted on the launch support.
   * @param props The support, water plane, keys and release conditions.
   * @returns The placed entry, its event and contacts, the airborne hips
   *   reader and the preparation stage for the terminal display, or a
   *   finding on the support, keys or crossing. Immersion can return findings
   *   on the line-up, entry shape or stop.
   */
  export function prepareWaterEntry(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFlight.IWaterEntry,
  ): ReturnType<typeof flightPrepareWaterEntry> {
    return flightPrepareWaterEntry(context, props);
  }

  /**
   * Prepare a feet-first crossing and its dry-to-immersed display.
   *
   * The measured heel, sole, ball or toe shares its exact crossing second and
   * incoming hip velocity with the held shape's braking track. The dry proof
   * covers the eight foot sockets and the hips, head, wrists and ankles. Those
   * markers must stay within the patch from entry through the stop.
   *
   * Preparation reads the displayed release and entry shape, then places the
   * dry and wet tracks together on one action clock. Display reads the prepared
   * ballistic path and shape curves or translates the held shape during braking.
   *
   * @param context The occurrence with both feet planted on the launch support.
   * @param props The support, patch, direct entry shape and launch conditions.
   * @returns The leading foot contact and its display preparation stage, or
   *   findings on the release, crossing, line-up, stop or patch.
   */
  export function prepareFeetFirstWaterEntry(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFlight.IFeetFirstWaterEntry,
  ): ReturnType<typeof flightPrepareFeetFirstWaterEntry> {
    return flightPrepareFeetFirstWaterEntry(context, props);
  }

  /**
   * The take-off velocity of a ballistic flight from one point to another,
   * given its apex or its time.
   *
   * With `apex`, the vertical take-off speed is `sqrt(2 g apex)` and the time
   * is the later root of the height equation at `end`. With `duration`, the
   * vertical speed is `(Δy + g T² / 2) / T`. Either way the horizontal speed
   * covers the horizontal distance in that time. Both points are read at the
   * action's start.
   *
   * @param context The occurrence's context.
   * @param props The two points and the apex or the time.
   * @returns The take-off velocity and the flight's seconds, or findings.
   *   Returns `parameter` on `apex` when neither
   *   or both of `apex` and `duration` are given (fix: give exactly one); on
   *   `apex` or `seconds` when it is not positive (fix: give a positive
   *   value). `reach`: on `apex` when it lies below the rise to `end`,
   *   with `feasible` the heights from that rise up (fix: jump higher, or
   *   aim lower).
   */
  export function solve(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFlight.ISolve,
  ): ReturnType<typeof flightSolve> {
    return flightSolve(context, props);
  }

  /**
   * Share a two-foot jump's horizontal travel between propulsion and flight.
   *
   * The vertical take-off speed and flight duration stay those of the
   * ballistic solution. The horizontal velocity covers the same distance
   * across the stationary-start push's advance and the airborne interval.
   *
   * @param flight The ballistic course from the planted mark to the landing.
   * @param seconds The actual duration from the start of the push to release.
   * @returns The velocity at the end of the push and start of the flight.
   */
  export function velocityFromPush(
    flight: IAutoMovieMotionHumanFlight.ISolved,
    seconds: number,
  ): ReturnType<typeof flightVelocityFromPush> {
    return flightVelocityFromPush(flight, seconds);
  }

  /**
   * The body's ballistic arc from `start` to `end`: the root moves as the
   * flying point does, from its place at take-off along
   * `v τ - g τ² / 2` (τ seconds since `start`), so the root keeps its offset
   * from that point. Without `velocity`, `v` is the projectile's from where
   * the body beneath holds the root at `start` to where it holds it at `end`,
   * so an arc into a hang base's stance, or down onto a landing stance, meets
   * the base exactly. The joints and limb goals stay as the body beneath
   * holds them. Use `rotate` to author a turn during flight.
   *
   * The part is one root track over `[start, end)`. Its position is the
   * constant-gravity polynomial, with the flight's rates at both ends.
   * Attitude keys include the underlying root track boundaries and the known
   * rotation and weight keys within their active windows. The terminal key
   * reads the incoming side at `end`. The fit checks angular error at the
   * quarter, half and three-quarter points of each span. An opaque posture
   * reader can vary between those checks. With `land`, the part emits `land`
   * at `end`. An explicit-velocity arc under positive gravity that spans the
   * whole action without a named landing hands the next action an airborne
   * entry. Use {@link land} in the next action to absorb the incoming velocity
   * and open its foot plants.
   *
   * @param context The occurrence's context.
   * @param props The phases, the window, the take-off velocity, the flying
   *   point, gravity and the landing.
   * @returns The arc or its admitted portion with findings. A `parameter`
   *   finding names `to` if it precedes or equals `start` or the finest
   *   attitude samples exceed the film's angular bound. Negative gravity
   *   identifies `gravity`. A height miss over a centimetre identifies
   *   `land` and gives the feasible height. Use the duration from `solve`.
   */
  export function arc<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFlight.IArc<Instant>,
  ): ReturnType<typeof flightArc<Instant>> {
    return flightArc<Instant>(context, props);
  }

  /**
   * Time a trampoline bout before authoring its phases: each flight's
   * take-off, apex and touchdown second and its apex height.
   *
   * Use it to size `bounce`'s window (`end` at least `duration` after `start`)
   * and to name instants on the flights. It is pure and places nothing.
   *
   * The first flight rises `min(apex, push)`. Each later apex is
   * `min(apex, keep · previous + push)`. On each contact the bed deflects by
   * the positive root `x` of `m g (h + x) = K1 x² / 2 + K3 x⁴ / 4` for a fall
   * from height `h`, and the contact lasts while the feet ride the bed down
   * and back up. Between contacts the body flies a drag-free parabola. Skill
   * and seed change nothing.
   *
   * Source: the trampoline bed as a stiffening spring (Jaques 2008, "The
   * mechanics of the contact phase in trampolining").
   *
   * @param context The occurrence's context; its body sets the mass.
   * @param props The bed, its spring and the bouncing.
   * @returns The bout's timing in seconds from its start or a parameter
   *   finding. The bed requires `keep` in (0, 1], positive `push` and
   *   `stiffness.linear`, nonnegative `stiffness.cubic` and a positive whole
   *   `count`. An `apex` above `push / (1 - keep)` reports the feasible range.
   */
  export function bounced(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFlight.IBed,
  ): ReturnType<typeof flightBounced> {
    return flightBounced(context, props);
  }

  /**
   * Bounce on a trampoline: repeated flights from the bed, building to the
   * apex, then a last landing absorbed into a stand on the bed.
   *
   * Use it as the base of a bounce bout. Size its window with `bounced`.
   * Bed names the root or level site of a separately movable rigid bed prop.
   * Both feet begin at its rest height.
   *
   * The flights and contacts follow `bounced`. On each contact both feet stay
   * on the bed, which sinks and rises under them on a quarter sine each way,
   * meeting the landing and take-off speeds. Each flight carries the root on
   * the parabola `arc` writes. The joints keep the posture before the bout;
   * compose arm and leg shapes as other parts.
   *
   * The root and bed tracks use the same displacement at each contact.
   * Each foot plants in the moving bed frame. Events are `takeoff{k}`,
   * `apex{k}` and `touchdown{k}` for each flight k from 0.
   *
   * Source: Jaques 2008 for the bed; ballistic flight in closed form (Hay
   * 1993).
   *
   * @param context The occurrence's context.
   * @param props The phases, the window, the bed and the bouncing.
   * @returns The bounce or any admitted motion and the findings from
   *   `bounced`, the bed frame, the feet's starting heights or a short `end`.
   */
  export function bounce<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFlight.IBounce<Instant>,
  ): ReturnType<typeof prepareHumanFlightBouncePart<Instant>> {
    return prepareHumanFlightBouncePart(context, props);
  }

  /**
   * Time a rope swing before authoring its phases: when the hands let go and
   * when the feet land.
   *
   * Use it to name `swing`'s `release` and `to`. It is pure and places
   * nothing.
   *
   * The body swings as a pendulum of radius `R`, the anchor to the hips at
   * take-off: `θ(t) = θ0 cos(ω t)` with `ω = sqrt(g / R)`. The release is the
   * second on the forward half swing whose drag-free flight brings the hips,
   * at standing height over the landing, nearest the landing's origin. Skill
   * and seed change nothing.
   *
   * Source: the simple pendulum and drag-free projectile motion in closed
   * form.
   *
   * @param context The occurrence's context; its body sets the hips.
   * @param props The anchor and the landing.
   * @returns The swing's timing in seconds from take-off or a `reach`
   *   finding on `landing` when the
   *   prepared release search finds no touchdown within site tolerance, or
   *   on `anchor` when the hips start at or above it or on its vertical.
   */
  export function swung(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFlight.IPendulum,
  ): ReturnType<typeof flightSwung> {
    return flightSwung(context, props);
  }

  /**
   * Swing on a rope and let go onto a landing: take off holding the rope,
   * swing under its anchor, release, fly and land into a stand.
   *
   * Name `release` and size `end` with `swung`. At take-off both displayed
   * palms meet the movable rigid prop's bar site. The prop's root coincides
   * with the pivot. Land on a level world frame or a fixed prop root or site.
   *
   * The prepared angle carries the body and prop together until `release`.
   * The hips then follow a drag-free projectile and the planted legs absorb
   * the arrival into a stand. The part publishes hand grips until release,
   * foot plants from contact and the events `takeoff`, `release`, `touchdown`.
   *
   * Source: as `swung`.
   *
   * @param context The occurrence's context.
   * @param props The phases, the instants, the anchor, the rope and the
   *   landing.
   * @returns The swing or any admitted motion with a `reach` finding on an
   *   unsupported rope or missed grip, pivot or landing. A `parameter`
   *   finding names `release` or `end` if it differs from the measured clock.
   */
  export function swing<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFlight.ISwing<Instant>,
  ): ReturnType<typeof prepareHumanFlightSwingPart<Instant>> {
    return prepareHumanFlightSwingPart(context, props);
  }

  /**
   * Fall and be caught by a wire or line: a free fall, a braking to rest, a
   * hold, then a lowering to the floor.
   *
   * Animate a virtual performer descending from a raised pose to the world
   * floor. The root keeps the attitude and horizontal position beneath
   * `start` and leaves the joints to the surrounding motion.
   *
   * The root falls free for `drop` and reaches `v = sqrt(2 g drop)`. It then
   * brakes uniformly to rest at `stop` above the floor, hangs for `hold`
   * seconds and is lowered to the floor on a minimum-jerk profile, the feet
   * landing at `end`.
   *
   * The part emits `caught` at the start of braking, `stopped` at rest and
   * `land` at the end. Both foot plants are declared at `land`.
   *
   * Source: uniformly accelerated motion in closed form; the minimum-jerk
   * profile (Flash and Hogan 1985).
   *
   * @param context The occurrence's context.
   * @param props The phases, the window, the drop, the stop, the braking bound
   *   and the hold.
   * @returns The arrested drop or any admitted motion with parameter
   *   findings. A positive `drop` must leave room above a nonnegative `stop`.
   *   The finding gives feasible stops or identifies `deceleration` when the
   *   required braking exceeds its bound. A negative `hold` or an `end`
   *   that leaves no time to lower the body also yields a finding.
   */
  export function arrest<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFlight.IArrest<Instant>,
  ): ReturnType<typeof prepareHumanFlightArrest<Instant>> {
    return prepareHumanFlightArrest(context, props);
  }

  /**
   * Crouch and push off the displayed ground support: a still stance for
   * both feet, or a still or running last step for one. Each bearing foot
   * pushes off the level ground its entry support names, the floor or a
   * raised platform alike, at that support's stated height or on its level
   * frame.
   *
   * The push first lowers the root to the requested knee depth, then raises
   * it as the bearing foot or feet pivot on their balls and reaches the
   * requested root rate at `time`. A two-foot push lowers for 413 of every
   * 672 ms, the measured countermovement's unweighting and braking before its
   * propulsion (Ferreira et al. 2023, Int J Exerc Sci 16(4):1038, Table 2); a
   * one-foot push lowers for half its time and carries the entry's linear
   * velocity from the step into its compression, its root course blending
   * that rate into the requested one. Each rate can reach 2.5 times the mean
   * rate of its own travel from the crouch to the release. A stationary push
   * with a level velocity, a standing broad jump's, leans the legs only as
   * far as that bound needs: the hips leave ahead of the still feet by the
   * level speed's least course, the legs at their standing span from the
   * raised ankles, so the release is lower than upright; a level speed whose
   * course the legs cannot span refuses.
   * A one-foot push holds the other leg in its displayed shape, clear of the
   * ground through the crouch. Arms optionally swing forward. Emits
   * `takeoff` at `time` and ends `airborne`. Skill and seed leave this unchanged.
   *
   * Source: AutoMovie `eb9a001c`, `compose/airborne/jumpPath.ts`,
   * `jumpPushRocker.ts` and `jumpPushArms.ts`.
   *
   * @param context The occurrence's context.
   * @param props The phases, instants, feet, velocity, depth and arms.
   * @returns The prepared push or findings. A `base` finding identifies
   *   `beneath` for a part laid beneath the push, `entry.velocity.linear` for a two-foot push
   *   whose entry moves the root more than the film's refinement over the push,
   *   and on `entry.velocity.angular` for either push whose entry turns it more
   *   than the film's angular refinement there, each with the rate and its bound.
   *   Other findings identify an unplanted stance, a foot not flat on the level ground support it
   *   bears on, a loaded opposite foot in a one-foot push, a two-foot push
   *   whose level speed's course the legs cannot span,
   *   an unordered cue, or depth, speed or clearance outside the push's range.
   */
  export function takeoff<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFlight.ITakeoff<Instant>,
  ): ReturnType<typeof prepareHumanFlightTakeoff> {
    return prepareHumanFlightTakeoff(context, props);
  }

  /**
   * Prepare a push before the flight duration is known. Compose the flight
   * over its release pose. Only the hold after release changes duration.
   * Composition walks the prepared tracks and contacts to place them
   * on the new clock. Sampling incurs no extra work.
   *
   * @param context Actor at the start of the push.
   * @param props Push with a positive flight interval after release.
   * @returns The push and its composer, or the takeoff findings.
   */
  export function prepareTakeoff<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFlight.ITakeoff<Instant>,
  ): ReturnType<typeof flightPrepareTakeoff<Instant>> {
    return flightPrepareTakeoff(context, props);
  }

  /**
   * Absorb a touchdown and settle flat on its bearing feet.
   *
   * Read an airborne entry or a keyed incoming root tangent. The displayed
   * soles must already meet the floor or their fixed world targets at `time`;
   * on two feet a sole may instead touch with its ball, heel raised as a push
   * leaves it, and the heel lowers about the ball onto the plane in the first
   * 0.05 s (provisional) while the knees absorb.
   * On two feet the root keeps its incoming vertical speed at contact and
   * stops horizontal travel. On one foot it arrests the displayed incoming
   * tangent over the compression interval before recovering, with the other
   * leg held clear in its displayed shape. Only the selected feet plant.
   * Emits `touchdown` and `stood` and ends `standing`.
   *
   * @param context The occurrence's context.
   * @param props The phases, instants, feet, targets and depth.
   * @returns The landing part or a finding on its incoming tangent, sole,
   *   or recovery cue.
   */
  export function land<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFlight.ILand<Instant>,
  ): ReturnType<typeof prepareHumanFlightLanding> {
    return prepareHumanFlightLanding(context, props);
  }

  /**
   * Carry a moving touchdown through a fixed sole and ball pivot to toe-off.
   *
   * The displayed incoming pose and world root rate open the contact. The
   * other leg keeps its displayed angles. Compose a following arc using the
   * same release velocity. The phase structure follows the one-foot running
   * stance in Maus et al.'s spring-mass model (2015, PMC4305406).
   *
   * @param context The occurrence over its displayed incoming flight.
   * @param props The contact instants, foot, compression and outgoing velocity.
   * @returns The support and release part or a finding on the strike,
   *   support reach, free-leg clearance or requested root rates.
   */
  export function supportOneFoot<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFlight.IOneFootSupport<Instant>,
  ): ReturnType<typeof prepareHumanFlightRebound> {
    return prepareHumanFlightRebound(context, props);
  }

  /**
   * Carry the first material arrival onto a finite mat's loaded response.
   *
   * The face and displayed exterior define touchdown. A critical spring-damper
   * mode takes the contact point's normal rate. The received shape and movable
   * mat layer share the same prepared compression trajectory.
   *
   * @param context The occurrence over the prepared incoming flight.
   * @param props The finite mat site, material response and search window.
   * @returns The bearing motion and the receiving layer's drive, or findings
   *   about the arrival, mat layer or available compression.
   */
  export function landOnMat<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFlight.IMatArrival<Instant>,
  ): ReturnType<typeof flightLandOnMat> {
    return flightLandOnMat<Instant>(context, props);
  }

  /**
   * Bind dry shape changes from the displayed release to a hands-first entry.
   *
   * The dry part and terminal flight share the measured hip path and the
   * same held shape at line-up. Compose immersion beginning at that instant.
   * The release, airborne shape and entry phases follow Walker et al. (2017,
   * PMID 27762669).
   *
   * @param context The supported occurrence over its launch motion.
   * @param props The release second, water, entry shape and launch conditions.
   * @returns The water measurement and dry line-up stage, or findings on the
   *   release, entry, or clearance before line-up.
   */
  export function prepareDive(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFlight.IDive,
  ): ReturnType<typeof flightPrepareDive> {
    return flightPrepareDive(context, props);
  }

  /**
   * Fly with somersaults and twists: leave, close into a shape, open and touch.
   *
   * Read the seconds and momentum from `measureRotate`. Use it for saltos,
   * handsprings, dives and skating jumps. For a flight that does not turn use
   * `arc`.
   *
   * The take-off solver finds the constant world momentum that reaches the
   * requested somersault and twist with the chosen joint profile. The
   * ballistic centre of mass and the rotating shape's offset place the root.
   *
   * Cases: a salto (1 somersault); a back handspring (-1, then hands on
   * `AutoMovieMotionHumanBase.support`); a cartwheel flight (`sagittal`); a
   * figure-skating jump (twists alone); a high jump (`arch`); a platform dive
   * (`pike`).
   *
   * Writes every posture channel over `[start, end)`, emits `closed`, `apex`
   * and `opened`, and ends `airborne` with no contact claim. Playback reads
   * the judged orientation, prepared centre offset and timed joint profile.
   *
   * Source: Yeadon, Atha and Hales (1990), doi:10.1016/0021-9290(90)90372-A,
   * through `AutoMovieEngineMotionAirborneTakeoff.prepareSolve`.
   *
   * @param context The occurrence's context.
   * @param props The phases, turns, shape, velocity, instants and landing.
   * @returns The prepared turn or findings with any usable flight. An
   *   off-clock cue or unmet turn returns `parameter`. A missed landing
   *   returns `reach`.
   */
  export function rotate<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFlight.IRotate<Instant>,
  ): ReturnType<typeof flightRotate<Instant>> {
    return flightRotate<Instant>(context, props);
  }

  /**
   * Solve a turning flight and measure its duration in the same pass.
   * Packaging the solved turn takes constant time and adds no playback work.
   *
   * @param context Actor with any push beneath the flight.
   * @param props Rotation and release instant in action seconds.
   * @returns The measure and part, or the integrated prefix with findings.
   */
  export function prepareRotate(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFlight.IMeasureRotate,
  ): ReturnType<typeof flightPrepareRotate> {
    return flightPrepareRotate(context, props);
  }

  /**
   * Read a turning flight's seconds, angular momentum and apex for this body.
   *
   * Reads the take-off at action second zero, or at the stated `release` over
   * the parts beneath, and uses the default shape instants, one fifth into
   * the flight and one fifth before touchdown. Use its duration to time
   * `rotate` from equivalent take-off geometry: over a take-off part, measure
   * at that part's release, where `rotate` starts, since the push moves the
   * hips the flight leaves from.
   *
   * @param context The occurrence's context.
   * @param props The turns, shape, velocity, landing and release.
   * @returns The measure, or why it cannot be taken: `parameter` on `somersaults`
   *   or `twists` beyond the flight's time or on a `release` before the
   *   action, or `reach` on `land` off its path.
   */
  export function measureRotate(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFlight.IMeasureRotate,
  ): IAutoMovieMotionHumanFlight.IRotateMeasure {
    return flightMeasureRotate(context, props);
  }

  /**
   * Prepare a fall through air, with optional canopy inflation.
   *
   * Start at the root beneath `start`. Add the elapsed seconds from
   * `measureFall` to `start` for `open` and `end`, using the same exit geometry.
   * `open` is required with a canopy and omitted otherwise. Read `land` at
   * `start` as a fixed frame. The root follows gravity and quadratic drag
   * until it reaches the landing height. Drag area interpolates linearly from
   * the body's to the canopy's over `canopy.inflation` seconds.
   *
   * Whole-body keys shape the rotation and joints from the exit posture.
   * Key yaw is relative to the exit heading. Lift offsets the displayed root
   * by the given share of stature without changing the measured path. The
   * last shape holds through touchdown.
   *
   * Emits `opened` at the start of inflation and `inflated` at full inflation
   * with a canopy, and `touchdown` at `end`. The part ends `airborne` with no
   * contact window. Compose `land` for ground support. Skill and seed leave
   * the trajectory unchanged.
   *
   * @param context The occurrence's context.
   * @param props The named instants, exit velocity, drag areas in m², landing
   *   frame and optional shape keys in strictly increasing order.
   * @returns The prepared fall or findings with its usable prefix. The
   *   placement can refuse mismatched cues, out-of-window keys or motion
   *   that exceeds the film's finest key spacing.
   */
  export function fall<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFlight.IFall<Instant>,
  ): ReturnType<typeof flightFall<Instant>> {
    return flightFall<Instant>(context, props);
  }

  /**
   * Prepare a fall before timing its opening and touchdown cues.
   *
   * Read the displayed root and landing frame once at `start`. Use the
   * measured seconds for the phase clock, then place the same trajectory
   * with its posture keys. Placement keeps the prepared exit second and
   * fits the displayed curve without preparing the drag response again.
   *
   * @param context The occurrence's context.
   * @param props The exit velocity, drag, canopy and landing frame.
   * @param start The exit second on the action clock. Defaults to zero.
   * @returns The elapsed measures and the placement command, or findings with
   *   any usable fall. Placement reports its cue and key findings.
   */
  export function prepareFall(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFlight.IMeasureFall,
    start: number = 0,
  ): ReturnType<typeof flightPrepareFall> {
    return flightPrepareFall(context, props, start);
  }

  /**
   * Measure opening and touchdown from the exit, in seconds.
   *
   * The displayed entry root is the exit. A `land` frame is fixed at action
   * second zero and must lie on the root path within the site tolerance. With
   * no frame the landing is the horizontal world plane at `y = 0`. Exit
   * velocity defaults to zero. Use the measured seconds to time `fall`.
   *
   * For body mass `m`, standard gravity `g` and standard air density `ρ`,
   * the free-fall terminal speed is `sqrt(2 m g / (ρ drag))`. The landing
   * speed is the magnitude of the velocity at touchdown. `open` equals
   * touchdown without a canopy. Skill and seed leave the measure unchanged.
   * The drag area and height trigger follow RocketPy `9bd6ad3`, with the
   * finite inflation ramp from NASA CPAS (2011), equation 2.
   *
   * @param context The occurrence's context.
   * @param props The drag, canopy and landing.
   * @returns The measure, or `parameter` for nonpositive drag, height or
   *   inflation, opening at or above the exit, or insufficient height to
   *   inflate. A landing at or above the exit or off the path returns `reach`
   *   on `land`.
   */
  export function measureFall(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFlight.IMeasureFall,
  ): IAutoMovieMotionHumanFlight.IFallMeasure {
    return flightMeasureFall(context, props);
  }

  /**
   * Measure the first taut and lowest instants of the virtual cord from rest.
   *
   * Measure seconds from the displayed root at action second zero. If the
   * root only approaches equilibrium, `lowest` is infinite and `drop` is the
   * limiting distance from the anchor. Skill and seed leave this unchanged.
   *
   * @param context The occurrence's context.
   * @param props The anchor and the cord.
   * @returns The measure or a typed refusal for the cord parameters, an
   *   off-axis start, or a path below the scene floor.
   */
  export function measureTether(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFlight.IMeasureTether,
  ): IAutoMovieMotionHumanFlight.ITetherMeasure {
    return flightMeasureTether(context, props);
  }

  /**
   * Animate a velocity-only launch and absorb a simultaneous two-foot landing.
   *
   * Carries the entry shape along a non-spinning ballistic arc. The displayed
   * soles meet the horizontal world plane at `time`. At contact it transfers
   * to the same compression and rise as `land`. Emits `launched` and `landed`
   * and ends `standing` with both feet planted.
   *
   * @param context The occurrence's context.
   * @param props The phases, launch, instants, landing part, surface and postures.
   * @returns The impact or findings for a launch with spin, an impulse,
   *   a non-foot contact, airborne shape keys, or an infeasible landing.
   */
  export function impact<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFlight.IImpact<Instant>,
  ): ReturnType<typeof prepareHumanFlightImpact> {
    return prepareHumanFlightImpact(context, props, arc);
  }

  /**
   * Leave a moving support at its own velocity, fly and land standing.
   *
   * Add `measureLeap`'s duration to `start` for the touchdown cue. The root
   * inherits the carrying site's point velocity and adds the push in the
   * seat frame. The legs unfold into simultaneous footprints on the world
   * floor, then absorb the landing and rise. Emits `left`, `touchdown` and
   * `stood`. It ends `standing`.
   *
   * @param context The occurrence's context.
   * @param props The phases, seat, push and instants.
   * @returns The leap or findings for an unmatched seated support,
   *   infeasible floor crossing, mismatched touchdown cue or short rise.
   */
  export function leap<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFlight.ILeap<Instant>,
  ): ReturnType<typeof prepareHumanFlightLeap> {
    return prepareHumanFlightLeap(context, props);
  }

  /**
   * Read a leap's flight seconds, its release velocity and its landing point.
   *
   * Reads the seated support at the named action second and includes the
   * site's linear velocity and the root's orbital velocity about the site.
   * The landing point is between the footprints on the world floor.
   *
   * @param context The occurrence's context.
   * @param props The seat, the second it is left and the push.
   * @returns The measure or a typed refusal for an unmatched seat, a time before
   *   entry, or a release without a descending floor crossing.
   */
  export function measureLeap(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFlight.IMeasureLeap,
  ): IAutoMovieMotionHumanFlight.ILeapMeasure {
    return measureHumanFlightLeap(context, props);
  }

  /**
   * Animate a vertical fall and rebound on a virtual elastic cord.
   *
   * Freeze the anchor at `start`, directly over the displayed root. The root
   * free-falls while the cord is slack and follows a damped spring while the
   * cord pulls. The motion publishes the first `taut`, `lowest` and `rebound`
   * cues that occur in its window. It holds the entry attitude and ends
   * `airborne` without a contact window.
   *
   * @param context The occurrence's context.
   * @param props The phases, anchor, cord, window and velocity.
   * @returns The tethered motion or findings for an off-axis start or velocity,
   *   a nonpositive length or stiffness, an invalid damping ratio or a path
   *   below the scene floor.
   */
  export function tether<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanFlight.ITether<Instant>,
  ): ReturnType<typeof prepareHumanFlightTetherPrepare<Instant>> {
    return prepareHumanFlightTetherPrepare(context, props);
  }
}
