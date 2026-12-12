import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEnginePhysics,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieAffordance,
  IAutoMovieMotionHumanPropReader,
  IAutoMoviePhysicalShapeBounds,
  IAutoMoviePhysicalShapeBox,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { fastenAffordance } from "./fastenAffordance";

/** Bound the entire translated box in the rectangular aperture's frame. */
export function flatButtonOpening(
  reader: IAutoMovieMotionHumanPropReader,
  opening: IAutoMovieAffordance,
  box: IAutoMoviePhysicalShapeBox,
  initial: IAutoMovieVector3,
  delta: IAutoMovieVector3,
  direction: "close" | "open",
  filmTime?: number,
): IAutoMovieResult<null, IAutoMovieMotionError, null> {
  const axis: string = "fastener.opening";
  const { width, height, materialPart }: IAutoMovieAffordance = opening;
  if (opening.kind !== "aperture" || width === undefined || width <= 0 ||
      height === undefined || height <= 0 || materialPart === undefined ||
      opening.rides !== undefined || opening.follows !== undefined ||
      reader.prop.affordances?.some((site: IAutoMovieAffordance): boolean => site.parts?.includes(materialPart) === true))
    return fastenAffordance(axis, opening.id, "the flat button needs a stationary rectangular aperture on the placket material", "name the placket part and set the aperture's clear width and height", filmTime);
  const inOpening: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.inverse(
    {
      position: opening.frame.translation,
      rotation: opening.frame.rotation,
    },
  );
  const turn = AutoMovieEngineRigidTransform.prepareDirection(inOpening);
  const start: IAutoMovieVector3 = turn(initial);
  const end: IAutoMovieVector3 = AutoMovieEngineVector3.add(start, turn(delta));
  const { min, max }: IAutoMoviePhysicalShapeBounds.IResult =
    AutoMovieEnginePhysics.preparePhysicalShapeBounds(box)(inOpening);
  // The existing shape bounds give the extrema of the oriented box in slot
  // coordinates (cf. three.js 55ac1a2b, src/math/Box3.js, applyMatrix4).
  // Translation preserves the extrema, so each side's largest intrusion is
  // at an endpoint of the monotone slider stroke.
  const intrusion: number = Math.max(
    -width / 2 - min.x - Math.min(start.x, end.x),
    max.x + Math.max(start.x, end.x) - width / 2,
    -min.y - Math.min(start.y, end.y),
    max.y + Math.max(start.y, end.y) - height,
  );
  const front: number = direction === "close" ? end.z : start.z;
  const back: number = direction === "close" ? start.z : end.z;
  if (min.z + front < 0 || max.z + back > 0 || intrusion > AutoMovieEngineFilmTolerance.RIGID)
    return fastenAffordance(axis, opening.id, "the translated box must clear the aperture and finish wholly on the other side", "align the button edgewise, widen the slot or extend the slider stroke", filmTime);
  return { success: true, value: null };
}
