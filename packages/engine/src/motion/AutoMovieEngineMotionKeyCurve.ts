import type {
  IAutoMovieResult,
  IAutoMovieMotionInterval,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  prepare as prepareImplementation,
  prepareRotation as prepareRotationImplementation,
  prepareVector as prepareVectorImplementation,
} from "../internal/keyframes/prepareMotionKeyCurve";
import { admitKernelResult } from "../internal/validation-shared/admitKernelResult";
import type { IAutoMovieEngineKernelError } from "./IAutoMovieEngineKernelError";

/**
 * Prepare monotone scalar and vector key curves and spherical rotation curves.
 *
 * A segment owns its start and excludes its end. At a key report its stored
 * value and select the incoming or outgoing segment's tangent. Outside the
 * clock hold the adjacent value with zero rate. Reads are order independent.
 */
export namespace AutoMovieEngineMotionKeyCurve {
  /**
   * One key of a channel, by the tangent the curve takes there.
   */
  export type IKey = IPassKey | IStopKey | IVelocityKey;

  /**
   * A key the curve passes through with the modified Akima tangent of its
   * neighbours' values: an intermediate pose of a movement that does not rest.
   */
  export interface IPassKey extends IKeyBase {
    /** Discriminant. */
    type: "pass";
  }

  /**
   * A key where the curve rests, with a zero tangent: a hold's start or end, a
   * resting contact's onset or release, or an act's end.
   */
  export interface IStopKey extends IKeyBase {
    /** Discriminant. */
    type: "stop";
  }

  /**
   * A key the curve passes at a declared rate: a contact made at speed, whose
   * velocity the act takes from its study.
   */
  export interface IVelocityKey extends IKeyBase {
    /** Discriminant. */
    type: "velocity";

    /**
     * The channel's rate at the key, the caller's unit per second (degrees
     * per second for an angular channel): the curve's tangent arriving at the
     * key, and leaving it unless `after` says otherwise. It must keep both of
     * its segments monotone.
     */
    velocity: number;

    /**
     * The rate leaving the key, where an impact or a release changes it, the
     * caller's unit per second; `velocity` is then the rate arriving, as a
     * glTF 2.0 cubic-spline key's in- and out-tangents are (Godot
     * `gltf_document.cpp`, lines 5086-5088). Absent, the curve leaves at
     * `velocity`.
     */
    after?: number;
  }

  /**
   * The time and value every key holds.
   */
  export interface IKeyBase {
    /**
     * Seconds, finite; strictly increasing along the keys.
     */
    time: number;

    /**
     * The channel's value at the key, finite, in the caller's unit (degrees for
     * an angular channel).
     */
    value: number;
  }

  /** Optional estimates for the prepared curve. */
  export interface IPeakOptions {
    /** Estimate each segment's speed peak. Defaults to true. */
    readonly peak?: boolean;
  }

  /** How a scalar channel's values are read. */
  export interface IOptions extends IPeakOptions {
    /**
     * Whether the values are angles in degrees, unwrapped along the keys the
     * short way round. Absent, they are plain numbers.
     */
    angle?: boolean;
  }

  /**
   * One key of a vector channel, such as an effector's position: the same
   * three kinds as a scalar key, with a vector value and vector rates.
   */
  export type IVectorKey = IVectorPassKey | IVectorStopKey | IVectorVelocityKey;

  /** A vector key the curve passes with Akima tangents, as a pass key does. */
  export interface IVectorPassKey extends IVectorKeyBase {
    /** Discriminant. */
    type: "pass";
  }

  /** A vector key the curve comes to rest on, as a stop key does. */
  export interface IVectorStopKey extends IVectorKeyBase {
    /** Discriminant. */
    type: "stop";
  }

  /**
   * A vector key the curve passes at declared rates, per axis.
   */
  export interface IVectorVelocityKey extends IVectorKeyBase {
    /** Discriminant. */
    type: "velocity";

    /** The rate arriving at the key, the caller's unit per second. */
    velocity: IAutoMovieVector3;

    /** The rate leaving it; absent, `velocity`. */
    after?: IAutoMovieVector3;
  }

  /**
   * The time and value every vector key holds.
   */
  export interface IVectorKeyBase {
    /** Seconds, finite; strictly increasing along the keys. */
    time: number;

    /** The channel's value at the key, in the caller's unit. */
    value: IAutoMovieVector3;
  }

  /**
   * One key of a rotation channel, such as a held prop's attitude.
   */
  export interface IRotationKey {
    /**
     * `stop` where the rotation rests, `pass` where it turns on through.
     */
    type: "pass" | "stop";

    /** Seconds, finite; strictly increasing along the keys. */
    time: number;

    /** The rotation at the key, a unit quaternion. */
    value: IAutoMovieQuaternion;
  }

  /** A value and its outgoing rate at one second. */
  export interface ISample<Value, Rate> {
    /** The value at the second. */
    readonly value: Value;

    /** The outgoing rate at the second, per second. */
    readonly rate: Rate;
  }

  /** Read a held value or either rate at a shared key. */
  export interface IRead<Value, Rate> {
    /** The value at second `t`, held before the first and after the last key. */
    at(t: number): Value;

    /** The outgoing rate at `t`, per second. */
    rate(t: number): Rate;

    /** The incoming rate at `t`, per second; differs from `rate` at a key. */
    rateBefore(t: number): Rate;

    /** The value and the outgoing rate at `t`, from one key lookup. */
    sample(t: number): ISample<Value, Rate>;
  }

  /** Closed range in the channel's units. */
  export interface IRange {
    /** The least value, or `-Infinity` for none. */
    readonly low: number;

    /** The greatest value, or `Infinity` for none. */
    readonly high: number;
  }

  /** Closed coordinate bounds in the channel's units. */
  export interface IBox {
    /** The least value on each axis. */
    readonly low: Readonly<IAutoMovieVector3>;

    /** The greatest value on each axis. */
    readonly high: Readonly<IAutoMovieVector3>;
  }

  /** Half-open playback interval with a speed certificate on its closed span. */
  export interface ISegment extends IAutoMovieMotionInterval {
    /** Upper speed bound on the closed span, or undefined when unproved. */
    readonly speedBound: number | undefined;
  }

  /** Scalar control hull and absolute speed bound. */
  export interface IScalarSegment extends ISegment {
    /** The control hull's value range. */
    readonly range: IRange;

    /** Upper bound of the absolute rate on the closed span. */
    readonly speedBound: number;
  }

  /** Vector control hull and Euclidean speed bound. */
  export interface IVectorSegment extends ISegment {
    /** The control hull's coordinate bounds. */
    readonly box: IBox;

    /** Upper bound of the rate's Euclidean norm on the closed span. */
    readonly speedBound: number;
  }

  /** Certification for a closed scalar range and for each segment. */
  export interface IWithin {
    /** Whether every key and every segment is certified inside the range. */
    readonly within: boolean;

    /** Each segment's certification, in segment order. */
    readonly segments: readonly boolean[];
  }

  /** Scalar playback and closed-segment proof data. */
  export interface IPrepared extends IRead<number, number> {
    /** Discriminates scalar playback. */
    readonly type: "scalar";

    /** The key seconds. */
    readonly times: readonly number[];

    /** One segment per pair of neighbouring keys. */
    readonly segments: readonly IScalarSegment[];
    /** Read the stored absolute peak estimate, if proved. */
    peak(segment: number): number | undefined;
    /** Certify a closed range using the hull and at most one midpoint split. */
    within(range: IRange): IWithin;
  }

  /** Vector playback and closed-segment proof data. */
  export interface IPreparedVector extends IRead<
    IAutoMovieVector3,
    IAutoMovieVector3
  > {
    /** Discriminates vector playback. */
    readonly type: "vector";

    /** The key seconds. */
    readonly times: readonly number[];

    /** One segment per pair of neighbouring keys. */
    readonly segments: readonly IVectorSegment[];
    /** Read the stored Euclidean peak estimate, if proved. */
    peak(segment: number): number | undefined;
  }

  /** Rotation playback with parent-frame angular rates in radians per second. */
  export interface IPreparedRotation extends IRead<
    IAutoMovieQuaternion,
    IAutoMovieVector3 | undefined
  > {
    /** Discriminates rotation playback. */
    readonly type: "rotation";

    /** The key seconds. */
    readonly times: readonly number[];

    /** One segment per pair of neighbouring keys. */
    readonly segments: readonly ISegment[];
    /** Read a stationary, stop-arc or certified two-key pass peak. */
    peak(segment: number): number | undefined;
  }

  /** Failed clock, authored tangent, or numeric domain. */
  export type RefusalKind = "times" | "velocity" | "domain";

  /** Prepare scalar playback, tangent admission and closed-segment proofs. */
  export function prepare(
    keys: readonly IKey[],
    options?: IOptions,
  ): IAutoMovieResult<IPrepared, IAutoMovieEngineKernelError<RefusalKind>, null> {
    return admitKernelResult(prepareImplementation(keys, options));
  }

  /** Prepare vector playback on one clock and certify Euclidean speed. */
  export function prepareVector(
    keys: readonly IVectorKey[],
    options?: IPeakOptions,
  ): IAutoMovieResult<IPreparedVector, IAutoMovieEngineKernelError<RefusalKind>, null> {
    return admitKernelResult(prepareVectorImplementation(keys, options));
  }

  /**
   * Prepare the signed stop arcs and the spherical cubic at pass segments.
   *
   * Pass segments with four identical signed controls are stationary.
   * A certified two-key pass exposes its rate, peak and speed bound.
   * Other moving pass segments expose value only. A stop segment keeps
   * its zero one-sided endpoint rate when its interior rate is out of range.
   */
  export function prepareRotation(
    keys: readonly IRotationKey[],
  ): IAutoMovieResult<IPreparedRotation, IAutoMovieEngineKernelError<"times" | "domain">, null> {
    return admitKernelResult(prepareRotationImplementation(keys));
  }
}
