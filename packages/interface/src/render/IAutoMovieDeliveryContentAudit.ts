import type { IAutoMovieLoudnessIntent } from "../production/IAutoMovieLoudnessIntent";
import type { IAutoMovieDeliveryContentAuditContentFinding } from "./IAutoMovieDeliveryContentAuditContentFinding";
import type { IAutoMovieDeliveryContentAuditLoudnessFinding } from "./IAutoMovieDeliveryContentAuditLoudnessFinding";
import type { IAutoMovieDeliveryContentAuditStreamFinding } from "./IAutoMovieDeliveryContentAuditStreamFinding";
import type { IAutoMovieDeliveryContentAuditTruePeakFinding } from "./IAutoMovieDeliveryContentAuditTruePeakFinding";

/** Timing and content evidence from decoding one hashed delivery artifact. */
export namespace IAutoMovieDeliveryContentAudit {
  /**
   * Seconds per tick for timestamps, or frames per second for a frame rate.
   * Both terms are positive safe integers.
   */
  export type Ratio = readonly [numerator: number, denominator: number];

  /** A signed, safe integer tick count in the source clock. */
  export interface ITimestamp {
    /** Whole ticks since the stream's zero, as the decoder reports them. */
    ticks: number;
    /** Seconds per tick of the stream's own clock. */
    timeBase: Ratio;
  }

  /** The selected primary stream under inspection. */
  export type Media = "video" | "audio";

  /** Video luminance, repeated image content, or quiet decoded audio. */
  export type Detector = "black" | "frozen" | "silence";

  /**
   * A measured detector interval. A null end extends to the verified decoded
   * stream end.
   */
  export interface IObservation {
    /** The detector that reported the interval. */
    detector: Detector;
    /** The first decoded frame or sample inside the interval. */
    start: ITimestamp;
    /**
     * The first frame or sample after it, or null when it runs to the stream
     * end.
     */
    end: ITimestamp | null;
  }

  /**
   * An explicitly authored half-open film interval that allows a detector
   * condition.
   */
  export interface IAllowance {
    /** The condition the author allows. */
    detector: Detector;
    /** Inclusive film time where the allowance begins. */
    start: ITimestamp;
    /** Exclusive film time where it ends, no later than the film's end. */
    end: ITimestamp;
  }

  /**
   * Effective settings used to measure content. Pixel values, mean differences
   * and amplitude are ratios in [0, 1].
   */
  export interface IThresholds {
    /**
     * Shortest reported black interval, the share of the picture that must be
     * dark and the darkness level.
     */
    black: IThresholdsBlack;
    /**
     * Shortest reported freeze and the largest mean picture change still
     * counted as unchanged.
     */
    frozen: IThresholdsFrozen;
    /**
     * Shortest reported silence and the loudest amplitude still counted as
     * quiet on every channel.
     */
    silence: IThresholdsSilence;
  }

  /** The silence object of {@link IThresholds}. */
  export interface IThresholdsSilence {
    /** The shortest silence reported. */
    minimumDuration: ITimestamp;

    /**
     * The loudest amplitude, in [0, 1], still counted as quiet on every
     * channel.
     *
     * @minimum 0
     * @maximum 1
     */
    maximumAmplitude: number;
  }

  /** The frozen object of {@link IThresholds}. */
  export interface IThresholdsFrozen {
    /** The shortest freeze reported. */
    minimumDuration: ITimestamp;

    /**
     * The largest mean picture change, in [0, 1], still counted as unchanged.
     *
     * @minimum 0
     * @maximum 1
     */
    maximumMeanDifference: number;
  }

  /** The black object of {@link IThresholds}. */
  export interface IThresholdsBlack {
    /** The shortest black interval reported. */
    minimumDuration: ITimestamp;

    /**
     * The share of the picture, in [0, 1], that must be dark.
     *
     * @minimum 0
     * @maximum 1
     */
    minimumPictureRatio: number;

    /**
     * The darkness level, in [0, 1]: a pixel at or below it counts as dark.
     *
     * @minimum 0
     * @maximum 1
     */
    maximumPixelThreshold: number;
  }

  /**
   * Evidence from the host for the chosen stream. Continuity must be
   * established from the full decoded presentation grid or sample coverage. A
   * stream with incomplete evidence records the reason instead of supplying
   * inferred ends.
   */
  export type IStream = IMissingStream | IUncoveredStream | IDecodedStream;

  /** The file has no stream of the chosen medium. */
  export interface IMissingStream {
    /** The stream gave no evidence. */
    success: false;

    /** There is no such stream. */
    type: "missing";
  }

  /** The stream exists, but its coverage could not be established. */
  export interface IUncoveredStream {
    /** The stream gave no complete evidence. */
    success: false;

    /** The decoder could not establish coverage. */
    type: "uncovered";

    /** Why coverage could not be established. */
    reason: string;
  }

  /** The stream decoded in full, with its detectors' observations. */
  export interface IDecodedStream {
    /** The stream's coverage was established. */
    success: true;

    /** The stream's index in the file. */
    index: number;

    /** The first decoded frame or sample. */
    start: ITimestamp;

    /** The end of the last decoded frame or sample. */
    end: ITimestamp;

    /** Whether the decoded presentation grid or sample coverage has no gap from start to end. */
    continuous: boolean;

    /** Decoded audio sample rate in Hz. Required for audio. */
    sampleRate?: number;

    /**
     * Audio samples after the container's presentation, within its final
     * codec frame. They are excluded from the end and the observations.
     */
    trailingPadding?: number;

    /**
     * For audio, BS.1770-5 integrated loudness in LUFS and true peak in dBTP
     * from the presented samples, measured by the engine's `createLoudnessMeter`.
     * Either value is null when the samples have none. Absent when unmeasured.
     */
    loudness?: IDecodedLoudness;

    /** Every interval the detectors reported, in time order. */
    observations: readonly IObservation[];
  }

  /**
   * SHA-256 of the exact encoded file handed to the decoder and its identifying
   * filename.
   */
  export interface ISource {
    /** The decoded file's name, relative to the delivery folder. */
    file: string;
    /**
     * Lowercase hexadecimal SHA-256 of the file's bytes.
     *
     * @pattern ^[0-9a-f]{64}$
     */
    sha256: string;
  }

  /**
   * Authored delivery obligations carried with the subject to the production
   * host.
   */
  export interface IIntent {
    /**
     * The selected production-root-relative soundtrack and its coverage
     * obligation.
     */
    audio?: IIntentAudio;
    /** Explicitly approved black, frozen and silent ranges. */
    allowances?: readonly IAllowance[];
    /** Detector settings, when the production supplies its own policy. */
    thresholds?: IThresholds;
    /**
     * Loudness targets of the soundtrack. The render mixes a sound list to
     * them, or to EBU R 128 without them, and the delivery audit checks the
     * decoded delivered audio against the targets the mix applied, or against
     * these when the production supplies its own soundtrack.
     */
    loudness?: IAutoMovieLoudnessIntent;
  }

  /** The audio object of {@link IIntent}. */
  export interface IIntentAudio {
    /**
     * The soundtrack's path relative to the production root, or null when none
     * is selected.
     */
    path: string | null;

    /** Whether the delivery must carry sound. */
    required: boolean;
  }

  /** The complete evidence and commissioned presentation for a single audit. */
  export interface IProps {
    /** The exact file the streams were decoded from. */
    source: ISource;
    /**
     * The commissioned clock and approval policy: frame count and rate, whether
     * sound is required, whether drawn intervals need an allowance, and the
     * authored allowances.
     */
    expected: IPropsExpected;
    /**
     * The detector settings both the delivery and the reference were measured
     * with.
     */
    thresholds: IThresholds;
    /** Decoded evidence of the delivered file's primary video and audio streams. */
    streams: Readonly<Record<Media, IStream>>;
    /**
     * The encoder's own inputs measured by the same detectors and thresholds:
     * the drawn frame sequence and the padded soundtrack. An interval they also
     * show was drawn rather than introduced by encoding. A medium without
     * complete reference evidence leaves its unallowed intervals unclassified.
     */
    reference?: Readonly<Partial<Record<Media, IStream>>>;
  }

  /** The expected object of {@link IProps}. */
  export interface IPropsExpected {
    /** The commissioned number of frames. */
    frameCount: number;

    /** The commissioned frame rate, frames per second. */
    frameRate: Ratio;

    /** Whether the delivery must carry sound. */
    audioRequired: boolean;

    /**
     * Whether an interval the drawn source also shows still needs an authored
     * allowance before delivery. Defaults to true; a production without
     * declared delivery intent passes false.
     */
    contentRequired?: boolean;

    /** The authored allowances for black, frozen and silent intervals. */
    allowances?: readonly IAllowance[];

    /**
     * Loudness targets the decoded audio must meet; absent, loudness and true
     * peak are reported with the stream but not checked. A decoded audio stream
     * without a `loudness` measurement then blocks.
     */
    loudness?: Pick<
      IAutoMovieLoudnessIntent,
      "integratedLufs" | "toleranceLu" | "maximumTruePeakDbtp"
    >;
  }

  /**
   * How a measured interval relates to authorship: inside an authored
   * allowance, also present in the drawn source, introduced by encoding, or
   * without reference evidence to tell.
   */
  export type Outcome = "intentional" | "drawn" | "unexpected" | "unclassified";

  /**
   * A measured interval reconciled with authorship, or a failure to establish
   * stream coverage.
   */
  export type IFinding =
    | IAutoMovieDeliveryContentAuditContentFinding
    | IAutoMovieDeliveryContentAuditStreamFinding
    | IAutoMovieDeliveryContentAuditLoudnessFinding
    | IAutoMovieDeliveryContentAuditTruePeakFinding;

  /**
   * Audit decision with the original evidence, effective thresholds and all
   * findings retained.
   */
  export interface IResult {
    /** The audited file, as supplied. */
    source: ISource;
    /** The commissioned clock and approval policy, as supplied. */
    expected: IProps["expected"];
    /** The detector settings the evidence was measured with. */
    thresholds: IThresholds;
    /** The delivered file's decoded evidence, as supplied. */
    streams: IProps["streams"];
    /** The reference measurement of the encoder's input, when supplied. */
    reference?: IProps["reference"];
    /** Every coverage and content finding, in stream and time order. */
    findings: IFinding[];
    /** Whether no finding blocks delivery. */
    passed: boolean;
  }

  /** The loudness measurement of a decoded audio stream. */
  export interface IDecodedLoudness {
    /**
     * BS.1770-5 integrated loudness, LUFS, or null when no block passed the
     * absolute gate.
     */
    integratedLufs: number | null;

    /** True peak, dBTP, or null when the stream has no samples. */
    truePeakDbtp: number | null;
  }
}
