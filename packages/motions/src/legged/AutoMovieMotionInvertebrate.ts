import {
  AutoMovieEngineMotionChain,
  AutoMovieEngineMotionCycle,
  AutoMovieEngineMotionWing,
  type IAutoMovieEngineMotionChainAlong,
  type IAutoMovieEngineMotionChainWaveSerpenoid,
  type IAutoMovieEngineKernelError,
} from "@automovie/engine";
import type {
  IAutoMovieMotionCycle,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  insectTripod as insectTripodImplementation,
  insectWings as insectWingsImplementation,
  myriapodTravel as myriapodTravelImplementation,
  spiderTetrapod as spiderTetrapodImplementation,
  wormUndulation as wormUndulationImplementation,
} from "../internal/nonhuman-locomotion/invertebrate";

/** Action templates for invertebrate footfalls, body motion and wing poses. */
export namespace AutoMovieMotionInvertebrate {
  /** Distinct left and right planting effector IDs on one body pair. */
  export type ILegPair = Required<AutoMovieEngineMotionCycle.IMetachronalPair>;

  /** A constant stride frequency in hertz and its window in film seconds. */
  export type IStride = Pick<
    IAutoMovieMotionCycle.ITime,
    "start" | "end" | "frequency"
  >;

  /** A stride for a six-legged insect with all its feet. */
  export interface ITripod extends IStride {
    /** The front, middle and hind pairs in that order. */
    pairs: readonly [ILegPair, ILegPair, ILegPair];
  }

  /** A stride for an eight-legged spider with all its feet. */
  export interface ITetrapod extends IStride {
    /** The spider's four pairs from front to back. */
    pairs: readonly [ILegPair, ILegPair, ILegPair, ILegPair];
  }

  /** A body segment and its gait pair bindings. */
  export interface ISegment extends IAutoMovieEngineMotionChainAlong.ILink {
    /** Pairs in front-to-back order. Use an empty tuple for a legless segment. */
    pairs:
      | readonly []
      | readonly [AutoMovieEngineMotionCycle.IMetachronalPair]
      | readonly [
          AutoMovieEngineMotionCycle.IMetachronalPair,
          AutoMovieEngineMotionCycle.IMetachronalPair,
        ];
  }

  /** The clock and phase settings for a metachronal leg wave. */
  export interface IWaveStride
    extends IStride, Omit<AutoMovieEngineMotionCycle.IMetachronal, "pairs"> {}

  /** A segmented body along a prepared path, with an authored leg wave. */
  export interface IMyriapodTravel extends Omit<
    IAutoMovieEngineMotionChainAlong.IProps,
    "links"
  > {
    /** Body segments from head to tail, with at least one leg pair in all. */
    segments: readonly ISegment[];

    /** The leg wave on the same film clock as the head's path distance. */
    stride: IWaveStride;
  }

  /** World body frames and the corresponding stride clock. */
  export interface IMyriapodPlan {
    /** Leading-point frames, in input segment order, and total occupied span. */
    body: IAutoMovieEngineMotionChainAlong.ILaid;

    /** A `stride` cycle with footfalls in segment, pair and left-right order. */
    stride: IAutoMovieMotionCycle.IPlanned;
  }

  /** A refused field in the gait or its constant-frequency clock. */
  export type StrideRefusal =
    | AutoMovieEngineMotionCycle.MetachronalRefusal
    | "frequency"
    | "end";

  /** A prepared stride or the gait and clock findings. */
  export type IStrideResult = IAutoMovieResult<
    IAutoMovieMotionCycle.IPlanned,
    IAutoMovieEngineKernelError<StrideRefusal>,
    null
  >;

  /** A finding reports a body, gait or clock constraint. */
  export type IMyriapodError = IAutoMovieEngineKernelError<
    IAutoMovieEngineMotionChainAlong.RefusalKind | StrideRefusal
  >;

  /** Both readers, or findings with any independently admitted reader. */
  export type IMyriapodResult = IAutoMovieResult<
    IMyriapodPlan,
    IMyriapodError,
    IMyriapodAttempt | null
  >;

  /** The independently prepared chain and stride on a refused complete motion. */
  export interface IMyriapodAttempt {
    /** Body playback when its links and course were admitted. */
    body: IMyriapodPlan["body"] | null;

    /** Stride playback when its gait and clock were admitted. */
    stride: IMyriapodPlan["stride"] | null;
  }

  /** The wing settings for a single mirrored stroke, including coupled wings. */
  export interface IWings extends Omit<
    AutoMovieEngineMotionWing.IProps,
    "duty" | "mode"
  > {
    /** Elevation strokes, horizontal hover sweep or a held spread glide. */
    mode: "flap" | "flapGlide" | "hover" | "glide";

    /**
     * Active share of a `flapGlide` period, in (0, 1]. Defaults to 1.
     *
     * @exclusiveMinimum 0
     * @maximum 1
     */
    duty?: number;
  }

  /** Body lengths and wave for a nematode's lateral undulation. */
  export type IWormUndulation = Omit<
    IAutoMovieEngineMotionChainWaveSerpenoid,
    "type" | "plane" | "bias"
  >;

  /**
   * Time an insect's alternating tripod stride.
   *
   * The front left, middle right and hind left touch down at phase 0 and the
   * other three half a stride later, each bearing for half the stride.
   * Effector IDs are distinct. The `stride` clock reads film seconds and holds
   * its phase before `start` and from `end` onward. The plan gives contact
   * timing only; the caller poses the rig.
   *
   * @param props The insect's three leg pairs and stride window.
   * @returns The prepared stride and its six footfalls, or null with gait and clock findings.
   * @see {@link https://doi.org/10.1242/jeb.078139 | Wosnitza et al. on tripod coordination in Drosophila}
   */
  export function insectTripod(props: ITripod): IStrideResult {
    return insectTripodImplementation(props);
  }

  /**
   * Time a spider's alternating tetrapod stride.
   *
   * The first and third right feet and the second and fourth left feet touch
   * down at phase 0 and their partners half a stride later, each group bearing
   * for half the stride. Effector IDs are distinct. The `stride` clock reads
   * film seconds and holds at the ends of its window. The footfalls cue a
   * separate spider rig.
   *
   * @param props The spider's four leg pairs and stride window.
   * @returns The prepared stride and its eight footfalls, or null with gait and clock findings.
   * @see {@link https://doi.org/10.1242/jeb.128.1.427 | Shultz on terrestrial spider footfalls}
   */
  export function spiderTetrapod(props: ITetrapod): IStrideResult {
    return spiderTetrapodImplementation(props);
  }

  /**
   * Stage a centipede or millipede following its head along a path.
   *
   * Give one gait pair per leg-bearing centipede segment, or each millipede
   * segment's pairs in order, both where it carries four legs; effector IDs
   * are unique across the body. `stride.lag` delays each pair ahead of the
   * one behind by that share of a stride, modulo a turn; a lag in (0.5, 1)
   * sends the wave tailward. The hindmost pair's left touchdown is phase 0.
   * `stride.opposition` delays the right side, 0.5 turns by default. Gait and
   * head progression share the film clock but are authored independently;
   * footfalls cue a separate leg rig.
   *
   * `body.at(t)` places segment leading points in the world, with +Z along
   * each segment's chord toward the front. `head(t)` is a pure reader of path
   * distance in metres; on an open path it stays within [occupied span, path
   * length]. Closed paths wrap. The stride holds outside its window.
   *
   * @param props The segments, prepared world path, head reader and stride.
   * @returns The body and stride readers, or findings and any admitted reader.
   * @throws {RangeError} Body reads refuse inadmissible head distance, coincident
   *   chord endpoints or a nonfinite twist.
   * @see {@link AutoMovieEngineMotionChain.alongCurve} for span and twist.
   * @see {@link AutoMovieEngineMotionCycle.metachronal} for gait admission.
   * @see {@link https://doi.org/10.1242/jeb.244688 | Diaz et al. on direct and retrograde centipede stepping}
   */
  export function myriapodTravel(props: IMyriapodTravel): IMyriapodResult {
    return myriapodTravelImplementation(props);
  }

  /**
   * Stage a mirrored wing stroke for an insect or butterfly.
   *
   * `flap` and `flapGlide` stroke in elevation; `flapGlide` pauses at the
   * positive extreme when its duty is below 1. `hover` sweeps horizontally
   * and `glide` holds the wings spread. A butterfly's forewing and hindwing
   * share one stroke per side. Time is seconds from the first stroke extreme,
   * held before zero. Body travel and rig binding are separate.
   *
   * Mass is in kilograms, full span in metres, total wing area in square
   * metres and peak-to-peak amplitude in degrees. An omitted frequency takes
   * Pennycuick's cruising-bird estimate.
   *
   * @param props The wing dimensions, stroke mode and timing.
   * @returns The prepared wing poses and beat reader, or the wing kernel's
   *   refusal and correction for size, frequency, amplitude or duty.
   * @see {@link AutoMovieEngineMotionWing.prepare} for admission and sampling.
   * @see {@link https://doi.org/10.1088/1748-3182/5/2/026003 | Tanaka and Shimoyama on simple flapping in swallowtails}
   * @see {@link https://pubmed.ncbi.nlm.nih.gov/24554578/ | Nabawy and Crowther on hovering insect flight}
   */
  export function insectWings(
    props: IWings,
  ): ReturnType<typeof AutoMovieEngineMotionWing.prepare> {
    return insectWingsImplementation(props);
  }

  /**
   * Stage lateral undulation of a nematode with its head held at the origin.
   *
   * Link lengths and wavelength are in metres, winding in degrees, frequency
   * in hertz and entry phase in turns. A positive frequency travels tailward;
   * zero winding holds a straight body. Leading-point frames lie in the local
   * XZ plane with +Z forward; head travel needs a separate world placement.
   *
   * @param props The body lengths and prescribed undulation.
   * @returns The prepared chain or the wave kernel's refusal and correction.
   * @see {@link AutoMovieEngineMotionChain.wave} for admission and sampling.
   * @see {@link https://doi.org/10.1073/pnas.1003016107 | Fang-Yen et al. on travelling body waves in nematodes}
   */
  export function wormUndulation(
    props: IWormUndulation,
  ): ReturnType<typeof AutoMovieEngineMotionChain.wave> {
    return wormUndulationImplementation(props);
  }
}
