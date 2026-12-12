import { AutoMovieEngineMath, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieVector3,
  IAutoMovieErrorRange,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanStagger,
} from "@automovie/interface";

import { placeHumanActionResult } from "../../../action-preparation/placeHumanActionResult";
import { prepareHumanPlan } from "../../../action-preparation/prepareHumanPlan";
import { PERTURB_ACTION_ACCEPTS } from "../../contact-response/perturb/PERTURB_ACTION_ACCEPTS";
import { PERTURB_ACTION_INTERRUPTS } from "../../contact-response/perturb/PERTURB_ACTION_INTERRUPTS";
import { PERTURB_ACTION_PHYSICAL } from "../../contact-response/perturb/PERTURB_ACTION_PHYSICAL";
import { STAGGER_MAX_STEPS } from "../stagger-bounds/STAGGER_MAX_STEPS";
import type { IAdmittedStagger } from "../stagger-recovery/IAdmittedStagger";
import { staggerRecovery } from "../staggerRecovery";
import { planRecoveredStagger } from "./planRecoveredStagger";
import { refuseHumanMotion } from "../../../human-refusal-diagnostics/refuseHumanMotion";
import { withContactWarnings } from "../../../partner-contact/withContactWarnings";
import { noHumanMotionValue } from "../../../human-refusal-diagnostics/noHumanMotionValue";

/**
 * Prepare a stagger as an action of its own: the push its parameters state,
 * caught by the recovery `staggerRecovery` lays, cut and accepted as a
 * perturbation is (`perturb` plays the same recovery past its absorb).
 *
 * A push no recovery steps catch is refused on `speed`. The same recovery
 * reader searches down toward the standing capture bound for an admitted
 * witness, then brackets its upper edge to a 2⁻¹⁰ share of the asked speed.
 *
 * @param context The stagger's context.
 * @returns The recovery, its admitted parts, or speed, manner and source findings.
 */
export function prepareStagger(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanStagger.IParams>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const checked: ReturnType<typeof staggerRecovery> = staggerRecovery(context);
  if (!checked.success) return checked;
  const admitted: IAdmittedStagger = checked.value;
  const speed: number = context.params.speed;
  if (admitted.recovery === null) {
    const missed = (asked: number): number =>
      admitted.catches(asked) === null ? 1 : 0;
    const { centre, outlines, w }: typeof admitted.fixed = admitted.fixed;
    // The standing support can hold an extrapolated centre no farther than
    // its forwardmost sole point. Tiny pushes inside it need not yield an
    // admissible step, so a failed near-zero trial cannot rule out recovery.
    const extent: number = Math.max(0, ...[...outlines.left, ...outlines.right].map((point: IAutoMovieVector3): number =>
      AutoMovieEngineVector3.dot(AutoMovieEngineVector3.subtract(point, centre), admitted.push),
    ));
    const standing: number = Math.min(speed, w * extent);
    const resolution: number = speed / 1024;
    let high: number = speed;
    let witness: number | undefined;
    // Search both sides of the standing bound, nearer the asked speed first.
    for (const floor of [standing, 0]) {
      while (high - floor > resolution) {
        const probe: number = floor + (high - floor) / 2;
        if (missed(probe) === 0) {
          witness = probe;
          break;
        }
        high = probe;
      }
      if (witness !== undefined) break;
    }
    const range: IAutoMovieErrorRange | null = witness === undefined ? null : {
      kind: "range" as const,
      minimum: witness,
      maximum: AutoMovieEngineMath.bracketedCrossing({
        f: missed,
        past: (value: number): boolean => value > 0,
        low: witness,
        high,
        known: { low: 0, high: 1 },
        tolerance: resolution,
      }).low,
      unit: "m/s",
    };
    return withContactWarnings(refuseHumanMotion({
      kind: "parameter",
      axis: "speed",
      value: speed,
      feasible: range,
      reason: `no ${STAGGER_MAX_STEPS} recovery steps catch a push of ${speed} m/s from this stance`,
      fix:
        range === null
          ? "stand on both feet before the push, or play a knockdown"
          : `give a push within the measured range, or play a knockdown`,
    }, context.offset), checked);
  }
  const planned: ReturnType<typeof planRecoveredStagger> = withContactWarnings(planRecoveredStagger(
    context,
    admitted.recovery,
    admitted.fixed,
  ), checked);
  if (planned.value === null) return noHumanMotionValue(planned);
  const plan: IAutoMovieMotionHumanActionPlan = planned.value;
  const placed: ReturnType<typeof placeHumanActionResult> = placeHumanActionResult(planned, context);
  if (placed.value === null) return noHumanMotionValue(placed);
  const value: IAutoMovieMotionHumanPrepared = {
    ...prepareHumanPlan(placed.value),
    end: plan.end,
    ...(plan.physicalWindow === undefined
      ? {}
      : { physicalWindow: plan.physicalWindow }),
    physical: PERTURB_ACTION_PHYSICAL,
    accepts: PERTURB_ACTION_ACCEPTS,
    interrupts: placed.success ? PERTURB_ACTION_INTERRUPTS : {},
    ...(placed.success ? {} : { events: [] }),
  };
  return { ...placed, value };
}
