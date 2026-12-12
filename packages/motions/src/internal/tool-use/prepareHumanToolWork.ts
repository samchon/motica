import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPerformanceAim,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IHumanToolWork } from "./IHumanToolWork";
import type { IOfWork } from "./prepare-human-tool-work/IOfWork";
import type { OfContext } from "./prepare-human-tool-work/OfContext";
import { prepareHumanToolStir } from "./prepareHumanToolStir";
import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import type { IHumanMotionAbortProps } from "../human-refusal-diagnostics/IHumanMotionAbortProps";

/**
 * Locate the work point of the held tool or its stirring circle.
 * Parameter context: The action's context.
 * Parameter work: The kind, the aimed work point, the performer's forward and the
 * tool's reach from its grip to its face, metres.
 * Returns: The work point and a stir's circle.
 * When a stir's work point is no vessel's inside, the
 * vessel declares no `rim` or no inside width, or the spoon is too short to
 * reach the stirring depth from above the rim.
 */
export function prepareHumanToolWork(
  context: Pick<IAutoMovieMotionHumanActionContext, OfContext>,
  work: IOfWork,
): IAutoMovieResult<IHumanToolWork, IAutoMovieMotionError, null> {
  if (work.kind !== "stir") {
    const aim: IAutoMovieResult<IAutoMovieMotionHumanPerformanceAim.IResult, IAutoMovieMotionError, null> = context.prepareAim(work.on)(context.offset);
    if (!aim.success) return aim;
    const aimed: IAutoMovieMotionHumanPerformanceAim.IResult = aim.value;
    const directsWork: boolean = work.on.kind === "prop" || (work.on.kind === "point" && work.on.normal !== undefined);
    return { ...aim, value: {
      on: aimed.point,
      ...(directsWork ? { normal: aimed.normal } : {}),
      radius: 0,
    } };
  }
  if (work.on.kind !== "prop" || work.on.point !== "inside")
    return humanValidationFailure(context, [{
      kind: "affordance",
      axis: "on",
      value: work.on.kind,
      reason:
        "a stir works inside a vessel, and the work point is no vessel's inside",
      fix: 'aim the stir at a vessel\'s inside, { kind: "prop", subject, point: "inside" }, as createVessel declares it',
    }]);
  const subject: string = work.on.subject;
  const bound: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, subject);
  if (!bound.success) return bound;
  const read: IAutoMovieMotionHumanPropReader = bound.value;
  const affordances: readonly IAutoMovieAffordance[] =
    read.prop.affordances ?? [];
  const inside: IAutoMovieAffordance | undefined = affordances.find((a: IAutoMovieAffordance): boolean => a.id === "inside");
  const rim: IAutoMovieAffordance | undefined = affordances.find((a: IAutoMovieAffordance): boolean => a.id === "rim");
  if (inside === undefined || rim === undefined) {
    const sites: readonly string[] = affordances.map((a: IAutoMovieAffordance): string => a.id);
    const missing: string[] = [...(inside === undefined ? ["inside"] : []), ...(rim === undefined ? ["rim"] : [])];
    return humanValidationFailure(context, missing.map((id: string): IHumanMotionAbortProps => ({
        kind: "affordance",
        axis: "on",
        value: subject,
        feasible: {
          kind: "alternatives",
          values: sites,
        },
        reason: `${subject} declares no ${id}`,
        fix: `stir a vessel that declares an inside and a rim, as createVessel does`,
    })));
  }
  return prepareHumanToolStir({
    subject,
    inside,
    rim,
    frame: read.frame(context.offset),
    forward: work.forward,
    length: work.length,
    forearm: context.body.measure.forearm,
  }, context);
}
