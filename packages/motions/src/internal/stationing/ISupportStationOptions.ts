import type { ISupportContactPlaced } from "../support-contacts/ISupportContactPlaced";

/** The film clock and material contacts a stationary projection must preserve. */
export interface ISupportStationOptions {
  /** Film second at the start of the action. */
  offset: number;

  /** Whether this contact must stay on its fixed material point. */
  fixed(contact: ISupportContactPlaced): boolean;
}
