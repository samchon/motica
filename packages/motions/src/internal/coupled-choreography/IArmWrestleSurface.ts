import type { IHumanMaterialContactFace } from "../material-contact/geometry/IHumanMaterialContactFace";
import type { IHumanPreparedMaterialContactSite } from "../material-contact/site/IHumanPreparedMaterialContactSite";

/** A stationary contest surface with its admitted opening face. */
export interface IArmWrestleSurface {
  site: IHumanPreparedMaterialContactSite;
  face: IHumanMaterialContactFace;
}
