import type { IAutoMovieHumanLimbGoal, IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import { motionHumanArmPlannedChoice } from "../arm-pose-planning/motionHumanArmPlannedChoice";
import { isHumanMotionAbort } from "../human-refusal-diagnostics/humanMotionAbort";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { IHumanArmPlannedChoice } from "../arm-pose-planning/IHumanArmPlannedChoice";

/**
 * Prepare the first admitted chain at the planner's ordered choice. Each
 * span receives the previous span's prepared state at this same choice.
 * If every trial refuses, finish the preferred chain without the trial
 * screen, reusing the spans that already passed it. The chain has at least
 * one span, and each candidate binds its own goal readers. When its law
 * declares which span first depends on each family, a candidate can also
 * bind the preferred arm playback for the unchanged prefix of its chain.
 */
export function prepareHumanArmTransportChoice<
  Prepared extends object,
  Playback = never,
>(
  families: readonly IAutoMovieHumanLimbGoal.IFamily[],
  spans: number,
  bind: (values: readonly (readonly number[])[]) => PrepareSpan<Prepared, Playback>,
  firstSpanByFamily?: readonly number[],
): Transport<Prepared> {
  let finishPreferred: (() => Transport<Prepared>) | undefined;
  const preferredPlayback: Playback[] = [];
  let preferredRefusal: number | undefined;
  const reusable: number = Math.max(0, ...(firstSpanByFamily ?? []));
  const choice: IHumanArmPlannedChoice<Transport<Prepared>> = motionHumanArmPlannedChoice(families, attempt);
  return choice.trial ?? finishPreferred!();

  function attempt(
    values: readonly (readonly number[])[],
    changedFamily?: number,
  ): Transport<Prepared> | undefined {
    const warnings: IAutoMovieMotionError[] = [];
    let prepare: PrepareSpan<Prepared, Playback> | undefined;
    let completed: number = 0;
    let previous: Prepared | undefined;
    const preferred: boolean = changedFamily === undefined;
    const changedSpan: number =
      changedFamily === undefined
        ? 0
        : (firstSpanByFamily?.[changedFamily] ?? 0);
    if (preferred) finishPreferred = () => complete(false);
    try {
      // A candidate still binds its own law. Once bound, a refused prefix
      // need not be solved again for a change entirely after that refusal.
      prepare = bind(values);
      if (preferredRefusal !== undefined && preferredRefusal < changedSpan)
        return undefined;
      const result: Transport<Prepared> = complete(true);
      if (result.success) return result;
      if (preferred) preferredRefusal = completed;
      return undefined;
    } catch (error: unknown) {
      if (!(isHumanMotionAbort(error))) throw error;
      if (preferred && prepare !== undefined) preferredRefusal = completed;
      return undefined;
    }

    function complete(trial: boolean): Transport<Prepared> {
      prepare ??= bind(values);
      for (; completed < spans; ++completed) {
        const span: number = completed;
        const result: Transport<Prepared> = prepare(
          span,
          previous,
          trial,
          span < changedSpan ? preferredPlayback[span] : undefined,
          preferred && trial && span < reusable
            ? (played: Playback): void => {
                preferredPlayback[span] = played;
              }
            : undefined,
        );
        if (!result.success)
          return withContactWarnings({ ...result, value: result.value ?? previous ?? null }, { warnings });
        if (result.warnings !== undefined) warnings.push(...result.warnings);
        previous = result.value;
      }
      return withContactWarnings({ success: true, value: previous! }, { warnings });
    }
  }
}

/** Prepare a span in order, using the displayed output of its predecessor. */
type PrepareSpan<Prepared, Playback> = (
  span: number,
  previous: Prepared | undefined,
  trial: boolean,
  replay?: Playback,
  remember?: (played: Playback) => void,
) => Transport<Prepared>;

type Transport<T> = IAutoMovieResult<T, IAutoMovieMotionError, T | null>;
