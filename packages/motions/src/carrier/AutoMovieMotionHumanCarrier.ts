import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanHoldHandles,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanSupportTransfer,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { carrierPush } from "../internal/carrier/carrierPush";
import { carrierApproachCart } from "../internal/carrier/carrierApproachCart";
import { carrierPushCart } from "../internal/carrier/carrierPushCart";
import { carrierSupportTransfer } from "../internal/carrier/carrierSupportTransfer";
import { HumanHoldHandles } from "../internal/assisted-transitions/HumanHoldHandles";

/** Actions for a performer working with or crossing between carriers. */
export namespace AutoMovieMotionHumanCarrier {
  /** A cart at rest with two distinct handle affordances. */
  export interface IApproachCart {
    /** The cart's subject id. */
    cart: string;
    /** The left hand's handle, `leftHandle` when absent. */
    left?: string;
    /** The right hand's handle, `rightHandle` when absent. */
    right?: string;
  }

  /**
   * Walk to a stationary cart and close both hands on its handles. The stop
   * falls inside the overlap of the performer's two reach intervals projected
   * along the approach. The grip load time comes from `grip.load`.
   *
   * @param context The standing performer, cart and its handle sites.
   * @returns The walk, paired grasp and settled `handlesOn` event.
   * @throws {Error} For a non-standing entry, missing
   *   handle or cart, or when no stance on the approach reaches both grips.
   * @mechanics local stance fitted to the two wrist-reach intervals
   */
  export function approachCart(
    context: IAutoMovieMotionHumanActionContext<IApproachCart>,
  ): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
    return carrierApproachCart(context);
  }

  /**
   * Take a placed carrier's handles and keep them through the hold.
   *
   * @param context The carrier, named handles and hold.
   * @returns The prepared bilateral reach and grip windows.
   */
  export function holdHandles(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanHoldHandles>,
  ): ReturnType<typeof HumanHoldHandles> {
    return HumanHoldHandles(context);
  }

  /**
   * Take two short steps between named, level carrier surfaces.
   *
   * Both feet enter planted on `from`. The lead sole lands on `to` while
   * the trailing sole still bears on `from`. The trailing landing is decisive.
   * Both soles and the root then hold their marks in the destination frame.
   * Stationary and co-moving docks are checked at entry and trailing touchdown.
   * Cuts to standing or walking open at the decisive `trailContact`.
   *
   * @param context The entered stance, named rectangular surfaces and film offset.
   * @returns The prepared transfer, contact cues and live carrier inputs,
   *   or `base` findings on `from`, `to` or `landing`
   *   for missing or ineligible surface geometry, a displaced dock, an
   *   unsupported entry or a landing outside the short-step reach.
   *   `base` on `seconds` for duration outside 1.2 to 3 seconds, or on
   *   `docking` for an unsupported docking mode.
   * @mechanics delegated
   */
  export function supportTransfer(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSupportTransfer>,
  ): ReturnType<typeof carrierSupportTransfer> {
    return carrierSupportTransfer(context);
  }

  /** One level leg with the carrier already in its travelling attitude. */
  export interface IParams extends IAutoMovieMotionHumanCustody.IMeasurePush {
    /** The walker's destination on the floor, in world metres. */
    to: IAutoMovieVector3;

    /** The carrier's world pose at the stop, with its wheels on the floor. */
    arrival: IAutoMovieRigidTransform;

    /** Seconds at rest on the handles after stopping. Zero when absent. */
    settle?: number;

    /** Keep the first hand's grip past the act. Release at the end when absent. */
    retain?: boolean;
  }

  /** The carrier, handles and paired destinations of a forward push. */
  export type IPushCart = Omit<IParams, "direction" | "to"> & IPushCartDestination;

  /**
   * Push a cart or trolley ahead and stop on its handles.
   *
   * @param context The loaded cart, handles and forward travel marks.
   * @returns The pushing row of {@link push}, with its authored exit.
   * @throws {Error} As {@link push}.
   * @mechanics delegated
   */
  export function pushCart(
    context: IAutoMovieMotionHumanActionContext<IPushCart>,
  ): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
    return carrierPushCart(context);
  }

  /**
   * Walk a loaded carrier along one level leg and stop.
   *
   * Enter on both feet with the hands at the handles and the carrier in its
   * rolling attitude. Use one hand for a suitcase's extended pull bar
   * or a stroller's single handle. Give distinct sites for a cart, wheelchair,
   * bed or raised wheelbarrow steered with both hands. Include cargo or the
   * passenger's mass in weight-based resistance. Bind a visible passenger to
   * the carrier separately.
   *
   * For a push, place the floor mark ahead on the entry heading. For a pull,
   * place it behind the walker, who keeps facing the carrier. Give the
   * walker's floor mark and the
   * carrier's arrival pose together, keeping the handles in reach. The
   * carrier starts in its scene pose and follows the world-space keys
   * supplied to `Custody.push`. Wheel articulation, a wheelbarrow's initial
   * lift and forward towing of a trailing suitcase require separate motion.
   *
   * `roll` starts the walk and the handle windows. The closing footfall
   * sets the decisive `stop`. The grip continues through the authored
   * `settle` time. `release` at the end permits a cut to stand or walk.
   * With `retain` the release is omitted and a cut to stand keeps the grip.
   * The measured resistance sets the walking pace and the trunk effort.
   * Replaying the same occurrence keeps the foot schedule and cue times.
   *
   * @param context The standing occurrence, loaded carrier and paired marks.
   * @returns The prepared walk, carrier path, grip windows and cuts.
   * @throws {Error} For an unsupported entry base,
   *   unplanted feet, negative settle time, invalid resistance, missing
   *   handle, conflicting handle claims or an unreachable grip.
   * @see https://doi.org/10.1007/BF00242278
   * @see https://doi.org/10.1080/00140130600665869
   * @mechanics delegated
   */
  export function push(
    context: IAutoMovieMotionHumanActionContext<IParams>,
  ): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
    return carrierPush(context);
  }


  /** The optional floor destination of a cart push. */
  interface IPushCartDestination {
    /** Optional floor mark. Without it, preserve the entered offset from the cart. */
    to?: IAutoMovieVector3;
  }
}
