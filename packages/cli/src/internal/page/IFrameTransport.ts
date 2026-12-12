import type { IAutoMovieRenderDrawFrameTransport } from "@automovie/render";
import type { IncomingMessage, ServerResponse } from "node:http";

/**
 * Loopback binary HTTP frame transport owned by a served draw page: accepts
 * raw top-down RGBA `POST` bodies on `/__automovie/frame?id=<id>` and hands
 * each buffer directly to the waiting draw session without Base64 or CDP JSON.
 */
export interface IFrameTransport {
  /** Session-facing URL, take and discard callbacks. */
  readonly handle: IAutoMovieRenderDrawFrameTransport;

  /** Connect middleware the draw page's Vite server mounts at `/__automovie/frame`. */
  middleware(
    req: IncomingMessage,
    res: ServerResponse,
    next: () => void,
  ): void;

  /** Drop any buffered frames when the page's server closes. */
  clear(): void;
}
