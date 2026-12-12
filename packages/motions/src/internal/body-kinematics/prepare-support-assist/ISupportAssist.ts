import type { OptionalGripReader } from "./OptionalGripReader";

/** Paired grip and the number of support keys reached by the meeting. */
export interface ISupportAssist {
  read: OptionalGripReader;
  phases: number;
}
