import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanHandDirectionSource,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanFramePoint } from "../reference-frames/prepareHumanFramePoint";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import type { IHumanHandAxes } from "./IHumanHandAxes";
import { readHumanHandAxes } from "./readHumanHandAxes";

/**
 * The world unit vector of a named direction for a hand of a performer heading
 * `yaw`.
 * Parameter side: The acting hand, which `out` and `in` mirror by.
 * Parameter input: The direction, on any rung.
 * Returns: The reader of the unit vector, world frame, from the performer's
 * heading, degrees about +Y.
 * When a between joins opposite axes or its share lies outside
 * [0, 1], when explicit components are all zero, or when an explicit source
 * is empty.
 */
export function prepareSolveHumanHandDirection(
  side: AutoMovieHumanSide,
  input: IAutoMovieMotionHumanHand.Direction,
  axis: string = "direction",
): IAutoMovieResult<(yaw: number) => IAutoMovieVector3, IAutoMovieMotionError, null> {
  const direction: IAutoMovieMotionHumanHandDirectionSource = sourceOf(input);
  const named: IHumanHandAxes = readHumanHandAxes(side);
  let local: IAutoMovieVector3;
  if (direction.type === "axis") local = named[direction.axis];
  else if (direction.type === "between") {
    if (direction.share < 0 || direction.share > 1)
      return refuseHumanMotion({
        kind: "parameter", axis: `${axis}.share`, value: direction.share,
        reason: "the share lies outside the interval between the two axes",
        fix: "choose a share from zero to one",
        feasible: { kind: "range", minimum: 0, maximum: 1, unit: "share" },
      });
    const a: IAutoMovieVector3 = named[direction.between[0]];
    const b: IAutoMovieVector3 = named[direction.between[1]];
    if (AutoMovieEngineVector3.dot(a, b) < -0.5)
      return refuseHumanMotion({
        kind: "parameter", axis: `${axis}.between`, value: direction.between,
        reason: "a direction between opposite axes is undefined",
        fix: "choose two axes that do not oppose one another",
      });
    local = AutoMovieEngineVector3.add(
      AutoMovieEngineVector3.scale(a, 1 - direction.share),
      AutoMovieEngineVector3.scale(b, direction.share),
    );
  } else {
    if (direction.source.trim() === "")
      return refuseHumanMotion({
        kind: "parameter", axis: `${axis}.source`, value: direction.source,
        reason: "the explicit direction omits its source",
        fix: "state the source of the direction",
      });
    local = {
      x: named.out.x * direction.explicit.out,
      y: direction.explicit.up,
      z: direction.explicit.forward,
    };
    if (AutoMovieEngineVector3.length(local) <= 1e-9)
      return refuseHumanMotion({
        kind: "parameter", axis: `${axis}.explicit`, value: direction.explicit,
        reason: "the explicit direction has no length",
        fix: "give a nonzero direction",
      });
  }
  const unit: IAutoMovieVector3 = direction.type === "axis"
    ? local
    : AutoMovieEngineVector3.normalize(local);
  const origin: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
  return {
    success: true,
    value: (yaw: number): IAutoMovieVector3 => prepareHumanFramePoint({ origin, yaw })(unit),
  };
}

/**
 * The tagged source of a direction. An axis name is the shorthand of the axis
 * form, and the untagged geometries predate the tag; the type gives each saved
 * form the other's fields as `never`, so its own field tells them apart.
 */
function sourceOf(
  direction: IAutoMovieMotionHumanHand.Direction,
): IAutoMovieMotionHumanHandDirectionSource {
  if (typeof direction === "string") return { type: "axis", axis: direction };
  if (direction.type !== undefined) return direction;
  return direction.explicit === undefined
    ? { type: "between", between: direction.between, share: direction.share }
    : {
        type: "explicit",
        explicit: direction.explicit,
        source: direction.source,
      };
}
