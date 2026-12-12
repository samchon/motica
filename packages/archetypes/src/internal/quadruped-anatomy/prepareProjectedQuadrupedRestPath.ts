import { AutoMovieEngineFilmTolerance } from "@automovie/engine";
import type { IAutoMovieArchetypeError, IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { requireStockArchetype } from "../seeded-parameters/requireStockArchetype";
import type { IQuadrupedRestGoal } from "./IQuadrupedRestGoal";
import type { IQuadrupedRestSupportPreference } from "./IQuadrupedRestSupportPreference";
import type { prepareProjectedQuadrupedRestLimb } from "./prepareProjectedQuadrupedRestLimb";

type Support = ReturnType<typeof prepareProjectedQuadrupedRestLimb>;
type SupportKey = NonNullable<ReturnType<Support["project"]>["value"]>;

/** Root placement and local lift progress at a normalized rise sample. */
export interface IQuadrupedRestPathPlacement {
  readonly root: IAutoMovieVector3;
  readonly pitch: number;
  readonly progress: number;
}

interface ISupportKnot {
  readonly ratio: number;
  readonly goal: SupportKey;
}

/**
 * Prepare an admitted branch of the lifted transfer. An interior closed-form
 * failure requests another prepared waypoint. Sampling only closes the
 * interpolated support once and never invokes the bounded pose search.
 */
export function prepareProjectedQuadrupedRestPath(
  model: Support,
  place: (ratio: number) => IQuadrupedRestPathPlacement,
  low: SupportKey,
  high: SupportKey,
  events: readonly number[],
  lift: number,
): AutoMovieArchetype.IAdmission<(ratio: number, where: IQuadrupedRestPathPlacement) => IQuadrupedRestGoal> {
  const begin: ISupportKnot = { ratio: 0, goal: low };
  const end: ISupportKnot = { ratio: 1, goal: high };
  const keys: ISupportKnot[] = [begin];
  const warnings: IAutoMovieArchetypeError[] = [];
  let previous: ISupportKnot = begin;
  // This floor only limits further subdivision. It never admits a refused
  // pose. A transfer unresolved at this spatial resolution is refused.
  const smallest: number = AutoMovieEngineFilmTolerance.REFINEMENT / model.reach;
  for (const ratio of events) {
    const next = project(begin, end, ratio);
    if (!next.success) return { ...next, warnings };
    const refined = refine(previous, next.value);
    if (!refined.success) return { ...refined, warnings };
    previous = next.value;
  }
  const finished = refine(previous, end);
  if (!finished.success) return { ...finished, warnings };
  return { success: true, value: read, warnings };

  function read(ratio: number, where: IQuadrupedRestPathPlacement): IQuadrupedRestGoal {
    if (ratio <= 0) return low;
    if (ratio >= 1) return high;
    let left: number = 0;
    let right: number = keys.length - 1;
    while (left + 1 < right) {
      const middle: number = (left + right) >>> 1;
      if (keys[middle]!.ratio <= ratio) left = middle;
      else right = middle;
    }
    const from: ISupportKnot = keys[left]!;
    if (from.ratio === ratio) return from.goal;
    return requireStockArchetype(close(from, keys[right]!, ratio, where));
  }

  function refine(from: ISupportKnot, to: ISupportKnot): AutoMovieArchetype.IAdmission<undefined> {
    const span: number = to.ratio - from.ratio;
    for (const fraction of [0.25, 0.5, 0.75]) {
      const ratio: number = from.ratio + span * fraction;
      const trial = close(from, to, ratio, place(ratio));
      warnings.push(...(trial.warnings ?? []));
      if (trial.success) continue;
      if (span <= smallest) return trial;
      const bridge = project(from, to, ratio);
      if (!bridge.success) return bridge;
      const first = refine(from, bridge.value);
      return first.success ? refine(bridge.value, to) : first;
    }
    keys.push(to);
    return { success: true, value: undefined };
  }

  function project(from: ISupportKnot, to: ISupportKnot, ratio: number): AutoMovieArchetype.IAdmission<ISupportKnot> {
    const where: IQuadrupedRestPathPlacement = place(ratio);
    const transfer: number = 4 * where.progress * (1 - where.progress);
    const nominal: number = blend(low.foot.z, high.foot.z, where.progress);
    const corridor: number = model.reach * transfer;
    const choice = preferred(from, to, ratio);
    const goal = model.project(where.root, where.pitch, {
      minimum: nominal - corridor,
      maximum: nominal + corridor,
      preferred: Math.max(nominal - corridor, Math.min(nominal + corridor, choice.position)),
      lift: lift * transfer ** 2,
    }, choice.directions);
    warnings.push(...(goal.warnings ?? []));
    return goal.success ? { success: true, value: { ratio, goal: goal.value } } : goal;
  }

  function close(
    from: ISupportKnot,
    to: ISupportKnot,
    ratio: number,
    where: IQuadrupedRestPathPlacement,
  ): AutoMovieArchetype.IAdmission<SupportKey> {
    const choice = preferred(from, to, ratio);
    const transfer: number = 4 * where.progress * (1 - where.progress);
    return model.close(where.root, where.pitch, {
      minimum: choice.position,
      maximum: choice.position,
      preferred: choice.position,
      lift: lift * transfer ** 2,
    }, choice.directions);
  }

  function preferred(from: ISupportKnot, to: ISupportKnot, ratio: number): IQuadrupedRestSupportPreference {
    const share: number = (ratio - from.ratio) / (to.ratio - from.ratio);
    return {
      position: blend(from.goal.foot.z, to.goal.foot.z, share),
      directions: {
        third: mixAngle(from.goal.directions.third, to.goal.directions.third, share),
        fourth: mixAngle(from.goal.directions.fourth, to.goal.directions.fourth, share),
      },
    };
  }
}

function blend(from: number, to: number, share: number): number {
  return from + (to - from) * share;
}

function mixAngle(from: number, to: number, share: number): number {
  return from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * share;
}
