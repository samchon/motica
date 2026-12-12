import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieAffordance,
  IAutoMoviePhysicalShape,
  IAutoMoviePhysicalShapeSphere,
  IAutoMovieVector3,
} from "@automovie/interface";

import { fastenAffordance } from "./fastenAffordance";
import { outward as prepareHumanFastenGeometryOutward } from "./outward";

/**
 * Port Operate.button's swept sphere (0abc2f8ed^, handling/internal/button.ts)
 * to the circular aperture's +Y convention. The projection bounds the
 * entire segment, including parallel cloth faces between its endpoints.
 */
export function buttonOpposite(
  opening: IAutoMovieAffordance,
  shape: IAutoMoviePhysicalShape | undefined,
  thumb: IAutoMovieAffordance,
  initial: IAutoMovieVector3,
  delta: IAutoMovieVector3,
  direction: "close" | "open",
  filmTime?: number,
): IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
  const axis: string = "fastener.opening";
  if (opening.kind !== "circular-aperture" || opening.radius === undefined || opening.radius <= 0 || opening.rides !== undefined)
    return fastenAffordance(axis, opening.id, "the button needs a fixed circular aperture with a positive radius", "declare the aperture with +Y toward the hand", filmTime);
  const sphere: IAutoMoviePhysicalShapeSphere | undefined =
    shape?.kind === "sphere" ? shape : undefined;
  if (sphere === undefined || sphere.radius <= 0)
    return fastenAffordance("fastener.button", thumb.id, "the slider needs a spherical collider for the button", "bind one spherical button collider to the slider", filmTime);
  const centre: IAutoMovieVector3 = sphere.transform.position;
  const radial: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    thumb.frame.translation,
    centre,
  );
  const normal: IAutoMovieVector3 = prepareHumanFastenGeometryOutward(thumb);
  const film: number = AutoMovieEngineFilmTolerance.RIGID;
  if (AutoMovieEngineVector3.distance(radial, AutoMovieEngineVector3.scale(normal, sphere.radius)) > film)
    return fastenAffordance("fastener.button", thumb.id, "the working face must point outward from the button surface", "put the face at the sphere's radius along its +Y", filmTime);
  const local: (point: IAutoMovieVector3) => IAutoMovieVector3 = AutoMovieEngineRigidTransform.prepareLocalPoint(
    {
      position: opening.frame.translation,
      rotation: opening.frame.rotation,
    },
  );
  const start: IAutoMovieVector3 = local(
    AutoMovieEngineVector3.add(centre, initial),
  );
  const end: IAutoMovieVector3 = local(
    AutoMovieEngineVector3.add(
      AutoMovieEngineVector3.add(centre, initial),
      delta,
    ),
  );
  const front: IAutoMovieVector3 = direction === "close" ? end : start;
  const back: IAutoMovieVector3 = direction === "close" ? start : end;
  const needed: number = sphere.radius + Math.max(Math.hypot(start.x, start.z), Math.hypot(end.x, end.z));
  if (front.y < sphere.radius || back.y > -sphere.radius || needed > opening.radius + film)
    return fastenAffordance(axis, needed, "the button's swept sphere must clear the aperture and reach both sides of its plane", "widen the opening or align and extend the slider through it", filmTime);
  const value: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
    AutoMovieEngineVector3.add(centre, initial),
    normal,
    -sphere.radius,
  );
  return { success: true, value };
}
