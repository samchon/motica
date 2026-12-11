import { AutoMovieEngineKeyframeSearch } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanGaze,
  IAutoMovieMotionHumanLook,
  IAutoMovieResult,
} from "@automovie/interface";
import { createHumanRangeRefusal } from "../human-refusal-diagnostics/createHumanRangeRefusal";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";


/** Measure the portion of the window spent looking at a person. */
export function readHumanGazeShare(
  props: IAutoMovieMotionHumanLook.IShare,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  if (props.end <= props.start)
    return createHumanRangeRefusal("end", props.end, {
      kind: "range", minimum: props.start, maximum: null, unit: "s", open: "both",
    }, refuseHumanMotion);
  const layers: readonly IAutoMovieMotionHumanGaze.ILayer[] = props.layers;
  function start(index: number): number {
    return layers[index]!.start;
  }
  // The last layer at or before the window's start may still hold there,
  // including when another shares its start.
  const first: number = Math.max(
    0,
    AutoMovieEngineKeyframeSearch.prepareFirstAfter(
      layers.length,
      start,
    )(props.start) - 1,
  );
  const after: number = AutoMovieEngineKeyframeSearch.prepareFirstAtOrAfter(
    layers.length,
    start,
  )(props.end);
  let looked: number = 0;
  for (let i: number = first; i < after; ++i) {
    const layer: IAutoMovieMotionHumanGaze.ILayer = layers[i]!;
    if (layer.target.kind !== "person") continue;
    const end: number = Math.min(
      props.end,
      layer.end ?? props.end,
      layers[i + 1]?.start ?? props.end,
    );
    looked += Math.max(0, end - Math.max(props.start, layer.start));
  }
  return { success: true, value: looked / (props.end - props.start) };
}
