import type { IHumanClearanceFramed } from "./IHumanClearanceFramed";

export type IFramedSubjects = readonly (
  | readonly IHumanClearanceFramed[]
  | null
  | undefined
)[];
