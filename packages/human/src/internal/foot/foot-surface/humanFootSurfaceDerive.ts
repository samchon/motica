import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanBodyCalibration,
  IAutoMovieHumanFootSurface,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanResultFailure } from "../../result/humanResultFailure";
import { humanFootSurfaceSide } from "./humanFootSurfaceSide";

/**
 * Sample final calibrated curves once without retaining body/input state.
 * Every principal foot station survives, with a shared source path at
 * Midfoot and eight uniform phases plus named and footprint-extremum phases.
 * Source extrema use 64 phase brackets and 40 bounded golden-section steps;
 * the landmark definition is limited to these retained source paths. No
 * point is lowered to a floor, fitted to a target or inferred from girth.
 *
 * @evidence contracts/common.md#principled-implementation Reads the published heel-to-toe foot curve and skeleton; source stations and phases survive the one physical-unit conversion.
 * @evidence contracts/common.md#clear-and-simple-design Partitions one source chain at the existing Midfoot joint; bounded sampling belongs to FootPath.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts No old forefoot assembly, projected point, synthetic floor contact or skin readback defines construction.
 * @evidence contracts/common.md#meaningful-documentation Distinguishes sampled support from a whole-foot clearance claim and states retained source identity.
 * @evidence contracts/performance.md#efficient-algorithms Uses bounded phase queries over source paths and emits small rings rather than a dense skin.
 * @evidence contracts/performance.md#reuse-equivalent-work One frozen bilateral descriptor is shared by the prepared skeleton's evaluations.
 * @evidence contracts/performance.md#bound-retention-and-release-resources Owns only frozen samples and addresses, without retaining the calibration or query closures.
 */
export function humanFootSurfaceDerive(
  body: IAutoMovieHumanBodyCalibration,
  scale: number,
): IAutoMovieResult<IAutoMovieHumanFootSurface.IOutput, IAutoMovieGeometryError, null> {
  if (scale <= 0)
    return humanResultFailure("Foot exterior requires a positive metre scale", "scale", scale, "a positive metre scale");
  if (body.skeleton === undefined)
    throw new Error("Foot exterior requires a calibrated skeleton");
  const left: ReturnType<typeof humanFootSurfaceSide> = humanFootSurfaceSide(body, scale, "left");
  if (!left.success) return left;
  const right: ReturnType<typeof humanFootSurfaceSide> = humanFootSurfaceSide(body, scale, "right");
  const warnings: IAutoMovieGeometryError[] = [...(left.warnings ?? []), ...(right.warnings ?? [])];
  if (!right.success) return { ...right, warnings };
  const output: IAutoMovieHumanFootSurface.IOutput = {
    units: "metres",
    left: left.value,
    right: right.value,
  };
  // Every evaluation may borrow the same immutable source descriptor.
  function freeze<T extends object>(value: T): T {
    const children: unknown[] = Object.values(value);
    for (const child of children)
      if (child !== null && typeof child === "object") freeze(child);
    Object.freeze(value);
    return value;
  }
  return { success: true, value: freeze(output), warnings };
}
