import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanSit,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { UPPER_BODY_YIELDS } from "../entry-support/UPPER_BODY_YIELDS";
import { interrupts as sitInterrupts } from "../seated-placement/sit/interrupts";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";

/**
 * Sit on the declared seat and hold the resulting posture.
 */
export function everydaySit(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSit.IParams>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const admitted = AutoMovieMotionHumanBase.prepareSeating(context, context.params);
  if (admitted.value === null) return noHumanMotionValue(admitted);
  const seating = admitted.value;
  const timing: IAutoMovieResult<IAutoMovieMotionHumanPhases<string>, IAutoMovieMotionError, null> = AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "sit", length: seating.end, fixed: true, event: false }],
    });
  if (!timing.success) return withContactWarnings({ ...timing, errors: admitted.success ? timing.errors : [...admitted.errors, ...timing.errors] }, admitted);
  const phases: IAutoMovieMotionHumanPhases<string> = timing.value;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases: { ...phases, events: () => [] },
    base: { ...admitted, value: seating.part },
    parts: [],
    yields: UPPER_BODY_YIELDS,
    ...(admitted.success ? {
      interrupts: sitInterrupts,
      ...(admitted.value.decisive === undefined ? {} : { decisive: admitted.value.decisive }),
    } : {}),
  }), timing);
}
