import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGrip,
  IAutoMovieMotionHumanOperate,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { balance as operateBalance } from "../arm-targeting/operate/balance";
import { interrupts as operateInterrupts } from "../arm-targeting/operate/interrupts";
import { overlay as operateOverlay } from "../arm-targeting/operate/overlay";
import { prepareHumanSupportedAction } from "../base/prepareHumanSupportedAction";
import { prepareGripOperate } from "../grip/gripOperate";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";

/**
 * Work a mechanism with the chosen hand, then recover.
 */
export function affordanceOperate(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanOperate.IParams>,
): IAutoMovieResult<
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPrepared | null
> {
  const operated: ReturnType<typeof prepareGripOperate> =
    prepareGripOperate(context, context.params);
  const motion: IAutoMovieMotionHumanGrip.IOperation | null = operated.value;
  if (motion === null) return noHumanMotionValue(operated);
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"operate">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "operate", length: motion.end, fixed: true, event: false },
    ],
  });
  const warnings: readonly IAutoMovieMotionError[] = [...(operated.warnings ?? []), ...(clock.warnings ?? [])];
  if (!clock.success) return {
    ...clock,
    errors: [...(operated.success ? [] : operated.errors), ...clock.errors],
    warnings,
  };
  const phases: IAutoMovieMotionHumanPhases<"operate"> = clock.value;
  return prepareHumanSupportedAction(context, phases, { ...operated, warnings }, (base: IAutoMovieMotionHumanPreparedPart): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> =>
    AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: [],
      interrupts: operateInterrupts,
      overlay: operateOverlay,
      balance: operateBalance,
      ...(motion.decisive === undefined ? {} : { decisive: motion.decisive }),
    }),
  );
}
