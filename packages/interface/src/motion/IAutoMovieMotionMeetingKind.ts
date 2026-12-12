import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieMotionError } from "../errors/IAutoMovieMotionError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieMotionCoupling } from "./IAutoMovieMotionCoupling";
import type { IAutoMovieMotionHumanTarget } from "./IAutoMovieMotionHumanTarget";
import type { IAutoMovieMotionMeeting } from "./IAutoMovieMotionMeeting";
import type { IAutoMovieMotionMeetingRole } from "./IAutoMovieMotionMeetingRole";
import type { IAutoMovieMotionMeetingTiming } from "./IAutoMovieMotionMeetingTiming";

/**
 * A reusable meeting law declaring roles, contact targets and timing, with
 * optional placement and coupling capabilities. The engine resolves
 * it against the participating performers.
 */
export interface IAutoMovieMotionMeetingKind {
  /** The kind's name (`handshake`, `handover`, `strike`). */
  name: string;

  /** The role names, one per performer; a symmetric action names one role twice. */
  roles: readonly string[];

  /** Each shared contact's default place, which a role offers when alone. */
  contacts: Readonly<Record<string, IAutoMovieMotionHumanTarget.IDefault>>;

  /**
   * One role's natural timing toward the contacts.
   *
   * @param role The role.
   * @param contacts The contacts' world points, metres.
   * @returns The role's instants since the meeting starts, or a finding about its timing.
   */
  timing(
    role: IAutoMovieMotionMeetingRole,
    contacts: Readonly<Record<string, IAutoMovieVector3>>,
  ): IAutoMovieMotionMeetingTiming | IAutoMovieResult<IAutoMovieMotionMeetingTiming, IAutoMovieMotionError, null>;

  /**
   * Where the contacts lie when every role is present; the mean of the roles'
   * default places when absent.
   *
   * @param roles The roles, in the meeting's order.
   * @returns Each contact's world point, metres.
   */
  place?(
    roles: readonly IAutoMovieMotionMeetingRole[],
  ): Record<string, IAutoMovieVector3>;

  /**
   * A placement whose geometry can refuse a shared contact. A failure may hold
   * already prepared contact points. Timing must accept those partial points.
   */
  placeResult?(roles: readonly IAutoMovieMotionMeetingRole[]): IAutoMovieMotionMeetingKind.IPlacementResult;

  /**
   * Place oriented anatomical contacts once from the complete pair, giving
   * their world points, outward normals and any fitted turns.
   */
  surfaces?(
    roles: readonly IAutoMovieMotionMeetingRole[],
  ): IAutoMovieMotionMeetingKind.ISurfaceResult;

  /** Admit a fixed tabletop pose once both seated entries and instants are known. */
  tabletop?(
    roles: readonly IAutoMovieMotionMeetingRole[],
    instants: IAutoMovieMotionMeetingTiming,
  ): IAutoMovieResult<IAutoMovieMotionMeeting.ITabletop, IAutoMovieMotionError, null>;
  /**
   * The coupling of a kind in which one role bears another: the borne role's
   * contacts on the bearer with their load shares, and the mass the bearer
   * carries with its centre. The ordered roles supply it once when all are present.
   *
   * @param roles The roles, in the meeting's order.
   * @param instants The meeting's shared instants, film seconds.
   * @returns The coupling or the finding that prevented it.
   */
  couple?(
    roles: readonly IAutoMovieMotionMeetingRole[],
    instants: IAutoMovieMotionMeetingTiming,
  ): IAutoMovieResult<IAutoMovieMotionCoupling, IAutoMovieMotionError, null>;
}

/** The contact surface a meeting reads. */
export namespace IAutoMovieMotionMeetingKind {
  /** The oriented contacts and any finding that prevents rigid contact. */
  export type ISurfaceResult = IAutoMovieResult<
    Record<string, ISurface>,
    IAutoMovieMotionError,
    Record<string, ISurface> | null
  >;

  /** A set of admitted points and the cause that stopped its preparation. */
  export type IPlacementResult = IAutoMovieResult<
    Record<string, IAutoMovieVector3>,
    IAutoMovieMotionError,
    Record<string, IAutoMovieVector3> | null
  >;

  /**
   * A contact's world point and outward normal before the meeting grants solid
   * contact.
   */
  export interface ISurface extends Pick<
    IAutoMovieMotionHumanTarget.IPlace,
    "point" | "normal"
  > {
    /** The turn about the outward normal, in degrees, when the kind fits one. */
    turn?: number;
  }
}
