import {
  AutoMovieEngineLoftSectionNative,
  AutoMovieEngineLoftViewRead,
} from "@automovie/engine";
import type {
  IAutoMovieHumanGlutealParent,
  IAutoMovieGeometryError,
  IAutoMovieViewPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanTrunkSectionCrossing } from "../trunk-mass-placement/humanTrunkSectionCrossing";
import { humanResultFailure } from "../../result/humanResultFailure";
import { HUMAN_GLUTEAL_PARENT_TOLERANCE } from "./HUMAN_GLUTEAL_PARENT_TOLERANCE";
import type { HumanGlutealParentField } from "./HumanGlutealParentField";
import { humanGlutealParentBoundary } from "./humanGlutealParentBoundary";

/**
 * Read the actual level trunk's value-only native point, retaining its local
 * values in an explicit rejection.
 */
export function humanGlutealParentTrunkChord(
  field: HumanGlutealParentField,
  y: number,
  z: number,
): IAutoMovieResult<IAutoMovieHumanGlutealParent.IChord[], IAutoMovieGeometryError, null> {
  const [first, last]: readonly [number, number] = field.source.domain;
  if (y < first || y > last) return { success: true, value: [] };
  const frame: ReturnType<IAutoMovieViewPart["axis"]["at"]> =
    field.part.axis.at(y);
  if (
    Math.abs(frame.origin[1] - y) > HUMAN_GLUTEAL_PARENT_TOLERANCE ||
    frame.u.some(
      (value: number, axis: number): boolean => value !== [1, 0, 0][axis],
    ) ||
    frame.v.some(
      (value: number, axis: number): boolean => value !== [0, 0, 1][axis],
    )
  )
    return humanResultFailure(
      `${field.part.name}: contact needs its actual level +X/+Z frame.`,
      "$input.field.part.axis",
      frame,
      "a level world +X/+Z source frame",
      "construction",
    );
  const valuesResult: ReturnType<typeof AutoMovieEngineLoftViewRead.values> =
    AutoMovieEngineLoftViewRead.values(field.source, y);
  if (!valuesResult.success) return valuesResult;
  const values: typeof valuesResult.value = valuesResult.value;
  const across: number = z - frame.origin[2];
  if (values.extents.every((value: number): boolean => value === 0))
    return {
      success: true,
      value:
        Math.abs(across) <= HUMAN_GLUTEAL_PARENT_TOLERANCE
          ? [
              {
                back: humanGlutealParentBoundary(field, frame.origin[0], y, 0),
                front: humanGlutealParentBoundary(field, frame.origin[0], y, 0),
              },
            ]
          : [],
    };
  if (across > values.extents[1]! || across < -values.extents[3]!)
    return { success: true, value: [] };
  try {
    const read: ReturnType<typeof AutoMovieEngineLoftSectionNative.point> =
      AutoMovieEngineLoftSectionNative.point(values);
    if (!read.success) return read;
    const point: typeof read.value = read.value;
    function at(
      a: number,
      b: number,
    ): IAutoMovieResult<IAutoMovieHumanGlutealParent.IBoundary, IAutoMovieGeometryError, null> {
      const crossing: ReturnType<typeof humanTrunkSectionCrossing> = humanTrunkSectionCrossing(
        point, across, a, b, HUMAN_GLUTEAL_PARENT_TOLERANCE,
      );
      if (!crossing.success) return crossing;
      if (crossing.value === null)
        return humanResultFailure(
          `${field.part.name}: no admitted local AP chord root.`,
          "$input.z",
          { y, z },
          "a local AP chord root at the requested coordinates",
          "construction",
        );
      return {
        success: true,
        value: humanGlutealParentBoundary(
          field,
          frame.origin[0] + crossing.value.point[0],
          y,
          crossing.value.phase,
        ),
      };
    }
    const back: IAutoMovieResult<IAutoMovieHumanGlutealParent.IBoundary, IAutoMovieGeometryError, null> = at(
      Math.PI / 2,
      (3 * Math.PI) / 2,
    );
    if (!back.success) return back;
    const front: IAutoMovieResult<IAutoMovieHumanGlutealParent.IBoundary, IAutoMovieGeometryError, null> = at(
      -Math.PI / 2,
      Math.PI / 2,
    );
    if (!front.success) return front;
    return { success: true, value: [{ back: back.value, front: front.value }] };
  } catch (error: unknown) {
    return humanResultFailure(
      `${field.part.name}: local AP chord at world Y/Z [${y}, ${z}] mm, source station ${y} mm, extents [${values.extents.join(", ")}] mm, shoulders [${values.shoulders.join(", ")}]: ${error instanceof Error ? error.message : String(error)}`,
      "$input.z",
      { y, z },
      "an admitted local AP chord",
      "construction",
    );
  }
}
