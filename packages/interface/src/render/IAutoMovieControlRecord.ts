import type { AutoMovieGuidePass } from "../cinematics/AutoMovieGuidePass";
import type { IAutoMovieControlRecordAlbedoBaseColour } from "./IAutoMovieControlRecordAlbedoBaseColour";
import type { IAutoMovieControlRecordDepthLinear } from "./IAutoMovieControlRecordDepthLinear";
import type { IAutoMovieControlRecordDepthRelativeInverse } from "./IAutoMovieControlRecordDepthRelativeInverse";
import type { IAutoMovieControlRecordGraphicsPlate } from "./IAutoMovieControlRecordGraphicsPlate";
import type { IAutoMovieControlRecordMaskPositional } from "./IAutoMovieControlRecordMaskPositional";
import type { IAutoMovieControlRecordMaskSemantic } from "./IAutoMovieControlRecordMaskSemantic";
import type { IAutoMovieControlRecordNormalCamera } from "./IAutoMovieControlRecordNormalCamera";
import type { IAutoMovieControlRecordOutlineHull } from "./IAutoMovieControlRecordOutlineHull";
import type { IAutoMovieControlRecordPoseCoco18 } from "./IAutoMovieControlRecordPoseCoco18";
import type { IAutoMovieControlRecordPoseSegments } from "./IAutoMovieControlRecordPoseSegments";
import type { IAutoMovieDeliveryContentAudit } from "./IAutoMovieDeliveryContentAudit";

/**
 * The record `automovie render --passes` writes as `controls/record.json`
 * beside a film's control frames: which film and attempt drew them, each
 * channel's convention, and the SHA-256 of every frame file.
 *
 * A generation request names this one file as its conditioning input, and the
 * media manifest records its SHA-256; that digest seals every frame digest
 * listed here, so a request conditioned on hundreds of frames lists one file.
 * The record describes the frames beside it only when the render report beside
 * the film has `status` `published` and its `source.sha256` equals both the
 * film's SHA-256 and this record's `film.sha256`: a blocked or failed attempt
 * installs its own report but keeps the previous film and `controls/`.
 *
 * Every digest is 64 lowercase hexadecimal characters with no prefix, the form
 * the report's `source.sha256` takes. The pair (`pass`, `index`) is unique
 * within one record.
 */
export interface IAutoMovieControlRecord {
  /** The film the channels were drawn from, the render's subject name. */
  film: string;

  /**
   * The source revision of the render attempt, as its report records it: a
   * commit, the commit with `+changes`, or `unrecorded`.
   */
  revision: string;

  /** The drawing backend of the attempt, as its report records it. */
  backend: string;

  /** The frame clock and raster every channel shares with the film. */
  clock: IAutoMovieControlRecord.IClock;

  /**
   * SHA-256 of the `film.mp4` drawn in the same attempt, equal to the report's
   * `source.sha256`.
   */
  filmSha256: string;

  /** One entry per requested pass, in request order. */
  channels: IAutoMovieControlRecord.IChannel[];
}

/** Companion types of the control record. */
export namespace IAutoMovieControlRecord {
  /** The output frame grid of the film and its channels. */
  export interface IClock {
    /** Exact frames per second as a ratio, the rate the film was encoded at. */
    frameRate: IAutoMovieDeliveryContentAudit.Ratio;

    /** Frames of each channel, the film's frame count. */
    frameCount: number;

    /** Raster width in pixels. */
    width: number;

    /** Raster height in pixels. */
    height: number;
  }

  /** One pass's frames, as written under `controls/`. */
  export interface IChannel {
    /** The guide pass drawn; never `beauty`, which is the film itself. */
    pass: Exclude<AutoMovieGuidePass, "beauty">;

    /** What the pass's pixel values mean, as the pass drew them. */
    convention: IConvention;

    /**
     * FFmpeg-style input pattern of the frame files, relative to the record's
     * folder, such as `frame_%05d.depth.png`.
     */
    inputPattern: string;

    /** Frames written, equal to the clock's frame count. */
    frameCount: number;

    /**
     * SHA-256 of the frame digests in index order, each written as its 64
     * hexadecimal characters followed by a line feed; one value that changes
     * when any frame does.
     */
    sequenceSha256: string;

    /** Every frame, in index order. */
    frames: IFrame[];
  }

  /** One frame file of a channel. */
  export interface IFrame {
    /**
     * Output frame index from 0, shared with the film's frame at the same
     * index.
     *
     * @minimum 0
     * @multipleOf 1
     */
    index: number;

    /** Output second the frame was drawn at, `index / fps`. */
    seconds: number;

    /** SHA-256 of the PNG file's bytes. */
    sha256: string;
  }

  /**
   * The pixel convention of one channel, tagged by `pass` and `kind`, so a
   * later convention is a new variant beside the one that ships.
   */
  export type IConvention =
    | IAutoMovieControlRecordDepthLinear
    | IAutoMovieControlRecordDepthRelativeInverse
    | IAutoMovieControlRecordMaskSemantic
    | IAutoMovieControlRecordMaskPositional
    | IAutoMovieControlRecordNormalCamera
    | IAutoMovieControlRecordOutlineHull
    | IAutoMovieControlRecordPoseCoco18
    | IAutoMovieControlRecordPoseSegments
    | IAutoMovieControlRecordAlbedoBaseColour
    | IAutoMovieControlRecordGraphicsPlate;
}
