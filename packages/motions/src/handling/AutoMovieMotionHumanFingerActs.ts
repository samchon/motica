import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionFrameTargetOffset,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { fingerActsCountMoney } from "../internal/finger-acts/fingerActsCountMoney";
import { fingerActsDealCard } from "../internal/finger-acts/fingerActsDealCard";
import { fingerActsRegrasp } from "../internal/finger-acts/fingerActsRegrasp";
import { fingerActsText } from "../internal/finger-acts/fingerActsText";
import { fingerActsTurnPage } from "../internal/finger-acts/fingerActsTurnPage";

/** Action templates for the digits' fine work on small surfaces and held objects. */
export namespace AutoMovieMotionHumanFingerActs {
  /**
   * Enter text with the thumbs on a supported or held touchscreen.
   *
   * Enter with the wrists already beside the supported screen. Each tap lands
   * the named thumb pad at its key, holds until release and lifts to its hover
   * before the next tap. After the last lift, both thumbs return to their
   * entered angles. Azenkot and Zhai (MobileHCI 2012) measured two-thumb text
   * entry with each thumb serving a region of the keyboard. The caller assigns
   * the keys to the thumbs and supplies exact tap times for the shot. When
   * `held` is supplied, one hand keeps custody of the device, the other
   * thumb types, and that wrist stays in the screen's frame through all taps.
   * An optional display move carries both the screen and the typing wrist.
   *
   * `tap1`, `tap1Released` and `tap1Lifted` name the first key's boundaries,
   * followed by the corresponding events of subsequent taps. The last tap is
   * decisive. A cut to stand or walk may begin after the last lift.
   *
   * @param context The entered wrists, touchscreen and timed taps.
   * @returns The entered base with a keyed digit sequence for each thumb.
   * @throws {Error} A phase refuses negative timing.
   *   `AutoMovieMotionHumanHand.sequence` refuses a missing thumb's keys,
   *   coincident keys for one thumb, unreachable goals or a screen contact
   *   that cannot stay stationary relative to the wrist through release.
   * @see https://doi.org/10.1145/2371574.2371612
   * @mechanics delegated
   */
  export function text(
    context: IAutoMovieMotionHumanActionContext<IText>,
  ): ReturnType<typeof fingerActsText> {
    return fingerActsText(context);
  }

  /**
   * Pinch and turn one articulated page of a supported book.
   *
   * The hand closes on `page-edge` at `pageHeld`, drives the `page` hinge
   * until `pageTurned` and returns empty while the leaf keeps its final angle.
   * The single rigid leaf follows the book's articulation. For observed finger
   * contact during manual page turns, see "A Study on Pressure Modulation
   * for Biomimetic Fine Manipulation", § IV.
   *
   * A cut to stand or walk may begin once the page has turned and the hand
   * starts its release.
   *
   * @param context The supported book, operating hand, angle and phase times.
   * @returns The page grip, drive and release, with `pageTurned` decisive.
   * @throws {Error} Negative phase times or the timed
   *   grip drive's refusals for unordered boundaries, unreachable wrists or a
   *   swing outside the page hinge's remaining range.
   * @see https://api.repository.cam.ac.uk/server/api/core/bitstreams/4d1c1392-b98d-4319-b8ce-cb00bee54afa/content
   * @mechanics delegated
   */
  export function turnPage(
    context: IAutoMovieMotionHumanActionContext<ITurnPage>,
  ): ReturnType<typeof fingerActsTurnPage> {
    return fingerActsTurnPage(context);
  }

  /**
   * Lay one already pinched playing card at its dealt position.
   *
   * `cardLanded` marks contact with the destination. At `cardDealt` the hand
   * releases the card and starts to return empty. This is one placement in a
   * deal, after the card has been separated from the deck. Stage the card's
   * face and heading with the destination frame.
   *
   * @param context The entered card grip, fixed destination and phase lengths.
   * @returns The placement and release, with `cardDealt` decisive.
   * @throws {Error} For absent custody, invalid timing,
   *   or a destination the card cannot meet within the placement bounds.
   * @see https://github.com/shlomif/PySolFC/blob/0d48f10c96a1040a432f2f3bf6697d1a340e01f4/pysollib/stack.py#L1728-L1740
   * @mechanics delegated
   */
  export function dealCard(
    context: IAutoMovieMotionHumanActionContext<IPiecePlacement>,
  ): ReturnType<typeof fingerActsDealCard> {
    return fingerActsDealCard(context);
  }

  /**
   * Count one already pinched banknote or coin by placing it on a mark.
   *
   * `pieceLanded` marks contact with the tray or counted pile. At the
   * decisive cue `pieceCounted`, the grip releases and the hand returns
   * empty. Stage the piece separately from the uncounted pile at entry.
   *
   * @param context The entered grip, fixed destination and phase lengths.
   * @returns The placement and release, with `pieceCounted` decisive.
   * @throws {Error} For absent custody, invalid timing,
   *   or a destination the piece cannot meet within the placement bounds.
   * @mechanics delegated
   */
  export function countMoney(
    context: IAutoMovieMotionHumanActionContext<IPiecePlacement>,
  ): ReturnType<typeof fingerActsCountMoney> {
    return fingerActsCountMoney(context);
  }

  /**
   * Move a held object within or with its hand without setting it down.
   *
   * `move` names the change. `twist` turns the hand and the object together
   * about one of the object's axes (a key in a lock, a cap). `shift` slides it
   * in the still hand to the grip another of its sites takes (a pen turned into
   * a writing grip). `roll` walks a round object across the fingers, and `pass`
   * hands it to the performer's other hand. The digits keep the hand's shape
   * while the object moves. The forearm's arc bounds a twist at 160 degrees;
   * turn further in several regrasps.
   *
   * Enter with the object held in `side`. The move starts at entry and ends at
   * the decisive `regrasped`, when the new grip has closed. No measured time
   * for an in-hand regrasp was found, so the caller states the move's length.
   * A cut to stand or walk may begin at `regrasped`.
   *
   * @param context The held object, its hand, the move and its length.
   * @returns The entered base with the object's in-hand move.
   * @throws {Error} `parameter` on `duration` for a
   *   move of no positive length. `AutoMovieMotionHumanCustody.regrip` refuses
   *   a hand that does not hold the object, a twist beyond the forearm's arc, a
   *   site of another entity, a rolled site without a radius, and a move
   *   without a bounded arm path or pad contact path.
   * @mechanics delegated
   */
  export function regrasp(
    context: IAutoMovieMotionHumanActionContext<IRegrasp>,
  ): ReturnType<typeof fingerActsRegrasp> {
    return fingerActsRegrasp(context);
  }

  /** An authored sequence of thumb taps on one supported touchscreen. */
  export interface IText {
    /** Taps in playback order. Without `held`, include at least one per thumb. */
    taps: readonly [IThumbTap, IThumbTap, ...IThumbTap[]];

    /**
     * Positive time for the digits and any typing wrist to return, seconds.
     *
     * @exclusiveMinimum 0
     */
    settle: number;

    /** A touchscreen already in the other hand's custody. */
    held?: IHeldText;
  }

  /** The held screen's material frame and the wrist that follows it. */
  export interface IHeldText {
    /** The prop held in one hand at entry. */
    prop: string;
    /** The prop's finite screen surface. Tap and hover frames address this site. */
    screen: string;
    /** The free wrist's target in the screen frame, reached at the first tap. */
    wrist: IAutoMovieRigidTransform;
    /** An optional movement of the prop from entry to the last tap. */
    move?: IHeldFingerTarget;
  }

  /** One contact with a touchscreen key and the lift that follows it. */
  export interface IThumbTap {
    /** The thumb that touches this key. */
    side: AutoMovieHumanSide;

    /** The key's point and outward normal, as a site or an offset on the screen. */
    key: IAutoMovieMotionFrameTargetSite | IAutoMovieMotionFrameTargetOffset<IAutoMovieMotionFrameTargetSite>;

    /** The lifted pad's frame above the screen, with +Y pointing toward the pad. */
    hover: IAutoMovieMotionFrameTarget;

    /** Time from the previous lift or the act's start to this tap, seconds. */
    approach: number;

    /**
     * Positive time on the key before release, seconds.
     *
     * @exclusiveMinimum 0
     */
    dwell: number;

    /**
     * Positive time from release to the lifted pad, seconds.
     *
     * @exclusiveMinimum 0
     */
    lift: number;
  }

  /** A modeled book leaf turned by its precision edge grip. */
  export interface ITurnPage {
    /** The supported book with a `page-edge` grip riding its `page` hinge. */
    book: string;

    /** The hand turning the page. */
    side: AutoMovieHumanSide;

    /** Signed hinge movement from the book's entered state, degrees. */
    angle: number;

    /** Time from entry to the closed pinch, seconds. */
    approach: number;

    /**
     * Positive time from closure to the leaf's destination, seconds.
     *
     * @exclusiveMinimum 0
     */
    turn: number;

    /**
     * Positive time to return the released hand to entry, seconds.
     *
     * @exclusiveMinimum 0
     */
    recover: number;
  }

  /** An entered precision grip releasing one rigid piece onto a fixed support. */
  export interface IPiecePlacement {
    /** A distinct card, banknote or coin held by `side` at entry. */
    piece: string;

    /** The hand that holds and places the piece. */
    side: AutoMovieHumanSide;

    /** A bearing site on the piece. Its origin is used when omitted. */
    bearing?: string;

    /** The fixed frame the bearing site or origin must meet at landing. */
    target: IAutoMovieMotionFrameTarget;

    /** Seconds from entry to landing. */
    approach: number;

    /** Seconds to keep the grip after landing, zero or greater. */
    hold: number;

    /** Seconds from release to the placing hand's return. */
    recover: number;
  }

  /** A held object moved within or with the hand that holds it. */
  export interface IRegrasp {
    /** The object, held by `side` at entry. */
    prop: string;

    /** The hand that holds it. */
    side: AutoMovieHumanSide;

    /** How the object moves in or with the hand. */
    move: IAutoMovieMotionHumanCustody.IRegripMove;

    /**
     * Positive time from entry to the closed new grip, seconds.
     *
     * @exclusiveMinimum 0
     */
    duration: number;
  }


  /** The desired held prop pose in its authored reference frame. */
  interface IHeldFingerTarget {
    /** The reference frame in which the final pose is authored. */
    frame: IAutoMovieMotionFrameTarget;
    /** The prop's final pose in that frame. */
    pose: IAutoMovieRigidTransform;
  }
}
