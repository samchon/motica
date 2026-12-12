import type { IAutoMovieCaptureSubject, IAutoMovieDrawCall, IAutoMovieDrawnPicture, IAutoMovieInspectionRequest, IAutoMovieRenderSpec } from "@automovie/interface";

import type { IAutoMovieRenderDrawnVideoProps } from "./IAutoMovieRenderDrawnVideoProps";

/** Draw session, source clock, review picture and encoder for a preview. */
export interface IAutoMovieRenderPreviewProps {
  /** Open production draw session used for still captures. */
  session: IAutoMovieRenderPreviewProps.ISession;

  /** Encoding controls. The preview replaces the delivery frame format. */
  spec: Omit<IAutoMovieRenderSpec, "frameFormat">;

  /** First source second, inclusive. */
  from: number;

  /** Source out-point, exclusive. */
  to: number;

  /** Rate at which the preview samples the source interval. */
  fps: number;

  /** Even output width in pixels. */
  width: number;

  /** Even output height in pixels. */
  height: number;

  /**
   * Playback speed in (0, 1]. The source sample times stay fixed.
   *
   * @exclusiveMinimum 0
   * @maximum 1
   */
  slowMotion: number;

  /** One view in the still-capture grammar. */
  view: string;

  /** Parsed review request with the selected shade, marks and visibility. */
  request: IAutoMovieInspectionRequest;

  /** Include the placed-scene diagnostic witness cubes on the picture. */
  overlay: boolean;

  /** File the host reserves for this preview. */
  outputPath: string;

  /** Start and feed the host's raw-frame streaming encoder. */
  streamEncode: IAutoMovieRenderDrawnVideoProps.IStreamEncoder;
}

export namespace IAutoMovieRenderPreviewProps {
  /** Source duration and diagnostic frame draw port of the opened session. */
  export interface ISession {
    /** The clock bounds of the opened subject. */
    subject: Pick<IAutoMovieCaptureSubject, "durationSeconds">;

    /** Render one source sample over the review raster. */
    draw(call: IAutoMovieDrawCall, label: string): Promise<Pick<IAutoMovieDrawnPicture, "picture">>;
  }
}
