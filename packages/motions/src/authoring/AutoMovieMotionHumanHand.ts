import type {
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanHandVoiced,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPosture,
  IAutoMovieQuaternion,
} from "@automovie/interface";

import { prepare as humanTypingPassagePrepare } from "../internal/device-touch/human-typing-passage/prepare";
import { prepareHumanSeparatingZip } from "../internal/fastening/prepareHumanSeparatingZip";
import { prepareHumanHandSequence } from "../internal/gesture-vocabulary/phrases/prepareHumanHandSequence";
import { handChord } from "../internal/hand/handChord";
import { handClose } from "../internal/hand/handClose";
import { handDriveHeld } from "../internal/hand/handDriveHeld";
import { handFacing } from "../internal/hand/handFacing";
import { handFingering } from "../internal/hand/handFingering";
import { handMeasureType } from "../internal/hand/handMeasureType";
import { handMeasureVoice } from "../internal/hand/handMeasureVoice";
import { handPalmSupport } from "../internal/hand/handPalmSupport";
import { handPrepareBlend } from "../internal/hand/handPrepareBlend";
import { handPreparePressShape } from "../internal/hand/handPreparePressShape";
import { handPreparePressWrist } from "../internal/hand/handPreparePressWrist";
import { handPress } from "../internal/hand/handPress";
import { handPressFacing } from "../internal/hand/handPressFacing";
import { handShape } from "../internal/hand/handShape";
import { handType } from "../internal/hand/handType";
import { prepareHumanHandFasten } from "../internal/prepared-tracks/prepareHumanHandFasten";
import { prepareHumanHandVoice } from "../internal/prepared-tracks/prepareHumanHandVoice";

/**
 * The hand's shapes and its digits: a named shape held over a window, the
 * digits closed on a solid (solved, never authored), an opposed pinch, a digit
 * pressing a key, the digits assigned to a sequence, and the hand's rotation
 * from a named facing.
 *
 * Closure curls the grip kind's digits proximal to distal until each phalanx
 * first touches the object (Miller and Allen 2004), the four fingers before the
 * thumb in a power grip (Napier 1956); the phalanges are the body's own digit
 * colliders.
 */
export namespace AutoMovieMotionHumanHand {
  /**
   * Read a named prop affordance's material face for an open palm.
   *
   * A flat surface presents its authored face. A round handle or bar
   * presents its cylindrical wall, one radius from the axis along the
   * requested outward normal. This is the tangent plane construction
   * in Godot's MIT-licensed `Geometry3D::build_cylinder_planes`, with the
   * normal read in the affordance's own frame. The result keeps the
   * named site for the bearing window and the site's occupancy.
   *
   * @param context The occurrence at its entry.
   * @param props The material affordance and requested world normal.
   * @returns The material frame and aiming width in metres, or an
   * `affordance` finding for a face that cannot receive the load.
   */
  export function palmSupport(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanHand.IPalmSupport,
  ): ReturnType<typeof handPalmSupport> {
    return handPalmSupport(context, props);
  }

  /**
   * Prepare blending two sets of joint angles linearly, axis by axis.
   *
   * Use it to key a hand between two shapes or two digit postures, such as a
   * hand half open from a fist to a flat palm; a bone one set leaves out reads
   * as 0° there. The blend is `from + (to - from) * ratio` on every axis of
   * every bone either set names, with no clamp and no time profile: read it at
   * a key's ratio and let the key curve carry it between keys. For a joint
   * with several rotation axes moving far, blend its rotation instead. No
   * refusal; skill and seed change nothing here.
   *
   * Modeled on Unity `HumanPose` muscle blending, linear per axis.
   *
   * @param from The first set, clinical degrees by bone.
   * @param to The second set, clinical degrees by bone.
   * @returns The reader, of the ratio of the way, 0 at `from` and 1 at `to`:
   *   the blend, a fresh record.
   */
  export function prepareBlend(
    from: Readonly<IAutoMovieMotionHumanPosture["joints"]>,
    to: Readonly<IAutoMovieMotionHumanPosture["joints"]>,
  ): (ratio: number) => IAutoMovieMotionHumanPosture["joints"] {
    return handPrepareBlend(from, to);
  }

  /**
   * Type text on a keyboard prop with the index fingertips.
   *
   * Supply US QWERTY letters and spaces. Letter case does not change the key.
   * By default each key goes to the index finger on its side, with the right
   * index on the space bar. Name one hand to have it press every key.
   *
   * The prop needs `homeRow` and `keys` affordances. Set it near elbow height,
   * within reach, with the typist on its +Z side. Its frame is read at `start`.
   *
   * Allow the full duration from `measureType` after the named start,
   * including any pause. Events `press1` through `pressN` mark each key's
   * full 4 mm depression. By default the selected arm and digit joints
   * override the base from the named start through the measured passage.
   * Use `placement: "base"` to carry its supports with the typing passage.
   *
   * Modeled on Drake `KinematicTrajectoryOptimization::AddPathPositionConstraint`
   * (`planning/trajectory_optimization/kinematic_trajectory_optimization.h` at
   * a09e1934c7efe9350ce61edb978375f6c9386862), keyed per stroke.
   *
   * @param context The occurrence's context.
   * @param props The keyboard, text, clock and optional hand, pause and placement.
   * @returns The prepared part on the action clock, or `affordance` on `keyboard` for
   *   missing key sites, a narrow field or an obstructing cover. `reach` on
   *   `keyboard` when its home row is out of reach or too high or low.
   *   `parameter` on `text` for empty text or a character with no key, on
   *   `pauseAfter.key` or `pauseAfter.seconds` for an invalid pause, or on
   *   `typing.end` when the passage exceeds the phases.
   */
  export function type<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanHand.IType<Instant>,
  ): ReturnType<typeof handType<Instant>> {
    return handType<Instant>(context, props);
  }

  /**
   * Prepare a keyboard passage once for a caller that uses its natural length.
   *
   * Resolves the keyboard and the characters before fitting the selected hands.
   * The returned part carries the typing clock's events and variation draw.
   * It retains planted feet or the seat unless `placement: "overlay"` is set.
   *
   * @param context The body, entry posture, keyboard reader and draws.
   * @param props The keyboard and text, including an optional pause and hand.
   * @returns The passage's duration and prepared part.
   */
  export function prepareTyping(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanHand.IPrepareTyping,
  ): ReturnType<typeof humanTypingPassagePrepare> {
    return humanTypingPassagePrepare(context, props);
  }

  /**
   * Move one hand's digits through keys: texting thumbs, turned pages, dealt
   * cards, knitting, braids, sign language or a coin worked between the fingers.
   *
   * Use it when the digits' order and contacts are the act. Use `shape` for one
   * held shape, `press` or `chord` for straight key presses, `type` for text,
   * `voice` for an instrument and `close` for a grip. The arm stays the caller's
   * `AutoMovieMotionHumanReach.arm`.
   *
   * An omitted digit keeps its last angles. Contacts fit the digit's point and
   * opposing normal at the key. A hold keeps those angles through the next key
   * in a stationary wrist and target frame, or on a frame carried by the same
   * hand. Use `hold: false` for a touch that immediately releases. A `stop`
   * zeros the key's tangent. Preparation checks cross-digit clearance over
   * the resulting curves.
   *
   * Result: the hand's digit channels over the keys, a contact window per held
   * contact, and each key's `event`. It reports the default `contact.touch`.
   *
   * Skill and seed change nothing: the keys are exact.
   *
   * Fits multiple digit goals at authored keys as in ElKoura and Singh,
   * "Handrix: Animating the Human Hand" (2003), section 5.2.1. The engine's
   * prepared key curves sample the fitted joint angles.
   *
   * @param context The occurrence's context.
   * @param props The hand, its keys, and what it holds meanwhile.
   * @returns The part or `parameter` for unordered keys,
   *   duplicate digits, or unsupported contact freedom. `reach` when a digit
   *   cannot meet a target, keep a hold or clear another digit over the span.
   *   `affordance` when the named prop is absent from that hand's entry hold.
   * @see https://www.dgp.toronto.edu/papers/gelkoura_SCA2003.pdf
   */
  export function sequence<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanHand.ISequence<Instant>,
  ): ReturnType<typeof prepareHumanHandSequence> {
    return prepareHumanHandSequence(context, props);
  }

  /**
   * Pass a button through its opening or draw a zip by its pull.
   *
   * Use it for both the closing and the opening of a garment's fastener. Use
   * `AutoMovieMotionHumanGrip.drive` for a handle, and `sequence` for knots and
   * laces.
   *
   * Use a fixed rigid prop with an independent slider. A zip's two sites must
   * ride that slider, with +Y pointing outward along the line between them.
   * Zips use the lower stop to close and the upper stop to open. Supply
   * `fastener.travel` to set an absolute endpoint in metres.
   *
   * For a button, bind its outward working face and spherical collider to the
   * slider. Its stationary circular aperture's +Y points toward the hand.
   * The upper stop places the sphere on the +Y side and the lower stop on
   * the other side. The sphere's projection must fit the aperture along the
   * stroke within the film's rigid penetration tolerance.
   *
   * An already edge-on flat button uses `fastener.opposite`. Name the two
   * broad face centres on a slider-owned box, with local Y the thinnest axis.
   * Both faces ride that slider and name the same box as `materialPart`.
   * Use a stationary `aperture` on the placket's material, with +Z toward
   * the hand. The box's full projected stroke must fit its width and height
   * within the rigid tolerance. The stops put the whole box on opposite sides.
   *
   * For a turning flat button, `fastener.turn` names the hinge carrying both
   * faces and the box. The hinge rides the slider. The displayed hinge angle
   * and slider travel advance together to their specified stops. Preparation
   * certifies aperture clearance over the continuous rigid stroke.
   *
   * The thumb and index close at `time` and follow the slider through
   * `holdEnd`. If supplied, `steady` gives the other hand a stationary site
   * to brace. Supplying `end` releases both hands at `holdEnd` and returns
   * them by `end`. Omitting it holds the final contacts through the phases.
   *
   * The part includes the drives, hand tracks and contact windows, `pinched`
   * and `fastened` events, and the `contact.touch` and `reach.margin` defaults.
   * Skill and seed do not vary the pinch or slider trajectory.
   *
   * @param context The occurrence's context.
   * @param props The hand, the fastener, its direction and the instants.
   * @returns The part or findings, including `affordance` on `fastener.button`,
   *   `fastener.opening`, `fastener.pull`, `fastener.articulation` or `steady`
   *   for incompatible geometry or facing. `reach` on `fastener` when the
   *   hand cannot make the pinch or reach the stroke. `parameter` on `at`
   *   for unordered instants, `fastener.travel` for travel past a stop, or
   *   `fastener.turn` for angles past the hinge's stops.
   * @see https://moveit.picknik.ai/main/api/html/cartesian__interpolator_8cpp_source.html
   */
  export function fasten<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanHand.IFasten<Instant>,
  ): ReturnType<typeof prepareHumanHandFasten<Instant>> {
    return prepareHumanHandFasten(context, props);
  }

  /**
   * Work a straight one-way separating zipper on a fixed rigid fixture.
   *
   * The pin and pull lanes each have their own slider and opposed pinch faces.
   * Closing seats the pin in the circular guide before the other hand draws
   * the pull. Opening returns the pull to its dock before withdrawing the pin.
   * Both hands keep their fitted pinch through the end of the action.
   *
   * @param context The occurrence with both hands free and the fixture placed.
   * @param props The two sliders, the retainer guide and the ordered clock.
   * @returns The completed slider drives and pinch contacts, with findings for
   *   unordered times, occupied hands, geometry, entry state or reach.
   * @see https://www.ykkkorea.com/eng/support/caution/3cf
   */
  export function separatingZip<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanHand.ISeparatingZip<Instant>,
  ): ReturnType<typeof prepareHumanSeparatingZip<Instant>> {
    return prepareHumanSeparatingZip(context, props);
  }

  /**
   * Play a score on independently supported keys or strings.
   *
   * Add passage seconds to `time`, with approach room after `start`. A key's
   * `keyTiming` sets first touch at rest and return to rest. It bottoms at the
   * note's onset and begins to rise at onset plus duration. `fretTiming` can
   * select a string, stop it before onset and give an exact sounding second.
   * Named fret bars set the stopping points. Other fingerboards use equal
   * temperament along the declared string axis. Open strings need no stopping
   * digit. Use `sound: "none"` when a separate part sounds the fretted notes.
   *
   * A fretted pluck uses the opposite hand. A strum uses its index, starting
   * on the beat and following the string declaration order by default. An
   * explicitly timed strum needs a crossing for every sounding string, in one
   * direction. A `strums` entry names the shared note onset and sets the hover
   * keys strictly before its first crossing and after its last crossing. An
   * envelope fits inside the hands' movement window and leaves its sounding
   * finger time to move between strums.
   *
   * Returns arm and digit tracks, digit contact windows, drives for keys with
   * travel affordances, and `note1` through `noteN` at the score onsets or the
   * authored sounding seconds. Explicit keys emit `keyAttackN`, `keyDownN`,
   * `keyReleaseN` and `keyUpN`. Earlier fretting emits `fretN`. Explicit strum
   * envelopes emit `strumStartN` and `strumEndN` in envelope input order. The
   * wrist stays over the instrument unless `end` brings it back.
   * Skill and seed leave the score clock and assignments exact.
   *
   * @see https://www.dgp.toronto.edu/papers/gelkoura_SCA2003.pdf
   * @see https://doi.org/10.3389/fcomp.2019.00008
   *
   * @param context The occurrence's context.
   * @param props The instrument, its notes, the hands and the instants.
   * @returns The part or the same input findings as
   *   `measureVoice`, plus `parameter` when a stroke has no interval or exceeds
   *   the phases, `affordance` for an instrument held by its player and `reach`
   *   for a missed contact or an uncertified cross-digit clearance.
   */
  export function voice<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanHand.IVoice<Instant>,
  ): ReturnType<typeof prepareHumanHandVoice<Instant>> {
    return prepareHumanHandVoice(context, props);
  }

  /**
   * Read how notes are played without playing them: each note's hand, digit and
   * site, its fret on a fingerboard, and the passage's seconds.
   *
   * Supply MIDI notes in onset order. The stock upright uses `key1` to
   * `key88` for MIDI 21 to 108. Other keys use `key<MIDI>` and open strings
   * use `string<MIDI>`. Fretted strings supply their sites, open pitches and
   * affordance lengths. Named hands, digits and strings constrain assignment.
   * Occupancy begins at the authored attack or stop if supplied, and reserves
   * a key through its return. Concurrent contacts use distinct sites and
   * digits. Leave time for a released digit to move before reuse. Frets minimize the
   * simultaneous fret spans before transition cost. Keys use the practical
   * spans from Parncutt et al. (1997), Appendix. Of equal scores prefer the
   * hands closer to their sites at entry.
   * Duration runs from the first onset to the last release or key return.
   * The end reads that boundary from the score's origin, including any
   * initial rest. Leave room around it for the approach and recovery.
   * `voice` also checks placed contacts and strum envelopes.
   *
   * @see https://www.ece.uvic.ca/~peterd/papers/PDL_paperICMC2004_ver9.PDF
   *
   * @param context The occurrence's context.
   * @param props The instrument, its notes and the hands that play.
   * @returns The voicing, or why there is none. `affordance` (axis
   *   `instrument.prop`) for a missing key or string site. `parameter` (axis
   *   `notes[i].pitch`) for a pitch the instrument lacks. `reach` (axis
   *   `notes[i]`) when no simultaneous assignment survives.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The hand and site are reported in score order.
   * @evidence contracts/development/implementation.md#principled-implementation The assignments follow the declared notes, sites and occupancy.
   * @evidence contracts/development/implementation.md#efficient-algorithms The measurement collects the release boundary along with the voicing.
   */
  export function measureVoice(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanHand.IMeasureVoice,
  ): IAutoMovieResult<IAutoMovieMotionHumanHandVoiced, IAutoMovieMotionError, null> {
    return handMeasureVoice(context, props);
  }

  /**
   * Read how long typing a text takes for this performer: each keystroke's
   * second since the typing starts, from the performer's skill.
   *
   * The first key is pressed 0.3 s after the start (provisional), and each
   * next after the interval between keystrokes of everyday typists, 60 / (34 *
   * 5) s for a novice to 60 / (79 * 5) s for an elite (Feit, Weir and Oulasvirta
   * 2016, How We Type, figure 3), scattered per key by the performer's seeded
   * draws, so the same seed gives the same times. An authored pause extends
   * the interval after its selected key.
   *
   * Modeled on Unity `AnimationCurve` keys at the keystroke times.
   *
   * @param context The occurrence's context.
   * @param props The text and optional pause.
   * @returns The keystroke times and total duration, or a finding for an invalid pause.
   */
  export function measureType(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanHand.IMeasureType,
  ): ReturnType<typeof handMeasureType> {
    return handMeasureType(context, props);
  }

  /**
   * Holds the fingers in a named shape (a fist, a flat palm, a point) over a
   * window, blended in and out.
   *
   * Use it for a hand whose fingers take a posture of their own, touching
   * nothing: a gesture, a ready hand before a grasp, a fist. For digits closed
   * on a prop or a body, use `close`, which solves the angles against the
   * site's solids.
   *
   * Inputs:
   *
   * - `shape`: `relaxed` (the hand at rest, every finger joint partly flexed),
   *   `flat` (every finger straight), `point` (the index straight, the others
   *   curled), `fist`, or `bridge` (a sprinter's set hand on its fingertips).
   * - `curl`: degrees of flexion added to every joint of the four fingers over
   *   the shape, the thumb unchanged; 0 when absent. A joint the curl takes
   *   past its range ends at the range, as the pose's range clamp holds every
   *   joint.
   * - `start` and `end` are instants of `phases`. The shape rises from the posture
   *   before the part over the window's first tenth, holds, and
   *   falls back over its last tenth. Without `end` it rises over a
   *   tenth of the time to the action's end and is held to that end.
   *
   * Each joint is blended the way it moves: a ball joint as a rotation on the
   * shorter arc, a hinge angle by angle. The weight is the phases' minimum-jerk
   * influence (Flash and Hogan 1985); the shape's angles follow Jeannerod 1984,
   * where a hand's pre-shape is a posture of the fingers themselves.
   *
   * Result: one joint track per digit bone of the shape, its angles held and
   * its weight keyed at the window's ends and ramps, from `start` to `end`. No
   * event, slot claim or default. Skill and seed change nothing.
   *
   * @param context The occurrence's context.
   * @param props The phases, the hand, the shape, the curl and the window.
   * @returns The part, or a timing finding when the named end does not follow the start.
   */
  export function shape<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanHand.IShaping<Instant>,
  ): ReturnType<typeof handShape<Instant>> {
    return handShape<Instant>(context, props);
  }

  /**
   * Closes the hand's digits on a site at an instant, holds them, and opens
   * them again: on a prop, on another performer, or on the performer's own
   * body.
   *
   * Use it in a law whose hand another part already brings to the site (a grip,
   * a reach): the hand arrives, the digits close on the solids there, hold
   * through the carry, the hold or the use, and open at a release (a handle, a
   * partner's wrist in a handshake, one's own forearm). For a posture
   * touching nothing, use `shape`.
   *
   * Inputs:
   *
   * - `target`: the site, `{ type: "site", entity, site }`. With `entity` a prop,
   *   the digits close on every solid of that prop where it is at that second.
   *   With `entity` another performer, they close on that performer's body
   *   colliders as displayed then. With `entity` absent (or the performer
   *   itself), they close on the performer's own colliders on the posture so
   *   far, the closing hand and its forearm left out.
   * - `grip`: the grip kind (`power`, `lateral`, `two-hand`, `hook`, `precision`,
   *   each closing its own digits: `power`, `lateral` and `two-hand` the four
   *   fingers then the thumb, `hook` the four fingers, `precision` the thumb,
   *   the index and the middle finger); a prop site's affordance's own grip
   *   when absent, else `power`.
   * - `at`: the instant the digits are closed. They start closing the defaults
   *   key `grip.closure` (seconds) earlier, or at the action's start if that is
   *   sooner.
   * - `until`: the instant they start to open, over the defaults key `grip.open`
   *   (seconds); held to the action's end when absent.
   * - `open`: the hand's aperture before the closure: from `open.from` the
   *   digits leave their angles for `open.shape`'s (`flat` when absent),
   *   peaking at the defaults key `grip.preshapePeak`'s share of the way to
   *   `at`, then close on the site by `at`, each digit within 900°/s, so a
   *   hand arriving on an arm or a handle opens over it rather than closing
   *   into it (the reach-to-grasp aperture, Jeannerod 1984). Absent, the
   *   digits close from where they are.
   *
   * The closed angles are solved once. For an own-body site, the wrist and
   * colliders are read from the same posed skeleton at closure, with the parts
   * supplied by `AutoMovieMotionHumanAuthoring.over` applied to the entry.
   * For an external site, the wrist uses the arm's goal beneath at closure
   * or the entry wrist when absent. Each phalanx curls until it first touches
   * the solids, starting from its entry angles.
   *
   * The digits blend from the posture beneath to the closed angles and back,
   * joint by joint, by a minimum-jerk weight. An aperture takes over the
   * digits from its start until the opening begins.
   *
   * Result: one joint track per closing digit bone, keyed at the aperture's
   * start and peak (with `open`) and at the closure, from the start of closing
   * to the end of opening; the events `gripClosed` at `at` and `gripOpen` at
   * `until`; the defaults it read (`grip.closure`, `grip.open`,
   * `grip.preshapePeak`). Skill and seed change nothing.
   *
   * Source: the closure is Miller and Allen's auto-grasp stopping rule (2004,
   * IEEE Robot. Autom. Mag. 11(4):110), the fingers before the thumb (Napier
   * 1956).
   *
   * @param context The occurrence's context.
   * @param props The phases, the hand, the site, the grip kind and the window.
   * @param approach Fit the aperture and closure to one speed-bounded reach.
   * @returns The part, or `affordance` on `target` for a prop
   *   with no solid: give the prop its shapes, or hold a hand shape with
   *   `shape`; `parameter` on `open.from` for an aperture that starts no
   *   earlier than the closure (fix: open at an earlier instant), and on `at`
   *   for an aperture too short to open and close within 900°/s, with the
   *   earliest closing instant (fix: allow more time before closing).
   * @throws {Error} When `entity` names neither a prop nor a performer of the
   *   performance.
   */
  export function close<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanHand.IClose<Instant>,
    approach?: IAutoMovieMotionHumanHand.IAperture,
  ): ReturnType<typeof handClose<Instant>> {
    return handClose<Instant>(context, props, approach);
  }

  /**
   * Turns a named hand orientation (where the fingers point, where the palm
   * faces) into the hand's rotation from its rest.
   *
   * Use it when a law needs a hand rotation to pass as a goal's or a frame
   * target's rotation, instead of building a quaternion: "fingers ahead, palm
   * down" for a hand laid on a table, "fingers up, palm forward" for a stop
   * sign. For a hand whose rotation follows a prop's site, take the rotation
   * from that site's frame instead.
   *
   * Inputs: `facing.fingers` and `facing.palm`, each a direction
   * (`IAutoMovieMotionHumanHand.Direction`): an axis name (`out`, away from the
   * midline on this hand's side, `in`, `up`, `down`, `forward`, `back`), a
   * share of the way between two axes, or explicit `out`/`up`/`forward`
   * components with their source. They are read with the performer facing +Z
   * (+X its left, +Y up), so one facing serves both hands; compose the
   * performer's heading yaw on the result. The palm's direction is made square
   * to the fingers' (its component along them is removed), so a palm named only
   * roughly across the fingers still gives one rotation.
   *
   * Result: the rotation from the hand's rest (left fingers +X, right fingers
   * −X, both palms −Y), the form an arm goal's `rotation` takes. Pure; skill
   * and seed change nothing.
   *
   * @param props The hand and the facing.
   * @returns The rotation from rest in the floor frame, or a `parameter`
   *   finding on `facing` with no rotation where the
   *   fingers and the palm are named along one line: name a palm direction
   *   across the fingers'.
   */
  export function facing(
    props: IAutoMovieMotionHumanHand.IFacingProps,
  ): ReturnType<typeof handFacing> {
    return handFacing(props);
  }

  /**
   * The rotation one hand keeps while it presses a row of sites: the fingers
   * toward the site from the body's root, laid across the site's normal, and
   * the palm against the normal.
   *
   * Use it before `preparePressWrist`, with the hand's first site, so every press of
   * the row is made under one attitude of the hand. Where the directions are
   * named by the performer's axes instead, use `facing`. A site straight along
   * its own normal from the root turns the fingers to +Z. Skill and seed change
   * nothing. No refusal.
   *
   * @param props The hand, the root and the site.
   * @returns The rotation from the hand's rest, world.
   */
  export function pressFacing(
    props: IAutoMovieMotionHumanHand.IPressFacing,
  ): IAutoMovieQuaternion {
    return handPressFacing(props);
  }

  /**
   * Prepares where the wrist stands for a press: the hand turned as given, the pressing
   * digit straight, its surface over the site at the hover height and advanced
   * along the digit by what its swing down to the site's bottom shortens its
   * reach.
   *
   * Use it to place the arm's goal over a key at each press of a run.
   *
   * A straight digit of length r from its first joint, swung down by the hover
   * height and the key's travel d, reaches sqrt(r² − d²) ahead of that joint,
   * not r, so the knuckle advances along the digit by what the chord loses; an
   * oblique digit also drops along its own axis by d times its slope to the
   * site's normal. The straight digits are measured once and a press is one
   * closed form. Skill and seed change nothing.
   *
   * @param body The performer.
   * @param props The hand, the rotation it keeps and the hover height.
   * @returns The reader, of the digit, the site's point and normal and the key's
   *   travel: the wrist's point, world metres.
   *   Returns a `parameter` finding on `digit` for a digit
   *   the rig lacks, with those it has: press with a digit the hand has.
   */
  export function preparePressWrist(
    body: IAutoMovieMotionHumanBody,
    props: IAutoMovieMotionHumanHand.IPressWrist,
  ): ReturnType<typeof handPreparePressWrist> {
    return handPreparePressWrist(body, props);
  }

  /**
   * Prepares the hand's shape while one digit presses: that digit straight, as the flat
   * hand holds it, and every other digit in the first of relaxed, flat and
   * curled that clears the pressed plane by the hover height.
   *
   * Use it with `press`, whose digit fit takes the straight digit down. For a
   * shape held over a window, use `shape`.
   *
   * A digit no shape clears takes the shape that clears most, with a goal on
   * the hand that lifts its tip to the hover height. Each digit is measured once
   * in each shape. Skill and seed change nothing. No refusal.
   *
   * @param body The performer.
   * @param props The hand and the hover height.
   * @returns The reader, of the digit, the wrist and the site's point and
   *   normal: the digits' angles and lifting goals.
   */
  export function preparePressShape(
    body: IAutoMovieMotionHumanBody,
    props: IAutoMovieMotionHumanHand.IPressShape,
  ): (
    press: IAutoMovieMotionHumanHand.IShapedPress,
  ) => IAutoMovieMotionHumanHand.IPressShaped {
    return handPreparePressShape(body, props);
  }

  /**
   * Presses one fingertip down on a key or a button and lets it back up, while
   * the arm holds the hand over it.
   *
   * Use it for a key, a button, a string or a switch pressed by one digit, in a
   * law whose arm part keeps the hand hovering over the target (a reach, a
   * hold). For a whole hand pushing a surface, move the arm with a reach
   * instead; for which digit plays which note of a sequence, use `fingering`
   * first.
   *
   * Inputs:
   *
   * - `digit`: the pressing surface, a digit's tip or pad (`indexTip`,
   *   `thumbPad`, ...).
   * - `target`: the key's frame, read at every second; its origin on the key's
   *   top and its +Y out of the key, so the digit faces against +Y.
   * - `travel`: how far the key goes down, metres, positive.
   * - `from`, `at`, `until`, `to`: the instants the tip, resting on the key,
   *   starts down; is fully down; starts to lift; and is back up. With `until`
   *   absent the key is held down for the defaults key `press.hold` (a
   *   keypress's measured duration, key down to key up); with `to` absent the
   *   lift takes as long as the descent did.
   *
   * The digit's surface is asked onto the key's point lowered by the travel
   * times a minimum-jerk depth (Flash and Hogan 1985), facing against the key's
   * +Y. The digit is fitted once at each of `from`, `at`, the lift and `to`,
   * from where the arm's goal beneath holds the hand there
   * (`AutoMovieMotionHumanAuthoring.over`; the entry pose's hand when none).
   *
   * - `drive`: the articulation of the target's prop the press moves on its
   *   straight depth from the entry value to its declared `travel` and back.
   *   Use {@link driveHeld} when a digit follows a joint on a held prop.
   *
   * Result: one joint track per bone of the digit from `from` to `to`, keyed
   * at the four instants; with `drive`, the articulation's drive keyed there
   * too; the events `pressed` at `at` and `lifted` when the lift starts;
   * `press.hold` reported when it was read. Skill and seed change nothing.
   *
   * @param context The occurrence's context.
   * @param props The phases, the hand, the digit, the target, the travel and
   *   the instants.
   * @returns The part or `parameter` on `at` where it is not
   *   after `from`: name the fully-down instant after the start. `parameter` on
   *   `travel` for a travel that is not positive: give the key's travel in
   *   metres. With `drive`, `parameter` on `target` for a target that is not a
   *   prop's site: press a site of that prop; `affordance` on `drive` for an
   *   articulation the prop does not declare with a travel: name one it does.
   */
  export function press<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanHand.IPress<Instant>,
  ): ReturnType<typeof handPress<Instant>> {
    return handPress<Instant>(context, props);
  }

  /**
   * Drives the hinge or slider of a held prop with the pad of one digit. Use it
   * for a lever, a trigger or a scissor grip already in the holding hand. Use
   * {@link press} for a straight press on a separate surface or
   * `AutoMovieMotionHumanGrip.drive` for an operation with the other arm.
   *
   * `prop` is already gripped by `side`. Stage the named `by.digit` on
   * `by.site` with that grip. The site must ride the articulation. Its pad
   * follows the joint in the hand's frame, whether the wrist stays still or
   * moves during the act. The joint moves from its entry value at `from` to its
   * declared `travel` at `at`, holds to `until` and returns at `to`. The phases
   * name these instants in seconds with `from < at <= until < to`. Travel is in
   * degrees about the hinge's +Y or metres along a slider's +X.
   *
   * Result: one joint track per bone of the digit, its angles fitted once at
   * each of the four instants on the pad's place in the hand, and the
   * articulation's drive keyed there; the arm stays free. The moves follow
   * minimum jerk (Flash and Hogan 1985). Skill and seed keep the given
   * instants and travel.
   *
   * Refuses on `prop` if the hand does not have the prop. Take it first.
   * Refuses on `by.site` if the contact does not ride a hinge or a slider whose
   * travel is declared. Name the contact on the driven joint. Refuses on `at`
   * for an unordered window. Move the instants into the given order.
   *
   * @param context The occurrence's context.
   * @param props The prop, holding hand, digit and articulation's window.
   * @returns The part.
   */
  export function driveHeld<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanHand.IDriveHeld<Instant>,
  ): ReturnType<typeof handDriveHeld<Instant>> {
    return handDriveHeld<Instant>(context, props);
  }

  /**
   * Presses several fingertips of one hand down at once, each on its own key or
   * string, and lets them back up together: a chord on a keyboard, two strings
   * stopped on a fretboard.
   *
   * Use it where one hand holds two or more digits down over the same window,
   * in a law whose arm part keeps the hand over the keys (a reach). A single
   * digit is `press`; two hands are one `chord` each, since each hand's digits
   * are one finger channel.
   *
   * Inputs:
   *
   * - `keys`: at least one, each a different `digit` (a tip or a pad), its
   *   `target` (the key's frame, read at every second: its origin on the key's
   *   top, +Y out of the key) and its `travel` (how far that key goes down,
   *   metres, positive; a fretted string's depth to the fret).
   * - `start`, `time`, `holdEnd`, `end`: the common top, bottom, lift and
   *   return instants. Omit `holdEnd` for the default hold and `end` for a
   *   return that takes as long as the descent. Both stop at the phase end.
   *
   * Each digit's surface is asked onto its key's point lowered by its travel
   * times one minimum-jerk depth (Flash and Hogan 1985), facing against the
   * key's +Y, fitted at the four instants as `press` fits its digit.
   *
   * Result: one joint track per bone of every key's digit from `from` to
   * `end`, keyed at the stroke instants; the events `pressed` at `time` and
   * `lifted` when the lift starts; `press.hold` reported when it was read.
   * The digit points must meet `contact.point` at those instants. The joint
   * spans must certify clearance within `contact.touch`. Skill and seed change
   * nothing.
   *
   * @example
   *   // An E minor shape's two fretted strings, held by middle and ring.
   *   AutoMovieMotionHumanHand.chord(context, {
   *     phases,
   *     side: "left",
   *     start: "reach",
   *     time: "stop",
   *     holdEnd: "release",
   *     keys: [
   *       { digit: "middleTip", target: fret2String5, travel: 0.002 },
   *       { digit: "ringTip", target: fret2String4, travel: 0.002 },
   *     ],
   *   });
   *
   * @param context The occurrence's context.
   * @param props The phases, the hand, the keys and the instants.
   * @returns The part or `parameter` on `keys` for no key:
   *   name at least one. `parameter` on `keys[i].digit` for a digit two keys
   *   name: give each key its own digit. `parameter` on `keys[i].travel` for a
   *   travel that is not positive: give the key's travel in metres. `parameter`
   *   for out-of-order stroke instants. `reach` on `keys[i].target` for a
   *   missed point or on `keys` for overlapping digit colliders or uncertified
   *   clearance between keys.
   */
  export function chord<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanHand.IChord<Instant>,
  ): ReturnType<typeof handChord<Instant>> {
    return handChord<Instant>(context, props);
  }

  /**
   * Choose the digit for each piano note, keystroke or press on a prop.
   *
   * Use it before pressing: it says which hand and digit `press` each note or
   * key with. It is pure; it plans no motion. A piano passage is a single
   * melodic line for one hand; a chord, or a passage with a leap no two fingers
   * span, is split by the law into calls of its own. Typed text takes both
   * hands at once.
   *
   * Inputs, by `type`:
   *
   * - `piano`: `side`, the hand; `notes`, in time order, each with its `pitch` (a
   *   MIDI note number; its pitch class tells a black key from a white one).
   * - `typing`: `keystrokes`, in time order, each a lower-case character printed
   *   on a US QWERTY key, or " " for the space bar, and the instant it is
   *   struck.
   * - `sites`: `contacts`, presses on a prop's sites in time order, each
   *   with its digit and hand when the law fixes them; `side`, the hand for a
   *   contact that names none. A free contact takes the digit on the path that
   *   keeps the wrist's travel between one hand's consecutive presses least
   *   (ElKoura and Singh 2003, Handrix, SCA), read on the sites' frames at
   *   the action's start. Ties go to the smaller finger at the first differing
   *   contact. Free contacts choose among the hand's available fingertips.
   *
   * A piano fingering is the one of least difficulty under the twelve rules of
   * Parncutt, Sloboda, Clarke, Raekallio and Desain (1997, Music Perception
   * 14(4):341-382), ported whole with their spans (Table 1 and the appendix's
   * matrices) and every rule weighted 1: stretch, small and large span,
   * position-change count and size, weak finger, three-four-five,
   * three-to-four, four-on-black, thumb-on-black, five-on-black and
   * thumb-passing. Consecutive notes take different fingers; the left hand
   * reads the right hand's spans with each interval mirrored. Of equal
   * difficulties the smaller finger is taken, earliest first.
   *
   * A typing fingering is touch typing's (Feit, Weir and Oulasvirta 2016, CHI):
   * the fingers rest on `a s d f` and `j k l ;`, each striking the keyboard
   * column above and below its home key, the index fingers also the inner
   * column, the little fingers every key outward, a digit key the column of the
   * letter below and to its right, and the space bar the right thumb.
   *
   * Result: one assignment per input in order: its hand, its digit
   * (the finger's tip, `thumbTip` to `littleTip`) and, for typing, the finger's
   * home key. Skill and seed change nothing.
   *
   * @param context The occurrence's context.
   * @param props The passage, keystrokes or site contacts.
   * @returns One assignment per input, in order.
   * @throws {Error} `parameter` on `notes[i].pitch` for a
   *   note without a pitch: give every note its MIDI pitch. `parameter` on
   *   `notes`, with the leap's first note, where no two fingers span a leap
   *   within their practical span: split the passage at the leap. `parameter`
   *   on `keystrokes[i].key` for a key that is not one lower-case character of
   *   a US QWERTY key or the space bar: type a shifted character as its
   *   unshifted key. For sites, `parameter` on `digit` if the hand lacks a
   *   fixed digit or has no fingertip for a free contact.
   */
  export function fingering<Instant extends string>(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanHand.IFingering<Instant>,
  ): ReturnType<typeof handFingering<Instant>> {
    return handFingering<Instant>(context, props);
  }
}
