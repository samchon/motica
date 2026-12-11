import type { IHumanPerformancePropSnapshot } from "../material-contact/site/IHumanPerformancePropSnapshot";
import type { prepareHumanPropSite } from "../object-articulation/prepareHumanPropSite";

export interface IHumanPerformancePropMaterial {
  fixed: boolean;
  snapshot: (t: number) => IHumanPerformancePropSnapshot;
  /** Reuse the articulation sampled for the opening perimeter. */
  prepareSite: (id: string) => ReturnType<typeof prepareHumanPropSite>;
}
