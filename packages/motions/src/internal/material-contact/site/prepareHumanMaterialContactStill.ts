import type { IAutoMovieMotionHumanPropReader } from "@automovie/interface";

import type { IHumanMaterialContactFace } from "../geometry/IHumanMaterialContactFace";
import type { IHumanMaterialContactSite } from "../geometry/IHumanMaterialContactSite";

/**
 * A prepared site read once while its prop is proven at rest
 * (`IAutoMovieMotionHumanPropReader.restsThrough`): every `t` up to the
 * proven one gives the face read at the prepared `t`, which a rest
 * certificate makes the same value; later `t` and a prop not proven at
 * rest read the site as before.
 * Parameter reader: The prop's reader the site was prepared from.
 * Parameter site: The prepared site.
 * Returns: The stage of the `start` the site was prepared at and the last `t`
 * a caller reads (`end`), giving the site to read.
 */
export function prepareHumanMaterialContactStill(
  reader: IAutoMovieMotionHumanPropReader,
  site: IHumanMaterialContactSite,
): (
  start: number,
  end: number,
  opening?: IHumanMaterialContactFace,
) => IHumanMaterialContactSite {
  return (start: number, end: number, opening?: IHumanMaterialContactFace): IHumanMaterialContactSite => {
    if (reader.restsThrough?.(end) !== true) return site;
    const face: ReturnType<typeof site.at> = opening === undefined
      ? site.at(start)
      : { success: true, value: opening };
    return {
      support: site.support,
      prepareContact: site.prepareContact,
      at: (t: number): ReturnType<typeof site.at> =>
        t <= end ? face : site.at(t),
    };
  };
}
