import { AutoMovieEngineKeyframeSearch } from "../../math/AutoMovieEngineKeyframeSearch";
import type { AutoMovieEngineMotionPlantedSpring } from "../../motion/AutoMovieEngineMotionPlantedSpring";
import { advance } from "./advance";

/** Read the piecewise-constant acceleration through the last admitted sample. */
export function preparePlantedSpringSwing(
  length: number,
  samples: readonly AutoMovieEngineMotionPlantedSpring.ISample[],
): AutoMovieEngineMotionPlantedSpring.ISwing {
  const last: AutoMovieEngineMotionPlantedSpring.ISample = samples[samples.length - 1]!;
  const segment: (t: number) => number = AutoMovieEngineKeyframeSearch.prepareSegment(
    samples.length,
    (i: number): number => samples[i]!.time,
    "next",
  );
  return {
    length,
    samples,
    end: last.time,
    at: (t: number): AutoMovieEngineMotionPlantedSpring.ISample =>
      t <= 0 ? samples[0]! : t >= last.time ? last : advance(samples[segment(t)]!, t),
  };
}
