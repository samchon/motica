import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanSurface,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import type { IHumanMotionFinding } from "../human-refusal-diagnostics/IHumanMotionFinding";

/** Check both supporting feet and all requested handholds before fitting the rider. */
export function admitBoardContacts(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSurface.IBoardRideParams>,
  support: IAutoMovieMotionHumanPropReader,
  sides: readonly AutoMovieHumanSide[],
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  const { entry, params }: typeof context = context;
  const findings: IHumanMotionFinding[] = [];
  for (const side of sides)
    if (
      !entry.supports.some(
        (support: IAutoMovieMotionHumanEntryState.ISupport): boolean =>
          support.part === `${side}Foot` &&
          (support.kind === "plant" ||
            support.kind === "bear" ||
            support.kind === "pivot") &&
          support.support.kind === "prop" &&
          support.support.subject === params.on,
      )
    )
      findings.push({
        kind: "affordance",
        axis: "on",
        value: params.on,
        feasible: null,
        reason: `board ride needs the ${side} foot on ${params.on} at entry`,
        fix: "place both feet on the named board before riding it",
      });
  for (const side of sides) {
    const id: string | undefined = params.hands?.[side];
    if (id !== undefined && !Object.hasOwn(support.prop.points, id))
      findings.push({
        kind: "affordance",
        axis: `hands.${side}`,
        value: id,
        feasible: {
          kind: "alternatives",
          values: Object.keys(support.prop.points),
        },
        reason: `${params.on} has no point named ${id}`,
        fix: "name a point of the support the hand holds",
      });
  }
  if (findings.length > 0) return humanValidationFailure(context, findings);
  return { success: true, value: undefined };
}
