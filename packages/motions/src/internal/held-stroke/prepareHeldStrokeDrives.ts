import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHeldWork,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionPropDrive,
} from "@automovie/interface";

import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The drives of a held tool's articulations across a span of the work.
 * Parameter context: The action's context.
 * Parameter tool: The held tool's subject.
 * Parameter drive: The articulations and their target travels.
 * Parameter duration: The work's duration, seconds.
 * Parameter start: Seconds at which the drives start.
 * Parameter end: Seconds at which they reach their targets.
 * Returns: The drives or findings for missing articulations and targets
 * beyond the tool's travel.
 */
export function prepareHeldStrokeDrives(
  context: IAutoMovieMotionHumanActionContext<object>,
  tool: string,
  drive: readonly IAutoMovieMotionHumanHeldWork.IDrive[],
  duration: number,
  start: number,
  end: number,
): IAutoMovieResult<IAutoMovieMotionPropDrive[], IAutoMovieMotionError, null> {
  const binding: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, tool, start);
  if (!binding.success) return binding;
  const reader: IAutoMovieMotionHumanPropReader = binding.value;
  const state: Readonly<Record<string, number>> =
    reader.state?.(context.offset) ?? {};
  const span: number = Math.max(end - start, 1e-9);
  const errors: IAutoMovieMotionError[] = [];
  const drives: IAutoMovieMotionPropDrive[] = [];
  for (const d of drive) {
    const site: IAutoMovieAffordance | undefined =
      reader.prop.affordances?.find(
        (a: IAutoMovieAffordance): boolean => a.id === d.articulation,
      );
    const travel: number | undefined = site?.travel;
    if (travel === undefined) {
      errors.push(...refuseHumanMotion({
        kind: "affordance",
        axis: "drive",
        value: d.articulation,
        feasible: null,
        reason: `${tool} has no articulation called ${d.articulation}`,
        fix: "name an articulation the held prop declares with its travel",
      }, context.offset + start).errors);
      continue;
    }
    if (d.to < 0 || d.to > travel) {
      errors.push(...refuseHumanMotion({
        kind: "parameter",
        axis: "drive",
        value: d.to,
        feasible: { kind: "range", minimum: 0, maximum: travel, unit: "" },
        reason: `${d.articulation} travels from 0 to ${travel}`,
        fix: "drive the articulation within its travel",
      }, context.offset + end).errors);
      continue;
    }
    const rest: number = state[d.articulation] ?? 0;
    drives.push({
      prop: tool,
      articulation: d.articulation,
      start: start / duration,
      end: end / duration,
      travel: (t: number): number => {
        const u: number = Math.min(1, Math.max(0, (t - start) / span));
        // A blend of the two ends lands on each exactly, so a drive
        // back to a stop never overshoots it by a rounding.
        const s: number = u * u * (3 - 2 * u);
        return rest * (1 - s) + d.to * s;
      },
    });
  }
  return errors.length === 0
    ? { success: true, value: drives }
    : { success: false, value: null, errors };
}
