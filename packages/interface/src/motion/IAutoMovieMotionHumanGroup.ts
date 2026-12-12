import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieMotionError } from "../errors/IAutoMovieMotionError";
import type { IAutoMovieMotionHumanCrowd } from "./IAutoMovieMotionHumanCrowd";
import type { IAutoMovieMotionHumanEnsemble } from "./IAutoMovieMotionHumanEnsemble";
import type { IAutoMovieMotionHumanFormation } from "./IAutoMovieMotionHumanFormation";
import type { IAutoMovieMotionHumanObstacle } from "./IAutoMovieMotionHumanObstacle";
import type { IAutoMovieMotionHumanResponse } from "./IAutoMovieMotionHumanResponse";
import type { IAutoMovieMotionTarget } from "./IAutoMovieMotionTarget";
import type { IAutoMovieSteerCrowd } from "./IAutoMovieSteerCrowd";

/** Contracts of the commands that move many people (`AutoMovieMotionHumanGroup`). */
export namespace IAutoMovieMotionHumanGroup {
  /** A performer's grounded response to a shared cue. */
  export interface IReaction {
    /** The person, prop or world point the performer continues watching. */
    target: IAutoMovieMotionTarget;

    /** The response to show before the performer settles. */
    reaction: "cheer" | "deject" | "startle" | "brace" | "applaud";
  }

  /** A member's place in a moving formation. */
  export interface IStationProps {
    /** The group. */
    ensemble: IAutoMovieMotionHumanEnsemble.IEnsemble;

    /** The member. */
    member: IAutoMovieMotionHumanEnsemble.IMember;

    /** The formation kept; the group's own when absent. */
    formation?: IAutoMovieMotionHumanFormation;

    /** The film second the station is kept until; to the end when absent. */
    end?: number;
  }

  /** Members walking or running to goals on prepared travel stations. */
  export interface ICrowd {
    /** The group. */
    ensemble: IAutoMovieMotionHumanEnsemble.IEnsemble;

    /** Each member's goals in order, world metres, by member index. */
    goals: readonly (readonly IAutoMovieVector3[])[];

    /** The gait. */
    gait: "walk" | "run";

    /** The film second the group sets out. */
    start: number;

    /** The film second the steering ends, after `start`. */
    end: number;

    /** When each member sets out after `start`; `reaction` when absent. */
    latency?: IAutoMovieMotionHumanResponse.Latency;

    /** Ordinary avoidance when calm or absent, and authored pressure when panic. */
    mood?: "calm" | "panic";

    /**
     * Planar shoulder-disc response for `mood: "panic"` and individual members.
     * The requested speed remains subject to each member's steering cap.
     * An overlap at consecutive steering knots refuses the travel station.
     */
    panic?: IAutoMovieSteerCrowd.IPanic;

    /** Fixed obstacles steered around; none when absent. */
    obstacles?: readonly IAutoMovieMotionHumanObstacle[];

    /** Disjoint groups that retain their world offsets and follow the first member's goals. */
    groups?: readonly IAutoMovieMotionHumanEnsemble.IGroup[];
  }

  /** `crowd`'s result. */
  export type ICrowdResult = IAutoMovieResult<
    IAutoMovieMotionHumanCrowd.IResult,
    IAutoMovieMotionError,
    IAutoMovieMotionHumanCrowd.IResult | null
  >;

  /** A queue whose head leaves and whose others step up. */
  export interface IQueue {
    /** The group, queued in member order from the head. */
    ensemble: IAutoMovieMotionHumanEnsemble.IEnsemble;

    /** Where the head goes, world metres. */
    exit: IAutoMovieVector3;

    /** The film second the head leaves. */
    time: number;

    /** Seconds each member waits after the one ahead leaves; 0 when absent. */
    delay?: number;
  }

  /** One member's move along a queue or a manoeuvre. */
  export interface IMove {
    /** The member's index. */
    member: number;

    /** The film second it sets out. */
    time: number;

    /** Points it passes, world metres, the last where it stops. */
    path: readonly IAutoMovieVector3[];

    /** Heading on arrival, degrees about +Y from +Z. */
    facing: number;
  }

  /** A wave of raised bodies passing through a seated crowd. */
  export interface IWave {
    /** The group, in its seats. */
    ensemble: IAutoMovieMotionHumanEnsemble.IEnsemble;

    /** Where the wave starts, world metres. */
    from: IAutoMovieVector3;

    /** The way it travels through the seats, world; normalized. */
    direction: IAutoMovieVector3;

    /** The film second it starts. */
    time: number;

    /** Metres per second; 12 when absent (Farkas, Helbing and Vicsek 2002). */
    speed?: number;

    /** The wave's width, metres; 9 when absent (Farkas et al. 2002). */
    width?: number;
  }

  /** One member's part of a wave. */
  export interface IRaised {
    /** The member's index. */
    member: number;

    /** The film second it starts to rise. */
    rise: number;

    /** The film second it is raised highest. */
    peak: number;

    /** The film second it is back down. */
    down: number;
  }

  /** Hand clapping that falls into step and out of it. */
  export interface IApplause {
    /** The group. */
    ensemble: IAutoMovieMotionHumanEnsemble.IEnsemble;

    /** The film second the first member claps. */
    start: number;

    /** The film second the last member stops. */
    end: number;

    /**
     * How far the claps fall into step, from 0, each alone, to 1, all on one
     * beat; 0 when absent.
     *
     * @minimum 0
     * @maximum 1
     */
    sync?: number;
  }

  /** One member's claps. */
  export interface IClaps {
    /** The member's index. */
    member: number;

    /** The film second of each clap, in order. */
    claps: readonly number[];
  }
}
