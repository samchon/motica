import { AutoMovieEngineKeyframeSearch } from "@automovie/engine";
import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import type { IPrepareHumanSampledTrajectoryKnot } from "../IPrepareHumanSampledTrajectoryKnot";
import { joinHumanSampledKnots } from "../joinHumanSampledKnots";
import { prepareHumanAdaptiveKnotsResult } from "../prepareHumanAdaptiveKnots";
import type { HumanSampledTrajectorySpans } from "./HumanSampledTrajectorySpans";
import type { IPrepareHumanSampledTrajectoryLayPiece as IPiece } from "./IPrepareHumanSampledTrajectoryLayPiece";
import type { IPrepareHumanSampledTrajectoryProps } from "./IPrepareHumanSampledTrajectoryProps";
import { humanSampledKnotLimit } from "./humanSampledKnotLimit";

export function prepareHumanSampledTrajectoryLay(
  props: IPrepareHumanSampledTrajectoryProps,
  clock: HumanSampledTrajectorySpans,
  fixed?: readonly (readonly (readonly number[])[])[],
): (t: number) => number[] {
  return prepareHumanSampledTrajectoryLayResult(props, clock, fixed).value;
}

/** Lay each stretch only after all of its required samples are admitted. */
export function prepareHumanSampledTrajectoryLayResult(
  props: IPrepareHumanSampledTrajectoryProps,
  clock: HumanSampledTrajectorySpans,
  fixed?: readonly (readonly (readonly number[])[])[],
): IAutoMovieResult.ISuccess<(t: number) => number[], IAutoMovieMotionError>;
export function prepareHumanSampledTrajectoryLayResult(
  props: Omit<IPrepareHumanSampledTrajectoryProps, "sample"> & {
    sample(t: number): readonly number[] | IAutoMovieResult<readonly number[], IAutoMovieMotionError, null>;
  },
  clock: HumanSampledTrajectorySpans,
  fixed?: readonly (readonly (readonly number[])[])[],
): IAutoMovieResult<(t: number) => number[], IAutoMovieMotionError, null>;
export function prepareHumanSampledTrajectoryLayResult(
  props: Omit<IPrepareHumanSampledTrajectoryProps, "sample"> & {
    sample(t: number): readonly number[] | IAutoMovieResult<readonly number[], IAutoMovieMotionError, null>;
  },
  clock: HumanSampledTrajectorySpans,
  fixed?: readonly (readonly (readonly number[])[])[],
): IAutoMovieResult<(t: number) => number[], IAutoMovieMotionError, null> {
  const { start, end }: typeof props = props;
  if (clock[0]!.length === 1) {
    const sampled: ReturnType<typeof props.sample> = fixed?.[0]?.[0] ?? props.sample(start);
    if ("success" in sampled && !sampled.success) return sampled;
    const held: readonly number[] = [...("success" in sampled ? sampled.value : sampled)];
    return {
      success: true,
      value: (): number[] => [...held],
      ...("success" in sampled && sampled.warnings !== undefined ? { warnings: sampled.warnings } : {}),
    };
  }
  let previous: readonly number[] | undefined;
  const pieces: IPiece[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  for (const [i, forced] of clock.entries()) {
    const knots: IPrepareHumanSampledTrajectoryKnot[] = [];
    for (const [j, b] of forced.slice(1).entries()) {
      const a: number = forced[j]!;
      const placed: ReturnType<typeof prepareHumanAdaptiveKnotsResult> = prepareHumanAdaptiveKnotsResult({
        start: a,
        end: b,
        evaluate: (t: number): ReturnType<typeof props.sample> => {
          if (t === a) {
            const start: readonly number[] | undefined = fixed?.[i]?.[j] ?? previous;
            if (start !== undefined) return start;
          }
          if (t === b && fixed !== undefined) return fixed[i]![j + 1]!;
          return props.sample(t);
        },
        tolerance: props.tolerance,
        maxKnots: humanSampledKnotLimit(b - a, props.step),
      });
      warnings.push(...(placed.warnings ?? []));
      if (!placed.success) return { ...placed, ...(warnings.length === 0 ? {} : { warnings }) };
      const fitted: typeof placed.value = placed.value;
      previous = fitted.values.at(-1)!;
      for (let k: number = j === 0 ? 0 : 1; k < fitted.times.length; ++k)
        knots.push({ time: fitted.times[k]!, position: fitted.values[k]! });
    }
    pieces.push({ end: forced.at(-1)!, trajectory: joinHumanSampledKnots(knots) });
  }
  const last: IPiece = pieces[pieces.length - 1]!;
  // A break belongs to the piece it starts, whose first knot is the value there.
  const find: (t: number) => number = AutoMovieEngineKeyframeSearch.prepareFirstAfter(
    pieces.length,
    (index: number): number => pieces[index]!.end,
  );
  return {
    success: true,
    value: (t: number): number[] => {
      const within: number = Math.min(end, Math.max(start, t));
      return (pieces[find(within)] ?? last).trajectory(within);
    },
    ...(warnings.length === 0 ? {} : { warnings }),
  };
}
