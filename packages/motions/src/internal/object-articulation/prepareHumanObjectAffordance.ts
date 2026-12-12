import type {
  IAutoMovieAffordance,
  IAutoMovieArchetypeError,
  IAutoMovieMotionHumanProp,
} from "@automovie/interface";

import { AutoMovieMotionHumanObject } from "../../perform/AutoMovieMotionHumanObject";
import type { IHumanObjectAffordanceReader } from "./IHumanObjectAffordanceReader";
import { readHumanObjectArticulation } from "./readHumanObjectArticulation";

/** Bind rest, externally posed, and articulated views of one prop affordance. */
export function prepareHumanObjectAffordance(
  prop: IAutoMovieMotionHumanProp,
  id: string,
): IHumanObjectAffordanceReader {
  const index: number = prop.affordances?.findIndex(
    (site: IAutoMovieAffordance): boolean => site.id === id,
  ) ?? -1;
  const rest: IAutoMovieAffordance | undefined = prop.affordances?.[index];
  const articulate: IAutoMovieMotionHumanProp["articulate"] = prop.articulate;
  const ordered: boolean =
    articulate?.site !== undefined && prop.articulateSite === undefined;
  function posed(
    affordances: readonly IAutoMovieAffordance[],
  ): IAutoMovieAffordance | undefined {
    const indexed: IAutoMovieAffordance | undefined = ordered
      ? affordances[index]
      : undefined;
    return indexed?.id === id
      ? indexed
      : affordances.find(
          (site: IAutoMovieAffordance): boolean => site.id === id,
        );
  }
  if (articulate === undefined) return { rest, posed, articulated: undefined };
  const narrow: IAutoMovieMotionHumanProp["articulateSite"] =
    AutoMovieMotionHumanObject.articulateSite(prop);
  return {
    rest,
    posed,
    articulated: (
      travel: Readonly<Record<string, number>>,
      report?: (finding: IAutoMovieArchetypeError) => void,
    ): IAutoMovieAffordance | undefined => {
      const projected: IAutoMovieAffordance | undefined = narrow?.call(
        prop,
        id,
        travel,
      );
      if (projected !== undefined) return projected;
      const model: IAutoMovieMotionHumanProp.ArticulationResult = readHumanObjectArticulation(prop, travel);
      if (report !== undefined) {
        for (const warning of model.warnings ?? []) report(warning);
        if (!model.success) for (const error of model.errors) report(error);
      }
      return posed(model.value.affordances);
    },
  };
}
