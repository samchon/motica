import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanSwim,
  IAutoMovieResult,
} from "@automovie/interface";

import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";
import { readMotionManner } from "../phase-clock/readMotionManner";
import { admitSurfaceSwim } from "./admitSurfaceSwim";
import { CYCLE as PLAN_SWIM_SURFACE_PADDLE_CYCLE } from "./plan-swim-surface-paddle/CYCLE";
import { prepareBaseSwimPath } from "./prepareBaseSwimPath";
import { readSurfaceSwimPeriod } from "./readSurfaceSwimPeriod";
import { period as swimStrokePeriod } from "./swim-stroke/period";

/** Measure the admitted cycles on the selected stroke's clock. */
export function measureBaseSwim(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IMeasureSwim,
): IAutoMovieMotionHumanBase.ISwimMeasure {
  if (props.path !== undefined) {
    const prepared: ReturnType<typeof prepareBaseSwimPath> = prepareBaseSwimPath(context, props, props.path);
    return prepared.success ? { ...prepared, value: prepared.value.measure } : noHumanMotionValue(prepared);
  }
  const admitted: ReturnType<typeof admitSurfaceSwim> = admitSurfaceSwim(props);
  if (!admitted.success) return admitted;
  const cycles: number = admitted.value.cycles;
  const styled: ReturnType<typeof readMotionManner> = readMotionManner(context, undefined);
  if (!styled.success) return styled;
  const tempo: number = styled.value.tempo;
  const kind: IAutoMovieMotionHumanSwim.Kind = props.stroke;
  const period: IAutoMovieResult<number, IAutoMovieMotionError, null> =
    kind === "treadWater" || kind === "frontCrawl"
      ? { success: true, value: readSurfaceSwimPeriod(context, kind === "frontCrawl").value * tempo }
      : kind === "dogPaddle"
        ? { success: true, value: PLAN_SWIM_SURFACE_PADDLE_CYCLE.paddle * tempo }
        : kind === "falter"
          ? { success: true, value: PLAN_SWIM_SURFACE_PADDLE_CYCLE.falter * tempo }
          : swimStrokePeriod(kind, tempo);
  const warnings: IAutoMovieMotionError[] = [...(styled.warnings ?? []), ...(period.warnings ?? [])];
  const result: IAutoMovieMotionHumanBase.ISwimMeasure = period.success
    ? { success: true, value: { cycles, duration: cycles * period.value } }
    : period;
  return warnings.length === 0 ? result : { ...result, warnings };
}
