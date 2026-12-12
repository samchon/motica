import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
} from "@automovie/interface";

import { X } from "../prepare-human-fasten-geometry/X";
import { fastenAffordance } from "../prepare-human-fasten-geometry/fastenAffordance";
import { fastenSite } from "../prepare-human-fasten-geometry/fastenSite";
import type { IZipSlider } from "./IZipSlider";

/** Read a named part's independent rigid slider and its world travel axis. */
export function slider(reader: IAutoMovieMotionHumanPropReader, id: string, filmTime?: number): IAutoMovieResult<IZipSlider, IAutoMovieMotionError, null> {
  const found: ReturnType<typeof fastenSite> = fastenSite(
    reader,
    id,
    "fastener.articulation",
    filmTime,
  );
  if (!found.success) return found;
  const site: IAutoMovieAffordance = found.value;
  if (
    site.kind !== "slider" ||
    site.travel === undefined ||
    site.travel <= 0 ||
    (site.reverse ?? 0) !== 0 ||
    !site.parts?.length ||
    site.rides !== undefined ||
    site.follows !== undefined ||
    reader.prop.articulate === undefined
  )
    return fastenAffordance("fastener.articulation", id, "the part needs an independent rigid slider with positive travel from zero", "bind its geometry to an independent slider", filmTime);
  const value: IZipSlider = {
    site,
    travel: site.travel,
    axis: AutoMovieEngineQuaternion.rotateVector(site.frame.rotation, X),
  };
  return { ...found, value };
}
