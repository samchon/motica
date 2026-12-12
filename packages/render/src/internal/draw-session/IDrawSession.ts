import type { IAutoMovieCaptureSubject } from "@automovie/interface";

import type { IAutoMovieRenderDrawActivity } from "../../draw/IAutoMovieRenderDrawActivity";
import type { IAutoMovieRenderDrawFrameTransport } from "../../draw/IAutoMovieRenderDrawFrameTransport";
import type { IAutoMovieRenderDrawPage } from "../../draw/IAutoMovieRenderDrawPage";

/**
 * A host's hold on one draw page, as {@link openDrawSession} prepares it: the
 * page, its per-call budget, the subject it described and the backend every
 * drawn row records.
 */
export interface IDrawSession {
  /** The page, owned until {@link closeDrawSession}. */
  readonly page: IAutoMovieRenderDrawPage;

  /**
   * Milliseconds any one page call may take.
   *
   * A draw call's time counts from {@link answered}, not from its ask.
   */
  readonly timeout: number;

  /**
   * Settles once the latest draw call has answered or run out of time.
   *
   * It never rejects. The page takes draw calls in the order they are asked,
   * so the next one's timeout starts when this settles.
   */
  answered: Promise<void>;

  /** Receives requests and acknowledged completions during the session. */
  readonly observe:
    | ((activity: IAutoMovieRenderDrawActivity) => void)
    | undefined;

  /** The subject the page created, as a capture plans against it. */
  readonly subject: IAutoMovieCaptureSubject;

  /** The WebGL renderer string the page reported. */
  readonly renderer: string;

  /**
   * What every drawn row records as its backend: the host's launch description,
   * then the renderer string.
   */
  readonly backend: string;

  /**
   * Optional host binary frame transport so raw RGBA buffers bypass CDP JSON
   * serialization.
   */
  readonly frameTransport?: IAutoMovieRenderDrawFrameTransport;

  /** Monotonic identifier unique to this session for binary frame transfer keys. */
  readonly sessionId?: number;

  /** Next per-session transfer counter used with `frameTransport`. */
  transferSequence?: number;
}
