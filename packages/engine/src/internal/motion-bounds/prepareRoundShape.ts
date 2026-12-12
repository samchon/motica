import type {
  IAutoMovieResult,
  IAutoMoviePhysicalShapeCapsule,
  IAutoMoviePhysicalShapeSphere,
} from "@automovie/interface";

import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import {
  MOTION_KEY_ZERO,
  makeMotionKeyFraction,
  toMotionKeyFraction,
} from "../exact-polynomials/motionKeyFraction";
import { vectorOverflows } from "../motion-validation/vectorOverflows";
import type { FractionVector } from "./FractionVector";
import type { IRoundShape } from "./IRoundShape";
import type { Scalar } from "./Scalar";
import { center } from "./center";
import { difference } from "./difference";
import { scaleVector } from "./scaleVector";
import { vector } from "./vector";

/** Place a capsule's axis in its parent before binding its path. */
export function prepareRoundShape(
  shape: IAutoMoviePhysicalShapeSphere | IAutoMoviePhysicalShapeCapsule,
  name: "a" | "b",
):
  | IAutoMovieResult.ISuccess<IRoundShape, never>
  | IKernelRefusal<"pair"> {
  function refuse(
    field: string,
    value: number,
    fix: string,
  ): IKernelRefusal<"pair"> {
    return {
      success: false,
      type: "pair",
      axis: `${name}.${field}`,
      value,
      feasible: null,
      fix,
    };
  }
  // Exact rational arithmetic reads only a finite radius.
  if (shape.radius <= 0 || shape.radius === Infinity)
    return refuse("radius", shape.radius, "Supply a finite positive radius.");
  // Exact rational arithmetic reads only finite coordinates.
  if (vectorOverflows(shape.transform.position))
    return refuse("transform.position", 0, "Supply a finite local centre.");
  const radius: Scalar = toMotionKeyFraction(shape.radius);
  if (shape.kind === "sphere" || shape.halfLength === 0)
    return {
      success: true,
      value: { offset: vector(shape.transform.position), radius },
    };
  if (shape.halfLength < 0 || shape.halfLength === Infinity)
    return refuse(
      "halfLength",
      shape.halfLength,
      "Supply a finite nonnegative half-length.",
    );

  const halfAxis: FractionVector = [
    MOTION_KEY_ZERO,
    toMotionKeyFraction(shape.halfLength),
    MOTION_KEY_ZERO,
  ];
  const tip: FractionVector | undefined = center(shape.transform, halfAxis);
  if (tip === undefined)
    return refuse(
      "transform.rotation",
      0,
      "Supply a finite nonzero capsule rotation.",
    );
  const offset: FractionVector = difference(
    scaleVector(vector(shape.transform.position), makeMotionKeyFraction(2n)),
    tip,
  );
  return { success: true, value: { offset, tip, radius } };
}
