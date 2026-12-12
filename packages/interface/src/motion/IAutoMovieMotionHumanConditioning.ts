import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { IAutoMovieMotionFrameTarget } from "./IAutoMovieMotionFrameTarget";
import type { IAutoMovieMotionHumanLieDown } from "./IAutoMovieMotionHumanLieDown";

/** Cyclic floor and rope warm-ups with authored timing and form. */
export namespace IAutoMovieMotionHumanConditioning {
  /** An A-skip in place. Each repetition drives one knee and hops on the other foot. */
  export interface ISkip {
    count: number;
    /** First driven knee. */
    lead: AutoMovieHumanSide;
    /** Seconds for the knee drive, lift-off, flight, absorption and return. */
    timing: ISkipTiming;
    /** Standing support knee flexion at its lowest point, degrees. */
    dip: number;
    /** The raised thigh and knee flexions, degrees. */
    knee: readonly [hip: number, flexion: number];
    /** Opposite arms' forward shoulder, back shoulder, and elbow angles, degrees. */
    arms: readonly [forward: number, back: number, elbow: number];
  }

  /** The ordered seconds of an A-skip repetition. */
  export interface ISkipTiming {
    drive: number;
    push: number;
    flight: number;
    absorb: number;
    return: number;
  }

  /** A two-foot hop turning an articulated cable through one revolution. */
  export interface IRope {
    count: number;
    /** Seconds per revolution and the interval both feet are airborne. */
    period: number;
    flight: number;
    /** Seconds to take the two handles before the first turn. */
    enter: number;
    /** The rigged rope, its axle, and the two handle sites on the axle. */
    prop: string;
    rotation: string;
    leftGrip: string;
    rightGrip: string;
    /** The rope's mid-span exterior site at its rest angle, before driving. */
    cord: string;
  }

  /** A hands-down, chest-down burpee with a vertical finishing jump. */
  export interface IBurpee {
    count: number;
    /** The floor stations of both palms and the rear plank's toe tips. */
    palms: IStancePair;
    toes: IStancePair;
    /** The floor face the chest reaches between the descent and press. */
    floor: IAutoMovieMotionFrameTarget;
    /** Toe clearance between the home and plank stations, metres. */
    footLift: number;
    /** Desired shapes of the crouch, long plank and chest-down support. */
    crouch: IAutoMovieMotionHumanLieDown.IPose;
    plank: IAutoMovieMotionHumanLieDown.IPose;
    bottom: IAutoMovieMotionHumanLieDown.IPose;
    /** Enter, stretch, lower, hold, press, tuck, drive, fly, absorb, return. */
    timing: IBurpeeTiming;
  }

  /** A left and right station in the stage. */
  export interface IStancePair {
    left: IAutoMovieMotionFrameTarget;
    right: IAutoMovieMotionFrameTarget;
  }

  /** The positive seconds of the successive burpee phases. */
  export interface IBurpeeTiming {
    enter: number;
    stretch: number;
    lower: number;
    hold: number;
    press: number;
    tuck: number;
    drive: number;
    fly: number;
    absorb: number;
    return: number;
  }
}
