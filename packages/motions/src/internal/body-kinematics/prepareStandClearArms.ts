import {
  AutoMovieEngineKinematics,
  AutoMovieEngineMath,
  AutoMovieEngineRomTolerance,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieAngleRange,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import type { ISinks } from "./prepare-stand-clear-arms/ISinks";
import { prepareSinking } from "./prepare-stand-clear-arms/prepareSinking";
import { readHumanBone } from "./readHumanBone";

type IArmResult<T> = IAutoMovieResult<T, IAutoMovieMotionError, null>;

/**
 * The relaxed hanging arms of a body over the stance it actually stands in: the
 * quiet stance's relaxed arms (`standRelaxed`), each shoulder abducted further
 * by the least angle that leaves that hand's digits clear of the body in this
 * stance. The relaxed arm's rule is the least abduction that hangs the hand
 * beside the thigh with its digits clear; a stance whose thighs lie elsewhere
 * than the quiet stance's (a fighting stance's staggered feet, a wide stance)
 * moves the thigh under the hand, so the rule is read again on the thighs as
 * they stand. An arm already clear keeps the quiet abduction, so a stance near
 * the quiet one hangs its arms as every other stand does.
 * Parameter body: The body.
 * Returns: Clinical angles that keep the arms clear in every supplied
 * stance, or the finding for the shoulder whose range cannot clear it.
 */
export function prepareStandClearArms(
  body: IAutoMovieMotionHumanBody,
): (
  stances: readonly IAutoMovieMotionHumanPosture[],
) => IArmResult<IAutoMovieMotionHumanPosture["joints"]> {
  const quiet: IAutoMovieMotionHumanPosture["joints"] = body.relaxed;
  const sinking: ReturnType<typeof prepareSinking> = prepareSinking(body);
  const leftRange: IAutoMovieAngleRange | null | undefined =
    AutoMovieEngineKinematics.getConstraint(
      "leftUpperArm",
      readHumanBone(body, "leftUpperArm")?.constraint ?? null,
    )?.abduction;
  const rightRange: IAutoMovieAngleRange | null | undefined =
    AutoMovieEngineKinematics.getConstraint(
      "rightUpperArm",
      readHumanBone(body, "rightUpperArm")?.constraint ?? null,
    )?.abduction;

  // The least abduction, from the quiet one on, that hangs an arm clear of
  // every stance; none when the quiet one does.
  function clear(
    side: AutoMovieHumanSide,
    start: number,
    range: IAutoMovieAngleRange | null | undefined,
    sinks: (abduction: number) => boolean,
  ): IArmResult<number | undefined> {
    if (!sinks(start)) return { success: true, value: undefined };
    if (range === null || range === undefined || range.max < start || sinks(range.max))
      return refuseHumanMotion({
        kind: "reach",
        axis: `${side}UpperArm.abduction`,
        value: start,
        feasible: range === null || range === undefined ? null : {
          kind: "range", minimum: range.min, maximum: range.max, unit: "deg",
        },
        reason: `the ${side} arm cannot hang clear of the stance within its shoulder's abduction range`,
        fix: "choose a stance or shoulder range that leaves the arm room",
      });
    // The engine's bisection keeps the upper end, the first abduction found
    // clear, and reads neither end.
    return {
      success: true,
      value: AutoMovieEngineMath.bracketedBisection(sinks, start, range.max, AutoMovieEngineRomTolerance),
    };
  }
  return (stances: readonly IAutoMovieMotionHumanPosture[]): IArmResult<IAutoMovieMotionHumanPosture["joints"]> => {
    const readers: readonly ISinks[] = stances.map(sinking);
    const left: IArmResult<number | undefined> = clear(
      "left",
      quiet.leftUpperArm![1],
      leftRange,
      (abduction: number): boolean =>
        readers.some((read: ISinks): boolean => read.left(abduction)),
    );
    const right: IArmResult<number | undefined> = clear(
      "right",
      quiet.rightUpperArm![1],
      rightRange,
      (abduction: number): boolean =>
        readers.some((read: ISinks): boolean => read.right(abduction)),
    );
    if (!left.success)
      return right.success ? left : { ...left, errors: [...left.errors, ...right.errors] };
    if (!right.success) return right;
    const value: IAutoMovieMotionHumanPosture["joints"] = {
      ...quiet,
      ...(left.value === undefined ? {} : { leftUpperArm: [0, left.value, 0] as const }),
      ...(right.value === undefined ? {} : { rightUpperArm: [0, right.value, 0] as const }),
    };
    return { success: true, value };
  };
}
