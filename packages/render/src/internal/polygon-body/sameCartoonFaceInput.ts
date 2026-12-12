import type { AutoMovieRenderHumanCartoon } from "../../scene/AutoMovieRenderHumanCartoon";
import type { ICartoonFaceInputSnapshot } from "./ICartoonFaceInputSnapshot";

/**
 * Compare the jaw and expression against the mounted value snapshot without
 * allocating. Changing only gaze preserves the face geometry.
 */
export function sameCartoonFaceInput(
  snapshot: ICartoonFaceInputSnapshot,
  head: AutoMovieRenderHumanCartoon.IHeadPose | undefined,
  expression: AutoMovieRenderHumanCartoon.IExpression | undefined,
): boolean {
  if (snapshot.neutral && head === undefined && expression === undefined)
    return true;
  if (
    head?.jaw?.opening !== snapshot.jawOpening ||
    head?.jaw?.protrusion !== snapshot.jawProtrusion ||
    head?.jaw?.lateralExcursion !== snapshot.jawLateral ||
    (expression?.mouth?.tongue !== undefined) !== snapshot.hasTongue ||
    (expression?.mouth?.visemes !== undefined) !== snapshot.hasVisemes
  )
    return false;
  const incomingUnits:
    | readonly AutoMovieRenderHumanCartoon.IUnitIntensity[]
    | undefined = expression?.units;
  const incomingLength: number = incomingUnits?.length ?? 0;
  if (incomingLength !== snapshot.units.length) return false;
  if (incomingUnits !== undefined) {
    for (let i: number = 0; i < incomingLength; ++i) {
      const a: AutoMovieRenderHumanCartoon.IUnitIntensity = incomingUnits[i]!;
      const b: AutoMovieRenderHumanCartoon.IUnitIntensity = snapshot.units[i]!;
      if (a.unit !== b.unit || a.side !== b.side || a.intensity !== b.intensity)
        return false;
    }
  }
  const rawLips: AutoMovieRenderHumanCartoon.IExpressionMouth["lips"] =
    expression?.mouth?.lips;
  if (rawLips === undefined) return snapshot.lips === null;
  let seen: number = 0;
  for (const key in rawLips) {
    if (Object.prototype.hasOwnProperty.call(rawLips, key)) {
      const value:
        | number
        | AutoMovieRenderHumanCartoon.IBilateralMouthIntensity
        | undefined = rawLips[key as keyof typeof rawLips];
      if (value === undefined) continue;
      if (snapshot.lips === null) return false;
      const prior:
        | number
        | AutoMovieRenderHumanCartoon.IBilateralMouthIntensity
        | undefined = snapshot.lips.get(key);
      if (prior === undefined) return false;
      if (typeof value === "number") {
        if (prior !== value) return false;
      } else if (
        typeof prior === "number" ||
        prior.left !== value.left ||
        prior.right !== value.right
      )
        return false;
      ++seen;
    }
  }
  return seen === (snapshot.lips?.size ?? 0);
}
