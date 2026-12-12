import {
  AutoMovieEngineMotionCatenary,
  AutoMovieEngineVector3,
  type IAutoMovieEngineKernelError,
} from "@automovie/engine";
import type { IAutoMovieArchetypeError, IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import type { AutoMovieArchetypeLariat } from "../../sport/AutoMovieArchetypeLariat";
import { LARIAT_SEGMENTS } from "./LARIAT_SEGMENTS";

/**
 * Lay the standing part of a caught lariat between its two held ends, the horn
 * (or the hand) and the catch on the animal: straight and tensioned once the
 * ends are as far apart as the rope is long, hanging in the catenary of the
 * same length when they are closer.
 *
 * The points lie at equal arc distances along the rope. The sag is the rope's
 * arc middle's drop below the straight line between the ends.
 */
export function standingLariatArchetype(
  from: IAutoMovieVector3,
  to: IAutoMovieVector3,
  length: number,
  segments: number = LARIAT_SEGMENTS,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeLariat.IStanding> {
  const chord: number = AutoMovieEngineVector3.distance(from, to);
  if (chord >= length) {
    const line: (ratio: number) => IAutoMovieVector3 =
      AutoMovieEngineVector3.prepareLerp(from, to);
    const points: IAutoMovieVector3[] = [];
    for (let k: number = 0; k <= segments; ++k) points.push(line(k / segments));
    return { success: true, value: { points, taut: true, sag: 0 } };
  }
  const prepared: ReturnType<typeof AutoMovieEngineMotionCatenary.prepare> = AutoMovieEngineMotionCatenary.prepare({ from, to, length });
  function finding(source: IAutoMovieEngineKernelError<AutoMovieEngineMotionCatenary.RefusalKind>): IAutoMovieArchetypeError {
    return createArchetypeError({
      kind: "parameter", archetype: "lariat", axis: source.axis, value: source.value,
      reason: source.reason, fix: source.fix, feasible: source.feasible, source,
    });
  }
  const warnings: readonly IAutoMovieArchetypeError[] | undefined = prepared.warnings?.map(finding);
  if (!prepared.success)
    return { success: false, value: null, errors: prepared.errors.map(finding), ...(warnings === undefined ? {} : { warnings }) };
  const curve: AutoMovieEngineMotionCatenary.ICurve = prepared.value;
  const points: IAutoMovieVector3[] = [];
  for (let k: number = 0; k <= segments; ++k)
    points.push(curve.point((k * length) / segments));
  const middle: IAutoMovieVector3 = curve.point(length / 2);
  const horizontal: number = Math.hypot(to.x - from.x, to.z - from.z);
  // The straight line's height under the middle: halfway between the ends
  // when they hang one above the other, as a doubled rope's fold does.
  const share: number =
    horizontal === 0
      ? 0.5
      : Math.hypot(middle.x - from.x, middle.z - from.z) / horizontal;
  return {
    success: true,
    value: { points, taut: false, sag: from.y + share * (to.y - from.y) - middle.y },
    ...(warnings === undefined ? {} : { warnings }),
  };
}
