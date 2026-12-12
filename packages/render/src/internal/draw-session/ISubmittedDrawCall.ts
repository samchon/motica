import type { IReadDrawResultParts } from "./IReadDrawResultParts";

/** A draw call placed and drawn on the page, its readback queued. */
export interface ISubmittedDrawCall {
  /** The call's bytes and metadata, once the queued readback completes. */
  readonly parts: Promise<IReadDrawResultParts>;
}
