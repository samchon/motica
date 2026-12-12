import type {
  AutoMovieQuaternionTuple,
  AutoMovieVector3Tuple,
} from "@automovie/interface";

/** A Human's jaw joint and the motions its ARKit jaw channels give it. */
export interface IHumanJawRig {
  /** The jaw joint, the mouth's centre of rotation, metres. */
  pivot: AutoMovieVector3Tuple;

  /** The lower central incisors' edge at rest, metres. */
  incisor: AutoMovieVector3Tuple;

  /** MetaHuman's `FACIAL_C_Jaw` carried onto this head, metres. */
  facialJaw: AutoMovieVector3Tuple;

  /**
   * The turn about +Z of the similarity carrying MetaHuman's head onto this
   * one, degrees.
   */
  headTurn: number;

  /** The incisors' edge's distance from the pivot, metres. */
  reach: number;

  /** The flexion that opens the incisors 52.9 mm, degrees. */
  flexionLimit: number;

  /** Each channel's motion at weight 1. */
  channels: IHumanJawRig.IChannel[];
}
export namespace IHumanJawRig {
  /** One ARKit jaw channel's motion at weight 1. */
  export interface IChannel extends IMotion {
    /** The ARKit channel. */
    channel: "jawOpen" | "jawLeft" | "jawRight" | "jawForward";
  }

  /**
   * The jaw's motion under one morph target at weight 1: an ARKit jaw
   * channel's, or a viseme's (`viseme_<name>`).
   */
  export interface IMotion {
    /** The target's name. */
    channel: string;

    /** The jaw's flexion, degrees. */
    flexion: number;

    /** The jaw's abduction, degrees. */
    abduction: number;

    /** The jaw's twist, degrees. */
    twist: number;

    /** The jaw's turn, the AutoMovie frame's quaternion. */
    rotation: AutoMovieQuaternionTuple;

    /**
     * The slide the turn about the pivot leaves of MetaHuman's motion, in the
     * head's frame, metres.
     */
    residual: AutoMovieVector3Tuple;

    /** The incisors' edge's shift, metres. */
    incisorShift: AutoMovieVector3Tuple;
  }
}
