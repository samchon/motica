import type { ICaptureJournalReuse } from "../capture-evidence/ICaptureJournalReuse";

/** A proven still that stands in for its cell's draw. */
export interface IReusedCaptureCellRequest {
  /** Discriminator of a reused cell. */
  type: "reused";

  /** The journaled still, its row and its diagnostics. */
  reused: ICaptureJournalReuse;
}
