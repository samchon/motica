import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieArchetypeError,
  IAutoMovieMotionHumanProp,
} from "@automovie/interface";

import type { IHumanObjectAffordanceReader } from "./IHumanObjectAffordanceReader";
import type { IHumanObjectPointReader } from "./prepare-human-object-point/IHumanObjectPointReader";
import type { IHumanObjectPointResult } from "./prepare-human-object-point/IHumanObjectPointResult";
import { prepareHumanObjectAffordance } from "./prepareHumanObjectAffordance";

/** Read a named rest point and its current articulated location when supplied. */
export function prepareHumanObjectPoint(
  prop: IAutoMovieMotionHumanProp,
  id: string,
): IHumanObjectPointReader | undefined {
  const rest: IHumanObjectPointResult | undefined = prop.points[id];
  if (rest === undefined) return undefined;
  if (prop.articulate === undefined) return { rest, articulated: undefined };
  const read: IHumanObjectAffordanceReader["articulated"] = prepareHumanObjectAffordance(
    prop,
    id,
  ).articulated;
  const articulated: IHumanObjectPointReader["articulated"] =
    read === undefined
      ? undefined
      : (travel: Readonly<Record<string, number>>, report?: (finding: IAutoMovieArchetypeError) => void): IHumanObjectPointResult => {
          const found: IAutoMovieAffordance | undefined = read(travel, report);
          if (found === undefined) return rest;
          return {
            point: found.frame.translation,
            normal: AutoMovieEngineQuaternion.rotateVector(
              found.frame.rotation,
              { x: 0, y: 1, z: 0 },
            ),
          };
        };
  return { rest, articulated };
}
