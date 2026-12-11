import type { IAutoMovieArchetypeError } from "../errors/IAutoMovieArchetypeError";
import type { IAutoMovieMotionError } from "../errors/IAutoMovieMotionError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieRigidTransform } from "../geometry/IAutoMovieRigidTransform";
import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { IAutoMovieMotionHumanProp } from "./IAutoMovieMotionHumanProp";
import type { IAutoMovieMotionPropLaunch } from "./IAutoMovieMotionPropLaunch";

/**
 * A capability for reading a performance prop and its world frame at film
 * instants, with optional articulation state. Action planning reads this view
 * instead of owning prop placement.
 */
export interface IAutoMovieMotionHumanPropReader {
  /** The prop as declared. */
  prop: IAutoMovieMotionHumanProp;

  /**
   * Its displayed world frame at a film second.
   *
   * @param t Film seconds.
   * @returns The frame.
   */
  frame(t: number): IAutoMovieRigidTransform;

  /**
   * The displayed frame and prop-local geometry at one film second. Read during
   * preparation only when a law needs the posed material geometry.
   *
   * @param t Film seconds.
   * @returns The displayed frame and the posed affordances and colliders.
   */
  snapshot?(t: number): IAutoMovieMotionHumanPropReader.ISnapshot;

  /**
   * Prepare a named contact's displayed world frame, including articulation.
   * Uses the same prop placement as {@link frame}.
   *
   * @param id The prop's point or affordance name.
   * @returns The frame and its material findings at each film second. A
   *   blocked articulation can retain a frame. A missing site leaves none.
   */
  prepareSite?(id: string): (
    t: number,
  ) => IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, IAutoMovieRigidTransform | null>;

  /**
   * Prepare several named contacts' displayed world frames read together, as
   * MuJoCo's `mj_kinematics` composes every body's frame in one pass over its
   * tree and Drake's `RigidTransform` composes fixed frames.
   *
   * Element `i` of the value equals `prepareSite(ids[i])(t).value` bit for bit. A
   * rigid prop reads {@link frame} once per call and composes each site's
   * fixed local transform (`AutoMovieEngineRigidTransform.prepareCompose`); an
   * articulated site, a ring for one, reads its own chain.
   *
   * @param ids The props' point or affordance names, in the order of the read.
   * @returns A reader of one frame per id. A refused sample retains the array
   *   only when every frame is available. Shared articulation findings occur
   *   once per sample.
   */
  prepareSites?(
    ids: readonly string[],
  ): (t: number) => IAutoMovieResult<
    readonly IAutoMovieRigidTransform[],
    IAutoMovieMotionError,
    readonly IAutoMovieRigidTransform[] | null
  >;

  /**
   * Whether the prop provably stays as placed until a film second: its
   * {@link frame} and every {@link prepareSite} reader give the same values at every second up
   * to and including it.
   *
   * `true` is a certificate a law may use to read the prop once instead of
   * sampling it. `false` means rest is not proven, and the prop is read at
   * every sample as before. A reader without this method proves nothing.
   *
   * @param t Film seconds.
   * @returns Whether rest is proven through the second.
   */
  restsThrough?(t: number): boolean;

  /**
   * The original launch publication displaying the prop at a film second, if
   * the reader tracks flights and one still owns the prop.
   */
  launchAt?(t: number): IAutoMovieMotionPropLaunch | undefined;

  /**
   * The selected launch and two displayed frames from one collision search
   * bounded by the later film second.
   *
   * The flight is read with the hands the reading action declares it takes
   * the prop with (`IAutoMovieMotionHumanActionLaw.catches`) left out of what
   * the prop meets: those hands are this action's to place, so the pose they
   * have before it (a carrier's) is no obstacle to the ball they reach for.
   * They are left out from the launch through `seconds`, wider than the
   * admitted capture's own window (its fitted approach, from the reception's
   * start to the capture), because that start is the plan's output and does
   * not exist while the plan reads its flight. The admission sweeps the flight
   * again over the planned hands, so nothing the wider window leaves out goes
   * unread.
   *
   * @param t The later film second, at interception.
   * @param before An earlier film second on the same launch to read for its
   *   approach.
   * @returns The launch identity and both world frames, if this flight owns
   *   both samples. An absent approach is a successful empty read. A refused
   *   sweep cannot certify contact, even when its prefix remains visible.
   */
  flightApproach?(
    t: number,
    before: number,
  ): IAutoMovieResult<IAutoMovieMotionHumanPropReader.IFlightApproach | undefined, IAutoMovieMotionError, null>;

  /**
   * The prop socket currently carrying this prop, if a socket is its displayed
   * carrier at these film seconds.
   */
  mountAt?(
    t: number,
  ): Pick<IAutoMovieMotionHumanProp.IMounted, "prop" | "point"> | undefined;

  /**
   * The performer's hand holding this prop at a film second, if a hand is its
   * displayed carrier then: the same grip custody the frame is read by, so a
   * law can ask who is armed instead of guessing from distances.
   *
   * @param t Film seconds.
   * @returns The holding performer and hand, or none when no hand holds it.
   */
  holderAt?(
    t: number,
  ): IAutoMovieMotionHumanPropReader.IHolder | undefined;

  /**
   * Whether the named performer closes a placed carrying grip at this film
   * second. At a handoff the outgoing hand can still supply `frame` at this
   * second, so a release uses this receipt to match the incoming grip.
   */
  gripClosesAt?(subject: string, t: number): boolean;

  /**
   * The performer and bone carrying this prop as worn at a film second.
   * Reads the displayed custody history, including wear from earlier actions.
   * At a hand's capture second the outgoing wear still supplies the frame.
   */
  wearerAt?(
    t: number,
  ): Pick<IAutoMovieMotionHumanProp.IWorn, "subject" | "bone"> | undefined;

  /**
   * The travel of each of its articulations an act or its own track has moved
   * by a film second (`AutoMovieMotionHumanPerformance.state`); an articulation
   * absent from the record is at rest. Read at plan time like `frame`, so an
   * act that operates a part starts from where the part is. Absent from a
   * context that tracks no state, where every articulation is at rest.
   *
   * @param t Film seconds.
   * @returns Travel by articulation id.
   */
  state?(t: number): Readonly<Record<string, number>>;
}

/** Observations a prop reader can return. */
export namespace IAutoMovieMotionHumanPropReader {
  /** A prop's displayed placement and local material at one film second. */
  export interface ISnapshot {
    /** The prop's displayed world frame. */
    frame: IAutoMovieRigidTransform;

    /** Its posed affordances and colliders in that frame. */
    posed: IAutoMovieMotionHumanProp.IPosed;

    /** Findings from the requested articulation, alongside its retained pose. */
    readonly diagnostics?: readonly IAutoMovieArchetypeError[];
  }

  /** Two world frames of the same placed launch before and at interception. */
  export interface IFlightApproach {
    /** The borrowed, original publication. */
    launch: IAutoMovieMotionPropLaunch;
    /** The prop's displayed world frame at the later time. */
    frame: IAutoMovieRigidTransform;
    /** The prop's displayed world frame at the earlier time. */
    before: IAutoMovieRigidTransform;

    /**
     * The prop's world frame on this same flight at another film second, from
     * the same collision search: the trajectory a catch reaches along before the
     * later time.
     *
     * @param t A film second from the launch through the later time.
     * @returns The world frame.
     */
    sample(t: number): IAutoMovieRigidTransform;
  }

  /** The hand that holds a prop at a film second. */
  export interface IHolder {
    /** The holding performer's subject. */
    subject: string;
    /** The holding hand. */
    side: AutoMovieHumanSide;
  }
}
