import type { IAutoMovieCaptureDrawing } from "@automovie/interface";

/** A draw asked of the host; its refusal is the cell's failure. */
export interface IDrawnCaptureCellRequest {
  /** Discriminator of a drawn cell. */
  type: "drawn";

  /** The host's draw, already asked for. */
  drawing: Promise<IAutoMovieCaptureDrawing>;
}
