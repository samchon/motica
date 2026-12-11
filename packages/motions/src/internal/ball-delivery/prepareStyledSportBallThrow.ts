import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPropReader,
  IAutoMoviePhysicalShapeSphere,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanCustody,
  AutoMovieMotionHumanDominance,
} from "../../authoring";
import type { IStyledSportBallThrow } from "./IStyledSportBallThrow";
import type { IHeldThrow } from "./IHeldThrow";
import { prepareHeldThrow } from "./prepareHeldThrow";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";

/**
 * Compose a planted sport-ball delivery from a style and an aim point: the
 * held delivery (`prepareHeldThrow`) of one rigid portable sphere, its centre
 * passing through the target.
 */
export function prepareStyledSportBallThrow(
  context: IAutoMovieMotionHumanActionContext<IStyledSportBallThrow>,
): ReturnType<typeof prepareHeldThrow> {
  const { ball, style, target }: IStyledSportBallThrow = context.params;
  const side: AutoMovieHumanSide = AutoMovieMotionHumanDominance.hand(
    context,
    context.params.side,
  );
  const found: ReturnType<typeof readHumanValidation<IAutoMovieMotionHumanPropReader>> =
    readHumanValidation(context, (): IAutoMovieMotionHumanPropReader => context.prop(ball));
  if (!found.success) return found;
  const prop: IAutoMovieMotionHumanPropReader = found.value;
  const sphere: IAutoMoviePhysicalShapeSphere | undefined =
    AutoMovieMotionHumanCustody.rigidSphere(prop.prop);
  if (sphere === undefined)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "ball",
      value: ball,
      reason: "a styled delivery requires one rigid portable sphere",
      fix: "name a held spherical sports ball",
    });
  return prepareHeldThrow(context, {
    side,
    prop: ball,
    point: sphere.transform.position,
    style,
    target: (): ReturnType<IHeldThrow["target"]> => ({ success: true, value: target }),
  });
}
