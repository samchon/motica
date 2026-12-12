import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { IAutoMovieRigidTransform } from "../geometry/IAutoMovieRigidTransform";
import type { IAutoMovieMotionFrameTarget } from "./IAutoMovieMotionFrameTarget";
import type { IAutoMovieMotionTarget } from "./IAutoMovieMotionTarget";

/** Equipment exercises using fitted body support and real moving material. */
export namespace IAutoMovieMotionHumanGymMachine {
  /** A bench set with an already held barbell. */
  export interface IBenchPress {
    count: number;
    /** Flat bench face that receives the back. */
    on: Extract<IAutoMovieMotionTarget, { kind: "prop" }>;
    /** The bar initially held in the lead hand and the partner grip on it. */
    prop: string;
    lead: AutoMovieHumanSide;
    supportGrip: string;
    /** The reference frame of both authored bar poses. */
    frame: IAutoMovieMotionFrameTarget;
    /** Approach to the lower point. Preparation places its actual shaft against the sternum. */
    chest: IAutoMovieRigidTransform;
    /** Bar's raised rigid placement in the same frame. */
    lockout: IAutoMovieRigidTransform;
    /** Seconds to reach the bench, lower the bar, pause and press. */
    enter: number;
    lower: number;
    hold: number;
    press: number;
  }

  /** A pedal revolution on a seated machine with authored crank travel. */
  export interface ICycling extends ISites {
    /** Whole crank revolutions and the seconds per revolution. */
    count: number;
    period: number;
    /** Seconds before the crank starts, enough for both feet and hands to acquire. */
    ready: number;
    /** The prop's crank articulation. */
    crank: string;
  }

  /** One repeated drive and recovery on a seated rowing ergometer. */
  export interface IRowing extends ISites {
    count: number;
    /** Seconds allowed for the body and the handle grips to acquire at the catch. */
    ready: number;
    /** The sliding seat and handle articulation names. */
    seatTravel: string;
    handleTravel: string;
    /** Metres each part travels along its own slider. */
    seatStroke: number;
    handleStroke: number;
    /** Seconds from catch through legs, arms, release and seat return. */
    legs: number;
    pull: number;
    handsAway: number;
    recover: number;
  }

  /** The five material contacts on the machine. */
  export interface ISites {
    on: string;
    seat: string;
    feet: ISideSites;
    hands: ISideSites;
  }

  /** A distinct named material site for each side. */
  export interface ISideSites {
    left: string;
    right: string;
  }
}
