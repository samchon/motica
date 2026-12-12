import type {
  AutoMovieMotionHumanChannelClaim,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanSupport,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { SUPPORT_CUTS } from "./SUPPORT_CUTS";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";

/**
 * Transfer body weight through an ordered sequence of supported stances.
 */
export function terrainSupport(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSupport.IParams>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const supported: ReturnType<typeof AutoMovieMotionHumanBase.support> = AutoMovieMotionHumanBase.support(context, context.params);
  if (supported.value === null) return noHumanMotionValue(supported);
  const base: NonNullable<typeof supported.value> = supported.value;
  const end: number | undefined = base.end;
  if (end === undefined) {
    if (supported.success) throw new Error("Prepared support stances have no end");
    return { ...supported, value: null };
  }
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"support">> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "support", length: end, fixed: true, event: false }],
    });
  if (!clock.success) return withContactWarnings({
    ...clock,
    errors: supported.success ? clock.errors : [...supported.errors, ...clock.errors],
  }, supported);
  const yields: AutoMovieMotionHumanChannelClaim[] = ["head"];
  if (!base.contacts.some(({ part }): boolean => part === "leftHand"))
    yields.push("leftArm", "leftHand");
  if (!base.contacts.some(({ part }): boolean => part === "rightHand"))
    yields.push("rightArm", "rightHand");
  return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases: clock.value,
    base: clock.warnings === undefined ? supported : {
      ...supported,
      warnings: [...(supported.warnings ?? []), ...clock.warnings],
    },
    parts: [],
    family: "support",
    interrupts: SUPPORT_CUTS,
    yields,
  });
}
