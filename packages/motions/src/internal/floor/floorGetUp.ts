import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanGetUp,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPrepared,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import type { IRiseStage as IRiseStageInternal } from "./IRiseStage";
import { RISE_ROUTES } from "./RISE_ROUTES";

/**
 * Rise from the floor to standing.
 */
export function floorGetUp(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanGetUp.IParams>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const admitted = AutoMovieMotionHumanBase.floorRiseEntry(context);
  if (!admitted.success) return admitted;
  const entry: typeof admitted.value = admitted.value;
  const supine: boolean = entry === "supine";
  const pattern: IAutoMovieMotionHumanGetUp.Pattern = entry === "seated"
    ? "symmetric"
    : supine ? (context.params.pattern ?? "symmetric") : "rotation";
  const whole: readonly IRiseStageInternal[] = RISE_ROUTES[pattern];
  // The floor-seated actor plants both feet in the first loaded stance before
  // lifting the seat. The entered leg placement can be long, crossed or folded.
  const route: readonly IRiseStageInternal[] =
    entry === "low" ? whole.slice(3) : entry === "prone" ? whole.slice(1) : whole;
  const timing: IAutoMovieResult<IAutoMovieMotionHumanPhases<string>, IAutoMovieMotionError, null> = AutoMovieMotionHumanPhases.sequenceResult(context, {
      ...(context.params.manner === undefined
        ? {}
        : { manner: context.params.manner }),
      phases: [
        { name: "rising", length: route[0]!.length, event: false },
        ...route.slice(1).map(
          (stage: IRiseStageInternal, index: number): IAutoMovieMotionHumanPhases.IPhase<string> => ({
            name: route[index]!.event,
            length: stage.length,
          }),
        ),
        { name: route.at(-1)!.event, length: 0 },
      ],
    });
  if (!timing.success) return withContactWarnings(timing, admitted);
  const phases: IAutoMovieMotionHumanPhases<string> = timing.value;
  const base = AutoMovieMotionHumanBase.getUp(context, {
      phases,
      start: "rising",
      route: route.map(
        ({ stage, event }: IRiseStageInternal): IAutoMovieMotionHumanBase.IRiseStage<string> => ({
          stage,
          time: event,
        }),
      ),
      ...(context.params.lead === undefined ? {} : { lead: context.params.lead }),
  });
  if (!base.success) {
    if (base.value === null) return withContactWarnings({ ...base, value: null }, admitted, timing);
    const prepared: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"rise">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "rise", length: base.value.end, fixed: true, event: false }],
    });
    if (!prepared.success) return withContactWarnings({ ...prepared, errors: [...base.errors, ...prepared.errors] }, admitted, timing, base);
    return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases: prepared.value, base, parts: [],
    }), admitted, timing, prepared);
  }
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    interrupts: {
      any: [{ window: { start: "standing", end: 1 }, kind: "inertialize", entry: 0 }],
    },
    phases,
    base,
    decisive: "standing",
    parts: [],
  }), admitted, timing);
}
