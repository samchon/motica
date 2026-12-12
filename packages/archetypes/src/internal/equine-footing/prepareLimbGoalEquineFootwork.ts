import type {
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetypeQuadrupedFooting } from "../../animals/AutoMovieArchetypeQuadrupedFooting";
import type { IQuadrupedRidePoseGoal } from "../quadruped-placement/IQuadrupedRidePoseGoal";
import { prepareGoalEquineBankArchetype } from "../quadruped-placement/prepareGoalEquineBankArchetype";
import { prepareGoalEquineScrambleArchetype } from "../quadruped-placement/prepareGoalEquineScrambleArchetype";
import { prepareStepEquineBankArchetype } from "../quadruped-placement/prepareStepEquineBankArchetype";
import type { EquineFootworkLimbGoal } from "./EquineFootworkLimbGoal";
import type { IEquineFootworkPlan } from "./IEquineFootworkPlan";
import { prepareSlideGoalEquineFootwork } from "./prepareSlideGoalEquineFootwork";

/**
 * A hoof's goal under the admitted techniques: a scramble's bounds for either
 * pair, then, for a hind, an arena slide's moving contact and a bank slide's
 * sliding seat.
 * @param plan The admitted technique plan.
 * @param fore Whether the hoof is a fore.
 * @param neutral The hoof's neutral point, model metres.
 * @param attachment The limb's attachment, model metres.
 * @param footing The trajectory's prepared footing.
 * @returns Reader of the film second, the gait's goal and the body's world
 * placement: the goal.
 */
export function prepareLimbGoalEquineFootwork(
  plan: IEquineFootworkPlan,
  fore: boolean,
  neutral: IAutoMovieVector3,
  attachment: IAutoMovieVector3,
  footing: AutoMovieArchetypeQuadrupedFooting.IPlan | undefined,
  fixedFooting: boolean = false,
): EquineFootworkLimbGoal {
  const scramble: ReturnType<typeof prepareGoalEquineScrambleArchetype> = prepareGoalEquineScrambleArchetype(
    plan.scramble,
    fore,
    neutral,
    attachment,
    footing,
    fixedFooting,
  );
  if (fore) {
    const step: (t: number, goal: IQuadrupedRidePoseGoal) => IQuadrupedRidePoseGoal =
       prepareStepEquineBankArchetype(plan.bank);
    return (
      t: number,
      goal: IQuadrupedRidePoseGoal,
      placement: IAutoMovieTransform,
    ): ReturnType<EquineFootworkLimbGoal> => {
      const result = scramble(t, goal, placement);
      return result.success ? { ...result, value: step(t, result.value) } : result;
    };
  }
  const slide: (t: number, goal: IQuadrupedRidePoseGoal) => IQuadrupedRidePoseGoal =
     prepareSlideGoalEquineFootwork(plan.slide, neutral);
  const bank: EquineFootworkLimbGoal = prepareGoalEquineBankArchetype(
    plan.bank,
    neutral,
    attachment,
    footing,
  );
  return (
    t: number,
    goal: IQuadrupedRidePoseGoal,
    placement: IAutoMovieTransform,
  ): ReturnType<EquineFootworkLimbGoal> => {
    const result = scramble(t, goal, placement);
    if (!result.success) return result;
    const placed = bank(t, slide(t, result.value), placement);
    return result.warnings === undefined ? placed : {
      ...placed,
      warnings: [...result.warnings, ...(placed.warnings ?? [])],
    };
  };
}
