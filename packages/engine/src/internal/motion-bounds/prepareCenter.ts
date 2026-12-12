import type {
  IAutoMovieMotionInterval,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import {
  subtractMotionKeyFractions,
  toMotionKeyFraction,
} from "../exact-polynomials/motionKeyFraction";
import { vectorOverflows } from "../motion-validation/vectorOverflows";
import type { AnalyticCenterPath } from "./AnalyticCenterPath";
import type { AxisReader } from "./AxisReader";
import type { FractionVector } from "./FractionVector";
import type { IAxis } from "./IAxis";
import type { IRigidCenterPath } from "./IRigidCenterPath";
import type { IRoundShape } from "./IRoundShape";
import type { Path } from "./Path";
import type { RefusedPath } from "./RefusedPath";
import type { Scalar } from "./Scalar";
import { addScaled } from "./addScaled";
import { admitMotionSpeedSpans } from "./admitMotionSpeedSpans";
import { center } from "./center";
import { pathRefusal } from "./pathRefusal";
import { prepareHermiteCenter } from "./prepareHermiteCenter";
import { prepareTranslatedAxis } from "./prepareTranslatedAxis";
import { vector } from "./vector";

export function prepareCenter(
  path: Path,
  shape: IRoundShape,
  axis: string,
):
  | IAutoMovieResult.ISuccess<AnalyticCenterPath | IRigidCenterPath, never>
  | RefusedPath {
  const { offset, tip }: IRoundShape = shape;
  if (path.type === "polynomial-translation")
    return prepareHermiteCenter(path, shape, axis);
  if (path.type === "rigid") {
    const coverage = admitMotionSpeedSpans(path.speed);
    if (!coverage.success)
      return { ...coverage, axis: `${axis}.${coverage.axis}` };
    const at: (t: number) => IAutoMovieRigidTransform = path.at;
    const readAxis: AxisReader | undefined =
      tip === undefined
        ? undefined
        : (t: number): IAxis | undefined => {
            const pose: IAutoMovieRigidTransform = at(t);
            const start: FractionVector | undefined = center(pose, offset);
            return start === undefined
              ? undefined
              : { start, end: center(pose, tip)! };
          };
    return {
      success: true,
      value: {
        type: "rigid",
        interval: coverage.value,
        bounds: path.speed,
        at(t: number): FractionVector | undefined {
          return center(at(t), offset);
        },
        ...(readAxis === undefined ? {} : { axis: readAxis }),
      },
    };
  }
  const { start, end }: IAutoMovieMotionInterval = path.interval;
  // Exact rational arithmetic reads only finite seconds.
  if (Math.abs(start) === Infinity || Math.abs(end) === Infinity || end < start)
    return pathRefusal(
      `${axis}.interval`,
      end,
      "Supply an ordered finite covered span.",
    );
  if (vectorOverflows(path.velocity))
    return pathRefusal(
      `${axis}.velocity`,
      Infinity,
      "Supply finite world velocities.",
    );
  const origin: FractionVector | undefined = center(path.origin, offset);
  if (origin === undefined)
    return pathRefusal(
      `${axis}.origin`,
      0,
      "Supply a finite rigid pose with a nonzero rotation.",
    );
  const velocity: FractionVector = vector(path.velocity);
  const moving: boolean = velocity.some(
    (v: Scalar): boolean => v.numerator !== 0n,
  );
  const epoch: Scalar = toMotionKeyFraction(start);
  const initial: FractionVector = origin;
  function at(t: number): FractionVector {
    if (!moving || t === start) return initial;
    return addScaled(
      initial,
      velocity,
      subtractMotionKeyFractions(toMotionKeyFraction(t), epoch),
    );
  }
  const readAxis: AxisReader | undefined = prepareTranslatedAxis(
    shape,
    path.origin.rotation,
    at,
  );
  return {
    success: true,
    value: {
      type: "affine",
      interval: { start, end },
      velocity,
      at,
      ...(readAxis === undefined ? {} : { axis: readAxis }),
    },
  };
}
