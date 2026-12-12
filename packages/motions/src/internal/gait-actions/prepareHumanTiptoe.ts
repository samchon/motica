import type {
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGait,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanStep,
  IAutoMovieResult,
  IAutoMovieMotionHumanWalkGait,
} from "@automovie/interface";

import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanStep } from "../../authoring/AutoMovieMotionHumanStep";
import { prepareHumanSupportedAction } from "../base/prepareHumanSupportedAction";
import { GAIT_YIELDS } from "../locomotion/GAIT_YIELDS";
import { prepareHumanGaitSneaking } from "../locomotion/prepareHumanGaitSneaking";
import { walkCuts } from "../locomotion/walkCuts";

/**
 * Forefoot contact with a representative 14.7 degree foot-floor inclination.
 * The magnitude is the measured toe-first initial contact mean in the pre-op
 * cohort of Vette et al. (2018). De Pieri et al. (2022), Figure 2, established
 * that healthy people voluntarily walking on their toes also keep the heel
 * clear through stance. The preset takes the measured contact angle as its
 * held elevation and passes it to the ordinary forefoot rocker for push-off.
 * @see https://pubmed.ncbi.nlm.nih.gov/30326414/
 * @see https://doi.org/10.3389/fbioe.2022.810560
 */
const GAIT: IAutoMovieMotionHumanWalkGait = prepareHumanGaitSneaking({ heels: 14.7 });

/** Prepare the slow stepping gait on its own planted-contact clock. */
export function prepareHumanTiptoe(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanGait.IParams>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const tiptoe: ReturnType<typeof AutoMovieMotionHumanStep.gait> = AutoMovieMotionHumanStep.gait(context, { gait: GAIT });
  if (!tiptoe.success && tiptoe.value === null) return { ...tiptoe, value: null };
  const base: IAutoMovieMotionHumanStep.IGaitPart = tiptoe.value!;
  const clock: IAutoMovieResult<IAutoMovieMotionHumanPhases<"travel" | "start" | "end">, IAutoMovieMotionError, null> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "travel", length: base.end, fixed: true, event: false }],
    });
  if (!clock.success)
    return withContactWarnings({
      ...clock,
      errors: tiptoe.success ? clock.errors : [...tiptoe.errors, ...clock.errors],
    }, tiptoe);
  const phases: IAutoMovieMotionHumanPhases<"travel" | "start" | "end"> = clock.value;
  return prepareHumanSupportedAction(
    context,
    phases,
    clock.warnings === undefined ? tiptoe : withContactWarnings({ ...tiptoe, warnings: clock.warnings }, tiptoe),
    (admitted: IAutoMovieMotionHumanPreparedPart): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> =>
    AutoMovieMotionHumanAuthoring.prepareResult(context, {
      family: "walk",
      interrupts: walkCuts, yields: GAIT_YIELDS, decisive: "arrive",
      phases,
      base: admitted,
      parts: [],
    }));
}
