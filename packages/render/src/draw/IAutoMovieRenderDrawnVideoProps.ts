import type {
  AutoMovieInspectionDepthPreset,
  AutoMovieInspectionPosePreset,
  IAutoMovieDrawnVideoResult,
  IAutoMovieInspectionDiagnostics,
  IAutoMovieProductionFrameRate,
  IAutoMovieRenderSpec,
} from "@automovie/interface";

import type { AutoMovieRenderDrawSession } from "./AutoMovieRenderDrawSession";
import type { IAutoMovieRenderDrawActivity } from "./IAutoMovieRenderDrawActivity";

/** Inputs for drawing and encoding one subject's video. */
export interface IAutoMovieRenderDrawnVideoProps {
  /** The opened draw session. */
  session: Pick<AutoMovieRenderDrawSession, "subject" | "frame" | "speak">;
  /** Encoding controls; the frame format comes from the subject. */
  spec: Omit<IAutoMovieRenderSpec, "frameFormat">;
  /** Folder for frame files. */
  frameDir: string;
  /** Encoded output path. */
  outputPath: string;
  /** Complete soundtrack, or null for none. */
  audio: string | null;
  /** Store one file whole. */
  write: (path: string, data: Uint8Array) => Promise<void>;
  /** Read one sound-list file whole. */
  read: (path: string) => Promise<Uint8Array>;
  /** Run FFmpeg with the arguments and completed draw record. */
  encode: (
    args: readonly string[],
    drawn: Pick<
      IAutoMovieDrawnVideoResult,
      "frames" | "diagnostics" | "sound" | "cut" | "controls"
    >,
  ) => Promise<void>;
  /** Guide passes to draw beside the film. */
  controls?: IAutoMovieRenderDrawnVideoProps.IControlOutput;
  /** Draw a transparent layer instead of the opaque film. */
  background?: "scene" | "transparent";
  /** Observe requests and completions at the native frame and file boundaries. */
  observe?: (activity: IAutoMovieRenderDrawActivity) => void;
  /**
   * Receive each frame receipt after its beauty and requested guide files have
   * been written.
   */
  frameWritten?: (frame: IAutoMovieDrawnVideoResult["frames"][number]) => void;
  /** Receive the available scene audit when drawing stops before encoding. */
  incompleteAudit?: (audit: IAutoMovieInspectionDiagnostics.IAudit) => void;
  /**
   * Optional streaming video encoder host (Godot MovieWriter / FFmpeg stdin
   * pipe lifecycle). When supplied, frames stream straight into the encoder
   * without writing scratch frame PNGs to disk.
   */
  streamEncode?: IAutoMovieRenderDrawnVideoProps.IStreamEncoder;
}

/** The guide-pass and streaming-encoder contracts of a drawn video. */
export namespace IAutoMovieRenderDrawnVideoProps {
  /** The guide passes drawn beside the film and where they are written. */
  export interface IControlOutput {
    /**
     * The control passes, admitted by `AutoMovieRenderDraw.admitControlPasses`
     * before any frame is drawn.
     */
    passes: readonly string[];
    /**
     * Folder for the unencoded control pictures, written as
     * `frame_<i>.<pass>.png`.
     */
    frameDir: string;
    /**
     * The depth pass's normalization; `linear` when absent. Written to the
     * channel's convention record.
     */
    depth?: AutoMovieInspectionDepthPreset;
    /**
     * What the pose pass draws; `coco18` when absent. Written to the
     * channel's convention record.
     */
    pose?: AutoMovieInspectionPosePreset;
  }

  /** Raster, clock and alpha metadata handed to a streaming encoder at start. */
  export interface IStreamFormat {
    /** Output frame width in pixels. */
    readonly width: number;
    /** Output frame height in pixels. */
    readonly height: number;
    /** Exact number of frames to be streamed. */
    readonly frameCount: number;
    /** Exact rational presentation rate. */
    readonly frameRate: IAutoMovieProductionFrameRate;
    /** True when wrapping straight-alpha PNGs into `.mov`; false for opaque raw RGBA. */
    readonly transparent: boolean;
  }

  /** One drawn frame handed to a streaming encoder session. */
  export interface IStreamFrame {
    /** Top-down output RGBA bytes (`width * height * 4`). */
    readonly rgba: Uint8Array;
    /** Straight-alpha PNG bytes, supplied only for transparent renders. */
    readonly png?: Uint8Array;
  }

  /** Active streaming encoder session spanning one film render. */
  export interface IStreamEncoderSession {
    /**
     * Write one frame in index order, resolving once the encoder pipe accepts
     * it under backpressure.
     */
    writeFrame(frame: IStreamFrame): Promise<void>;
    /**
     * Close the encoder's input stream, wait for final encoding to finish, and
     * receive the completed draw record.
     */
    end(
      drawn: Pick<
        IAutoMovieDrawnVideoResult,
        "frames" | "diagnostics" | "sound" | "cut" | "controls"
      >,
    ): Promise<void>;
    /** Abort and release the streaming encoder after a draw or write failure. */
    abort(): Promise<void>;
  }

  /** Host factory that opens a streaming FFmpeg encoder before frame zero. */
  export interface IStreamEncoder {
    /**
     * Start the encoder with the planned `pipe:0` argument vector and stream
     * format before any frame is drawn.
     */
    begin(
      args: readonly string[],
      format: IStreamFormat,
    ): Promise<IStreamEncoderSession>;
  }
}
