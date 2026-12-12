import type {
  IAutoMovieMotionCycle,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieEngineMath } from "../../math/AutoMovieEngineMath";
import type { AutoMovieEngineMotionCycle } from "../../motion/AutoMovieEngineMotionCycle";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import { refuseKernel } from "../motion-validation/refuseKernel";

/**
 * Author a metachronal footfall table from hind pair to front.
 */
export function cycleMetachronal(
  props: AutoMovieEngineMotionCycle.IMetachronal,
):
  | IAutoMovieResult.ISuccess<IAutoMovieMotionCycle.IFootfall[], never>
  | IKernelRefusal<AutoMovieEngineMotionCycle.MetachronalRefusal> {
  const count: number = props.pairs.length;
  if (count === 0)
    return refuseKernel("pairs", "pairs", 0, "give at least one pair", {
      minimum: 1,
      unit: "pairs",
    });
  const effectors: Set<string> = new Set();
  const sides: readonly ["left", "right"] = ["left", "right"];
  for (let index: number = 0; index < count; ++index) {
    const pair: AutoMovieEngineMotionCycle.IMetachronalPair = props.pairs[index]!;
    if (pair.left === undefined && pair.right === undefined)
      return refuseKernel(
        "pairs",
        `pairs[${index}]`,
        0,
        "give the pair a left or a right foot",
        { minimum: 1, maximum: 2, unit: "feet" },
      );
    for (const side of sides) {
      const effector: string | undefined = pair[side];
      if (effector === undefined) continue;
      if (effectors.has(effector))
        return refuseKernel(
          "pairs",
          `pairs[${index}].${side}`,
          2,
          `use a distinct effector instead of repeating ${effector}`,
          { maximum: 1, unit: "occurrences" },
        );
      effectors.add(effector);
    }
  }
  if (props.duty <= 0 || props.duty >= 1)
    return refuseKernel(
      "duty",
      "duty",
      props.duty,
      "use a duty factor above 0 and under 1",
      { minimum: 0, maximum: 1, unit: "stride" },
    );
  if (props.lag < 0 || props.lag >= 1)
    return refuseKernel(
      "lag",
      "lag",
      props.lag,
      "use a lag from 0 and under 1",
      { minimum: 0, maximum: 1, unit: "stride" },
    );
  const opposition: number = props.opposition ?? 0.5;
  if (opposition < 0 || opposition >= 1)
    return refuseKernel(
      "lag",
      "opposition",
      opposition,
      "use an opposition from 0 and under 1",
      { minimum: 0, maximum: 1, unit: "stride" },
    );
  const footfalls: IAutoMovieMotionCycle.IFootfall[] = [];
  props.pairs.forEach((pair: AutoMovieEngineMotionCycle.IMetachronalPair, index: number): void => {
    // Wilson's wave runs from the hind pair forward: pair `index` lands
    // (count - 1 - index) lags after the hind pair.
    const left: number = AutoMovieEngineMath.positiveModulo(
      (count - 1 - index) * props.lag,
      1,
    );
    if (pair.left !== undefined)
      footfalls.push({
        effector: pair.left,
        touchdown: left,
        duty: props.duty,
      });
    if (pair.right !== undefined)
      footfalls.push({
        effector: pair.right,
        touchdown: AutoMovieEngineMath.positiveModulo(left + opposition, 1),
        duty: props.duty,
      });
  });
  return { success: true, value: footfalls };
}
