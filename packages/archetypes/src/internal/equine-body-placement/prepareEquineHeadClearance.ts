import { AutoMovieEngineMath } from "@automovie/engine";
import type { IAutoMovieArchetypeError, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { EQUINE_HEAD_CLEARANCE_BEARING } from "./EQUINE_HEAD_CLEARANCE_BEARING";
import type { IEquineHeadClearanceBar } from "./IEquineHeadClearanceBar";
import type { IEquineHeadClearanceForelimbBar } from "./IEquineHeadClearanceForelimbBar";
import type { IEquineHeadClearanceSegment } from "./IEquineHeadClearanceSegment";
import { bindEquineHeadClearance } from "./bindEquineHeadClearance";
import { prepareBarEquineHeadClearance } from "./prepareBarEquineHeadClearance";
import { requireClearEquineHeadClearance } from "./requireClearEquineHeadClearance";

/**
 * Prepare the bar anatomy for the equid's muzzle-reach clearance check.
 *
 * The displayed parts supply the bar identities, dimensions and transforms
 * in model space. Unchanged dimensions reuse the prepared local values. A
 * forelimb bar within bearing distance of the target is an intended surface.
 * Overlap with any other bar refuses, with the head checked before the neck.
 * @param source The rest equid.
 * @returns The check of a posed equid's reach to a model-space point.
 */
export function prepareEquineHeadClearance(
  source: Pick<AutoMovieArchetype, "archetype" | "parts">,
): (posed: Pick<AutoMovieArchetype, "parts">, point: IAutoMovieVector3) => readonly IAutoMovieArchetypeError[] {
  const archetype: string = source.archetype;
  const head: IEquineHeadClearanceBar = prepareBarEquineHeadClearance(
    source.parts,
    "head",
  );
  const neck: IEquineHeadClearanceBar = prepareBarEquineHeadClearance(
    source.parts,
    "neck",
  );
  const forelimbs: readonly IEquineHeadClearanceForelimbBar[] = [
    ...AutoMovieArchetypeQuadrupedBody.BONES.leftFore,
    ...AutoMovieArchetypeQuadrupedBody.BONES.rightFore,
  ].map((id: string): IEquineHeadClearanceForelimbBar => {
    const bar: IEquineHeadClearanceBar = prepareBarEquineHeadClearance(
      source.parts,
      id,
    );
    return { ...bar, bearingRadius: bar.radius + EQUINE_HEAD_CLEARANCE_BEARING };
  });

  return (
    posed: Pick<AutoMovieArchetype, "parts">,
    point: IAutoMovieVector3,
  ): readonly IAutoMovieArchetypeError[] => {
    const errors: IAutoMovieArchetypeError[] = [];
    const headAxis: IEquineHeadClearanceSegment = bindEquineHeadClearance(
      head,
      posed.parts,
    );
    const obstacles: IEquineHeadClearanceSegment[] = [];
    for (const bar of forelimbs) {
      const other: IEquineHeadClearanceSegment = bindEquineHeadClearance(
        bar,
        posed.parts,
      );
      const bearing: number = AutoMovieEngineMath.segmentSegmentDistance(
        point,
        point,
        other.from,
        other.to,
      );
      // The inclusive metre comparison can round differently when squared.
      const bearingRadius: number =
        other.radius === bar.radius
          ? bar.bearingRadius
          : other.radius + EQUINE_HEAD_CLEARANCE_BEARING;
      if (bearing <= bearingRadius) continue;
      const error: IAutoMovieArchetypeError | undefined =
        requireClearEquineHeadClearance(archetype, headAxis, other, point);
      if (error !== undefined) errors.push(error);
      obstacles.push(other);
    }
    if (obstacles.length === 0) return errors;
    const neckAxis: IEquineHeadClearanceSegment = bindEquineHeadClearance(
      neck,
      posed.parts,
    );
    for (const other of obstacles) {
      const error: IAutoMovieArchetypeError | undefined =
        requireClearEquineHeadClearance(archetype, neckAxis, other, point);
      if (error !== undefined) errors.push(error);
    }
    return errors;
  };
}
