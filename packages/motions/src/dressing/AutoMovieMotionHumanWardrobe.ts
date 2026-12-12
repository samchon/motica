import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBindPartner,
  IAutoMovieMotionHumanCoatPartner,
  IAutoMovieMotionHumanDress,
  IAutoMovieMotionHumanDressPartner,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPlaceOverHead,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPresentHand,
  IAutoMovieMotionHumanSlipRing,
  IAutoMovieMotionHumanTipHat,
  IAutoMovieMotionHumanWardrobeJacket,
  IAutoMovieMotionHumanWardrobeSide,
  IAutoMovieResult,
} from "@automovie/interface";

import { bindPartner as prepareBindPartner } from "../internal/apparel/bindPartner";
import { coatPartner as prepareCoatPartner } from "../internal/apparel/coatPartner";
import { dressPartner as prepareDressPartner } from "../internal/apparel/dressPartner";
import { presentHand as preparePresentHand } from "../internal/apparel/presentHand";
import { slipRing as prepareSlipRing } from "../internal/apparel/slipRing";
import { tipHat as prepareTipHat } from "../internal/apparel/tipHat";
import { prepareWardrobeDressHelmet } from "../internal/wardrobe/prepareWardrobeDressHelmet";
import { prepareWardrobeHeadwear } from "../internal/wardrobe/prepareWardrobeHeadwear";
import { prepareWardrobeJacketOn } from "../internal/wardrobe/prepareWardrobeJacketOn";
import { prepareWardrobeJacketSeat } from "../internal/wardrobe/prepareWardrobeJacketSeat";
import { prepareWardrobePlaceOverHead } from "../internal/wardrobe/prepareWardrobePlaceOverHead";
import { prepareWardrobeThread } from "../internal/wardrobe/prepareWardrobeThread";
import { prepareWardrobeZip } from "../internal/wardrobe/prepareWardrobeZip";
import { wardrobeDressGlasses } from "../internal/wardrobe/wardrobeDressGlasses";
import { wardrobeDressHat } from "../internal/wardrobe/wardrobeDressHat";

/** Put on headwear, pass a sleeve or shoe, and work a staged zip. */
export namespace AutoMovieMotionHumanWardrobe {
  /** An open-front jacket already held by the performer. */
  export type IJacketOn = Omit<IAutoMovieMotionHumanWardrobeJacket, "kind">;

  /** A held jacket's collar target prepared from the current seated or standing body. */
  export interface IPreparedJacketSeat {
    /** The held socket's transport distance to the collar in metres. */
    readonly reach: number;

    /** Carry the jacket to the collar, transfer it on `worn`, then withdraw. */
    place<Instant extends string>(
      phases: IAutoMovieMotionHumanPhases<Instant>,
      start: Instant,
      worn: Instant,
      end: Instant,
    ): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null>;
  }

  /**
   * Bind the actual held jacket's wear socket to the performer's collar.
   *
   * Supply the carrying hand or use the right hand. The prepared command
   * returns the reach in metres and accepts the author's action clock when
   * placing the part. The chest takes custody when the carrying grip ends.
   *
   * @param context The performer's entry state and the staged prop reader.
   * @param props The held jacket and its carrying hand.
   * @returns The measured approach and the command for placing its custody cues.
   * @throws {Error} If the named hand does not hold a rigid jacket with a wear socket and both sleeve openings.
   */
  export function prepareJacketSeat(
    context: IAutoMovieMotionHumanActionContext,
    props: IJacketOn,
  ): ReturnType<typeof prepareWardrobeJacketSeat> {
    return prepareWardrobeJacketSeat(context, props);
  }

  /**
   * Seat a held open-front jacket on the wearer's shoulders.
   *
   * The jacket becomes worn and the carrying hand releases at `jacketWorn`.
   * At `relax`, either free hand may begin its own {@link thread} passage.
   * Approach and return use the shared transport timing for the measured
   * socket travel. The base retains its entry supports.
   *
   * @param context The staged jacket, entered grip and wearer.
   * @returns The prepared collar placement and hand recovery.
   * @throws {Error} For missing custody or garment sites, a soft jacket, or an unreachable placement.
   * @mechanics delegated
   */
  export function jacketOn(
    context: IAutoMovieMotionHumanActionContext<IJacketOn>,
  ): ReturnType<typeof prepareWardrobeJacketOn> {
    return prepareWardrobeJacketOn(context);
  }

  /**
   * Transfer a held wardrobe prop to the other performer's wearing frame.
   *
   * @param context The performer, prop and partner's named regions.
   * @returns The prepared prop wear and its declared connection.
   */
  export function bindPartner(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanBindPartner>,
  ): ReturnType<typeof prepareBindPartner> {
    return prepareBindPartner(context);
  }

  /**
   * Place a held jacket onto another performer at its wear socket.
   *
   * @param context The jacket, dressing hand, partner and hold.
   * @returns The prepared jacket placement and custody transfer.
   */
  export function coatPartner(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCoatPartner>,
  ): ReturnType<typeof prepareCoatPartner> {
    return prepareCoatPartner(context);
  }

  /**
   * Place a held accessory onto the recipient's named region.
   *
   * @param context The dresser, held accessory and recipient's placement.
   * @returns The prepared reach and wear beginning when the grip ends.
   */
  export function dressPartner(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanDressPartner>,
  ): ReturnType<typeof prepareDressPartner> {
    return prepareDressPartner(context);
  }

  /**
   * Present a hand, hold it available to a partner and return it to rest.
   *
   * @param context The performer, hand and hold.
   * @returns The prepared presentation and return, with findings for an
   *   unavailable reach, hold or clock.
   */
  export function presentHand(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanPresentHand>,
  ): ReturnType<typeof preparePresentHand> {
    return preparePresentHand(context);
  }

  /**
   * Place a held ring on the finger of a partner's presented hand.
   *
   * @param context The dresser, held ring and partner's hand.
   * @returns The prepared approach and wear, with the forearm steadied.
   */
  export function slipRing(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSlipRing>,
  ): ReturnType<typeof prepareSlipRing> {
    return prepareSlipRing(context);
  }

  /**
   * Briefly lift a worn hat by the brim and reseat it on the same frame.
   *
   * @param context The wearer, worn hat and acting hand.
   * @returns The prepared grip, lift and reseating.
   */
  export function tipHat(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanTipHat>,
  ): ReturnType<typeof prepareTipHat> {
    return prepareTipHat(context);
  }

  /** The held prop, hand and manner left open by a headwear row. */
  export type IDressRow = Omit<IAutoMovieMotionHumanDress.IParams, "item">;

  /**
   * Put a held hat onto the crown.
   *
   * @param context The hat, hand and manner.
   * @returns The hat row of {@link dress}, including the custody transfer.
   * @throws {Error} As {@link dress}.
   * @mechanics delegated
   */
  export function dressHat(
    context: IAutoMovieMotionHumanActionContext<IDressRow>,
  ): ReturnType<typeof wardrobeDressHat> {
    return wardrobeDressHat(context);
  }

  /**
   * Put held glasses onto the bridge of the nose.
   *
   * @param context The glasses, hand and manner.
   * @returns The glasses row of {@link dress}, including the custody transfer.
   * @throws {Error} As {@link dress}.
   * @mechanics delegated
   */
  export function dressGlasses(
    context: IAutoMovieMotionHumanActionContext<IDressRow>,
  ): ReturnType<typeof wardrobeDressGlasses> {
    return wardrobeDressGlasses(context);
  }

  /** The zip rows and the free hand that works the slider. */
  export type IZip = Omit<IAutoMovieMotionHumanWardrobeSide, "kind" | "held"> & {
    kind: "closeZip" | "openZip";
  };

  /** A held rigid helmet and its authored phase lengths. */
  export interface IHelmet {
    /** The helmet with `hold`, `brace` and `wear` sites. */
    prop: string;

    /**
     * Positive seconds from entry to clearing the crown.
     *
     * @exclusiveMinimum 0
     */
    lift: number;

    /**
     * Positive seconds from clearing the crown to seating the rim.
     *
     * @exclusiveMinimum 0
     */
    lower: number;

    /** Seconds to hold the seated helmet before releasing it. */
    seat: number;

    /** Time after release before the next action, in seconds. */
    recover: number;
  }

  /**
   * Lift a held rigid helmet above the crown and lower it onto the head.
   *
   * Enter gripping a side wall. The other hand grasps the opposite wall
   * by `lifted`, and both steady the shell at `placed`. Custody transfers
   * to the head at `release`, the decisive cue. The cut opens at `relax`.
   *
   * @param context The performer, helmet and authored phase lengths.
   * @returns The prepared lift, descent and wear.
   * @throws {Error} For unordered phases, incompatible
   *   shell or entry grips, or an obstructed or unreachable path.
   * @mechanics delegated
   */
  export function dressHelmet(
    context: IAutoMovieMotionHumanActionContext<IHelmet>,
  ): ReturnType<typeof prepareWardrobeDressHelmet> {
    return prepareWardrobeDressHelmet(context);
  }

  /** A held neck loop, its recipient and the authored phase lengths. */
  export type IPlaceOverHead = IAutoMovieMotionHumanPlaceOverHead &
    Pick<IHelmet, "lift" | "lower" | "seat" | "recover">;

  /**
   * Lift a held neck loop over a stationary recipient's crown.
   *
   * Guide it to their nape at `placed`. The recipient wears it from
   * `release`, the decisive cue. The cut opens at `relax`.
   *
   * @param context The dresser, held loop, recipient and authored phases.
   * @returns The prepared placement and transfer of custody.
   * @throws {Error} For unordered phases, incompatible
   *   entry grips or loop geometry, a moving recipient, or an obstructed or
   *   unreachable path.
   * @mechanics delegated
   */
  export function placeOverHead(
    context: IAutoMovieMotionHumanActionContext<IPlaceOverHead>,
  ): ReturnType<typeof prepareWardrobePlaceOverHead> {
    return prepareWardrobePlaceOverHead(context);
  }

  /** One staged opening and its three phase lengths. */
  export interface IThread {
    /** The passage and its direction. */
    kind: "sleeveIn" | "sleeveOut" | "footwearOn" | "footwearOff";

    /** The garment's scene subject. */
    prop: string;

    /** The arm in the sleeve or the foot in the shoe. */
    side: AutoMovieHumanSide;

    /**
     * Seconds from entry to the opening; the measured passage's own when
     * absent (`AutoMovieMotionHumanReach.measureThread`).
     */
    approach?: number;

    /**
     * Positive seconds from the opening to the clear position; the measured
     * passage's own when absent.
     *
     * @exclusiveMinimum 0
     */
    passage?: number;

    /**
     * Positive seconds after the passage for the hand or foot to return; the
     * measured passage's own when absent.
     *
     * @exclusiveMinimum 0
     */
    recover?: number;
  }

  /**
   * Thread or clear one sleeve, or put on or take off one rigid shoe.
   *
   * Stage the sleeve at the collar and name its side. For a shoe, enter
   * seated with the other foot planted. The opposite hand holds the shoe
   * for donning and takes it by the heel counter for removal.
   *
   * The opening and completion cues keep the authored seconds; a length left
   * out is the one `AutoMovieMotionHumanReach.measureThread` recommends for the
   * staged garment and limb, the transport time of each key's reach. The sleeve
   * emits `sleeveOpening` and `sleeveClear`. Footwear emits
   * `footwearOpening` and either `footwearWorn` or `footwearClear` at
   * the transfer of custody. `relax` opens the cut after recovery.
   *
   * @param context The staged garment, working side and phase lengths.
   * @returns The prepared passage, decisive at its completion.
   * @throws {Error} For an unordered passage,
   *   incompatible garment, missing custody or support, or unreachable fit.
   * @see https://sites.cc.gatech.edu/gvu/people/faculty/greg.turk/paper_pages/2015_animating_human_dressing/index.html
   * @mechanics delegated
   */
  export function thread(
    context: IAutoMovieMotionHumanActionContext<IThread>,
  ): ReturnType<typeof prepareWardrobeThread> {
    return prepareWardrobeThread(context);
  }

  /**
   * Put a held hat on the crown or held glasses on the nose bridge.
   *
   * Acquire the prop by its hold before this action, with its `wear` socket
   * prepared for the destination. Leaving the hand unspecified uses the left
   * when it alone holds the prop and otherwise uses the right. The other palm
   * steadies the hat at the temple. For glasses, the other index tip steadies
   * the temple arm at the ear.
   *
   * A hat descends along the crown normal from at least its measured depth
   * below `wear`, with its roll free. Glasses approach the bridge square to
   * the face. The prop becomes worn and leaves the holding hand at the
   * decisive `stroke`. The steadying hand stays through `relax`.
   *
   * `strokeStart` and its alias `ready` precede `stroke` by a provisional
   * 0.4 s at normal tempo. The next 0.15 s ends at `relax`, when standing
   * and walking cuts open. Skill times the free transport and manner scales
   * the phases. The seed leaves the destinations and custody transfer fixed.
   *
   * @param context The occurrence with the held prop, item, hand and manner.
   * @returns The prepared action and the wear that starts at `stroke`.
   * @throws {Error} `affordance` for a missing hold or
   *   wear site, or for hat mode on a prop with both `hold` and `brace`
   *   sidewalls. `reach` when either hand cannot fit its goal.
   * @see https://pmc.ncbi.nlm.nih.gov/articles/PMC6851484/
   * @mechanics delegated
   */
  export function dress(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanDress.IParams>,
  ): ReturnType<typeof prepareWardrobeHeadwear> {
    return prepareWardrobeHeadwear(context);
  }

  /**
   * Move the zip on a staged garment to its open or closed stop.
   *
   * Stage the garment with an articulated `zip` slider whose positive
   * travel moves its visible pull toward the closed stop. Use a free hand.
   * Closing advances from the displayed entry state to the declared travel.
   * Opening returns to zero. The drive retains its endpoint after the action.
   *
   * Grip begins at `zipHeld`. The decisive `strokeEnd` ends the drive and
   * begins the return. `relax` marks the terminal cut. Skill times transport
   * from hand travel and remaining slider travel. The endpoint is fixed.
   *
   * @param context The occurrence with the staged garment, side and zip row.
   * @returns The prepared reach, grip, release and persistent slider drive.
   * @throws {Error} `affordance` on `side` for an
   *   occupied or supporting hand or on `opening` for an incompatible zip.
   *   `reach` when the hand cannot fit the slider and `parameter` for an
   *   invalid drive or slider state.
   * @throws {Error} When the occurrence cannot read the garment.
   * @mechanics delegated
   */
  export function wardrobe(
    context: IAutoMovieMotionHumanActionContext<IZip>,
  ): ReturnType<typeof prepareWardrobeZip> {
    return prepareWardrobeZip(context);
  }
}
