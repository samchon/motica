import type { ITraceMiss } from "./ITraceMiss";

/** A missed probe and the course key before which to fit it. */
export interface ITraceInsert extends ITraceMiss {
  index: number;
}
