import type { IAutoMovieQuaternion } from "../geometry/IAutoMovieQuaternion";
import type { IAutoMovieRigidTransform } from "../geometry/IAutoMovieRigidTransform";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { AutoMovieGripKind } from "../model/AutoMovieGripKind";
import type { IAutoMovieCurlChainUntilContact } from "../pose/IAutoMovieCurlChainUntilContact";
import type {
  AutoMovieMotionHumanHandAxis,
} from "./AutoMovieMotionHumanHandAxis";
import type { IAutoMovieMotionFrameTarget } from "./IAutoMovieMotionFrameTarget";
import type { IAutoMovieMotionFrameTargetOffset } from "./IAutoMovieMotionFrameTargetOffset";
import type {
  IAutoMovieMotionFrameTargetSite,
} from "./IAutoMovieMotionFrameTargetSite";
import type { IAutoMovieMotionHumanBody } from "./IAutoMovieMotionHumanBody";
import type {
  IAutoMovieMotionHumanHandDirectionSource,
} from "./IAutoMovieMotionHumanHandDirectionSource";
import type { IAutoMovieMotionHumanHandFastenButton } from "./IAutoMovieMotionHumanHandFastenButton";
import type { IAutoMovieMotionHumanHandFastenZip } from "./IAutoMovieMotionHumanHandFastenZip";
import type {
  IAutoMovieMotionHumanHandPiano,
} from "./IAutoMovieMotionHumanHandPiano";
import type { IAutoMovieMotionHumanHandPinchBox } from "./IAutoMovieMotionHumanHandPinchBox";
import type { IAutoMovieMotionHumanHandPinchWidth } from "./IAutoMovieMotionHumanHandPinchWidth";
import type {
  IAutoMovieMotionHumanHandSavedBetweenDirection,
} from "./IAutoMovieMotionHumanHandSavedBetweenDirection";
import type {
  IAutoMovieMotionHumanHandSavedExplicitDirection,
} from "./IAutoMovieMotionHumanHandSavedExplicitDirection";
import type { IAutoMovieMotionHumanHandSequenceContact } from "./IAutoMovieMotionHumanHandSequenceContact";
import type { IAutoMovieMotionHumanHandSequencePose } from "./IAutoMovieMotionHumanHandSequencePose";
import type {
  IAutoMovieMotionHumanHandSites,
} from "./IAutoMovieMotionHumanHandSites";
import type {
  IAutoMovieMotionHumanHandTyping,
} from "./IAutoMovieMotionHumanHandTyping";
import type { IAutoMovieMotionHumanHandVoiceFretted } from "./IAutoMovieMotionHumanHandVoiceFretted";
import type { IAutoMovieMotionHumanHandVoiceKeys } from "./IAutoMovieMotionHumanHandVoiceKeys";
import type { IAutoMovieMotionHumanHandVoiceStrings } from "./IAutoMovieMotionHumanHandVoiceStrings";
import type { IAutoMovieMotionHumanHeldWork } from "./IAutoMovieMotionHumanHeldWork";
import type { IAutoMovieMotionHumanPhases } from "./IAutoMovieMotionHumanPhases";
import type { IAutoMovieMotionHumanPosture } from "./IAutoMovieMotionHumanPosture";
import type { IAutoMovieMotionHumanPreparedPart } from "./IAutoMovieMotionHumanPreparedPart";
import type { IAutoMovieMotionHumanTypeText } from "./IAutoMovieMotionHumanTypeText";

/**
 * Hand shapes, contact goals and surface frames.
 */
export namespace IAutoMovieMotionHumanHand {
  /** Open-palm placement on the material of a named prop affordance. */
  export interface IPalmSupport {
    /** A prop and its declared flat surface, round handle or round bar. */
    target: IAutoMovieMotionFrameTargetSite & { entity: string };

    /** The unit outward normal the hand bears against, in world axes. */
    normal: IAutoMovieVector3;
  }

  /** A named material face and its width for an aimed palm placement. */
  export interface IPalmSupportFace {
    /** A frame on the prop's material whose +Y is the outward normal. */
    target:
      | IAutoMovieMotionFrameTargetSite
      | IAutoMovieMotionFrameTargetOffset<IAutoMovieMotionFrameTargetSite>;

    /** The width of the contact across the direction of aim, in metres. */
    width: number;
  }

  /**
   * A named hand shape held over a window.
   *
   * @template Instant The instants the phases name.
   */
  export interface IShaping<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;
    /** The hand. */
    side: AutoMovieHumanSide;
    /** The shape. */
    shape: Shape;
    /**
     * Extra flexion of every finger joint over the shape, degrees; 0 when absent.
     */
    curl?: number;
    /** The instant the shape starts forming. */
    start: Instant;
    /** The instant it is gone; held to the action's end when absent. */
    end?: Instant;
  }

  /** A closure's inputs. */
  export interface IClosed {
    /** The hand. */
    side: AutoMovieHumanSide;
    /** The grip kind. */
    grip: AutoMovieGripKind;
    /** The hand's goal at the grasp: the wrist joint and the rotation from rest. */
    hand: IWrist;
    /** The object's colliders in the world at the grasp. */
    colliders: readonly IAutoMovieCurlChainUntilContact.ICollider[];
    /** The digit angles the closure starts from; the rest hand when absent. */
    from?: IAutoMovieMotionHumanPosture["joints"];
    /**
     * Another hand's phalanges in the world at the grasp, which no digit closes
     * into (two hands on one handle); none when absent.
     */
    others?: readonly IAutoMovieCurlChainUntilContact.ICollider[];
  }

  /**
   * A plane: a point on it and its outward unit normal, in the frame its owner
   * names.
   */
  export interface IPlane {
    /** A point on the plane, metres. */
    point: IAutoMovieVector3;
    /** Its outward unit normal. */
    normal: IAutoMovieVector3;
  }

  /** A pinch's inputs. */
  export interface IPinch {
    /** The hand. */
    side: AutoMovieHumanSide;
    /** What is pinched: two faces a width apart, or a box by its x faces. */
    item:
      | IAutoMovieMotionHumanHandPinchWidth
      | IAutoMovieMotionHumanHandPinchBox;
  }

  /** A solved pinch, wrist-relative in the hand's rest frame. */
  export interface IPinched {
    /** The hand's joint angles, clinical degrees. */
    joints: IAutoMovieMotionHumanPosture["joints"];
    /** The midpoint between the two pads, metres from the wrist joint. */
    contact: IAutoMovieVector3;
    /** The unit opposition axis, from the index pad toward the thumb pad. */
    axis: IAutoMovieVector3;
    /**
     * The box's frame relative to the wrist joint, its x along `axis`, its x faces
     * on the pads; present for a box.
     */
    item?: IAutoMovieRigidTransform;
  }

  /**
   * The digits closed on a site at an instant and held.
   *
   * @template Instant The instants the phases name.
   */
  export interface IClose<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;
    /** The hand. */
    side: AutoMovieHumanSide;
    /** The site closed on, of a prop or a performer. */
    target: IAutoMovieMotionFrameTargetSite;
    /** The grip kind; the affordance's own when absent. */
    grip?: AutoMovieGripKind;
    /** The instant the digits are closed. */
    start: Instant;
    /** The instant they open; held to the action's end when absent. */
    end?: Instant;
    /**
     * The hand opens before it closes: from `open.from` the digits leave their
     * angles for `open.shape`'s, peaking at the defaults key `grip.preshapePeak`'s
     * share of the way to `at`, then close on the site by `at`, as a reaching
     * hand's aperture opens and closes (Jeannerod 1984). The digits close from
     * where they are when absent.
     */
    open?: IOpen<Instant>;
  }

  /**
   * The aperture a closing hand opens to before it closes.
   */
  export interface IOpen<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The instant the digits start opening; before the closing instant. */
    start: Instant;
    /** The shape they open to; `flat` when absent. */
    shape?: Shape;
  }

  /**
   * A hand's rotation asked from a named facing.
   */
  export interface IFacingProps {
    /** The hand. */
    side: AutoMovieHumanSide;
    /** Where the fingers point and the palm turns. */
    facing: IFacing;
  }

  /**
   * A digit tip pressed down by a travel while the arm holds its hover.
   *
   * @template Instant The instants the phases name.
   */
  export interface IPress<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;
    /** The hand. */
    side: AutoMovieHumanSide;
    /** The pressing digit's surface. */
    digit: DigitSurface;
    /** The pressed point's frame; the tip travels along its −Y. */
    target: IAutoMovieMotionFrameTarget;
    /** How far the tip goes down, metres. */
    travel: number;
    /** The instant the tip, resting on the target, starts down. */
    start: Instant;
    /** The instant the tip is fully down. */
    time: Instant;
    /**
     * The instant it starts to lift; held down for the defaults key `press.hold`
     * after `at` when absent.
     */
    holdEnd?: Instant;
    /**
     * The instant it is back up on the target; as long after the lift starts as the
     * descent took when absent.
     */
    end?: Instant;
    /**
     * The articulation of the target's prop the straight press moves with the tip,
     * from its entry value to the declared `travel` and back. The target must be a
     * site of that prop. Omit `drive` to move only the digit. Use `IDriveHeld` when
     * the digit follows a joint on a held prop.
     */
    drive?: string;
  }

  /** A digit maintaining its entry contact as a held prop's joint moves. */
  export interface IDriveHeld<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;
    /** The prop the hand already holds. */
    prop: string;
    /** The holding hand. */
    side: AutoMovieHumanSide;
    /** The digit and its contact site, which rides a hinge or slider. */
    by: IAutoMovieMotionHumanHeldWork.IDigit;
    /** The instant the joint begins moving from its entry travel. */
    start: Instant;
    /** The instant the joint reaches its full declared travel. */
    time: Instant;
    /** The instant the joint starts to return. May coincide with `at`. */
    holdEnd: Instant;
    /** The instant the joint returns to its entry travel. */
    end: Instant;
  }

  /**
   * Several digit tips of one hand pressed down at once, each on its own key or
   * string, while the arm holds the hand over them: a chord.
   *
   * @template Instant The instants the phases name.
   */
  export interface IChord<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;
    /** The hand. */
    side: AutoMovieHumanSide;
    /** The keys, at least one, each pressed by a different digit. */
    keys: readonly IChordKey[];
    /** The instant the tips, resting on their keys, start down. */
    start: Instant;
    /** The instant the tips are fully down. */
    time: Instant;
    /**
     * The instant they start to lift; held down for the defaults key `press.hold`
     * after `at` when absent.
     */
    holdEnd?: Instant;
    /**
     * The instant they are back up on their keys; as long after the lift starts as
     * the descent took when absent.
     */
    end?: Instant;
  }

  /** One key of a chord and the digit that presses it. */
  export interface IChordKey {
    /** The pressing digit's surface. */
    digit: DigitSurface;
    /**
     * The pressed point's frame: its origin on the key's top, its +Y out of the
     * key, so the tip travels along -Y.
     */
    target: IAutoMovieMotionFrameTarget;
    /**
     * How far the tip goes down, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    travel: number;
  }

  /** One note of a piano passage. */
  export interface INote {
    /** The key's or string's contact frame. */
    target: IAutoMovieMotionFrameTarget;
    /** The second the note sounds, since the action's start. */
    time: number;
    /**
     * The note's pitch on a piano keyboard, a MIDI note number (60 is middle C);
     * its pitch class tells a black key (C#, D#, F#, G#, A#) from a white one.
     * Required to finger a piano passage.
     */
    pitch?: number;
  }

  /**
   * A sequence to finger: a piano passage for one hand, or text touch-typed on a
   * computer keyboard with both.
   *
   * @template Instant The phases' instant names a keystroke is struck at.
   */
  export type IFingering<Instant extends string = string> =
    | IAutoMovieMotionHumanHandPiano
    | IAutoMovieMotionHumanHandTyping<Instant>
    | IAutoMovieMotionHumanHandSites;

  /** One press of a fingering on a site. */
  export interface ISiteContact {
    /**
     * The pressed point's frame: its origin on the site's top, its +Y out of the
     * site.
     */
    target: IAutoMovieMotionFrameTarget;
    /** How far the site goes down, metres; the default `press.travel` when absent. */
    travel?: number;
    /** The digit that presses it; chosen when absent. */
    digit?: DigitSurface;
    /** The hand that presses it; the fingering's side when absent. */
    side?: AutoMovieHumanSide;
  }

  /**
   * One key struck while typing.
   *
   * @template Instant The phases' instant names a keystroke is struck at.
   */
  export interface IKeystroke<Instant extends string = string> {
    /**
     * The key: one lower-case character printed on a US QWERTY key (a letter, a
     * digit or one of `` - = [ ] \ ; ' , . /`), or " " for the space bar.
     */
    key: string;
    /** The instant the key is struck. */
    time: Instant;
  }

  /** One note's or keystroke's assigned digit. */
  export interface IAssignment {
    /** The note's or keystroke's index in the sequence. */
    note: number;
    /**
     * The hand that plays it: the given side for a piano passage, the key's hand
     * for typing.
     */
    side: AutoMovieHumanSide;
    /** The digit that plays it. */
    digit: DigitSurface;
    /**
     * The key the digit rests on between strokes, its home-row key while typing
     * (`a s d f`, `j k l ;`, the space bar for a thumb); none for a piano passage,
     * whose hand has no fixed rest.
     */
    home?: string;
  }

  /**
   * A hand site used for contact goals and pose projection.
   *
   * The palm, grip centre and fist use the point and directions stored in
   * the body's sockets. The back of the hand uses its region's point and
   * normal with the palm's forward. The wrist uses the hand-bone origin and
   * both palm directions. Each of these sites moves with the hand bone.
   * For tips and pads, see `DigitSurface`.
   */
  export type Surface =
    | "palm"
    | "grip"
    | "fist"
    | "handBack"
    | "indexTip"
    | "wrist"
    | "thumbTip"
    | "thumbPad"
    | "indexPad"
    | "middleTip"
    | "middlePad"
    | "ringTip"
    | "ringPad"
    | "littleTip"
    | "littlePad";

  /**
   * The finger joints of a hand on its way to a shape. A hand shape: `relaxed`,
   * `flat`, `point`, `fist`, or `bridge`, a sprinter's set hand on its fingertips
   * with the thumb at its neutral beside the forefinger.
   */
  export type Shape = "relaxed" | "flat" | "point" | "fist" | "bridge";

  /** A wrist goal: the point and the rotation the arm solver takes. */
  export interface IWrist {
    /** The wrist joint, world metres. */
    point: IAutoMovieVector3;

    /** The hand's world rotation from its rest. */
    rotation: IAutoMovieQuaternion;
  }

  /** One hand's shaping over a window. */
  export interface IShape {
    /** The hand. */
    side: AutoMovieHumanSide;

    /** The shape at weight 1. */
    shape: IAutoMovieMotionHumanHand.Shape;

    /**
     * Extra flexion of every finger joint over the shape, degrees; 0 when absent.
     */
    curl?: number;

    /** Seconds since the action's start from which the hand is written. */
    start: number;

    /** Seconds since the action's start until which the hand is written. */
    end: number;

    /**
     * How far the hand is from the relaxed cascade to the shape.
     *
     * @param t Seconds since the action's start.
     * @returns A value in [0, 1].
     */
    weight(t: number): number;
  }

  /**
   * A digit tip or pad, defined by the body's corresponding region.
   *
   * In a pose projection the region's declared bone carries its point and
   * normal. The hand bone carries the digit's forward, the palm direction
   * across that normal: the palm normal for a tip, which faces along its
   * digit, and the palm's forward along the fingers for a pad, which faces
   * the palm's way.
   */
  export type DigitSurface =
    | "thumbTip"
    | "thumbPad"
    | "indexTip"
    | "indexPad"
    | "middleTip"
    | "middlePad"
    | "ringTip"
    | "ringPad"
    | "littleTip"
    | "littlePad";

  /**
   * A surface point and two directions in the producer's coordinate frame.
   *
   * `AutoMovieMotionHumanHandFrame` returns world coordinates. Its resolved
   * bones input needs the canonical hand slot and, for a tip or pad, the slot
   * of its body's region bone. Local readers measure from the wrist in the
   * hand's rest axes.
   */
  export interface IFrame {
    /** Point, metres. */
    point: IAutoMovieVector3;

    /** Outward unit normal. */
    normal: IAutoMovieVector3;

    /**
     * Unit forward. Its angle to the normal can vary. Alignment uses the
     * component across the normal.
     */
    forward: IAutoMovieVector3;
  }

  /** How a hand is turned, in world directions. */
  export interface IOrientation {
    /**
     * Where the fingers point, from the wrist toward the middle knuckle; any
     * non-zero vector.
     */
    fingers: IAutoMovieVector3;

    /** Where the palm faces; any vector not parallel to `fingers`. */
    palm: IAutoMovieVector3;
  }

  /**
   * A direction on one of three rungs: an axis, a share of the way between two
   * axes, or explicit components (out, up and forward of the acting side; any
   * non-zero length) with where they come from.
   */
  export type Direction =
    | AutoMovieMotionHumanHandAxis
    | IAutoMovieMotionHumanHandDirectionSource
    | IAutoMovieMotionHumanHandSavedBetweenDirection
    | IAutoMovieMotionHumanHandSavedExplicitDirection;

  /** Direction components in the acting side's floor frame; any non-zero length. */
  export interface IExplicitComponents {
    /** Unitless component away from the performer's midline on the acting side. */
    out: number;
    /** Unitless upward component in the performer's facing frame. */
    up: number;
    /** Unitless forward component in the performer's facing frame. */
    forward: number;
  }

  /** How a hand is turned, by named directions. */
  export interface IFacing {
    /** Where the fingers point. */
    fingers: IAutoMovieMotionHumanHand.Direction;

    /** Where the palm faces; not parallel to `fingers`. */
    palm: IAutoMovieMotionHumanHand.Direction;
  }

  /**
   * The strain `solve` ranks elbow places by, for a limb fit that takes its elbow's
   * hint from its own swivel sweep: the fit's legal candidate of least strain is the
   * place `solve` would take, read on the fit's own chain. The body, the arm and the
   * hand's world rotation, when its turn counts as strain.
   */
  export interface IStrainOfProps {
    /**
     * Borrowed body whose shoulder, elbow and wrist geometry define the arm-fit
     * strain.
     */
    body: IAutoMovieMotionHumanBody;
    /** Arm side whose elbow placement is ranked by strain. */
    side: AutoMovieHumanSide;
    /**
     * Optional desired hand world rotation whose turn contributes to strain; omitted
     * excludes that requested hand-turn contribution.
     */
    rotation?: IAutoMovieQuaternion | undefined;
  }
  /**
   * Which hand surface `surface` reads.
   */
  export interface ISurface {
    /** The hand. */
    side: AutoMovieHumanSide;

    /** The surface. */
    surface: Surface;

    /** The hand's shape; `relaxed` when absent. */
    shape?: Shape;

    /** Extra finger flexion over the shape, degrees; 0 when absent. */
    curl?: number;
  }

  /**
   * A surface's normal and forward, unit vectors.
   */
  export interface IAlignment {
    /** The outward normal. */
    normal: IAutoMovieVector3;

    /** The forward, any vector not parallel to the normal. */
    forward: IAutoMovieVector3;
  }

  /**
   * Which hand surface `wrist` lays on which world frame.
   */
  export interface IWristProps {
    /** The hand. */
    side: AutoMovieHumanSide;

    /** The surface laid on the frame. */
    surface: Surface;

    /** The world frame: its point, metres, and its normal and forward. */
    target: IFrame;

    /** The hand's shape; `relaxed` when absent. */
    shape?: Shape;
  }

  /** Where a site is pressed and how far it gives. */
  export interface IPressSite {
    /** The site, world metres. */
    point: IAutoMovieVector3;

    /** The site's outward unit normal, world. */
    normal: IAutoMovieVector3;

    /** How far the site goes down, metres. */
    travel: number;
  }

  /** A press on a site by one digit. */
  export interface ISitePress extends IPressSite {
    /** The pressing digit's surface. */
    digit: DigitSurface;
  }

  /** The hand a press rotation is for and what it faces. */
  export interface IPressFacing {
    /** The hand. */
    side: AutoMovieHumanSide;

    /** The point the fingers come from, the body's root, world metres. */
    from: IAutoMovieVector3;

    /** The pressed site, world metres. */
    point: IAutoMovieVector3;

    /** The site's outward unit normal, world. */
    normal: IAutoMovieVector3;
  }

  /** The hand and the rotation it keeps while it presses. */
  export interface IPressWrist {
    /** The hand. */
    side: AutoMovieHumanSide;

    /** The hand's world rotation from its rest. */
    rotation: IAutoMovieQuaternion;

    /** The digit's height above a site between presses, metres. */
    hover: number;
  }

  /** The hand that presses and the height its digits clear. */
  export interface IPressShape {
    /** The hand. */
    side: AutoMovieHumanSide;

    /** The height the other digits clear the pressed plane by, metres. */
    hover: number;
  }

  /** A press and the wrist it is made from. */
  export interface IShapedPress {
    /** The pressing digit's surface. */
    digit: DigitSurface;

    /** The wrist as the arm achieves it. */
    wrist: IWrist;

    /** The pressed site, world metres. */
    point: IAutoMovieVector3;

    /** The site's outward unit normal, world. */
    normal: IAutoMovieVector3;
  }

  /** The hand's digits while one of them presses. */
  export interface IPressShaped {
    /** Every digit's angles, clinical degrees by bone. */
    joints: IAutoMovieMotionHumanPosture["joints"];

    /** The goals that lift the digits no shape clears; empty when all clear. */
    lifted: NonNullable<IAutoMovieMotionHumanPosture["digits"]>;
  }

  /** `type`'s inputs. */
  export interface IType<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends IPrepareTyping {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The typing starts. */
    start: Instant;
  }

  /** Type a sequence of keys on an existing keyboard. */
  export interface IPrepareTyping {
    /** The keyboard prop's subject. */
    keyboard: string;

    /** The text, lower-case characters of US QWERTY keys and spaces. */
    text: string;

    /** The hands that type; `both` when absent. */
    hands?: "both" | AutoMovieHumanSide;

    /** Seconds of hesitation after one key, by its one-based index. */
    pauseAfter?: IAutoMovieMotionHumanTypeText.IPause;

    /** Carry the entry supports as the base, or write only the typing arms. */
    placement?: "base" | "overlay";
  }

  /** Typing prepared once, before choosing the surrounding action's clock. */
  export interface IPreparedTyping {
    /** Seconds required for the keystrokes and their entry transport. */
    end: number;

    /** The typing posture and its recorded keystrokes. */
    part: IAutoMovieMotionHumanPreparedPart;
  }

  /** `measureType`'s inputs. */
  export interface IMeasureType {
    /** The text. */
    text: string;

    /** Seconds of hesitation after one key, by its one-based index. */
    pauseAfter?: IAutoMovieMotionHumanTypeText.IPause;
  }

  /** How long typing takes. */
  export interface ITypeMeasure {
    /** Each keystroke's second since the typing starts. */
    times: readonly number[];

    /** The whole typing, seconds. */
    duration: number;
  }

  /**
   * An aperture a closing hand opens to before it closes, in seconds and joint
   * angles: a grip fitting its own preshape to a speed-bounded reach. `close` takes
   * it as its third argument; a law states `IClose.open` instead.
   */
  export interface IAperture {
    /** The second the digits start opening, since the action's start. */
    start: number;

    /**
     * The share of the way from `from` to the closure at which they peak, 0 to 1.
     *
     * @minimum 0
     * @maximum 1
     */
    peakRatio: number;

    /** The open digits' angles, clinical degrees by bone. */
    joints: IAutoMovieMotionHumanPosture["joints"];
  }

  /**
   * One hand's digits moved through keys with their contacts.
   *
   * @template Instant The instants the phases name.
   */
  export interface ISequence<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The hand. */
    side: AutoMovieHumanSide;

    /** The keys in clock order, at least one. */
    keys: readonly ISequenceKey<Instant>[];

    /** The digits leave their entry angles; the act's start when absent. */
    start?: Instant;

    /** The digits are back at their entry angles; they stay when absent. */
    back?: Instant;

    /** A prop the hand holds throughout, whose contacts stay; none when absent. */
    prop?: string;
  }

  /**
   * The digits at one instant of a sequence.
   *
   * @template Instant The instants the phases name.
   */
  export interface ISequenceKey<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The instant of the key. */
    time: Instant;

    /** The digits the key states, each once; the others keep their last. */
    digits: readonly ISequenceDigit[];

    /** Whether the digits stop there; they pass through when absent. */
    stop?: boolean;

    /** An event the key emits; none when absent. */
    event?: string;
  }

  /** What a sequence key states of one digit. */
  export type ISequenceDigit =
    | IAutoMovieMotionHumanHandSequenceContact
    | IAutoMovieMotionHumanHandSequencePose;

  /**
   * A button or a zip worked by the fingers.
   *
   * @template Instant The instants the phases name.
   */
  export interface IFasten<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The hand that pinches the fastener. */
    side: AutoMovieHumanSide;

    /** What is fastened. */
    fastener: IFastener;

    /** Closing it or opening it; `close` when absent. */
    direction?: "close" | "open";

    /** The site the other hand holds the cloth by; it holds none when absent. */
    steady?: IAutoMovieMotionFrameTargetSite;

    /** The hand leaves for the fastener. */
    start: Instant;

    /** The pinch closes. */
    time: Instant;

    /** The fastener is through or drawn. */
    holdEnd: Instant;

    /** The hands are back; they stay when absent. */
    end?: Instant;
  }

  /** What `fasten` works. */
  export type IFastener =
    | IAutoMovieMotionHumanHandFastenButton
    | IAutoMovieMotionHumanHandFastenZip;

  /** Work the pin and pull of a one-way separating zipper on a fixed fixture. */
  export interface ISeparatingZip<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The action's clock. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The hand on the pull. The other hand works the pin. */
    side: AutoMovieHumanSide;

    /** The pull's opposed faces and slider. Positive travel closes the teeth. */
    pull: Omit<IAutoMovieMotionHumanHandFastenZip, "type" | "travel">;

    /** The pin's opposed faces and slider. Positive travel seats the pin. */
    pin: Omit<IAutoMovieMotionHumanHandFastenZip, "type" | "travel">;

    /** The circular entrance to the stationary straight retainer guide. */
    mouth: string;

    /** The stationary socket at the bottom of the retainer guide. */
    seat: string;

    /** The socket on the pull slider that meets the guide at its open stop. */
    dock: string;

    /** Close from fully separated or open from engaged. */
    direction: "close" | "open";

    /** Both hands leave the entry pose. */
    start: Instant;

    /** The first pinch closes and its slider starts. */
    first: Instant;

    /** The first slider reaches its stop and the second starts. */
    transfer: Instant;

    /** The second slider reaches its stop. Both pinches are then held. */
    finish: Instant;
  }

  /** Notes voiced on an instrument. */
  export interface IMeasureVoice {
    /** The instrument. */
    instrument: IVoiceInstrument;

    /** The notes by onset; notes of one onset are a chord. */
    notes: readonly IVoiceNote[];

    /** The hands that play; both when absent. */
    sides?: readonly AutoMovieHumanSide[];
  }

  /**
   * Notes played on an instrument.
   *
   * @template Instant The instants the phases name.
   */
  export interface IVoice<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends IMeasureVoice {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The hands leave for the instrument. */
    start: Instant;

    /** The second every note's onset counts from. */
    time: Instant;

    /** The hands are back; they stay when absent. */
    end?: Instant;

    /** Optional approach and follow-through boundaries for selected strum chords. */
    strums?: readonly IVoiceStrum[];
  }

  /** What `voice` plays. */
  export type IVoiceInstrument =
    | IAutoMovieMotionHumanHandVoiceKeys
    | IAutoMovieMotionHumanHandVoiceStrings
    | IAutoMovieMotionHumanHandVoiceFretted;

  /** One note of a voiced passage. */
  export interface IVoiceNote {
    /**
     * Its MIDI note number, 0 to 127; 60 is middle C.
     *
     * @minimum 0
     * @maximum 127
     * @multipleOf 1
     */
    pitch: number;

    /** Its onset, seconds since the passage starts, 0 or more. */
    time: number;

    /**
     * Seconds from onset to the stopping finger's release or the key's rise.
     * Positive, or zero for an explicitly timed key without a hold.
     */
    duration: number;

    /** The hand that plays it; chosen when absent. */
    side?: AutoMovieHumanSide;

    /** The digit that plays it; chosen when absent. */
    digit?: DigitSurface;

    /** When the fingertip joins the key at rest and when the key returns to rest. */
    keyTiming?: IVoiceKeyTiming;

    /** An alternate stopping time, sounding time or string for a fretted note. */
    fretTiming?: IVoiceFretTiming;
  }

  /** A keyboard note's physical boundaries in seconds from the passage origin. */
  export interface IVoiceKeyTiming {
    /** First touch with the key at rest, before the note's onset at full depression. */
    attack: number;

    /** The key is back at rest, strictly after onset plus duration. */
    released: number;
  }

  /** A fretted note's physical assignment and boundaries in passage seconds. */
  export interface IVoiceFretTiming {
    /** When the finger stops the string, at or before the note's onset. */
    stop: number;

    /** When the other hand sounds the string, at or after onset and before release. */
    sound?: number;

    /** A specific site in the instrument's tuning. */
    site?: string;
  }

  /** A strum's hover boundaries around the sounding crossings, in passage seconds. */
  export interface IVoiceStrum {
    /** The shared note onset identifying the chord. */
    time: number;

    /** The sounding fingertip is above the first crossing before descending. */
    start: number;

    /** The sounding fingertip is above the last crossing after lifting. */
    end: number;
  }
}
