import type {
  IAutoMovieMotionConveyor,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { ISegment } from "./ISegment";
import { prepareConveyorFrames } from "./prepareConveyorFrames";
import { prepareConveyorSegmentLookup } from "./prepareConveyorSegmentLookup";
import { prepareOrientation } from "./prepareOrientation";

/**
 * Prepare a band whose links share the same signed travel.
 */
export function conveyorPrepare(
  props: IAutoMovieMotionConveyor.IProps,
): IAutoMovieMotionConveyor.IResult {
  const path: readonly IAutoMovieVector3[] = props.path;
  if (path.length < 2)
    return refuse(path.length, `a closed path needs two vertices, not ${path.length}`);
  const segments: ISegment[] = [];
  let length: number = 0;
  const rotation: (step: IAutoMovieVector3, span: number) => IAutoMovieQuaternion =
    prepareOrientation(props.orientation);
  for (let i: number = 0; i < path.length; ++i) {
    const a: IAutoMovieVector3 = path[i]!;
    const b: IAutoMovieVector3 = path[(i + 1) % path.length]!;
    const step: IAutoMovieVector3 = {
      x: b.x - a.x,
      y: b.y - a.y,
      z: b.z - a.z,
    };
    const end: number = length + Math.hypot(step.x, step.y, step.z);
    const span: number = end - length;
    if (span === 0) continue;
    segments.push({
      start: length,
      span,
      origin: { ...a },
      step,
      rotation: rotation(step, span),
    });
    length = end;
  }
  if (length <= 0)
    return refuse(path.length, "the closed path has no length");
  return {
    success: true,
    value: {
      length,
      ...prepareConveyorFrames({
        segments,
        length,
        travel: props.travel,
        lookup: prepareConveyorSegmentLookup(
          segments.length,
          (index: number): number => segments[index]!.start,
        ),
      }),
    },
  };

  function refuse(value: number, reason: string): IAutoMovieMotionConveyor.IResult {
    return {
      success: false,
      value: null,
      errors: [{
        domain: "constraint",
        kind: "range",
        severity: "error",
        path: "$input.path",
        value,
        expected: "a closed path through two distinct vertices",
        reason,
        fix: "give the band's closed path through at least two distinct vertices",
      }],
    };
  }
}
