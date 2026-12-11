import type { IHumanMaterialContactSite } from "../geometry/IHumanMaterialContactSite";

export interface IHumanPreparedMaterialContactSite
  extends IHumanMaterialContactSite {
  /** The frame sampled together with the perimeter at its opening key. */
  opening(): ReturnType<IHumanMaterialContactSite["at"]>;
}
