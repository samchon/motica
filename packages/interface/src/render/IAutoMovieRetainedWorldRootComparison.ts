import type { IAutoMovieInteractionEvent } from "../cinematics/IAutoMovieInteractionEvent";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieCaptureCellRecord } from "./IAutoMovieCaptureCellRecord";
import type { IAutoMovieCaptureTime } from "./IAutoMovieCaptureTime";
import type { IAutoMovieInspectionDiagnostics } from "./IAutoMovieInspectionDiagnostics";

/**
 * Contracts for comparing one source-authorized world root across two retained
 * captures.
 */
export namespace IAutoMovieRetainedWorldRootComparison {
  /** Two retained capture cells and the correspondence that pairs them. */
  export interface IProps {
    /** The earlier retained capture. */
    readonly earlier: IInput;

    /** The later retained capture. */
    readonly current: IInput;

    /** Whether the cells correspond by native time, played cue or phase. */
    readonly match: IMatch;
  }

  /** One retained capture side with its sealed manifest and file readers. */
  export interface IInput {
    /** Bytes of the capture record, or null when it is missing. */
    readonly record: Uint8Array | null;

    /** Bytes of the sealed source manifest, or null when it is missing. */
    readonly manifest: Uint8Array | null;

    /**
     * Expected SHA-256 of the manifest bytes, lowercase hexadecimal.
     *
     * @pattern ^[0-9a-f]{64}$
     */
    readonly manifestSha256: string;

    /** Index of the drawn cell whose trail sample is compared. */
    readonly cellIndex: number;

    /** Read a manifest input file by its relative name, or null when missing. */
    readonly readSource: (name: string) => Promise<Uint8Array | null>;

    /** Read a recorded still by its file name, or null when missing. */
    readonly readStill: (name: string) => Promise<Uint8Array | null>;
  }

  /** The correspondence used to pair the two cells. */
  export type IMatch = INativeTime | IPlayedCue | IPhase;

  /** Pair cells drawn at the same native output second. */
  export interface INativeTime {
    /** Selects equal presentation time. */
    readonly type: "native-time";
  }

  /** Pair cells drawn at a named played cue occurrence on each side. */
  export interface IPlayedCue {
    /** Selects matched played occurrences. */
    readonly type: "played-cue";

    /** The occurrence expected in the earlier capture. */
    readonly earlier: IOccurrence;

    /** The occurrence expected in the later capture. */
    readonly current: IOccurrence;
  }

  /**
   * Pair cells at the same fraction of two corresponding intervals. This
   * preserves their relationship when the takes play the action at different rates.
   */
  export interface IPhase {
    /** Selects matched phase. */
    readonly type: "phase";

    /** The earlier take's interval in output seconds, start before end. */
    readonly earlier: IPhaseInterval;

    /** The later take's corresponding interval in output seconds. */
    readonly current: IPhaseInterval;
  }

  /** An output interval that a phase runs from zero to one across. */
  export interface IPhaseInterval {
    /** Output second at phase zero. */
    readonly from: number;

    /** Output second at phase one, after `from`. */
    readonly to: number;
  }

  /** One play of a source event in a sequence. */
  export interface IOccurrence {
    /** Exact source event id. */
    readonly id: string;

    /** Id of the shot that owns the source event. */
    readonly shot: string;

    /** Zero-based playing entry in the sequence. */
    readonly entry: number;
  }

  /** The sealed description of the source a capture measured. */
  export interface IManifest {
    /** Manifest format version. */
    readonly version: 1;

    /**
     * SHA-256 of the capture record bytes, lowercase hexadecimal.
     *
     * @pattern ^[0-9a-f]{64}$
     */
    readonly recordSha256: string;

    /** The measured role, entity, root path and world frame. */
    readonly source: ISource;

    /** Source input files with their digests before and after the capture. */
    readonly inputs: readonly IInputFile[];
  }

  /** One source input file and its digests around the capture. */
  export interface IInputFile {
    /** Relative file name with forward slashes. */
    readonly file: string;

    /**
     * SHA-256 of the file before capture, lowercase hexadecimal.
     *
     * @pattern ^[0-9a-f]{64}$
     */
    readonly beforeSha256: string;

    /**
     * SHA-256 of the file after capture, lowercase hexadecimal.
     *
     * @pattern ^[0-9a-f]{64}$
     */
    readonly afterSha256: string;
  }

  /** The source-authorized world root a capture measured. */
  export interface ISource {
    /** Stable role compared across takes. */
    readonly role: string;

    /** Entity that plays the role in this take. */
    readonly entity: string;

    /** Inspection path of the sampled root node. */
    readonly rootPath: string;

    /** SHA-256 identifying the world frame the positions are expressed in. */
    readonly worldFrameSha256: string;

    /** SHA-256 of the ordered input file names and their digests. */
    readonly manifestSha256: string;
  }

  /** The capture record facts admitted for a world-root comparison. */
  export interface IAdmittedRecord {
    /** Recorded subject name. */
    readonly subject: string;

    /** Subject frame rate in frames per second. */
    readonly fps: number;

    /** Subject running time in seconds. */
    readonly durationSeconds: number;

    /** The measured world root, when the record names one. */
    readonly source?: ISource;

    /** The played cue the capture selected, when it selected one. */
    readonly cue?: ICue;

    /** Every recorded cell. */
    readonly rows: readonly IAutoMovieCaptureCellRecord[];

    /** Every file the record lists. */
    readonly files: readonly string[];
  }

  /** A played cue occurrence with its actor, kind and both clocks. */
  export interface ICue extends IOccurrence {
    /** The acting entity of the source event. */
    readonly actor: IAutoMovieInteractionEvent["actor"];

    /** The kind of interaction. */
    readonly kind: IAutoMovieInteractionEvent["kind"];

    /** The producer of the source event. */
    readonly source: IAutoMovieInteractionEvent["source"];

    /** Shot-local seconds of the source event. */
    readonly shotTime: number;

    /** Output seconds at which this play shows the event. */
    readonly globalTime: number;
  }

  /** The world-metre displacement between two admitted root samples. */
  export interface ICompared {
    /** The correspondence that paired the cells. */
    readonly match: IMatch["type"];

    /** Displacement is expressed in world metres. */
    readonly basis: "world-metres";

    /** Current root minus earlier root, world metres. */
    readonly displacement: IAutoMovieVector3;

    /** Length of the displacement, metres. */
    readonly distance: number;

    /**
     * Each cell's phase under phase matching. They differ by at most half a
     * native frame of the later interval.
     */
    readonly phase?: IComparedPhase;

    /** Whether both stills share one exact recorded projection. */
    readonly projection: "same" | "different" | "unavailable";

    /** The earlier admitted witness. */
    readonly earlier: IWitness;

    /** The later admitted witness. */
    readonly current: IWitness;
  }

  /** Specific reason the recorded witnesses could not be compared. */
  export type IRefusal = IMissing | IStale | IUnsupported | IIncomparable;

  /** A required input is absent. */
  export interface IMissing extends ISided {
    /** A required input could not be found. */
    readonly type: "missing";

    /** The missing input. */
    readonly reason: "record" | "manifest" | "source" | "still" | "cell" | "sample";
  }

  /** An input no longer matches its sealed digest. */
  export interface IStale extends ISided {
    /** A sealed input changed since capture. */
    readonly type: "stale";

    /** The changed input. */
    readonly reason: "record" | "manifest" | "source" | "still";
  }

  /** An input lacks a form the comparison can admit. */
  export interface IUnsupported extends ISided {
    /** An input uses an unsupported form. */
    readonly type: "unsupported";

    /** The unsupported input. */
    readonly reason: "record" | "manifest" | "source" | "cue";
  }

  /** The two sides cannot be compared on the requested basis. */
  export interface IIncomparable extends ISided {
    /** The sides disagree or are ambiguous. */
    readonly type: "incomparable";

    /** The disagreement or ambiguity. */
    readonly reason: "cell" | "sample" | "cue" | "clock" | "phase" | "role" | "world-frame";
  }

  /** The phases two matched cells occupy in their declared intervals. */
  export interface IComparedPhase {
    /**
     * Earlier cell's phase in [0, 1].
     *
     * @minimum 0
     * @maximum 1
     */
    readonly earlier: number;

    /**
     * Later cell's phase in [0, 1].
     *
     * @minimum 0
     * @maximum 1
     */
    readonly current: number;
  }

  /** One admitted root sample with the exact still and record it came from. */
  export interface IWitness {
    /** Recorded subject name. */
    readonly subject: string;

    /** Index of the compared cell. */
    readonly cellIndex: number;

    /** The measured world root. */
    readonly source: ISource;

    /** SHA-256 of the capture record bytes. */
    readonly recordSha256: string;

    /** File name of the cell's still. */
    readonly file: string;

    /** SHA-256 of the still's bytes. */
    readonly fileSha256: string;

    /** The cell's planned capture time. */
    readonly time: IAutoMovieCaptureTime;

    /** The sample's exact film, frame and shot clock. */
    readonly sampleTime: IAutoMovieInspectionDiagnostics.ITime;

    /** The played cue of the cell, when matched by cue. */
    readonly cue?: ICue;

    /** Sampled root position, world metres. */
    readonly root: IAutoMovieVector3;

    /** SHA-256 over the witness identity and sampled values. */
    readonly sampleSha256: string;
  }

  /** The side a refusal concerns, absent when it concerns both. */
  export interface ISided {
    /** The earlier or current side. */
    readonly side?: "earlier" | "current";
  }
}
