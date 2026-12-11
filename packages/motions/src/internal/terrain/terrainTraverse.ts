import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanCut } from "../../authoring/AutoMovieMotionHumanCut";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import type { AutoMovieMotionHumanTerrain } from "../../terrain/AutoMovieMotionHumanTerrain";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/**
 * Traverse terrain over authored footfalls, then hold the last stance.
 */
export function terrainTraverse(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanTerrain.ITraverse>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const { steps, settle, lift, on }: AutoMovieMotionHumanTerrain.ITraverse = context.params;
  if (!(settle > 0)) return refuseDuration("settle", settle);
  for (const [index, step] of steps.entries())
    if (step.seconds <= 0) return refuseDuration(`steps[${index}].seconds`, step.seconds);

  const movement: readonly IAutoMovieMotionHumanPhases.IPhase[] = steps.map(
    (
      step: AutoMovieMotionHumanTerrain.ITraverseStep,
      index: number,
    ): IAutoMovieMotionHumanPhases.IPhase => ({
      name: `step${index + 1}`,
      length: step.seconds,
      event: false,
      fixed: true,
    }),
  );
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<string>> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        ...movement,
        {
          name: "arrived",
          length: settle,
          fixed: true,
        },
      ],
    });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<string> = clock.value;
  const footwork: ReturnType<typeof AutoMovieMotionHumanBase.footwork<string>> = AutoMovieMotionHumanBase.footwork(context, {
    phases,
    start: "start",
    end: "arrived",
    steps: steps.map(
      (
        { seconds: _seconds, ...step }: AutoMovieMotionHumanTerrain.ITraverseStep,
        index: number,
      ): IAutoMovieMotionHumanBase.IFootfall<string> => ({
        ...step,
        time: movement[index + 1]?.name ?? "arrived",
      }),
    ),
    ...(lift === undefined ? {} : { lift }),
    ...(on === undefined ? {} : { on }),
  });
  // Footwork already normalizes each plant to the admitted interval.
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases: footwork.success || footwork.value === null
      ? phases
      : { ...phases, end: footwork.value.end },
    base: footwork,
    parts: [],
    decisive: "arrived",
    family: "traverseTerrain",
    interrupts: AutoMovieMotionHumanCut.table({
      rows: [
        {
          target: "traverseTerrain",
          window: { start: "arrived", end: 1 },
          blend: "deliberate",
          keep: ["stanceFoot"],
        },
      ],
    }),
    yields: ["head", "leftArm", "rightArm", "leftHand", "rightHand"],
  }), clock);

  function refuseDuration(axis: string, value: number): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
    return refuseHumanMotion({
      kind: "parameter",
      axis,
      value,
      feasible: { kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "s" },
      reason: "a traverse step or final stance needs positive time",
      fix: "give the step or hold a positive duration in seconds",
    }, context.offset, context.entry.posture.root);
  }
}
