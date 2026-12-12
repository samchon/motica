import type {
  IAutoMovieResult,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
  IAutoMovieWorldGroundSample,
} from "@automovie/interface";

import { AutoMovieEngineQuaternion } from "../../math/AutoMovieEngineQuaternion";
import { AutoMovieEngineVector3 } from "../../math/AutoMovieEngineVector3";
import type { AutoMovieEngineMotionFoothold } from "../../motion/AutoMovieEngineMotionFoothold";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import { FILM_RIGID } from "../film-tolerance/FILM_RIGID";
import { FILM_SITE } from "../film-tolerance/FILM_SITE";
import { prepareOnPlane as spatialFramePrepareOnPlane } from "../motion-frame/spatial-frame/prepareOnPlane";
import { refuseKernel } from "../motion-validation/refuseKernel";
import { RAD2DEG } from "../rotation/quaternion/RAD2DEG";
import type { FitAtPoint } from "./FitAtPoint";

/**
 * Prepare a fixed sole and heading for terrain admission.
 *
 * The returned fit reads terrain separately at each requested site.
 */
export function prepareFootholdAtPoint(
  props: Omit<AutoMovieEngineMotionFoothold.IProps, "near" | "radius">,
):
  | IAutoMovieResult.ISuccess<FitAtPoint, never>
  | IKernelRefusal<"sole"> {
  const { ground, sole, friction } = props;
  if (sole.length < 3)
    return refuseKernel(
      "sole",
      "sole",
      sole.length,
      "give at least three sole points",
      { minimum: 3, unit: "" },
    );
  const rotationOnPlane: (normal: IAutoMovieVector3) => IAutoMovieQuaternion =
    spatialFramePrepareOnPlane((props.heading / 180) * Math.PI);
  const steepest: number = props.slope ?? 45;
  const clearance: number = props.gap ?? FILM_SITE;
  const penetration: number = -FILM_RIGID;
  const taken: readonly IAutoMovieVector3[] = props.taken ?? [];
  let length: number = 0;
  if (taken.length > 0) {
    let toe: number = -Infinity;
    let heel: number = Infinity;
    for (const vertex of sole) {
      toe = Math.max(toe, vertex.z);
      heel = Math.min(heel, vertex.z);
    }
    length = toe - heel;
  }
  return { success: true, value: fit };

  function fit(x: number, z: number): ReturnType<FitAtPoint> {
    const support: IAutoMovieWorldGroundSample | undefined = ground.sample?.(
      x,
      z,
    );
    const direction: IAutoMovieVector3 | null | undefined =
      support === undefined ? ground.normal?.(x, z) : support.normal;
    if (
      direction === null ||
      direction === undefined ||
      direction.y <= 0
    )
      return refuseKernel(
        "normal",
        "near",
        direction?.y ?? 0,
        "give a terrain point with an upward support normal",
      );
    const normal: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      direction,
    );
    const demand: number = Math.hypot(normal.x, normal.z) / normal.y;
    const slope: number = Math.atan(demand) * RAD2DEG;
    if (slope > steepest)
      return refuseKernel("slope", "near", slope, "choose a shallower support", {
        maximum: steepest,
        unit: "deg",
      });
    const position: IAutoMovieVector3 = {
      x,
      y: support?.height ?? ground.height(x, z),
      z,
    };
    const rotation: IAutoMovieQuaternion = rotationOnPlane(normal);
    const gaps: number[] = [];
    for (const vertex of sole) {
      const point: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        position,
        AutoMovieEngineQuaternion.rotateVector(rotation, vertex),
      );
      const groundHeight: number =
        point.x === x && point.z === z
          ? position.y
          : ground.height(point.x, point.z);
      const gap: number = point.y - groundHeight;
      if (gap < penetration || gap > clearance)
        return refuseKernel(
          "gap",
          "near",
          gap,
          "choose a point with clearance under the whole sole",
          { minimum: penetration, maximum: clearance, unit: "m" },
        );
      gaps.push(gap);
    }
    for (const point of taken) {
      const separation: number = AutoMovieEngineVector3.horizontalDistance(
        position,
        point,
      );
      if (separation < length)
        return refuseKernel(
          "taken",
          "near",
          separation,
          "keep a sole length from occupied points",
          { minimum: length, unit: "m" },
        );
    }
    return {
      success: true,
      value: {
        position,
        rotation,
        normal,
        slope,
        gaps,
        moved: 0,
        demand,
        slips: demand > (friction ?? ground.friction?.(x, z) ?? Infinity),
      },
    };
  }
}
