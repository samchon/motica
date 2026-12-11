import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieMotionHumanBend } from "../../authoring/AutoMovieMotionHumanBend";
import type { IHumanBendArmPreset } from "./IHumanBendArmPreset";
import type { IHumanBendFixed as IFixed } from "./IHumanBendFixed";
import type { IHumanBendMoment as IMoment } from "./IHumanBendMoment";
import {
  prepareHumanBendStrainSolver,
} from "./prepareHumanBendStrainSolver";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/**
 * Fit exact wrist keys with a shared prepared posture.
 *
 * Refuse action seconds that do not strictly increase before reading goals.
 * Sample a fresh copy of the hint at each exact key.
 */
export function prepareHumanBendSolveKeys(
  props: IFixed,
  keys: readonly AutoMovieMotionHumanBend.ISolveKey[],
  preparePreset: IHumanBendArmPreset,
): IAutoMovieResult<
  (t: number) => IAutoMovieVector3 | undefined,
  IAutoMovieMotionError,
  ((t: number) => IAutoMovieVector3 | undefined) | null
> {
  if (keys.length === 0) return { success: true, value: (): undefined => undefined };
  const errors: IAutoMovieMotionError[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  const times: readonly number[] = keys.map(
    ({ time }: AutoMovieMotionHumanBend.ISolveKey): number => time,
  );
  for (const [index, time] of times.entries())
    if (index > 0 && time <= times[index - 1]!)
      errors.push(toHumanMotionError({
        kind: "parameter",
        axis: `keys[${index}].time`,
        value: time,
        reason: "Bend key times must strictly increase",
        fix: "give each Bend key a distinct, increasing action second",
      }));
  if (errors.length !== 0) return { success: false, value: null, errors };
  const moments: readonly IMoment[] = keys.map(
    ({ posture, trunk, point, rotation }: AutoMovieMotionHumanBend.ISolveKey): IMoment => ({
      posture,
      trunk,
      point,
      rotation,
    }),
  );
  const prepare: ReturnType<typeof prepareHumanBendStrainSolver> = prepareHumanBendStrainSolver(
    props,
    preparePreset,
  );
  const hints: Map<number, IAutoMovieVector3> = new Map();
  for (let first: number = 0; first < moments.length;) {
    const placed: IMoment = moments[first]!;
    let end: number = first + 1;
    while (
      end < moments.length &&
      moments[end]!.posture === placed.posture &&
      moments[end]!.trunk === placed.trunk
    )
      ++end;
    const solve: ReturnType<typeof prepare> = prepare(placed, end - first > 1);
    for (let i: number = first; i < end; ++i) {
      const solved: ReturnType<typeof solve> = solve(moments[i]!);
      if (solved.warnings !== undefined) warnings.push(...solved.warnings);
      if (solved.success) hints.set(times[i]!, solved.value);
      else for (const error of solved.errors)
        errors.push({ ...error, path: `keys[${i}].${error.path}` });
    }
    first = end;
  }
  function read(t: number): IAutoMovieVector3 | undefined {
    const hint: IAutoMovieVector3 | undefined = hints.get(t);
    return hint === undefined ? undefined : { ...hint };
  }
  const notices: Pick<ReturnType<typeof prepareHumanBendSolveKeys>, "warnings"> =
    warnings.length === 0 ? {} : { warnings };
  return errors.length === 0
    ? { success: true, value: read, ...notices }
    : { success: false, errors, value: hints.size === 0 ? null : read, ...notices };
}
