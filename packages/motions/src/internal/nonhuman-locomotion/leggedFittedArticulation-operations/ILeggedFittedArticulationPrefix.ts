import type { LeggedArticulationGuide } from "../leggedArticulation-operations/LeggedArticulationGuide";

/** The admitted span of an incomplete sole articulation. */
export interface ILeggedFittedArticulationPrefix {
  end: number;
  read: LeggedArticulationGuide;
}
