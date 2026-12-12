import type { IDrawnCaptureCellRequest } from "./IDrawnCaptureCellRequest";
import type { IReusedCaptureCellRequest } from "./IReusedCaptureCellRequest";

/**
 * A capture cell as the run asked for it.
 *
 * The journaled still a resumed run proved, or the draw it asked the host for.
 */
export type ICaptureCellRequest =
  | IReusedCaptureCellRequest
  | IDrawnCaptureCellRequest;
