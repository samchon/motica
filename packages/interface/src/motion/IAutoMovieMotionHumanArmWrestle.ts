import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";

/** The authored table, timing and outcome of a seated arm-wrestling scene. */
export namespace IAutoMovieMotionHumanArmWrestle {
  /** One role of a contest, sharing the contest geometry with its partner. */
  export interface IParams extends IContest {
    /** The other seated performer. */
    partner: string;

    /** The selected outcome for this performer. */
    role: Role;

    /** This role's receiving face when it differs from the table surface. */
    pad?: IParamsPad;

    /** The partner's receiving face when it differs from the table surface. */
    partnerPad?: IParamsPad;
  }

  /** The declared outcome of one role. */
  export type Role = "winner" | "loser";

  /** Geometry and authored timing common to the two roles. */
  export interface IContest {
    /** World point over the table where the clasp is centred. The surface determines height. */
    table: IAutoMovieVector3;

    /** The table's stationary finite receiving face. */
    surface: IParamsPad;

    /** How far the clasp rocks to either side while the result is unsettled, degrees. Zero holds the centre. */
    sway: number;

    /** The final tilt of the joined hands, positive degrees. */
    pin: number;

    /** Shared phase durations in seconds. */
    timing: ITiming;
  }

  /** The table face a placed elbow bears on. */
  export interface IParamsPad {
    /** Scene subject carrying the face. */
    prop: string;

    /** The prop's finite receiving affordance. */
    point: string;
  }

  /** The authored timing of the dramatic contest, in seconds. */
  export interface ITiming {
    /** The time each role has to come to the set position. */
    approach: number;

    /** Time holding set before `go`. */
    ready: number;

    /** The tied effort between `go` and `turn`. */
    struggle: number;

    /** The time from `turn` to the prescribed `pin`. */
    press: number;

    /** Seconds holding the result before `relax`. */
    hold: number;

    /** Time to release and return from the table. */
    recover: number;
  }
}
