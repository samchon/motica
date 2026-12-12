import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPropReader,
  IAutoMoviePhysicalShapeBox,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { ORIGIN } from "../../reference-frames/ORIGIN";
import { UP } from "../../reference-frames/UP";
import { OPPOSITION as PREPARE_HUMAN_FASTEN_GEOMETRY_OPPOSITION } from "./OPPOSITION";
import { fastenAffordance } from "./fastenAffordance";
import { fastenSite as prepareHumanFastenGeometryFastenSite } from "./fastenSite";
import { outward as prepareHumanFastenGeometryOutward } from "./outward";

/** Bind the two named face centres to the same rigid slider-owned box. */
export function flatButtonIndex(
  reader: IAutoMovieMotionHumanPropReader,
  target: IAutoMovieMotionFrameTargetSite,
  slider: IAutoMovieAffordance,
  box: IAutoMoviePhysicalShapeBox,
  thumb: IAutoMovieAffordance,
  filmTime?: number,
): IAutoMovieResult<IAutoMovieAffordance, IAutoMovieMotionError, null> {
  const axis: string = "fastener.button";
  if (target.entity !== reader.prop.subject || target.site === thumb.id)
    return fastenAffordance(axis, target, "the flat button needs distinct faces on the same prop", "name its opposite index face", filmTime);
  const found: ReturnType<typeof prepareHumanFastenGeometryFastenSite> = prepareHumanFastenGeometryFastenSite(
    reader,
    target.site,
    axis,
    filmTime,
  );
  if (!found.success) return found;
  const index: IAutoMovieAffordance = found.value;
  if (thumb.kind !== "surface" || index.kind !== "surface" || index.follows !== undefined ||
      index.rides !== slider.id || thumb.materialPart !== box.id || index.materialPart !== box.id)
    return fastenAffordance(axis, target, "both faces must name the same box and ride its slider", "bind both surfaces to the slider's box part", filmTime);
  const normal: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    box.transform.rotation,
    UP,
  );
  const plus: boolean = AutoMovieEngineVector3.dot(prepareHumanFastenGeometryOutward(thumb), normal) >= 0;
  const anchor = AutoMovieEnginePhysics.preparePhysicalShapeSurfaceAnchor(box);
  for (const [face, sign] of [
    [thumb, plus ? 1 : -1],
    [index, plus ? -1 : 1],
  ] as const) {
    const out: IAutoMovieVector3 = AutoMovieEngineVector3.scale(normal, sign);
    if (AutoMovieEngineVector3.dot(prepareHumanFastenGeometryOutward(face), out) < PREPARE_HUMAN_FASTEN_GEOMETRY_OPPOSITION ||
        AutoMovieEngineVector3.distance(face.frame.translation, anchor(ORIGIN, out).point) >
          AutoMovieEngineFilmTolerance.REFINEMENT)
      return fastenAffordance(axis, face.id, "the sites must point out from the centres of the two broad faces", "place them on the box's opposite local Y faces", filmTime);
  }
  return found;
}
