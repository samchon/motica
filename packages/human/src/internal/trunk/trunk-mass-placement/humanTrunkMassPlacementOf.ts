import {
  AutoMovieEngineLoftSectionNative,
  AutoMovieEngineLoftViewRead,
  AutoMovieEngineLoftViewSource,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieHumanTrunkMassPlacement,
  IAutoMovieGeometryError,
  IAutoMovieViewPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanTrunkSectionCrossing } from "./humanTrunkSectionCrossing";
import { humanResultFailure } from "../../result/humanResultFailure";
import { humanResultContext } from "../../result/humanResultContext";

/**
 * Place an AP extreme without moving its height or transverse coordinate. The
 * selected front/back branch follows the source owner's convex-section
 * contract. Its existing sampled fault check rejects detected defects but is
 * not a continuous convexity certificate. The Illinois result's residual is
 * checked after its iteration limit; unsupported premises remain failures.
 *
 * @evidence contracts/common.md#principled-implementation Uses the production source's four signed edges, original fullness and fixed world-X/Z frame, then the same native Cartesian point and bracketed root owner.
 * @evidence contracts/common.md#clear-and-simple-design Returns the exact wall/axis/amplitude record or a named premise failure.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts Does not force an out-of-box target, assume a sparse knot is a full surface, or reinterpret an oblique normal as an AP extreme.
 * @evidence contracts/common.md#meaningful-documentation Defines facing, target units, the source owner's convexity premise and sampled admission limit, and the 1e-9 mm scalar residual boundary.
 * @evidence contracts/performance.md#efficient-algorithms After original source preparation, Illinois reads two endpoints and at most one hundred iterative point residuals; successful return adds one residual check and one final point read, at most 104 point calls in total.
 * @evidence contracts/performance.md#reuse-equivalent-work Reuses the same native point closure throughout the root, residual check and final wall query; no full derivative capability is requested.
 * @evidence contracts/performance.md#bound-retention-and-release-resources All prepared sources and closures are call-local; only fixed-size placement data escapes.
 */
export function humanTrunkMassPlacementOf(
  part: IAutoMovieViewPart,
  target: AutoMovieVector3Tuple,
  facing: 1 | -1,
): IAutoMovieResult<IAutoMovieHumanTrunkMassPlacement.IPlacement, IAutoMovieGeometryError, null> {
  const y: number = target[1];
  const frame: ReturnType<IAutoMovieViewPart["axis"]["at"]> = part.axis.at(y);
  if (
    Math.abs(frame.origin[1] - y) > 1e-9 ||
    frame.origin[2] !== 0 ||
    frame.u.some(
      (value: number, axis: number): boolean => value !== [1, 0, 0][axis],
    ) ||
    frame.v.some(
      (value: number, axis: number): boolean => value !== [0, 0, 1][axis],
    )
  )
    return humanResultFailure(
      "mass placement needs the actual level world-X/Z trunk source",
      "$input.part.axis",
      frame,
      "a level trunk frame on the world X and Z axes",
      "construction",
    );
  const prepared: ReturnType<typeof AutoMovieEngineLoftViewSource.create> =
    AutoMovieEngineLoftViewSource.create(part);
  if (prepared === null)
    return humanResultFailure(
      'mass wall source failed: "girth source unavailable"',
      "$input.part",
      part.name,
      "an admitted original trunk source",
      "construction",
    );
  if (!prepared.success) return humanResultContext(prepared, "mass wall source failed");
  const warnings: IAutoMovieGeometryError[] = [...(prepared.warnings ?? [])];
  const valuesResult: ReturnType<typeof AutoMovieEngineLoftViewRead.values> =
    AutoMovieEngineLoftViewRead.values(prepared.value, y);
  if (valuesResult.warnings !== undefined) warnings.push(...valuesResult.warnings);
  if (!valuesResult.success) return { ...valuesResult, warnings };
  const values: typeof valuesResult.value = valuesResult.value;
  const across: number = target[2] - frame.origin[2];
  if (across < -values.extents[3]! || across > values.extents[1]!)
    return { ...humanResultFailure(
      `mass apex across ${across} mm is outside its actual source wall`,
      "$input.target",
      { across, target },
      "an apex within its actual source wall",
      "construction",
    ), warnings };
  const point: ReturnType<typeof AutoMovieEngineLoftSectionNative.point> =
    AutoMovieEngineLoftSectionNative.point(values);
  if (point.warnings !== undefined) warnings.push(...point.warnings);
  if (!point.success) return { ...point, warnings };
  const crossing: ReturnType<typeof humanTrunkSectionCrossing> = humanTrunkSectionCrossing(
    point.value,
    across,
    facing === 1 ? -Math.PI / 2 : Math.PI / 2,
    facing === 1 ? Math.PI / 2 : (3 * Math.PI) / 2,
    1e-9,
  );
  if (crossing.warnings !== undefined) warnings.push(...crossing.warnings);
  if (!crossing.success) return { ...crossing, warnings };
  if (crossing.value === null)
    return { ...humanResultFailure(
      "mass wall across query has no admitted source root",
      "$input.target",
      across,
      "an admitted source root at the target's across position",
      "construction",
    ), warnings };
  const { phase, point: local }: typeof crossing.value = crossing.value;
  const origin: AutoMovieVector3Tuple = [
    frame.origin[0] + local[0],
    y,
    target[2],
  ];
  const amplitude: number = facing * (target[0] - origin[0]);
  if (amplitude <= 0)
    return { ...humanResultFailure(
      `mass apex leaves no positive AP projection above its source wall: ${amplitude} mm`,
      "$input.target",
      { target, amplitude },
      "positive projection above the source wall",
      "construction",
    ), warnings };
  return {
    success: true,
    warnings,
    value: {
      centre: [y, phase < 0 ? phase + 2 * Math.PI : phase],
      origin,
      normal: [facing, 0, 0],
      amplitude,
    },
  };
}
