import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetypeQuadrupedFooting } from "../../animals/AutoMovieArchetypeQuadrupedFooting";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import { EQUINE_JUMP_DITCH } from "./EQUINE_JUMP_DITCH";
import { EQUINE_JUMP_HEIGHT } from "./EQUINE_JUMP_HEIGHT";
import { EQUINE_JUMP_SPREAD } from "./EQUINE_JUMP_SPREAD";
import type { EquineJumpTechnique } from "./EquineJumpTechnique";
import type { IEquineJumpRequest } from "./IEquineJumpRequest";
import type { IEquineObstacleObstacle } from "./IEquineObstacleObstacle";
import { readEquineObstacle } from "./readEquineObstacle";

/**
 * Admit a jump or a baulk on its leg.
 * @param archetype The source archetype name.
 * @param index The leg's index.
 * @param leg The leg.
 * @param technique The technique.
 * @param plan The admitted trajectory plan.
 * @param footing The authored footing.
 * @returns The jump request, an admitted baulk without a jump, or the leg's finding.
 */
export function admitEquineJump(
  archetype: string,
  index: number,
  leg: AutoMovieArchetypeQuadruped.IRideLeg,
  technique: EquineJumpTechnique,
  plan: AutoMovieArchetypeTrajectory.IPlan,
  footing: AutoMovieArchetypeQuadrupedFooting.IScene | undefined,
): AutoMovieArchetype.IAdmission<IEquineJumpRequest | undefined> {
  if (
    leg.kind !== "straight" ||
    leg.reverse === true ||
    (leg.rise ?? 0) !== 0
  )
    return refuse("A jump or a baulk needs a level forward straight leg");
  const span: AutoMovieArchetypeTrajectory.ILegSpan = plan.legSpans[index]!;
  if (technique.kind === "baulk") {
    if (
      leg.pause === undefined ||
      plan.at(plan.when(span.from + span.span)).speed !== 0
    )
      return refuse("A baulk must bring the horse to a halt and pause there");
    return { success: true, value: undefined };
  }
  if (technique.clearance < 0)
    return refuse("The clearance must be a nonnegative number of metres");
  const obstacles: IEquineObstacleObstacle[] = readEquineObstacle(
    plan,
    span,
    footing,
  );
  if (obstacles.length === 0)
    return refuse("A jump needs an authored pole or ditch across the leg");
  const rails: readonly IEquineObstacleObstacle[] = obstacles.filter(
    (o: IEquineObstacleObstacle): boolean => o.top > 0,
  );
  if (rails.some((o: IEquineObstacleObstacle): boolean => o.top > EQUINE_JUMP_HEIGHT))
    return refuse(`An obstacle may not exceed ${EQUINE_JUMP_HEIGHT} m`);
  if (
    rails.length > 0 &&
    rails[rails.length - 1]!.to - rails[0]!.from > EQUINE_JUMP_SPREAD
  )
    return refuse(`A spread may not exceed ${EQUINE_JUMP_SPREAD} m`);
  if (
    obstacles.some(
      (o: IEquineObstacleObstacle): boolean =>
        o.top === 0 && o.to - o.from > EQUINE_JUMP_DITCH,
    )
  )
    return refuse(`A ditch may not exceed ${EQUINE_JUMP_DITCH} m`);
  return {
    success: true,
    value: {
      index,
      start: span.from,
      end: span.from + span.span,
      clearance: technique.clearance,
      obstacles,
    },
  };

  /**
   * Report the leg that cannot carry the technique.
   */
  function refuse(reason: string): ReturnType<typeof refuseArchetypeOperation> {
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype,
      axis: `legs[${index}].equineFootwork`,
      value: technique,
      feasible: null,
      reason,
      fix: "Approach the obstacle at the canter on a level straight leg.",
    });
  }
}
