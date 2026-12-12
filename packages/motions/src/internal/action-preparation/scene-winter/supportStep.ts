import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanSurface,
} from "@automovie/interface";

import { HumanSupportStep } from "../../carrier-support/HumanSupportStep";
import { noHumanMotionValue } from "../../human-refusal-diagnostics/noHumanMotionValue";
import { humanSurfaceSupportStep } from "../../ground-contact/surface-motion/humanSurfaceSupportStep";
import { prepareWinterPlan } from "./prepareWinterPlan";

/** Keep a supported walking prefix without the completed transfer cut. */
export function supportStep(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSurface.ISupportStepParams>,
): ReturnType<typeof prepareWinterPlan> {
  const step: ReturnType<typeof HumanSupportStep> = HumanSupportStep(context);
  if (step.value === null) return noHumanMotionValue(step);
  const prepared: ReturnType<typeof prepareWinterPlan> = prepareWinterPlan(
    context,
    step.success ? humanSurfaceSupportStep : { ...humanSurfaceSupportStep, interrupts: {} },
    step.value,
  );
  const warnings: readonly IAutoMovieMotionError[] = [
    ...(step.warnings ?? []),
    ...(prepared.warnings ?? []),
  ];
  if (step.success) return { ...prepared, warnings };
  return {
    success: false,
    value: prepared.value,
    warnings,
    errors: [...step.errors, ...(prepared.success ? [] : prepared.errors)],
  };
}
